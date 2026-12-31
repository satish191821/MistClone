import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ReportPage from "../src/app/reports/[slug]/page";
import { ReportSummary } from "../src/app/reports/[slug]/report-summary";
import { checkMessage } from "../src/lib/presentation";
import { sampleReports } from "../src/lib/sample-reports";
import { findRealReport } from "../src/lib/real-reports";
import type { Report } from "../src/lib/types";

const verified = sampleReports.find(({ slug }) => slug === "verified-setup")!;
const { readPublishedReport, fetchPinnedInstallSummary } = vi.hoisted(() => ({
  readPublishedReport: vi.fn<(slug: string) => Promise<Report | null>>(),
  fetchPinnedInstallSummary: vi.fn().mockResolvedValue(null),
}));
vi.mock("../src/lib/server/run-service", () => ({ readPublishedReport }));
vi.mock("../src/lib/server/github-repository", () => ({ fetchPinnedInstallSummary }));

function renderSummary(report: Report, sample = false) {
  return renderToStaticMarkup(createElement(ReportSummary, { report, sample }));
}

describe("saved report", () => {
  it("limits passing claims to the selected lines and discloses the server omission", () => {
    const report = findRealReport("b1745b8a-24b0-48a2-8341-c45391645829")!;
    const baseline = report.baseline!;
    const html = renderSummary({ ...report, baseline: { ...baseline, steps: baseline.steps.slice(0, 1) }, setupSelection: {
      method: "ai", picked: [baseline.steps[0].readmeLines],
      omitted: [{ lines: baseline.steps[1].readmeLines, reason: "no_address" }],
    } });
    expect(html).toContain("AI picked 1 of 2 commands");
    expect(html).toContain("Only the selected README commands passed.");
    expect(html).toContain("App server not tested; the README gives no supported address.");
    expect(html).toContain("<h1 id=\"result-title\">Install <span>works.</span></h1>");
    expect(html).toContain("<dt>Proof</dt><dd>The install passed.</dd>");
    expect(html).toContain("<p class=\"report-share-title\">Install works</p>");
    expect(html).not.toContain("Works as written");
    expect(html).not.toContain("The server responded");
  });
  it("hides the time row when no elapsed time was saved", () => {
    const html = renderSummary({ ...verified, elapsedMs: null });
    expect(html).not.toContain("<dt>Time</dt>");
  });

  it("tells the missing-build story from the permanent report and offers both retry paths", async () => {
    const slug = "a0d1cb45-20ef-47f5-bf10-71739addcdc5";
    const report = findRealReport(slug)!;
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
    expect(report.baseline?.steps.map((step) => step.command)).toEqual(["npm ci", "npm test"]);
    expect(html).toContain("<dt>README said</dt>");
    expect(html).toContain("<dt>What broke</dt>");
    expect(html).toContain("dist/message.js");
    expect(html).toContain("<dt>We changed</dt>");
    expect(html).toContain("npm run build");
    expect(html).toContain("<dt>Proof</dt>");
    expect(html).toContain("Every required step passed from step one");
    expect(html.replaceAll("\n", " ")).toMatch(/Run it yourself.*?Copy all.*?git clone.*?git checkout --detach a9890803f1744896ec2211f78583790cda73b9ae.*?npm ci.*?You should see.*?npm run build.*?npm test.*?What gets installed/);
    expect(html).toContain("This is not a virus scan.");
    const header = html.slice(0, html.indexOf('<dl class="result-intro">'));
    expect(header).toContain(`class="button primary" href="/runs/${slug}">Play again</a>`);
    expect(header).toContain(`class="button secondary" href="/?repositoryUrl=${encodeURIComponent(report.repositoryUrl)}">Run again</a>`);
  });

  it("shows saved server evidence and escapes command output in both views", () => {
    const report = findRealReport("b1745b8a-24b0-48a2-8341-c45391645829")!;
    const html = renderSummary({
      ...report,
      output: [{ cursor: 1, attempt: "BASELINE", stepPosition: 2, text: "<img src=x onerror=alert(1)>\n" }],
    });
    const endpoint = report.baseline!.steps[1].readinessEndpoint;
    expect(html).toContain("<code>" + endpoint + "</code> answered HTTP 200.");
    expect(html.match(/<pre[^>]*>&lt;img src=x onerror=alert\(1\)&gt;<\/pre>/g)).toHaveLength(3);
    expect(html).not.toContain("<img src=x");
  });

  it("shows archived lockfile metadata even when there are no passing instructions", async () => {
    const slug = "2f45f21a-5305-4e2f-961f-121c7102adfc";
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
    expect(html).not.toContain("Run it yourself");
    expect(html).toContain("<dt>Packages in the lockfile</dt><dd>0</dd>");
  });

  it("uses the pinned lockfile summary for a published report", async () => {
    const report = { ...verified, slug: "published-check" };
    readPublishedReport.mockResolvedValueOnce(report);
    fetchPinnedInstallSummary.mockResolvedValueOnce({
      packageCount: 9, installScriptCount: 2, outsideRegistryCount: 1, unknownSourceCount: 3,
    });
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: report.slug }) }));
    expect(fetchPinnedInstallSummary).toHaveBeenLastCalledWith(report.repositoryUrl, report.commitSha);
    expect(html).toContain("<dt>Packages with install scripts</dt><dd>2</dd>");
    expect(html).toContain("Could not tell where 3 packages come from.");
  });
  it("leads with the verified outcome and keeps the proof and fix instructions above collapsed logs and details", async () => {
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: verified.slug }) }));
    expect(html).toMatch(/<h1 id="result-title">Fixed and <span>tested\.<\/span><\/h1>/);
    const story = html.match(/<dl class="result-intro">.*?<\/dl>/)?.[0] ?? "";
    expect([...story.matchAll(/<dt>(.*?)<\/dt>/g)].map((match) => match[1]))
      .toEqual(["README said", "What broke", "We changed", "Proof"]);
    expect(html).toContain("Missing script: compile");
    expect(story).toContain("Every required step passed from step one");
    expect(html).toMatch(/Change this one line.*?Copy the new line.*?Open README\.md and replace line 11.*?original line matches.*?The proof.*?Same version, two separate sandboxes/);
    expect(html).toMatch(/The proof.*?aria-label="First try failed".*?aria-label="Second try passed".*?<details class="setup-disclosure"><summary>Full log<\/summary>/);
    expect(html).toContain('<details class="setup-disclosure" id="result-technical-details"><summary>Technical details</summary>');
    expect(html).toContain("Play again");
    expect(html).not.toContain("github.com/sample-labs/verified-setup");
    expect(html).not.toContain("Open on GitHub");
  });

  it("explains a verified failure without asking the reader to fix it again", () => {
    const baseline = verified.baseline!;
    const html = renderSummary({
      ...verified,
      baseline: {
        ...baseline,
        steps: baseline.steps.map((step) => step.position === baseline.firstFailurePosition
          ? { ...step, message: "The setup command returned a nonzero exit code." } : step),
      },
    });
    expect(html).toMatch(/<dt>What broke<\/dt><dd><code>npm error Missing script: .*?<\/code><p class="result-diagnosis">The README names a compile script that is absent from the package scripts./);
    expect(html).toContain("Replaced the failing line with");
    expect(html).not.toMatch(/before trying again|Fix that failure/);
  });

  it("links the real verified report to the current README and copies the added line", () => {
    const html = renderSummary({ ...verified, repositoryUrl: "https://github.com/owner/repository" });
    expect(html).toContain('href="https://github.com/owner/repository#readme" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain(">Copy line</button>");
    expect(html).toContain('<code class="readme-fix-line">npm run build</code>');
    expect(html).toContain('<span aria-label="Remove">−</span><code>npm run compile</code>');
  });

  it.each([
    ["with context", "@@ -10,3 +10,4 @@\n npm ci\n+npm run generate-client\n npm run build\n npm test\n"],
    ["without context", "@@ -10,0 +11 @@\n+npm run generate-client\n"],
  ])("inserts a prerequisite before the old line and preserves it %s", (_description, hunk) => {
    const baseline = verified.baseline!;
    const verification = verified.verification!;
    const currentCommand = verification.steps[1];
    const html = renderSummary({
      ...verified,
      baseline: { ...baseline, steps: baseline.steps.map((step) => step.position === 2 ? { ...step, command: currentCommand.command, message: "The generated client is missing." } : step) },
      verification: {
        ...verification,
        steps: [
          verification.steps[0],
          { ...currentCommand, command: "npm run generate-client" },
          { ...currentCommand, position: 3, readmeLines: [12, 12] },
          { ...verification.steps[2], position: 4, readmeLines: [16, 17] },
        ],
      },
      readmeDiff: "--- a/README.md\n+++ b/README.md\n" + hunk,
    });
    expect(html).toContain("Add this one line");
    expect(html).toContain("insert it above line 11");
    expect(html).toContain("Check for <code>npm run build</code>, keep that line, then save.");
    expect(html).toContain('<code class="readme-fix-line">npm run generate-client</code>');
    expect(html).not.toContain('aria-label="Remove"');
    expect(html).toMatch(/class="proof-added"><td>11<\/td>.*?generate-client<\/code>.*?aria-label="Second try passed".*?11 → 12/);
  });

  it("points to technical details when the saved patch cannot be reconciled with the failure", () => {
    const html = renderSummary({ ...verified, readmeDiff: verified.readmeDiff?.replace("-10,3 +10,3", "-11,3 +11,3") ?? null });
    expect(html).toContain("Some evidence is unavailable.");
    expect(html).not.toContain(">Copy line</button>");
  });

  it("discloses missing or incomplete second-try evidence without showing the correction", () => {
    for (const verification of [null, { ...verified.verification!, steps: [] }, {
      ...verified.verification!,
      steps: [{ ...verified.verification!.steps[0], status: "SKIPPED" as const }],
    }]) {
      const html = renderSummary({ ...verified, verification });
      expect(html).toContain("Some evidence is unavailable.");
      expect(html).not.toContain("Every required step passed.");
      expect(html).not.toContain(">Copy line</button>");
    }
  });

  it("withholds verified instructions across the report page when passing replay rows omit an original step", async () => {
    const slug = "truncated-replay";
    const verification = verified.verification!;
    readPublishedReport.mockResolvedValueOnce({
      ...verified,
      slug,
      verification: { ...verification, steps: verification.steps.slice(0, 2) },
    });
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
    expect(readPublishedReport).toHaveBeenCalledWith(slug);
    expect(html).toContain("Some evidence is unavailable.");
    expect(html).not.toContain("Every required step passed");
    expect(html).not.toContain(">Copy line</button>");
    expect(html).not.toContain("Open on GitHub");
  });

  it("requires a recorded baseline failure, matching profiles and the exact change", () => {
    const baseline = verified.baseline!;
    const verification = verified.verification!;
    const cases: Partial<Report>[] = [
      { baseline: { ...baseline, firstFailurePosition: null } },
      { baseline: { ...baseline, status: "PASSED" } },
      { verification: { ...verification, commitSha: "other-version" } },
      { verification: { ...verification, profile: { ...verification.profile, npmVersion: "99.0.0" } } },
      { verification: { ...verification, steps: verification.steps.map((step, index) => index === 1 ? { ...step, command: "npm run other" } : step) } },
      { verification: { ...verification, steps: verification.steps.map((step, index) => index === 2 ? { ...step, kind: "COMMAND" } : step) } },
    ];
    for (const evidence of cases) {
      const html = renderSummary({ ...verified, ...evidence });
      expect(html).toContain("Some evidence is unavailable.");
      expect(html).not.toContain("Every required step passed.");
      expect(html).not.toContain(">Copy line</button>");
    }
  });

  it("explains a passing original, including what a passing readiness result means", () => {
    const html = renderSummary(sampleReports.find(({ slug }) => slug === "readiness-404")!);
    expect(html).toContain("The README setup worked as written.");
    expect(html).toContain("No README change was needed.");
    expect(html).toContain("The server responded with HTTP 404.");
  });

  it("qualifies a saved pass with missing readiness evidence", () => {
    const healthy = sampleReports.find(({ slug }) => slug === "readiness-404")!;
    const html = renderSummary({ ...healthy, baseline: null });
    expect(html).toContain("Some evidence is unavailable.");
    expect(html).not.toContain("The README setup worked as written.");
    expect(html.slice(0, html.indexOf("</header>"))).not.toContain("HTTP 404");
  });

  it("says why a proposed change remains unverified and what to try next", () => {
    const html = renderSummary(sampleReports.find(({ slug }) => slug === "unverified-setup")!);
    expect(html).toMatch(/<h1 id="result-title">Couldn’t prove a <span>fix\.<\/span><\/h1>/);
    expect(html).toContain("The build still has a TypeScript error.");
    expect(html).toContain("<dt>We changed</dt><dd>Nothing was changed in the repository. The check couldn’t verify the proposed edit.");
    expect(html).toContain("<dt>Proof</dt><dd>Second try.");
    expect(html).toContain("Review that step in Technical details before retrying.");
    expect(html).not.toContain("result-reason");
    expect(html).not.toContain("Open on GitHub");
  });

  it("identifies an unavailable fix and shows the failure span", () => {
    const html = renderSummary(sampleReports.find(({ slug }) => slug === "no-http-response")!);
    expect(html).toMatch(/<h1 id="result-title">Couldn’t prove a <span>fix\.<\/span><\/h1>/);
    expect(html).toContain("failed on README lines 12–16");
    expect(html).toContain("Nothing was changed in the repository. The check didn’t find a supported README edit.");
    expect(html).toContain("Review the first try");
  });

  it.each([
    ["TIMED_OUT", "UNVERIFIED", "ran out of time"],
    ["BLOCKED", "NOT_SUPPORTED", "was blocked"],
    ["INCOMPLETE", "UNVERIFIED", "did not finish"],
  ] as const)("shows the README line for a %s step even without a first failure position", (status, verdict, phrase) => {
    const baseline = verified.baseline!;
    const html = renderSummary({
      ...verified,
      baseline: {
        ...baseline,
        status,
        firstFailurePosition: null,
        steps: baseline.steps.map((step) => step.position === 2 ? { ...step, status, message: null } : step),
      },
      verification: null,
      readmeDiff: null,
      verdict,
      message: null,
    });
    expect(html).toContain(`${phrase} on README line 11`);
    expect(html).not.toContain("The README setup failed as written.");
  });

  it("reports a cancelled check without blaming the README", () => {
    const baseline = verified.baseline!;
    const html = renderSummary({
      ...verified,
      baseline: { ...baseline, status: "CANCELLED", firstFailurePosition: null, steps: [] },
      verification: null,
      readmeDiff: null,
      verdict: "UNVERIFIED",
      message: "Check cancelled.",
      diagnosis: null,
      output: [],
    });
    expect(html).toContain("<dt>What broke</dt><dd>Check cancelled.</dd>");
    expect(html).toContain("Start a new check");
    expect(html).not.toContain("The README setup did not pass.");
  });

  it.each(["The run was cancelled.", "The sandbox expired before the setup completed."])(
    "keeps the distinct report reason once when the second try also has a step reason (%s)",
    async (message) => {
      const verification = verified.verification!;
      const slug = "unfinished-replay";
      readPublishedReport.mockResolvedValueOnce({
        ...verified,
        slug,
        verdict: "UNVERIFIED",
        message,
        verification: {
          ...verification,
          status: "INCOMPLETE",
          steps: [{ ...verification.steps[0], status: "INCOMPLETE", message: "The setup command stopped." }],
        },
      });
      const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
      expect(html.split(checkMessage(message)!)).toHaveLength(2);
      expect(html).toContain("The setup command stopped.");
    },
  );

  it("uses the saved reason and offers a support link for a check that never started", () => {
    const html = renderSummary({ ...verified, baseline: null, verification: null, verdict: "NOT_SUPPORTED", readmeDiff: null, message: "The repository has no npm lockfile." });
    expect(html).toContain("The setup could not be checked here.");
    expect(html).toContain("The repository has no npm lockfile.");
    expect(html).toContain('href="/support"');
    expect(html).not.toContain("First try.");
  });

  it("shows a published diagnosis in the story even when the failed step has no saved output", () => {
    const html = renderSummary({
      ...verified, slug: "published-check", verdict: "UNVERIFIED", verification: null, readmeDiff: null, output: [],
      diagnosis: "The setup uses a file the project no longer ships.", certainty: "likely",
    });
    expect(html).toMatch(/<dt>What broke<\/dt><dd>.*?failed on README line 11.*?<p class="result-diagnosis">The setup uses a file the project no longer ships./);
    expect(html).toContain("<dt>Proof</dt><dd>Address the cause above, then run the check again.");
  });
});
