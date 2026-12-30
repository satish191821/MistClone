import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ReportPage, { dynamic as reportRendering } from "../src/app/reports/[slug]/page";
import RunPage, { dynamic as runRendering } from "../src/app/runs/[runKey]/page";
import { RealRun } from "../src/app/runs/[runKey]/real-run";
import { sampleReports } from "../src/lib/sample-reports";
import type { Report, RunProgress } from "../src/lib/types";

const { readPublishedReport, readRunProgress } = vi.hoisted(() => ({
  readPublishedReport: vi.fn<(slug: string) => Promise<Report | null>>(),
  readRunProgress: vi.fn<(runKey: string) => Promise<RunProgress | null>>(),
}));
vi.mock("../src/lib/server/run-service", () => ({ readPublishedReport, readRunProgress }));

const example = sampleReports[1];
const baseline = example.baseline!;
const baseProgress: RunProgress = {
  phase: "BASELINE",
  repositoryUrl: "https://github.com/owner/new-project",
  commitSha: baseline.commitSha,
  baseline: { ...baseline, status: "RUNNING", firstFailurePosition: null },
  output: [],
  verification: null,
  nextCursor: 0,
  reportUrl: null,
};
const reportUrl = "/reports/test-published-report";

function liveMarkup(progress: RunProgress) {
  return renderToStaticMarkup(createElement(RealRun, { runKey: "test-live-run", initial: progress }));
}

describe("live run evidence", () => {
  it("renders run and report routes on request for identifiers created after deployment", () => {
    expect(runRendering).toBe("force-dynamic");
    expect(reportRendering).toBe("force-dynamic");
  });

  it("loads stored progress for a real run and still serves the saved replay directly", async () => {
    const runKey = "test-live-run";
    readRunProgress.mockResolvedValueOnce(baseProgress);
    const real = renderToStaticMarkup(await RunPage({ params: Promise.resolve({ runKey }) }));
    const sample = renderToStaticMarkup(await RunPage({ params: Promise.resolve({ runKey: example.slug }) }));

    expect(readRunProgress).toHaveBeenCalledTimes(1);
    expect(readRunProgress).toHaveBeenCalledWith(runKey);
    expect(real).toContain("owner/new-project");
    expect(sample).toContain("SAMPLE RUN");
    expect(sample).toContain("Cancel replay");
  });

  it("shows the live controls and persisted runtime while the baseline is active", () => {
    const html = liveMarkup(baseProgress);
    expect(html).toContain("owner/new-project");
    expect(html).toContain("Running baseline");
    expect(html).toContain("Cancel check");
    expect(html).toContain("Keep this page open to advance the check.");
    expect(html).toContain("Runtime profile");
    expect(html).not.toContain("View report");
  });

  it.each([
    ["FAILED", "UNVERIFIED", "Failed"],
    ["INCOMPLETE", "UNVERIFIED", "Incomplete"],
    ["TIMED_OUT", "UNVERIFIED", "Timed out"],
    ["CANCELLED", "UNVERIFIED", "Cancelled"],
    ["BLOCKED", "NOT_SUPPORTED", "Not supported here"],
    ["PASSED", "PASSED", "Passed"],
  ] as const)("shows the outcome for a %s baseline and links to its published report", (status, verdict, label) => {
    const html = liveMarkup({
      ...baseProgress,
      phase: "COMPLETE",
      baseline: { ...baseline, status },
      verdict,
      reportUrl,
    });
    expect(html).toContain(`role="status">${label}</strong>`);
    expect(html).toContain(`href="${reportUrl}"`);
    expect(html).not.toContain("Cancel check");
  });

  it("explains an unsupported repository before a baseline exists", () => {
    const html = liveMarkup({
      ...baseProgress,
      phase: "COMPLETE",
      commitSha: null,
      baseline: null,
      message: "An npm lockfile is required.",
      verdict: "NOT_SUPPORTED",
      reportUrl,
    });
    expect(html).toContain("Not supported here");
    expect(html).toContain("An npm lockfile is required.");
    expect(html).not.toContain("Clean sandbox for Run 1");
  });

  it("adds only evidenced command rows while the current step is starting", () => {
    const html = liveMarkup({
      ...baseProgress,
      baseline: {
        ...baseProgress.baseline!,
        steps: [
          baseline.steps[0],
          { ...baseline.steps[1], status: "STARTING", startedAt: null, finishedAt: null, exitCode: null, message: null },
          { ...baseline.steps[2], status: "SKIPPED", message: null },
        ],
      },
    });
    expect(html).toContain("Run 1 · Step 1");
    expect(html).toContain("Run 1 · Step 2");
    expect(html).toContain('class="status starting">Starting');
    expect(html).not.toContain("Run 1 · Step 3");
    expect(html).not.toContain("Exact README change");
  });

  it("shows actual diagnosis, model evidence, and exact diff as soon as recorded", () => {
    const html = liveMarkup({
      ...baseProgress,
      phase: "VERIFICATION",
      baseline,
      diagnosis: example.diagnosis,
      diagnosisModel: "gpt-6.2-sol",
      readmeDiff: example.readmeDiff,
    });
    expect(html).toContain("First failure");
    expect(html).toContain("Review of the first failure");
    expect(html).toContain("gpt-6.2-sol");
    expect(html).toContain("Exact README change");
    expect(html).not.toContain("Fresh sandbox for Run 2");

    const queued = liveMarkup({ ...baseProgress, phase: "DIAGNOSING", baseline });
    expect(queued).toContain("Failure review queued");
    expect(queued).not.toContain("gpt-6.2-sol");
  });
});

describe("real report pages", () => {
  it("loads published baseline evidence and shows repository output as text", async () => {
    const report: Report = {
      ...example,
      slug: "test-published-report",
      repositoryUrl: baseProgress.repositoryUrl,
      baseline,
      verification: null,
      readmeDiff: null,
      diagnosis: null,
      verdict: "UNVERIFIED",
      output: [{ cursor: 1, attempt: "BASELINE", stepPosition: 2, text: "<script>untrusted output</script>" }],
    };
    readPublishedReport.mockResolvedValueOnce(report);

    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(readPublishedReport).toHaveBeenCalledWith(report.slug);
    expect(html).toContain("SETUP REPORT");
    expect(html).toContain("First failure");
    expect(html).toContain("&lt;script&gt;untrusted output&lt;/script&gt;");
    expect(html).toContain("No README diff available.");
    expect(html).toContain("Verification is unavailable for this check.");
    expect(html).not.toContain("Replay sample");
    expect(html).not.toContain("Verified fix");
  });

  it("rejects missing or expired reports", async () => {
    readPublishedReport.mockResolvedValueOnce(null);
    await expect(ReportPage({ params: Promise.resolve({ slug: "expired" }) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("shows elapsed and partial cost evidence and opens the current README only for a verified fix", async () => {
    const report: Report = {
      ...example,
      slug: "verified-live-example",
      repositoryUrl: baseProgress.repositoryUrl,
      elapsedMs: 65_000,
      modelUsage: [{ model: "gpt-6.2-sol", inputTokens: 12, cachedInputTokens: 0, cacheWriteTokens: 0, outputTokens: 4, costUsd: 0.001 }],
      modelUsageIncomplete: true,
    };
    readPublishedReport.mockResolvedValueOnce(report);
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(html).toContain("1m 5s");
    expect(html).toContain("$0.001 recorded (incomplete)");
    expect(html).toContain('href="https://github.com/owner/new-project#readme" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("It may have changed since this check.");
    readPublishedReport.mockResolvedValueOnce({ ...report, verdict: "UNVERIFIED" });
    const unverified = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(unverified).not.toContain("Edit README on GitHub");
  });
});
