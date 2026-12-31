import Link from "next/link";

export default function NotFound() {
  return (
    <div className="detail-page">
      <h1>We couldn’t find that check or report</h1>
      <p>The link may be incorrect or expired. Check the address, start a new check, or open a saved example.</p>
      <Link className="button primary" href="/examples">View example reports</Link>
    </div>
  );
}
