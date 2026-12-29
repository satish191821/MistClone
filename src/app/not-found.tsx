import Link from "next/link";

export default function NotFound() {
  return (
    <div className="detail-page">
      <h1>Run or report unavailable</h1>
      <p>Check the link or open one of the saved examples.</p>
      <Link className="button primary" href="/#examples">View example reports</Link>
    </div>
  );
}
