"use client";

import { useEffect, useRef, useState } from "react";
import { CommandText } from "./command-text";

type ReadmeView = "change" | "fixed";

export function fixedReadmeExcerpt(diff: string) {
  const lines = diff.split("\n");
  const hunk = lines.findIndex((line) => line.startsWith("@@ "));
  if (hunk < 0) return "";

  return lines.slice(hunk + 1)
    .filter((line) => line.startsWith(" ") || line.startsWith("+"))
    .map((line) => line.slice(1))
    .join("\n") + "\n";
}

export function HomeReadmePreview({ diff, id = "home-readme", copyCommand, animate = false }: {
  diff: string;
  id?: string;
  copyCommand?: string;
  animate?: boolean;
}) {
  const [view, setView] = useState<ReadmeView>("change");
  const [copyStatus, setCopyStatus] = useState("");
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [stopped, setStopped] = useState(false);
  const figureRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const figure = figureRef.current;
    if (!animate || !figure || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(figure);
    return () => observer.disconnect();
  }, [animate]);

  useEffect(() => {
    if (!animate || stopped || hovered || !visible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setView((current) => current === "change" ? "fixed" : "change"), view === "change" ? 2_400 : 2_600);
    return () => window.clearTimeout(timer);
  }, [animate, hovered, stopped, view, visible]);
  const showingChange = view === "change";
  const change = copyCommand ? diff.split("\n").slice(3).join("\n") : diff;
  const content = showingChange ? change : fixedReadmeExcerpt(diff);
  const lines = content.split("\n");
  const finalNewline = content.endsWith("\n");
  if (finalNewline) lines.pop();
  const copyLabel = copyCommand ? "Copy fixed command" : showingChange ? "Copy README change" : "Copy fixed README excerpt";
  const contentLabel = showingChange ? copyCommand ? "README change excerpt" : "Exact README diff" : "Fixed README excerpt";

  function selectView(nextView: ReadmeView) {
    setStopped(true);
    setView(nextView);
    setCopyStatus("");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyCommand ?? content);
      setCopyStatus(copyCommand ? "Fixed command copied." : `${contentLabel} copied.`);
    } catch {
      setCopyStatus("Your browser couldn’t copy this text. Select it and copy it manually.");
    }
  }

  return (
    <figure ref={figureRef} className={`home-readme-preview${animate ? " home-readme-animated" : ""}`} aria-labelledby={`${id}-caption`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onClick={() => setStopped(true)} data-paused={hovered || !visible || stopped ? "true" : undefined}>
      <figcaption id={`${id}-caption`}>
        <span className="file-icon" aria-hidden="true">≡</span>
        <strong>README.md</strong>
        <span>{showingChange ? copyCommand ? "Change excerpt" : "Exact diff" : "Fixed excerpt"}</span>
      </figcaption>
      <div className="home-readme-toolbar">
        <fieldset className="home-readme-views">
          <legend className="visually-hidden">README preview</legend>
          <input className="visually-hidden" type="radio" id={`${id}-change`} name={`${id}-view`} checked={showingChange} onChange={() => selectView("change")} aria-controls={`${id}-code`} />
          <label htmlFor={`${id}-change`}>Change</label>
          <input className="visually-hidden" type="radio" id={`${id}-fixed`} name={`${id}-view`} checked={!showingChange} onChange={() => selectView("fixed")} aria-controls={`${id}-code`} />
          <label htmlFor={`${id}-fixed`}>Fixed README</label>
        </fieldset>
      </div>
      <pre className="terminal-diff" id={`${id}-code`} aria-label={contentLabel}>
        <code>{lines.map((line, index) => {
          const tone = showingChange && (copyCommand || index >= 3) && (line.startsWith("-") ? "tone-broken" : line.startsWith("+") ? "tone-fix" : undefined);
          return <span className={tone || undefined} key={index}><CommandText command={line} highlightRun />{finalNewline || index < lines.length - 1 ? "\n" : ""}</span>;
        })}</code>
      </pre>
      <div className="home-readme-status">
        {animate && !showingChange && <span className="stamp home-readme-stamp">Verified fix</span>}
        <p role="status">{copyStatus}</p>
        <button className="home-readme-copy" type="button" onClick={copy} aria-label={copyLabel}>{copyCommand ? "Copy fix" : "Copy"}</button>
      </div>
    </figure>
  );
}
