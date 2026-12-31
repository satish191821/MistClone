import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GET as getReport } from "../src/app/api/reports/[slug]/route";
import ReportPage, { dynamic as reportRendering } from "../src/app/reports/[slug]/page";
import { CheckWorkspace } from "../src/app/runs/[runKey]/check-workspace";
import { CheckStepEvidence } from "../src/app/runs/[runKey]/check-step-evidence";
import RunPage, { dynamic as runRendering } from "../src/app/runs/[runKey]/page";
import { RealRun } from "../src/app/runs/[runKey]/real-run";
import { brokenReadmeReport } from "../src/lib/broken-readme-report";
import { checkStages } from "../src/lib/check-display";
import { playbackLength, sampleProgress } from "../src/lib/playback";
import { sampleReports } from "../src/lib/sample-reports";
import { realReports } from "../src/lib/real-reports";
import type { Report, RunProgress } from "../src/lib/types";

const { readPublishedReport, readRunProgress, fetchPinnedInstallSummary } = vi.hoisted(() => ({
  readPublishedReport: vi.fn<(slug: string) => Promise<Report | null>>(),
  readRunProgress: vi.fn<(runKey: string) => Promise<RunProgress | null>>(),
  fetchPinnedInstallSummary: vi.fn(async () => null),
}));
vi.mock("../src/lib/server/run-service", () => ({ readPublishedReport, readRunProgress }));
vi.mock("../src/lib/server/github-repository", () => ({ fetchPinnedInstallSummary }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/navigation")>(),
  useRouter: () => ({ replace: vi.fn() }),
}));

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

function liveStatus(html: string) {
  return html.match(/<h1>.*?role="status">(?:<span[^>]*>.*?<\/span>)?([^<]+).*?<\/h1>/)?.[1];
}

describe("live run evidence", () => {
  it("calls a passing install-only run Install works and says the app server was not tested", () => {
    const passing = realReports.find(({ verdict }) => verdict === "PASSED")!;
    const html = liveMarkup({
      ...baseProgress,
      phase: "COMPLETE",
      baseline: passing.baseline,
      verdict: "PASSED",
      setupSelection: {
        method: "ai",
        picked: [passing.baseline!.steps[0].readmeLines],
        omitted: [{ lines: [48, 48], reason: "no_address" }],
      },
    });
    expect(liveStatus(html)).toBe("Install works");
    expect(html).toContain("App server not tested; the README gives no supported address.");
  });
  it("shows the selected lines and omission reasons on the check page before sandbox work", () => {
    const html = liveMarkup({ ...baseProgress, phase: "PREPARING", baseline: null, setupSelection: {
      method: "ai", picked: [[4, 4]], commands: [{ lines: [4, 4], command: "npm ci" }, { lines: [5, 5], command: "npm run deploy" }], omitted: [{ lines: [5, 5], reason: "deployment" }],
    } });
    expect(html).toContain("AI picked 1 of 2 commands");
    expect(html).toContain("npm ci");
    expect(html).toContain("npm run deploy");
    expect(html).toContain("Deployment or publishing");
    expect(html).toMatch(/<details class="setup-disclosure">/);
  });
  it("replays the archived missing-build example from its saved report", async () => {
    const slug = "a0d1cb45-20ef-47f5-bf10-71739addcdc5";
    const html = renderToStaticMarkup(await RunPage({ params: Promise.resolve({ runKey: slug }) }));
    expect(html).toContain("mistclone-demo-missing-build");
    expect(html).toContain("Replay of a real check");
    expect(html).toContain("Stop check");
    expect(html).not.toContain("Skip to result");
  });
  it.each(["healthy-setup", "verified-setup", "unverified-setup", "a0d1cb45-20ef-47f5-bf10-71739addcdc5"])(
    "offers an immediate result link from the quick replay of %s",
    async (runKey) => {
      const page = await RunPage({ params: Promise.resolve({ runKey }), searchParams: Promise.resolve({ preview: "1" }) });
      const html = renderToStaticMarkup(page);
      expect(html).toContain(`href="/reports/${runKey}">Skip to result</a>`);
      expect(html).not.toContain("Stop check");
    },
  );
  it("replays the real broken demo and serves its original result without storage", async () => {
    const slug = brokenReadmeReport.slug;
    readRunProgress.mockClear();
    readPublishedReport.mockClear();
    const run = renderToStaticMarkup(await RunPage({ params: Promise.resolve({ runKey: slug }) }));
    const result = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
    const response = await getReport(new Request("http://localhost/api/reports/" + slug), { params: Promise.resolve({ slug }) });
    const completed = sampleProgress(brokenReadmeReport, playbackLength(brokenReadmeReport));

    expect(run).toContain("mistclone-demo-broken");
    expect(run).toContain("Replay of a real check");
    expect(completed).toMatchObject({
      reportUrl: "/reports/" + slug,
      verdict: "VERIFIED_FIX",
      output: brokenReadmeReport.output,
      elapsedMs: 130751,
    });
    expect(result).toContain("Play saved check");
    expect(result).toContain("Fixed and <span>tested</span>");
    expect(result).toContain("up to date, audited 1 package in 372ms\n\nfound 0 vulnerabilities");
    expect(result).toMatch(/<pre[^>]*>up to date, audited 1 package in 372ms/);
    expect(result).not.toMatch(/<pre[^>]*>[ \t]*[\r\n]/);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(brokenReadmeReport);
    expect(readRunProgress).not.toHaveBeenCalled();
    expect(readPublishedReport).not.toHaveBeenCalled();
  });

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
    expect(real).not.toContain("Sample replay");
    expect(sample).toContain("Sample replay");
    expect(liveStatus(sample)).toBe("Reading the README…");
    expect(sample).not.toContain("See the result");
  });

  it("shows the README and live log side by side with the controls for an active check", () => {
    const html = liveMarkup(baseProgress);
    expect(html).toContain("owner/new-project");
    expect(liveStatus(html)).toBe("First try");
    expect(html).toContain("Stop check");
    expect(html).toMatch(/class="check-panels setup-card"><section .*?>.*?>Sandbox 1<\/h2>.*?<\/section><section .*?>.*?>Live log<\/h2>/);
    expect(html.match(/class="check-track-arrow"/g)).toHaveLength(5);
    expect(html).toContain('aria-keyshortcuts="ArrowLeft">Previous step');
    expect(html).toContain('aria-keyshortcuts="ArrowRight" disabled="">Next step');
    expect(html).toContain('role="log" aria-labelledby="setup-log-title"');
    expect(html).not.toContain("See the result");
  });

  it.each([
    ["FAILED", "UNVERIFIED", "Failed"],
    ["INCOMPLETE", "UNVERIFIED", "Incomplete"],
    ["TIMED_OUT", "UNVERIFIED", "Timed out"],
    ["CANCELLED", "UNVERIFIED", "Cancelled"],
    ["BLOCKED", "NOT_SUPPORTED", "Not supported here"],
    ["PASSED", "PASSED", "Passed"],
  ] as const)("shows the outcome for a %s baseline and links to its published report", (status, verdict, label) => {
    const finishedBaseline = status === "PASSED" ? sampleReports[0].baseline! : { ...baseline, status };
    const html = liveMarkup({
      ...baseProgress,
      phase: "COMPLETE",
      commitSha: finishedBaseline.commitSha,
      baseline: finishedBaseline,
      verdict,
      reportUrl,
    });
    expect(liveStatus(html)).toBe(label);
    expect(html).toContain(`href="${reportUrl}"`);
    expect(html).not.toContain("Stop check");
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
    expect(html).toContain('href="/support"');
    expect(html).toContain("No README setup steps were recorded.");
    expect(html).toContain("Get repo · Failed · No pinned GitHub version saved");
    expect(html).not.toContain("clean sandbox");
  });

  it("shows a starting step in the plan without adding unrecorded commands to the log", () => {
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
    expect(liveStatus(html)).toBe("First try, step 2 of 3");
    expect(html).toContain('aria-label="First try starting"');
    expect(html).toContain('aria-label="First try skipped"');
    expect(html).toContain('id="log-BASELINE-1"');
    expect(html).not.toContain('id="log-BASELINE-2"');
    expect(html).not.toContain('id="log-BASELINE-3"');
  });

  it("keeps the active command and its timestamp visible without showing a finish", () => {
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
    expect(liveStatus(html)).toBe("First try, step 2 of 2");
    expect(html).toContain('aria-label="First try running"');
    expect(html).toContain('dateTime="2026-01-15T12:10:11.000Z" title="UTC">12:10:11</time>');
    expect(html).toMatch(/<pre><span class="setup-log-prompt">\$<\/span> .*?ci &amp;&amp; .*?run configure<span class="setup-log-cursor"/);
    expect(html).not.toContain('id="log-BASELINE-2-status"');
  });

  it("combines recorded output chunks and only lists the command once", () => {
    const html = liveMarkup({
      ...baseProgress,
      output: [
        { cursor: 1, attempt: "BASELINE", stepPosition: 1, text: "$ npm ci\n<i>install" },
        { cursor: 2, attempt: "BASELINE", stepPosition: 1, text: " complete</i>\n" },
      ],
    });
    const commands = [...html.matchAll(/<pre>(.*?)<\/pre>/g)].map(([, line]) => line.replace(/<[^>]+>/g, ""));
    expect(commands.filter((line) => line === "$ npm ci")).toHaveLength(1);
    expect(html).toContain("<pre>&lt;i&gt;install complete&lt;/i&gt;</pre>");
  });

  it("distinguishes later commands from the first failure and preserves skipped steps", () => {
    const progress: RunProgress = {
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
    };
    const html = liveMarkup(progress);
    const attempt = renderToStaticMarkup(createElement(CheckStepEvidence, {
      stage: checkStages(progress)[2], progress, sample: false, active: false, verified: null, onLog: () => {},
    }));
    expect(html).toContain('<strong>README line 11 failed</strong>');
    expect(html).toContain("npm could not find the compile script.");
    expect(attempt).toContain('aria-label="First try not reached"');
    expect(attempt).toContain('aria-label="First try skipped"');
    expect(html).toContain("Failed on README line 11");
    expect(html).not.toContain('id="log-BASELINE-3"');
    expect(html).not.toContain('id="log-BASELINE-4"');
  });

  it("withholds unreached fixture output when replay starts or is stopped", () => {
    const active = renderToStaticMarkup(createElement(CheckWorkspace, { progress: sampleProgress(example, 0), sample: true }));
    const cancelled = renderToStaticMarkup(createElement(CheckWorkspace, {
      progress: sampleProgress(example, 1, true), sample: true, stopped: true,
    }));
    expect(active).toContain('aria-label="First try pending"');
    expect(active).not.toContain('id="log-BASELINE-1-output"');
    expect(cancelled).toContain("Check stopped");
    expect(cancelled).toContain('id="log-BASELINE-1-output"');
    expect(cancelled).not.toContain('id="log-BASELINE-2"');
    expect(cancelled).not.toContain('class="check-outcome tone-broken"');
  });

  it("shows diagnosis progress and marks the fix verified only after the second try", () => {
    const queued = liveMarkup({ ...baseProgress, phase: "DIAGNOSING", baseline });
    expect(liveStatus(queued)).toBe("Looking for the reason…");
    const replay = liveMarkup({
      ...baseProgress,
      phase: "VERIFICATION",
      baseline,
      diagnosis: example.diagnosis,
      readmeDiff: example.readmeDiff,
      verification: example.verification,
    });
    expect(replay).toContain("New clean sandbox · same version c4b83fe");
    expect(replay).not.toContain("Fix tested.");
    const finished = liveMarkup({ ...sampleProgress(example, playbackLength(example)), reportUrl });
    expect(finished).toContain("Fix tested.");
    expect(finished).toContain("All 3 steps passed from the start");
  });

  it.each(["PASSED", "VERIFIED_FIX"] as const)("does not endorse a recorded %s verdict when its evidence is incomplete", (verdict) => {
    const html = liveMarkup({ ...baseProgress, phase: "COMPLETE", baseline, verdict, reportUrl });
    expect(liveStatus(html)).toBe("Check complete");
    expect(html).toContain("Some setup evidence is unavailable.");
    expect(html).not.toContain("Fix tested.");
    expect(html).not.toContain("Verified fix");
  });

  it("shows the saved reason when a check stops", () => {
    const html = liveMarkup({
      ...baseProgress, phase: "COMPLETE", baseline: { ...baseline, status: "CANCELLED" },
      verdict: "UNVERIFIED", message: "The run was cancelled.",
    });
    expect(liveStatus(html)).toBe("Cancelled");
    expect(html).toContain("This check was stopped.");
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
    expect(html).toContain("Setup not <span>fixed</span>");
    expect(html).toContain("Missing script: compile");
    expect(html).toMatch(/id="report-log" hidden.*?&lt;script&gt;untrusted output&lt;\/script&gt;/);
    expect(html).not.toContain("<script>untrusted output</script>");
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
    expect(html).toContain("<dt>Total elapsed</dt><dd>1m 5s</dd>");
    expect(html).toMatch(/<dt>OpenAI cost<\/dt><dd>.*?incomplete.*?<\/dd>/);
    expect(html).toMatch(/<details class="setup-disclosure" id="result-technical-details"><summary>Technical details<\/summary>[\s\S]*?12 input tokens/);
    expect(html).toContain('href="https://github.com/owner/new-project#readme">Open README');
    readPublishedReport.mockResolvedValueOnce({ ...report, verdict: "UNVERIFIED" });
    const unverified = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(unverified).not.toContain("Open README");
  });
});
