import { notFound } from "next/navigation";
import { brokenReadmeReport } from "../../../lib/broken-readme-report";
import { sampleReports } from "../../../lib/sample-reports";
import { ReportSummary } from "./report-summary";
import "./report-summary.css";

export const metadata = { title: "Setup report", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === brokenReadmeReport.slug) {
    return <ReportSummary report={brokenReadmeReport} sample={false} replay />;
  }
  const sample = sampleReports.find((report) => report.slug === slug);
  let report = sample;
  if (!sample) {
    const { readPublishedReport } = await import("../../../lib/server/run-service");
    report = await readPublishedReport(slug) ?? undefined;
  }
  if (!report) notFound();

  return <ReportSummary report={report} sample={Boolean(sample)} />;
}
