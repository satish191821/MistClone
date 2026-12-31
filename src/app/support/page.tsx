import Link from "next/link";

export const metadata = { title: "What we support" };

export default function SupportPage() {
  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <h1>What we support</h1>
        <p>Check whether your GitHub project’s setup fits before starting a check.</p>
      </header>
      <div className="scope-list">
        <section>
          <h2>Yes</h2>
          <ul>
            <li>Public GitHub repos that use Node.js, npm and a lockfile.</li>
          </ul>
        </section>
        <section>
          <h2>No</h2>
          <ul>
            <li>Browser extensions, other languages, or projects that require pnpm or Yarn.</li>
            <li>Private repos, or setups that need passwords, keys or a database service.</li>
          </ul>
        </section>
        <section>
          <h2>Setup shape</h2>
          <p>Commands run on Linux, so Windows-only commands won’t work. For an unclear setup, AI can select an npm path in README order. The check shows which lines were selected and which were left out. Include a local HTTP URL for any server you want the check to start.</p>
        </section>
      </div>
      <Link className="button secondary" href="/examples">Browse sample reports <span aria-hidden="true">→</span></Link>
    </div>
  );
}
