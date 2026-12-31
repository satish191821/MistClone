# MistClone

MistClone checks whether a public GitHub repository’s README setup works. It pins the commit, runs the documented commands in a fresh Vercel Sandbox, and shows the first failure in a shareable report. When the evidence supports a README edit, MistClone shows the exact diff and reruns the full amended setup in a second clean sandbox at the same commit. The report shows **Verified fix** only if every required step passes.

[Open MistClone](https://mistclone.vercel.app) · [See example reports](https://mistclone.vercel.app/examples)

## Supported repositories

MistClone supports public GitHub repositories with a root `package.json`, a root `package-lock.json` or `npm-shrinkwrap.json`, and an ordered Linux npm setup in README code blocks. If the setup is unclear, AI can select the relevant commands before admission. The check and report show the selected and omitted lines. A passing result covers the selected commands. Checks run without credentials or interactive input, with outbound access limited to the npm registry.

An unsupported result explains what blocked the check and lets you try another repository.

## Testing and local development

Run `npm run dev` and open [the local site](http://127.0.0.1:3000). Use `npm run lint` and `npm run typecheck` to check source changes.

## Setup

From the repository root, use Node.js 24 and npm.

```bash
npm ci
npm test
npm run build
```

## Read a report

**How do I know?** shows the date, pinned commit, and recorded status and output for each step. For a verified fix, the top section lists the steps from the second, clean run. Open **Full log** for the original failure and both attempts, and **Technical details** for the exact README diff and runtime profile. **What now?** gives the next action for the result you got.

## Optional real checks

The setup above and the saved examples work without service credentials. To submit live repository checks from your own MistClone instance, configure these server-side settings.

| Setting | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL. Apply the migrations in [supabase/migrations](supabase/migrations/) to your project before enabling submissions. |
| `SUPABASE_SECRET_KEY` | Supabase server secret for admission, run storage, and reports. |
| `VERCEL_OIDC_TOKEN` | Authorizes Vercel Sandbox to start a new session per attempt. Vercel supplies the token on its platform. For local development, link your Vercel project and pull a development token. [Vercel Sandbox authentication](https://vercel.com/docs/sandbox/concepts/authentication). |
| `OPENAI_API_KEY` | Enables README command selection during pre-check and diagnosis of failed runs. |

Keep secrets in an ignored local configuration file such as `.env.local` or in your hosting provider’s server-side settings. Keep them out of the repository and the sandbox. For a local check, start `npm run dev` and open [http://127.0.0.1:3000](http://127.0.0.1:3000).
