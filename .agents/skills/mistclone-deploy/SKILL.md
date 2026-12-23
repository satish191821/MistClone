---
name: mistclone-deploy
description: Prepare and verify publication of MistClone to the chosen platform or as a runnable release.
---

# Deploy MistClone

From the repository root, read `docs/stages/07.md` and `REQUIREMENTS.md`.

Use the selected platform’s deployment tools when available. Verify the public path from URL submission through the final report. Preserve the tested revision and redact sensitive output from release evidence.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/07.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `releaser`.
Specialist: None.
End of task: spawn `scribe` to append the ledger row, then commit.
