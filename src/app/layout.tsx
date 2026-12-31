import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "./back-link";
import { GitHubIcon } from "./github-icon";
import { SiteNavigation } from "./site-navigation";
import { themeBootstrap } from "./theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MistClone · README setup checks", template: "%s · MistClone" },
  description: "Find the first README setup failure, inspect the exact edit, and see the result of a clean replay.",
};

const backToTopBootstrap = `
  {
    const top = document.getElementById("page-top");
    const link = document.getElementById("back-to-top");
    new IntersectionObserver(([entry]) => {
      link.hidden = entry.isIntersecting;
    }).observe(top);
  }
`;

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The theme must be restored before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header" id="page-top" tabIndex={-1}>
          <div className="shell header-inner">
            <Link className="brand" href="/">
              <span className="brand-icon" aria-hidden="true"><span /><span /><span /></span>
              MistClone
            </Link>
            <SiteNavigation />
          </div>
        </header>
        <main id="main" className="shell"><BackLink />{children}</main>
        <footer className="site-footer">
          <div className="shell footer-inner">
            <div className="footer-brand">
              <Link href="/" aria-label="MistClone home">
                <span className="brand-icon" aria-hidden="true"><span /><span /><span /></span>
              </Link>
              <span>© 2026 Satish</span>
            </div>
            <nav className="footer-links" aria-label="Footer">
              <Link href="/#how-it-works">How it works</Link>
              <Link href="/#examples">Examples</Link>
              <Link href="/#support">Support</Link>
              <a href="https://github.com/satish191821/MistClone" aria-label="GitHub"><GitHubIcon size={15} /></a>
            </nav>
          </div>
        </footer>
        <a className="back-to-top" id="back-to-top" href="#page-top" aria-label="Back to top" hidden suppressHydrationWarning>
          <span aria-hidden="true">↑</span>
        </a>
        <script dangerouslySetInnerHTML={{ __html: backToTopBootstrap }} />
      </body>
    </html>
  );
}
