"use client";

import { useState } from "react";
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

export function HomeReadmePreview({ diff, id = "home-readme", copyCommand, githubReadmeUrl }: {
  diff: string;
  id?: string;
  copyCommand?: string;
  githubReadmeUrl?: string;
}) {
  const [view, setView] = useState<ReadmeView>("change");
  const [copyStatus, setCopyStatus] = useState("");
  const showingChange = view === "change";
  const change = copyCommand ? diff.split("\n").slice(3).join("\n") : diff;
  const content = showingChange ? change : fixedReadmeExcerpt(diff);
  const lines = content.split("\n");
  const finalNewline = content.endsWith("\n");
  if (finalNewline) lines.pop();
  const copyLabel = copyCommand ? "Copy fixed command" : showingChange ? "Copy README change" : "Copy fixed README excerpt";
  const contentLabel = showingChange ? copyCommand ? "README change excerpt" : "Exact README diff" : "Fixed README excerpt";

  function selectView(nextView: ReadmeView) {
    setView(nextView);
    setCopyStatus("");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyCommand ?? content);
      setCopyStatus(copyCommand ? "Fixed command copied." : `${contentLabel} copied.`);
    } catch {
      setCopyStatus("Copy unavailable. Select the text to copy it.");
    }
  }

  return (
    <figure className="home-readme-preview" aria-labelledby={`${id}-caption`}>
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
        <div className="home-readme-actions">
          <button className="home-readme-copy" type="button" onClick={copy} aria-label={copyLabel}>{copyCommand ? "Copy command" : "Copy"}</button>
          {githubReadmeUrl && <a className="home-readme-copy" href={githubReadmeUrl} target="_blank" rel="noopener noreferrer">Edit README on GitHub <span aria-hidden="true">↗</span></a>}
        </div>
      </div>
      {githubReadmeUrl && <p className="home-readme-github-note">Opens the current GitHub README in a new tab. It may have changed since this check.</p>}
      <pre id={`${id}-code`} aria-label={contentLabel}>
        <code>{lines.map((line, index) => {
          const tone = showingChange && (copyCommand || index >= 3) && (line.startsWith("-") ? "tone-broken" : line.startsWith("+") ? "tone-fix" : undefined);
          return <span className={tone || undefined} key={index}><CommandText command={line} />{finalNewline || index < lines.length - 1 ? "\n" : ""}</span>;
        })}</code>
      </pre>
      <p className="home-readme-status" role="status">{copyStatus}</p>
    </figure>
  );
}
