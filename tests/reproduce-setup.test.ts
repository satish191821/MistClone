import { expect, it } from "vitest";
import { realReports } from "../src/lib/real-reports";
import { checkTabLabel, reproducibleSetup } from "../src/lib/reproduce-setup";
import type { RunProgress } from "../src/lib/types";

const fixed = realReports.find(({ slug }) => slug === "a0d1cb45-20ef-47f5-bf10-71739addcdc5")!;
const passing = realReports.find(({ verdict }) => verdict === "PASSED")!;

it("shows saved proof after npm's script banner and omits banner-only output", () => {
  const setup = reproducibleSetup(fixed)!;
  expect(setup.steps.map(({ output }) => output)).toEqual([
    expect.stringMatching(/^up to date, audited/), undefined, "Built output is ready.",
  ]);
  const server = realReports.find(({ repositoryUrl }) => repositoryUrl.endsWith("server-ready"))!;
  expect(reproducibleSetup(server)?.steps.at(-1)).toMatchObject({ httpStatus: 200, output: undefined });
});

it("reproduces the amended commands and takes excerpts only from the passing attempt", () => {
  const report = {
    ...fixed,
    output: [
      { cursor: 1, attempt: "BASELINE" as const, stepPosition: 1, text: "baseline output\n" },
      { cursor: 2, attempt: "VERIFICATION" as const, stepPosition: 1, text: "$ npm ci\n\nSaved " },
      { cursor: 3, attempt: "VERIFICATION" as const, stepPosition: 1, text: "output\n" },
    ],
  };
  const setup = reproducibleSetup(report)!;
  expect(setup.commands.split("\n")).toEqual([
    "git clone -- " + report.repositoryUrl + ".git",
    "cd -- ./mistclone-demo-missing-build",
    "git checkout --detach " + report.commitSha,
    "npm ci",
    "npm run build",
    "npm test",
  ]);
  expect(setup.steps.map(({ output }) => output)).toEqual(["Saved output", undefined, undefined]);
  expect(setup.profile).toEqual(report.verification!.profile);
  expect(reproducibleSetup(passing)?.steps.map(({ command }) => command)).toEqual(passing.baseline!.steps.map(({ command }) => command));
});

it.each(["FAILED", "SKIPPED", "TIMED_OUT", "INCOMPLETE", "UNRUN"] as const)(
  "withholds instructions and a positive tab title for a %s replay step",
  (status) => {
    const verification = fixed.verification!;
    const report = { ...fixed, verification: { ...verification, steps: [{ ...verification.steps[0], status }, ...verification.steps.slice(1)] } };
    expect(reproducibleSetup(report)).toBeNull();
    expect(checkTabLabel({ ...report, phase: "COMPLETE", nextCursor: 0, reportUrl: null })).toBe("✗ Not fixed");
  },
);

it("uses the running phase and proven outcome for the tab title", () => {
  const progress: RunProgress = { ...fixed, phase: "PREPARING", nextCursor: 0, reportUrl: null };
  expect(checkTabLabel(progress)).toBe("Getting ready");
  expect(checkTabLabel({ ...progress, phase: "BASELINE" })).toBe("Sandbox 1");
  expect(checkTabLabel({ ...progress, phase: "DIAGNOSING" })).toBe("Finding a fix");
  expect(checkTabLabel({ ...progress, phase: "VERIFICATION" })).toBe("Sandbox 2");
  expect(checkTabLabel({ ...progress, phase: "COMPLETE" })).toBe("✓ Fixed and tested");
  expect(checkTabLabel({ ...progress, ...passing, phase: "COMPLETE" })).toBe("✓ Setup passed");
  const installOnly = { ...progress, ...passing, setupSelection: {
    method: "ai" as const, picked: [[1, 1] as [number, number]],
    omitted: [{ lines: [2, 2] as [number, number], reason: "no_address" as const }],
  } };
  expect(checkTabLabel({ ...installOnly, phase: "COMPLETE" })).toBe("✓ Install works");
  expect(checkTabLabel({ ...progress, phase: "COMPLETE", verdict: "UNVERIFIED" })).toBe("✗ Not fixed");
  expect(checkTabLabel(progress, true)).toBe("Check stopped");
});
