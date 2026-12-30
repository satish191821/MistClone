import { describe, expect, it, vi } from "vitest";
import type { RuntimeProfile } from "../src/lib/types";
import { appendOutput, sanitizeText } from "../src/lib/server/run-evidence";
import { advanceRun, toProgress, type Runner, type RunState, type StateStore } from "../src/lib/server/run-state";

const start = Date.parse("2026-12-29T00:00:00Z");
const sha = "a".repeat(40);
const profile: RuntimeProfile = {
  imageRevision: "fixture", nodeVersion: "24.1.0", npmVersion: "11.0.0", vcpus: 1,
  memoryMiB: 2048, limitsId: "fixture", networkPolicyId: "fixture",
};

function fixture() {
  const state: RunState = {
    runKey: "live", slug: "report", repositoryUrl: "https://github.com/example/repo", commitSha: null,
    phase: "PREPARING", createdAt: new Date(start).toISOString(), expiresAt: new Date(start + 1e9).toISOString(),
    verdict: null, message: null, leaseGeneration: 1, cancelRequested: false, baseline: null,
    output: [], provisioningName: null, sandbox: null, launch: null,
  };
  let now = start;
  let saved = state;
  const store = {
    claim: vi.fn(async () => saved.phase === "COMPLETE" ? null : structuredClone(saved)),
    save: vi.fn(async (next: RunState) => { saved = structuredClone(next); return true; }),
  } satisfies StateStore;
  const runner = {
    prepare: vi.fn(async () => ({
      sha, archive: Buffer.from("fake archive"),
      steps: ["npm ci", "npm test"].map((command, index) => ({
        command, readmeLines: [index + 4, index + 4] as [number, number], cwd: ".",
        kind: "COMMAND" as const, readinessEndpoint: null,
      })),
    })),
    provision: vi.fn(async () => ({
      location: { name: "sandbox", sessionId: "session", expiresAt: new Date(start + 600_000).toISOString() }, profile,
    })),
    start: vi.fn(async () => "command"),
    observe: vi.fn<Runner["observe"]>(),
    stop: vi.fn(async () => undefined),
    isUnsupported: (error: unknown): error is Error => error instanceof SupportFixtureError,
  } satisfies Runner;
  return {
    runner, store, state: () => saved, tick: () => advanceRun("live", store, runner, () => now),
    jump: (milliseconds: number) => { now += milliseconds; },
  };
}

class SupportFixtureError extends Error {}

describe("baseline orchestration with provider fakes", () => {
  it("runs each step in order, appends live output once and saves the baseline-only report", async () => {
    const { runner, state, tick } = fixture();
    await tick();
    await tick();
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("Installing\npart"), result: null });
    await tick();
    expect(toProgress(state(), 0).output[0].text).toBe("Installing\n");
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("Installing\npart done\n"), result: {
      state: "PASSED", exitCode: 0, httpStatus: null, truncated: false,
    } });
    await tick();
    await tick();
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("ok\n"), result: {
      state: "PASSED", exitCode: 0, httpStatus: null, truncated: false,
    } });
    await tick();
    expect(runner.start.mock.calls).toHaveLength(2);
    const progress = toProgress(state(), 1);
    expect(progress.output.map((entry) => entry.text)).toEqual(["part done\n", "ok\n"]);
    expect(progress).toMatchObject({ verdict: "PASSED", verification: null, reportUrl: "/reports/report" });
    expect(runner.stop).toHaveBeenCalledOnce();
  });

  it.each([
    ["FAILED", "Missing script: verify-setup", "FAILED", 1, "UNVERIFIED"],
    ["FAILED", "getaddrinfo ENOTFOUND example.com", "BLOCKED", null, "NOT_SUPPORTED"],
    ["TIMED_OUT", "", "TIMED_OUT", null, "UNVERIFIED"],
  ] as const)("ends after %s with %s output and preserves the correct classification", async (result, output, status, position, verdict) => {
    const { runner, state, tick } = fixture();
    await tick();
    await tick();
    runner.observe.mockResolvedValue({ output: Buffer.from(output), result: {
      state: result, exitCode: 1, httpStatus: null, truncated: false,
    } });
    await tick();
    await tick();
    expect(state().baseline?.status).toBe(status);
    expect(state().baseline?.firstFailurePosition).toBe(position);
    expect(state().baseline?.steps.map((step) => step.status)).toEqual([status, "UNRUN"]);
    expect(state().verdict).toBe(verdict);
    expect(runner.start).toHaveBeenCalledOnce();
  });

  it("does not relaunch a step when the launch acknowledgement was lost", async () => {
    const { runner, state, tick, jump } = fixture();
    runner.start.mockRejectedValue(new Error("lost acknowledgement"));
    runner.observe.mockResolvedValue({ output: Buffer.alloc(0), result: null });
    await tick();
    await tick();
    await tick();
    jump(305_000);
    await tick();
    expect(state().baseline?.steps.map((step) => step.status)).toEqual(["INCOMPLETE", "UNRUN"]);
    expect(runner.start).toHaveBeenCalledOnce();
  });
});

describe("bounded public output", () => {
  it("redacts an assignment after a near-64 KiB word with repeated sensitive markers", () => {
    const longWord = "token".repeat(13_100);
    const input = `${longWord} "API-KEY"="dummy value"`;
    const started = performance.now();
    const output = sanitizeText(input);
    const elapsed = performance.now() - started;

    expect(output).toBe(`${longWord} [redacted]`);
    expect(elapsed).toBeLessThan(500);
  });

  it("holds a partial line and redacts quoted keys, authorization and multi-line secrets across polls", () => {
    const first = Buffer.from('ready\n{"secret":"first');
    const poll = appendOutput([], 1, first, false, false);
    expect(poll[0].text).toBe("ready\n");
    const second = Buffer.from(first.toString() + 'half"}\nAuthorization: Basic abcdef123456\n-----BEGIN PRIVATE KEY-----\n');
    const redacted = appendOutput(poll, 1, second, false, false);
    const final = Buffer.from(second.toString() + "private-data\n-----END PRIVATE KEY-----\nfinished");
    const complete = appendOutput(redacted, 1, final, true, false);
    const output = complete.map((entry) => entry.text).join("");
    expect(output).toContain("finished");
    expect(output).not.toMatch(/firsthalf|abcdef123456|private-data/);
    expect(sanitizeText("safe\r\n")).toBe("safe\n");
  });

  it("accounts for truncated and non-UTF-8 bytes even when no line is published", () => {
    const output = Buffer.alloc(65536, 0xff);
    const chunks = appendOutput([], 1, output, true, true);
    expect(chunks[0]).toMatchObject({ sourceStart: 0, sourceEnd: 65536, text: "[partial output withheld]\n" });
  });
});
