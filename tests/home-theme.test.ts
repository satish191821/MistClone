import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandText } from "../src/app/command-text";
import { fixedReadmeExcerpt, HomeReadmePreview } from "../src/app/home-readme-preview";
import Home from "../src/app/page";
import { nextTheme, themeBootstrap, toggleTheme } from "../src/app/theme";
import { sampleReports } from "../src/lib/sample-reports";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.unstubAllGlobals());

describe("home", () => {
  it("offers sample replay beside the submission and lists all five reports below it", () => {
    const html = renderToStaticMarkup(createElement(Home));
    const form = html.match(/<form[\s\S]*?<\/form>/)?.[0];
    expect(form).toContain('id="repository-url"');
    expect(form).toContain('href="/runs/verified-setup"');
    expect(form).toContain("Check README");
    expect(form).toContain("https://github.com/owner/repo");
    expect(form).toContain("Works with public Node.js projects that use npm.");
    expect(form).toContain('href="/support">What we support</a>');
    expect(html).toContain("Paste a GitHub link. We ");
    expect(html).toContain('<span class="tone-running">follow the setup steps</span>');
    expect(html).toContain('<span class="tone-broken">the line that breaks</span>');
    expect(html).toContain('<span class="tone-proved">test the fix</span>');

    const sections = [...html.matchAll(/<h2 id="(home-[^"]+)">/g)].map((match) => match[1]);
    expect(sections).toEqual(["home-workflow", "home-sample", "home-examples", "home-scope"]);
    for (const { slug } of sampleReports) {
      expect(html).toContain(`href="/reports/${slug}"`);
    }
    for (const href of ["/how-it-works", "/examples", "/support"]) {
      expect(html.slice(html.indexOf('id="home-workflow"'))).toContain(`href="${href}"`);
    }
    expect(html).toContain("Server runs, page not found");
    expect(html).toContain("HTTP 404 confirms the server is listening because readiness accepts any HTTP response below 500.");
    expect(html).toContain('aria-label="Copy fixed command"');
    expect(html).not.toContain("--- a/README.md");
    expect(html.match(/<li class="workflow-step /g)).toHaveLength(4);
  });

  it("styles npm and its following word without changing command whitespace", () => {
    const command = "npm\tci && npm  run build";
    const html = renderToStaticMarkup(createElement(CommandText, { command }));
    expect(html).toContain('<span class="code-npm">npm</span>');
    expect(html).toContain('<span class="code-npm-verb">ci</span>');
    expect(html).toContain('<span class="code-npm-verb">run</span>');
    expect(html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&")).toBe(command);
    expect(renderToStaticMarkup(createElement(CommandText, { command: "npmrc next build" }))).toBe("npmrc next build");
  });
});

describe("sample README preview", () => {
  const diff = sampleReports.find(({ slug }) => slug === "verified-setup")!.readmeDiff!;

  it("preserves the exact diff and makes the fixed excerpt available as a second labelled view", () => {
    const html = renderToStaticMarkup(createElement(HomeReadmePreview, { diff }));
    expect(html).toContain('<legend class="visually-hidden">README preview</legend>');
    expect(html).toContain('type="radio" id="home-readme-change"');
    expect(html).toContain('aria-label="Copy README change"');
    expect(html).toContain('<label for="home-readme-fixed">Fixed README</label>');
    const displayed = html.match(/<pre[^>]+aria-label="Exact README diff"><code>([\s\S]+?)<\/code><\/pre>/)?.[1];
    expect(displayed?.replace(/<[^>]+>/g, "")).toBe(diff);
    expect(displayed).toContain('<span class="tone-broken">-');
    expect(displayed).toContain('<span class="tone-fix">+');
  });

  it("derives only the revised README lines from the stored diff", () => {
    expect(fixedReadmeExcerpt(diff)).toBe("```sh\nnpm run build\n```\n");
    expect(fixedReadmeExcerpt("")).toBe("");
  });

  it("keeps the final patch line when there is no trailing newline", () => {
    const withoutFinalNewline = diff.slice(0, -1);
    const html = renderToStaticMarkup(createElement(HomeReadmePreview, { diff: withoutFinalNewline }));
    const displayed = html.match(/<pre[^>]+aria-label="Exact README diff"><code>([\s\S]+?)<\/code><\/pre>/)?.[1];
    expect(displayed?.replace(/<[^>]+>/g, "")).toBe(withoutFinalNewline);
  });
});

describe("theme preference", () => {
  it.each([
    [undefined, false, "dark"],
    [undefined, true, "light"],
    ["light", true, "dark"],
    ["dark", false, "light"],
  ] as const)("switches from %s with system dark %s to %s", (current, prefersDark, expected) => {
    expect(nextTheme(current, prefersDark)).toBe(expected);
  });

  it("persists the chosen theme and restores it on a fresh document", () => {
    const settings = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => settings.get(key) ?? null,
      setItem: (key: string, value: string) => settings.set(key, value),
    };
    const root = { dataset: {} };
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    vi.stubGlobal("localStorage", localStorage);

    toggleTheme();
    expect(root.dataset).toEqual({ theme: "light" });
    const restored = { dataset: {} };
    runInNewContext(themeBootstrap, { document: { documentElement: restored }, localStorage });
    expect(restored.dataset).toEqual({ theme: "light" });

    toggleTheme();
    expect(root.dataset).toEqual({ theme: "dark" });
    runInNewContext(themeBootstrap, { document: { documentElement: restored }, localStorage });
    expect(restored.dataset).toEqual({ theme: "dark" });
  });

  it("keeps the system default when storage is blocked or the saved preference is invalid", () => {
    const document = { documentElement: { dataset: {} } };
    const getItem = vi.fn()
      .mockImplementationOnce(() => { throw new Error("Storage blocked"); })
      .mockReturnValueOnce("invalid");

    runInNewContext(themeBootstrap, { document, localStorage: { getItem } });
    runInNewContext(themeBootstrap, { document, localStorage: { getItem } });
    expect(document.documentElement.dataset).toEqual({});
  });
});
