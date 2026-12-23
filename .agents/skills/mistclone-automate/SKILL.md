---
name: mistclone-automate
description: Automate reproducible MistClone checks and capture repeatable challenge evidence.
---

# Automate MistClone

From the repository root, read `docs/stages/08.md` and `REQUIREMENTS.md`.

Automate the controlled fixture and have CI fail when an incomplete or failed replay is marked verified. Retain concise evidence from the observed workflow run.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/08.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `automator`, then `tester`.
Specialist: Developer Tooling Engineer.
End of task: spawn `scribe` to append the ledger row, then commit.
