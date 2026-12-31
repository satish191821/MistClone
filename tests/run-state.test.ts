import { describe, expect, it, vi } from "vitest";
import type { RuntimeProfile } from "../src/lib/types";
import { appendOutput, sanitizeText } from "../src/lib/server/run-evidence";
import { setupOutcome } from "../src/lib/server/run-evidence";
import { sandboxLimitsId, sandboxResources } from "../src/lib/server/sandbox-runner";
import { advanceRun, toProgress, toReport, type Runner, type RunState, type StateStore } from "../src/lib/server/run-state";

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

it("exposes the saved pin and the sandbox preparation intent independently", async () => {
  const { runner, state, tick } = fixture();
  const prepare = runner.prepare.getMockImplementation()!;
  const provision = runner.provision.getMockImplementation()!;
  Object.assign(runner, {
    prepare: async (...[, , , pin]: Parameters<Runner["prepare"]>) => {
      await pin?.onPinned(sha);
      expect(toProgress(state(), 0)).toMatchObject({ commitSha: sha, phase: "PREPARING", preparingSandbox: false });
      return prepare();
    },
  });
  runner.provision.mockImplementationOnce(async () => {
    expect(toProgress(state(), 0)).toMatchObject({ commitSha: sha, phase: "PREPARING", preparingSandbox: true });
    return provision();
  });
  await tick();
  expect(toProgress(state(), 0)).toMatchObject({ phase: "BASELINE", preparingSandbox: false });
});

it("reuses saved classification and usage after an archive download fails", async () => {
  const { runner, state, tick } = fixture();
  const prepare = runner.prepare.getMockImplementation()!;
  const usage = {
    model: "gpt-6-luna" as const, inputTokens: 80, cachedInputTokens: 0,
    cacheWriteTokens: 0, outputTokens: 5, costUsd: 0.00002,
  };
  const classify = vi.fn(async () => ({ accepted: true, usage }));
  const downloadArchive = vi.fn().mockRejectedValueOnce(new Error("GitHub temporarily unavailable"));
  Object.assign(runner, {
    classify,
    prepare: async (...[, , classifyReadme, pin]: Parameters<Runner["prepare"]>) => {
      if (!pin?.sha) await pin!.onPinned(sha);
      else expect(pin.sha).toBe(sha);
      expect(await classifyReadme?.("Pinned README")).toBe(true);
      expect(state()).toMatchObject({ commitSha: sha, allowUnlabeledSetup: true, modelUsage: [usage] });
      await downloadArchive();
      return { ...await prepare(), allowUnlabeledSetup: true };
    },
  });

  await tick();
  expect(state()).toMatchObject({ phase: "PREPARING", classificationStarted: true, modelUsagePending: false });
  expect(runner.provision).not.toHaveBeenCalled();
  await tick();
  expect(state()).toMatchObject({ phase: "BASELINE", allowUnlabeledSetup: true, modelUsage: [usage] });
  expect(classify).toHaveBeenCalledOnce();
  expect(downloadArchive).toHaveBeenCalledTimes(2);
});

describe("clean README replay", () => {
  const diff = "frozen README edit";
  const readmeEdit = { path: "README.md", original: "old", amended: "fixed" };
  const usage = { model: "gpt-6.2-sol" as const, inputTokens: 100, outputTokens: 20, cachedInputTokens: 0, cacheWriteTokens: 0, costUsd: 0.0004 };

  function repairFixture(verificationProfile: RuntimeProfile = profile) {
    const base = fixture();
    const diagnose = vi.fn(async () => ({
      diagnosis: "The named script is missing.", certainty: "likely" as const, readmeDiff: diff, usage, usageIncomplete: false,
    }));
    const prepareVerification = vi.fn(async () => {
      const prepared = await base.runner.prepare.getMockImplementation()!();
      prepared.steps[1].command = "npm run check-setup";
      return { ...prepared, readmeEdit };
    });
    Object.assign(base.runner, { diagnose, prepareVerification });
    base.runner.provision.mockResolvedValueOnce({
      location: { name: "baseline", sessionId: "session-1", expiresAt: new Date(start + 600_000).toISOString() }, profile,
    }).mockResolvedValueOnce({
      location: { name: "verification", sessionId: "session-2", expiresAt: new Date(start + 600_000).toISOString() },
      profile: verificationProfile,
    });
    return { ...base, diagnose, prepareVerification };
  }

  const passed = { state: "PASSED" as const, exitCode: 0, httpStatus: null, truncated: false };
  const lost = { state: "FAILED" as const, exitCode: 1, httpStatus: null, truncated: false };

  it("keeps pre-check selection evidence and never verifies a fix for a selected subset", async () => {
    const { state, tick, runner, prepareVerification } = repairFixture();
    state().commitSha = sha;
    state().setupSelection = { method: "ai", picked: [[4, 4], [5, 5]], omitted: [{ lines: [6, 6], reason: "no_address" }] };
    const selection = state().setupSelection;
    await tick();
    expect(runner.prepare).toHaveBeenCalledWith(expect.any(String), expect.any(AbortSignal), undefined,
      expect.objectContaining({ sha, setupSelection: selection }));
    runner.observe.mockResolvedValue({ output: Buffer.from("missing script"), result: lost });
    await tick();
    await tick();
    await tick();
    expect(toReport(state())).toMatchObject({ verdict: "UNVERIFIED", setupSelection: selection, readmeDiff: null });
    expect(prepareVerification).not.toHaveBeenCalled();
  });

  it.each([137, 143, -9])("treats a killed process (%i) as an environment limit without diagnosis", async (exitCode) => {
    const { runner, state, tick } = fixture();
    const diagnose = vi.fn();
    Object.assign(runner, { diagnose });
    await tick();
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("build killed"), result: { state: "FAILED", exitCode, httpStatus: null, truncated: false } });
    await tick();
    await tick();
    expect(diagnose).not.toHaveBeenCalled();
    expect(toReport(state())).toMatchObject({ verdict: "UNVERIFIED", message: "Our computer ran out of memory. This doesn't mean your README is wrong." });
  });

  it.each(["COMMAND", "HTTP_READINESS"] as const)("explains the %s time limit without blaming the README", (kind) => {
    const step = { kind } as never;
    expect(setupOutcome(step, { state: "TIMED_OUT", exitCode: null, httpStatus: null, truncated: false }, "").message)
      .toBe("Our time limit stopped this step. This doesn't mean your README is wrong.");
  });

  it("uses the two CPU runtime profile", () => {
    expect(sandboxResources).toEqual({ vcpus: 2 });
    expect(sandboxLimitsId).toBe("v2-stage-6.2");
  });
  async function failBaseline(test: ReturnType<typeof repairFixture>) {
    const { tick, runner } = test;
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("baseline install\n"), result: passed })
      .mockResolvedValueOnce({ output: Buffer.from("missing script\n"), result: lost });
    for (let i = 0; i < 5; i++) await tick();
  }

  it("replays every step in order, separates logs by attempt, and publishes recorded cost only once", async () => {
    const test = repairFixture();
    const { tick, runner, state, diagnose, prepareVerification, jump } = test;
    await failBaseline(test);
    expect(state().phase).toBe("DIAGNOSING");
    expect(runner.stop).toHaveBeenCalledWith(expect.objectContaining({ sessionId: "session-1" }), expect.any(AbortSignal));
    expect(toReport(state())).toBeNull();
    expect(toProgress(state(), 0)).toMatchObject({ phase: "DIAGNOSING", diagnosisModel: null, elapsedMs: null });
    await tick();
    expect(state()).toMatchObject({ phase: "VERIFICATION", readmeDiff: diff, modelUsage: [usage] });
    const review = toProgress(state(), 0);
    expect(review).toMatchObject({ diagnosis: "The named script is missing.", diagnosisStarted: true, diagnosisModel: "gpt-6.2-sol", readmeDiff: diff, modelUsage: [usage] });
    expect(review).not.toHaveProperty("runKey");
    expect(review).not.toHaveProperty("baselineSessionId");
    expect(review).not.toHaveProperty("provisioningName");
    expect(review).not.toHaveProperty("launch");
    await tick();
    expect(prepareVerification).toHaveBeenCalledWith(expect.objectContaining({ commitSha: sha, readmeDiff: diff }), expect.any(AbortSignal));
    expect(runner.provision).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ sha, readmeEdit }), expect.any(AbortSignal), profile);
    runner.observe.mockResolvedValueOnce({ output: Buffer.from("verification install\n"), result: passed })
      .mockResolvedValueOnce({ output: Buffer.from("verification check\n"), result: passed });
    jump(18_000);
    for (let i = 0; i < 4; i++) await tick();
    const report = toReport(state());
    expect(report).toMatchObject({
      verdict: "VERIFIED_FIX", certainty: "likely", readmeDiff: diff, modelUsage: [usage], elapsedMs: 18_000,
      baseline: { status: "FAILED", commitSha: sha }, verification: { status: "PASSED", commitSha: sha },
    });
    expect(report?.output.filter(({ stepPosition }) => stepPosition === 1).map(({ attempt, text }) => [attempt, text])).toEqual([
      ["BASELINE", "baseline install\n"], ["VERIFICATION", "verification install\n"],
    ]);
    expect(runner.start.mock.calls.slice(-2).map(call => call.slice(0, 2))).toEqual([
      [expect.objectContaining({ sessionId: "session-2" }), expect.objectContaining({ position: 1 })],
      [expect.objectContaining({ sessionId: "session-2" }), expect.objectContaining({ position: 2 })],
    ]);
    await tick();
    expect(diagnose).toHaveBeenCalledOnce();
  });

  it("does not launch setup on a verification runtime that differs from the baseline", async () => {
    const test = repairFixture({ ...profile, nodeVersion: "24.2.0" });
    await failBaseline(test);
    await test.tick();
    await test.tick();
    expect(toReport(test.state())).toMatchObject({ verdict: "UNVERIFIED", message: expect.stringContaining("runtime") });
    expect(test.runner.start).toHaveBeenCalledTimes(2);
    expect(test.runner.stop).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: "session-2" }), expect.any(AbortSignal));
  });

  it.each(["FAILED", "TIMED_OUT", "INCOMPLETE"] as const)("leaves a %s verification unverified", async (status) => {
    const test = repairFixture();
    await failBaseline(test);
    await test.tick();
    await test.tick();
    await test.tick();
    test.runner.observe.mockResolvedValueOnce({ output: Buffer.alloc(0), result: { ...lost, state: status } });
    await test.tick();
    expect(toReport(test.state())).toMatchObject({ verdict: "UNVERIFIED", verification: { status, steps: [{ status }, { status: "UNRUN" }] } });
  });

  it("keeps a lost model request unverified and never reissues it", async () => {
    const test = repairFixture();
    await failBaseline(test);
    const save = test.store.save.getMockImplementation()!;
    test.store.save.mockImplementationOnce(save).mockRejectedValueOnce(new Error("lost save"));
    await expect(test.tick()).rejects.toThrow("lost save");
    expect(test.state()).toMatchObject({ phase: "DIAGNOSING", diagnosisStarted: true, modelUsagePending: true });
    await test.tick();
    expect(toReport(test.state())).toMatchObject({ verdict: "UNVERIFIED", modelUsageIncomplete: true, diagnosisStarted: true, diagnosisModel: null, elapsedMs: null });
    expect(test.diagnose).toHaveBeenCalledOnce();
    expect(test.prepareVerification).not.toHaveBeenCalled();
  });
});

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
