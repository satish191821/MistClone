import Link from "next/link";
import { Command } from "../command-text";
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
    { title: "Choose the version to test", description: "Record the exact version from GitHub and find the setup steps in its README.", excerpt: (
      <PinnedCommit sha={sample.commitSha} />
    ) },
    { title: "Run the README", description: "Start in a clean Linux sandbox. Run each required step in order and record its README line and output. Stop at the first failure.", excerpt: (
      <div className="excerpt-line">
        <span className="excerpt-line-number">{failure.readmeLines[0]}</span>
        {failure.command && <Command command={failure.command} />}
        <span className="status failed"><span aria-hidden="true">× </span>{statusLabel(failure.status)}</span>
      </div>
    ) },
    { title: "Propose a README edit", description: "Use the failed command and its output to explain the likely cause. Provide the exact README diff when the evidence supports a change.", excerpt: (
      <>
        <div className="excerpt-line"><span className="excerpt-line-number">{failure.readmeLines[0]}</span>{failure.command && <Command command={failure.command} change="removed" />}</div>
        <div className="excerpt-line"><span className="excerpt-line-number">{correction.readmeLines[0]}</span>{correction.command && <Command command={correction.command} change="added" />}</div>
      </>
    ) },
    { title: "Try the fix from the start", description: "Make the exact README change on a temporary copy of the same version. Run every step from the start in a fresh sandbox with the same settings. Every required step must pass to verify the fix.", excerpt: (
      <>
        <div className="excerpt-line"><span className="excerpt-line-number">{firstStep.readmeLines[0]}</span>{firstStep.command && <Command command={firstStep.command} />}<span className="status passed"><span aria-hidden="true">✓ </span>{statusLabel(verification.steps[0].status)}</span></div>
        <div className="excerpt-verdict"><VerdictMark verdict={sample.verdict} /></div>
      </>
    ) },
  ];

  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <h1>How it works</h1>
        <p>See where the first try stops, what README change we suggest, and how the second try turns out. Commands run on Linux, so Windows-only commands won’t work.</p>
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
