"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import BackstageDashboard from "@/components/backstage-dashboard";
import { useAuth } from "@/components/auth-provider";

export type BackstageView =
  | "overview"
  | "explore"
  | "my-clubs"
  | "tickets"
  | "account"
  | "club"
  | "event"
  | "ticket"
  | "new-club"
  | "new-event"
  | "edit-club"
  | "edit-event"
  | "manage-event"
  | "members"
  | "analytics"
  | "broadcast"
  | "invite"
  | "check-in";

export default function ProtectedBackstageRoute({
  view,
  entityId,
}: {
  view: BackstageView;
  entityId?: string;
}) {
  const { isLoading, token, user, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !token) router.replace("/");
  }, [isLoading, router, token]);

  if (isLoading || !token) {
    return (
      <main className="auth-loading-screen">
        <span className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
        <span>{isLoading ? "Getting your Backstage ready…" : "Redirecting to sign in…"}</span>
      </main>
    );
  }

  return (
    <BackstageDashboard
      entityId={entityId}
      initialUser={{ name: user?.name, email: user?.email }}
      initialView={view}
      onSignOut={signOut}
      token={token}
    />
  );
}
