import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Backstage by SoftBridge Labs",
    short_name: "Backstage",
    description: "Find your people, join communities, and make plans together.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f8f7f3",
    theme_color: "#1c241b",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
