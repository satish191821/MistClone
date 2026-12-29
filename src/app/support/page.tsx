import Link from "next/link";

export const metadata = { title: "What we support" };

export default function SupportPage() {
  return (
    <div className="editorial-page">
      <header className="editorial-heading">
        <h1>What we support</h1>
        <p>This preview replays saved evidence. Live repository checks are still in development. Here’s the scope for the first release.</p>
      </header>
      <div className="scope-list">
        <section>
          <h2>In scope for V1</h2>
          <ul>
            <li>A public GitHub repository with a Node.js project and an npm lockfile.</li>
            <li>One linear Linux setup flow documented in fenced shell blocks.</li>
            <li>A documented server start with a local HTTP readiness check. An HTTP response below 500 passes readiness.</li>
          </ul>
        </section>
        <section>
          <h2>Outside V1 scope</h2>
          <ul>
            <li>Private repositories, other package managers, and setup that requires credentials or interactive input.</li>
            <li>Setup that needs privileged commands, internal services, or traffic outside the sandbox’s network policy.</li>
            <li>Workflows with branching paths or steps that require a different operating system.</li>
          </ul>
        </section>
        <section>
          <h2>What counts as verified</h2>
          <p>A fix is verified when every required step passes in the clean replay. A failed, skipped, blocked, timed-out, or incomplete required step leaves the fix unverified.</p>
        </section>
      </div>
      <Link className="button secondary" href="/examples">Browse sample reports <span aria-hidden="true">→</span></Link>
    </div>
  );
}
