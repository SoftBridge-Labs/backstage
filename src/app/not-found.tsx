import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <div className="not-found-orbit not-found-orbit-one" aria-hidden="true" />
      <div className="not-found-orbit not-found-orbit-two" aria-hidden="true" />
      <section className="not-found-content">
        <Link className="not-found-brand" href="/communities">
          <span aria-hidden="true">B</span>
          <strong>Backstage</strong>
          <small>by SoftBridge Labs</small>
        </Link>
        <div className="not-found-code">404</div>
        <p className="not-found-eyebrow">THIS ISN’T THE ROOM</p>
        <h1>Looks like you took a wrong turn.</h1>
        <p className="not-found-description">
          The page may have moved, or the link may be out of date. Your next good thing is still out there.
        </p>
        <div className="not-found-actions">
          <Link className="not-found-primary" href="/communities">Explore communities</Link>
          <Link className="not-found-secondary" href="/dashboard">Back to Backstage</Link>
        </div>
        <span className="not-found-footer">Find your people. Make a plan. Show up.</span>
      </section>
    </main>
  );
}
