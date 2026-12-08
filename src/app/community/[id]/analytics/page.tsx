import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const instant = false;

export default async function CommunityAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProtectedBackstageRoute entityId={id} view="analytics" />;
}
