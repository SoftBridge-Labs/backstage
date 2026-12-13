"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState("Completing SoftBridge sign-in…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const idToken = params.get("idToken") || hashParams.get("idToken") || params.get("token");
    const refreshToken = params.get("refreshToken") || hashParams.get("refreshToken");

    if (idToken) {
      try {
        localStorage.setItem("backstage_id_token", idToken);
        if (refreshToken) localStorage.setItem("backstage_refresh_token", refreshToken);
      } catch {}
      window.location.href = "/dashboard";
      return;
    }

    setStatus("No authentication token received. Redirecting to login…");
    const timer = setTimeout(() => router.replace("/"), 1500);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <main className="auth-callback-screen">
      <div className="auth-callback-copy">
        <span className="button-spinner" />
        <p className="auth-callback-status">{status}</p>
      </div>
    </main>
  );
}
