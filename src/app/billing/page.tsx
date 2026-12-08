import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export default function BillingPage() {
  return <ProtectedBackstageRoute view="account" />;
}
