import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { logClockTime, SetupLog } from "../src/app/setup-log";
import { SetupProof } from "../src/app/setup-proof";
import { CheckStepEvidence } from "../src/app/runs/[runKey]/check-step-evidence";
import { CheckWorkspace } from "../src/app/runs/[runKey]/check-workspace";
import { checkStages, failureReason, firstStepError, setupLog } from "../src/lib/check-display";
import { brokenReadmeReport } from "../src/lib/broken-readme-report";
import { playbackLength, sampleProgress } from "../src/lib/playback";
import { sampleReports } from "../src/lib/sample-reports";
import { realReports } from "../src/lib/real-reports";

const example = sampleReports.find(({ slug }) => slug === "verified-setup")!;

describe("check and result evidence", () => {
  it("styles the outcome like a raised sheet and respects reduced motion", () => {
    const styles = readFileSync(new URL("../src/app/runs/[runKey]/check-workspace.css", import.meta.url), "utf8");
    expect(styles).toContain("border: 2px solid var(--tone);");
    expect(styles).toContain("border-top-width: 4px;");
    expect(styles).toContain("background: var(--sheet);");
    expect(styles).toContain("box-shadow: 0 10px 30px rgb(0 0 0 / .25);");
    expect(styles).toContain("width: 28px; height: 28px;");
    expect(styles).toContain("font-size: 1.05rem;");
    expect(styles).toContain("check-outcome-enter .3s ease-out");
    expect(styles).toContain("translateY(-16px)");
    expect(styles).toContain("@media (prefers-reduced-motion: no-preference)");
  });

  it.each(["2f45f21a-5305-4e2f-961f-121c7102adfc", "a0d1cb45-20ef-47f5-bf10-71739addcdc5"])("shows the saved diagnosis for real report %s", (slug) => {
    const report = realReports.find((item) => item.slug === slug)!;
    const failed = report.baseline!.steps.find(({ status }) => status === "FAILED")!;
    expect(failureReason(failed, report.baseline!, report.output, report.diagnosis)).toBe(report.diagnosis);
    const progress = sampleProgress(report, playbackLength(report));
    const html = renderToStaticMarkup(createElement(CheckWorkspace, { progress }));
    if (report.verdict === "VERIFIED_FIX") {
      expect(html).toContain('class="check-outcome tone-proved"');
    } else {
      expect(html).toContain('class="check-outcome tone-broken"');
      expect(html).toContain('<pre class="terminal-output">SyntaxError: Unexpected token');
      expect(html.indexOf("check-outcome")).toBeLessThan(html.indexOf('aria-label="Check steps"'));
      expect(html).toContain(report.diagnosis!);
    }
  });

  it("uses the step message when no saved diagnosis exists", () => {
    const report = realReports.find(({ slug }) => slug === "a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;
    const failed = report.baseline!.steps.find(({ status }) => status === "FAILED")!;
    expect(failureReason(failed, report.baseline!, report.output)).toBe(failed.message);
    expect(failureReason(failed, report.baseline!, report.output, null, true))
      .toBe("This command failed. Looking for the reason.");
  });

  it("shows the proved edit in the same box after the check completes", () => {
    const report = realReports.find(({ slug }) => slug === "a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;
    const progress = sampleProgress(report, playbackLength(report));
    expect(progress.verdict).toBe("VERIFIED_FIX");
    const html = renderToStaticMarkup(createElement(CheckWorkspace, { progress }));
    expect(html).not.toContain('class="check-outcome tone-broken"');
    expect(html).toMatch(/Added <code[^>]+data-change="added".*?build<\/code> before README line .*?Every required step passed in a fresh sandbox/);
  });

  it("selects the first diagnostic line without echo, progress, or npm metadata", () => {
    expect(firstStepError("> npm test\r\nnpm error code 1\r\n  SyntaxError: Unexpected token\r\nError: later"))
      .toBe("SyntaxError: Unexpected token");
    expect(firstStepError("added 3 packages\nProcess exited with code 1.")).toBeUndefined();
  });

  it("uses short waiting copy while diagnosis is in progress", () => {
    const report = realReports.find(({ slug }) => slug === "a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;
    const progress = { ...sampleProgress(report, playbackLength(report)), phase: "DIAGNOSING" as const, diagnosis: null };
    const html = renderToStaticMarkup(createElement(CheckWorkspace, { progress }));
    expect(html).toContain("This command failed. Looking for the reason.");
    expect(html).not.toContain("nonzero exit code");
  });

  it("shows the recorded failure, diagnosis, edit, and usage in the AI walkthrough", () => {
    const progress = sampleProgress(brokenReadmeReport, playbackLength(brokenReadmeReport));
    const html = renderToStaticMarkup(createElement(CheckStepEvidence, {
      stage: checkStages(progress)[3], progress, sample: true, active: false, verified: null, onLog: () => {},
    }));
    expect(html).toContain("Error on README line 9");
    expect(html).toContain(brokenReadmeReport.diagnosis);
    expect(html).toContain("Changed line 9 in README.md");
    expect(html).toMatch(/<ins><code[^>]+data-change="added".*?run check-setup<\/code><\/ins>/);
    expect(html).toContain("632 input + 88 output tokens, est. $0.002144");
    expect(html).toContain('<details class="timeline-details"><summary>Technical details</summary>');
    expect(html).not.toContain("<table");
  });

  it("shows the chosen sandbox's own commands, elapsed seconds, and closed technical evidence", () => {
    const progress = sampleProgress(brokenReadmeReport, playbackLength(brokenReadmeReport));
    const markup = (index: number) => renderToStaticMarkup(createElement(CheckStepEvidence, {
      stage: checkStages(progress)[index], progress, sample: true, active: false, verified: null, onLog: () => {},
    }));
    const original = markup(2);
    expect(original).toContain("Seconds");
    expect(original).toContain("<td>7.38</td>");
    expect(original).toContain('aria-label="First try failed"');
    expect(original).toContain('aria-label="First try not reached"');
    expect(original).toContain('<details class="timeline-details"><summary>Technical details</summary>');
    expect(original).toContain("Exit code 1");
    expect(original).not.toContain("check-setup");
    expect(markup(4)).toContain('aria-label="Second try passed"');
    expect(markup(4)).toContain("check-setup");
  });
  it("routes saved replay facts to their stages without filling in missing evidence", () => {
    const progress = sampleProgress(brokenReadmeReport, playbackLength(brokenReadmeReport));
    const stages = checkStages(progress);
    expect(stages.map(({ name, status }) => [name, status])).toEqual([
      ["Get repo", "Done"], ["Read README", "Done"], ["Sandbox 1", "Failed"],
      ["AI fix", "Done"], ["Sandbox 2", "Done"], ["Report", "Done"],
    ]);
    expect(stages[3].detail).toBe("gpt-6.2-sol, 632 input + 88 output tokens, est. $0.002144");
    expect(stages[4].detail).toBe("New clean sandbox · same version dbb813c · npm registry downloads only");
    const log = setupLog(progress, stages);
    expect(log.filter(({ id }) => stages.some((stage) => stage.id === id)).map(({ id }) => id))
      .toEqual(stages.map(({ id }) => id));
    for (const stage of stages) expect(log.find(({ id }) => id === stage.id)?.text).toContain(stage.detail);
    const passing = sampleProgress(sampleReports[0], playbackLength(sampleReports[0]));
    expect(checkStages(passing).slice(3).map(({ status }) => status)).toEqual(["Not needed", "Not needed", "Done"]);
    expect(checkStages({ ...progress, modelUsage: undefined })[3].detail).toBe("README edit saved");
    expect(checkStages({ ...progress, verification: null })[4]).toMatchObject({ status: "Failed", detail: "No second sandbox run saved" });
  });

  it("distinguishes the live preparation milestones and an interrupted diagnosis", () => {
    const progress = {
      ...sampleProgress(example, 0), phase: "PREPARING" as const, baseline: null, commitSha: null,
    };
    expect(checkStages(progress).map(({ status }) => status)).toEqual([
      "Running", "Waiting", "Waiting", "Waiting", "Waiting", "Waiting",
    ]);
    const pinned = { ...progress, commitSha: example.commitSha };
    expect(checkStages(pinned)[1].status).toBe("Running");
    expect(checkStages({ ...pinned, preparingSandbox: true })[2].status).toBe("Running");
    const ended = { ...pinned, baseline: example.baseline, phase: "COMPLETE" as const, diagnosisReached: true };
    expect(checkStages(ended)[3].status).toBe("Failed");
    expect(checkStages(ended)[4].status).toBe("Not needed");
  });

  it("uses local clock offsets for the same recorded instant and ignores invalid timestamps", () => {
    const timestamp = "2026-12-30T07:16:59.256+00:00";
    const format = (timeZone: string) => new Intl.DateTimeFormat("en-GB", {
      timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    expect(logClockTime(timestamp, format("Asia/Kolkata"))).toBe("12:46:59");
    expect(logClockTime(timestamp, format("America/Los_Angeles"))).toBe("23:16:59");
    expect(logClockTime("invalid", format("Asia/Kolkata"))).toBe("");
  });
  it("shows one row for a shared command and two rows for a replacement", () => {
    const html = renderToStaticMarkup(createElement(SetupProof, {
      baseline: example.baseline,
      verification: example.verification,
    }));
    expect(html).toMatch(/ ci<\/code>.*?First try passed.*?Second try passed/);
    expect(html).toMatch(/class="proof-failed proof-removed".*compile.*First try failed.*class="proof-added".*build.*Second try passed/);
    expect(html).toContain('aria-label="First try not reached"');
  });

  it("aligns commands after a prerequisite and shows both versions of their line numbers", () => {
    const baseline = example.baseline!;
    const verification = example.verification!;
    const prerequisite = { ...verification.steps[1], command: "npm run generate" };
    const html = renderToStaticMarkup(createElement(SetupProof, {
      baseline,
      verification: {
        ...verification,
        steps: [
          verification.steps[0],
          prerequisite,
          { ...baseline.steps[1], position: 3, readmeLines: [12, 12], status: "PASSED" },
          { ...verification.steps[2], position: 4, readmeLines: [16, 17] },
        ],
      },
    }));
    expect(html).toMatch(/class="proof-added".*generate/);
    expect(html).toMatch(/11 → 12.*compile.*First try failed.*Second try passed/);
    expect(html).toContain("15–16 → 16–17");
    expect(html).not.toContain("proof-removed");
  });

  it("labels a launch request before the sandbox confirms execution", () => {
    const baseline = example.baseline!;
    const log = setupLog({
      baseline: { ...baseline, steps: [{ ...baseline.steps[0], status: "STARTING", finishedAt: null }] },
      verification: null,
      output: [],
    });
    expect(log).toContainEqual(expect.objectContaining({ text: "Launch requested for npm ci" }));
    expect(log.some(({ text }) => text === "$ npm ci")).toBe(false);
  });

  it("colors command tokens, leaves saved output as plain text and shows a cursor only on the running command", () => {
    const baseline = example.baseline!;
    const step = { ...baseline.steps[0], command: "npm run check -- --check", status: "RUNNING" as const, finishedAt: null };
    const entries = setupLog({
      baseline: { ...baseline, status: "RUNNING", steps: [step] },
      verification: null,
      output: [{ cursor: 1, attempt: "BASELINE", stepPosition: 1, text: "> node --check setup.test.js\nplain npm output" }],
    });
    const html = renderToStaticMarkup(createElement(SetupLog, { entries, live: true, active: true }));
    expect(html).toContain('<span class="setup-log-prompt">$</span> <span class="setup-log-program">npm</span>');
    expect(html).toContain('<span class="setup-log-option">--check</span><span class="setup-log-cursor" aria-hidden="true">');
    expect(html).toMatch(/data-tone="output"[^>]*><pre>&gt; node --check setup.test.js\nplain npm output<\/pre>/);
    expect(renderToStaticMarkup(createElement(SetupLog, { entries }))).not.toContain("setup-log-cursor");
    expect(renderToStaticMarkup(createElement(SetupLog, { entries, live: true }))).not.toContain("setup-log-cursor");
    expect(setupLog(example).some(({ running }) => running)).toBe(false);
  });

  it("preserves streamed output order and keeps unrun commands out of the terminal", () => {
    const log = setupLog({
      ...example,
      output: [
        { cursor: 1, attempt: "BASELINE", stepPosition: 1, text: "$ npm ci\npart " },
        { cursor: 2, attempt: "BASELINE", stepPosition: 1, text: "one\npart two\n" },
      ],
    });
    expect(log.filter(({ id }) => id.startsWith("BASELINE-1"))).toEqual([
      expect.objectContaining({ text: "$ npm ci" }),
      expect.objectContaining({ text: "part one\npart two" }),
      expect.objectContaining({ text: "✓ Passed" }),
    ]);
    expect(log.some(({ id }) => id === "BASELINE-3")).toBe(false);
    expect(log.findIndex(({ id }) => id === "diagnosis")).toBeLessThan(log.findIndex(({ id }) => id === "VERIFICATION"));
  });
});
