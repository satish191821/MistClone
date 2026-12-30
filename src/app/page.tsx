import Link from "next/link";
import { verdictLabels } from "../lib/presentation";
import { sampleReports } from "../lib/sample-reports";
import { CommandText } from "./command-text";
import { HomeReadmePreview } from "./home-readme-preview";
import { MarkedReadme } from "./marked-readme";
import { SubmitForm } from "./submit-form";

const examples: Record<string, [title: string, outcome: string]> = {
  "healthy-setup": ["Original setup passes", "Both setup commands pass on the first try."],
  "verified-setup": ["README edit verified", "Replacing the missing script lets all three steps pass in a clean replay."],
  "unverified-setup": ["Build fails on the second try", "The corrected command runs and hits a TypeScript error."],
  "readiness-404": ["Server runs, page not found", "HTTP 404 confirms the server is listening because readiness accepts any HTTP response below 500."],
  "no-http-response": ["Server exits early", "The process exits before the readiness probe gets an HTTP response."],
};

const scope = [
  { supported: true, description: <>A public GitHub repo with Node.js and an <code className="code-npm">npm</code> lockfile.</> },
  { supported: true, description: "One linear Linux setup flow in fenced shell blocks." },
  { supported: true, description: "A documented local HTTP endpoint when the setup starts a server." },
  { supported: false, description: "Private repos, other package managers, or setup that requires another operating system." },
  { supported: false, description: "Interactive setup, credentials, or privileged commands." },
];

export default function Home() {
  const preview = sampleReports.find(({ slug }) => slug === "verified-setup")!;
  const baseline = preview.baseline!;
  const verification = preview.verification!;
  const firstStep = baseline.steps[0];
  const failure = baseline.steps.find(({ position }) => position === baseline.firstFailurePosition)!;
  const correction = verification.steps.find(({ position }) => position === failure.position)!;
  const workflow = [
    {
      tone: "running", label: "Running", title: "Run the setup",
      description: "Run the README commands in order in a temporary cloud sandbox and record the exact version we tested.",
      caption: "First try · First command",
      evidence: <code><CommandText command={firstStep.command} /></code>,
    },
    {
      tone: "broken", label: "Broken", title: "Find the first failure",
      description: "Stop at the first failed command and record its README line and error.",
      caption: `First try · README line ${failure.readmeLines[0]}`,
      evidence: <><code><CommandText command={failure.command} /></code><span className="workflow-result">{failure.message}</span></>,
    },
    {
      tone: "fix", label: "Fix", title: "Propose the exact edit",
      description: "When there’s a possible fix, show the exact README line to change.",
      caption: "README change",
      evidence: <><code className="tone-broken">-<CommandText command={failure.command} /></code><code className="tone-fix">+<CommandText command={correction.command} /></code></>,
    },
    {
      tone: "proved", label: "Proved", title: "Try the fix from the start",
      description: "Test the exact change on the same version, in a fresh sandbox with the same settings.",
      caption: "Second try · Verified fix",
      evidence: <span className="workflow-result">{verification.steps.filter(({ status }) => status === "PASSED").length} of {verification.steps.length} required steps passed</span>,
    },
  ];

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-intro">
          <p className="eyebrow"><span className="highlight-key" /> README setup checks</p>
          <h1 id="home-title">Does your README <em>hold up?</em></h1>
          <p className="hero-copy">Paste a GitHub link. We <span className="tone-running">follow the setup steps</span> in a clean cloud sandbox, find <span className="tone-broken">the line that breaks</span>, and <span className="tone-proved">test the fix</span> for you.</p>
        </div>
        <SubmitForm />
        <MarkedReadme report={preview} />
      </section>
      <section className="home-section" aria-labelledby="home-workflow">
        <div className="home-section-heading">
          <h2 id="home-workflow">Run the setup. <span>Replay any fix from scratch.</span></h2>
          <Link className="home-link" href="/how-it-works">See the full process <span aria-hidden="true">→</span></Link>
        </div>
        <ol className="home-workflow">
          {workflow.map(({ tone, label, title, description, caption, evidence }) => (
            <li key={tone} className={`workflow-step tone-${tone}`}>
              <span className="workflow-label">{label}</span>
              <div className="workflow-copy">
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <figure className="workflow-example">
                <figcaption>{caption}</figcaption>
                {evidence}
              </figure>
            </li>
          ))}
        </ol>
      </section>
      <section className="home-section home-split home-sample" aria-labelledby="home-sample">
        <div className="home-section-heading">
          <h2 id="home-sample">One missing script. <span>One verified README edit.</span></h2>
          <p>The first try stops at line {failure.readmeLines[0]}. The README points to a script that doesn’t exist. With the existing build command in its place, all {verification.steps.length} steps pass on the second try.</p>
          <Link className="home-link" href={`/reports/${preview.slug}`}>Read the sample report <span aria-hidden="true">→</span></Link>
        </div>
        <HomeReadmePreview diff={preview.readmeDiff!} copyCommand={correction.command ?? undefined} />
      </section>
      <section id="examples" className="home-section" aria-labelledby="home-examples">
        <div className="home-section-heading">
          <h2 id="home-examples">Explore saved examples. <span>See how each check ended.</span></h2>
          <Link className="home-link" href="/examples">Browse examples <span aria-hidden="true">→</span></Link>
        </div>
        <ul className="home-examples">
          {sampleReports.map(({ slug, verdict }) => {
            const [title, outcome] = examples[slug];
            return (
              <li key={slug}>
                <Link href={`/reports/${slug}`}>
                  <strong>{title}</strong>
                  <span className="home-example-outcome">{outcome}</span>
                  <span className={`status ${verdict.toLowerCase()}`}>{verdictLabels[verdict]}</span>
                  <span className="row-arrow" aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="home-section home-split home-scope" aria-labelledby="home-scope">
        <div className="home-section-heading">
          <h2 id="home-scope">Know what fits. <span>Start with a public repo.</span></h2>
          <Link className="home-link" href="/support">See the full scope <span aria-hidden="true">→</span></Link>
        </div>
        <ul>
          {scope.map(({ supported, description }, index) => (
            <li key={index}><strong className={supported ? "tone-proved" : "tone-broken"}>{supported ? "Yes" : "No"}</strong><span>{description}</span></li>
          ))}
        </ul>
      </section>
    </>
  );
}
