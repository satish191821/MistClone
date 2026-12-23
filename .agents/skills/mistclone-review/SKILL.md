---
name: mistclone-review
description: Review MistClone changes for misleading verification, incorrect reporting, and boundary regressions.
---

# Review MistClone

From the repository root, read `docs/stages/05.md` and `REQUIREMENTS.md`.

Trace verified status back to the recorded commit, environment, and every required step. Review the handling of untrusted README text, generated suggestions, and captured output. Cite concrete findings and prioritize their impact.

Update the stage file with the work performed, decisions, links, and actual checks. Record the model, effort, and tools used when known.
This stage is done only when every box in the checklist in `docs/stages/05.md` is ticked. Tick the boxes in the same commit as the work.
Agents to spawn: `reviewer`, then `builder` for fixes.
Specialist: AI-Generated Code Security Auditor.
End of task: spawn `scribe` to append the ledger row, then commit.
