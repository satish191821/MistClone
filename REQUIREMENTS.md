# MistClone Requirements

Stage 1 is complete. Stage 2 design decisions are recorded below.

## Problem and audience

README setup commands can drift as a project changes. The next contributor often discovers the break after spending time trying to reproduce the setup. MistClone gives public GitHub maintainers a reproducible report they can act on and gives new contributors a way to check a project's setup before troubleshooting it themselves.

**Product promise.** Paste a public GitHub repository link. MistClone runs the README setup in a clean environment, shows the first failure, and checks whether a suggested documentation edit fixes it on a fresh run.

**Product focus.** The shareable report ties a specific README command and error to the exact documentation diff and both runs on the same pinned commit. Other tools already repair and rerun setup instructions. See the [competitor review](docs/problem.md) for the differences in what they replay and report.

## Core flow and acceptance criteria

| Step | Acceptance criteria |
| --- | --- |
| Submit | Accept a supported public GitHub repository URL, resolve a commit, and identify the README and ordered setup steps to be tested. Give a clear status when the repository or workflow cannot be evaluated. |
| Run | Execute the supported steps in order in a fresh temporary cloud environment. Stream output to the website. Stop at the first failure and show the command, error output, and any subsequent steps left unrun. Show provider network blocks and time limits as separate outcomes from README failures. |
| Diagnose | Explain the likely cause using the README and run evidence. Show a proposed README diff when the evidence supports one. Report uncertainty when a useful documentation fix cannot be established. |
| Verify | Apply the README diff to a temporary copy of the same commit. Start a new clean machine with the same runtime profile and no state from the baseline run. Run the full revised setup from step one. Display **Verified fix** only after every required setup step passes in that rerun. |
| Share | Provide a report link with the tested commit, environment, step outcomes, failure details, proposed diff, and verification result when available. |

An original run that passes gets a **Passed** result. A partial rerun or a rerun that skips a required step stays **Unverified**, as does a blocked, timed-out, incomplete, or failing rerun. Verification applies to the displayed revision, environment, and workflow.

## Selected stack

- Build the website in Next.js with TypeScript and deploy it on Vercel.
- Run each setup attempt in a fresh Vercel Sandbox session. Store run and report data in Supabase.
- Use the OpenAI API with `gpt-6-luna` to classify README steps and `gpt-6.2-sol` to explain failures and suggested fixes. Verify both model IDs and access with the deployment account before live integration.

## Version 1 scope

- Support public GitHub Node.js projects with an npm lockfile and an ordered Linux npm setup documented in README code blocks. When deterministic parsing is inconclusive, classify and validate a subset before admission. Show the scope of a passing subset and disclose omitted commands. A full amended setup is required for **Verified fix**.
- Treat repositories and their output as untrusted. Use disposable, isolated runs with no application credentials or access to internal services, bounded execution, and restricted network access for approved setup traffic. Surface interactive, credential-dependent, and unsupported setup steps as such.
- Start with a small, reproducible demo repository showing a README-only repair. Include a passing setup and a fix that fails verification to demonstrate both outcomes.

Admit up to 5 checks per visitor per rolling hour and 30 checks site-wide per rolling 24 hours.

## Design decisions

The design defines setup selection and the sanitized output allowed on share links. ADR 001 records Vercel Sandbox selection and the original E2B decision, the 60-second readiness check, 30-day report retention, and five permanent examples. [Design](docs/design.md), [Sandbox decision](docs/adr/001-sandbox.md).

Verify account access, costs under the demo workload, and isolation before live integration.
