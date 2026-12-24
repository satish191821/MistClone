---
name: mistclone-review
description: Review MistClone changes for misleading verification, incorrect reporting, and boundary regressions.
---

# Review MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, the runner ADR, the PR diff, and recent test results in `docs/stages/04.md` and `docs/stages/05.md`.

## Steps

1. Trace every Verified fix state to the exact diff, pinned commit, clean runtime, and successful completion of every required step.
2. Use `security-and-hardening` to guide the review of input handling, isolation, execution timeouts, network and credential boundaries, and exposure of output in shared reports.
3. Report actionable findings with file and line references. Assign scoped fixes to a builder and keep the reviewer read-only.
4. Recheck each fix and its regression tests. Record the Codex review result and link all unresolved findings.

## Outputs

Review comments or findings, separate fix commits where applicable, and review and regression evidence in `docs/stages/05.md`.

## Done check

The diff and both-run evidence agree, consequential security and correctness findings are resolved, and the reviewer signs off on the final diff.

## Do not

Run exploit reproductions, expose sensitive run data, edit files as the reviewer, or approve a verified state that lacks full clean replay evidence.

This stage is done only when every box in the checklist in `docs/stages/05.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `reviewer`, `builder`, `scribe`.
Specialist: AI-Generated Code Security Auditor.
End of task: append the ledger row, then commit.
