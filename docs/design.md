# MistClone V1 design

Next.js on Vercel serves the UI and API, Supabase stores progress, and Vercel Sandbox runs setup. The [requirements](../REQUIREMENTS.md) define success. [ADR 001](adr/001-sandbox.md) defines isolation, readiness and sharing.

## From link to report

1. Accept a public `https://github.com/owner/repo` URL, reserve a pre-check, and pin the default branch. Check the README, root `package.json` and npm lockfile at that SHA. If the deterministic reader is inconclusive, ask `gpt-6-luna` for README line IDs before charging run quota. Validate those IDs, preserve README order, and check the selected command text with the shell and command rules. Return a checklist for unsupported setup and a retryable error for a selection service outage.
2. Admit each supported check with its pinned commit. Persist any selection, omission reasons and model usage atomically. At preparation, recover and validate the saved lines from the same pinned README. Leave out a server start when a supported local HTTP address is missing or ambiguous and explain it in the check and report. A passing selection covers the displayed commands. A report can diagnose a subset failure, while a verified README edit requires a complete setup.
3. Fetch the pinned snapshot through the server and stage it in a fresh Vercel Sandbox session for Run 1. Confine extraction to the checkout. The live page polls for progress and appends sanitized output. Run one step at a time in the shared workspace, preserving compound commands and documented working-directory changes. Mark a flow unsupported if its required shell state cannot be preserved. Stop at the first failure and mark later steps unrun. Exit zero passes an ordinary command. A passing baseline gets **Passed**.
4. For a README failure, make one bounded `gpt-6.2-sol` request with the cleaned README, failed step and error, and script names from the pinned root `package.json`. Show the cause and certainty. Treat repository text and model output as untrusted. Freeze one exact README-only diff when the model is confident and the validator can account for the original setup. The validator accepts one correction to a missing npm check script with an unambiguous equivalent, or one missing prerequisite added immediately before the failed step. Any added script must already exist in the pinned `package.json`. Every other command remains in its original order, and an insertion keeps the failed command itself. Withhold the diff if the cause is uncertain, the exact patch cannot be shared, or any required step is removed, skipped, or weakened. A blocked network download is **Not supported here**.
5. For Run 2, stage the same pinned commit in a second fresh sandbox with the identical runtime profile and apply the frozen diff. Extract the amended plan and replay from step one. Carry over zero files, caches or processes from Run 1. Publish **Verified fix** only when every required step in the full amended plan passes. Skipped, blocked, timed-out, incomplete or failed required steps leave the fix **Unverified**.
6. Publish a read-only report with the pinned commit, runtime profile, both attempts in order, the first failure and error, the cause and certainty, the exact diff and the verdict. Save the input, cached input, cache write, and output token counts returned by OpenAI. Show the OpenAI cost calculated at standard rates and flag missing usage explicitly. The report and its stored run output expire 30 days from creation. Five curated reports are permanent.

## Pages

| Page | Content |
| --- | --- |
| `/` | A plain-language description of the cloud check and a GitHub URL form with sample replay nearby. Four full-width sections explain the process, show a sample README change, link all five saved reports, and describe what the check supports. The sample switches between the change and the fixed excerpt and copies the replacement command. Run limits show the applicable message and retry time. |
| `/runs/:runKey` | Show the README setup steps and their status beside a live, copyable log. Show the first failure and the recorded diagnosis when available. Stack the panes on narrow screens. Keep this page open to advance the check. Show a stop action while active and a report link when finished. |
| `/reports/:slug` | Lead with the outcome, then show the recorded date, commit, per-step status and an output excerpt or recorded HTTP response. A verified fix shows the complete fresh run in the summary. Give one next action for the result. Keep the full log, reproduction commands and technical timeline collapsed. The technical timeline keeps both attempts, runtime, exact diff, time and AI cost. Fictional samples leave out repository links. Missing or expired reports explain what to try next. |

The header theme control remembers the selected mode in the browser. Terminal surfaces use the same palette in both modes. The prompt is soft purple, executable names are soft cyan, options are soft orange, and output is grey. Green marks passed steps, red marks failed steps, and yellow marks edits.

Explain each command in a short sentence and show its recorded elapsed time, result and README line. Mark steps that were never reached. Keep full timestamps, runtime details and token counts under closed Technical details controls. Show terminal output live during the check and under Full log in the saved report. Show sandbox and command entries when supported by the recorded state, and label sample replay as playback of saved evidence. Show total elapsed time and OpenAI cost when recorded, including partial cost when some usage is missing. The existing timestamps can measure a normal terminal attempt from admission. Completion time is unavailable for a check that ends before a sandbox or after the last attempt without a recorded terminal timestamp. Present a reason and a next step for unsupported or unfinished checks.

## Types

These are the data shapes returned to the browser. Strings used for times are ISO 8601 UTC. Commands, errors and diagnosis shown here are sanitized display text.

```ts
type Step = {
  position: number
  readmeLines: [number, number]
  command: string | null
  kind: 'COMMAND' | 'HTTP_READINESS'
  required: true
  status: 'PENDING' | 'STARTING' | 'RUNNING' | 'PASSED' | 'FAILED'
        | 'BLOCKED' | 'TIMED_OUT' | 'INCOMPLETE' | 'SKIPPED' | 'UNRUN'
  startedAt: string | null
  finishedAt: string | null
  exitCode: number | null
  readinessEndpoint: string | null
  httpStatus: number | null
  outputTruncated: boolean
  message: string | null
}

type RuntimeProfile = {
  imageRevision: string
  nodeVersion: string
  npmVersion: string
  vcpus: number
  memoryMiB: number
  limitsId: string
  networkPolicyId: string
}

type Run = {
  attempt: 'BASELINE' | 'VERIFICATION'
  commitSha: string
  profile: RuntimeProfile
  status: 'QUEUED' | 'RUNNING' | 'PASSED' | 'FAILED' | 'BLOCKED'
        | 'TIMED_OUT' | 'INCOMPLETE' | 'CANCELLED'
  steps: Step[]
  firstFailurePosition: number | null
  startedAt: string | null
  finishedAt: string | null
}

type OutputChunk = {
  cursor: number
  attempt: Run['attempt']
  stepPosition: number
  text: string
}

type Report = {
  slug: string
  repositoryUrl: string
  commitSha: string | null
  baseline: Run | null
  verification: Run | null
  diagnosis: string | null
  diagnosisStarted?: boolean
  diagnosisModel?: 'gpt-6.2-sol' | null
  certainty?: 'likely' | 'uncertain' | null
  modelUsage?: {
    model: 'gpt-6-luna' | 'gpt-6.2-sol'
    inputTokens: number
    cachedInputTokens: number
    cacheWriteTokens: number
    outputTokens: number
    costUsd: number
  }[]
  modelUsageIncomplete?: boolean
  elapsedMs?: number | null
  readmeDiff: string | null
  output: OutputChunk[]
  verdict: 'PASSED' | 'VERIFIED_FIX' | 'UNVERIFIED' | 'NOT_SUPPORTED'
  message: string | null
  createdAt: string
  expiresAt: string | null
}

type RunProgress = {
  phase: 'PREPARING' | 'BASELINE' | 'DIAGNOSING' | 'VERIFICATION' | 'COMPLETE'
  repositoryUrl: string
  commitSha: string | null
  baseline: Run | null
  verification: Run | null
  output: OutputChunk[]
  nextCursor: number
  reportUrl: string | null
  createdAt?: string
  diagnosis?: string | null
  diagnosisStarted?: boolean
  diagnosisModel?: 'gpt-6.2-sol' | null
  certainty?: Report['certainty']
  readmeDiff?: string | null
  modelUsage?: Report['modelUsage']
  modelUsageIncomplete?: boolean
  elapsedMs?: number | null
  message?: string | null
  verdict?: Report['verdict'] | null
}
```

`diagnosisStarted` indicates that the failure review intent was persisted. Show the diagnosis model when recorded usage identifies it. The public projection exposes individual display fields and excludes sandbox session, command launch, lease and submission identifiers.

Stage 3.5 routes both models through a server transport that takes an explicit API key. The request defaults to the server's `OPENAI_API_KEY`. The transport has no access to sandbox credentials or repository code execution. Persist each model request intent before dispatch so a lost reply cannot trigger a second paid call. Keep recorded usage for incomplete model replies.

The report verdict summarizes the check. A baseline scope or network-policy block is `NOT_SUPPORTED`. An unevaluated or unsuccessful fix is `UNVERIFIED`. Keep specific timeout, cancellation, incomplete and blocked outcomes in the relevant `Run.status`, with the reason in the step or report message. If preparation ends before a run exists, the report message carries the reason.

## API routes

| Request | Response and behavior |
| --- | --- |
| `POST /api/runs` with `{ repositoryUrl }` and `Idempotency-Key` | `202` with `{ runKey, runUrl }` if admitted. A retry returns the same handle. Reusing the key for another URL returns `409`. An unsupported pre-check returns `422` with `{ checks }`. A selection service outage returns `503` before admission. Return `429` with `Retry-After` when a pre-check or run limit is reached. |
| `GET /api/runs/:runKey?after=<cursor>` | `200` with `RunProgress` and new output. Read persisted state only. Cursor `0` starts at the beginning. |
| `POST /api/runs/:runKey/progress` | `202` with `{ runUrl }`. Advance one unit of work or return promptly if another request holds the lock. Further calls after completion return the same acknowledgement. |
| `POST /api/runs/:runKey/cancel` | `202` with `{ runUrl }`. Persist cancellation and stop the active sandbox. Repeated calls converge on the same cancellation or already terminal result. |
| `GET /api/reports/:slug` | `200` with `Report` for an available published report. `404` for an unknown, unpublished or expired report. |

Return errors as `{ error: { code, message } }`. Use `400` for malformed input, `404` for unknown handles, `409` for an idempotency conflict and `429` for rate limits. Return unsupported pre-checks inline. Use separate unguessable live keys and report slugs. Keep capability URLs out of logs and caches. The report link grants read access only.

## Anonymous run limits

Admit up to **5 checks per visitor per rolling hour** and **30 checks site-wide per rolling 24 hours**. One accepted submission counts once toward both limits and includes its automatic verification attempt. Idempotent retries, progress polling and viewing reports do not consume quota.

Derive the visitor key in memory with a server-keyed HMAC of the canonical client IP from Vercel's trusted request metadata. Visitors on the same public IP share the hourly limit. If trusted metadata is missing, decline the submission and keep the examples available. Never write raw IP addresses or client IP headers to storage, logs or telemetry. Keep the visitor key for the one-hour window and keep admission timestamps for the 24-hour site-wide window. [Vercel request headers](https://vercel.com/docs/headers/request-headers#x-forwarded-for).

Before any GitHub reads, return an existing run for an idempotent retry or reserve one of 10 pre-checks per network and 40 site-wide per rolling hour. Serialize the reservation with a database lock. Remove reservations at the one-hour cutoff both when the gate runs and in the once-per-minute retention sweep. After a successful pre-check, use the run admission lock to check both run quotas and save the pinned draft and admission record in one transaction. On `429`, show the applicable message, retry time and the **Try a broken README** action. If both limits in one gate apply, use the later retry time.

## Supabase tables

Use foreign keys from attempts to reports, steps to attempts and output to steps. Keep tables in an unexposed schema with row-level security. Grant the Data API's run functions only to the server database role. The browser receives sanitized fields through MistClone's routes. [Supabase API security](https://supabase.com/docs/guides/api/securing-your-api).

| Table | Contents and constraints |
| --- | --- |
| `reports` | One draft per submission. Internal ID, unique live key, unique report slug, unique submission key, normalized URL, pinned SHA, phase, cancellation request, lease owner, lease expiry and generation, diagnosis, frozen exact diff, verdict, publication time, creation and expiry. Only curated reports may have no expiry. |
| `runs` | One row per attempt, unique on `(report_id, attempt)`. Commit SHA, immutable runtime profile, status, first failure, timestamps, fixed sandbox expiry and server-only sandbox ID. Run 2 records the identity of the exact diff it applied. |
| `steps` | Unique `(run_id, position)`. Plan reference and README span, required status, result, sanitized display fields, deadlines, server-only launch ID and process ID, and output read offset. Keep the executable plan and documented probe target under supervisor control inside the sandbox. |
| `step_output` | Sanitized text chunks keyed by step and source range to make retries safe. A monotonically increasing cursor within each report orders delivery. |
| `run_admissions` | One record per admitted report. Store the admission timestamp and a nullable visitor key. Clear expired visitor keys and delete expired admission records in the retention sweep. Count only rows within the applicable window. |

At the 30-day deadline, refuse reads and advances even before cleanup runs. A scheduled retention sweep deletes expired reports and cascades to their runs, steps and output.

## Deadlines and safe progress

| Work | V1 limit |
| --- | --- |
| Live page | One progress call followed by a read, about every 2 seconds while open, with no overlapping calls from the same page. |
| Web request | 30-second application budget with a 40-second writer lease. Set the deployed Vercel function maximum above 40 seconds. Bound every outbound operation by the request time remaining. Use a generation number to reject stale writes. [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration). |
| Preparation and diagnosis | 60 seconds wall time per phase, including retries. Preparation timeout ends incomplete. Diagnosis timeout leaves the fix unverified and the diff unavailable. |
| Sandbox attempt | 10 minutes wall time from creation, including staging and idle time. Enforce the fixed expiry in Vercel Sandbox. |
| Ordinary setup command | 5 minutes, capped by remaining attempt time. Stop the process at its deadline and record the timeout. |
| Final server | Probe the documented loopback HTTP endpoint inside Vercel Sandbox for up to 60 seconds from launch, capped by attempt expiry. A final response below 500 passes, including 404. A response of 500 or above fails immediately. Show the actual status, never follow redirects, and stop the server after the check. Early exit fails with “No HTTP response”. An elapsed probe deadline yields “Timed out waiting for HTTP response”. A missing endpoint leaves the step incomplete. |

1. Claim the report lease atomically in Supabase. Before acting on Vercel Sandbox, persist the action intent, step state `STARTING`, stable launch ID and deadline. Concurrent requests can read. Every later write checks the lease generation and expected state. Use the same intent pattern for provisioning and verification startup.
2. Store the original sandbox session ID and provider command ID for reconnecting. Never resume a replacement session. A trusted supervisor outside the repository process’s permissions records the start and final exit code or probe result under the launch ID. Keep those records outside the checkout in storage writable only by the supervisor. Accept completion only from the expected sandbox and launch. A missing process or an unresolved launch leaves the attempt incomplete. Never relaunch an ambiguous step in that attempt.
3. Capture up to 64 KiB of combined output per step and 256 KiB per attempt in bounded sandbox files. Flag truncation separately. Reread the bounded prefix when reconnecting and withhold any trailing bytes needed to redact across chunk boundaries. Commit new sanitized chunks, the processed source offset and any step outcome in one transaction. Withhold unsafe text before it reaches the UI, database or model. Render repository material as plain text.
4. Advance to the next command only after a committed pass. A persisted cancellation request prevents new launches. Closing the page leaves the current command running up to its deadline and pauses further progress. On return, an expired attempt is incomplete. Release or let leases expire after lost requests. Destroy the sandbox on completion or cancellation, with Vercel Sandbox expiry as the cleanup fallback.
5. Before running setup, enforce the ADR’s ingress, egress, resolver and internal-service restrictions. Run repository code without application credentials or permission to modify supervisor records. Block execution if these boundaries cannot be established.

## Build order

1. Build the first screen with the paste box and five sample report links. Use sample data to exercise the live and report pages, including a pass, a verified repair and a repair that fails verification.
2. Wire up real Run 1. Pin the commit, select steps and show persisted output and the first failure from Vercel Sandbox.
3. Add README diagnosis and the exact diff, then Run 2 and report publication. Use deterministic tests for retries, admission limits under concurrent submissions, and skipped, incomplete and timed-out steps. Keep the clean Vercel Sandbox run of MistClone’s own README in Stage 4.
4. Deploy after checking service and model access, sandbox isolation and reconnect behavior, expiry and report cleanup in the target environment.
