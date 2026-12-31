import { repositoryName, verdictLabels } from "../../lib/presentation";
import { realReports } from "../../lib/real-reports";
import { sampleReports } from "../../lib/sample-reports";
import { ExampleReportLink } from "../example-report-link";

export const metadata = { title: "Examples" };

const descriptions: Record<string, string> = {
  "0456c325-e17f-4fa5-b89f-b5f13827afcf": "A missing npm script is corrected and all three steps pass on a fresh run.",
  "a0d1cb45-20ef-47f5-bf10-71739addcdc5": "The README skips npm run build; adding it makes every setup step pass.",
  "b1745b8a-24b0-48a2-8341-c45391645829": "The documented server starts and answers its health check with HTTP 200.",
  "2f45f21a-5305-4e2f-961f-121c7102adfc": "A source syntax error needs a code change, so no README fix is claimed.",
  "8b53d631-4bb6-4e91-81bb-1b76b7966b2d": "The original setup passes on its first try.",
  "healthy-setup": "The original README setup completes.",
  "verified-setup": "All steps pass on the second try after changing a missing npm script.",
  "unverified-setup": "The replacement command still fails with a TypeScript error.",
  "readiness-404": "The server answers with a page-not-found response, so we know it started.",
  "no-http-response": "The server stops before it answers.",
};

export default function ExamplesPage() {
  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <p className="eyebrow"><span className="highlight-key" /> Permanent evidence</p>
        <h1>Example reports</h1>
        <p>Five real checks on public repositories, followed by practice reports for other outcomes.</p>
      </header>
      <h2>Real reports</h2>
      <ul className="example-list real-example-list">
        {realReports.map((report) => (
          <li className="example-card" key={report.slug}>
            <ExampleReportLink slug={report.slug} className="example-link">
              <strong>{repositoryName(report.repositoryUrl)}</strong>
              <span className="example-description">{descriptions[report.slug]}</span>
              <span className={`status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
              <span className="row-arrow" aria-hidden="true">→</span>
            </ExampleReportLink>
          </li>
        ))}
      </ul>
      <section className="practice-reports" aria-labelledby="practice-reports-title">
        <h2 id="practice-reports-title">Practice reports</h2>
        <p>Sample outcomes for exploring the report screens.</p>
        <ul className="example-list practice-example-list">
          {sampleReports.map((report) => (
            <li key={report.slug}>
              <ExampleReportLink slug={report.slug} className="example-link">
                <strong>{repositoryName(report.repositoryUrl).split("/").at(-1)}</strong>
                <span className="example-description">{descriptions[report.slug]}</span>
                <span className={`status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
                <span className="row-arrow" aria-hidden="true">→</span>
              </ExampleReportLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
