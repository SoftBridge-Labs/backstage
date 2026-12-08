"use client";

import BackstageDashboard from "@/components/backstage-dashboard";
import { useAuth } from "@/components/auth-provider";

export default function PublicBackstageRoute({
  view,
  entityId,
}: {
  view: "explore" | "club" | "event";
  entityId?: string;
}) {
  const { token, user, signOut } = useAuth();
  return (
    <BackstageDashboard
      entityId={entityId}
      initialUser={{ name: user?.name, email: user?.email }}
      initialView={view}
      onSignOut={signOut}
      publicMode={!token}
      token={token || ""}
    />
  );
}
