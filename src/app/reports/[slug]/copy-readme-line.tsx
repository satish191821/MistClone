"use client";

import { useState } from "react";

type CopyProps = { line: string; all?: boolean; reportLink?: false } | { reportLink: true; line?: never; all?: never };

export function CopyReadmeLine({ line, all, reportLink }: CopyProps) {
  const [message, setMessage] = useState("");

  async function copyLine() {
    try {
      await navigator.clipboard.writeText(reportLink ? window.location.href : line);
      setMessage(reportLink ? "Report link copied." : all ? "Commands copied." : "Line copied.");
    } catch {
      setMessage(reportLink ? "Copy the report URL from your address bar." : all ? "Select the commands to copy them." : "Select the line to copy it.");
    }
  }

  return (
    <div className="readme-fix-actions">
      <button type="button" className="button primary" onClick={copyLine}>{reportLink ? "Copy report link" : all ? "Copy all" : "Copy line"}</button>
      <span className="readme-fix-feedback" role="status">{message}</span>
    </div>
  );
}
