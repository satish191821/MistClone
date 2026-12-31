import Link from "next/link";
import { findRealReport } from "../lib/real-reports";
import { verdictLabels } from "../lib/presentation";
import { sampleReports } from "../lib/sample-reports";
import { HomeReadmePreview } from "./home-readme-preview";
import { MarkedReadme } from "./marked-readme";
import { SubmitForm } from "./submit-form";

const realReports: { slug: string; title: string; verdict: "VERIFIED_FIX" | "PASSED" }[] = [
  { slug: "a0d1cb45-20ef-47f5-bf10-71739addcdc5", title: "README fix verified", verdict: "VERIFIED_FIX" },
  { slug: "8b53d631-4bb6-4e91-81bb-1b76b7966b2d", title: "Setup passed", verdict: "PASSED" },
];

const samples: Record<string, [title: string, outcome: string]> = {
  "healthy-setup": ["Original setup passes", "Both setup commands pass on the first try."],
  "verified-setup": ["README edit verified", "A missing script is replaced and all steps pass."],
  "unverified-setup": ["Build fails on the second try", "The corrected command reaches a TypeScript error."],
  "readiness-404": ["Server returns 404", "The server answers, so its readiness check passes."],
  "no-http-response": ["Server exits early", "The process exits before the readiness check gets a response."],
};

const supported = "Public GitHub repos that use Node.js, npm and a lockfile.";
const unsupported = [
  "Browser extensions, other languages, pnpm and yarn.",
  "Private repos, or setups that need passwords or keys.",
];

const replayReport = findRealReport("a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;

export default async function Home({ searchParams }: { searchParams: Promise<{ repositoryUrl?: string | string[] }> }) {
  const repositoryUrl = (await searchParams).repositoryUrl;
  const preview = sampleReports.find(({ slug }) => slug === "verified-setup")!;
  const fixedCommand = preview.verification!.steps.find(({ position }) => position === preview.baseline!.firstFailurePosition)!.command;
  const workflow = [
    { label: "Run", tone: "running", sentence: "We follow the README in order, inside a new sandbox.", code: "npm ci", mark: "✓", markTone: "proved" },
    { label: "Find", tone: "broken", sentence: "We stop at the first command that fails and keep its exact error.", code: "npm run verify-setup", mark: "×", markTone: "broken" },
    { label: "Fix", tone: "fix", sentence: "We suggest one exact README change, and say when the cause isn’t clear.", removed: "- npm run verify-setup", added: "+ npm run check-setup" },
    { label: "Prove", tone: "proved", sentence: "We start again from step one in a second sandbox, and every step has to pass.", code: "npm run check-setup", mark: "✓", markTone: "proved", status: "Verified fix" },
  ];

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-intro">
          <p className="eyebrow"><span className="highlight-key" /> README setup checks</p>
          <h1 id="home-title">Does your README <em>hold up?</em></h1>
          <p className="hero-copy">Paste a GitHub link. We <span className="tone-running">follow the setup steps</span> in a clean cloud sandbox, find <span className="tone-broken">the line that breaks</span>, and <span className="tone-proved">test the fix</span> for you.</p>
        </div>
        <SubmitForm replaySlug={replayReport.slug} initialRepositoryUrl={typeof repositoryUrl === "string" ? repositoryUrl : ""} />
        <MarkedReadme report={preview} />
      </section>

      <section id="how-it-works" className="home-section home-short" aria-labelledby="home-workflow">
        <div className="home-section-heading"><h2 id="home-workflow">One check, two clean runs. <span>Nothing carries over between them.</span></h2><Link className="home-link" href="/how-it-works">See the full process <span aria-hidden="true">→</span></Link></div>
        <ol className="home-workflow home-short-workflow">
          {workflow.map(({ label, tone, sentence, code, mark, markTone, status, removed, added }) => <li key={label} className={`tone-${tone}`}><strong>{label}</strong><p>{sentence}</p><code>{removed && added ? <><span className="tone-broken">{removed}</span><br /><span className="tone-proved">{added}</span></> : <>{mark && <span className={`workflow-mark tone-${markTone}`}>{mark} </span>}{code}{status && <span className="tone-proved"> · {status}</span>}</>}</code></li>)}
        </ol>
      </section>

      <section id="report" className="home-section home-split home-sample home-short" aria-labelledby="home-report">
        <div className="home-section-heading">
          <h2 id="home-report">A report you can share. <span>With the change ready to copy.</span></h2>
          <p>It shows both tries, the first error and the README change, so anyone can check it for themselves.</p>
          <Link className="home-link" href={`/reports/${preview.slug}`}>Open the sample report <span aria-hidden="true">→</span></Link>
        </div>
        <HomeReadmePreview diff={preview.readmeDiff!} copyCommand={fixedCommand ?? undefined} animate />
      </section>

      <section id="examples" className="home-section home-short" aria-labelledby="home-examples">
        <div className="home-section-heading"><h2 id="home-examples">See every kind of result. <span>Including the ones that fail.</span></h2><Link className="home-link" href="/examples">Browse all reports <span aria-hidden="true">→</span></Link></div>
        <ul className="home-examples">
          {realReports.map(({ slug, title, verdict }) => <li key={slug}><Link href={`/reports/${slug}`}><strong>{title}</strong><span className="home-example-outcome">Real report</span><span className={`status ${verdict.toLowerCase()}`}>{verdictLabels[verdict]}</span><span className="row-arrow" aria-hidden="true">→</span></Link></li>)}
          {sampleReports.map(({ slug, verdict }) => {
            const [title, outcome] = samples[slug];
            return <li key={slug}><Link href={`/reports/${slug}`}><strong>{title}</strong><span className="home-example-outcome">Sample · {outcome}</span><span className={`status ${verdict.toLowerCase()}`}>{verdictLabels[verdict]}</span><span className="row-arrow" aria-hidden="true">→</span></Link></li>;
          })}
        </ul>
      </section>

      <section id="support" className="home-section home-short home-scope" aria-labelledby="home-scope">
        <div className="home-section-heading"><h2 id="home-scope">What we support. <span>And what we don’t yet.</span></h2><Link className="home-link" href="/support">Full support details <span aria-hidden="true">→</span></Link></div>
        <ul>
          <li><strong className="tone-proved">Yes</strong><span>{supported}</span></li>
          {unsupported.map((description) => <li key={description}><strong className="tone-broken">No</strong><span>{description}</span></li>)}
        </ul>
      </section>

      <section id="coming-next" className="home-section home-short home-coming" aria-labelledby="home-coming-title">
        <div className="home-section-heading"><h2 id="home-coming-title">Coming next. <span>Not available yet.</span></h2></div>
        <div className="home-coming-grid">
          <article><h3>A badge for your README</h3><p>Shows the last result and links to its report.</p><code>README setup verified</code></article>
          <article><h3>Checks from your terminal</h3><p>The same check without opening the website.</p><code>npx mistclone</code></article>
        </div>
      </section>
    </>
  );
}
