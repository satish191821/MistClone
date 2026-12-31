import { normalizeRepositoryUrl } from "../presentation";
import { summarizeLockfile } from "../install-summary";
import type { PrecheckItem } from "../repository-precheck";
import type { ModelUsage, SetupOmission, SetupSelection } from "../types";
import { sanitizeText } from "./run-evidence";

const metadataLimit = 512 * 1024;
const readmeLimit = 128 * 1024;
const archiveLimit = 16 * 1024 * 1024;
const upstreamTimeoutMs = 20_000;
const fullSha = /^[0-9a-f]{40}$/;

export class UnsupportedRepositoryError extends Error {
  constructor(message: string, readonly commitSha?: string) {
    super(message);
    this.name = "UnsupportedRepositoryError";
  }
}

type SetupStep = {
  command: string;
  readmeLines: [number, number];
  cwd: string;
  kind: "COMMAND" | "HTTP_READINESS";
  readinessEndpoint: string | null;
};

export type PreparedRepository = {
  sha: string;
  archive: Buffer;
  steps: SetupStep[];
  allowUnlabeledSetup?: boolean;
  readmeEdit?: { path: string; original: string; amended: string };
};
export type SetupClassifier = (readme: string) => Promise<boolean>;
export type RepositoryPin = {
  sha: string | null;
  setupSelection?: SetupSelection | null;
  onPinned: (sha: string) => Promise<void>;
};

export function normalizePublicRepositoryUrl(input: string): string | null {
  const normalized = normalizeRepositoryUrl(input)?.toLowerCase();
  return normalized && !normalized.endsWith(".git") ? normalized : null;
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

async function readBounded(response: Response, limit: number, signal: AbortSignal) {
  const body = response.body;
  if (!body) throw new Error("GitHub returned an empty response.");
  const reader = body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  const chunks: Uint8Array[] = [];
  let size = 0;

  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    const length = response.headers.get("content-length");
    if (length !== null && Number(length) > limit) return null;

    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) return null;
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

type Section = "setup" | "ignored" | "unknown";
type Fence = { language: string; start: number; section: Section; lines: string[] };
const setupHeading = /^(?:(?:local|project|application|app)\s+)?(?:quick\s*start|getting started|set[ -]?up|setting up|prerequisites|install(?:ation|ing)?|build(?:ing)?|run(?:ning)?|(?:local )?development|(?:linux|ubuntu)(?: setup)?)\b/i;
const ignoredHeading = /^(?:usage examples?|(?:api|cli)(?: reference)?|(?:configuration )?examples?|tests?|testing|benchmark\w*|deployment|deploy(?:ing)?|production|contribut\w+|licen[cs]e|support|troubleshoot\w*|faq|optional|windows|macos)\b/i;
const shellLanguage = /^(?:sh|bash|shell|zsh|shell-session|console|terminal)$/i;
const outputLanguage = /^(?:output|log)$/i;

function headingLabel(title: string) {
  return title
    .replace(/^<a\s+(?:id|name)=(["'])[\w.:/-]+\1\s*>\s*<\/a>\s*/i, "")
    .replace(/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+/u, "");
}

function scanReadme(readme: string, allowUnlabeledSetup: boolean, selection = false) {
  const lines = readme.split(/\r\n?|\n/);
  if (lines.some(line => line.length > 8192)) throw new Error("The pinned README contains an overlong line.");
  const headings: { level: number; section: Section }[] = [];
  const fences: Fence[] = [];
  const prose: { line: number; text: string; section: Section }[] = [];
  let active: { marker: string; language: string; start: number; section: Section } | null = null;
  let inComment = false;
  let sawHeading = false;

  for (const [index, line] of lines.entries()) {
    if (active) {
      const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (closing && closing[1][0] === active.marker[0] && closing[1].length >= active.marker.length) {
        fences.push({ ...active, lines: lines.slice(active.start, index) });
        active = null;
      }
      continue;
    }

    const uncommented = line.replace(/<!--.*?-->/g, "");
    if (inComment || uncommented.includes("<!--")) {
      inComment = !uncommented.includes("-->");
      continue;
    }

    const heading = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(uncommented);
    const underlined = index > 0 && /^ {0,3}(?:=+|-{3,})\s*$/.test(line) && prose.at(-1)?.line === index;
    if (heading || underlined) {
      const level = heading?.[1].length ?? (line.trimStart().startsWith("=") ? 1 : 2);
      const title = (heading?.[2] ?? prose.pop()?.text ?? "").trim().replace(/\s+#+$/, "");
      const label = headingLabel(title);
      while (headings.length && headings.at(-1)!.level >= level) headings.pop();
      const parent = headings.at(-1)?.section ?? "unknown";
      const isDocumentTitle = level === 1 && !sawHeading;
      const section = parent === "ignored" || (!isDocumentTitle && ignoredHeading.test(label))
        ? "ignored"
        : setupHeading.test(label) ? "setup" : parent;
      headings.push({ level, section });
      sawHeading = true;
      if (section === "setup" || selection) prose.push({ line: index + 1, text: selection ? "## " + title : title, section });
      continue;
    }

    const section = headings.at(-1)?.section ?? "unknown";
    const applicable = section === "setup" || (allowUnlabeledSetup && section === "unknown");
    const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(uncommented);
    const nested = /^(?:[ \t]{4,}|[ \t]*(?:>|[-+*][ \t]+|\d+[.)][ \t]+))[ \t]*(?:`{3,}|~{3,})/.test(uncommented);
    if (!selection && nested && section === "unknown" && !allowUnlabeledSetup) {
      throw new UnclearSetupError("The README contains a nested fence under an unrecognized heading.");
    }
    if (!selection && applicable && nested) throw new Error("An applicable README fence is nested in a list or quotation.");
    if (opening) {
      const [, marker, info] = opening;
      if (marker[0] === "`" && info.includes("`")) {
        if (applicable || section === "unknown") throw new Error("An applicable README fence has an invalid info string.");
        continue;
      }
      active = { marker, language: info.trim().split(/\s/, 1)[0], start: index + 1, section };
    } else if (uncommented.trim()) {
      prose.push({ line: index + 1, text: uncommented, section });
    }
  }

  if (!selection && active && active.section !== "ignored") throw new Error("An applicable README fence is not closed.");
  return { fences, prose };
}

// Accept literal shell words, newlines, &&, and grouping. Shell expansion and other
// control flow can conceal prompts, alternate paths, or shell state between steps.
function shellTokens(command: string) {
  const lexer = /[ \t]+|\\\n|\n|&&|[()]|#[^\n]*|(?:[a-z\d_./:@=,+%*?~#-]|'[^'\n]*'|"[^"\n$`\\]*")+/giy;
  const tokens: string[] = [];
  let depth = 0;
  let position = 0;

  while (position < command.length) {
    lexer.lastIndex = position;
    const match = lexer.exec(command);
    if (!match) throw new Error("A required setup command uses unsupported shell syntax.");
    position = lexer.lastIndex;
    const token = match[0];
    if (token.startsWith("#") || token === "\\\n" || /^[ \t]+$/.test(token)) continue;
    if (token === "(") depth++;
    if (token === ")") depth--;
    if (depth < 0) throw new Error("A required setup command has an unmatched subshell.");
    tokens.push(token);
  }

  return { tokens, depth };
}

const localCommand = /^(?:node|cp|mkdir|mv|rm|touch|echo|printf|cat|chmod|ln|test|pwd|true|false|sed|grep|head|curl|wget)$/;
const npmAction = /^(?:ci|install|i|run|run-script|start|test|build|rebuild)$/;
const readinessScript = /^(?:dev|start|serve|server|preview)(?::[\w-]+)?$/;
const sensitiveAssignment = /\b[\w-]*(?:token|secret|password|api[_-]?key)[\w-]*=/i;
const interactiveFlag = /^(?:--interactive$|--ask-password$|--(?:proxy-|http-)?(?:user|password|user-password)(?:=|$)|--prompt$)/;
class SetupRequirementError extends Error {
  constructor(readonly requirement: "credentials" | "npm", message: string) {
    super(message);
  }
}

function nextDirectory(cwd: string, path: string | undefined, argc: number) {
  if (argc !== 1 || !path || !/^[\w.][\w./-]*$/.test(path) || path.split("/").some(part => part === "..")) {
    throw new Error("A required cd command does not name a literal checkout directory.");
  }
  return [cwd, ...path.split("/")].filter(part => part && part !== ".").join("/") || ".";
}

function analyzeCommand(tokens: string[], startingDirectory: string) {
  const directories = [startingDirectory];
  let args: string[] = [];
  let install = false;
  let readiness = false;
  let commands = 0;

  function finishCommand() {
    if (!args.length) return;
    const [program, action, script] = args;
    commands++;

    if (args.some(arg => sensitiveAssignment.test(arg) || interactiveFlag.test(arg) || /^(?:proxy-)?authorization:/i.test(arg))
      || (program === "node" && (!action || args.includes("-i")))
      || (program === "curl" && args.slice(1).some(arg => /^-[uU]/.test(arg)))) {
      throw new SetupRequirementError("credentials", "A required setup command prompts for input or uses a credential.");
    }
    const packageTool = program === "corepack" || program === "npx" ? action : program;
    if (/^(?:pnpm|yarn|bun)(?:@|$)/.test(packageTool)) {
      throw new SetupRequirementError("npm", "The README setup requires a package manager other than npm.");
    }
    if (program === "cd") {
      directories[directories.length - 1] = nextDirectory(directories.at(-1)!, action, args.length - 1);
    } else if (program === "npm" && npmAction.test(action)) {
      const installing = /^(?:ci|i|install)$/.test(action);
      if ((installing && args.slice(2).some(arg =>
        !arg.startsWith("--") || /^--(?:global|prefix|workspace|workspaces)(?:=|$)/.test(arg))
        || /^(?:run|run-script)$/.test(action) && nonSetupScript.test(script))) {
        throw new Error("An npm command is outside the supported setup.");
      }
      install ||= installing && directories.at(-1) === ".";
      readiness ||= action === "start" || (/^run(?:-script)?$/.test(action) && readinessScript.test(script));
    } else if (!localCommand.test(program)) {
      throw new Error("A required setup command uses an unsupported program or npm action.");
    } else if (program === "node" && /(?:^|\/)(?:app|webserver|server)(?:\.[cm]?js)?$/.test(action)) {
      readiness = true;
    }
    args = [];
  }

  for (const token of tokens) {
    if (token === "(" || token === ")" || token === "&&" || token === "\n") {
      finishCommand();
      if (token === "(") directories.push(directories.at(-1)!);
      if (token === ")") directories.pop();
    } else {
      args.push(token.replace(/'([^']*)'|"([^"]*)"/g, (_quoted, single, double) => single ?? double));
    }
  }
  finishCommand();
  if (readiness && (commands !== 1 || tokens.includes("("))) {
    throw new Error("The final server must have its own setup command.");
  }
  return { cwd: directories[0], install, readiness, commands };
}

class UnclearSetupError extends Error {}

function withoutComment(line: string) {
  const words = /'[^']*'|"[^"]*"|(^|[ \t])#|[^'" \t]+|[ \t]+?/g;
  for (const match of line.matchAll(words)) {
    if (match[1] !== undefined) return line.slice(0, match.index).trimEnd();
  }
  return line;
}

function loopbackEndpoints(text: string[]) {
  return [...new Set(text.flatMap(line => line.match(/http:\/\/[^\s`<>()\[\]"'*]+/g) ?? [])
    .map(endpoint => endpoint.replace(/[.,:]+$/, ""))
    .filter(endpoint => {
      const match = /^http:\/\/(?:localhost|127\.0\.0\.1):([0-9]{1,5})(?:\/[a-z0-9._~/-]*)?$/i.exec(endpoint);
      return match !== null && Number(match[1]) > 0 && Number(match[1]) <= 65535;
    }))];
}

export function readSteps(readme: string, allowUnlabeledSetup = false): SetupStep[] {
  const { fences, prose } = scanReadme(readme, allowUnlabeledSetup);
  const ambiguity = /\b(?:alternativ(?:e|ely|es)|choose|either|one of|or\s+(?:run|npm|yarn|pnpm|bun|use|install)|if\s+you\s+(?:prefer|use|are using))\b/i;
  const credentials = /\b(?:(?:api|access|secret|private|ssh)[ _-]keys?|access[ _-]tokens?|credentials|passwords?|sign in|log in)\b/i;
  const inlineRequiredCommand = /`(?:npm\s+(?:ci|install|i|run|start)\b|cd\s+[^`]+)[^`]*`/i;
  const unfencedCommand = /^\s*(?:\$\s+)?(?:npm|cd|npx|yarn|pnpm|bun)\s/;
  const setupProse = prose.filter(({ section }) => section === "setup" || (allowUnlabeledSetup && section === "unknown"));
  if (setupProse.some(({ text }) => credentials.test(text))) {
    throw new SetupRequirementError("credentials", "README setup requires credentials.");
  }
  if (setupProse.some(({ text }) => ambiguity.test(text) || inlineRequiredCommand.test(text) || unfencedCommand.test(text))) {
    throw new Error("README setup includes alternatives, credentials, or commands outside shell fences.");
  }

  const steps: SetupStep[] = [];
  let cwd = ".";
  let install = false;

  for (const fence of fences) {
    if (!fence.lines.some(line => line.trim()) || fence.section === "ignored" || outputLanguage.test(fence.language)) continue;
    const looksLikeShell = fence.lines.some(line => {
      const program = /^\s*(?:\$\s+)?(?:\(\s*)?([\w-]+)(?:\s|$)/.exec(line)?.[1] ?? "";
      return unfencedCommand.test(line) || localCommand.test(program);
    });
    if (fence.section === "unknown" && fence.language && !shellLanguage.test(fence.language) && !looksLikeShell) continue;
    if (fence.section === "unknown" && shellLanguage.test(fence.language) && !allowUnlabeledSetup) {
      throw new UnclearSetupError("The README contains a shell fence under an unrecognized heading.");
    }
    if (!shellLanguage.test(fence.language) || (fence.section !== "setup" && !allowUnlabeledSetup)) {
      throw new Error("The README contains a fence whose role in the required setup is unclear.");
    }

    let first = 0;
    let pending: string[] = [];
    for (const [index, line] of fence.lines.entries()) {
      if (!pending.length) {
        if (!line.trim() || /^\s*#/.test(line)) continue;
        first = fence.start + index + 1;
      }
      pending.push(line);
      const command = pending.join("\n");
      const analyzedCommand = pending.map(withoutComment).join("\n");
      if (command.length > 4096) throw new Error("A required setup command is too long.");
      if (withoutComment(line).endsWith("\\")) {
        if (!/[ \t]\\$/.test(withoutComment(line))) throw new Error("A required setup command has an unsupported line continuation.");
        continue;
      }
      const { tokens, depth } = shellTokens(analyzedCommand);
      if (depth || tokens.findLast(token => token !== "\n") === "&&") continue;

      const analyzed = analyzeCommand(tokens, cwd);
      if (!analyzed.commands) throw new Error("A required shell group has no setup commands.");
      steps.push({
        command,
        readmeLines: [first, fence.start + index + 1],
        cwd,
        kind: analyzed.readiness ? "HTTP_READINESS" : "COMMAND",
        readinessEndpoint: null,
      });
      if (steps.length > 40) throw new Error("The required setup has too many commands.");
      cwd = analyzed.cwd;
      install ||= analyzed.install;
      pending = [];
    }
    if (pending.length) throw new Error("A required setup command is unfinished.");
  }

  if (!install) throw new Error("The README needs a fenced root npm install in a clearly labeled setup section.");
  if (steps.slice(0, -1).some(step => step.kind === "HTTP_READINESS")) {
    throw new Error("A documented server must be the last required setup command.");
  }
  const final = steps.at(-1)!;
  if (final.kind === "HTTP_READINESS") {
    const previousEnd = steps.at(-2)?.readmeLines[1] ?? 0;
    const inline = readme.split(/\r\n?|\n/)[final.readmeLines[0] - 1];
    const endpoints = loopbackEndpoints([inline.slice(withoutComment(inline).length), ...prose.filter(({ line, section }) =>
      (section === "setup" || (allowUnlabeledSetup && section === "unknown")) && line > previousEnd)
      .map(({ text }) => text)]);
    if (endpoints.length > 1) throw new Error("The README documents more than one possible final readiness endpoint.");
    final.readinessEndpoint = endpoints[0] ?? null;
  }
  return steps;
}

type Candidate = { lines: [number, number]; source: string; command: string; fence: Fence };
export type SelectionInput = {
  commands: { line: number; end: number; text: string }[];
  context: { line: number; text: string }[];
  scripts: Record<string, string>;
};
export type SetupSelector = (input: SelectionInput, signal: AbortSignal) => Promise<{ answer: unknown; usage: ModelUsage | null }>;
export class SetupSelectionUnavailable extends Error {}

const modelOmissions = ["optional", "deployment", "credentials", "alternative", "checkout", "example", "outside_setup"] as const;
const npmInstall = /(?:^|&&)\s*\(?\s*npm[ \t]+(?:ci|i|install)(?=\s|$)/m;
const alternateInstall = /^\s*(?:yarn(?:[ \t]+(?:install|add))?|pnpm[ \t]+(?:i|install|add)|bun[ \t]+install)(?=\s|$)/m;
const shellProgram = /^(?:git|npm|npx|pnpm|yarn|bun|corepack|cd|docker(?:-compose)?|export|sudo|make|bash|sh|fly(?:ctl)?|apt(?:-get)?|mongod|psql|redis-server|kill|pkill|open|env|node|nvm|volta|pip|python\d*|php|composer|serve|gulp|curl|wget|\.\/[^\s]+)(?:\s|$)/;
const databaseProse = /\b(?:database|postgres(?:ql)?|mongodb|mysql|redis)\b/i;
const nonSetupScript = /^(?:deploy|publish|release|debug)(?:[:_-]|$)/i;
const credentialsNeeded = /\b(?:add|enter|provide|set|supply) your [^.!]{0,100}\b(?:credentials|(?:api |access )keys?|passwords?)\b/i;

function selectionSource(readme: string) {
  const { fences, prose } = scanReadme(readme, false, true);
  const candidates: Candidate[] = [];
  for (const fence of fences) {
    const shell = shellLanguage.test(fence.language) || /^(?:|plain(?:text)?|text)$/i.test(fence.language);
    if (!shell) continue;
    let first = 0;
    let pending: string[] = [];
    for (const [index, line] of fence.lines.entries()) {
      const command = withoutComment(line.replace(/^(\s*)\$ /, "$1"));
      if (!pending.length) {
        const program = /^\s*\(?\s*([\w./-]+)(?=\s|$)/.exec(command)?.[1] ?? "";
        if (!command.trim() || (!shellLanguage.test(fence.language) && !shellProgram.test(command.trim()) && !localCommand.test(program))) continue;
        first = index;
      }
      pending.push(command);
      const body = pending.join("\n");
      if (/[\\|&]$/.test(command.trimEnd()) && !/['"]$/.test(command.trimEnd())) continue;
      try {
        if (shellTokens(body).depth) continue;
      } catch {
        // Keep unsupported syntax as a candidate so the omission can be explained.
      }
      candidates.push({
        lines: [fence.start + first + 1, fence.start + index + 1],
        source: fence.lines.slice(first, index + 1).join("\n"),
        command: body, fence,
      });
      pending = [];
    }
    if (pending.length) candidates.push({
      lines: [fence.start + first + 1, fence.start + fence.lines.length],
      source: fence.lines.slice(first).join("\n"), command: pending.join("\n"), fence,
    });
  }
  return { candidates, prose };
}

type SelectionSource = ReturnType<typeof selectionSource>;
type Chosen = { steps: SetupStep[]; selection: SetupSelection };

function addressesFor(candidate: Candidate, source: SelectionSource) {
  const position = source.candidates.indexOf(candidate);
  const previous = source.candidates[position - 1]?.lines[1] ?? 0;
  const next = source.candidates[position + 1]?.lines[0] ?? Infinity;
  const inline = candidate.source.split("\n").map(line => line.slice(withoutComment(line).length));
  const prose = source.prose.filter(({ line }) => line > previous && line < next);
  const before = prose.filter(({ line }) => line < candidate.lines[0]);
  const after = prose.filter(({ line }) => line > candidate.lines[1]);
  const untilHeading = after.findIndex(({ text }) => text.startsWith("## "));
  const nearby = untilHeading === -1 ? after : after.slice(0, untilHeading);
  const direct = loopbackEndpoints([...inline, ...nearby.map(({ text }) => text)]);
  return direct.length ? direct : loopbackEndpoints(before.slice(-4).map(({ text }) => text));
}

function selectedSteps(source: SelectionSource, picked: number[], reasons: Map<number, SetupOmission>, server: number | null, scripts: SelectionInput["scripts"]): Chosen {
  const candidates = new Map(source.candidates.map(candidate => [candidate.lines[0], candidate]));
  const selected = new Map<number, SetupStep>();
  let cwd = ".";
  let install = false;
  let previous = 0;
  if (!picked.length || picked.length > 40) throw new Error("Invalid setup selection.");
  const first = picked[0];
  const last = picked.at(-1)!;
  if (source.prose.some(({ line, text }) => line > first && line < last && credentialsNeeded.test(text)
      && !/\b(?:optional|if you|only (?:needed|required) for)\b/i.test(text))) {
    throw new SetupRequirementError("credentials", "The local setup requires credentials.");
  }
  if (picked.length === 1 && source.prose.some(({ line, text }) => line > last && line <= last + 10
      && /\bto (?:start|launch|run) (?:the |this )?(?:server|app|service)\b[^\n]*`npm /i.test(text))) {
    throw new Error("The documented way to try the setup is outside a code block.");
  }
  for (const id of picked) {
    const candidate = candidates.get(id);
    if (!candidate || id <= previous || reasons.has(id)) throw new Error("Invalid setup selection.");
    previous = id;
    const { command, lines } = candidate;
    if (command.length > 4096 || command.split("\n").some(line => line.endsWith("\\") && !/[ \t]\\$/.test(line))) {
      throw new Error("A selected command is too long or has an unsupported continuation.");
    }
    const { tokens, depth } = shellTokens(command);
    if (depth || command.endsWith("\\") || tokens.findLast(token => token !== "\n") === "&&") throw new Error("A selected command is unfinished.");
    const analyzed = analyzeCommand(tokens, cwd);
    const script = /^\s*npm\s+(?:(?:run|run-script)\s+([\w:-]+)|(start))\b/.exec(command);
    const name = script?.[1] ?? script?.[2];
    const documentedDirectory = source.prose.filter(({ line }) => line < id && line >= id - 12)
      .map(({ text }) => /\bfrom `([\w.-]+(?:\/[\w.-]+)+)` (?:folder|directory)\b/i.exec(text)?.[1])
      .findLast(Boolean);
    if (!analyzed.commands || (documentedDirectory && cwd !== documentedDirectory && /^\s*npm\s/.test(command))) {
      throw new Error("A selected command is outside the supported setup.");
    }
    const readiness = analyzed.readiness || id === server
      || Boolean(name && /\b(?:nodemon|vite(?:\s+preview)?|next\s+(?:dev|start)|node\s+\S*(?:server|app)\.[cm]?js)\b/.test(scripts[name] ?? "")
        && !/\b(?:vite|next)\s+build\b/.test(scripts[name] ?? ""));
    if (readiness) {
      if (analyzed.commands !== 1 || tokens.includes("(")) throw new Error("The final server must have its own setup command.");
      const endpoints = addressesFor(candidate, source);
      if (endpoints.length !== 1) {
        reasons.set(id, endpoints.length ? "ambiguous_address" : "no_address");
        continue;
      }
      if (id !== picked.at(-1)) throw new Error("A documented server must be the last required setup command.");
      selected.set(id, { command, readmeLines: lines, cwd, kind: "HTTP_READINESS", readinessEndpoint: endpoints[0] });
    } else {
      selected.set(id, { command, readmeLines: lines, cwd, kind: "COMMAND", readinessEndpoint: null });
    }
    install ||= analyzed.install;
    cwd = analyzed.cwd;
  }
  if (!install) throw new Error("The selected setup needs a fenced npm install.");
  const steps = [...selected.values()];
  return { steps, selection: {
    method: "ai", picked: steps.map(step => step.readmeLines),
    commands: source.candidates.filter(candidate => selected.has(candidate.lines[0]))
      .map(({ lines, command }) => ({ lines, command })),
    ...(steps.at(-1)?.kind === "HTTP_READINESS" && { serverLine: steps.at(-1)!.readmeLines[0] }),
    omitted: source.candidates.filter(candidate => !selected.has(candidate.lines[0]))
      .map(({ lines, command }) => ({ lines, command, reason: reasons.get(lines[0]) ?? "outside_setup" })),
  } };
}

function selectionAnswer(answer: unknown, source: SelectionSource) {
  const data = object(answer);
  if (!data || !Array.isArray(data.picked) || !Array.isArray(data.omitted)
      || !["clear", "credentials", "database", "unclear"].includes(String(data.status))) return null;
  const ids = new Set(source.candidates.map(candidate => candidate.lines[0]));
  const isId = (id: unknown): id is number => typeof id === "number" && ids.has(id);
  if (!data.picked.every(isId) || (data.server !== null && (!isId(data.server) || !data.picked.includes(data.server)))) return null;
  const reasons = new Map<number, SetupOmission>();
  for (const group of data.omitted) {
    const entry = object(group);
    const reason = modelOmissions.find(value => value === entry?.reason);
    if (!entry || !reason || !Array.isArray(entry.lines)) continue;
    for (const id of entry.lines) {
      // Omission labels are descriptive. Ignore labels that do not identify an omitted command.
      if (!isId(id) || reasons.has(id) || data.picked.includes(id)) continue;
      reasons.set(id, reason);
    }
  }
  return { status: data.status, picked: data.picked, reasons, server: data.server };
}

function scriptsFrom(manifest: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(object(manifest.scripts) ?? {})
    .filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function repositoryReader(url: string, signal: AbortSignal, request: typeof fetch) {
  const repository = normalizePublicRepositoryUrl(url);
  if (!repository) throw new UnsupportedRepositoryError("Enter a public GitHub repository URL.");
  const path = new URL(repository).pathname;
  const api = `https://api.github.com/repos${path}`;
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(upstreamTimeoutMs)]);
  let projectSizeKiB: number | null = null;

  function unsupported(message: string, commitSha?: string): never {
    throw new UnsupportedRepositoryError(message, commitSha);
  }

  async function download(target: string, accept: string, limit: number, tooLarge: string, missing?: string, commitSha?: string) {
    deadline.throwIfAborted();
    const response = await request(target, {
      headers: { accept },
      redirect: "error",
      cache: "no-store",
      signal: deadline,
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      if (missing && [404, 409, 451].includes(response.status)) unsupported(missing, commitSha);
      throw new Error(`GitHub could not supply repository data (HTTP ${response.status}).`);
    }
    const body = await readBounded(response, limit, deadline);
    if (body === null) unsupported(tooLarge, commitSha);
    return body;
  }

  async function json(target: string, missing?: string, commitSha?: string): Promise<unknown> {
    const body = await download(target, "application/vnd.github+json", metadataLimit,
      "Repository metadata exceeds the supported size.", missing, commitSha);
    try {
      return JSON.parse(body.toString("utf8")) as unknown;
    } catch {
      throw new Error("GitHub returned invalid repository metadata.");
    }
  }

  async function resolvePin(pin?: RepositoryPin) {
    const metadata = object(await json(api, "GitHub did not find a public repository at this URL."));
    if (metadata?.private === true || (metadata?.visibility !== undefined && metadata.visibility !== "public")) {
      unsupported("This repository is not public.");
    }
    if (metadata?.private !== false || typeof metadata.default_branch !== "string" || !metadata.default_branch) {
      throw new Error("GitHub did not supply a public repository and default branch.");
    }
    projectSizeKiB = typeof metadata.size === "number" && Number.isSafeInteger(metadata.size) && metadata.size >= 0
      ? metadata.size : null;
    const branchSegments = metadata.default_branch.split("/");
    if (branchSegments.some(segment => !segment || segment === "." || segment === "..")) {
      throw new Error("GitHub returned an invalid default branch.");
    }
    const branch = branchSegments.map(encodeURIComponent).join("/");
    if (pin?.sha != null) {
      if (!fullSha.test(pin.sha)) throw new Error("Invalid pinned repository.");
      return pin.sha;
    }
    const ref = object(await json(`${api}/git/ref/heads/${branch}`, "The public repository has no default branch commit."));
    const commit = object(ref?.object);
    if (commit?.type !== "commit" || typeof commit.sha !== "string" || !fullSha.test(commit.sha)) {
      throw new Error("GitHub did not return a full default branch commit SHA.");
    }
    await pin?.onPinned(commit.sha);
    return commit.sha;
  }

  return {
    resolvePin,
    projectTooLarge: () => projectSizeKiB !== null && projectSizeKiB > archiveLimit / 1024,
    async rootFiles(sha: string) {
      const contents = await json(`${api}/contents?ref=${sha}`, "The pinned project root is unavailable.", sha);
      if (!Array.isArray(contents)) throw new Error("GitHub returned an invalid project root.");
      const files = contents.map(object).filter(entry => entry?.type === "file");
      return new Set(files.map(entry => entry?.name));
    },
    readme: (sha: string) => download(`${api}/readme?ref=${sha}`, "application/vnd.github.raw+json", readmeLimit,
      "The pinned README exceeds the supported size.", "The pinned commit has no README.", sha),
    manifest: (sha: string) => download(`${api}/contents/package.json?ref=${sha}`, "application/vnd.github.raw+json", metadataLimit,
      "The pinned package.json exceeds the supported size.", "The pinned commit has no package.json.", sha),
    archive: (sha: string) => download(`https://codeload.github.com${path}/tar.gz/${sha}`, "application/octet-stream", archiveLimit,
      "The pinned snapshot exceeds the supported download size.", undefined, sha),
  };
}

function hasNpmLockfile(files: Set<unknown>) {
  return files.has("package-lock.json") || files.has("npm-shrinkwrap.json");
}

async function precheckRead<T>(read: Promise<T>) {
  try {
    return await read;
  } catch (error) {
    if (error instanceof UnsupportedRepositoryError) return null;
    throw error;
  }
}

export type CheckedSetup = { sha: string; selection?: SetupSelection; usage?: ModelUsage | null };

export async function precheckRepository(url: string, signal: AbortSignal, request = fetch, select?: SetupSelector):
  Promise<CheckedSetup | { checks: PrecheckItem[]; usage?: ModelUsage | null }> {
  const reader = repositoryReader(url, signal, request);
  const sha = await precheckRead(reader.resolvePin());
  if (!sha) return { checks: [{ passed: false, message: "GitHub couldn’t find a public repository with a commit." }] };
  if (reader.projectTooLarge()) {
    try {
      await reader.archive(sha);
    } catch (error) {
      if (!(error instanceof UnsupportedRepositoryError && error.message === "The pinned snapshot exceeds the supported download size.")) throw error;
      return { checks: [
        { passed: true, message: "Public GitHub repository" },
        { passed: false, message: "This project is too large for a check. Try a smaller repository." },
      ] };
    }
  }

  const [files, readme] = await Promise.all([precheckRead(reader.rootFiles(sha)), precheckRead(reader.readme(sha))]);
  if (!files) return { checks: [
    { passed: true, message: "Public GitHub repository" },
    { passed: false, message: "Couldn’t read the project files." },
  ] };

  let manifest: Record<string, unknown> | undefined;
  const packageFile = files.has("package.json") ? await precheckRead(reader.manifest(sha)) : null;
  if (packageFile) {
    try {
      manifest = object(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(packageFile)));
    } catch {
      // Invalid JSON or text is reported as an unreadable package.json.
    }
  }
  const lockfile = hasNpmLockfile(files);
  const checks: PrecheckItem[] = [
    { passed: true, message: "Public GitHub repository" },
    { passed: !!readme, message: readme ? "README found" : "Add a readable README." },
    { passed: !!manifest, message: manifest ? "package.json found" : "Add a valid package.json at the project root." },
    { passed: lockfile, message: lockfile ? "npm lockfile found" : "Add a package-lock.json or npm-shrinkwrap.json at the project root." },
  ];

  const packageManager = manifest?.packageManager;
  const otherManager = typeof packageManager === "string" && !/^npm(?:@|$)/.test(packageManager);
  if (otherManager) checks.push({ passed: false, message: "This project needs a package manager other than npm." });

  if (!checks.every(({ passed }) => passed) || !readme || !manifest) return { checks };

  let readmeText: string;
  try {
    readmeText = new TextDecoder("utf-8", { fatal: true }).decode(readme);
  } catch {
    return { checks: [...checks, { passed: false, message: "Add a readable UTF-8 README." }] };
  }
  const reject = (message: string, usage?: ModelUsage | null) =>
    ({ checks: [...checks, { passed: false, message }], ...(usage !== undefined && { usage }) });
  const unclear = "MistClone couldn’t find one clear, supported npm setup in the README’s code blocks.";
  let source: SelectionSource;
  try {
    source = selectionSource(readmeText);
  } catch {
    return reject(unclear);
  }
  if (!source.candidates.some(({ command }) => npmInstall.test(command))
      && source.candidates.some(({ command }) => alternateInstall.test(command))) {
    return reject("Use npm for the README setup. MistClone can’t run pnpm, Yarn or Bun.");
  }
  try {
    const steps = readSteps(readmeText);
    if (select && source.prose.some(({ text, section }) => section !== "ignored" && databaseProse.test(text))) {
      throw new UnclearSetupError("The setup may need a database.");
    }
    const final = steps.at(-1);
    if (final?.kind === "HTTP_READINESS" && !final.readinessEndpoint) {
      return { sha, selection: {
        method: "readme", picked: steps.slice(0, -1).map(step => step.readmeLines),
        omitted: [{ lines: final.readmeLines, reason: "no_address" }],
      } };
    }
    return { sha };
  } catch (error) {
    if (!select) {
      return reject(error instanceof SetupRequirementError && error.requirement === "credentials"
        ? "The README setup needs input, a password or a key."
        : "Show one clear Linux setup in shell code blocks under a Setup or Getting Started heading.");
    }
  }
  if (!source.candidates.length) return reject(unclear);
  const scripts = scriptsFrom(manifest);
  // Preserve line IDs while keeping multi-line redaction state across Markdown boundaries.
  const safeLines = sanitizeText(readmeText.replace(/\r\n?/g, "\n")).split("\n");
  const { answer, usage } = await select({
    commands: source.candidates.map(({ lines }) => ({
      line: lines[0], end: lines[1], text: safeLines.slice(lines[0] - 1, lines[1]).join("\n"),
    })),
    context: source.prose.map(({ line, text }) => ({
      line, text: safeLines[line - 1] === "[redacted]" ? "[redacted]" : text,
    })),
    scripts,
  }, signal);
  if (answer === null) throw new SetupSelectionUnavailable("README selection is temporarily unavailable.");
  const result = selectionAnswer(answer, source);
  if (result?.status === "credentials") return reject("The README setup needs input, a password or a key.", usage);
  if (result?.status === "database") return reject("The README setup needs a database.", usage);
  if (result?.status === "clear") {
    try {
      const { selection } = selectedSteps(source, result.picked, result.reasons, result.server, scripts);
      return { sha, selection, usage };
    } catch (error) {
      return reject(error instanceof SetupRequirementError && error.requirement === "credentials"
        ? "The README setup needs input, a password or a key." : unclear, usage);
    }
  }
  return reject(unclear, usage);
}

export function readCheckedSteps(readme: string, selection: SetupSelection) {
  const steps = selection.method === "ai"
    ? selectedSteps(selectionSource(readme), selection.picked.map(([line]) => line), new Map(), selection.serverLine ?? null, {}).steps
    : readSteps(readme).filter(step => selection.picked.some(([start]) => start === step.readmeLines[0]));
  if (steps.length !== selection.picked.length || steps.some(({ readmeLines }, index) =>
    readmeLines[0] !== selection.picked[index][0] || readmeLines[1] !== selection.picked[index][1])) {
    throw new Error("The pinned README does not match the pre-check setup.");
  }
  return steps;
}

export async function prepareRepository(
  url: string, signal: AbortSignal, request = fetch, classify?: SetupClassifier, pin?: RepositoryPin,
): Promise<PreparedRepository> {
  const reader = repositoryReader(url, signal, request);
  const sha = await reader.resolvePin(pin);
  const fileNames = await reader.rootFiles(sha);
  if (!fileNames.has("package.json") || !hasNpmLockfile(fileNames)) {
    throw new UnsupportedRepositoryError("The pinned project needs a root package.json and an npm lockfile.", sha);
  }

  const readme = await reader.readme(sha);
  let steps: SetupStep[];
  let allowUnlabeledSetup = false;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(readme);
    try {
      steps = pin?.setupSelection ? readCheckedSteps(text, pin.setupSelection) : readSteps(text);
    } catch (error) {
      if (pin?.setupSelection || !(error instanceof UnclearSetupError) || !classify) throw error;
      // Validate every candidate and preserve all original safety checks before asking for classification.
      steps = readSteps(text, true);
      if (!await classify(text)) throw error;
      allowUnlabeledSetup = true;
    }
  } catch (error) {
    throw new UnsupportedRepositoryError(error instanceof TypeError ? "The pinned README must be UTF-8 text." : (error as Error).message, sha);
  }

  const archive = await reader.archive(sha);
  return { sha, archive, steps, allowUnlabeledSetup };
}

export const rootReadmePath = /^readme(?:\.(?:md|markdown|txt))?$/i;

async function pinnedFile(url: string, limit: number, signal: AbortSignal, request: typeof fetch, raw = false) {
  const response = await request(url, {
    redirect: "error", cache: "no-store", signal,
    headers: { accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" },
  });
  if (!response.ok) {
    void response.body?.cancel().catch(() => undefined);
    throw new Error("Pinned repository file unavailable.");
  }
  const bytes = await readBounded(response, limit, signal);
  if (!bytes) throw new Error("Pinned repository file exceeds the supported size.");
  return bytes;
}

function pinnedRepositoryPath(url: string, sha: string) {
  const repository = normalizePublicRepositoryUrl(url);
  if (!repository || !fullSha.test(sha)) throw new Error("Invalid pinned repository.");
  return new URL(repository).pathname;
}

export async function fetchPinnedReadme(url: string, sha: string, signal: AbortSignal, request = fetch) {
  const api = "https://api.github.com/repos" + pinnedRepositoryPath(url, sha);
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const [readme, packageJson] = await Promise.all([
    pinnedFile(`${api}/readme?ref=${sha}`, metadataLimit, signal, request),
    pinnedFile(`${api}/contents/package.json?ref=${sha}`, metadataLimit, signal, request, true),
  ]);
  const file = object(JSON.parse(decoder.decode(readme)));
  if (file?.type !== "file" || typeof file.path !== "string" || !rootReadmePath.test(file.path)
      || file.encoding !== "base64" || typeof file.content !== "string") {
    throw new Error("The pinned README is not a supported root file.");
  }
  const bytes = Buffer.from(file.content, "base64");
  if (bytes.length > readmeLimit) throw new Error("The pinned README exceeds the supported size.");
  const manifest = object(JSON.parse(decoder.decode(packageJson)));
  if (!manifest) throw new Error("The pinned package.json is unavailable.");
  const entries = Object.entries(object(manifest.scripts) ?? {});
  if (entries.length > 256) throw new Error("The pinned package has too many scripts to diagnose.");
  const scripts = Object.fromEntries(entries.filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  return { path: file.path, text: decoder.decode(bytes), scripts };
}

export async function fetchPinnedArchive(url: string, sha: string, signal: AbortSignal, request = fetch) {
  const path = pinnedRepositoryPath(url, sha);
  return pinnedFile(`https://codeload.github.com${path}/tar.gz/${sha}`, archiveLimit, signal, request);
}

export async function fetchPinnedInstallSummary(url: string, sha: string, request = fetch) {
  try {
    const api = "https://api.github.com/repos" + pinnedRepositoryPath(url, sha);
    const bytes = await pinnedFile(api + "/contents/package-lock.json?ref=" + sha,
      2 * 1024 * 1024, AbortSignal.timeout(3000), request, true);
    return summarizeLockfile(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return null;
  }
}
