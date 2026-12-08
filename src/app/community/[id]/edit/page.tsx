import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const instant = false;

export default async function EditCommunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProtectedBackstageRoute entityId={id} view="edit-club" />;
}
