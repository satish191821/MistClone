"use client";

import { useState } from "react";

export function CopyReadmeLine({ line, all = false }: { line: string; all?: boolean }) {
  const [message, setMessage] = useState("");

  async function copyLine() {
    try {
      await navigator.clipboard.writeText(line);
      setMessage(all ? "Commands copied." : "Line copied.");
    } catch {
      setMessage(all ? "Copy unavailable. Select the commands to copy them." : "Copy unavailable. Select the line to copy it.");
    }
  }

  return (
    <div className="readme-fix-actions">
      <button type="button" className="button primary" onClick={copyLine}>{all ? "Copy all" : "Copy line"}</button>
      <span className="readme-fix-feedback" role="status">{message}</span>
    </div>
  );
}
