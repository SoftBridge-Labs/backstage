import type { Metadata } from "next";
import Link from "next/link";
import MarketingShell from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Pricing | Backstage by SoftBridge Labs",
  description:
    "Simple event hosting pricing: 1 Free + 100 Paid events/month, ₹400/month Premium, 95% / 5% paid ticket split, and ₹49 done-for-you featured marketing.",
  alternates: { canonical: "https://backstage.softbridgelabs.in/pricing" },
};

export default function PricingPage() {
  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <div className="section-eyebrow">Transparent pricing</div>
        <h1>Start free. Keep 95% of your ticket revenue.</h1>
        <p className="marketing-lede">
          Host 1 free + 100 paid events every month (100 active &amp; 100/mo). Upgrade to Premium for ₹400/month or boost any event with ₹49 done-for-you marketing.
        </p>
      </div>

      <section className="marketing-price-grid" aria-label="Pricing plans">
        <div className="marketing-price-card">
          <div className="marketing-price-eyebrow">FREE PLAN</div>
          <div className="marketing-price-amount">
            ₹0 <span>/ month</span>
          </div>
          <p className="marketing-price-desc">Everything you need to launch a community and host events.</p>
          <ul className="marketing-list">
            <li>1 Free + 100 Paid events / month</li>
            <li>100 active &amp; 100/mo event quota</li>
            <li>95% You / 5% Platform paid ticket split</li>
            <li>QR Code &amp; Ticket ID check-in</li>
            <li>SoftBridge Forms cross-linking</li>
          </ul>
          <Link className="marketing-btn marketing-btn-outline marketing-btn-block" href="/communities/new">
            Start for free
          </Link>
        </div>

        <div className="marketing-price-card marketing-price-card-dark">
          <div className="marketing-price-eyebrow">PREMIUM PLAN</div>
          <div className="marketing-price-amount">
            ₹400 <span>/ month</span>
          </div>
          <p className="marketing-price-desc">For growing communities that want full branding and higher limits.</p>
          <ul className="marketing-list">
            <li>Full club &amp; event customization (Spotlight + Classic)</li>
            <li>Higher member, active event &amp; BCC email quotas</li>
            <li>95% You / 5% Platform paid ticket split</li>
            <li>Priority quota increases via support</li>
            <li>7-day feature request SLA</li>
          </ul>
          <Link className="marketing-btn marketing-btn-light marketing-btn-block" href="/profile">
            Upgrade in Account &amp; Plan
          </Link>
        </div>

        <div className="marketing-price-card">
          <div className="marketing-price-eyebrow marketing-price-eyebrow-accent">ADD-ON BOOST</div>
          <div className="marketing-price-amount">
            ₹49 <span>flat / event</span>
          </div>
          <p className="marketing-price-desc">Featured placement + done-for-you marketing &amp; branding by our team.</p>
          <ul className="marketing-list">
            <li>Featured badge &amp; top discovery placement</li>
            <li>Done-for-you event branding &amp; copy polish</li>
            <li>Email + Push promotion to matching users</li>
          </ul>
          <Link className="marketing-btn marketing-btn-green marketing-btn-block" href="/featured-marketing">
            How ₹49 marketing works
          </Link>
        </div>
      </section>

      <section className="marketing-note">
        <h2>Need higher event or member quotas?</h2>
        <p>
          Every account includes 1 Free + 100 Paid events/month (100 active &amp; 100/mo). You can request a quota increase anytime via support email or by upgrading to Premium.
        </p>
      </section>
    </MarketingShell>
  );
}
