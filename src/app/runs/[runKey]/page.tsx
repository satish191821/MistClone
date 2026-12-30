import { notFound } from "next/navigation";
import { brokenReadmeReport } from "../../../lib/broken-readme-report";
import { sampleReports } from "../../../lib/sample-reports";
import { LiveRun } from "./live-run";
import { RealRun } from "./real-run";

export const metadata = { title: "Setup check", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ runKey: string }> }) {
  const { runKey } = await params;
  const report = runKey === brokenReadmeReport.slug
    ? brokenReadmeReport
    : sampleReports.find((sample) => sample.slug === runKey);
  if (report) {
    return <LiveRun report={report} realReplay={report === brokenReadmeReport} />;
  }

  const { readRunProgress } = await import("../../../lib/server/run-service");
  const initial = await readRunProgress(runKey);
  if (!initial) notFound();

  return <RealRun key={runKey} runKey={runKey} initial={initial} />;
}
