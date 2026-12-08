import { type Metadata } from "next";
import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const metadata: Metadata = {
  title: "My Tickets | Backstage",
  description: "View and manage your event tickets on Backstage.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TicketsPage() {
  return <ProtectedBackstageRoute view="tickets" />;
}
