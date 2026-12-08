import { type Metadata } from "next";
import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const metadata: Metadata = {
  title: "Dashboard | Backstage",
  description: "Welcome to your Backstage dashboard. Manage your communities, events, and connections.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardPage() {
  return <ProtectedBackstageRoute view="overview" />;
}
