import type { Metadata } from "next";
import PublicBackstageRoute from "@/components/public-backstage-route";
import type { JsonRecord } from "@/lib/backstage-api";
import { fetchPublicEvent, resolveEventOgImage, SITE_NAME, SITE_URL } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await fetchPublicEvent(id);
  const title = typeof event?.title === "string" && event.title ? event.title : "Event";
  const community = event?.community as JsonRecord | undefined;
  const communityName = typeof community?.name === "string" ? community.name : "";
  const description =
    (typeof event?.description === "string" && event.description) ||
    `${title}${communityName ? ` hosted by ${communityName}` : ""} on Backstage. RSVP and get your ticket.`;
  const image = resolveEventOgImage(event);
  const url = `${SITE_URL}/event/${encodeURIComponent(id)}`;

  return {
    title: `${title} | ${SITE_NAME}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: SITE_NAME,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [image],
    },
  };
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await fetchPublicEvent(id);
  const title = typeof event?.title === "string" ? event.title : "Backstage Event";
  const description =
    typeof event?.description === "string"
      ? event.description
      : "Discover and RSVP to this event on Backstage.";
  const image = resolveEventOgImage(event);
  const community = event?.community as JsonRecord | undefined;
  const pricing = event?.pricing as JsonRecord | undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: title,
    description,
    image: [image],
    url: `${SITE_URL}/event/${encodeURIComponent(id)}`,
    ...(typeof event?.startsAt === "string" ? { startDate: event.startsAt } : {}),
    ...(typeof event?.endsAt === "string" ? { endDate: event.endsAt } : {}),
    ...(typeof event?.locationOrUrl === "string"
      ? {
          location: {
            "@type": "Place",
            name: event.locationOrUrl,
          },
        }
      : {}),
    ...(typeof community?.name === "string"
      ? {
          organizer: {
            "@type": "Organization",
            name: community.name,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      price: pricing?.type === "paid" ? Number(pricing.amount ?? 0) : 0,
      priceCurrency: typeof pricing?.currency === "string" ? pricing.currency : "INR",
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicBackstageRoute entityId={id} view="event" />
    </>
  );
}
