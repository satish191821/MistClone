"use client";

import { useState } from "react";

export function CopyReadmeLine({ line }: { line: string }) {
  const [message, setMessage] = useState("");

  async function copyLine() {
    try {
      await navigator.clipboard.writeText(line);
      setMessage("Line copied.");
    } catch {
      setMessage("Copy unavailable. Select the line to copy it.");
    }
  }

  return (
    <div className="readme-fix-actions">
      <button type="button" className="button primary" onClick={copyLine}>Copy new line</button>
      <span className="readme-fix-feedback" role="status">{message}</span>
    </div>
  );
}
