import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BackLink } from "../src/app/back-link";

const { route } = vi.hoisted(() => ({ route: { pathname: "/" } }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

describe("one-level navigation", () => {
  it.each(["/reports/verified-setup", "/reports/a0d1cb45-20ef-47f5-bf10-71739addcdc5"])("sends example %s to all examples", (pathname) => {
    route.pathname = pathname;
    expect(renderToStaticMarkup(createElement(BackLink))).toContain('href="/examples">← All examples</a>');
  });

  it.each(["/runs/verified-setup", "/reports/new-live-report", "/examples", "/support"])("sends %s home", (pathname) => {
    route.pathname = pathname;
    expect(renderToStaticMarkup(createElement(BackLink))).toContain('href="/">← Home</a>');
  });
});
