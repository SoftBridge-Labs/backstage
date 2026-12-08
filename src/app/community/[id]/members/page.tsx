import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const instant = false;

export default async function CommunityMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProtectedBackstageRoute entityId={id} view="members" />;
}
