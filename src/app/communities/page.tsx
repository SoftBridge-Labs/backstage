import { type Metadata } from "next";
import PublicBackstageRoute from "@/components/public-backstage-route";

export const metadata: Metadata = {
  title: "Explore Communities & Events | Backstage",
  description:
    "Discover communities and events happening around you. Browse clubs by interest and find your people on Backstage.",
  keywords: ["explore communities", "find events", "discover clubs", "browse events", "communities"],
  openGraph: {
    type: "website",
    url: "https://backstage.softbridgelabs.in/communities",
    title: "Explore Communities & Events | Backstage",
    description: "Discover communities and events happening around you. Find your people on Backstage.",
  },
};

export default function CommunitiesPage() {
  return <PublicBackstageRoute view="explore" />;
}
