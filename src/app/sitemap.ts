import type { MetadataRoute } from "next";
import { fetchPublicSitemapEntities, SITE_URL } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE_URL}/communities`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/marketplace`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
  ];

  const { communities, events } = await fetchPublicSitemapEntities();

  const communityRoutes: MetadataRoute.Sitemap = communities.map((c) => ({
    url: `${SITE_URL}/community/${encodeURIComponent(c.slug)}`,
    lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  const eventRoutes: MetadataRoute.Sitemap = events.map((e) => ({
    url: `${SITE_URL}/event/${encodeURIComponent(e.id)}`,
    lastModified: e.updatedAt ? new Date(e.updatedAt) : now,
    changeFrequency: "daily",
    priority: 0.9,
  }));

  return [...staticRoutes, ...communityRoutes, ...eventRoutes];
}
