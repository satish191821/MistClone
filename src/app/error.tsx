"use client";

import Link from "next/link";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <section className="detail-page" aria-labelledby="page-error-title">
      <h1 id="page-error-title">MistClone couldn’t load this page</h1>
      <p>Try again in a moment. You can also open a saved example.</p>
      <button className="button primary" type="button" onClick={retry}>Try again</button>{" "}
      <Link className="button secondary" href="/examples">View example reports</Link>
    </section>
  );
}
