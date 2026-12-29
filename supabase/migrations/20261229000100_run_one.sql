begin;

create schema mistclone_private;
revoke all on schema mistclone_private from public, anon, authenticated;
grant usage on schema mistclone_private to service_role;

create table mistclone_private.reports (
  id uuid primary key default gen_random_uuid(),
  run_key text not null unique default gen_random_uuid()::text,
  slug text not null unique default gen_random_uuid()::text,
  submission_key text not null unique,
  repository_url text not null,
  commit_sha text,
  phase text not null default 'PREPARING'
    check (phase in ('PREPARING', 'BASELINE', 'COMPLETE')),
  verdict text check (verdict in ('PASSED', 'UNVERIFIED', 'NOT_SUPPORTED')),
  message text,
  created_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > created_at),
  published_at timestamptz,
  cancel_requested boolean not null default false,
  lease_owner uuid,
  lease_expires_at timestamptz,
  lease_generation bigint not null default 0,
  provisioning_name text,
  sandbox_name text,
  sandbox_session_id text,
  sandbox_expires_at timestamptz,
  launch_position integer,
  launch_id text,
  launch_command_id text,
  launch_deadline_at timestamptz,
  check ((lease_owner is null) = (lease_expires_at is null)),
  check ((sandbox_session_id is null and sandbox_name is null and sandbox_expires_at is null)
      or (sandbox_session_id is not null and sandbox_name is not null and sandbox_expires_at is not null)),
  check ((launch_id is null and launch_position is null and launch_deadline_at is null and launch_command_id is null)
      or (launch_id is not null and launch_position > 0 and launch_position is not null and launch_deadline_at is not null)),
  check ((phase = 'COMPLETE') = (published_at is not null)),
  check ((phase = 'COMPLETE') = (verdict is not null))
);
create index reports_expiry on mistclone_private.reports (expires_at);

create table mistclone_private.runs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references mistclone_private.reports(id) on delete cascade,
  attempt text not null check (attempt = 'BASELINE'),
  commit_sha text not null,
  runtime_profile jsonb not null check (jsonb_typeof(runtime_profile) = 'object'),
  status text not null check (
    status in ('QUEUED', 'RUNNING', 'PASSED', 'FAILED', 'BLOCKED', 'TIMED_OUT', 'INCOMPLETE', 'CANCELLED')
  ),
  first_failure_position integer,
  started_at timestamptz,
  finished_at timestamptz,
  unique (report_id, attempt),
  unique (report_id, id)
);

create table mistclone_private.steps (
  run_id uuid not null references mistclone_private.runs(id) on delete cascade,
  position integer not null check (position > 0),
  readme_start integer not null check (readme_start > 0),
  readme_end integer not null check (readme_end >= readme_start),
  command text,
  kind text not null check (kind in ('COMMAND', 'HTTP_READINESS')),
  required boolean not null check (required),
  status text not null check (
    status in ('PENDING', 'STARTING', 'RUNNING', 'PASSED', 'FAILED', 'BLOCKED',
               'TIMED_OUT', 'INCOMPLETE', 'SKIPPED', 'UNRUN')
  ),
  started_at timestamptz,
  finished_at timestamptz,
  exit_code integer,
  readiness_endpoint text,
  http_status integer,
  output_truncated boolean not null,
  message text,
  primary key (run_id, position)
);

create table mistclone_private.step_output (
  report_id uuid not null,
  run_id uuid not null,
  step_position integer not null,
  cursor bigint not null check (cursor > 0),
  source_start integer,
  source_end integer,
  text text not null,
  primary key (report_id, cursor),
  foreign key (report_id, run_id) references mistclone_private.runs(report_id, id) on delete cascade,
  foreign key (run_id, step_position) references mistclone_private.steps(run_id, position) on delete cascade,
  unique (run_id, step_position, source_start, source_end),
  check ((source_start is null) = (source_end is null)),
  check (source_start >= 0 and source_end > source_start)
);

create table mistclone_private.run_admissions (
  report_id uuid primary key references mistclone_private.reports(id) on delete cascade,
  admitted_at timestamptz not null,
  visitor_key text
);
create index run_admissions_time on mistclone_private.run_admissions (admitted_at);
create index run_admissions_visitor_time
  on mistclone_private.run_admissions (visitor_key, admitted_at) where visitor_key is not null;

revoke all on all tables in schema mistclone_private from public, anon, authenticated;
grant select, insert, update on
  mistclone_private.reports, mistclone_private.runs, mistclone_private.steps,
  mistclone_private.run_admissions to service_role;
grant select, insert on mistclone_private.step_output to service_role;
grant delete on mistclone_private.reports, mistclone_private.run_admissions to service_role;

create function public.mc_admit(p_repository_url text, p_submission_key text, p_visitor_key text)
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
    order by admitted_at desc offset 2 limit 1;
  select admitted_at + interval '24 hours' into site_retry_at
    from mistclone_private.run_admissions
    where admitted_at > admission_time - interval '24 hours'
    order by admitted_at desc offset 14 limit 1;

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

create function public.mc_read(p_run_key text default null, p_slug text default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
set timezone = 'UTC'
as $$
  select jsonb_build_object(
    'runKey', report.run_key,
    'slug', report.slug,
    'repositoryUrl', report.repository_url,
    'commitSha', report.commit_sha,
    'phase', report.phase,
    'createdAt', report.created_at,
    'expiresAt', report.expires_at,
    'verdict', report.verdict,
    'message', report.message,
    'leaseGeneration', report.lease_generation,
    'cancelRequested', report.cancel_requested,
    'provisioningName', report.provisioning_name,
    'sandbox', case when report.sandbox_session_id is not null then jsonb_build_object(
      'name', report.sandbox_name, 'sessionId', report.sandbox_session_id, 'expiresAt', report.sandbox_expires_at
    ) end,
    'launch', case when report.launch_id is not null then jsonb_build_object(
      'position', report.launch_position, 'id', report.launch_id,
      'commandId', report.launch_command_id, 'deadlineAt', report.launch_deadline_at
    ) end,
    'baseline', case when baseline.id is not null then jsonb_build_object(
      'attempt', baseline.attempt,
      'commitSha', baseline.commit_sha,
      'profile', baseline.runtime_profile,
      'status', baseline.status,
      'firstFailurePosition', baseline.first_failure_position,
      'startedAt', baseline.started_at,
      'finishedAt', baseline.finished_at,
      'steps', coalesce((
        select jsonb_agg(jsonb_build_object(
          'position', step.position,
          'readmeLines', jsonb_build_array(step.readme_start, step.readme_end),
          'command', step.command,
          'kind', step.kind,
          'required', step.required,
          'status', step.status,
          'startedAt', step.started_at,
          'finishedAt', step.finished_at,
          'exitCode', step.exit_code,
          'readinessEndpoint', step.readiness_endpoint,
          'httpStatus', step.http_status,
          'outputTruncated', step.output_truncated,
          'message', step.message
        ) order by step.position)
        from mistclone_private.steps step where step.run_id = baseline.id
      ), '[]'::jsonb)
    ) end,
    'output', coalesce((
      select jsonb_agg(jsonb_build_object(
        'cursor', chunk.cursor,
        'attempt', baseline.attempt,
        'stepPosition', chunk.step_position,
        'text', chunk.text
      ) || case when chunk.source_start is null then '{}'::jsonb else jsonb_build_object(
        'sourceStart', chunk.source_start, 'sourceEnd', chunk.source_end
      ) end order by chunk.cursor)
      from mistclone_private.step_output chunk where chunk.report_id = report.id
    ), '[]'::jsonb)
  )
  from mistclone_private.reports report
  left join mistclone_private.runs baseline on baseline.report_id = report.id and baseline.attempt = 'BASELINE'
  where report.expires_at > statement_timestamp()
    and (
      (p_run_key is not null and p_slug is null and report.run_key = p_run_key)
      or (p_run_key is null and p_slug is not null and report.slug = p_slug and report.published_at is not null)
    );
$$;

create function public.mc_claim(p_run_key text, p_owner uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update mistclone_private.reports
    set lease_owner = p_owner,
        lease_expires_at = clock_timestamp() + interval '40 seconds',
        lease_generation = lease_generation + 1
    where run_key = p_run_key and p_owner is not null
      and expires_at > clock_timestamp() and phase <> 'COMPLETE'
      and (lease_owner is null or lease_expires_at <= clock_timestamp());
  if not found then
    return null;
  end if;
  return public.mc_read(p_run_key);
end;
$$;

create function public.mc_save(p_run_key text, p_owner uuid, p_generation bigint, p_state jsonb, p_release boolean)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  draft mistclone_private.reports%rowtype;
  saved_at timestamptz;
  new_phase text := p_state->>'phase';
  pinned_sha text := p_state->>'commitSha';
  baseline jsonb := p_state->'baseline';
  baseline_id uuid;
  sandbox jsonb := p_state->'sandbox';
  launch jsonb := p_state->'launch';
begin
  select * into draft from mistclone_private.reports where run_key = p_run_key for update;
  saved_at := clock_timestamp();
  if not found or draft.phase = 'COMPLETE' or draft.expires_at <= saved_at
     or draft.lease_owner is null or draft.lease_expires_at <= saved_at
     or draft.lease_owner is distinct from p_owner or draft.lease_generation is distinct from p_generation
     or draft.cancel_requested is distinct from (p_state->>'cancelRequested')::boolean then
    return false;
  end if;
  if draft.commit_sha is not null and draft.commit_sha is distinct from pinned_sha then
    raise exception 'A pinned commit is immutable';
  end if;
  if draft.phase = 'BASELINE' and new_phase = 'PREPARING' then
    raise exception 'Cannot move a baseline run back to preparation';
  end if;

  if jsonb_typeof(baseline) = 'object' then
    if pinned_sha is null or pinned_sha is distinct from baseline->>'commitSha' then
      raise exception 'The baseline must use the report commit';
    end if;
    insert into mistclone_private.runs as current_run
      (report_id, attempt, commit_sha, runtime_profile, status, first_failure_position, started_at, finished_at)
    values (
      draft.id, baseline->>'attempt', pinned_sha, baseline->'profile', baseline->>'status',
      (baseline->>'firstFailurePosition')::integer, (baseline->>'startedAt')::timestamptz,
      (baseline->>'finishedAt')::timestamptz
    )
    on conflict (report_id, attempt) do update set
      status = excluded.status,
      first_failure_position = excluded.first_failure_position,
      started_at = excluded.started_at,
      finished_at = excluded.finished_at
    where current_run.commit_sha = excluded.commit_sha and current_run.runtime_profile = excluded.runtime_profile
    returning id into baseline_id;
    if baseline_id is null then
      raise exception 'The baseline commit and runtime profile are immutable';
    end if;

    insert into mistclone_private.steps (
      run_id, position, readme_start, readme_end, command, kind, required, status,
      started_at, finished_at, exit_code, readiness_endpoint, http_status, output_truncated, message
    )
    select
      baseline_id, (step->>'position')::integer, (step->'readmeLines'->>0)::integer,
      (step->'readmeLines'->>1)::integer, step->>'command', step->>'kind', (step->>'required')::boolean,
      step->>'status', (step->>'startedAt')::timestamptz, (step->>'finishedAt')::timestamptz,
      (step->>'exitCode')::integer, step->>'readinessEndpoint', (step->>'httpStatus')::integer,
      (step->>'outputTruncated')::boolean, step->>'message'
    from jsonb_array_elements(baseline->'steps') step
    on conflict (run_id, position) do update set
      status = excluded.status,
      started_at = excluded.started_at,
      finished_at = excluded.finished_at,
      exit_code = excluded.exit_code,
      readiness_endpoint = excluded.readiness_endpoint,
      http_status = excluded.http_status,
      output_truncated = excluded.output_truncated,
      message = excluded.message;

    insert into mistclone_private.step_output
      (report_id, run_id, step_position, cursor, source_start, source_end, text)
    select
      draft.id, baseline_id, (chunk->>'stepPosition')::integer, (chunk->>'cursor')::bigint,
      (chunk->>'sourceStart')::integer, (chunk->>'sourceEnd')::integer, chunk->>'text'
    from jsonb_array_elements(p_state->'output') chunk
    on conflict do nothing;
  end if;

  update mistclone_private.reports set
    commit_sha = pinned_sha,
    phase = new_phase,
    verdict = p_state->>'verdict',
    message = p_state->>'message',
    provisioning_name = p_state->>'provisioningName',
    sandbox_name = sandbox->>'name',
    sandbox_session_id = sandbox->>'sessionId',
    sandbox_expires_at = (sandbox->>'expiresAt')::timestamptz,
    launch_position = (launch->>'position')::integer,
    launch_id = launch->>'id',
    launch_command_id = launch->>'commandId',
    launch_deadline_at = (launch->>'deadlineAt')::timestamptz,
    published_at = case when new_phase = 'COMPLETE' then saved_at end,
    lease_owner = case when not p_release and new_phase <> 'COMPLETE' then draft.lease_owner end,
    lease_expires_at = case when not p_release and new_phase <> 'COMPLETE' then draft.lease_expires_at end
  where id = draft.id;
  return true;
end;
$$;

create function public.mc_cancel(p_run_key text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update mistclone_private.reports
    set cancel_requested = true
    where run_key = p_run_key and expires_at > clock_timestamp()
      and phase <> 'COMPLETE' and not cancel_requested;
  if found then
    return true;
  end if;
  return exists (
    select 1 from mistclone_private.reports
      where run_key = p_run_key and expires_at > clock_timestamp()
  );
end;
$$;

create function public.mc_sweep()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  sweep_time timestamptz;
begin
  perform pg_advisory_xact_lock(73176, 324);
  sweep_time := clock_timestamp();
  delete from mistclone_private.run_admissions where admitted_at <= sweep_time - interval '24 hours';
  update mistclone_private.run_admissions set visitor_key = null
    where visitor_key is not null and admitted_at <= sweep_time - interval '1 hour';
  delete from mistclone_private.reports where expires_at <= sweep_time;
end;
$$;

revoke execute on function
  public.mc_admit(text, text, text),
  public.mc_read(text, text),
  public.mc_claim(text, uuid),
  public.mc_save(text, uuid, bigint, jsonb, boolean),
  public.mc_cancel(text),
  public.mc_sweep()
from public, anon, authenticated;

grant execute on function
  public.mc_admit(text, text, text),
  public.mc_read(text, text),
  public.mc_claim(text, uuid),
  public.mc_save(text, uuid, bigint, jsonb, boolean),
  public.mc_cancel(text),
  public.mc_sweep()
to service_role;

-- Supabase Cron runs this as the migration owner when pg_cron is already installed.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and has_function_privilege(to_regprocedure('cron.schedule(text,text,text)'), 'EXECUTE') is true then
    execute $cron$select cron.schedule('mistclone-retention', '* * * * *', 'select public.mc_sweep()')$cron$;
  end if;
end;
$$;

commit;
