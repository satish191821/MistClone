"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckWorkspace } from "./check-workspace";
import { checkMessage, statusLabel, verdictLabels } from "../../../lib/presentation";
import { firstFailure } from "../../../lib/check-display";
import { recordedPass, recordedVerifiedFix } from "../../../lib/report-evidence";
import { installOnlyPassed } from "../../../lib/reproduce-setup";
import type { RunProgress } from "../../../lib/types";

const pollInterval = 2000;

function runStatus(progress: RunProgress) {
  if (progress.verdict === "NOT_SUPPORTED") return verdictLabels.NOT_SUPPORTED;
  if (progress.verdict === "VERIFIED_FIX") return "Fixed and tested";
  if (installOnlyPassed(progress)) return "Install works";
  if (progress.verdict === "PASSED" && progress.setupSelection) return "Selected commands passed";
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
  const successEvidenceMissing = (progress.verdict === "PASSED" && !recordedPass(progress.baseline))
    || (progress.verdict === "VERIFIED_FIX" && !recordedVerifiedFix(progress));

  useEffect(() => {
    if (initial.phase === "COMPLETE") return;

    const controller = new AbortController();
    const { signal } = controller;
    let cursor = initial.nextCursor;
    let timer: number;
    let advanceFailed = false;

    function schedulePoll() {
      timer = window.setTimeout(() => {
        void poll();
      }, pollInterval);
    }

    async function poll() {
      if (cancelling.current) {
        schedulePoll();
        return;
      }
      if (!polling.current) {
        polling.current = fetch(`${endpoint}/progress`, { method: "POST", signal })
          .then((response) => { advanceFailed = !response.ok; })
          .catch(() => { advanceFailed = true; })
          .finally(() => { polling.current = null; });
      }
      try {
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
        setReconnecting(next.phase !== "COMPLETE" && advanceFailed);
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
        <p>This setup check may have expired. Check the link, start a new check, or open a saved example.</p>
        <Link className="button primary" href="/examples">View example reports</Link>
      </>
    );
  }

  const verified = !active && progress.verdict === "VERIFIED_FIX" && !successEvidenceMissing;
  const failure = firstFailure(progress.verification) ?? firstFailure(progress.baseline);
  const showNotice = !verified && progress.message && progress.message !== failure?.message;

  return (
    <CheckWorkspace
      progress={progress}
      finishedLabel={!active ? successEvidenceMissing ? "Check complete" : runStatus(progress) : undefined}
      action={active
        ? <button className="button secondary" type="button" onClick={cancel} disabled={cancelState === "pending" || cancelState === "requested"}>{cancelState === "pending" ? "Stopping…" : "Stop check"}</button>
        : <>{progress.reportUrl && <Link className="button primary" href={progress.reportUrl} prefetch={false}>See the result</Link>}<Link className="button secondary" href={`/?repositoryUrl=${encodeURIComponent(progress.repositoryUrl)}`}>Run again</Link></>}
      notice={<>
        {successEvidenceMissing ? <p className="check-banner">Some setup evidence is unavailable. Open the report to see what was saved.</p>
          : showNotice && <p className="check-banner">{checkMessage(progress.message)}</p>}
        {!active && progress.verdict === "NOT_SUPPORTED" && <p className="check-banner"><Link href="/support">See which setups MistClone can check.</Link></p>}
        {active && reconnecting && <p className="check-banner" role="status">Reconnecting. Keep this page open while MistClone tries again.</p>}
        {active && cancelState === "requested" && <p className="check-banner" role="status">Cancellation requested.</p>}
        {active && cancelState === "failed" && <p className="check-banner" role="alert">MistClone couldn’t confirm the check stopped. Select Stop check again to retry.</p>}
      </>}
    />
  );
}
