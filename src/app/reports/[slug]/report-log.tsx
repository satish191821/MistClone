"use client";

import Link from "next/link";
import { useState } from "react";
import type { LogEntry } from "../../../lib/check-display";
import { SetupLog } from "../../setup-log";

export function ReportLog({ entries, retry }: { entries: LogEntry[]; retry: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="result-actions">
        <button className="button secondary" type="button" aria-expanded={open} aria-controls="report-log"
          onClick={() => setOpen(!open)}>{open ? "Hide full log" : "Full log"}</button>
        <Link className="button secondary" href={retry}>Run it again</Link>
      </div>
      <div id="report-log" hidden={!open}>
        <SetupLog entries={entries} />
      </div>
    </>
  );
}
