import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckTimeline } from "../../check-timeline";
import { sampleElapsedMs } from "../../../lib/playback";
import { repositoryName } from "../../../lib/presentation";
import { sampleReports } from "../../../lib/sample-reports";
import { ReportSummary } from "./report-summary";
import "./report-summary.css";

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

  return (
    <div className="detail-page report-page">
      <Link className="back-link" href={sample ? "/examples" : "/"}>{sample ? "← Example reports" : "← New check"}</Link>
      <header className="detail-heading">
        <p className="eyebrow">{sample ? "SAMPLE REPORT · SAVED EVIDENCE" : "SETUP REPORT"}</p>
        <h1>{repositoryName(report.repositoryUrl)}</h1>
      </header>
      <ReportSummary report={report} sample={Boolean(sample)} />
      <CheckTimeline evidence={sample ? { ...report, elapsedMs: sampleElapsedMs(sample) } : report} sample={Boolean(sample)} showResultReason={false} />
    </div>
  );
}
