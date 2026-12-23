# Problem and competitors

Public GitHub maintainers and teams onboarding developers lose time when a README quickstart drifts. New contributors often discover the break first. Maintainers need the failing step and evidence that the documentation change works on a clean machine.

## What existing tools do

| Tool | What it does | Gap relative to MistClone's planned workflow |
| --- | --- | --- |
| [FreshClone by ergishasani](https://github.com/ergishasani/freshclone#readme) | CLI and GitHub Action that run marked README blocks in disposable Docker and can check application readiness. | Maintainers select the blocks and make the documentation repair. Its README explicitly rules out automatic repair. |
| [FreshClone by Nithinfgs](https://github.com/Nithinfgs/freshclone#readme) | Local CLI that uses a clean working copy and stripped environment, diagnoses common failures, and exports reports. | Commands run on the host. Automatic patching and clean rerun verification are not confirmed. |
| [README Proof by Ps23102004](https://github.com/Ps23102004/readme-proof#readme) | Closest web competitor. Accepts a GitHub URL, streams progress, proposes a README diff, and tests the model's verification commands in a fresh Vercel sandbox. | The [live repair path](https://github.com/Ps23102004/readme-proof/blob/main/lib/stages.ts#L70-L100) verifies a separately generated command list. Applying the exact diff to the baseline commit and rerunning the amended README is not confirmed. Share links for new runs are not confirmed. |
| [readme-ci](https://github.com/ondraulehla/readme-ci#readme) | CLI and Action with Docker and E2B runners. Repair mode [edits the Markdown and checks it again](https://github.com/ondraulehla/readme-ci/blob/main/src/fix.ts#L183-L219), starting a [new session](https://github.com/ondraulehla/readme-ci/blob/main/src/index.ts#L26-L43). | Strong overlap on the repair loop. A hosted, shareable comparison tied to a pinned repository commit is not confirmed. |
| [RepoProof by ssamba1](https://github.com/ssamba1/repo-proof#readme) | Agent skill and CLI that propose README corrections and [rerun the entire extracted quickstart](https://github.com/ssamba1/repo-proof/blob/main/proof/scripts/verify.py#L101-L130) with the corrected command. | Uses a fresh temporary copy with Docker or a local subprocess. A hosted two-run report is not confirmed. |
| [DocsPulse](https://github.com/skd-33/docspulse#how-verification-works) | Python/pip CLI and Action that test a proposed replacement command before labeling it verified. | Verification is at the corrected command level. The published workflow covers Python/pip. |
| [readme2demo](https://github.com/alphacrack/readme2demo#readme) | Generates tutorials and demo videos after replaying a distilled setup path in a fresh Docker container. | The replay verifies generated instructions. Repair and verification of the source README diff are not confirmed. |

## MistClone's focus

The repair loop already exists. MistClone's planned distinction is an audit trail for public Node.js repositories with an npm lockfile. Paste a URL and get one shareable report showing the pinned commit, first failure, exact README diff, and both runs. A fix earns **Verified fix** only when that diff is applied to a copy of the same commit and every required step in the amended README passes from step one in a second clean sandbox. The demo needs to make that connection visible.

This comparison is based on published documentation and source inspection. Hosted behavior and uptime were not tested.
