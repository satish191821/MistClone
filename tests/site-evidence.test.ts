import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ExamplesPage from "../src/app/examples/page";
import HowItWorksPage from "../src/app/how-it-works/page";
import { MarkedReadme } from "../src/app/marked-readme";
import ReportPage from "../src/app/reports/[slug]/page";
import SupportPage from "../src/app/support/page";
import { sampleReports } from "../src/lib/sample-reports";

const verified = sampleReports.find(({ slug }) => slug === "verified-setup")!;

describe("marked README", () => {
  it("keeps the original and corrected command at the same README line with their respective marks", () => {
    const html = renderToStaticMarkup(createElement(MarkedReadme, { report: verified }));
    expect(html).toMatch(/<th scope="row">11<\/th>.*<span class="code-npm">npm<\/span> <span class="code-npm-verb">run<\/span> compile.*baseline-mark.*Failed/);
    expect(html).toMatch(/sheet-revision"><th scope="row">11<\/th>.*<span class="code-npm">npm<\/span> <span class="code-npm-verb">run<\/span> build.*replay-mark.*Passed/);
    expect(html).toContain("Verified fix");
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
});

describe("support page", () => {
  it("uses the same yes and no scope as the home page and remains available", () => {
    const html = renderToStaticMarkup(createElement(SupportPage));
    expect(html).toContain("Public GitHub repos that use Node.js, npm and a lockfile.");
    expect(html).toContain("Browser extensions, other languages, pnpm and yarn.");
    expect(html).toContain("Private repos, or setups that need passwords or keys.");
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
