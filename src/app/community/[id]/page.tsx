import type { Metadata } from "next";
import PublicBackstageRoute from "@/components/public-backstage-route";
import { fetchPublicCommunity, resolveCommunityOgImage, SITE_NAME, SITE_URL } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const community = await fetchPublicCommunity(id);
  const name = typeof community?.name === "string" && community.name ? community.name : "Community";
  const description =
    (typeof community?.description === "string" && community.description) ||
    `Join ${name} on Backstage — discover upcoming events, connect with members, and RSVP.`;
  const image = resolveCommunityOgImage(community);
  const url = `${SITE_URL}/community/${encodeURIComponent(id)}`;

  return {
    title: `${name} | ${SITE_NAME}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: SITE_NAME,
      title: `${name} | ${SITE_NAME}`,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} | ${SITE_NAME}`,
      description,
      images: [image],
    },
  };
}

export default async function CommunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const community = await fetchPublicCommunity(id);
  const name = typeof community?.name === "string" ? community.name : "Backstage Community";
  const description =
    typeof community?.description === "string"
      ? community.description
      : "Discover events and connect with members on Backstage.";
  const image = resolveCommunityOgImage(community);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    description,
    url: `${SITE_URL}/community/${encodeURIComponent(id)}`,
    logo: image,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicBackstageRoute entityId={id} view="club" />
    </>
  );
}
