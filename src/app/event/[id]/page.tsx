import PublicBackstageRoute from "@/components/public-backstage-route";

export const instant = false;

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicBackstageRoute entityId={id} view="event" />;
}
