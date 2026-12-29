import Link from "next/link";
import { notFound } from "next/navigation";
import { Attempt, Runtime } from "../../evidence";
import { repositoryName, verdictLabels } from "../../../lib/presentation";
import { sampleReports } from "../../../lib/sample-reports";

export const metadata = { title: "Sample report" };

export function generateStaticParams() {
  return sampleReports.map(({ slug }) => ({ slug }));
}

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const report = sampleReports.find((sample) => sample.slug === slug);
  if (!report) notFound();
  const profile = report.baseline?.profile ?? report.verification?.profile;

  return (
    <div className="detail-page">
      <Link className="back-link" href="/#examples">← Example reports</Link>
      <header className="detail-heading">
        <p className="eyebrow">SAMPLE REPORT</p>
        <h1>{repositoryName(report.repositoryUrl)}</h1>
        <p className="commit-line">Pinned commit <code>{report.commitSha ?? "Unavailable"}</code></p>
      </header>
      <section className="run-summary" aria-labelledby="result-title">
        <div>
          <h2 id="result-title" className="eyebrow">RESULT</h2>
          <span className={`status result-status ${report.verdict.toLowerCase()}`}>{verdictLabels[report.verdict]}</span>
          {report.message && <p>{report.message}</p>}
        </div>
        <Link className="button secondary" href={`/runs/${report.slug}`}>Replay sample <span aria-hidden="true">→</span></Link>
      </section>
      {profile && <Runtime profile={profile} />}
      <section className="patch-panel" aria-labelledby="diff-title">
        <h2 id="diff-title">README diff</h2>
        {report.diagnosis && <p>{report.diagnosis}</p>}
        {report.readmeDiff ? (
          <pre className="unified-diff" tabIndex={0} aria-label="Exact README diff"><code>{report.readmeDiff.split("\n").map((line, index, lines) => (
            <span className={line.startsWith("+") && !line.startsWith("+++") ? "diff-add" : line.startsWith("-") && !line.startsWith("---") ? "diff-remove" : undefined} key={index}>{line}{index < lines.length - 1 ? "\n" : ""}</span>
          ))}</code></pre>
        ) : <p>No README diff available.</p>}
      </section>
      <div className="attempts">
        {report.baseline ? <Attempt run={report.baseline} output={report.output} /> : <p className="empty-attempt">Run 1 · Baseline unavailable</p>}
        {report.verification ? <Attempt run={report.verification} output={report.output} /> : <p className="empty-attempt">Run 2 · Verification unavailable</p>}
      </div>
    </div>
  );
}
