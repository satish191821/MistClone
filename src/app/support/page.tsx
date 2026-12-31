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
            <li>Browser extensions, other languages, pnpm and yarn.</li>
            <li>Private repos, or setups that need passwords or keys.</li>
          </ul>
        </section>
        <section>
          <h2>Setup shape</h2>
          <p>We check one set of setup steps in the order shown in shell code blocks. Commands run on Linux, so Windows-only commands won’t work. If setup starts a server, include a local URL so we can check that it answers.</p>
        </section>
      </div>
      <Link className="button secondary" href="/examples">Browse sample reports <span aria-hidden="true">→</span></Link>
    </div>
  );
}
