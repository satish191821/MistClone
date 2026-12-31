import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSetupSelector } from "../src/lib/server/readme-selection";
import {
  fetchPinnedArchive,
  fetchPinnedReadme,
  normalizePublicRepositoryUrl,
  precheckRepository,
  prepareRepository,
  readCheckedSteps,
  readSteps,
  UnsupportedRepositoryError,
} from "../src/lib/server/github-repository";

const repository = "https://github.com/owner/project";
const api = "https://api.github.com/repos/owner/project";
const sha = "0123456789abcdef0123456789abcdef01234567";
const archive = Buffer.from([0x1f, 0x8b, 0x08]);
const root = [
  { type: "file", name: "package.json" },
  { type: "file", name: "package-lock.json" },
];

function github(readme: string, overrides: Record<string, () => Response> = {}) {
  const responses: Record<string, () => Response> = {
    [api]: () => Response.json({ private: false, visibility: "public", default_branch: "stable/v1" }),
    [`${api}/git/ref/heads/stable/v1`]: () => Response.json({ object: { type: "commit", sha } }),
    [`${api}/contents?ref=${sha}`]: () => Response.json(root),
    [`${api}/readme?ref=${sha}`]: () => new Response(readme),
    [`${api}/contents/package.json?ref=${sha}`]: () => Response.json({ name: "sample" }),
    [`https://codeload.github.com/owner/project/tar.gz/${sha}`]: () => new Response(Uint8Array.from(archive)),
    ...overrides,
  };
  return vi.fn<typeof fetch>(async (url) => {
    const respond = responses[String(url)];
    if (!respond) throw new Error(`Unexpected fixture request ${url}`);
    return respond();
  });
}

function code(...commands: string[]) {
  return ["## Quick Start", "", "```bash", ...commands, "```"].join("\n");
}

describe("repository pre-check", () => {
  const signal = new AbortController().signal;
  const mixed = [
    "## Local experience", "```bash", "git clone https://github.com/owner/project", "cd project",
    "yarn install", "npm ci # installs dependencies", "echo 'a # b'", "npm run dev # Open **http://localhost:3000**",
    "npm run deploy", "```", "npm install outside any fence",
  ].join("\n");

  function choose(picked: number[], server: number | null = null) {
    return vi.fn(async () => ({ answer: {
      status: "clear", picked, server,
      omitted: [{ reason: "checkout", lines: [3, 4] }, { reason: "alternative", lines: [5] },
        { reason: "deployment", lines: [9, 11] }],
    }, usage: null }));
  }

  it("selects a pinned npm subset and prepares it again without a model call", async () => {
    const select = choose([6, 7, 8], 8);
    const request = github(mixed);
    const checked = await precheckRepository(repository, signal, request, select);
    expect(checked).toMatchObject({ sha, selection: {
      method: "ai", picked: [[6, 6], [7, 7], [8, 8]], omitted: [
        { lines: [3, 3], reason: "checkout" }, { lines: [4, 4], reason: "checkout" },
        { lines: [5, 5], reason: "alternative" }, { lines: [9, 9], reason: "deployment" },
      ],
    } });
    if (!("sha" in checked)) throw new Error("Expected an admitted setup.");
    const legacy = vi.fn(async () => true);
    const prepared = await prepareRepository(repository, signal, request, legacy, { sha, setupSelection: checked.selection, onPinned: vi.fn() });
    expect(prepared.steps.map(({ command }) => command)).toEqual(["npm ci", "echo 'a # b'", "npm run dev"]);
    expect(prepared.steps.at(-1)?.readinessEndpoint).toBe("http://localhost:3000");
    expect(select).toHaveBeenCalledTimes(1);
    expect(legacy).not.toHaveBeenCalled();
  });

  it.each([[6, 11], [7, 6], [6, 6], [6, 9], [5, 6]])("rejects invalid model picks %j", async (...picked) => {
    expect(await precheckRepository(repository, signal, github(mixed), choose(picked))).toHaveProperty("checks");
  });

  it("uses the same shell checks for selected lines and rejects fragments of a continuation", async () => {
    const readme = ["## Intro", "```sh", "npm ci \\", "  && npm run build", "npm run dev | sh", "```"].join("\n");
    for (const picked of [[4], [3, 5]]) {
      const select = async () => ({ answer: { status: "clear", picked, server: null, omitted: [] }, usage: null });
      expect(await precheckRepository(repository, signal, github(readme), select)).toHaveProperty("checks");
    }
  });

  it("keeps every part of a multiline private-key block out of the model request", async () => {
    const marker = ["PRIVATE", "KEY"].join(" ");
    const readme = [
      "## First steps", "```bash", "npm ci", "```",
      "-----BEGIN " + marker + "-----", "synthetic-prose-body",
      "```bash", "synthetic-fence-body", "```", "-----END " + marker + "-----",
    ].join("\r\n");
    const model = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text:
        JSON.stringify({ status: "clear", picked: [3], server: null, omitted: [] }),
      }] }],
    }));
    const checked = await precheckRepository(repository, signal, github(readme), createSetupSelector("fake-key", model));
    expect(checked).toMatchObject({ sha, selection: { picked: [[3, 3]] } });
    expect(model).toHaveBeenCalledOnce();
    const body = JSON.parse(String(model.mock.calls[0][1]?.body));
    expect(body.input).not.toMatch(/synthetic-(?:prose|fence)-body|BEGIN|END/);
    expect(JSON.parse(body.input).commands).toContainEqual({ line: 3, end: 3, text: "npm ci" });
  });

  it.each([
    ["npm install example-package"],
    ["npm install --global"],
    ["cd example", "npm ci"],
  ])("requires an install of root dependencies in either setup path (%s)", async (...commands) => {
    const readme = code(...commands);
    expect(() => readSteps(readme)).toThrow();
    const select = choose(commands.map((_, index) => 4 + index));
    expect(await precheckRepository(repository, signal, github(readme), select)).toHaveProperty("checks");
    expect(select).toHaveBeenCalledOnce();
  });

  it("omits a server with no address and reports the reason even for a deterministic setup", async () => {
    const select = choose([]);
    const readme = code("npm ci", "npm start");
    const checked = await precheckRepository(repository, signal, github(readme), select);
    expect(checked).toMatchObject({ sha, selection: {
      method: "readme", picked: [[4, 4]], omitted: [{ lines: [5, 5], reason: "no_address" }],
    } });
    if (!("sha" in checked) || !checked.selection) throw new Error("Expected an admission for the install.");
    expect(readCheckedSteps(readme, checked.selection).map(({ command }) => command)).toEqual(["npm ci"]);
    expect(select).not.toHaveBeenCalled();
  });

  it.each(["credentials", "database", "unclear"])("reports a fallback result of %s without admitting", async (status) => {
    const select = async () => ({ answer: { status, picked: [], server: null, omitted: [] }, usage: null });
    expect(await precheckRepository(repository, signal, github(mixed), select)).toHaveProperty("checks");
  });

  it("does not ask the model if intake has already found a missing lockfile", async () => {
    const select = choose([6]);
    const request = github(mixed, { [`${api}/contents?ref=${sha}`]: () => Response.json(root.slice(0, 1)) });
    expect(await precheckRepository(repository, signal, request, select)).toHaveProperty("checks");
    expect(select).not.toHaveBeenCalled();
  });

  it("accepts MistClone's own README and runs only its key-free setup commands", async () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const manifest = readFileSync(new URL("../package.json", import.meta.url), "utf8");
    const request = github(readme, {
      [`${api}/contents/package.json?ref=${sha}`]: () => new Response(manifest),
    });

    await expect(precheckRepository(repository, signal, request)).resolves.toEqual({ sha });
    expect(readSteps(readme).map(({ command }) => command)).toEqual(["npm ci", "npm test", "npm run build"]);
  });

  it("pins the README and manifest without downloading an archive", async () => {
    const request = github(code("npm ci", "npm test"));
    await expect(precheckRepository(repository, signal, request)).resolves.toEqual({ sha });
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      api, `${api}/git/ref/heads/stable/v1`, `${api}/contents?ref=${sha}`, `${api}/readme?ref=${sha}`,
      `${api}/contents/package.json?ref=${sha}`,
    ]);
  });

  it("checks the pinned archive when history size is high and refuses only an oversized download", async () => {
    const metadata = () => Response.json({ private: false, visibility: "public", default_branch: "main", size: 32039 });
    const pin = () => Response.json({ object: { type: "commit", sha } });
    const archiveUrl = `https://codeload.github.com/owner/project/tar.gz/${sha}`;
    const small = github(code("npm ci"), {
      [api]: metadata,
      [`${api}/git/ref/heads/main`]: pin,
    });
    await expect(precheckRepository(repository, signal, small)).resolves.toEqual({ sha });
    expect(small.mock.calls.map(([url]) => url)).toEqual([
      api, `${api}/git/ref/heads/main`, archiveUrl, `${api}/contents?ref=${sha}`,
      `${api}/readme?ref=${sha}`, `${api}/contents/package.json?ref=${sha}`,
    ]);

    let chunks = 0;
    const large = github(code("npm ci"), {
      [api]: metadata,
      [`${api}/git/ref/heads/main`]: pin,
      [archiveUrl]: () => new Response(new ReadableStream({
        pull(controller) { controller.enqueue(new Uint8Array(1024 * 1024)); chunks++; },
      })),
    });
    await expect(precheckRepository(repository, signal, large)).resolves.toEqual({ checks: [
      { passed: true, message: "Public GitHub repository" },
      { passed: false, message: "This project is too large for a check. Try a smaller repository." },
    ] });
    expect(large.mock.calls.map(([url]) => url)).toEqual([api, `${api}/git/ref/heads/main`, archiveUrl]);
    expect(chunks).toBeLessThan(20);
  });

  it("keeps an inline comment in the command recorded from the README", () => {
    expect(readSteps(code("npm ci", "npm run build # build the app")).map(step => step.command))
      .toEqual(["npm ci", "npm run build # build the app"]);
  });

  it("stops after GitHub cannot find a public repository", async () => {
    const request = github("", { [api]: () => new Response(null, { status: 404 }) });
    const result = await precheckRepository(repository, signal, request);
    expect(result).toEqual({ checks: [{ passed: false, message: expect.stringContaining("public repository") }] });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("identifies missing README, package.json and npm lockfile together", async () => {
    const request = github("", {
      [`${api}/contents?ref=${sha}`]: () => Response.json([]),
      [`${api}/readme?ref=${sha}`]: () => new Response(null, { status: 404 }),
    });
    const result = await precheckRepository(repository, signal, request);
    expect(result).toEqual({ checks: [
      { passed: true, message: "Public GitHub repository" },
      { passed: false, message: expect.stringContaining("README") },
      { passed: false, message: expect.stringContaining("package.json") },
      { passed: false, message: expect.stringContaining("package-lock.json") },
    ] });
  });

  it.each([
    [code("pnpm install"), "Use npm"],
    [code("yarn install"), "Use npm"],
    [code("npm ci") + "\nCreate an API key before continuing.", "password or a key"],
    [code("npm ci") + "\nSet your password before continuing.", "password or a key"],
    [code("npm ci").replace("Quick Start", "Boilerplate"), "one clear Linux setup"],
  ])("reports an unsupported setup", async (readme, message) => {
    const result = await precheckRepository(repository, signal, github(readme));
    expect(result).toMatchObject({ checks: expect.arrayContaining([{ passed: false, message: expect.stringContaining(message) }]) });
  });

  it("honors the package manager declared in the pinned manifest", async () => {
    const request = github(code("npm ci"), {
      [`${api}/contents/package.json?ref=${sha}`]: () => Response.json({ packageManager: "pnpm@10.0.0" }),
    });
    const result = await precheckRepository(repository, signal, request);
    expect(result).toMatchObject({ checks: expect.arrayContaining([
      { passed: false, message: expect.stringContaining("package manager other than npm") },
    ]) });
  });

  it.each(["🚀 Quick Start", "🧑🏽‍💻 Local Setup", "<a name='setup'></a>Setting up"])(
    "recognizes decorated setup and example headings",
    async (heading) => {
      const readme = code("npm ci", "npm test").replace("Quick Start", heading)
        + "\n## 💡 Usage examples\n```bash\nnpm login\n```";
      await expect(precheckRepository(repository, signal, github(readme))).resolves.toEqual({ sha });
      expect(readSteps(readme).map(({ command }) => command)).toEqual(["npm ci", "npm test"]);
    },
  );

  it.each([
    code("npm ci").replace("Quick Start", "🚀 First steps"),
    code("npm ci").replace("Quick Start", "🚀 Quick Start") + "\nAlternatively, run Yarn.",
  ])("still rejects decorated unknown headings and alternate setup paths", async (readme) => {
    await expect(precheckRepository(repository, signal, github(readme))).resolves.toMatchObject({
      checks: expect.arrayContaining([{ passed: false, message: expect.stringContaining("one clear Linux setup") }]),
    });
  });
});

describe("public repository intake", () => {
  it("normalizes case, the optional git suffix and a trailing slash", () => {
    expect(normalizePublicRepositoryUrl(" https://GitHub.com/Owner/Project.GIT/ ")).toBe(repository);
  });

  it.each([
    "https://github.com@other.example/owner/project",
    "https://github.com:443/owner/project",
    "https://github.com/owner/project?key=x",
    "https://github.com/owner/project#readme",
    "https://github.com/owner/%70roject",
    "https://github.com/owner/project/tree/main",
    "https://github.com/owner/..",
    "https://github.com.evil/owner/project",
  ])("rejects %s before any fetch", async (url) => {
    const request = github("");
    await expect(prepareRepository(url, new AbortController().signal, request)).rejects.toBeInstanceOf(UnsupportedRepositoryError);
    expect(request).not.toHaveBeenCalled();
  });

  it("uses anonymous requests to fixed GitHub hosts and pins all data reads", async () => {
    const signal = new AbortController().signal;
    const request = github(code("npm ci"));
    const result = await prepareRepository(repository, signal, request);
    expect(result.sha).toBe(sha);
    expect(result.archive).toEqual(archive);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      api,
      `${api}/git/ref/heads/stable/v1`,
      `${api}/contents?ref=${sha}`,
      `${api}/readme?ref=${sha}`,
      `https://codeload.github.com/owner/project/tar.gz/${sha}`,
    ]);
    for (const [, options] of request.mock.calls) {
      expect(options).toMatchObject({ redirect: "error", cache: "no-store", signal: expect.any(AbortSignal) });
      expect(options?.signal).not.toBe(signal);
      expect(new Headers(options?.headers).has("authorization")).toBe(false);
    }
  });

  it("does not dereference relocation redirects", async () => {
    const request = github("", { [api]: () => Response.redirect("https://other.example") });
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toThrow("HTTP 302");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("publishes the pin before README work and reuses it if preparation is retried", async () => {
    const request = github(code("npm ci"));
    const signal = new AbortController().signal;
    const onPinned = vi.fn(async () => {
      expect(request.mock.calls.map(([url]) => url)).toEqual([api, `${api}/git/ref/heads/stable/v1`]);
    });
    await prepareRepository(repository, signal, request, undefined, { sha: null, onPinned });
    expect(onPinned).toHaveBeenCalledWith(sha);

    request.mockClear();
    onPinned.mockClear();
    await expect(prepareRepository(repository, signal, request, undefined, { sha, onPinned })).resolves.toMatchObject({ sha });
    expect(request.mock.calls.map(([url]) => url)).not.toContain(`${api}/git/ref/heads/stable/v1`);
    expect(onPinned).not.toHaveBeenCalled();
  });

  it("preserves the pinned commit when the repository root has no regular npm lockfile", async () => {
    const request = github("", {
      [`${api}/contents?ref=${sha}`]: () => Response.json([root[0], { type: "symlink", name: "package-lock.json" }]),
    });
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toMatchObject({
      name: "UnsupportedRepositoryError", commitSha: sha, message: expect.stringContaining("root package.json and an npm lockfile"),
    });
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("requires a full default branch commit SHA", async () => {
    const request = github("", {
      [`${api}/git/ref/heads/stable/v1`]: () => Response.json({ object: { type: "commit", sha: sha.slice(0, 7) } }),
    });
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toThrow("full default branch commit SHA");
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("rejects an oversized stream without trusting its advertised length", async () => {
    const cancel = vi.fn();
    const request = github("", {
      [`${api}/readme?ref=${sha}`]: () => new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(128 * 1024));
          controller.enqueue(new Uint8Array(1));
        },
        cancel,
      }), { headers: { "content-length": "1" } }),
    });
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toMatchObject({
      commitSha: sha, message: "The pinned README exceeds the supported size.",
    });
    expect(cancel).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("rejects a snapshot that exceeds the archive cap", async () => {
    const request = github(code("npm ci"), {
      [`https://codeload.github.com/owner/project/tar.gz/${sha}`]: () => new Response("oversized", {
        headers: { "content-length": String(16 * 1024 * 1024 + 1) },
      }),
    });
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toMatchObject({
      commitSha: sha, message: "The pinned snapshot exceeds the supported download size.",
    });
  });

  it("cancels a stalled response body when the caller aborts", async () => {
    const controller = new AbortController();
    const cancel = vi.fn();
    const request = github("", { [api]: () => new Response(new ReadableStream({
      pull() { controller.abort(new Error("Preparation cancelled")); },
      cancel,
    })) });
    await expect(prepareRepository(repository, controller.signal, request)).rejects.toThrow("Preparation cancelled");
    expect(cancel).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe("ordered setup plan", () => {
  it("only calls the classifier for an unclear valid flow and keeps every eligible shell command", async () => {
    const classify = vi.fn(async () => true);
    const readme = code("npm ci", "npm test");
    const signal = AbortSignal.timeout(1000);
    await prepareRepository(repository, signal, github(readme), classify);
    expect(classify).not.toHaveBeenCalled();
    const unlabeled = readme.replace("Quick Start", "First steps");
    const result = await prepareRepository(repository, signal, github(unlabeled), classify);
    expect(classify).toHaveBeenCalledExactlyOnceWith(unlabeled);
    expect(result.allowUnlabeledSetup).toBe(true);
    expect(result.steps.map(step => step.command)).toEqual(["npm ci", "npm test"]);
  });

  it("rejects required-looking nested setup before the fallback model can omit it", async () => {
    const classify = vi.fn(async () => true);
    const readme = code("npm ci").replace("Quick Start", "First steps") + "\n> ```bash\n> npm test\n> ```";
    await expect(prepareRepository(repository, AbortSignal.timeout(1000), github(readme), classify)).rejects.toThrow("nested");
    expect(classify).not.toHaveBeenCalled();
  });
  it("keeps exact multiline shell commands, README spans and documented working directories", async () => {
    const readme = [
      "# Example",                    // 1
      "## Quick Start",               // 2
      "~~~sh",                        // 3
      "# install from the checkout",  // 4
      "npm ci \\",                    // 5
      "  --no-audit",                  // 6
      "cd tools",                     // 7
      "(",                            // 8
      "  cd inner &&",                // 9
      "  npm run build",              // 10
      ")",                            // 11
      "~~~",                          // 12
      "",                             // 13
      "## Running locally",           // 14
      "```bash",                      // 15
      "npm run dev",                  // 16
      "```",                          // 17
      "Open [the app](http://localhost:3000/check).",
      "## Usage examples",
      "```bash",
      "npm login",
      "```",
    ].join("\r\n");
    const { steps } = await prepareRepository(repository, new AbortController().signal, github(readme));
    expect(steps).toEqual([
      { command: "npm ci \\\n  --no-audit", cwd: ".", readmeLines: [5, 6], kind: "COMMAND", readinessEndpoint: null },
      { command: "cd tools", cwd: ".", readmeLines: [7, 7], kind: "COMMAND", readinessEndpoint: null },
      { command: "(\n  cd inner &&\n  npm run build\n)", cwd: "tools", readmeLines: [8, 11], kind: "COMMAND", readinessEndpoint: null },
      { command: "npm run dev", cwd: "tools", readmeLines: [16, 16], kind: "HTTP_READINESS", readinessEndpoint: "http://localhost:3000/check" },
    ]);
  });

  it("retains a final server command with no safe documented endpoint", async () => {
    const readme = `${code("npm ci", "npm start")}\nOpen http://localhost:3000?secret=demo or https://example.com.`;
    const { steps } = await prepareRepository(repository, new AbortController().signal, github(readme));
    expect(steps.at(-1)).toMatchObject({ command: "npm start", kind: "HTTP_READINESS", readinessEndpoint: null });
  });

  it("uses a loopback URL documented directly before a quoted startup command", async () => {
    const readme = `${code("npm ci")}\nThe server listens at http://127.0.0.1:4000:\n\`\`\`bash\nnpm run 'dev'\n\`\`\``;
    const { steps } = await prepareRepository(repository, new AbortController().signal, github(readme));
    expect(steps.at(-1)).toMatchObject({ command: "npm run 'dev'", kind: "HTTP_READINESS", readinessEndpoint: "http://127.0.0.1:4000" });
  });

  it.each([
    ["outside setup", "```bash\nnpm ci\n```"],
    ["a shell prompt", code("$ npm ci")],
    ["a credential", `${code("npm ci")}\nBefore setup, create an access token.`],
    ["stateful shell setup", code("npm ci", "export NODE_ENV=production")],
    ["an interactive action", code("npm ci", "npm login")],
    ["an interactive option inside quotes", code("npm ci", "curl '--user=someone' https://example.com")],
    ["alternatives", `${code("npm ci")}\nAlternatively, run pnpm install.`],
    ["an alternate shell command", code("npm ci || npm install")],
    ["a server before other work", code("npm ci", "npm run dev", "npm run build")],
    ["multiple possible final endpoints", `${code("npm ci", "npm start")}\nOpen http://localhost:3000 or http://localhost:3001.`],
    ["an escaping working directory", code("npm ci", "cd ../../other")],
    ["an unfinished group", code("npm ci", "(", "npm run build")],
    ["an unfinished && chain", code("npm ci", "npm run build &&")],
    ["an unclear fenced configuration", `${code("npm ci")}\n\`\`\`yaml\nsetting: true\n\`\`\``],
    ["an untagged required command under an unknown heading", `${code("npm ci")}\n## Required preparation\n\`\`\`\nnode verify.js\n\`\`\``],
    ["a mistagged required command under an unknown heading", `${code("npm ci")}\n## Required preparation\n\`\`\`text\nnode verify.js\n\`\`\``],
    ["a nested fence", `${code("npm ci")}\n> \`\`\`bash\n> npm run build\n> \`\`\``],
  ])("rejects %s without fetching the archive", async (_case, readme) => {
    const request = github(readme);
    await expect(prepareRepository(repository, new AbortController().signal, request)).rejects.toMatchObject({
      name: "UnsupportedRepositoryError", commitSha: sha,
    });
    expect(request).toHaveBeenCalledTimes(4);
  });
});

it("reloads only pinned README, package metadata and archive when planning verification", async () => {
  const readme = code("npm ci", "npm run check-setup");
  const request = github(readme, {
    [`${api}/readme?ref=${sha}`]: () => Response.json({
      type: "file", path: "README.md", encoding: "base64", content: Buffer.from(readme).toString("base64"),
    }),
    [`${api}/contents/package.json?ref=${sha}`]: () => Response.json({ scripts: { "check-setup": "node --check setup.js" } }),
  });
  const signal = AbortSignal.timeout(1000);
  expect(await fetchPinnedReadme(repository, sha, signal, request)).toEqual({
    path: "README.md", text: readme, scripts: { "check-setup": "node --check setup.js" },
  });
  expect(await fetchPinnedArchive(repository, sha, signal, request)).toEqual(archive);
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    `${api}/readme?ref=${sha}`, `${api}/contents/package.json?ref=${sha}`,
    `https://codeload.github.com/owner/project/tar.gz/${sha}`,
  ]);
});
