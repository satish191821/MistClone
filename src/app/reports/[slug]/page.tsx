import { notFound } from "next/navigation";
import { findRealReport } from "../../../lib/real-reports";
import { sampleReports } from "../../../lib/sample-reports";
import { ReportSummary } from "./report-summary";
import "./report-summary.css";

export const metadata = { title: "Setup report", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const archived = findRealReport(slug);
  if (archived) return <ReportSummary report={archived} sample={false} replay />;
  const sample = sampleReports.find((report) => report.slug === slug);
  let report = sample;
  if (!sample) {
    const { readPublishedReport } = await import("../../../lib/server/run-service");
    report = await readPublishedReport(slug) ?? undefined;
    if (report?.commitSha && report.installSummary === undefined) {
      const { fetchPinnedInstallSummary } = await import("../../../lib/server/github-repository");
      report = { ...report, installSummary: await fetchPinnedInstallSummary(report.repositoryUrl, report.commitSha) };
    }
  }
  if (!report) notFound();

  return <ReportSummary report={report} sample={Boolean(sample)} />;
}
