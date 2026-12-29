"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Attempt, PinnedCommit, Runtime } from "../../evidence";
import { repositoryName, statusLabel, verdictLabels } from "../../../lib/presentation";
import type { RunProgress } from "../../../lib/types";

const pollInterval = 2000;

function runStatus(progress: RunProgress) {
  if (progress.phase === "PREPARING") return "Preparing check";
  if (progress.phase === "BASELINE") return "Running baseline";
  if (progress.phase === "DIAGNOSING") return "Reviewing the failure";
  if (progress.phase === "VERIFICATION") return "Running verification";
  if (progress.verdict === "NOT_SUPPORTED") return verdictLabels.NOT_SUPPORTED;
  const attempt = progress.verification ?? progress.baseline;
  if (attempt && attempt.status !== "PASSED") return statusLabel(attempt.status);
  return progress.verdict ? verdictLabels[progress.verdict] : "Check complete";
}

export function RealRun({ runKey, initial }: { runKey: string; initial: RunProgress }) {
  const endpoint = `/api/runs/${encodeURIComponent(runKey)}`;
  const [progress, setProgress] = useState(initial);
  const [reconnecting, setReconnecting] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [cancelState, setCancelState] = useState<"idle" | "pending" | "requested" | "failed">("idle");
  const cancelling = useRef(false);
  const polling = useRef<Promise<void> | null>(null);
  const active = progress.phase !== "COMPLETE";

  useEffect(() => {
    if (initial.phase === "COMPLETE") return;

    const controller = new AbortController();
    const { signal } = controller;
    let cursor = initial.nextCursor;
    let timer: number;

    function schedulePoll() {
      timer = window.setTimeout(() => {
        polling.current = poll();
      }, pollInterval);
    }

    async function poll() {
      if (cancelling.current) {
        schedulePoll();
        return;
      }
      try {
        const advance = await fetch(`${endpoint}/progress`, { method: "POST", signal }).catch(() => null);
        if (signal.aborted) return;
        const read = await fetch(`${endpoint}?after=${cursor}`, { cache: "no-store", signal });
        if (signal.aborted) return;
        if (read.status === 404) {
          setUnavailable(true);
          return;
        }
        if (!read.ok) throw new Error("Progress unavailable");

        const next: RunProgress = await read.json();
        if (signal.aborted) return;
        cursor = next.nextCursor;
        setProgress((previous) => ({ ...next, output: [...previous.output, ...next.output] }));
        setReconnecting(next.phase !== "COMPLETE" && !advance?.ok);
        if (next.phase === "COMPLETE") return;
      } catch {
        if (signal.aborted) return;
        setReconnecting(true);
      }
      schedulePoll();
    }

    schedulePoll();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [endpoint, initial.nextCursor, initial.phase]);

  async function cancel() {
    if (cancelling.current || cancelState === "requested") return;
    cancelling.current = true;
    setCancelState("pending");
    try {
      await polling.current;
      const response = await fetch(`${endpoint}/cancel`, { method: "POST" });
      setCancelState(response.ok ? "requested" : "failed");
    } catch {
      setCancelState("failed");
    } finally {
      cancelling.current = false;
    }
  }

  if (unavailable) {
    return (
      <>
        <h1>Run unavailable</h1>
        <p>This setup check could not be found. You can start a new check or open a saved example.</p>
        <Link className="button primary" href="/examples">View example reports</Link>
      </>
    );
  }

  return (
    <>
      <header className="detail-heading">
        <p className="eyebrow">SETUP CHECK</p>
        <h1>{repositoryName(progress.repositoryUrl)}</h1>
        <PinnedCommit sha={progress.commitSha} />
      </header>
      <section className="run-summary" aria-label="Run status">
        <div>
          <strong role="status">{runStatus(progress)}</strong>
          {progress.message && <p>{progress.message}</p>}
          {active && <p>Keep this page open to advance the check.</p>}
          {active && reconnecting && <p role="status">Connection interrupted. Retrying…</p>}
          {active && cancelState === "requested" && <p role="status">Cancellation requested.</p>}
          {active && cancelState === "failed" && <p role="alert">The cancellation request could not be confirmed. Try again.</p>}
        </div>
        {active && <button className="button secondary" type="button" onClick={cancel} disabled={cancelState === "pending" || cancelState === "requested"}>{cancelState === "pending" ? "Requesting cancellation…" : "Cancel check"}</button>}
        {progress.reportUrl && <Link className="button primary" href={progress.reportUrl} prefetch={false}>View report <span aria-hidden="true">→</span></Link>}
      </section>
      {progress.baseline && <Runtime profile={progress.baseline.profile} />}
      {progress.baseline && (
        <div className="attempts" style={progress.verification ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
          <Attempt run={progress.baseline} output={progress.output} />
          {progress.verification && <Attempt run={progress.verification} output={progress.output} />}
        </div>
      )}
    </>
  );
}
