import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { sampleReports } from "../../../lib/sample-reports";
import { LiveRun } from "./live-run";
import { RealRun } from "./real-run";

export const metadata = { title: "Setup check", robots: { index: false, follow: false } };

export function generateStaticParams() {
  return sampleReports.map(({ slug }) => ({ runKey: slug }));
}

export default async function RunPage({ params }: { params: Promise<{ runKey: string }> }) {
  const { runKey } = await params;
  const report = sampleReports.find((sample) => sample.slug === runKey);
  if (report) {
    return (
      <div className="detail-page">
        <Link className="back-link" href="/">← New check</Link>
        <LiveRun report={report} />
      </div>
    );
  }

  await connection();
  const { readRunProgress } = await import("../../../lib/server/run-service");
  const initial = await readRunProgress(runKey);
  if (!initial) notFound();

  return (
    <div className="detail-page">
      <Link className="back-link" href="/">← New check</Link>
      <RealRun key={runKey} runKey={runKey} initial={initial} />
    </div>
  );
}
