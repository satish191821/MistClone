import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SetupLog } from "../src/app/setup-log";
import { SetupProof } from "../src/app/setup-proof";
import { setupLog } from "../src/lib/check-display";
import { sampleReports } from "../src/lib/sample-reports";

const example = sampleReports.find(({ slug }) => slug === "verified-setup")!;

describe("check and result evidence", () => {
  it("shows one row for a shared command and two rows for a replacement", () => {
    const html = renderToStaticMarkup(createElement(SetupProof, {
      baseline: example.baseline,
      verification: example.verification,
    }));
    expect(html).toMatch(/>ci<\/span>.*?First try passed.*?Second try passed/);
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

  it("colors command tokens and indents output with a cursor only on the live running command", () => {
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
    expect(html).toMatch(/data-tone="output".*<span class="setup-log-program">node<\/span> <span class="setup-log-option">--check<\/span>/);
    expect(html).toContain("plain npm output");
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
