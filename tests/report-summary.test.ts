import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ReportPage from "../src/app/reports/[slug]/page";
import { ReportSummary } from "../src/app/reports/[slug]/report-summary";
import { checkMessage } from "../src/lib/presentation";
import { sampleReports } from "../src/lib/sample-reports";
import type { Report } from "../src/lib/types";

const verified = sampleReports.find(({ slug }) => slug === "verified-setup")!;
const { readPublishedReport } = vi.hoisted(() => ({
  readPublishedReport: vi.fn<(slug: string) => Promise<Report | null>>(),
}));
vi.mock("../src/lib/server/run-service", () => ({ readPublishedReport }));

function renderSummary(report: Report, sample = false) {
  return renderToStaticMarkup(createElement(ReportSummary, { report, sample }));
}

describe("saved report setup summary", () => {
  it("shows the failure location and all three instructions before the sample timeline", async () => {
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: verified.slug }) }));
    expect(html).toContain("The README setup failed as written. It passed with one README change.");
    expect(html).toContain("failed on README line 11");
    expect(html).toContain("The project has no compile script.");
    expect(html).toContain("Every required step passed.");
    expect(html).toMatch(/How to apply the fix[\s\S]*Copy the new line[\s\S]*Open the README on GitHub[\s\S]*Replace the old line and save[\s\S]*id="check-timeline-title"/);
    expect(html).toContain("Real reports link to the README on GitHub.");
    expect(html).not.toContain("github.com/sample-labs/verified-setup");
    expect(html).not.toContain("Edit README on GitHub");
  });

  it("links the real verified report to the current README and copies the added line", () => {
    const html = renderSummary({ ...verified, repositoryUrl: "https://github.com/owner/repository" });
    expect(html).toContain('href="https://github.com/owner/repository#readme" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("GitHub shows the current README.");
    expect(html).toContain("Copy new line");
    expect(html.match(/class="readme-fix-line"><code>(.*?)<\/code>/)?.[1].replace(/<[^>]*>/g, "")).toBe("npm run build");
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
    expect(html).toContain("Insert the new line and save.");
    expect(html).toContain("Add the copied line directly above");
    expect(html).toContain("at line 11 of <code>README.md</code>. Keep the existing line.");
    expect(html.match(/class="readme-fix-line"><code>(.*?)<\/code>/)?.[1].replace(/<[^>]*>/g, "")).toBe("npm run generate-client");
    expect(html).not.toContain("Replace the old line");
  });

  it("points to the timeline when the saved patch cannot be reconciled with the failure", () => {
    const html = renderSummary({ ...verified, readmeDiff: verified.readmeDiff?.replace("-10,3 +10,3", "-11,3 +11,3") ?? null });
    expect(html).toContain("Some evidence is unavailable.");
    expect(html).not.toContain("Copy new line");
  });

  it("discloses missing or incomplete second-try evidence without showing the correction", () => {
    for (const verification of [null, { ...verified.verification!, steps: [] }, {
      ...verified.verification!,
      steps: [{ ...verified.verification!.steps[0], status: "SKIPPED" as const }],
    }]) {
      const html = renderSummary({ ...verified, verification });
      expect(html).toContain("Some evidence is unavailable.");
      expect(html).not.toContain("Every required step passed.");
      expect(html).not.toContain("Copy new line");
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
    expect(html).not.toContain("Copy new line");
    expect(html).not.toContain("Open README on GitHub");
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
      expect(html).not.toContain("Copy new line");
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
    expect(html).toContain("The saved result is a pass, but the full first try is unavailable.");
    expect(html).not.toContain("The README setup worked as written.");
    expect(html).not.toContain("HTTP 404");
  });

  it("says why a proposed change remains unverified and what to try next", () => {
    const html = renderSummary(sampleReports.find(({ slug }) => slug === "unverified-setup")!);
    expect(html).toContain("We could not prove a fix.");
    expect(html).toContain("The build still has a TypeScript error.");
    expect(html).toContain("Review the second try");
    expect(html).not.toContain("Open README on GitHub");
  });

  it("identifies an unavailable fix and shows the failure span", () => {
    const html = renderSummary(sampleReports.find(({ slug }) => slug === "no-http-response")!);
    expect(html).toContain("We could not prove a fix.");
    expect(html).toContain("failed on README lines 12–16");
    expect(html).toContain("A tested README change is unavailable.");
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
    });
    expect(html).toContain("The setup check did not finish. We could not prove a fix.");
    expect(html).toContain("No README failure was recorded.");
    expect(html).toContain("start a new check");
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
    expect(html).toContain("MistClone could not check this README setup.");
    expect(html).toContain("The repository has no npm lockfile.");
    expect(html).toContain('href="/support"');
    expect(html).not.toContain("First try.");
  });
});
