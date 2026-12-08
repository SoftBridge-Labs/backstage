import { type Metadata } from "next";
import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const metadata: Metadata = {
  title: "My Clubs | Backstage",
  description: "Manage and view the clubs you host or belong to.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MyClubsPage() {
  return <ProtectedBackstageRoute view="my-clubs" />;
}
