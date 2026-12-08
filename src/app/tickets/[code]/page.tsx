import ProtectedBackstageRoute from "@/components/protected-backstage-route";

export const instant = false;

export default async function TicketPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <ProtectedBackstageRoute entityId={code} view="ticket" />;
}
