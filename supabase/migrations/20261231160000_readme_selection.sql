begin;

alter table mistclone_private.reports
  add column setup_selection jsonb check (jsonb_typeof(setup_selection) = 'object');

create function public.mc_admit_checked_run(
  p_repository_url text, p_submission_key text, p_visitor_key text, p_commit_sha text,
  p_setup_selection jsonb, p_model_usage jsonb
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
    update mistclone_private.reports
      set commit_sha = p_commit_sha,
          setup_selection = p_setup_selection,
          model_usage = p_model_usage
      where run_key = result->>'runKey';
  end if;
  return result;
end;
$$;

revoke all on function public.mc_admit_checked_run(text, text, text, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.mc_admit_checked_run(text, text, text, text, jsonb, jsonb)
  to service_role;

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
    'setupSelection', report.setup_selection,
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

commit;
