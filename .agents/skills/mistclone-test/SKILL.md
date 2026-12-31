---
name: mistclone-test
description: Validate MistClone’s baseline, failure, and replay behavior with controlled fixtures.
---

# Test MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, `docs/design.md`, `docs/stages/04.md`, existing tests, and the repository README when available.

## Steps

1. Build a deterministic suite with known-good, known-broken, and unsupported README fixtures and expected reports. Use fakes or fixtures for external services.
2. Cover first-step and mid-workflow failures, a verified README-only fix, a failed verification, skipped steps, timeouts, and incomplete replay.
3. Assert the exact diff, pinned revision, runtime profile, ordered steps, and outcomes shown on the shareable report.
4. Have a human start the isolated Vercel Sandbox run of MistClone’s README by hand after the normal checks. Record the observed result and any failed step, exit code, or sanitized output.
5. Run the normal checks, record actual commands and results, and link the test artifacts and any remaining gaps.

## Outputs

Fixture and test files, `docs/stages/04.md`, and sanitized manual-run evidence under `docs/evidence/`.

## Done check

Deterministic checks cover passing and failing paths, reports match the recorded runs, and the manually started clean README run has recorded evidence.

## Do not

Call real APIs from automated tests, start the real Vercel Sandbox README run from normal tests or CI, weaken assertions, or omit known verification gaps.

This stage is done only when every box in the checklist in `docs/stages/04.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `tester`, `scribe`.
Specialist: Test Automation Engineer.
End of task: append the ledger row, then commit.
