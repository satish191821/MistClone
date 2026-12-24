---
name: mistclone-design
description: Design MistClone’s web flow, run isolation, and report model once the demo scope is agreed.
---

# Design MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, `docs/problem.md`, `docs/stages/02.md`, and any existing `docs/design.md` and `docs/adr/001-sandbox.md`.

## Steps

1. Use the checklist to select the active Design task. Research service capabilities, limits, cost, and model availability where the task depends on them.
2. Trace a public GitHub URL to a pinned commit, ordered README steps, isolated execution, live output, diagnosis, and a shareable report. Define API shapes, state transitions, and report fields.
3. Compare feasible hosting and runner options. Document environment isolation, limits, network access, credentials, log sanitization, and how a long-running command can pass a bounded readiness check.
4. Define step selection, a full clean replay of the exact diff, and the access and retention policy for shared output. Record answers to the participant’s design questions alongside the decisions.
5. Use `api-and-interface-design` for relevant interface decisions and `documentation-and-adrs` for ADRs. Connect each design decision to the acceptance criteria or record the unresolved constraint.

## Outputs

`docs/design.md`, `docs/adr/001-sandbox.md`, and the applicable evidence in `docs/stages/02.md` and `CODEX_EVIDENCE_PACK.md`.

## Done check

The design covers the full flow, runner boundary, Verified fix rule, report policy, service tradeoffs, and remaining checklist items.

## Do not

Write application code during setup work, assume account access from a model name alone, or use real service calls as automated tests.

This stage is done only when every box in the checklist in `docs/stages/02.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `researcher`, `architect`, `scribe`.
Specialist: Codebase Onboarding Engineer + DX Engineer.
End of task: append the ledger row, then commit.
