import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "./back-link";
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
          <div className="shell">
            <div className="footer-inner">
              <div className="footer-brand">
                <Link className="brand" href="/">
                  <span className="brand-icon" aria-hidden="true"><span /><span /><span /></span>
                  MistClone
                </Link>
                <p>Check README setup in a clean sandbox.</p>
              </div>
              <nav className="footer-links" aria-label="Footer">
                <Link href="/#how-it-works">How it works</Link>
                <Link href="/#examples">Examples</Link>
                <Link href="/#support">What we support</Link>
                <a href="https://github.com/satish191821/MistClone">GitHub <span aria-hidden="true">↗</span></a>
              </nav>
            </div>
            <div className="footer-credits">
              <span>© 2026 Satish. All rights reserved.</span>
              <span>Built with OpenAI Codex</span>
            </div>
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
