import PublicBackstageRoute from "@/components/public-backstage-route";

export const instant = false;

export default async function CommunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicBackstageRoute entityId={id} view="club" />;
}
