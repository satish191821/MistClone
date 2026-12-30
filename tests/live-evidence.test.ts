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
    expect(html).not.toContain('id="baseline-title"');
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
});
