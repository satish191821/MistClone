<p align="center">
  <img src="src/app/icon.svg" alt="MistClone logo" width="96" height="96">
</p>

# MistClone

**Test your README before your users do.**

Paste a public Node.js repo. MistClone follows its README in a clean cloud sandbox, finds the line that breaks, suggests a fix, and proves the fix in a second clean sandbox.

[![Tests](https://github.com/satish191821/MistClone/actions/workflows/check.yml/badge.svg)](https://github.com/satish191821/MistClone/actions/workflows/check.yml) [![Release](https://img.shields.io/github/v/release/satish191821/MistClone)](https://github.com/satish191821/MistClone/releases/latest) [![Live site](https://img.shields.io/website?url=https%3A%2F%2Fmistclone.vercel.app&label=live%20site)](https://mistclone.vercel.app)

### [Open MistClone](https://mistclone.vercel.app) · [Watch a real check](https://mistclone.vercel.app/runs/a0d1cb45-20ef-47f5-bf10-71739addcdc5) · [See example reports](https://mistclone.vercel.app/examples)
<img width="1280" height="1000" alt="mistclone-result" src="https://github.com/user-attachments/assets/fdbd9db4-a349-49a1-a1f7-f1150b22fe20" />

## What it does

1. **Run** the README setup at a pinned commit in a fresh sandbox.
2. **Find** the first failed step and show its output.
3. **Fix** the README with an exact proposed diff when the evidence supports one.
4. **Prove** the change by running the full setup from step one in a second clean sandbox. MistClone marks it verified only if every required step passes.

## Tech stack

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white) ![OpenAI](https://img.shields.io/badge/OpenAI-412991?style=for-the-badge&logo=openai&logoColor=white) ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white) ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)

| Technology | Use |
| --- | --- |
| Next.js 16 | Web application framework |
| React 19 | User interface |
| TypeScript | Application and service code |
| Vercel | Hosting |
| Vercel Sandbox | Isolated README setup runs |
| Supabase | Run and report storage |
| OpenAI API (GPT-6 Luna, GPT-6.2 Sol) | README step selection and failure diagnosis |
| Vitest | Deterministic tests |
| GitHub Actions | Push/PR checks and live-page monitoring |

## Who it is for

- Maintainers checking a project before a release.
- Students checking a repo before a recruiter opens it.
- Hackathon teams checking a project before judging.

## Limits

| Limit | Current support |
| --- | --- |
| Repositories | Public GitHub repositories for Node.js, with a root `package.json` and `package-lock.json` or `npm-shrinkwrap.json`. |
| Setup | One ordered Linux npm setup in README code blocks. Commands that need credentials or interactive input are not supported. |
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

You need [Git](https://git-scm.com) and [Node.js 24](https://nodejs.org), which includes npm.

1. Get the project: `git clone https://github.com/satish191821/MistClone.git`
2. Open the new `MistClone` folder in your terminal.
3. Install, test and build it:

```bash
npm ci
npm test
npm run build
```

## Testing and local development

Run MistClone locally with `npm run dev`, then open [http://127.0.0.1:3000](http://127.0.0.1:3000).

For setup that uses external services, see [Optional real checks](#optional-real-checks) below.

## Optional real checks

The setup above and the saved examples work without service credentials. To submit live repository checks from your own MistClone instance, configure these server-side settings.

| Setting | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL. Apply the migrations in [supabase/migrations](supabase/migrations/) to your project before enabling submissions. |
| `SUPABASE_SECRET_KEY` | Supabase server secret for admission, run storage, and reports. |
| `VERCEL_OIDC_TOKEN` | Authorizes Vercel Sandbox to start a new session per attempt. Vercel supplies the token on its platform. For local development, link your Vercel project and pull a development token. [Vercel Sandbox authentication](https://vercel.com/docs/sandbox/concepts/authentication). |
| `OPENAI_API_KEY` | Enables README command selection during pre-check and diagnosis of failed runs. |

Keep secrets in an ignored local configuration file such as `.env.local` or in your hosting provider’s server-side settings. Keep them out of the repository and the sandbox.

## How it was built

MistClone was built with Codex in eight stages:

1. [Understand](docs/stages/01.md) — merged and tagged.
2. [Plan](docs/stages/02.md) — merged and tagged.
3. [Build](docs/stages/03.md) — merged and tagged.
4. [Test](docs/stages/04.md) — merged and tagged.
5. [Review](docs/stages/05.md) — merged and tagged `v0.5-review`.
6. [Document](docs/stages/06.md) — merged and tagged `v0.6-document`.
7. [Ship](docs/stages/07.md) — merged and tagged `v0.7-ship`.
8. [Automate](docs/stages/08.md) — merged and tagged `v0.8-automate`; [GitHub Release v1.0.0](https://github.com/satish191821/MistClone/releases/tag/v1.0.0).

See the [Codex Evidence Pack](CODEX_EVIDENCE_PACK.md), [task ledger](docs/evidence/ledger.md), and [roadmap](docs/roadmap.md).
