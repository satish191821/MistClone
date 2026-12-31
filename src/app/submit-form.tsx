"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BrandLoader } from "./brand-loader";
import { normalizeRepositoryUrl, repositoryLinkHelp, submissionMessage } from "../lib/presentation";
import type { PrecheckItem } from "../lib/repository-precheck";

type SubmissionResponse = {
  runKey?: string;
  runUrl?: string;
  checks?: PrecheckItem[];
  error?: { code?: string; message?: string };
};

function retryTime(header: string | null) {
  if (!header) return null;
  const time = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function SubmitForm({ replaySlug, initialRepositoryUrl = "", starterRepositories }: {
  replaySlug: string;
  initialRepositoryUrl?: string;
  starterRepositories: { label: string; url: string }[];
}) {
  const router = useRouter();
  const [invalidUrl, setInvalidUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<PrecheckItem[] | null>(null);
  const [limited, setLimited] = useState(false);
  const [repositoryUrl, setRepositoryUrl] = useState(initialRepositoryUrl);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [startingSample, setStartingSample] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const keys = useRef(new Map<string, string>());
  const replayUrl = `/runs/${replaySlug}`;

  useEffect(() => {
    if (!submitting) return;
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, [submitting]);

  function clearFeedback() {
    setInvalidUrl(false);
    setError(null);
    setChecks(null);
    setLimited(false);
  }

  async function submit(event?: FormEvent<HTMLFormElement>, submittedUrl = repositoryUrl, sampleName: string | null = null) {
    event?.preventDefault();
    if (pending.current) return;
    clearFeedback();
    setStartingSample(sampleName);
    const normalizedUrl = normalizeRepositoryUrl(submittedUrl);
    if (!normalizedUrl) {
      setInvalidUrl(true);
      setStartingSample(null);
      input.current?.focus();
      return;
    }
    pending.current = true;
    setSlow(false);
    setSubmitting(true);

    try {
      const repository = normalizedUrl.toLowerCase();
      const key = keys.current.get(repository) ?? crypto.randomUUID();
      keys.current.set(repository, key);
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ repositoryUrl: normalizedUrl }),
      });
      const data = await response.json().catch(() => null) as SubmissionResponse | null;
      if (response.ok && data?.runKey && data.runUrl === `/runs/${encodeURIComponent(data.runKey)}`) {
        router.push(data.runUrl);
        return;
      }
      if (response.status === 422 && data?.checks?.length) {
        setChecks(data.checks);
      } else {
        const hitLimit = response.status === 429;
        setLimited(hitLimit);
        const retry = hitLimit ? retryTime(response.headers.get("Retry-After")) : null;
        setError(submissionMessage(data?.error?.code, response.status, data?.error?.message, retry));
      }
    } catch {
      setError("Your browser couldn’t confirm the check started. Check your connection and try again.");
    }

    pending.current = false;
    setSubmitting(false);
    setStartingSample(null);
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
          ref={input}
          value={repositoryUrl}
          type="url"
          placeholder="https://github.com/owner/repo"
          aria-invalid={invalidUrl}
          aria-describedby={invalidUrl || error ? "url-error sample-help" : "sample-help"}
          onChange={(event) => {
            setRepositoryUrl(event.target.value);
            clearFeedback();
          }}
          readOnly={submitting}
          required
        />
        <button className="button primary" type="submit" disabled={submitting}>{submitting ? <BrandLoader label={slow ? "Still working, this one takes longer" : "Reading the README…"} /> : <>Check README <span aria-hidden="true">→</span></>}</button>
      </div>
      {(invalidUrl || error) && <p className="input-error" id="url-error" role="alert">{invalidUrl ? repositoryLinkHelp : error}</p>}
      {checks && (
        <div className="precheck-result" role="status">
          <strong>Not supported</strong>
          <ul>{checks.map(({ message, passed }) => (
            <li key={message}><span className={passed ? "precheck-pass" : "precheck-fail"} aria-label={passed ? "Passed" : "Missing or unsupported"}>{passed ? "✓" : "×"}</span> {message}</li>
          ))}</ul>
          <p>This didn&apos;t use one of your checks. <a href="#repository-url">Try another repository</a>.</p>
        </div>
      )}
      {limited && <Link className="button" href={replayUrl}>Try a broken README</Link>}
      <details className="first-check-guide">
        <summary>First time here? Read this</summary>
        <p>The fastest way to start is <Link href={replayUrl}>Try a broken README</Link>. It replays a real check without using your limit.</p>
        <p>Pick a repo to fill the link box.</p>
        <div className="starter-repositories">
          {starterRepositories.map(({ label, url }) => (
            <button className="button" key={label} type="button" disabled={submitting} onClick={() => {
              setRepositoryUrl(url);
              void submit(undefined, url, label);
            }}>{label}</button>
          ))}
        </div>
        {submitting && startingSample && <p className="starter-loading" role="status"><BrandLoader label={`Starting ${startingSample}…`} /></p>}
        <p>A check takes 1 to 3 minutes. Keep this tab open.</p>
        <p>Each network gets 5 checks an hour, and everyone shares 30 checks a day. People on the same Wi-Fi share the hourly checks.</p>
        <p>“Not supported” means MistClone couldn’t run this setup. “Couldn’t prove a fix” means it couldn’t show a README edit makes setup pass. Both are check results.</p>
      </details>
      {!limited && <p className="form-help">No link ready? <Link href={replayUrl}>Try a broken README</Link></p>}
      {!limited && <p className="form-help">Replays a real check without using your check limit.</p>}
      <p id="sample-help" className="form-help">Works with public Node.js projects that use npm. <Link href="/support">What we support</Link>.</p>
    </form>
  );
}
