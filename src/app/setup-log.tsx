"use client";

import { useEffect, useRef, useState } from "react";
import type { LogEntry } from "../lib/check-display";

export function logClockTime(value: string | null, formatter?: Intl.DateTimeFormat) {
  if (!value) return "";
  const time = new Date(value);
  if (!Number.isFinite(time.getTime())) return "";
  return formatter ? formatter.format(time) : time.toISOString().slice(11, 19);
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

export function SetupLog({ entries, live = false, active = false, paused = false, autoFollow = true, stageId, onInspect }: {
  entries: LogEntry[];
  live?: boolean;
  active?: boolean;
  paused?: boolean;
  autoFollow?: boolean;
  stageId?: string;
  onInspect?: () => void;
}) {
  const [feedback, setFeedback] = useState("");
  const [clock, setClock] = useState<Intl.DateTimeFormat>();
  const viewport = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const previousView = useRef<{ active: boolean; autoFollow: boolean; stageId?: string } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setClock(new Intl.DateTimeFormat(undefined, {
        hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
      }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const panel = viewport.current;
    const previous = previousView.current;
    previousView.current = { active, autoFollow, stageId };
    if (!live || !panel || paused) return;
    const finished = !active && (previous === null || previous.active);
    const resume = !previous?.autoFollow || previous.stageId !== stageId;
    if (finished || (active && autoFollow && (resume || follow.current))) panel.scrollTop = panel.scrollHeight;
  }, [entries, live, active, paused, autoFollow, stageId]);

  async function copy() {
    const text = entries.map((entry) => [logClockTime(entry.time, clock), entry.text].filter(Boolean).join("  ")).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Log copied.");
    } catch {
      setFeedback("Select the log to copy it.");
    }
  }

  return (
    <section className="setup-log" aria-labelledby="setup-log-title" onClick={onInspect} onPointerDown={onInspect} onWheel={onInspect}
      onKeyDown={(event) => { if (event.key !== "Tab" && event.key !== "Escape") onInspect?.(); }}>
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
            {entry.time && <time dateTime={entry.time} title={clock?.resolvedOptions().timeZone ?? "UTC"}>{logClockTime(entry.time, clock)}</time>}
            <pre>
              {entry.tone === "output" ? entry.text : <TerminalText text={entry.text} />}
              {live && active && entry.running && <span className="setup-log-cursor" aria-hidden="true" />}
            </pre>
          </div>
        ))}
      </div>
    </section>
  );
}
