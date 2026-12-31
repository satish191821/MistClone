import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandText } from "../src/app/command-text";
import { ExampleReportLink } from "../src/app/example-report-link";
import Layout from "../src/app/layout";
import { fixedReadmeExcerpt, HomeReadmePreview } from "../src/app/home-readme-preview";
import Home from "../src/app/page";
import { SiteNavigation } from "../src/app/site-navigation";
import { nextTheme, themeBootstrap, toggleTheme } from "../src/app/theme";
import { sampleReports } from "../src/lib/sample-reports";
import { realReports } from "../src/lib/real-reports";
import { repositoryName } from "../src/lib/presentation";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/" }));

afterEach(() => vi.unstubAllGlobals());

describe("home", () => {
  it("keeps the minimal footer links and accessible icon labels", () => {
    const html = renderToStaticMarkup(createElement(Layout, null, null));
    const footer = html.match(/<footer[^>]*>.*?<\/footer>/)?.[0];
    expect(footer).toContain("© 2026 Satish</span>");
    expect(footer).toContain('href="/#how-it-works">How it works</a>');
    expect(footer).toContain('href="/#examples">Examples</a>');
    expect(footer).toContain('href="/#support">Support</a>');
    expect(footer).toMatch(/aria-label="GitHub".*?<svg aria-hidden="true"/);
    expect(footer).not.toMatch(/All rights reserved|Built with OpenAI Codex|clean sandbox/);
  });

  it("keeps the hero intact and presents the five requested lower sections in order", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));
    const form = html.match(/<form[\s\S]*?<\/form>/)?.[0];
    expect(form).toContain('id="repository-url"');
    expect(form).toContain('No link ready? <a href="/runs/a0d1cb45-20ef-47f5-bf10-71739addcdc5">Try a broken README</a>');
    expect(form).toContain("Replays a real check without using your check limit.");
    expect(form).toContain("Check README");
    expect(form).toContain("https://github.com/owner/repo");
    expect(form).toContain("Works with public Node.js projects that use npm.");
    expect(form).toContain('href="/support">What we support</a>');
    expect(html).toContain("Paste a public <strong>Node.js repo that uses npm</strong>. We ");
    expect(form).toContain("Node.js repo on GitHub");
    expect(html).toContain('<span class="tone-running">follow the setup steps</span>');
    expect(html).toContain('<span class="tone-broken">the line that breaks</span>');
    expect(html).toContain('<span class="tone-proved">test the fix</span>');

    expect(html).toContain('href="/support">Full support details');
    expect(html).toContain('href="/how-it-works">See the full process');
    expect(html).toContain('href="/examples">Browse all reports');
    expect(html).toContain('href="/reports/verified-setup">Open the sample report');
    expect(html).toContain("Does your README <em>hold up?</em>");
    expect(html).toContain('aria-label="Copy fixed command"');
    expect(html).toContain('class="home-readme-preview home-readme-animated"');
    expect(html).not.toContain("--- a/README.md");
    const sections = [...html.matchAll(/<section id="([^"]+)"/g)].map((match) => match[1]);
    expect(sections).toEqual(["how-it-works", "report", "examples", "support", "coming-next"]);
    expect([...html.matchAll(/<li class="tone-[^"]+"><strong>(Run|Find|Fix|Prove)<\/strong>/g)].map((match) => match[1])).toEqual(["Run", "Find", "Fix", "Prove"]);
    expect(html).toContain("One check, two clean runs.");
    expect(html).toContain("With the change ready to copy.");
    expect(html).toContain("Including the ones that fail.");
    expect(html.match(/class="home-coming-status">Not available yet/g)).toHaveLength(2);
    expect(html).toContain("A badge for your README");
    expect(html).toContain('<div class="home-readme-badge"><span>README setup</span><strong>✓ verified</strong></div>');
    expect(html).toContain('<div class="home-command"><span aria-hidden="true">$</span> <code>npx mistclone</code></div>');
  });

  it("shows all five real reports in the examples section without practice reports", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));
    const examples = html.slice(html.indexOf('<section id="examples"'), html.indexOf('<section id="support"'));
    for (const { slug, repositoryUrl } of realReports) {
      expect(examples).toContain(`href="/reports/${slug}"><strong>${repositoryName(repositoryUrl).split("/").at(-1)}</strong>`);
    }
    expect(examples.match(/class="home-example-outcome">[^<]+\.<\/span>/g)).toHaveLength(5);
    expect(examples).not.toContain("Real report");
    expect(examples).not.toContain(">satish191821/");
    expect(examples).not.toContain("Sample ·");
    expect(examples).not.toContain("healthy-setup");
  });

  it("fills the repository link when starting another real check", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({ repositoryUrl: "https://github.com/owner/repo" }) }));
    expect(html).toContain('name="repositoryUrl" value="https://github.com/owner/repo"');
  });

  it.each([
    { reducedMotion: false, ctrlKey: false, quickReplay: true },
    { reducedMotion: true, ctrlKey: false, quickReplay: false },
    { reducedMotion: false, ctrlKey: true, quickReplay: false },
  ])("honors reduced motion and modified clicks on example links ($reducedMotion, $ctrlKey)", ({ reducedMotion, ctrlKey, quickReplay }) => {
    const matchMedia = vi.fn(() => ({ matches: reducedMotion }));
    vi.stubGlobal("window", { matchMedia });
    push.mockClear();
    const link = ExampleReportLink({ slug: "verified-setup", children: "Example" });
    const preventDefault = vi.fn();
    link.props.onClick({ button: 0, ctrlKey, preventDefault });
    expect(link.props.href).toBe("/reports/verified-setup");
    expect(push.mock.calls).toEqual(quickReplay ? [["/runs/verified-setup?preview=1"]] : []);
    expect(preventDefault).toHaveBeenCalledTimes(quickReplay ? 1 : 0);
    if (!ctrlKey) expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
  });

  it("points each menu item to its home section", () => {
    const html = renderToStaticMarkup(createElement(SiteNavigation));
    for (const section of ["how-it-works", "report", "examples", "support", "coming-next"]) {
      expect(html).toContain(`href="/#${section}"`);
    }
    expect(html).toContain('href="https://github.com/satish191821/MistClone"');
    expect(html).toContain('class="github-link"');
    expect(html).toContain('target="_blank"');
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

  it("leaves the saved timeline preview manual", () => {
    const html = renderToStaticMarkup(createElement(HomeReadmePreview, { diff, id: "timeline-readme" }));
    expect(html).toContain('class="home-readme-preview"');
    expect(html).not.toContain("home-readme-animated");
    expect(html).not.toContain("Verified fix</span>");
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
