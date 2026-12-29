import Link from "next/link";
import { statusLabel } from "../../lib/presentation";
import { sampleReports } from "../../lib/sample-reports";
import { PinnedCommit, VerdictMark } from "../evidence";

export const metadata = { title: "How it works" };

export default function HowItWorksPage() {
  const sample = sampleReports.find(({ slug }) => slug === "verified-setup")!;
  const baseline = sample.baseline!;
  const verification = sample.verification!;
  const firstStep = baseline.steps[0];
  const failure = baseline.steps.find(({ position }) => position === baseline.firstFailurePosition)!;
  const correction = verification.steps.find(({ position }) => position === failure.position)!;

  const stages = [
    { title: "Pin the commit", description: "Resolve the public GitHub repository to one commit and identify the ordered setup commands in its README.", excerpt: (
      <PinnedCommit sha={sample.commitSha} />
    ) },
    { title: "Run the README", description: "Start in a clean Linux sandbox. Run each required step in order and record its README line and output. Stop at the first failure.", excerpt: (
      <div className="excerpt-line">
        <span className="excerpt-line-number">{failure.readmeLines[0]}</span>
        <code><span className="broken-command">{failure.command}</span></code>
        <span className="status failed"><span aria-hidden="true">× </span>{statusLabel(failure.status)}</span>
      </div>
    ) },
    { title: "Propose a README edit", description: "Use the failed command and its output to explain the likely cause. Provide the exact README diff when the evidence supports a change.", excerpt: (
      <>
        <div className="excerpt-line"><span className="excerpt-line-number">{failure.readmeLines[0]}</span><code className="diff-remove">- {failure.command}</code></div>
        <div className="excerpt-line"><span className="excerpt-line-number">{correction.readmeLines[0]}</span><code><mark className="diff-add">+ {correction.command}</mark></code></div>
      </>
    ) },
    { title: "Verify from step one", description: "Apply the exact diff to a temporary copy of the same commit. Start a fresh sandbox with the same runtime profile and run the full revised setup from step one. The fix is verified only if every required step passes.", excerpt: (
      <>
        <div className="excerpt-line"><span className="excerpt-line-number">{firstStep.readmeLines[0]}</span><code>{firstStep.command}</code><span className="status passed"><span aria-hidden="true">✓ </span>{statusLabel(verification.steps[0].status)}</span></div>
        <div className="excerpt-verdict"><VerdictMark verdict={sample.verdict} /></div>
      </>
    ) },
  ];

  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <h1>How it works</h1>
        <p>Two clean runs connect the first setup failure to the exact README edit. The current preview shows that workflow with saved samples.</p>
      </header>
      <ol className="process-list">
        {stages.map(({ title, description, excerpt }, index) => (
          <li key={title}>
            <span className="process-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <div><h2>{title}</h2><p>{description}</p></div>
            <figure className="process-excerpt">
              <figcaption>README.md</figcaption>
              {excerpt}
            </figure>
          </li>
        ))}
      </ol>
      <Link className="button primary" href={`/reports/${sample.slug}`}>Inspect a verified fix <span aria-hidden="true">→</span></Link>
    </div>
  );
}
