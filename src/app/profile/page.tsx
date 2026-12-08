import { type Metadata } from "next";
import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const metadata: Metadata = {
  title: "Account & Billing | Backstage",
  description: "Manage your Backstage account settings and billing information.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProfilePage() {
  return <ProtectedBackstageRoute view="account" />;
}
