create or replace function public.mc_admit(p_repository_url text, p_submission_key text, p_visitor_key text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  admission_time timestamptz;
  draft mistclone_private.reports%rowtype;
  visitor_retry_at timestamptz;
  site_retry_at timestamptz;
begin
  if p_visitor_key is null or p_visitor_key = '' then
    raise exception 'A visitor key is required';
  end if;

  perform pg_advisory_xact_lock(73176, 324);
  admission_time := clock_timestamp();
  select * into draft from mistclone_private.reports
    where submission_key = p_submission_key and expires_at > admission_time;
  if found then
    if draft.repository_url = p_repository_url then
      return jsonb_build_object('runKey', draft.run_key);
    end if;
    return jsonb_build_object('conflict', true);
  end if;

  select admitted_at + interval '1 hour' into visitor_retry_at
    from mistclone_private.run_admissions
    where visitor_key = p_visitor_key and admitted_at > admission_time - interval '1 hour'
    order by admitted_at desc offset 4 limit 1;
  select admitted_at + interval '24 hours' into site_retry_at
    from mistclone_private.run_admissions
    where admitted_at > admission_time - interval '24 hours'
    order by admitted_at desc offset 29 limit 1;

  if site_retry_at is not null and (visitor_retry_at is null or site_retry_at >= visitor_retry_at) then
    return jsonb_build_object('limit', 'site',
      'retryAfter', ceil(extract(epoch from site_retry_at - admission_time)));
  end if;
  if visitor_retry_at is not null then
    return jsonb_build_object('limit', 'visitor',
      'retryAfter', ceil(extract(epoch from visitor_retry_at - admission_time)));
  end if;

  -- Let a submission key be used again once its report has expired, even before the sweep.
  delete from mistclone_private.reports
    where submission_key = p_submission_key and expires_at <= admission_time;
  insert into mistclone_private.reports (submission_key, repository_url, created_at, expires_at)
    values (p_submission_key, p_repository_url, admission_time, admission_time + interval '720 hours')
    returning * into draft;
  insert into mistclone_private.run_admissions (report_id, admitted_at, visitor_key)
    values (draft.id, admission_time, p_visitor_key);
  return jsonb_build_object('runKey', draft.run_key);
end;
$$;
