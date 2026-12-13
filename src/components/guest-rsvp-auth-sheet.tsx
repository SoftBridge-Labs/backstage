"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import Icon from "@/components/backstage-icon";

const ACCOUNTS_URL = "https://account.softbridgelabs.in";

export default function GuestRsvpAuthSheet({
  open,
  eventTitle,
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  eventTitle: string;
  onClose: () => void;
  onAuthenticated: (token: string) => void | Promise<void>;
}) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ssoBusy, setSsoBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || ssoBusy) return;
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      const token = localStorage.getItem("backstage_id_token") || "";
      await onAuthenticated(token);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSso() {
    if (busy || ssoBusy) return;
    setError("");
    setSsoBusy(true);
    try {
      const origin = window.location.origin;
      const res = await fetch(`/api/sso/url?origin=${encodeURIComponent(origin)}`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Could not start SoftBridge SSO.");
      }

      const expectedOrigin = new URL(data.url).origin;
      const popupWidth = 450;
      const popupHeight = 600;
      const left = window.screen.width / 2 - popupWidth / 2;
      const top = window.screen.height / 2 - popupHeight / 2;
      const popup = window.open(
        data.url,
        "SoftBridgeLoginPopup",
        `width=${popupWidth},height=${popupHeight},top=${top},left=${left},resizable=yes,scrollbars=yes`,
      );
      if (!popup) {
        throw new Error("Popup blocked. Please allow popups and try again.");
      }

      let finished = false;
      const cleanup = () => {
        window.removeEventListener("message", onMessage);
        window.removeEventListener("storage", onStorage);
        window.clearInterval(pollTimer);
      };

      const completeWithToken = (token: string) => {
        if (finished) return;
        finished = true;
        cleanup();
        setSsoBusy(false);
        void onAuthenticated(token);
        onClose();
      };

      const onMessage = (event: MessageEvent) => {
        if (
          event.origin !== ACCOUNTS_URL &&
          event.origin !== expectedOrigin &&
          event.origin !== window.location.origin
        ) {
          return;
        }
        const authData = event.data as {
          success?: boolean;
          idToken?: string;
          refreshToken?: string;
          user?: { name?: string; email?: string; uid?: string };
        } | null;
        if (authData?.success && authData.idToken) {
          try {
            localStorage.setItem("backstage_id_token", authData.idToken);
            if (authData.refreshToken) {
              localStorage.setItem("backstage_refresh_token", authData.refreshToken);
            }
            if (authData.user?.name) localStorage.setItem("backstage_name", authData.user.name);
            if (authData.user?.email) localStorage.setItem("backstage_email", authData.user.email);
            if (authData.user?.uid) localStorage.setItem("backstage_uid", authData.user.uid);
          } catch {}
          completeWithToken(authData.idToken);
        }
      };

      const onStorage = (event: StorageEvent) => {
        if (event.key === "backstage_id_token" && event.newValue) {
          completeWithToken(event.newValue);
        }
      };

      const pollTimer = window.setInterval(() => {
        if (popup.closed) {
          const token = localStorage.getItem("backstage_id_token");
          if (token) {
            completeWithToken(token);
          } else if (!finished) {
            finished = true;
            cleanup();
            setSsoBusy(false);
          }
        }
      }, 400);

      window.addEventListener("message", onMessage);
      window.addEventListener("storage", onStorage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SSO sign-in failed.");
      setSsoBusy(false);
    }
  }

  return (
    <div
      className="bottom-sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-rsvp-auth-title"
    >
      <div className="bottom-sheet">
        <div className="bottom-sheet-header">
          <div>
            <div className="section-eyebrow">QUICK SIGN IN</div>
            <h2 id="guest-rsvp-auth-title" style={{ margin: "4px 0 2px" }}>
              Sign in to RSVP
            </h2>
            <p style={{ margin: 0, fontSize: "0.88rem", opacity: 0.78 }}>{eventTitle}</p>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">
            <Icon name="close" size={18} />
          </button>
        </div>

        {error && (
          <div className="workspace-notice error" role="alert" style={{ marginBottom: 12 }}>
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Email</span>
            <input
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Password</span>
            <input
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              type="password"
              value={password}
            />
          </label>
          <button
            className="button button-dark"
            disabled={busy || ssoBusy}
            style={{ width: "100%", justifyContent: "center" }}
            type="submit"
          >
            {busy ? "Signing in…" : "Sign in & RSVP"}
          </button>
        </form>

        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0" }}>
          <span style={{ flex: 1, height: 1, background: "rgba(25,31,24,0.12)" }} />
          <span style={{ fontSize: "0.78rem", opacity: 0.6 }}>or</span>
          <span style={{ flex: 1, height: 1, background: "rgba(25,31,24,0.12)" }} />
        </div>

        <button
          className="button button-outline"
          disabled={busy || ssoBusy}
          onClick={() => void handleSso()}
          style={{ width: "100%", justifyContent: "center" }}
          type="button"
        >
          {ssoBusy ? "Opening SoftBridge SSO…" : "Continue with SoftBridge SSO"}
        </button>
      </div>
    </div>
  );
}
