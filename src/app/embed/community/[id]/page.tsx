import CommunityEmbed from "@/components/community-embed";

export const instant = false;

export default async function CommunityEmbedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CommunityEmbed id={id} />;
}
