# MistClone Requirements

Status: Stage 1 (Understand), draft for review.

## Problem and audience

README setup commands can drift as a project changes. The next contributor often discovers the break after spending time trying to reproduce the setup. MistClone gives public GitHub maintainers a reproducible report they can act on and gives new contributors a way to check a project's setup before troubleshooting it themselves.

**Product promise.** Paste a public GitHub repository link. MistClone runs the README setup in a clean environment, shows the first failure, and checks whether a suggested documentation edit fixes it on a fresh run.

**What makes it distinct.** The shareable report ties a specific README command and error to a reviewable documentation diff and the result of rerunning the full setup. A maintainer can see what failed, what changed, and whether that change worked for the tested revision and environment.

## Core flow and acceptance criteria

| Step | Acceptance criteria |
| --- | --- |
| Submit | Accept a supported public GitHub repository URL, resolve a commit, and identify the README and ordered setup steps to be tested. Give a clear status when the repository or workflow cannot be evaluated. |
| Run | Execute the supported steps in order in a fresh temporary cloud environment. Stream output to the website. Stop at the first failure and show the command, error output, and any subsequent steps left unrun. |
| Diagnose | Explain the likely cause using the README and run evidence. Show a proposed README diff when the evidence supports one. Report uncertainty when a useful documentation fix cannot be established. |
| Verify | Apply the README diff to a temporary copy of the same commit. Rerun the complete revised setup from step one in a second clean environment using the same runtime profile. Display **Verified fix** only after every required step completes successfully. |
| Share | Provide a report link with the tested commit, environment, step outcomes, failure details, proposed diff, and verification result when available. |

An original run that passes gets a **Passed** result. A blocked, timed-out, incomplete, or failing rerun stays **Unverified**. Verification applies to the displayed revision, environment, and workflow.

## Proposed scope for the deadline

- Start with public GitHub repositories that document one linear Linux setup flow in fenced shell blocks. Confirm the first supported ecosystem during design. Node.js projects with an npm lockfile are the proposed starting point.
- Treat repositories and their output as untrusted. Use disposable, isolated runs with no application credentials or access to internal services, bounded execution, and restricted network access for approved setup traffic. Surface interactive, credential-dependent, and unsupported setup steps as such.
- Start with a small, reproducible demo repository showing a README-only repair. Include a passing setup and a fix that fails verification to demonstrate both outcomes.

## Decisions for design

- Confirm the first supported ecosystem and define how setup sections and required steps are selected.
- Define completion for setup workflows that end with a long-running server. A bounded readiness check is one option.
- Select the web stack, cloud execution environment, and reporting storage after checking availability, cost, and isolation capabilities.
- Decide which output is safe for a share link and how long reports are retained.
