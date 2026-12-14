import type { Metadata } from "next";
import MarketingShell from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "7-Day Feature Requests | Backstage by SoftBridge Labs",
  description:
    "Have a feature request for Backstage? Email support@softbridgelabs.in with your details — approved requests are implemented within 7 days.",
  alternates: { canonical: "https://backstage.softbridgelabs.in/feature-requests" },
};

export default function FeatureRequestsPage() {
  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <div className="section-eyebrow">7-day feature request SLA</div>
        <h1>Request a feature. Shipped in 7 days after review.</h1>
        <p className="marketing-lede">
          We don&rsquo;t hide behind endless public voting boards. Email us directly with what you need, and our engineering team reviews it for our 7-day implementation track.
        </p>
      </div>

      <section className="marketing-panel" aria-label="How to submit a feature request">
        <h2>How to submit a feature request</h2>
        <p>
          Send an email to{" "}
          <a className="marketing-link" href="mailto:support@softbridgelabs.in?subject=Backstage%20Feature%20Request">
            support@softbridgelabs.in
          </a>{" "}
          with:
        </p>
        <ul className="marketing-list">
          <li>Your role (Organizer, Attendee, or Vendor)</li>
          <li>The workflow or problem you want solved</li>
          <li>Your club or event link (if applicable)</li>
        </ul>
        <div>
          <a className="marketing-btn marketing-btn-primary" href="mailto:support@softbridgelabs.in?subject=Backstage%20Feature%20Request">
            Email support@softbridgelabs.in
          </a>
        </div>
      </section>
    </MarketingShell>
  );
}
