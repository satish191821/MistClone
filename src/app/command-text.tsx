export function CommandText({ command }: { command: string | null }) {
  return command?.split(/(^\$|(?<![\w./-])(?:npm|node|git|cd|npx)(?=\s|$)|(?<!\S)--?[\w][\w-]*(?=[=\s]|$)|(?<!\S)--(?=\s|$))/gm).map((part, index) => {
    if (index % 2) {
      const token = part === "$" ? "prompt" : part.startsWith("-") ? "option" : "program";
      return <span className={`setup-log-${token}`} key={index}>{part}</span>;
    }
    return part;
  });
}

export function Command({ command, change }: { command: string; change?: "added" | "removed" }) {
  return (
    <code className="terminal-command" data-change={change}>
      {change && <span className="terminal-change" aria-hidden="true">{change === "added" ? "+ " : "− "}</span>}
      <span className="setup-log-prompt" aria-hidden="true">$ </span><CommandText command={command} />
    </code>
  );
}
