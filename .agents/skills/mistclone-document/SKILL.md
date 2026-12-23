---
name: mistclone-document
description: Write reviewer-facing MistClone usage and setup documentation grounded in the working build.
---

# Document MistClone

From the repository root, read `docs/stages/06.md` and `REQUIREMENTS.md`.

Check commands against the actual build and capture the prerequisites. Explain the report fields and the exact scope of a verified result. Link a sanitized example when available.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/06.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `documenter`.
Specialist: Technical Writer + DX Engineer.
End of task: spawn `scribe` to append the ledger row, then commit.
