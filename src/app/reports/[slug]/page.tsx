import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckTimeline } from "../../check-timeline";
import { VerdictMark } from "../../evidence";
import { sampleElapsedMs } from "../../../lib/playback";
import { normalizeRepositoryUrl, repositoryName } from "../../../lib/presentation";
import { sampleReports } from "../../../lib/sample-reports";

export const metadata = { title: "Setup report", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sample = sampleReports.find((report) => report.slug === slug);
  let report = sample;
  if (!sample) {
    const { readPublishedReport } = await import("../../../lib/server/run-service");
    report = await readPublishedReport(slug) ?? undefined;
  }
  if (!report) notFound();
  const githubRepo = report.verdict === "VERIFIED_FIX" ? normalizeRepositoryUrl(report.repositoryUrl) : null;

  return (
    <div className="detail-page report-page">
      <Link className="back-link" href={sample ? "/examples" : "/"}>{sample ? "← Example reports" : "← New check"}</Link>
      <header className="detail-heading">
        <p className="eyebrow">{sample ? "SAMPLE REPORT · SAVED EVIDENCE" : "SETUP REPORT"}</p>
        <h1>{repositoryName(report.repositoryUrl)}</h1>
      </header>
      <section className="run-summary" aria-labelledby="result-title">
        <div>
          <h2 id="result-title" className="eyebrow">RESULT</h2>
          <VerdictMark verdict={report.verdict} />
          {report.message && <p>{report.message}</p>}
        </div>
        {sample && <Link className="button secondary" href={`/runs/${report.slug}`}>Replay sample <span aria-hidden="true">→</span></Link>}
      </section>
      <CheckTimeline evidence={sample ? { ...report, elapsedMs: sampleElapsedMs(sample) } : report} sample={Boolean(sample)} githubReadmeUrl={githubRepo ? `${githubRepo}#readme` : undefined} />
    </div>
  );
}
