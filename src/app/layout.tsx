import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MistClone · README setup checks", template: "%s · MistClone" },
  description: "Inspect README setup steps, terminal output, and clean verification runs.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell header-inner">
            <Link className="brand" href="/">
              <span className="brand-icon" aria-hidden="true">›_</span>
              MistClone
            </Link>
            <div className="header-links">
              <Link href="/#examples">Examples</Link>
              <span className="sample-tag"><span aria-hidden="true" />Sample mode</span>
            </div>
          </div>
        </header>
        <main id="main" className="shell">{children}</main>
      </body>
    </html>
  );
}
