"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { normalizeRepositoryUrl } from "../lib/presentation";

export function SubmitForm({ samples }: { samples: Record<string, string> }) {
  const router = useRouter();
  const [error, setError] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = normalizeRepositoryUrl(String(new FormData(event.currentTarget).get("repositoryUrl") ?? ""));
    if (!url) {
      setError(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    router.push(`/runs/${samples[url.toLowerCase()] ?? "verified-setup"}`);
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="repository-url">GitHub repository URL</label>
      <div className="input-row">
        <input
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          id="repository-url"
          name="repositoryUrl"
          type="url"
          placeholder="https://github.com/owner/repo"
          aria-invalid={error}
          aria-describedby={error ? "url-error sample-help" : "sample-help"}
          onChange={() => setError(false)}
          required
        />
        <button className="button primary" type="submit">Run setup <span aria-hidden="true">→</span></button>
      </div>
      {error && <p className="input-error" id="url-error" role="alert">Enter a repository link like https://github.com/owner/repo.</p>}
      <p id="sample-help" className="form-help">Valid links open a sample run. <Link href="/runs/verified-setup">Try it without a link <span aria-hidden="true">↗</span></Link></p>
    </form>
  );
}
