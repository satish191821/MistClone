"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toggleTheme } from "./theme";

const links = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#report", label: "A report you can share" },
  { href: "/#examples", label: "Examples" },
  { href: "/#support", label: "What we support" },
  { href: "/#coming-next", label: "Coming next" },
];

export function SiteNavigation() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [currentHash, setCurrentHash] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const open = openOn === pathname;

  useEffect(() => {
    const updateHash = () => setCurrentHash(window.location.hash);
    updateHash();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, [pathname]);

  return (
    <div className="navigation" onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpenOn(null);
        toggle.current?.focus();
      }
    }}>
      <button ref={toggle} className="menu-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpenOn(open ? null : pathname)}>
        Menu <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <nav id="site-nav" className="header-links" aria-label="Main navigation" data-open={open}>
        {links.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={pathname === "/" && currentHash === href.slice(1) ? "location" : undefined} onClick={() => { setCurrentHash(href.slice(1)); setOpenOn(null); }}>{label}</Link>
        ))}
        <a className="github-link" href="https://github.com/satish191821/MistClone" target="_blank" rel="noopener noreferrer" onClick={() => setOpenOn(null)}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .8a11.2 11.2 0 0 0-3.54 21.82c.56.1.76-.24.76-.54v-2.05c-3.1.68-3.76-1.32-3.76-1.32-.5-1.29-1.23-1.63-1.23-1.63-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 .1.61 2.15 3.27 1.53.1-.72.39-1.22.71-1.5-2.48-.28-5.09-1.24-5.09-5.53 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.08 1.14a10.7 10.7 0 0 1 5.6 0c2.14-1.44 3.08-1.14 3.08-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.3-2.62 5.25-5.11 5.52.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 .8Z"/></svg>
          GitHub
        </a>
      </nav>
      <button className="theme-toggle" type="button" onClick={toggleTheme}>
        <span className="theme-switch-dark">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.7 15.2A9 9 0 0 1 8.8 3.3 9 9 0 1 0 20.7 15.2Z" />
          </svg>
          <span className="visually-hidden">Switch to dark theme</span>
        </span>
        <span className="theme-switch-light">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19m0-14-1.4 1.4M6.4 17.6 5 19" />
          </svg>
          <span className="visually-hidden">Switch to light theme</span>
        </span>
      </button>
    </div>
  );
}
