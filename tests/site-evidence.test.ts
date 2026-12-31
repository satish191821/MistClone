import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ExamplesPage from "../src/app/examples/page";
import HowItWorksPage from "../src/app/how-it-works/page";
import { MarkedReadme } from "../src/app/marked-readme";
import ReportPage from "../src/app/reports/[slug]/page";
import { GET as getReportApi } from "../src/app/api/reports/[slug]/route";
import SupportPage from "../src/app/support/page";
import { sampleReports } from "../src/lib/sample-reports";
import { realReports } from "../src/lib/real-reports";

const verified = sampleReports.find(({ slug }) => slug === "verified-setup")!;
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("keeps the navigation, file, and footer brand icons easy to see", () => {
  const navigation = readFileSync(new URL("../src/app/site-navigation.tsx", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  expect(navigation.match(/width="22" height="22"[^>]*strokeWidth="2\.2"/g)).toHaveLength(2);
  expect(styles).toContain(".file-icon { width: 24px; height: 29px; display: grid; place-items: center; border: 1px solid var(--ink); color: var(--ink); font: 800 1.18rem/1 var(--mono); }");
  expect(styles).toContain(".footer-brand .brand-icon { width: 26px; height: 26px;");
});

describe("marked README", () => {
  it("keeps the original and corrected command at the same README line with their respective marks", () => {
    const html = renderToStaticMarkup(createElement(MarkedReadme, { report: verified }));
    expect(html).toMatch(/<th scope="row">11<\/th>.*<span class="setup-log-program">npm<\/span> run compile.*baseline-mark.*Failed/);
    expect(html).toMatch(/sheet-revision"><th scope="row">11<\/th>.*<span class="setup-log-program">npm<\/span> run build.*replay-mark.*Passed/);
    expect(html).toContain('<span class="broken-command"><span class="setup-log-program">npm</span> run compile</span>');
    expect(html).toContain('<mark><span aria-hidden="true">+ </span><span class="setup-log-program">npm</span> run build</mark>');
    expect(html).toContain('class="margin-mark passed');
    expect(html).toContain('class="margin-mark failed');
    expect(html).toContain('class="margin-mark passed fixed');
    expect(html).toContain("Verified fix");
    expect(html).toContain("Second try");
    expect(html).toContain(`href="/reports/${verified.slug}"`);
  });
});

describe("sample report pages", () => {
  it("places the exact README diff between the two runs in document order", async () => {
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: verified.slug }) }));
    const headings = Array.from(html.matchAll(/<h3>(Clean environment for the first try|Exact README change|Fresh environment for the second try)<\/h3>/g), ([, title]) => title);
    expect(headings).toEqual(["Clean environment for the first try", "Exact README change", "Fresh environment for the second try"]);
    expect(html.slice(html.indexOf('id="check-timeline-title"'))).toContain("Every required step passed on the second try with the exact README change.");
    const diff = html.match(/aria-label="Exact README diff"><code>([\s\S]*?)<\/code>/)?.[1];
    expect(diff?.replace(/<\/?span[^>]*>/g, "")).toBe(verified.readmeDiff);
    expect(html).not.toContain(`href="${verified.repositoryUrl}`);
  });

  it("explains why a passing baseline has no verification run", async () => {
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: "healthy-setup" }) }));
    expect(html).toContain("The original setup passed on the first try.");
    expect(html).not.toContain("Fresh environment for the second try");
  });

  it.each([
    ["verified-setup", "stamp", "Verified fix"],
    ["healthy-setup", "status result-status passed", "Passed"],
    ["unverified-setup", "status result-status unverified", "Unverified"],
  ])("shows the verdict treatment for %s and discloses its full commit", async (slug, resultClass, label) => {
    const { commitSha } = sampleReports.find((report) => report.slug === slug)!;
    expect(commitSha).toMatch(/^[0-9a-f]{40}$/);
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug }) }));
    expect(html).toContain(`class="${resultClass}"><span aria-hidden="true">`);
    expect(html).toContain(`</span>${label}</span>`);
    expect(html).toContain(`<code>${commitSha?.slice(0, 7)}</code></summary><code class="full-commit">${commitSha}</code>`);
    expect(html.includes('class="stamp"')).toBe(slug === "verified-setup");
  });

  it("links each saved report from the examples index", () => {
    const html = renderToStaticMarkup(createElement(ExamplesPage));
    for (const { slug } of sampleReports) {
      expect(html).toContain(`href="/reports/${slug}"`);
    }
  });

  it("uses plain Linux setup wording on the support and process pages", () => {
    const support = renderToStaticMarkup(createElement(SupportPage));
    const howItWorks = renderToStaticMarkup(createElement(HowItWorksPage));
    for (const html of [support, howItWorks]) {
      expect(html).toContain("Commands run on Linux");
      expect(html).toContain("Windows-only commands won’t work");
      expect(html).not.toContain("linear Linux setup flow in fenced shell blocks");
    }
    expect(howItWorks).toContain('class="scroll-stamp" data-visible="false"');
  });

  it("uses the paper stamp animation on each preview and when the process stamp enters view", () => {
    const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
    expect(styles).toContain("from { opacity: 0; transform: rotate(-14deg) scale(2.8); }");
    expect(styles).toContain("60% { opacity: 1; transform: rotate(-4deg) scale(.92); }");
    expect(styles).toContain("80% { transform: rotate(-4deg) scale(1.04); }");
    expect(styles).toContain(".marked-readme .stamp { animation: stamp-in .5s 5.25s ease-in both; }");
    expect(styles).toContain(".home-readme-animated .home-readme-stamp { animation: stamp-in .5s .2s ease-in both; }");
    expect(styles).toContain(".scroll-stamp[data-visible=\"true\"] .stamp { animation: stamp-in .5s ease-in both; }");
    expect(styles).toContain("@media (prefers-reduced-motion: no-preference)");
  });

  it("lists all five archived real reports before the practice reports", () => {
    const html = renderToStaticMarkup(createElement(ExamplesPage));
    const realEnd = html.indexOf("Practice reports");
    expect(realReports).toHaveLength(5);
    expect(html).toContain("Five real checks on public repositories");
    for (const { slug } of realReports) {
      const link = `href="/reports/${slug}"`;
      expect(html.slice(0, realEnd)).toContain(link);
    }
    expect(html).toContain("A source syntax error needs a code change, so no README fix is claimed.");
    expect(html.match(/class="example-card"/g)).toHaveLength(5);
    expect(html).toContain('class="example-list real-example-list"');
    expect(html).toContain('class="example-list practice-example-list"');
    expect(html).toContain('class="status verified_fix">Verified fix</span>');
    expect(html).toContain('class="status passed">Passed</span>');
    expect(html).toContain('class="status unverified">Unverified</span>');
  });

  it("renders the archived code bug as unverified without a README diff", async () => {
    const bug = realReports.find(({ repositoryUrl }) => repositoryUrl.endsWith("/mistclone-demo-code-bug"))!;
    const html = renderToStaticMarkup(await ReportPage({ params: Promise.resolve({ slug: bug.slug }) }));
    expect(html).toContain("SyntaxError: Unexpected token");
    expect(html).toContain("syntax error at a closing brace in src/index.js on line 6");
    expect(html).toContain("Fix the syntax error in the project code");
    expect(html).not.toContain("<dt>Time</dt>");
    expect(html).not.toContain("fix the problem before trying again");
    expect(html).toContain("No README diff available.");
    expect(html).toContain("$0.001992");
  });

  it("keeps every archived report permanent and matches its snapshot slug", () => {
    expect(new Set(realReports.map(({ slug }) => slug)).size).toBe(5);
    for (const report of realReports) {
      expect(report.expiresAt).toBeNull();
      expect(report.slug).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it("serves archived real reports without storage", async () => {
    for (const report of realReports) {
      const response = await getReportApi(new Request(`https://example.test/api/reports/${report.slug}`), {
        params: Promise.resolve({ slug: report.slug }),
      });
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual(report);
    }
  });
});

describe("support page", () => {
  it("uses the same yes and no scope as the home page and remains available", () => {
    const html = renderToStaticMarkup(createElement(SupportPage));
    expect(html).toContain("Public GitHub repos that use Node.js, npm and a lockfile.");
    expect(html).toContain("Browser extensions, other languages, or projects that require pnpm or Yarn.");
    expect(html).toContain("Private repos, or setups that need passwords, keys or a database service.");
    expect(html).toContain('href="/examples"');
  });
});

describe("legacy how-it-works page", () => {
  it("still renders its detailed explanation and sample report link", () => {
    const html = renderToStaticMarkup(createElement(HowItWorksPage));
    expect(html).toContain("See where the first try stops, what README change we suggest, and how the second try turns out.");
    expect(html).toContain('href="/reports/verified-setup"');
  });
});
