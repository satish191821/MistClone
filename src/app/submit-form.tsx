"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { normalizeRepositoryUrl, repositoryLinkHelp, submissionMessage } from "../lib/presentation";

type SubmissionResponse = {
  runKey?: string;
  runUrl?: string;
  error?: { code?: string; message?: string };
};

function retryTime(header: string | null) {
  if (!header) return null;
  const time = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function SubmitForm({ replaySlug, initialRepositoryUrl = "" }: { replaySlug: string; initialRepositoryUrl?: string }) {
  const router = useRouter();
  const [invalidUrl, setInvalidUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const keys = useRef(new Map<string, string>());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    setError(null);
    const repositoryUrl = normalizeRepositoryUrl(String(new FormData(event.currentTarget).get("repositoryUrl") ?? ""));
    if (!repositoryUrl) {
      setInvalidUrl(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    pending.current = true;
    setSubmitting(true);

    try {
      const repository = repositoryUrl.toLowerCase();
      const key = keys.current.get(repository) ?? crypto.randomUUID();
      keys.current.set(repository, key);
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ repositoryUrl }),
      });
      const data = await response.json().catch(() => null) as SubmissionResponse | null;
      if (response.ok && data?.runKey && data.runUrl === `/runs/${encodeURIComponent(data.runKey)}`) {
        router.push(data.runUrl);
        return;
      }
      const retry = response.status === 429 ? retryTime(response.headers.get("Retry-After")) : null;
      setError(submissionMessage(data?.error?.code, response.status, data?.error?.message, retry));
    } catch {
      setError("Your browser couldn’t confirm the check started. Check your connection and try again.");
    }

    pending.current = false;
    setSubmitting(false);
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="repository-url">Node.js repo on GitHub</label>
      <div className="input-row">
        <input
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          id="repository-url"
          name="repositoryUrl"
          defaultValue={initialRepositoryUrl}
          type="url"
          placeholder="https://github.com/owner/repo"
          aria-invalid={invalidUrl}
          aria-describedby={invalidUrl || error ? "url-error sample-help" : "sample-help"}
          onChange={() => {
            setInvalidUrl(false);
            setError(null);
          }}
          readOnly={submitting}
          required
        />
        <button className="button primary" type="submit" disabled={submitting}>{submitting ? "Starting check…" : "Check README"} <span aria-hidden="true">→</span></button>
      </div>
      {(invalidUrl || error) && <p className="input-error" id="url-error" role="alert">{invalidUrl ? repositoryLinkHelp : error}</p>}
      <p id="sample-help" className="form-help">No link ready? <Link href={`/runs/${replaySlug}`}>Try a broken README</Link></p>
      <p className="form-help">Replays a real check without using your check limit.</p>
      <p className="form-help">Works with public Node.js projects that use npm. <Link href="/support">What we support</Link>.</p>
    </form>
  );
}
