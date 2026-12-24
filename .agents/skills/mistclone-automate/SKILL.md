---
name: mistclone-automate
description: Automate reproducible MistClone checks and capture repeatable challenge evidence.
---

# Automate MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, the deterministic fixtures, the release evidence, and `docs/stages/08.md`.

## Steps

1. Use `ci-cd-and-automation` to wire a GitHub Action that runs the deterministic README failure-and-repair fixture for relevant changes.
2. Assert that failed, incomplete, and skipped replay stays unverified. Keep external dependencies behind fakes and keep the real E2B README run manual.
3. Connect the verification badge to the reported result. Add the approved recurring re-verification workflow and record how its output is checked.
4. Implement or verify the approved MCP and skill entry points against fixtures. Have the tester check CI output and capture the first completed workflow run.

## Outputs

Workflow definitions and fixture checks, an approved status badge or integration entry point, and `docs/stages/08.md` with links to observed results.

## Done check

CI completes an observed run, the regression guards fail on false verification, and each enabled integration has reproducible evidence.

## Do not

Put credentials in workflows, run a real E2B test in normal CI, or report scheduled or integration success without an observed result.

This stage is done only when every box in the checklist in `docs/stages/08.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `automator`, `tester`, `scribe`.
Specialist: Developer Tooling Engineer.
End of task: append the ledger row, then commit.
