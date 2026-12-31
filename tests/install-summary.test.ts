import { describe, expect, it, vi } from "vitest";
import { summarizeLockfile } from "../src/lib/install-summary";
import { fetchPinnedInstallSummary } from "../src/lib/server/github-repository";

const url = "https://github.com/owner/repo";
const sha = "a".repeat(40);
const lockfile = {
  lockfileVersion: 3,
  packages: {
    "": { hasInstallScript: true },
    "node_modules/npm-pkg": { resolved: "https://registry.npmjs.org/npm-pkg/-/npm-pkg-1.tgz", hasInstallScript: true },
    "node_modules/custom": { resolved: "https://registry.npmjs.org.example.com/custom.tgz" },
    "node_modules/git": { resolved: "git+https://github.com/owner/repo.git#abc" },
    "node_modules/unknown": { version: "1.0.0", optional: true },
    "node_modules/workspace": { link: true, resolved: "packages/workspace" },
    "packages/workspace": { hasInstallScript: true },
  },
};
const expected = { packageCount: 5, installScriptCount: 2, outsideRegistryCount: 3, unknownSourceCount: 1 };

describe("pinned lockfile metadata", () => {
  it("counts package records, install script flags, external sources and missing sources", () => {
    expect(summarizeLockfile(lockfile)).toEqual(expected);
  });

  it.each([null, { lockfileVersion: 1, dependencies: {} }, { lockfileVersion: 3, packages: { "node_modules/bad": null } }])(
    "reports unavailable metadata for malformed or older lockfiles (%j)",
    (value) => expect(summarizeLockfile(value)).toBeNull(),
  );

  it("requests the root package-lock at the exact commit", async () => {
    const request = vi.fn().mockResolvedValue(Response.json(lockfile));
    await expect(fetchPinnedInstallSummary(url, sha, request)).resolves.toEqual(expected);
    expect(request).toHaveBeenCalledWith("https://api.github.com/repos/owner/repo/contents/package-lock.json?ref=" + sha,
      expect.objectContaining({ redirect: "error", headers: { accept: "application/vnd.github.raw+json" } }));
  });

  it("handles missing, oversized, and invalid lockfiles and rejects arbitrary targets", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response("{}", { headers: { "content-length": "3000000" } }))
      .mockResolvedValueOnce(new Response("not json"));
    for (let index = 0; index < 3; index++) {
      await expect(fetchPinnedInstallSummary(url, sha, request)).resolves.toBeNull();
    }
    await expect(fetchPinnedInstallSummary("https://other.example/owner/repo", sha, request)).resolves.toBeNull();
    await expect(fetchPinnedInstallSummary(url, "main", request)).resolves.toBeNull();
    expect(request).toHaveBeenCalledTimes(3);
  });
});
