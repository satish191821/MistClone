"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function BackLink() {
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const [destination, setDestination] = useState("/");

  useEffect(() => {
    if (lastPath.current !== pathname) {
      setDestination(lastPath.current);
      lastPath.current = pathname;
      return;
    }

    if (!document.referrer) return;
    const referrer = new URL(document.referrer);
    if (referrer.origin === window.location.origin && referrer.pathname !== pathname) {
      setDestination(`${referrer.pathname}${referrer.search}${referrer.hash}`);
    }
  }, [pathname]);

  if (pathname === "/") return null;

  return <Link className="back-link site-back-link" href={destination}>← Back</Link>;
}
