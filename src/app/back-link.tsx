"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const exampleSlugs = new Set([
  "0456c325-e17f-4fa5-b89f-b5f13827afcf",
  "a0d1cb45-20ef-47f5-bf10-71739addcdc5",
  "b1745b8a-24b0-48a2-8341-c45391645829",
  "2f45f21a-5305-4e2f-961f-121c7102adfc",
  "8b53d631-4bb6-4e91-81bb-1b76b7966b2d",
  "healthy-setup", "verified-setup", "unverified-setup", "readiness-404", "no-http-response",
]);

export function BackLink() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  const exampleReport = pathname.startsWith("/reports/") && exampleSlugs.has(pathname.slice("/reports/".length));
  return <Link className="back-link site-back-link" href={exampleReport ? "/examples" : "/"}>← {exampleReport ? "All examples" : "Home"}</Link>;
}
