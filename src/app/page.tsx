import Link from "next/link";
import { Command } from "./command-text";
import { findRealReport, starterRepositories } from "../lib/real-reports";
import { repositoryName, verdictLabels } from "../lib/presentation";
import { sampleReports } from "../lib/sample-reports";
import { ExampleReportLink } from "./example-report-link";
import { HomeReadmePreview } from "./home-readme-preview";
import { MarkedReadme } from "./marked-readme";
import { SubmitForm } from "./submit-form";

const realReports = [
  { slug: "a0d1cb45-20ef-47f5-bf10-71739addcdc5", summary: "Adding the missing build step made setup pass." },
  { slug: "8b53d631-4bb6-4e91-81bb-1b76b7966b2d", summary: "The original README setup passed on the first try." },
  { slug: "b1745b8a-24b0-48a2-8341-c45391645829", summary: "The server started and answered its health check with HTTP 200." },
  { slug: "2f45f21a-5305-4e2f-961f-121c7102adfc", summary: "A syntax error stopped setup and needs a code change." },
  { slug: "0456c325-e17f-4fa5-b89f-b5f13827afcf", summary: "Correcting the npm script made all setup steps pass." },
];

const supported = "Public GitHub repos that use Node.js, npm and a lockfile.";
const unsupported = [
  "Browser extensions, other languages, or projects that require pnpm or Yarn.",
  "Private repos, or setups that need passwords, keys or a database service.",
];

const replayReport = findRealReport("a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;

export default async function Home({ searchParams }: { searchParams: Promise<{ repositoryUrl?: string | string[] }> }) {
  const repositoryUrl = (await searchParams).repositoryUrl;
  const preview = sampleReports.find(({ slug }) => slug === "verified-setup")!;
  const fixedCommand = preview.verification!.steps.find(({ position }) => position === preview.baseline!.firstFailurePosition)!.command;
  const workflow = [
    { label: "Run", tone: "running", sentence: "We follow the README in order, inside a new sandbox.", code: "npm ci", mark: "✓", markTone: "proved" },
    { label: "Find", tone: "broken", sentence: "We stop at the first command that fails and keep its exact error.", code: "npm run verify-setup", mark: "×", markTone: "broken" },
    { label: "Fix", tone: "fix", sentence: "We suggest one exact README change, and say when the cause isn’t clear.", removed: "npm run verify-setup", added: "npm run check-setup" },
    { label: "Prove", tone: "proved", sentence: "We start again from step one in a second sandbox, and every step has to pass.", code: "npm run check-setup", mark: "✓", markTone: "proved", status: "Verified fix" },
  ];

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-intro">
          <p className="eyebrow"><span className="highlight-key" /> README setup checks</p>
          <h1 id="home-title">Does your README <em>hold up?</em></h1>
          <p className="hero-copy">Paste a public <strong>Node.js repo that uses npm</strong>. We <span className="tone-running">follow the setup steps</span> in a clean cloud sandbox, find <span className="tone-broken">the line that breaks</span>, and <span className="tone-proved">test the fix</span> for you.</p>
        </div>
        <SubmitForm replaySlug={replayReport.slug} initialRepositoryUrl={typeof repositoryUrl === "string" ? repositoryUrl : ""} starterRepositories={starterRepositories} />
        <MarkedReadme report={preview} />
      </section>

      <section id="how-it-works" className="home-section home-short" aria-labelledby="home-workflow">
        <div className="home-section-heading"><h2 id="home-workflow">One check, two clean runs. <span>Nothing carries over between them.</span></h2><Link className="home-link" href="/how-it-works">See the full process <span aria-hidden="true">→</span></Link></div>
        <ol className="home-workflow home-short-workflow">
          {workflow.map(({ label, tone, sentence, code, mark, markTone, status, removed, added }) => <li key={label} className={`tone-${tone}`}><strong>{label}</strong><p>{sentence}</p><div className="home-workflow-commands">{removed && added ? <><Command command={removed} change="removed" /><Command command={added} change="added" /></> : <>{code && <Command command={code} />}{mark && <span className={`status ${markTone === "proved" ? "passed" : "failed"}`} aria-label={markTone === "proved" ? "Passed" : "Failed"}>{mark}{status && ` ${status}`}</span>}</>}</div></li>)}
        </ol>
      </section>

      <section id="report" className="home-section home-split home-sample home-short" aria-labelledby="home-report">
        <div className="home-section-heading">
          <h2 id="home-report">A report you can share. <span>With the change ready to copy.</span></h2>
          <p>It shows both tries, the first error and the README change, so anyone can check it for themselves.</p>
          <ExampleReportLink className="home-link" slug={preview.slug}>Open the sample report <span aria-hidden="true">→</span></ExampleReportLink>
        </div>
        <HomeReadmePreview diff={preview.readmeDiff!} copyCommand={fixedCommand ?? undefined} animate />
      </section>

      <section id="examples" className="home-section home-short" aria-labelledby="home-examples">
        <div className="home-section-heading"><h2 id="home-examples">See every kind of result. <span>Including the ones that fail.</span></h2><Link className="home-link" href="/examples">Browse all reports <span aria-hidden="true">→</span></Link></div>
        <ul className="home-examples">
          {realReports.map(({ slug, summary }) => {
            const report = findRealReport(slug)!;
            return (
              <li key={slug}>
                <ExampleReportLink slug={slug}>
                  <strong>{repositoryName(report.repositoryUrl).split("/").at(-1)}</strong>
                  <span className="home-example-outcome">{summary}</span>
                  <span className={`status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
                  <span className="row-arrow" aria-hidden="true">→</span>
                </ExampleReportLink>
              </li>
            );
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
        <div className="home-section-heading"><h2 id="home-coming-title">Coming next.</h2></div>
        <div className="home-coming-grid">
          <article>
            <span className="home-coming-status">Not available yet</span>
            <h3>A badge for your README</h3>
            <p>Shows the last result and links to its report.</p>
            <div className="home-readme-badge"><span>README setup</span><strong>✓ verified</strong></div>
          </article>
          <article>
            <span className="home-coming-status">Not available yet</span>
            <h3>Checks from your terminal</h3>
            <p>The same check without opening the website.</p>
            <div className="home-command"><Command command="npx mistclone" /></div>
          </article>
        </div>
      </section>
    </>
  );
}
