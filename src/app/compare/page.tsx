import type { Metadata } from "next";
import Link from "next/link";
import MarketingShell from "@/components/marketing-shell";
import { BrandProofStrip, COMPETITOR_BRAND_LOGOS } from "@/components/brand-logos";
import { TABLE_A_PRICING, TABLE_B_WORKFLOWS, type ComparisonRow, type CompetitorSlug } from "@/lib/compare-data";

export const metadata: Metadata = {
  title: "Compare Backstage vs Luma, KonfHub, Townscript & Unstop",
  description:
    "Compare Backstage against Luma, KonfHub, Townscript, and Unstop across monthly quotas, 95%/5% ticket revenue split, ₹49 done-for-you marketing, ₹400/mo Premium, and 7-day feature request SLA.",
  alternates: { canonical: "https://backstage.softbridgelabs.in/compare" },
};

function ComparisonTable({ title, rows }: { title: string; rows: ComparisonRow[] }) {
  return (
    <section className="compare-table-section">
      <h2 className="compare-table-title">{title}</h2>
      <div className="compare-table-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th className="col-backstage-head">Backstage (by SoftBridge Labs)</th>
              <th>Luma</th>
              <th>KonfHub</th>
              <th>Townscript</th>
              <th>Unstop</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.dimension}>
                <td className="col-dimension">{row.dimension}</td>
                <td className="col-backstage">{row.backstage}</td>
                <td className="col-other">{row.luma}</td>
                <td className="col-other">{row.konfhub}</td>
                <td className="col-other">{row.townscript}</td>
                <td className="col-other">{row.unstop}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function ComparePage() {
  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <div className="section-eyebrow">Platform comparison</div>
        <h1>Why community leaders switch to Backstage</h1>
        <p className="marketing-lede">
          Built for organizers who want clean event pages, 95% ticket revenue, ₹49 done-for-you marketing, and a 7-day feature request SLA.
        </p>
      </div>

      <BrandProofStrip />

      <ComparisonTable title="Table A: Core Platform & Pricing Comparison" rows={TABLE_A_PRICING} />
      <ComparisonTable title="Table B: Workflows, Ecosystem & Operations" rows={TABLE_B_WORKFLOWS} />

      <section className="marketing-card-grid" aria-label="Backstage highlights">
        <div className="marketing-card">
          <h3>1 Free + 100 Paid / mo</h3>
          <p className="marketing-copy">
            100 active &amp; 100/mo quota included. Need more? Request an increase via support email or upgrade to Premium.
          </p>
        </div>
        <div className="marketing-card">
          <h3>₹49 Done-For-You Marketing</h3>
          <p className="marketing-copy">
            Get featured placement plus marketing &amp; branding handled by our team for ₹49 flat.
          </p>
        </div>
        <div className="marketing-card">
          <h3>₹400 / month Premium</h3>
          <p className="marketing-copy">
            Full club &amp; event customization, Spotlight layouts, analytics, and priority support.
          </p>
        </div>
      </section>

      <section className="marketing-section-spaced" aria-label="Detailed comparisons">
        <div className="section-eyebrow">Detailed comparisons</div>
        <div className="competitor-link-grid">
          {(Object.keys(COMPETITOR_BRAND_LOGOS) as CompetitorSlug[]).map((slug) => {
            const brand = COMPETITOR_BRAND_LOGOS[slug];
            return (
              <Link className="competitor-link" href={`/compare/${slug}`} key={slug}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.src} alt="" width={24} height={24} loading="lazy" />
                Backstage vs {brand.name}
              </Link>
            );
          })}
        </div>
      </section>

      <div className="marketing-actions">
        <Link className="marketing-btn marketing-btn-primary" href="/communities/new">
          Switch to Backstage now
        </Link>
        <Link className="marketing-btn marketing-btn-outline" href="/pricing">
          See full pricing
        </Link>
      </div>
    </MarketingShell>
  );
}
