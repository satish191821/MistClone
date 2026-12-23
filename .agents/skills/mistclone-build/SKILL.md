---
name: mistclone-build
description: Implement the MistClone workflow in small, usable slices that follow the agreed design.
---

# Build MistClone

From the repository root, read `docs/stages/03.md` and `REQUIREMENTS.md`.

Start with one supported fixture through the website and runner. Add the proposed diff and replay path. Make the verified state depend on completed replay checks.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/03.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `builder` per independent module, then `reviewer`.
Specialist: Developer Tooling Engineer.
End of task: spawn `scribe` to append the ledger row, then commit.
