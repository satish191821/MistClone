import { describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/runs/route";
import { admitRun } from "../src/lib/server/run-service";

vi.mock("../src/lib/server/run-service", () => ({ admitRun: vi.fn() }));

describe("check admission route", () => {
  it.each([
    ["visitor", "You’ve reached the limit of 5 checks per hour."],
    ["site", "MistClone has reached its daily limit of 30 checks."],
  ] as const)("returns the %s quota message and retry delay", async (limit, message) => {
    vi.mocked(admitRun).mockResolvedValueOnce({ limit, retryAfter: 120 });
    const response = await POST(new Request("http://localhost/api/runs", {
      method: "POST",
      headers: { "Idempotency-Key": "sample-submission-key" },
      body: JSON.stringify({ repositoryUrl: "https://github.com/owner/repo" }),
    }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("120");
    expect(await response.json()).toEqual({ error: { code: "RATE_LIMITED", message } });
  });
});
