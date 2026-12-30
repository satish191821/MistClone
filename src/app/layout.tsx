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

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The theme must be restored before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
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
            <p><Link href="/">MistClone</Link> <span>README setup checks</span></p>
            <div className="footer-credits"><a href="https://github.com/satish191821/MistClone">GitHub <span aria-hidden="true">↗</span></a><span>© 2026 Satish</span></div>
          </div>
        </footer>
      </body>
    </html>
  );
}
