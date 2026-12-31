import { describe, expect, it } from "vitest";
import { playbackLength, sampleProgress } from "../src/lib/playback";
import { normalizeRepositoryUrl } from "../src/lib/presentation";
import { sampleReports } from "../src/lib/sample-reports";

const verified = sampleReports[1];

describe("GitHub repository URL validation", () => {
  it.each([
    ["https://github.com/some-user/example", "https://github.com/some-user/example"],
    [" https://github.com/SomeUser/example.git/ ", "https://github.com/SomeUser/example"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeRepositoryUrl(input)).toBe(expected);
  });

  it.each([
    "", "not a URL", "http://github.com/o/r", "https://github.com/o",
    "https://github.com/o/r/issues", "https://github.com.example/o/r",
    "https://github.com@other.example/o/r", "https://github.com/o/r?x=1",
    "https://github.com/o/..", "https://github.com/o/r#readme",
  ])("rejects %s", (input) => {
    expect(normalizeRepositoryUrl(input)).toBeNull();
  });
});

describe("sample playback", () => {
  it("shows steps and output in order and keeps the first failure visible during replay", () => {
    const initial = sampleProgress(verified, 0);
    expect(initial.baseline?.steps.map(({ status }) => status)).toEqual(["RUNNING", "PENDING", "PENDING"]);
    expect(initial.output).toEqual([]);
    expect(initial.verification).toBeNull();
    expect(initial).toMatchObject({ diagnosis: null, readmeDiff: null, verdict: null, elapsedMs: null });
    expect(sampleProgress(verified, 1).output.map(({ cursor }) => cursor)).toEqual([1]);

    const replay = sampleProgress(verified, 2);
    expect(replay.phase).toBe("VERIFICATION");
    expect(replay.baseline?.firstFailurePosition).toBe(2);
    expect(replay.baseline?.steps.map(({ status }) => status)).toEqual(["PASSED", "FAILED", "UNRUN"]);
    expect(replay.verification?.steps.map(({ status }) => status)).toEqual(["RUNNING", "PENDING", "PENDING"]);
    expect(replay.output.map(({ cursor }) => cursor)).toEqual([1, 2]);
    expect(replay.reportUrl).toBeNull();
    expect(replay).toMatchObject({ diagnosis: verified.diagnosis, readmeDiff: verified.readmeDiff, verdict: null, elapsedMs: null });
  });

  it("preserves completed evidence when cancelled without showing future output", () => {
    const stopped = sampleProgress(verified, 1, true);
    expect(stopped.baseline?.status).toBe("CANCELLED");
    expect(stopped.baseline?.steps.map(({ status }) => status)).toEqual(["PASSED", "INCOMPLETE", "UNRUN"]);
    expect(stopped.output.map(({ cursor }) => cursor)).toEqual([1]);
    expect(stopped.reportUrl).toBeNull();
  });

  it.each(sampleReports)("finishes $slug with all saved evidence", (report) => {
    const result = sampleProgress(report, playbackLength(report));
    expect(result.phase).toBe("COMPLETE");
    expect(result.reportUrl).toBe(`/reports/${report.slug}`);
    expect(result.output).toEqual(report.output);
    expect(result.baseline).toEqual(report.baseline);
    expect(result.verification).toEqual(report.verification);
    expect(result.verdict).toBe(report.verdict);
    expect(result.elapsedMs).toBeGreaterThan(0);
  });
});

describe("saved evidence", () => {
  it("shows five distinct permanent examples and all three requested verdicts", () => {
    expect(new Set(sampleReports.map(({ slug }) => slug)).size).toBe(5);
    expect(sampleReports.every(({ expiresAt }) => expiresAt === null)).toBe(true);
    expect(new Set(sampleReports.map(({ verdict }) => verdict))).toEqual(new Set(["PASSED", "UNVERIFIED", "VERIFIED_FIX"]));
  });

  it("pairs the exact README correction with a complete verification at the original commit and runtime", () => {
    expect(verified.readmeDiff).toContain("-npm run compile\n+npm run build\n");
    expect(verified.baseline?.commitSha).toBe(verified.commitSha);
    expect(verified.verification?.commitSha).toBe(verified.commitSha);
    expect(verified.verification?.profile).toEqual(verified.baseline?.profile);
    expect(verified.verification?.steps.map(({ command, status }) => [command, status])).toEqual([
      ["npm ci", "PASSED"], ["npm run build", "PASSED"], ["npm run start", "PASSED"],
    ]);
    expect(sampleReports[2].verification?.status).toBe("FAILED");
    expect(sampleReports[2].verdict).toBe("UNVERIFIED");
  });

  it("preserves the HTTP status of a passing readiness step and the error when no server responds", () => {
    expect(sampleReports[3].baseline?.steps.at(-1)).toMatchObject({ httpStatus: 404, status: "PASSED" });
    expect(sampleReports[4].baseline?.steps.at(-1)).toMatchObject({ httpStatus: null, status: "FAILED", message: "No HTTP response" });
  });

  it.each(["SKIPPED", "INCOMPLETE"] as const)("preserves a %s required step in an unverified sample", (status) => {
    const verification = verified.verification!;
    const report = {
      ...verified,
      verdict: "UNVERIFIED" as const,
      verification: {
        ...verification,
        status: "INCOMPLETE" as const,
        steps: verification.steps.map((step) => step.position === 3 ? { ...step, status } : step),
      },
    };
    const result = sampleProgress(report, playbackLength(report));
    expect(result.verification?.status).toBe("INCOMPLETE");
    expect(result.verification?.steps.at(-1)).toMatchObject({ required: true, status });
    expect(report.verdict).toBe("UNVERIFIED");
  });
});
