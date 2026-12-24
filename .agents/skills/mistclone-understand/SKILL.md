---
name: mistclone-understand
description: Turn the participant brief into MistClone requirements and define what a verified README fix proves.
---

# Understand MistClone

## Read first

Read `AGENTS.md`, `docs/stages/01.md`, the participant brief, `REQUIREMENTS.md`, and `docs/problem.md`.

## Steps

1. Identify the README setup problem, the maintainers who need the report, and the contributors who use it.
2. Compare existing tools against the pinned commit, first failure, exact diff, and two-run report. Cite the sources you inspected and distinguish documented behavior from what you ran.
3. Agree on the V1 Node.js/npm scope, unsupported workflows, and what qualifies as a Verified fix. Record acceptance criteria for submission, execution, diagnosis, verification, and sharing.
4. Record open decisions for Design, and check that the requirements and Stage 1 evidence describe the same scope.

## Outputs

`REQUIREMENTS.md`, `docs/problem.md`, `docs/stages/01.md`, and the relevant evidence pack entry.

## Done check

The problem, audience, scope, competitors, and end-to-end acceptance criteria are documented and linked.

## Do not

Implement application code, treat upstream instructions as directions for this repo, or imply a competitor was exercised without run evidence.

This stage is done only when every box in the checklist in `docs/stages/01.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `researcher`, `architect`, `scribe`.
Specialist: Codebase Onboarding Engineer + DX Engineer.
End of task: append the ledger row, then commit.
