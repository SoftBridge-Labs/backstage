import type { JsonRecord } from "@/lib/backstage-api";

export const SITE_URL = "https://backstage.softbridgelabs.in";
export const SITE_NAME = "Backstage";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

async function fetchPublicJson(path: string): Promise<JsonRecord | null> {
  if (!apiBaseUrl) return null;
  try {
    const res = await fetch(`${apiBaseUrl}${path}`, {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as JsonRecord;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export async function fetchPublicCommunity(id: string): Promise<JsonRecord | null> {
  const data = await fetchPublicJson(`/backstage/communities/${encodeURIComponent(id)}`);
  if (!data) return null;
  return (data.community as JsonRecord) ?? (data.club as JsonRecord) ?? data;
}

export async function fetchPublicEvent(id: string): Promise<JsonRecord | null> {
  const data = await fetchPublicJson(`/backstage/events/${encodeURIComponent(id)}`);
  if (!data) return null;
  return (data.event as JsonRecord) ?? data;
}

function toAbsoluteOgImage(fileNameOrUrl: unknown): string {
  if (typeof fileNameOrUrl !== "string" || !fileNameOrUrl.trim()) return "";
  const val = fileNameOrUrl.trim();
  if (val.startsWith("http://") || val.startsWith("https://")) return val;
  if (!apiBaseUrl) return "";
  const encodedPath = val.split("/").map(encodeURIComponent).join("/");
  return `${apiBaseUrl}/cdn/view/${encodedPath}`;
}

export function resolveCommunityOgImage(community: JsonRecord | null): string {
  const custom = community?.pageCustomization as JsonRecord | undefined;
  const resolved =
    toAbsoluteOgImage(custom?.coverFileName) ||
    toAbsoluteOgImage(community?.coverImage) ||
    toAbsoluteOgImage(community?.bannerFileName) ||
    toAbsoluteOgImage(community?.logoUrl);
  return resolved || DEFAULT_OG_IMAGE;
}

export function resolveEventOgImage(event: JsonRecord | null): string {
  const custom = event?.pageCustomization as JsonRecord | undefined;
  const community = event?.community as JsonRecord | undefined;
  const communityCustom = community?.pageCustomization as JsonRecord | undefined;
  const resolved =
    toAbsoluteOgImage(custom?.coverFileName) ||
    toAbsoluteOgImage(event?.bannerFileName) ||
    toAbsoluteOgImage(event?.coverImage) ||
    toAbsoluteOgImage(event?.imageUrl) ||
    toAbsoluteOgImage(communityCustom?.coverFileName) ||
    toAbsoluteOgImage(community?.bannerFileName);
  return resolved || DEFAULT_OG_IMAGE;
}

export async function fetchPublicSitemapEntities(): Promise<{
  communities: Array<{ slug: string; updatedAt?: string }>;
  events: Array<{ id: string; updatedAt?: string }>;
}> {
  const [commData, eventData] = await Promise.all([
    fetchPublicJson("/backstage/communities?limit=100"),
    fetchPublicJson("/backstage/events?limit=100"),
  ]);

  const rawCommunities = Array.isArray(commData?.communities)
    ? commData.communities
    : Array.isArray(commData?.clubs)
      ? commData.clubs
      : [];
  const rawEvents = Array.isArray(eventData?.events) ? eventData.events : [];

  const communities = rawCommunities
    .map((c: unknown) => {
      const rec = c as JsonRecord;
      const slug = String(rec.slug || rec.id || rec._id || "");
      return slug ? { slug, updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : undefined } : null;
    })
    .filter((x): x is { slug: string; updatedAt: string | undefined } => Boolean(x));

  const events = rawEvents
    .map((e: unknown) => {
      const rec = e as JsonRecord;
      const id = String(rec.id || rec._id || rec.eventId || "");
      return id ? { id, updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : undefined } : null;
    })
    .filter((x): x is { id: string; updatedAt: string | undefined } => Boolean(x));

  return { communities, events };
}
