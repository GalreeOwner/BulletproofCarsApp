import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap narrow">
      <div className="veh">
        <p className="eyebrow">Page not found</p>
        <h1 className="display">We don&apos;t have that car yet</h1>
        <p className="answer">Either the address is wrong, or we haven&apos;t built the list for this car and year. Pick from the cars we cover.</p>
        <p><Link className="btn" href="/#cars">See all cars</Link></p>
      </div>
    </main>
  );
}
