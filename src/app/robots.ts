import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/communities", "/community/", "/event/", "/marketplace", "/llms.txt"],
        disallow: ["/api/", "/auth/", "/dashboard", "/my-clubs", "/tickets", "/profile", "/billing"],
      },
      {
        userAgent: ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "Google-Extended", "PerplexityBot", "ClaudeBot", "Applebot-Extended"],
        allow: ["/", "/communities", "/community/", "/event/", "/marketplace", "/llms.txt"],
        disallow: ["/api/", "/auth/", "/dashboard", "/my-clubs", "/tickets", "/profile", "/billing"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
