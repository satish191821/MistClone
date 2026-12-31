# ADR 001 — Run README setup in fresh Vercel sandboxes

Accepted on 29 December 2026 for Stage 3.4. The live installation, egress and reconnect proof passed. [Stage 3.4 evidence](../stages/03.md#stage-34-real-run-1).

## Current decision

Use one disposable Vercel Sandbox session per attempt. The participant reported that E2B required a non-refundable US$5 payment before use. Vercel Sandbox uses the existing Vercel project and its Hobby session limit accommodates MistClone's ten-minute attempt budget. Admit up to 5 checks per visitor per rolling hour and 30 checks site-wide per rolling 24 hours. Track actual usage during the demo. [Vercel Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing).

Before executing repository code, configure the provider firewall to allow only `registry.npmjs.org`, with no public ingress or access to private services or metadata. Stage the pinned checkout from the application server and keep application credentials server-side. Prove the policy with a locked npm install, a blocked request to a second public hostname, and a reconnect to a running command in the original session before starting app integration. Stop integration if any proof check fails. [Vercel Sandbox firewall](https://vercel.com/docs/sandbox/concepts/firewall), [JavaScript SDK](https://vercel.com/docs/sandbox/sdk/javascript).

The open run page drives short requests. Supabase leases and persisted launch intent protect against duplicate launches. Reconnect to the original session and detached command by ID, with a fixed expiry. An unresolved launch is incomplete. Stop the session when the attempt ends. A provider network block is **Not supported here** and a deadline is **Timed out** or **Incomplete**, as specified in the design. Keep both separate from README failures. [V1 design](../design.md).

The ordered setup scope, 60-second loopback readiness check, 30-day report retention, five permanent examples and fresh-sandbox verification rule carry forward from the original decision below. Stage 3.4 introduced the baseline run. Stage 3.5 added the clean verification run.

## Fallback

[SandBase](https://www.sandbase.ai/sandbox) is a candidate fallback. Its public documentation says network controls depend on the provider and template. Before adopting it, verify deny-by-default egress with the npm allowlist, blocked external and internal destinations, and reconnect behavior on the exact template. [Roadmap](../roadmap.md).

## Historical decision — E2B, 24 December 2026

Accepted for V1 on 24 December 2026. Implementation and live isolation checks are pending.

## Decision

Use one disposable E2B sandbox per attempt. The open run page triggers short Vercel requests to advance setup. Supabase stores progress between requests. This keeps V1 small enough for one maintainer to operate without a separate worker. The [acceptance criteria](../../REQUIREMENTS.md#core-flow-and-acceptance-criteria) require a reproducible first failure and a clean replay of the proposed README edit. Only E2B executes untrusted setup commands and dependency scripts.

## Three answers from the participant

1. **Which commands run?** Run the setup commands from the README code blocks in order. For V1, take every required command in the single linear Linux setup path across fenced shell blocks in a public Node.js repository with an npm lockfile. Exclude example output and unrelated snippets. Mark ambiguous alternatives, prompts and credential-dependent steps unsupported. Never silently skip them or invent replacements.
2. **When does a final server pass?** Probe the documented loopback HTTP endpoint inside E2B for up to 60 seconds from launch, even between page requests. The first final HTTP response below 500 passes, including a 404. A status of 500 or above fails immediately. Always show the actual status in the live view and report. Never follow redirects. If the server exits early or times out without responding, fail the check and show “No HTTP response”. A missing endpoint leaves the step incomplete. Stop the server after the check.
3. **What can people share and for how long?** Anyone with an unguessable report link can read the repository, pinned commit, runtime profile, ordered steps and outcomes, errors, proposed README fix and both runs. Show missing fixes or attempts as unavailable. Hide secrets. Delete the report and its stored run output after 30 days from creation and expire the link. Keep only the five curated example reports permanently.

## Runner comparison

Published USD rates and limits checked 24 December 2026. Account access, remaining credits and actual workload cost are **not confirmed**.

| Runner | Price and free allowance | Maximum continuous run | Network control |
| --- | --- | --- | --- |
| [E2B](https://e2b.dev/pricing) | Hobby $0/month plus usage, $100 one-time credit. $0.000014 per vCPU-second plus $0.0000045 per GiB-second of memory. Pro $150/month plus usage. | Hobby 1 hour, Pro 24 hours | [Deny outbound by default and allow specific domains or IP ranges](https://docs.e2b.dev/network/internet-access). Domain rules need explicit DNS restrictions. |
| [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | Standard hosted runner minutes are free for public repositories. [Metered 2-core Linux x64](https://docs.github.com/en/billing/reference/actions-runner-pricing) costs $0.006/minute. | [6 hours per hosted job](https://docs.github.com/en/actions/reference/limits) | [Public internet by default](https://docs.github.com/en/actions/concepts/runners/private-networking). Enforceable per-job domain restrictions on standard runners are **not confirmed**. |
| [Vercel Sandbox](https://vercel.com/docs/sandbox/pricing) | Hobby includes 5 active CPU hours, 420 GB-hours of memory, 5,000 creations and 20 GB transfer monthly. Pro compute costs $0.128/active CPU-hour plus $0.0212/GB-hour. | Hobby 45 minutes, Pro 24 hours | [Firewall](https://vercel.com/docs/sandbox/concepts/firewall) supports deny-all and domain or address rules. |

**Why E2B?** It gives the demo a full hour on Hobby, explicit outbound controls and a runner independent of the web host. For example, two ten-minute attempts at 2 vCPUs and 2 GiB cost about $0.044 in E2B compute before credits. Fresh replay pays for installation twice.

**What we give up.** GitHub Actions offers free public CI and longer jobs, but we cannot rely on the required network boundary there. Vercel Sandbox is a viable alternative with recurring free usage and one fewer vendor. We prefer E2B’s extra 15 minutes of Hobby runtime and independent deployment. We take on a second provider and a finite credit. Revisit Vercel if measured runs fit comfortably within 45 minutes and recurring cost matters more.

## How a run survives a web request

1. The website validates the submission, pins the commit and stages a pristine copy in E2B. Save the sandbox ID and a fixed expiry in Supabase. Keep each request within the [Vercel function limit](https://vercel.com/docs/functions/configuring-functions/duration).
2. Each request takes a per-run lock in Supabase and reads the current step. Atomically mark a pending step as starting before launching it in the background in E2B. Save its process ID with the attempt and step, then release the lock. Concurrent requests can read progress. Only the lock holder can advance the run. If a launch cannot be reconciled after a lost request, mark the attempt incomplete instead of launching the same step twice.
3. While the page is open, short requests reconnect by sandbox ID and process ID, save new sanitized output and the step result in Supabase, and start the next step only after a pass. Return promptly if the command is still running. Destroy the sandbox on completion or cancellation.

[E2B’s background command guide](https://docs.e2b.dev/commands/background) documents starting a command and reconnecting to a running process from another request. Set explicit command deadlines within the attempt budget. Capture bounded output in a sandbox file and track the read offset. A command may finish between requests, so the launcher must also record its exit code or server probe result separately, protected from writes by the repository process. A missing process alone proves nothing. Without a trustworthy result, mark the step incomplete.

**What we lose without a worker.** When nobody has the run page open, the current command can continue, but progress collection and the next step wait. Sandbox time still counts. Enforce expiry in E2B and mark an expired run **Incomplete** on the next request, even if the page was closed. Verification stays **Unverified**. A retry starts from step one in a fresh sandbox.

## Isolation and proof

- Before running untrusted code, block public ingress, internal services and metadata access. Keep application credentials outside the sandbox. Deny outbound traffic except approved npm registry access. Disable the implicit resolver allowance and provide a local registry hostname mapping as described in the E2B network guide. Block the run if the policy cannot be enforced. If our network policy blocks a download, stop and show **Not supported here** with the blocked destination sanitized. Never count it as a README failure or propose a README fix for it. If the cause is unclear, report uncertainty.
- Bound output and treat it as untrusted text. Redact secrets across chunk boundaries before streaming, storing, sharing or sending evidence for diagnosis. Withhold unsafe fields, including any diff that cannot be shown exactly. Never publish raw logs.
- Ordinary commands pass on exit zero. Stop at the first failure and mark later steps unrun. A successful baseline earns **Passed**. If the evidence supports a fix, apply the exact displayed README diff to a new copy of the same commit. Extract the amended steps again.
- Start a second fresh sandbox with the same image, Node.js and npm versions, resource limits and network policy. Carry over no files, caches or processes from the baseline. Only a complete replay from step one with every required step passing earns **Verified fix**. A skipped, blocked, timed-out, incomplete or failed required step leaves the fix **Unverified**.
