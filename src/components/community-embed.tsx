"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import Icon from "@/components/backstage-icon";
import {
  cdnFileUrl,
  responseEntity,
  softbridgeRequest,
  type JsonRecord,
} from "@/lib/backstage-api";

type EmbeddedCommunity = {
  id?: string;
  _id?: string;
  slug?: string;
  name: string;
  description?: string;
  location?: string;
  memberCount?: number;
  status?: string;
  pageCustomization?: {
    accentColor?: string;
    tagline?: string;
    coverFileName?: string;
  };
};

export default function CommunityEmbed({ id }: { id: string }) {
  const [community, setCommunity] = useState<EmbeddedCommunity | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void softbridgeRequest<JsonRecord>(`/backstage/clubs/${encodeURIComponent(id)}`)
      .then((response) => {
        if (!active) return;
        const result = responseEntity<EmbeddedCommunity>(response, "club");
        if (!result) throw new Error("This community invite is unavailable.");
        setCommunity(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "This community invite is unavailable.");
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return <main className="community-embed community-embed-error">{error}</main>;
  }
  if (!community) {
    return <main className="community-embed community-embed-loading">Loading community…</main>;
  }

  const accentColor = community.pageCustomization?.accentColor &&
    /^#[0-9a-fA-F]{6}$/.test(community.pageCustomization.accentColor)
    ? community.pageCustomization.accentColor
    : "#527451";
  const communityUrl = `/community/${encodeURIComponent(community.slug || community.id || community._id || id)}`;

  return (
    <main className="community-embed" style={{ borderColor: accentColor }}>
      {community.pageCustomization?.coverFileName && (
        <Image
          alt=""
          className="community-embed-cover"
          height={150}
          src={cdnFileUrl(community.pageCustomization.coverFileName)}
          unoptimized
          width={500}
        />
      )}
      <div className="community-embed-copy">
        <span>{community.location || "BACKSTAGE COMMUNITY"}</span>
        <h1>{community.name}</h1>
        {community.pageCustomization?.tagline && <strong style={{ color: accentColor }}>{community.pageCustomization.tagline}</strong>}
        <p>{community.description || "Meet people who share your interests and make something happen together."}</p>
        <div className="community-embed-footer">
          <span>{community.memberCount ?? 0} members</span>
          <a href={communityUrl} style={{ backgroundColor: accentColor }} target="_top">Visit community <Icon name="arrow-up-right" size={14} /></a>
        </div>
      </div>
    </main>
  );
}
