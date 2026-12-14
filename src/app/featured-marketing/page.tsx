import type { Metadata } from "next";
import Link from "next/link";
import MarketingShell from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "₹49 Featured Event & Done-For-You Marketing | Backstage",
  description:
    "Get your event featured on Backstage with done-for-you marketing and branding for ₹49 flat. Learn what to provide and how to book.",
  alternates: { canonical: "https://backstage.softbridgelabs.in/featured-marketing" },
};

export default function FeaturedMarketingPage() {
  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <div className="section-eyebrow">Featured + done-for-you marketing</div>
        <h1>₹49 flat: Featured placement &amp; marketing handled by us</h1>
        <p className="marketing-lede">
          Skip expensive ad agencies and complex promotion tiers. For ₹49 flat, Backstage features your event and our team handles the marketing &amp; branding push.
        </p>
      </div>

      <section className="marketing-card-grid" aria-label="How ₹49 featured marketing works">
        <div className="marketing-card">
          <h2>1. What you provide</h2>
          <ul className="marketing-list">
            <li>Your published event link on Backstage</li>
            <li>Event cover image or club logo</li>
            <li>Target city, topics, and ideal audience</li>
          </ul>
        </div>
        <div className="marketing-card">
          <h2>2. What we do for ₹49</h2>
          <ul className="marketing-list">
            <li>Pin your event in Featured discovery</li>
            <li>Polish your event branding &amp; Spotlight copy</li>
            <li>Send targeted Email + Push notifications</li>
          </ul>
        </div>
        <div className="marketing-card">
          <h2>3. How to book</h2>
          <p className="marketing-copy">
            Open any published event in <strong>Your clubs → Manage Events</strong> and click <strong>Promote</strong>.
          </p>
          <Link className="marketing-btn marketing-btn-primary" href="/my-clubs">
            Go to Manage Events
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}
