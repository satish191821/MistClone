# MistClone

Test your README before your users do.

[Open MistClone](https://mistclone.vercel.app) · [Watch a real check](https://mistclone.vercel.app/runs/a0d1cb45-20ef-47f5-bf10-71739addcdc5)

## What it does

1. **Run** the README setup at a pinned commit in a fresh sandbox.
2. **Find** the first failed step and show its output.
3. **Fix** the README with an exact proposed diff when the evidence supports one.
4. **Prove** the change by running the full setup from step one in a second clean sandbox. MistClone marks it verified only if every required step passes.

## Who it is for

- Maintainers checking a project before a release.
- Students checking a repo before a recruiter opens it.
- Hackathon teams checking a project before judging.

## Limits

| Limit | Current support |
| --- | --- |
| Repositories | Public GitHub repositories for Node.js, with a root `package.json` and `package-lock.json` or `npm-shrinkwrap.json`. |
| Setup | One ordered Linux npm setup in README code blocks. Commands that need credentials, interactive input, or an external database are not supported. |
| README size | Up to 128 KiB; each line can be up to 8,192 characters. |
| Pinned project archive | Up to 16 MiB. |
| Check rate | 5 checks per network each hour; 30 checks across the site each day. |
| Network access | Sandbox setup commands can reach the npm registry. |

## 100 real projects

The pre-check accepted 48 of 100 pinned public projects: 31 with setup steps and 17 with install steps only. It did not accept the other 52. **Accepted means the pre-check admitted a project; it does not mean its setup passed.** The survey did not run repository commands. [Read the results and method](docs/evidence/repository-precheck-100.md).

## Check it yourself

1. Open [MistClone](https://mistclone.vercel.app).
2. Submit a public GitHub repository URL that meets the limits above.
3. Open the report and review the pinned commit, step output, and result. If MistClone proposes a README diff, the report shows whether the full second run passed.

## Setup

Use Node.js 24 from the repository root:

```bash
npm ci
npm test
npm run build
```

## How it was built

MistClone was built with Codex in eight stages:

1. [Understand](docs/stages/01.md) — merged and tagged.
2. [Plan](docs/stages/02.md) — merged and tagged.
3. [Build](docs/stages/03.md) — merged and tagged.
4. [Test](docs/stages/04.md) — merged and tagged.
5. [Review](docs/stages/05.md) — in an open pull request.
6. [Document](docs/stages/06.md) — in an open pull request.
7. [Ship](docs/stages/07.md) — not finished yet.
8. [Automate](docs/stages/08.md) — not finished yet.

See the [task ledger](docs/evidence/ledger.md) and [roadmap](docs/roadmap.md).
