import Link from "next/link";
import { notFound } from "next/navigation";
import { Attempt, PinnedCommit, Runtime, VerdictMark } from "../../evidence";
import { repositoryName } from "../../../lib/presentation";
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
  const profile = report.baseline?.profile ?? report.verification?.profile;
  const modelUsage = report.modelUsage ?? [];
  const modelCost = modelUsage.reduce((total, usage) => total + usage.costUsd, 0);

  return (
    <div className="detail-page report-page">
      <Link className="back-link" href={sample ? "/examples" : "/"}>{sample ? "← Example reports" : "← New check"}</Link>
      <header className="detail-heading">
        <p className="eyebrow">{sample ? "SAMPLE REPORT" : "SETUP REPORT"}</p>
        <h1>{repositoryName(report.repositoryUrl)}</h1>
        <PinnedCommit sha={report.commitSha} />
      </header>
      <section className="run-summary" aria-labelledby="result-title">
        <div>
          <h2 id="result-title" className="eyebrow">RESULT</h2>
          <VerdictMark verdict={report.verdict} />
          {report.message && <p>{report.message}</p>}
        </div>
        {sample && <Link className="button secondary" href={`/runs/${report.slug}`}>Replay sample <span aria-hidden="true">→</span></Link>}
      </section>
      {profile && <Runtime profile={profile} />}
      {!sample && (report.modelUsage || report.modelUsageIncomplete) && (
        <section className="run-summary" aria-label="OpenAI usage">
          <div>
            <strong>{report.modelUsageIncomplete && !modelUsage.length
              ? "OpenAI usage unavailable"
              : `OpenAI cost ${modelCost === 0 ? "$0.00" : "$" + modelCost.toFixed(9).replace(/0+$/, "")}`}</strong>
            {modelUsage.map((usage, index) => <p key={index}>{usage.model} · {usage.inputTokens.toLocaleString("en-US")} input tokens · {usage.outputTokens.toLocaleString("en-US")} output tokens</p>)}
            {report.modelUsageIncomplete && modelUsage.length > 0 && <p>Usage was unavailable for another request. The shown cost covers recorded usage.</p>}
            {modelUsage.length > 0 && <p>Calculated from reported tokens at OpenAI standard rates.</p>}
          </div>
        </section>
      )}
      <div className="report-comparison">
        {report.baseline ? <Attempt run={report.baseline} output={report.output} /> : <p className="empty-attempt">Run 1 · Baseline unavailable</p>}
        <section className="patch-panel" aria-labelledby="diff-title">
          {report.readmeDiff && <p className="eyebrow"><span className="highlight-key" /> Proposed edit</p>}
          <h2 id="diff-title">README diff</h2>
          {report.certainty && <p>Diagnosis certainty · {report.certainty === "likely" ? "Likely" : "Uncertain"}</p>}
          {report.diagnosis && <p>{report.diagnosis}</p>}
          {report.readmeDiff ? (
            <pre className="unified-diff" tabIndex={0} aria-label="Exact README diff"><code>{report.readmeDiff.split("\n").map((line, index, lines) => (
              <span className={line.startsWith("+") && !line.startsWith("+++") ? "diff-add" : line.startsWith("-") && !line.startsWith("---") ? "diff-remove" : undefined} key={index}>{line}{index < lines.length - 1 ? "\n" : ""}</span>
            ))}</code></pre>
          ) : <p>No README diff available.</p>}
        </section>
        {report.verification ? <Attempt run={report.verification} output={report.output} /> : (
          <section className="empty-attempt">
            <p className="eyebrow">Run 2</p>
            <h2>Verification</h2>
            <p>{report.verdict === "PASSED" ? "The original setup passed. No replay was needed." : sample ? "This sample has no verification run." : "Verification is unavailable for this check."}</p>
          </section>
        )}
      </div>
    </div>
  );
}
