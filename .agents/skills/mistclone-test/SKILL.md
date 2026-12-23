---
name: mistclone-test
description: Validate MistClone’s baseline, failure, and replay behavior with controlled fixtures.
---

# Test MistClone

From the repository root, read `docs/stages/04.md` and `REQUIREMENTS.md`.

Run deterministic fixtures that distinguish failed steps from skipped ones. Check that unsuccessful, interrupted, and unsupported replays never show a verified result.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/04.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `tester`.
Specialist: Test Automation Engineer.
End of task: spawn `scribe` to append the ledger row, then commit.
