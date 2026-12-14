import Link from "next/link";
import type { ReactNode } from "react";
import FooterYear from "@/components/footer-year";

export default function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="marketing-shell">
      <header className="marketing-header">
        <div className="marketing-header-inner">
          <Link className="marketing-brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>
              <strong>backstage</strong>{" "}
              <small>by SoftBridge Labs</small>
            </span>
          </Link>

          <nav aria-label="Marketing navigation" className="marketing-nav">
            <Link href="/communities">Explore</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/compare">Compare</Link>
            <Link href="/featured-marketing">₹49 Marketing</Link>
            <Link href="/vendors">Vendors</Link>
            <Link href="/feature-requests">Feature Requests</Link>
            <Link className="marketing-cta" href="/communities/new">
              Host an event
            </Link>
          </nav>
        </div>
      </header>

      <main className="marketing-main">{children}</main>

      <footer className="marketing-footer">
        <div className="marketing-footer-inner">
          <span>© <FooterYear /> Backstage by SoftBridge Labs</span>
          <div className="marketing-footer-links">
            <Link href="/pricing">Pricing</Link>
            <Link href="/compare">Compare</Link>
            <Link href="/featured-marketing">₹49 Marketing</Link>
            <Link href="/vendors">Vendors</Link>
            <Link href="/feature-requests">Feature Requests</Link>
            <Link href="/compare/luma">vs Luma</Link>
            <Link href="/compare/konfhub">vs KonfHub</Link>
            <Link href="/compare/townscript">vs Townscript</Link>
            <Link href="/compare/unstop">vs Unstop</Link>
            <Link href="/compare/meetup">vs Meetup</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
