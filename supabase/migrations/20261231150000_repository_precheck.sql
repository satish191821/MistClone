begin;
create table mistclone_private.precheck_requests (
  id bigint generated always as identity primary key,
  visitor_key text not null,
  requested_at timestamptz not null
);

alter table mistclone_private.precheck_requests enable row level security;
grant select, insert, delete on mistclone_private.precheck_requests to service_role;
grant usage on sequence mistclone_private.precheck_requests_id_seq to service_role;

create function public.mc_begin_precheck(p_repository_url text, p_submission_key text, p_visitor_key text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  checked_at timestamptz;
  visitor_retry_at timestamptz;
  site_retry_at timestamptz;
  retry_at timestamptz;
  draft mistclone_private.reports%rowtype;
begin
  if p_visitor_key is null or p_visitor_key = '' then
    raise exception 'A visitor key is required';
  end if;

  perform pg_advisory_xact_lock(73176, 325);
  checked_at := clock_timestamp();
  select * into draft from mistclone_private.reports
    where submission_key = p_submission_key and expires_at > checked_at;
  if found then
    if draft.repository_url = p_repository_url then
      return jsonb_build_object('runKey', draft.run_key);
    end if;
    return jsonb_build_object('conflict', true);
  end if;

  delete from mistclone_private.precheck_requests where requested_at <= checked_at - interval '1 hour';
  select requested_at + interval '1 hour' into visitor_retry_at
    from mistclone_private.precheck_requests where visitor_key = p_visitor_key
    order by requested_at desc offset 9 limit 1;
  select requested_at + interval '1 hour' into site_retry_at
    from mistclone_private.precheck_requests order by requested_at desc offset 39 limit 1;
  retry_at := greatest(visitor_retry_at, site_retry_at);
  if retry_at is not null then
    return jsonb_build_object('limit', 'precheck',
      'retryAfter', ceil(extract(epoch from retry_at - checked_at)));
  end if;

  insert into mistclone_private.precheck_requests (visitor_key, requested_at)
    values (p_visitor_key, checked_at);
  return jsonb_build_object('allowed', true);
end;
$$;

create function public.mc_admit_checked_run(
  p_repository_url text, p_submission_key text, p_visitor_key text, p_commit_sha text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result jsonb;
  draft mistclone_private.reports%rowtype;
begin
  if p_commit_sha is null or p_commit_sha !~ '^[0-9a-f]{40}$' then
    raise exception 'A pinned commit SHA is required';
  end if;

  -- Take the same lock as mc_admit so the pin is set in the admission transaction.
  perform pg_advisory_xact_lock(73176, 324);
  select * into draft from mistclone_private.reports
    where submission_key = p_submission_key and expires_at > clock_timestamp();
  if found then
    if draft.repository_url = p_repository_url then
      return jsonb_build_object('runKey', draft.run_key);
    end if;
    return jsonb_build_object('conflict', true);
  end if;

  result := public.mc_admit(p_repository_url, p_submission_key, p_visitor_key);
  if result ? 'runKey' then
    update mistclone_private.reports set commit_sha = p_commit_sha where run_key = result->>'runKey';
  end if;
  return result;
end;
$$;

revoke all on function public.mc_begin_precheck(text, text, text),
  public.mc_admit_checked_run(text, text, text, text) from public, anon, authenticated;
grant execute on function public.mc_begin_precheck(text, text, text),
  public.mc_admit_checked_run(text, text, text, text) to service_role;

-- The existing minute-by-minute retention job calls this function.
create or replace function public.mc_sweep()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  sweep_time timestamptz;
begin
  perform pg_advisory_xact_lock(73176, 324);
  perform pg_advisory_xact_lock(73176, 325);
  sweep_time := clock_timestamp();
  delete from mistclone_private.run_admissions where admitted_at <= sweep_time - interval '24 hours';
  update mistclone_private.run_admissions set visitor_key = null
    where visitor_key is not null and admitted_at <= sweep_time - interval '1 hour';
  delete from mistclone_private.reports where expires_at <= sweep_time;
  delete from mistclone_private.precheck_requests where requested_at <= sweep_time - interval '1 hour';
end;
$$;

commit;
