import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Command } from "../src/app/command-text";
import ReportPage from "../src/app/reports/[slug]/page";
import { ReportSummary } from "../src/app/reports/[slug]/report-summary";
import { findRealReport } from "../src/lib/real-reports";
import { sampleReports } from "../src/lib/sample-reports";
import { brokenReadmeReport } from "../src/lib/broken-readme-report";
import type { Report } from "../src/lib/types";

const passed = findRealReport("b1745b8a-24b0-48a2-8341-c45391645829")!;
const fixed = findRealReport("a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;
const codeBug = findRealReport("2f45f21a-5305-4e2f-961f-121c7102adfc")!;
const { readPublishedReport, fetchPinnedInstallSummary } = vi.hoisted(() => ({
  readPublishedReport: vi.fn<(slug: string) => Promise<Report | null>>(),
  fetchPinnedInstallSummary: vi.fn().mockResolvedValue(null),
}));
vi.mock("../src/lib/server/run-service", () => ({ readPublishedReport }));
vi.mock("../src/lib/server/github-repository", () => ({ fetchPinnedInstallSummary }));

function render(report: Report) {
  return renderToStaticMarkup(createElement(ReportSummary, { report, sample: false }));
}

async function renderPage(slug: string) {
  return renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
}

function proof(html: string) {
  return html.split('<table class="setup-proof"')[1]?.split("</table>")[0] ?? "";
}

describe("saved report", () => {
  it("shows the archived pass, one row per step, recorded server response, and sharing action", async () => {
    const html = await renderPage(passed.slug);
    expect(html).toMatch(/Setup <span>passed<\/span>[\s\S]*How do I know\?[\s\S]*What now\?/);
    expect(html).toContain(passed.commitSha);
    expect(html).toContain(new Date(passed.baseline!.finishedAt!).toISOString());
    expect(proof(html).match(/aria-label="First try passed"/g)).toHaveLength(passed.baseline!.steps.length);
    expect(proof(html)).toContain("1st try");
    expect(html).toContain("answered HTTP 200.");
    expect(html).toContain("Copy report link");
    expect(html).toContain("check again when the README changes");
    expect(html).toContain('aria-expanded="false" aria-controls="report-log"');
    expect(html).toContain('id="report-log" hidden');
    expect(html).not.toContain("VERIFIED FIX");
    expect(html).not.toContain("When you share it");
  });

  it("shows the archived fixed run from step one, the exact insertion, and actions", async () => {
    const html = await renderPage(fixed.slug);
    expect(html).toMatch(/class="result-title-verified"[^>]*>[\s\S]*class="result-title-copy">Fixed and <span>tested<\/span>[\s\S]*How do I know\?[\s\S]*What now\?/);
    expect(html).toContain('class="stamp result-verified-stamp">VERIFIED FIX</span>');
    expect(html).toContain("at the same commit, with the same settings");
    expect(proof(html).match(/aria-label="Second try passed"/g)).toHaveLength(fixed.verification!.steps.length);
    expect(proof(html)).toMatch(/data-change="added"[\s\S]*?run build/);
    expect(html).toContain("Insert the highlighted command above line");
    expect(html).toContain(">Copy line</button>");
    expect(html).toContain(`href="${fixed.repositoryUrl}#readme">Open README`);
    expect(html).toContain(`href="/?repositoryUrl=${encodeURIComponent(fixed.repositoryUrl)}">Run it again`);
    expect(html).toContain('class="setup-disclosure result-instructions"><summary>Run it yourself');
    expect(html).toMatch(/setup-log-program">git<\/span> checkout <span class="setup-log-option">--detach/);
  });

  it("keeps the verified headline together on phones and places its stamp below", () => {
    const styles = readFileSync(new URL("../src/app/reports/[slug]/report-summary.css", import.meta.url), "utf8");
    expect(styles).toContain("@media (max-width: 600px)");
    expect(styles).toContain(".result-heading h1.result-title-verified { flex-wrap: wrap; }");
    expect(styles).toContain(".result-title-verified .result-title-copy { white-space: nowrap; }");
    expect(styles).toContain(".result-heading h1.result-title-verified > .result-verified-stamp { flex: 0 0 auto; }");
    expect(styles).toContain(".result-verified-stamp { animation: stamp-in .5s .4s ease-in both; }");
  });

  it("shows the first failed command, real error, and diagnosis above the fresh proof", () => {
    const html = render(fixed);
    expect(html).toContain("First try failed at README line 9.");
    expect(html).toContain('aria-label="What broke"');
    expect(html).toContain("Cannot find module");
    expect(html).toContain("./dist/message.js");
    expect(html).toContain("Running npm run build before npm test should generate the missing file.");
  });

  it("shows the archived code failure with the actual error and a project-code action", async () => {
    const html = await renderPage(codeBug.slug);
    expect(html).toContain("Setup not <span>fixed</span>");
    expect(proof(html)).toContain("aria-label=\"First try failed\"");
    expect(html).toContain("SyntaxError: Unexpected token");
    expect(html).toContain("src/index.js on line 6");
    expect(html).toContain("Fix the syntax error in the project code");
    expect(html).not.toContain("Open README");
    expect(html).not.toContain("Run it yourself");
    expect(html).toContain("<dt>Packages in the lockfile</dt><dd>0</dd>");
  });

  it("shows a saved unsupported reason and another-repository link without making up command evidence", async () => {
    const slug = "unsupported-check";
    readPublishedReport.mockResolvedValueOnce({
      ...passed, slug, verdict: "NOT_SUPPORTED", commitSha: null, baseline: null,
      verification: null, output: [], message: "The repository has no npm lockfile.",
    });
    const html = await renderPage(slug);
    expect(html).toContain("Setup not <span>supported</span>");
    expect(html).toContain("The repository has no npm lockfile.");
    expect(html).toContain('href="/">Try another repository');
    expect(proof(html)).toBe("");
    expect(html).not.toContain("Copy report link");
  });

  it("keeps the server omission visible when only selected installation passed", () => {
    const baseline = passed.baseline!;
    const html = render({ ...passed, baseline: { ...baseline, steps: baseline.steps.slice(0, 1) }, setupSelection: {
      method: "ai", picked: [baseline.steps[0].readmeLines], omitted: [{ lines: baseline.steps[1].readmeLines, reason: "no_address" }],
    } });
    expect(html).toContain("Install <span>works</span>");
    expect(html).toContain("App server testing was skipped");
    expect(html).toContain("AI picked 1 of 2 commands");
    expect(proof(html)).not.toContain("HTTP 200");
  });

  it("escapes recorded output, even if it looks like markup", () => {
    const html = render({ ...passed, output: [{ cursor: 1, attempt: "BASELINE", stepPosition: 1, text: "<img src=x>\n" }] });
    expect(html).toContain("&lt;img src=x&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("uses the pinned lockfile summary for a published report", async () => {
    const report = { ...fixed, slug: "published-check", installSummary: undefined };
    readPublishedReport.mockResolvedValueOnce(report);
    fetchPinnedInstallSummary.mockResolvedValueOnce({
      packageCount: 9, installScriptCount: 2, outsideRegistryCount: 1, unknownSourceCount: 3,
    });
    const html = await renderPage(report.slug);
    expect(fetchPinnedInstallSummary).toHaveBeenLastCalledWith(report.repositoryUrl, report.commitSha);
    expect(html).toContain("<dt>Packages with install scripts</dt><dd>2</dd>");
  });

  it("withholds fix instructions when replay evidence is missing, incomplete, or inconsistent", () => {
    const verification = fixed.verification!;
    const cases: Partial<Report>[] = [
      { verification: null },
      { verification: { ...verification, steps: [] } },
      { verification: { ...verification, steps: verification.steps.slice(0, 2) } },
      { verification: { ...verification, steps: verification.steps.map((step, index) => index === 1 ? { ...step, status: "SKIPPED" } : step) } },
      { verification: { ...verification, profile: { ...verification.profile, npmVersion: "99.0.0" } } },
      { verification: { ...verification, commitSha: "different" } },
      { readmeDiff: null },
      { baseline: { ...fixed.baseline!, firstFailurePosition: null } },
    ];
    for (const evidence of cases) {
      const html = render({ ...fixed, ...evidence });
      expect(html).toContain("Evidence <span>unavailable</span>");
      expect(html).not.toContain(">Copy line</button>");
      expect(html).not.toContain("Run it yourself");
    }
  });

  it("offers a fresh check when evidence for a passing result is unavailable", () => {
    const html = render({ ...passed, baseline: null, output: [] });
    expect(html).toContain("Evidence <span>unavailable</span>");
    expect(html).not.toContain("Copy report link");
  });

  it("offers the exact replacement and shows its saved original error in the full log", () => {
    const html = render(brokenReadmeReport);
    expect(html).toContain("Replace line 9 with the highlighted command");
    expect(proof(html)).toMatch(/data-change="added"[\s\S]*?run check-setup/);
    expect(html.slice(html.indexOf('id="report-log"'))).toContain("Missing script:");
  });

  it("uses recorded HTTP status in proof without inventing commands", () => {
    const example = sampleReports.find(({ slug }) => slug === "readiness-404")!;
    const html = renderToStaticMarkup(createElement(ReportSummary, { report: example, sample: true }));
    expect(html).toContain("answered HTTP 404.");
    expect(html).toContain("Sample report");
    expect(html).toContain(`href="/runs/${example.slug}">Run it again`);
    expect(html).not.toContain("Run it yourself");
  });

  it("shows when output is unavailable without claiming it was saved", () => {
    const html = render({ ...passed, output: [] });
    expect(proof(html)).toContain("npm");
    expect(proof(html)).not.toContain("audited 1 package");
  });

  it("keeps the cancellation reason with an empty run", () => {
    const html = render({
      ...fixed, baseline: { ...fixed.baseline!, status: "CANCELLED", steps: [], firstFailurePosition: null },
      verification: null, verdict: "UNVERIFIED", readmeDiff: null, diagnosis: null, output: [], message: "Check cancelled.",
    });
    expect(proof(html)).toBe("");
    expect(html).toContain("Check cancelled.");
    expect(html).toContain("Start a new check to collect setup output.");
  });

  it("preserves termination reasons for steps without a first failure position", () => {
    const baseline = fixed.baseline!;
    for (const status of ["TIMED_OUT", "INCOMPLETE", "BLOCKED"] as const) {
      const html = render({ ...fixed, baseline: {
        ...baseline, status, firstFailurePosition: null,
        steps: baseline.steps.map((step) => step.position === 2 ? { ...step, status, message: "The setup command stopped." } : step),
      }, verification: null, verdict: "UNVERIFIED", readmeDiff: null, output: [], diagnosis: null });
      expect(html).toContain("The setup command stopped.");
      expect(html).toContain("README line 9");
    }
  });

  it("keeps an unsuccessful second attempt and a distinct report reason visible", () => {
    const verification = fixed.verification!;
    const html = render({
      ...fixed, verdict: "UNVERIFIED", message: "The run was cancelled.",
      verification: { ...verification, status: "INCOMPLETE", firstFailurePosition: 1,
        steps: [{ ...verification.steps[0], status: "INCOMPLETE", message: "The setup command stopped." }] },
      output: [],
    });
    expect(html).toMatch(/Second try · README line[\s\S]*The setup command stopped\./);
    expect(html).toContain("The run was cancelled.");
    expect(html).not.toContain("Copy line");
  });

  it("uses one terminal palette for prompts, programs, options and fixes", () => {
    const html = renderToStaticMarkup(createElement(Command, {
      command: "git checkout --detach abc && cd -- ./repo && npm ci && node --check index.js",
      change: "added",
    }));
    for (const program of ["git", "cd", "npm", "node"]) {
      expect(html).toContain(`class="setup-log-program">${program}</span>`);
    }
    expect(html).not.toContain('class="setup-log-prompt"');
    expect(html).toContain('class="setup-log-option">--check');
    expect(html).toContain('data-change="added"');
  });

  it("covers a pending submission with the shared full-screen loader and clears it on errors", () => {
    const source = readFileSync(new URL("../src/app/submit-form.tsx", import.meta.url), "utf8");
    const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
    expect(source).toMatch(/setRepositoryUrl\(url\);\s*void submit\(undefined, url\);/);
    expect(source).toContain('className="submission-overlay" role="status" aria-live="polite"');
    expect(source).toContain('label={slow ? "Still working, this one takes longer" : "Reading the README…"}');
    expect(source).not.toContain("starter-loading");
    expect(source).toContain("setSubmitting(false);");
    expect(styles).toContain(".submission-overlay { position: fixed; inset: 0; z-index: 10000;");
    expect(styles).toContain("var(--mist) 85%, transparent");
    expect(styles).toContain("width: 96px; height: 96px;");
    expect(styles).toContain("font-size: 1.2rem;");
  });

  it("uses the requested browser tab icon", () => {
    const icon = readFileSync(new URL("../src/app/icon.svg", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    expect(icon).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#f9e650"/><path d="M7 10h18M7 16h18M7 22h11" stroke="#191c20" stroke-width="3"/></svg>\n');
  });

  it("shows disclosure arrows only with open dividers", () => {
    const setupStyles = readFileSync(new URL("../src/app/setup-pages.css", import.meta.url), "utf8");
    expect(setupStyles).toContain('.setup-disclosure > summary::after { content: "▾";');
    expect(setupStyles).toContain(".setup-disclosure[open] { padding-bottom: 14px; }");
    expect(setupStyles).toContain(".setup-disclosure[open] > summary { border-bottom: 1px solid var(--line); }");
  });
});
