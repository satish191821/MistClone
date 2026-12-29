import Link from "next/link";
import { notFound } from "next/navigation";
import { sampleReports } from "../../../lib/sample-reports";
import { LiveRun } from "./live-run";

export const metadata = { title: "Sample run" };

export function generateStaticParams() {
  return sampleReports.map(({ slug }) => ({ runKey: slug }));
}

export default async function RunPage({ params }: { params: Promise<{ runKey: string }> }) {
  const { runKey } = await params;
  const report = sampleReports.find((sample) => sample.slug === runKey);
  if (!report) notFound();

  return (
    <div className="detail-page">
      <Link className="back-link" href="/">← New check</Link>
      <LiveRun report={report} />
    </div>
  );
}
