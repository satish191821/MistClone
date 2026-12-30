import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CheckTimeline } from "../src/app/check-timeline";
import ReportPage, { dynamic as reportRendering } from "../src/app/reports/[slug]/page";
import RunPage, { dynamic as runRendering } from "../src/app/runs/[runKey]/page";
import { RealRun } from "../src/app/runs/[runKey]/real-run";
import { sampleProgress } from "../src/lib/playback";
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

function technicalDetails(markup: string) {
  return [...markup.matchAll(/<details class="timeline-details"><summary>Technical details<\/summary>([\s\S]*?)<\/details>/g)]
    .map(([, details]) => details);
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
    expect(html).toContain("First try running");
    expect(html).toContain("Cancel check");
    expect(html).toContain("Keep this page open so MistClone can start each step.");
    expect(html).toMatch(/<details class="timeline-details"><summary>Technical details<\/summary>.*?Runtime profile/);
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
      message: "The pinned project needs a root package.json and an npm lockfile.",
      verdict: "NOT_SUPPORTED",
      reportUrl,
    });
    expect(html).toContain("Not supported here");
    expect(html).toContain("MistClone needs a package.json and an npm lockfile at the top of the repository.");
    expect(technicalDetails(html).some((details) => details.includes("The pinned project needs a root package.json and an npm lockfile."))).toBe(true);
    expect(html).not.toContain("Clean environment for the first try");
    expect(html).not.toContain("Exact version we tested");
    expect(html).not.toContain("The check ended before a second try.");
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
    expect(html).toContain("First try · Step 1");
    expect(html).toContain("First try · Step 2");
    expect(html).toContain('class="status starting">Starting');
    expect(html).toContain("Waiting for launch confirmation");
    expect(html).not.toContain("First try · Step 3");
    expect(html).not.toContain("Exact README change");
  });

  it("shows elapsed time from recorded timestamps and marks an unfinished active command as still running", () => {
    const html = liveMarkup({
      ...baseProgress,
      baseline: {
        ...baseProgress.baseline!,
        finishedAt: null,
        steps: [
          baseline.steps[0],
          { ...baseline.steps[1], command: "npm ci && npm run configure", status: "RUNNING", finishedAt: null, exitCode: null, message: null },
        ],
      },
    });
    expect(html).toContain("Exact version we tested");
    expect(html).toContain("Install the packages listed in the lockfile.");
    expect(html).toContain("10s elapsed");
    expect(html).toContain("Follow this setup instruction from the README.");
    expect(html).toMatch(/class="status running">Running.*?<span>Still running<\/span>/);
    expect(html).not.toContain("Finished Unavailable");
    expect(html).toContain('dateTime="2026-01-15T12:10:10.000Z">2026-01-15 12:10:10.000 UTC');
  });

  it("distinguishes later commands from the first failure and preserves skipped steps", () => {
    const html = liveMarkup({
      ...baseProgress,
      phase: "COMPLETE",
      verdict: "UNVERIFIED",
      baseline: {
        ...baseline,
        steps: [
          ...baseline.steps,
          { ...baseline.steps[2], position: 4, status: "SKIPPED", message: null },
        ],
      },
    });
    expect(html).toMatch(/First failure.*?First try · Step 3.*?class="status unrun">Not reached/);
    expect(html).toMatch(/First try · Step 4.*?class="status skipped">Skipped/);
    expect(html).toContain("1 of 4 passed");
  });

  it("hides synthetic steps when sample playback starts or is stopped", () => {
    const active = renderToStaticMarkup(createElement(CheckTimeline, { evidence: sampleProgress(example, 0), sample: true }));
    const cancelled = renderToStaticMarkup(createElement(CheckTimeline, { evidence: sampleProgress(example, 1, true), sample: true }));
    expect(active).toContain("Version selected for this check");
    expect(active).not.toContain("First try · Step 1");
    expect(cancelled).toContain("First try · Step 1");
    expect(cancelled).not.toContain("First try · Step 2");
    expect(cancelled).not.toContain("Not reached");
    expect(cancelled).not.toContain("Total elapsed");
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
    expect(html).not.toContain("Fresh environment for the second try");

    const queued = liveMarkup({ ...baseProgress, phase: "DIAGNOSING", baseline });
    expect(queued).toContain("Failure review queued");
    expect(queued).not.toContain("gpt-6.2-sol");
  });

  it.each([
    ["PASSED", "The original setup passed on the first try."],
    ["VERIFIED_FIX", "Every required step passed on the second try with the exact README change."],
  ] as const)("shows the recorded %s verdict without claiming that missing evidence proves it", (verdict, claim) => {
    const evidence = { ...example, verification: null, verdict, message: "Stored success message." };
    const html = renderToStaticMarkup(createElement(CheckTimeline, { evidence }));
    expect(html).toContain(verdict === "PASSED" ? "Passed" : "Verified fix");
    expect(html).not.toContain(claim);
    expect(html).not.toContain('class="timeline-message">Stored success message.');
    expect(technicalDetails(html).some((details) => details.includes("Stored success message."))).toBe(true);
  });

  it("shows the failure reason unless another view already supplies it", () => {
    const evidence = { ...example, verdict: "UNVERIFIED" as const, message: "The run was cancelled." };
    const html = renderToStaticMarkup(createElement(CheckTimeline, { evidence }));
    const embedded = renderToStaticMarkup(createElement(CheckTimeline, { evidence, showResultReason: false }));
    const alreadyShown = renderToStaticMarkup(createElement(CheckTimeline, {
      evidence: { ...evidence, message: "Additional recorded reason." },
      showResultReason: false,
    }));
    expect(html).toContain('class="timeline-message">This check was stopped.');
    expect(embedded).not.toContain('class="timeline-message">This check was stopped.');
    expect(technicalDetails(embedded).some((details) => details.includes("The run was cancelled."))).toBe(true);
    expect(alreadyShown).not.toContain("Additional recorded reason.");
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
    expect(technicalDetails(html).some((details) => details.includes("Missing script: compile")
      && details.includes("&lt;script&gt;untrusted output&lt;/script&gt;"))).toBe(true);
    expect(html).toContain("No README diff available.");
    expect(html).toContain("The check ended before a second try.");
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
    expect(html).toMatch(/<details class="timeline-details"><summary>Technical details<\/summary>.*?12 input tokens/);
    expect(html).toContain('href="https://github.com/owner/new-project#readme" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("GitHub shows the current README.");
    expect(html.slice(html.indexOf('id="check-timeline-title"'))).not.toContain("Open README on GitHub");
    readPublishedReport.mockResolvedValueOnce({ ...report, verdict: "UNVERIFIED" });
    const unverified = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(unverified).not.toContain("Open README on GitHub");
  });
});
