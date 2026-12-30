"use client";

import { useEffect, useRef, useState } from "react";
import type { LogEntry } from "../lib/check-display";

function clockTime(value: string | null) {
  return value?.match(/T(\d\d:\d\d:\d\d)/)?.[1] ?? "";
}

function TerminalText({ text }: { text: string }) {
  return text.split(/(^[>$][ \t]+[^\n]*)/m).map((line, lineIndex) => {
    if (lineIndex % 2 === 0) return line;
    return line.split(/(^\$|(?<!\S)(?:npm|node)(?=\s|$)|(?<!\S)--?[\w][\w-]*(?=[=\s]|$))/g).map((part, tokenIndex) => {
      if (tokenIndex % 2 === 0) return part;
      const token = part === "$" ? "prompt" : part.startsWith("-") ? "option" : "program";
      return <span className={`setup-log-${token}`} key={`${lineIndex}-${tokenIndex}`}>{part}</span>;
    });
  });
}

export function SetupLog({ entries, live = false, active = false }: { entries: LogEntry[]; live?: boolean; active?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const viewport = useRef<HTMLDivElement>(null);
  const follow = useRef(true);

  useEffect(() => {
    const panel = viewport.current;
    if (live && panel && follow.current) panel.scrollTop = panel.scrollHeight;
  }, [entries, live]);

  async function copy() {
    const text = entries.map((entry) => [clockTime(entry.time), entry.text].filter(Boolean).join("  ")).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Log copied.");
    } catch {
      setFeedback("Select the log to copy it.");
    }
  }

  return (
    <section className="setup-log" aria-labelledby="setup-log-title">
      <header className="setup-panel-heading">
        <h2 id="setup-log-title">{live ? "Live log" : "Run log"}</h2>
        <span role="status">{feedback}</span>
        <button type="button" className="setup-copy-log" disabled={!entries.length} onClick={copy}>Copy log</button>
      </header>
      <div className="setup-log-output" ref={viewport} role={live ? "log" : "region"}
        aria-labelledby="setup-log-title" tabIndex={0} onScroll={(event) => {
          const panel = event.currentTarget;
          follow.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 24;
        }}>
        {!entries.length && <p>{active ? "Waiting for sandbox output…" : "No output was saved."}</p>}
        {entries.map((entry) => (
          <div className="setup-log-entry" data-tone={entry.tone} id={`log-${entry.id}`} key={entry.id} tabIndex={-1}>
            {entry.time && <time dateTime={entry.time}>{clockTime(entry.time)}</time>}
            <pre>
              <TerminalText text={entry.text} />
              {live && active && entry.running && <span className="setup-log-cursor" aria-hidden="true" />}
            </pre>
          </div>
        ))}
      </div>
    </section>
  );
}
