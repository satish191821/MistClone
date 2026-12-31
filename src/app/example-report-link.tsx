"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

export function ExampleReportLink({ slug, className, children }: { slug: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <Link className={className} href={`/reports/${slug}`} onClick={(event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
          || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault();
      router.push(`/runs/${slug}?preview=1`);
    }}>
      {children}
    </Link>
  );
}
