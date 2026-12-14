import type { Metadata } from "next";
import Link from "next/link";
import MarketingShell from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Goodies & Event Vendors Directory | Backstage",
  description:
    "Request swag, merch, photography, and local event vendors directly inside Backstage for your community events.",
  alternates: { canonical: "https://backstage.softbridgelabs.in/vendors" },
};

export default function VendorsPage() {
  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <div className="section-eyebrow">Backstage vendor &amp; goodies ecosystem</div>
        <h1>Built-in goodies &amp; event vendor requests</h1>
        <p className="marketing-lede">
          Unlike other event platforms, Backstage connects your club directly with local photographers, venues, merch printers, and sponsors.
        </p>
      </div>

      <section className="marketing-card-grid" aria-label="Vendor services">
        <div className="marketing-card">
          <h2>Request Event Goodies</h2>
          <p className="marketing-copy">
            Need t-shirts, stickers, lanyards, or welcome kits? Submit a quote request with your city and budget.
          </p>
          <Link className="marketing-link" href="/marketplace">
            Request goodies in Marketplace →
          </Link>
        </div>

        <div className="marketing-card">
          <h2>Browse Local Vendors</h2>
          <p className="marketing-copy">
            Filter verified photographers, AV teams, and caterers by category and city.
          </p>
          <Link className="marketing-link" href="/marketplace">
            Explore vendor directory →
          </Link>
        </div>

        <div className="marketing-card">
          <h2>List Your Services (₹49)</h2>
          <p className="marketing-copy">
            Are you an event vendor? List your business once for ₹49 forever and receive organizer leads.
          </p>
          <Link className="marketing-link" href="/marketplace">
            Publish a vendor listing →
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}
