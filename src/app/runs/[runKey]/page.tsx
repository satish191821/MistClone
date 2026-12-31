import { notFound } from "next/navigation";
import { findRealReport } from "../../../lib/real-reports";
import { sampleReports } from "../../../lib/sample-reports";
import { LiveRun } from "./live-run";
import { RealRun } from "./real-run";

export const metadata = { title: "Setup check", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function RunPage({ params, searchParams }: {
  params: Promise<{ runKey: string }>;
  searchParams?: Promise<{ preview?: string | string[] }>;
}) {
  const { runKey } = await params;
  const archived = findRealReport(runKey);
  const report = archived ?? sampleReports.find((sample) => sample.slug === runKey);
  if (report) {
    const quick = (await searchParams)?.preview === "1";
    return <LiveRun key={`${runKey}-${quick}`} report={report} realReplay={Boolean(archived)} quick={quick} />;
  }

  const { readRunProgress } = await import("../../../lib/server/run-service");
  const initial = await readRunProgress(runKey);
  if (!initial) notFound();

  return <RealRun key={runKey} runKey={runKey} initial={initial} />;
}
