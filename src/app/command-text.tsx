export function CommandText({ command }: { command: string | null }) {
  return command?.split(/\b(npm)\b(?:(\s+)([a-z][\w-]*))?/g).map((part, index) => {
    const token = index % 4;
    if (token === 1) return <span className="code-npm" key={index}>{part}</span>;
    if (token === 3 && part) return <span className="code-npm-verb" key={index}>{part}</span>;
    return part;
  });
}
