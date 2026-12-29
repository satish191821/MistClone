import Link from "next/link";
import { sampleReports } from "../lib/sample-reports";
import { MarkedReadme } from "./marked-readme";
import { SubmitForm } from "./submit-form";

export default function Home() {
  const preview = sampleReports.find(({ slug }) => slug === "verified-setup")!;

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-intro">
          <p className="eyebrow"><span className="highlight-key" /> README setup checks</p>
          <h1 id="home-title">Does your README <em>hold up?</em></h1>
          <p className="hero-copy">Find the first README setup failure at a pinned commit. See how a proposed fix is verified in the saved examples.</p>
        </div>
        <SubmitForm />
        <MarkedReadme report={preview} />
      </section>
      <section className="home-index" aria-label="Explore MistClone">
        <Link href="/how-it-works"><strong>How it works</strong><span>Follow the check from pinned commit to clean replay.</span><span aria-hidden="true">→</span></Link>
        <Link id="examples" href="/examples"><strong>Examples</strong><span>Compare a clean pass, a verified fix, and a failed replay.</span><span aria-hidden="true">→</span></Link>
        <Link href="/support"><strong>What we support</strong><span>See which repositories and setup steps fit V1.</span><span aria-hidden="true">→</span></Link>
      </section>
    </>
  );
}
