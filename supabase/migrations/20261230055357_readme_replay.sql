begin;

alter table mistclone_private.reports
  drop constraint reports_phase_check,
  drop constraint reports_verdict_check,
  add constraint reports_phase_check
    check (phase in ('PREPARING', 'BASELINE', 'DIAGNOSING', 'VERIFICATION', 'COMPLETE')),
  add constraint reports_verdict_check
    check (verdict in ('PASSED', 'UNVERIFIED', 'NOT_SUPPORTED', 'VERIFIED_FIX')),
  add column diagnosis text,
  add column certainty text check (certainty in ('likely', 'uncertain')),
  add column readme_diff text,
  add column diagnosis_started boolean not null default false,
  add column classification_started boolean not null default false,
  add column phase_started_at timestamptz,
  add column baseline_session_id text,
  add column allow_unlabeled_setup boolean not null default false,
  add column model_usage jsonb check (jsonb_typeof(model_usage) = 'array'),
  add column model_usage_incomplete boolean not null default false,
  add column model_usage_pending boolean not null default false,
  add constraint reports_diff_certainty_check check (readme_diff is null or certainty is not distinct from 'likely');

alter table mistclone_private.runs
  drop constraint runs_attempt_check,
  add constraint runs_attempt_check check (attempt in ('BASELINE', 'VERIFICATION'));

create function mistclone_private.mc_attempt_evidence(p_report_id uuid, p_attempt text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
set timezone = 'UTC'
as $$
  select jsonb_build_object(
      'attempt', run.attempt,
      'commitSha', run.commit_sha,
      'profile', run.runtime_profile,
      'status', run.status,
      'firstFailurePosition', run.first_failure_position,
      'startedAt', run.started_at,
      'finishedAt', run.finished_at,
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
        from mistclone_private.steps step where step.run_id = run.id
      ), '[]'::jsonb)
    )
  from mistclone_private.runs run
  where run.report_id = p_report_id and run.attempt = p_attempt;
$$;

revoke execute on function mistclone_private.mc_attempt_evidence(uuid, text) from public, anon, authenticated;
grant execute on function mistclone_private.mc_attempt_evidence(uuid, text) to service_role;

create or replace function public.mc_read(p_run_key text default null, p_slug text default null)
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
    'baseline', mistclone_private.mc_attempt_evidence(report.id, 'BASELINE'),
    'verification', mistclone_private.mc_attempt_evidence(report.id, 'VERIFICATION'),
    'diagnosis', report.diagnosis,
    'certainty', report.certainty,
    'readmeDiff', report.readme_diff,
    'diagnosisStarted', report.diagnosis_started,
    'classificationStarted', report.classification_started,
    'phaseStartedAt', report.phase_started_at,
    'baselineSessionId', report.baseline_session_id,
    'allowUnlabeledSetup', report.allow_unlabeled_setup,
    'modelUsage', report.model_usage,
    'modelUsageIncomplete', report.model_usage_incomplete,
    'modelUsagePending', report.model_usage_pending,
    'output', coalesce((
      select jsonb_agg(jsonb_build_object(
        'cursor', chunk.cursor,
        'attempt', attempt.attempt,
        'stepPosition', chunk.step_position,
        'text', chunk.text
      ) || case when chunk.source_start is null then '{}'::jsonb else jsonb_build_object(
        'sourceStart', chunk.source_start, 'sourceEnd', chunk.source_end
      ) end order by chunk.cursor)
      from mistclone_private.step_output chunk
      join mistclone_private.runs attempt on attempt.id = chunk.run_id
      where chunk.report_id = report.id
    ), '[]'::jsonb)
  )
  from mistclone_private.reports report
  where report.expires_at > statement_timestamp()
    and (
      (p_run_key is not null and p_slug is null and report.run_key = p_run_key)
      or (p_run_key is null and p_slug is not null and report.slug = p_slug and report.published_at is not null)
    );
$$;

create or replace function public.mc_save(p_run_key text, p_owner uuid, p_generation bigint, p_state jsonb, p_release boolean)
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
  attempt_name text;
  attempt_data jsonb;
  attempt_id uuid;
  baseline jsonb := p_state->'baseline';
  verification jsonb := p_state->'verification';
  sandbox jsonb := p_state->'sandbox';
  launch jsonb := p_state->'launch';
  baseline_id uuid;
  verification_id uuid;
  failed_position integer;
  baseline_count integer;
  verification_count integer;
  step_delta integer;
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
  if new_phase is null or not (
    new_phase = draft.phase or new_phase = 'COMPLETE'
    or (draft.phase = 'PREPARING' and new_phase = 'BASELINE')
    or (draft.phase = 'BASELINE' and new_phase = 'DIAGNOSING')
    or (draft.phase = 'DIAGNOSING' and new_phase = 'VERIFICATION' and p_state->>'readmeDiff' is not null)
  ) then
    raise exception 'Invalid check phase transition';
  end if;

  if draft.readme_diff is not null and draft.readme_diff is distinct from p_state->>'readmeDiff' then
    raise exception 'The approved README diff is immutable';
  end if;
  if (draft.diagnosis_started and not coalesce((p_state->>'diagnosisStarted')::boolean, false))
     or (draft.classification_started and not coalesce((p_state->>'classificationStarted')::boolean, false)) then
    raise exception 'Model requests cannot be reissued';
  end if;
  if jsonb_typeof(verification) = 'object' and (
    draft.phase <> 'VERIFICATION' or draft.readme_diff is null or baseline->>'status' is distinct from 'FAILED'
    or draft.baseline_session_id is null or sandbox->>'sessionId' is null
    or draft.baseline_session_id = sandbox->>'sessionId'
    or (draft.sandbox_session_id is not null and draft.sandbox_session_id is distinct from sandbox->>'sessionId')
  ) then
    raise exception 'Verification requires the frozen diff and the baseline runtime';
  end if;

  foreach attempt_name in array array['BASELINE', 'VERIFICATION'] loop
    attempt_data := p_state->lower(attempt_name);
    if jsonb_typeof(attempt_data) = 'object'
       and (attempt_name = 'VERIFICATION' or draft.phase in ('PREPARING', 'BASELINE')) then
      if pinned_sha is null or pinned_sha is distinct from attempt_data->>'commitSha'
          or attempt_name is distinct from attempt_data->>'attempt' then
        raise exception 'The attempt must use the report commit';
      end if;
      insert into mistclone_private.runs as current_run
        (report_id, attempt, commit_sha, runtime_profile, status, first_failure_position, started_at, finished_at)
      values (
        draft.id, attempt_name, pinned_sha, attempt_data->'profile', attempt_data->>'status',
        (attempt_data->>'firstFailurePosition')::integer, (attempt_data->>'startedAt')::timestamptz,
        (attempt_data->>'finishedAt')::timestamptz
      )
      on conflict (report_id, attempt) do update set
        status = excluded.status,
        first_failure_position = excluded.first_failure_position,
        started_at = excluded.started_at,
        finished_at = excluded.finished_at
      where current_run.commit_sha = excluded.commit_sha and current_run.runtime_profile = excluded.runtime_profile
      returning id into attempt_id;
      if attempt_id is null then
        raise exception 'The attempt commit and runtime profile are immutable';
      end if;

      insert into mistclone_private.steps as current_step (
        run_id, position, readme_start, readme_end, command, kind, required, status,
        started_at, finished_at, exit_code, readiness_endpoint, http_status, output_truncated, message
      )
      select
        attempt_id, (step->>'position')::integer, (step->'readmeLines'->>0)::integer,
        (step->'readmeLines'->>1)::integer, step->>'command', step->>'kind', (step->>'required')::boolean,
        step->>'status', (step->>'startedAt')::timestamptz, (step->>'finishedAt')::timestamptz,
        (step->>'exitCode')::integer, step->>'readinessEndpoint', (step->>'httpStatus')::integer,
        (step->>'outputTruncated')::boolean, step->>'message'
      from jsonb_array_elements(attempt_data->'steps') step
      on conflict (run_id, position) do update set
        status = excluded.status,
        started_at = excluded.started_at,
        finished_at = excluded.finished_at,
        exit_code = excluded.exit_code,
        readiness_endpoint = excluded.readiness_endpoint,
        http_status = excluded.http_status,
        output_truncated = excluded.output_truncated,
        message = excluded.message
      where (current_step.readme_start, current_step.readme_end, current_step.command, current_step.kind,
             current_step.readiness_endpoint) is not distinct from
            (excluded.readme_start, excluded.readme_end, excluded.command, excluded.kind,
             excluded.readiness_endpoint);

      insert into mistclone_private.step_output
        (report_id, run_id, step_position, cursor, source_start, source_end, text)
      select
        draft.id, attempt_id, (chunk->>'stepPosition')::integer, (chunk->>'cursor')::bigint,
        (chunk->>'sourceStart')::integer, (chunk->>'sourceEnd')::integer, chunk->>'text'
      from jsonb_array_elements(p_state->'output') chunk
      where chunk->>'attempt' = attempt_name
      on conflict do nothing;
    end if;
  end loop;

  if jsonb_typeof(verification) = 'object' then
    select id, first_failure_position into baseline_id, failed_position
    from mistclone_private.runs where report_id = draft.id and attempt = 'BASELINE' and status = 'FAILED';
    select id into verification_id
    from mistclone_private.runs where report_id = draft.id and attempt = 'VERIFICATION';
    if not exists (
      select from mistclone_private.runs original
      join mistclone_private.runs replay on replay.id = verification_id
      where original.id = baseline_id and original.runtime_profile = replay.runtime_profile
    ) then
      raise exception 'Verification must use the persisted baseline runtime';
    end if;
    select count(*) into baseline_count from mistclone_private.steps where run_id = baseline_id;
    select count(*) into verification_count from mistclone_private.steps where run_id = verification_id;
    step_delta := verification_count - baseline_count;

    if failed_position is null or failed_position < 1 or failed_position > baseline_count
       or step_delta not in (0, 1) or verification_count is distinct from jsonb_array_length(verification->'steps')
       or exists (
         select from mistclone_private.steps original
         left join mistclone_private.steps replay
           on replay.run_id = verification_id
           and replay.position = original.position + case when original.position >= failed_position then step_delta else 0 end
         where original.run_id = baseline_id and (
           replay.position is null or replay.kind <> original.kind
           or replay.readiness_endpoint is distinct from original.readiness_endpoint
           or replay.readme_start <> original.readme_start + case when original.position >= failed_position then step_delta else 0 end
           or replay.readme_end <> original.readme_end + case when original.position >= failed_position then step_delta else 0 end
           or case when step_delta = 0 and original.position = failed_position
                   then replay.command is not distinct from original.command
                   else replay.command is distinct from original.command end
         )
       ) then
      raise exception 'Verification must preserve the complete original setup';
    end if;

    if step_delta = 1 and not exists (
      select from mistclone_private.steps added
      join mistclone_private.steps failure on failure.run_id = baseline_id and failure.position = failed_position
      where added.run_id = verification_id and added.position = failed_position and added.kind = 'COMMAND'
        and added.command ~ '^[[:blank:]]*npm[[:blank:]]+run[[:blank:]]+[a-zA-Z0-9][a-zA-Z0-9:_-]{0,63}[[:blank:]]*$'
        and added.readme_start = failure.readme_start and added.readme_end = added.readme_start
    ) then
      raise exception 'Verification may only add one npm script before the failed step';
    end if;
  end if;

  if p_state->>'verdict' = 'VERIFIED_FIX' then
    if draft.phase <> 'VERIFICATION' or draft.sandbox_session_id is null
       or verification_id is null or verification->>'status' is distinct from 'PASSED'
       or exists (
         select from mistclone_private.steps
         where run_id = verification_id and (status <> 'PASSED' or not required or finished_at is null)
       ) then
      raise exception 'Verified fix requires a complete successful second attempt';
    end if;
  end if;

  update mistclone_private.reports set
    commit_sha = pinned_sha,
    phase = new_phase,
    verdict = p_state->>'verdict',
    message = p_state->>'message',
    diagnosis = p_state->>'diagnosis',
    certainty = p_state->>'certainty',
    readme_diff = p_state->>'readmeDiff',
    diagnosis_started = coalesce((p_state->>'diagnosisStarted')::boolean, false),
    classification_started = coalesce((p_state->>'classificationStarted')::boolean, false),
    phase_started_at = (p_state->>'phaseStartedAt')::timestamptz,
    baseline_session_id = coalesce(draft.baseline_session_id, p_state->>'baselineSessionId'),
    allow_unlabeled_setup = coalesce((p_state->>'allowUnlabeledSetup')::boolean, false),
    model_usage = nullif(p_state->'modelUsage', 'null'::jsonb),
    model_usage_incomplete = coalesce((p_state->>'modelUsageIncomplete')::boolean, false),
    model_usage_pending = coalesce((p_state->>'modelUsagePending')::boolean, false),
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

commit;
