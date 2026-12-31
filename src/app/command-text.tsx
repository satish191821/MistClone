export function CommandText({ command, highlightRun = false }: { command: string | null; highlightRun?: boolean }) {
  const tokenPattern = highlightRun
    ? /(^\$|(?<![\w./-])(?:npm|node|git|cd|npx)(?=\s|$)|(?<!\S)--?[\w][\w-]*(?=[=\s]|$)|(?<!\S)--(?=\s|$)|(?<=\bnpm\s)run(?=\s|$))/gm
    : /(^\$|(?<![\w./-])(?:npm|node|git|cd|npx)(?=\s|$)|(?<!\S)--?[\w][\w-]*(?=[=\s]|$)|(?<!\S)--(?=\s|$))/gm;
  return command?.split(tokenPattern).map((part, index) => {
    if (index % 2) {
      const token = part === "$" ? "prompt" : part.startsWith("-") ? "option" : highlightRun && part === "run" ? "action" : "program";
      return <span className={`setup-log-${token}`} key={index}>{part}</span>;
    }
    return part;
  });
}

export function Command({ command, change }: { command: string; change?: "added" | "removed" }) {
  return (
    <code className="terminal-command" data-change={change}>
      {change && <span className="terminal-change" aria-hidden="true">{change === "added" ? "+ " : "− "}</span>}
      <CommandText command={command} />
    </code>
  );
}
