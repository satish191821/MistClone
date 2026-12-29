import Link from "next/link";
import { repositoryName, verdictLabels } from "../../lib/presentation";
import { sampleReports } from "../../lib/sample-reports";

export const metadata = { title: "Examples" };

const descriptions: Record<string, string> = {
  "healthy-setup": "The original README setup completes.",
  "verified-setup": "Replacing a missing npm script fixes setup in a clean replay.",
  "unverified-setup": "The replacement command still fails with a TypeScript error.",
  "readiness-404": "The server responds with HTTP 404, which passes the readiness check.",
  "no-http-response": "The server exits before the readiness endpoint responds.",
};

export default function ExamplesPage() {
  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <p className="eyebrow"><span className="highlight-key" /> Sample evidence</p>
        <h1>Example reports</h1>
        <p>Explore fictional setup checks. Each report includes the recorded commands, results, and any README change tested in the replay.</p>
      </header>
      <ul className="example-list">
        {sampleReports.map((report) => (
          <li key={report.slug}>
            <Link href={`/reports/${report.slug}`} className="example-link">
              <strong>{repositoryName(report.repositoryUrl).split("/").at(-1)}</strong>
              <span className="example-description">{descriptions[report.slug]}</span>
              <span className={`status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
              <span className="row-arrow" aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
