import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/runs/route";
import { precheckRepository, SetupSelectionUnavailable } from "../src/lib/server/github-repository";
import { admitRun, beginPrecheck } from "../src/lib/server/run-service";

vi.mock("../src/lib/server/run-service", () => ({ admitRun: vi.fn(), beginPrecheck: vi.fn() }));
vi.mock("../src/lib/server/github-repository", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/lib/server/github-repository")>(),
  precheckRepository: vi.fn(),
}));

const repositoryUrl = "https://github.com/owner/repo";
const key = "sample-submission-key";
const sha = "0123456789abcdef0123456789abcdef01234567";

function submission() {
  return new Request("http://localhost/api/runs", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ repositoryUrl }),
  });
}

describe("check admission route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(beginPrecheck).mockResolvedValue({ allowed: true });
    vi.mocked(precheckRepository).mockResolvedValue({ sha });
  });

  it.each([
    ["visitor", "You’ve reached the limit of 5 checks per hour."],
    ["site", "MistClone has reached its daily limit of 30 checks."],
  ] as const)("returns the %s quota message and retry delay", async (limit, message) => {
    vi.mocked(admitRun).mockResolvedValueOnce({ limit, retryAfter: 120 });
    const response = await POST(submission());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("120");
    expect(await response.json()).toEqual({ error: { code: "RATE_LIMITED", message } });
  });

  it("limits pre-check requests before reading GitHub or using a check", async () => {
    vi.mocked(beginPrecheck).mockResolvedValue({ limit: "precheck", retryAfter: 500 });
    const response = await POST(submission());
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("500");
    expect(precheckRepository).not.toHaveBeenCalled();
    expect(admitRun).not.toHaveBeenCalled();
  });

  it("returns the checklist for unsupported repos without using a check", async () => {
    const checks = [{ passed: false, message: "Add a readable README." }];
    vi.mocked(precheckRepository).mockResolvedValue({ checks });
    const response = await POST(submission());
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ checks });
    expect(admitRun).not.toHaveBeenCalled();
  });

  it("does not charge quota when GitHub is unavailable", async () => {
    vi.mocked(precheckRepository).mockRejectedValue(new Error("HTTP 403"));
    expect((await POST(submission())).status).toBe(503);
    expect(admitRun).not.toHaveBeenCalled();
  });

  it("starts the run on the exact pre-checked commit", async () => {
    const checked = { sha, selection: {
      method: "ai" as const, picked: [[4, 4]] as [number, number][],
      omitted: [{ lines: [5, 5] as [number, number], reason: "no_address" as const }],
    } };
    vi.mocked(precheckRepository).mockResolvedValue(checked);
    vi.mocked(admitRun).mockResolvedValue({ runKey: "new-run" });
    const request = submission();
    const response = await POST(request);
    expect(admitRun).toHaveBeenCalledWith(request, repositoryUrl, key, checked);
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ runKey: "new-run", runUrl: "/runs/new-run" });
  });

  it("returns a retryable selection error before charging a visitor check", async () => {
    vi.mocked(precheckRepository).mockRejectedValue(new SetupSelectionUnavailable());
    const response = await POST(submission());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: "SETUP_SELECTION_UNAVAILABLE" } });
    expect(admitRun).not.toHaveBeenCalled();
  });

  it("returns the existing run for an idempotent retry without a new pre-check", async () => {
    vi.mocked(beginPrecheck).mockResolvedValue({ runKey: "previous-run" });
    const response = await POST(submission());
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ runKey: "previous-run", runUrl: "/runs/previous-run" });
    expect(precheckRepository).not.toHaveBeenCalled();
    expect(admitRun).not.toHaveBeenCalled();
  });
});
