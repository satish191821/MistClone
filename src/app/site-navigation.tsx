"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

const links = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/examples", label: "Examples" },
  { href: "/support", label: "What we support" },
];

export function SiteNavigation() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const open = openOn === pathname;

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
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpenOn(null)}>{label}</Link>
        ))}
      </nav>
    </div>
  );
}
