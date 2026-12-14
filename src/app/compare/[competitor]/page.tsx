import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MarketingShell from "@/components/marketing-shell";
import { COMPETITOR_BRAND_LOGOS } from "@/components/brand-logos";
import { COMPETITORS, TABLE_A_PRICING, type CompetitorSlug } from "@/lib/compare-data";

export const instant = false;

export function generateStaticParams() {
  return Object.keys(COMPETITORS).map((competitor) => ({ competitor }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ competitor: string }>;
}): Promise<Metadata> {
  const { competitor } = await params;
  const data = COMPETITORS[competitor as CompetitorSlug];
  if (!data) return { title: "Compare | Backstage" };
  return {
    title: `${data.headline} | Backstage`,
    description: data.summary,
    alternates: { canonical: `https://backstage.softbridgelabs.in/compare/${competitor}` },
  };
}

export default async function CompetitorComparePage({
  params,
}: {
  params: Promise<{ competitor: string }>;
}) {
  const { competitor } = await params;
  const data = COMPETITORS[competitor as CompetitorSlug];
  if (!data) notFound();

  const brand = COMPETITOR_BRAND_LOGOS[competitor as CompetitorSlug];

  return (
    <MarketingShell>
      <div className="marketing-page-head">
        <Link className="marketing-back-link" href="/compare">
          ← All comparisons
        </Link>
        <div className="marketing-head-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="competitor-logo" src={brand.src} alt={`${brand.name} logo`} width={52} height={52} />
          <div>
            <h1>{data.headline}</h1>
            <p className="marketing-lede">{data.summary}</p>
          </div>
        </div>
      </div>

      <section className="marketing-card-grid" aria-label={`${data.name} highlights`}>
        {data.highlights.map((item) => (
          <div className="marketing-card" key={item.title}>
            <h2>{item.title}</h2>
            <p className="marketing-copy">{item.detail}</p>
          </div>
        ))}
      </section>

      <section className="marketing-note" aria-label={`Backstage vs ${data.name} at a glance`}>
        <h2>Backstage vs {data.name} at a glance</h2>
        <div>
          {TABLE_A_PRICING.map((row) => (
            <div className="glance-row" key={row.dimension}>
              <strong>{row.dimension}</strong>
              <span className="glance-value">{row.backstage}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="marketing-actions">
        <Link className="marketing-btn marketing-btn-primary" href="/communities/new">
          Start hosting on Backstage
        </Link>
        <Link className="marketing-btn marketing-btn-outline" href="/compare">
          View full comparison table
        </Link>
      </div>
    </MarketingShell>
  );
}
