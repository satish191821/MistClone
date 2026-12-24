---
name: mistclone-build
description: Implement the MistClone workflow in small, usable slices that follow the agreed design.
---

# Build MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, `docs/design.md`, `docs/adr/001-sandbox.md`, and `docs/stages/03.md`.

## Steps

1. Start with one supported, reproducible Node.js/npm fixture. Assign each independent module to a builder with an explicit file scope and its tests.
2. Implement URL validation and commit pinning, README extraction and classification, and an ordered E2B run with live output and first-failure handling.
3. Connect diagnosis and the exact README diff to a second clean sandbox using the same commit and runtime profile. Implement the report and Verified fix status using completed required steps.
4. Wire the submission and share flows to the committed API and storage model. Define the agreed npm scripts when the first package.json lands.
5. Run the agreed test, lint, and type checks. Review the integrated diff and demonstrate the fixture through submission and report.

## Outputs

Scoped implementation and tests, the first `package.json` and npm lockfile when needed, plus fixture and demonstration links in `docs/stages/03.md`.

## Done check

A reproducible supported fixture reaches a shareable report, the exact diff can be replayed, and the project checks pass.

## Do not

Run README commands outside E2B, expose service credentials to the runner, add dependencies or change the Supabase schema without approval, or mark partial replay as verified.

This stage is done only when every box in the checklist in `docs/stages/03.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `builder`, `reviewer`, `helper`, `scribe`.
Specialist: Developer Tooling Engineer.
End of task: append the ledger row, then commit.
