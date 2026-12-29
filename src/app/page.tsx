import Link from "next/link";
import { sampleReports } from "../lib/sample-reports";
import { repositoryName, verdictLabels } from "../lib/presentation";
import { SubmitForm } from "./submit-form";

const exampleDescriptions: Record<string, string> = {
  "healthy-setup": "The original README setup completes.",
  "verified-setup": "A README edit passes the full replay.",
  "unverified-setup": "The replay still fails after a README edit.",
  "readiness-404": "The documented server responds with HTTP 404.",
  "no-http-response": "The server exits before responding.",
};

export default function Home() {
  const preview = sampleReports.find((report) => report.slug === "verified-setup")!;
  const failure = preview.baseline?.steps.find((step) => step.position === preview.baseline?.firstFailurePosition);
  const failureOutput = preview.output.filter((chunk) => chunk.attempt === "BASELINE" && chunk.stepPosition === failure?.position).map((chunk) => chunk.text).join("");

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div>
          <p className="eyebrow">README SETUP CHECK</p>
          <h1 id="home-title">Does your README setup work?</h1>
          <p className="hero-copy">See where setup breaks, what to change, and whether the fix passes from step one.</p>
          <SubmitForm samples={Object.fromEntries(sampleReports.map((report) => [report.repositoryUrl.toLowerCase(), report.slug]))} />
        </div>
        <aside className="hero-console" aria-label="Sample run preview">
          <div className="console-bar"><span className="console-glyph" aria-hidden="true">›_</span> Sample terminal <span className="console-meta">RUN 1</span></div>
          <div className="console-body">
            <div className="console-repo">{repositoryName(preview.repositoryUrl)}</div>
            <div className="console-steps">
              {preview.baseline?.steps.map((step) => (
                <div key={step.position} className={step.position === failure?.position ? "console-failed" : ""}>
                  <span className="console-position">{String(step.position).padStart(2, "0")}</span>
                  <code>{step.command ?? step.readinessEndpoint}</code>
                  <span className={`console-state ${step.status.toLowerCase()}`}>{step.position === failure?.position ? "First failure" : step.status.toLowerCase()}</span>
                </div>
              ))}
            </div>
            <pre className="console-error">{failure?.message ?? failureOutput.trim()}</pre>
          </div>
          <Link className="console-footer" href={`/reports/${preview.slug}`}>
            <span className="console-verified"><span aria-hidden="true">✓</span> Verified fix</span>
            <span>See report <span aria-hidden="true">↗</span></span>
          </Link>
        </aside>
      </section>
      <section className="examples" id="examples" aria-labelledby="examples-title">
        <div className="examples-heading">
          <h2 id="examples-title">Example reports</h2>
          <p>Five saved checks, from a clean pass to a failed replay.</p>
        </div>
        <ul className="example-list">
          {sampleReports.map((report) => (
            <li key={report.slug}>
              <Link href={`/reports/${report.slug}`} className="example-link">
                <strong>{repositoryName(report.repositoryUrl)}</strong>
                <span className="example-description">{exampleDescriptions[report.slug]}</span>
                <span className={`status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
                <span className="row-arrow" aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
