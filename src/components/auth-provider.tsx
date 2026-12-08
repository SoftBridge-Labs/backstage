"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ApiError,
  softbridgeRequest,
  type JsonRecord,
} from "@/lib/backstage-api";

export type AuthUser = {
  name?: string;
  email?: string;
  uid?: string;
};

type AuthResponse = JsonRecord & {
  error?: string;
  message?: string;
  idToken?: string;
  refreshToken?: string;
  uid?: string;
  user?: AuthUser;
  valid?: boolean;
};

type AuthContextValue = {
  isLoading: boolean;
  token: string | null;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function clearStoredSession() {
  const keys = [
    "backstage_id_token",
    "backstage_refresh_token",
    "backstage_uid",
    "backstage_name",
    "backstage_email",
    "backstage_my_clubs",
    "backstage_account_profile",
  ];
  keys.forEach((key) => localStorage.removeItem(key));
  keys.forEach((key) => sessionStorage.removeItem(key));
}

function saveSession(token: string, user: AuthUser, refreshToken?: string, uid?: string) {
  localStorage.setItem("backstage_id_token", token);
  localStorage.setItem("backstage_name", user.name || "");
  localStorage.setItem("backstage_email", user.email || "");
  if (refreshToken) localStorage.setItem("backstage_refresh_token", refreshToken);
  if (uid || user.uid) localStorage.setItem("backstage_uid", uid || user.uid || "");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    const storedToken =
      localStorage.getItem("backstage_id_token") ||
      sessionStorage.getItem("backstage_id_token");

    if (storedToken && !localStorage.getItem("backstage_id_token")) {
      localStorage.setItem("backstage_id_token", storedToken);
      ["uid", "name", "email"].forEach((field) => {
        const value = sessionStorage.getItem(`backstage_${field}`);
        if (value) localStorage.setItem(`backstage_${field}`, value);
      });
    }

    if (!storedToken) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Resolve browser-only session state after hydration.
      setIsLoading(false);
      return () => {
        active = false;
      };
    }
    let savedToken = storedToken;

    const restore = async () => {
      let restoredUser: AuthUser = {
        name: localStorage.getItem("backstage_name") || undefined,
        email: localStorage.getItem("backstage_email") || undefined,
        uid: localStorage.getItem("backstage_uid") || undefined,
      };
      const refreshToken = localStorage.getItem("backstage_refresh_token");

      if (refreshToken) {
        try {
          const response = await softbridgeRequest<AuthResponse>(
            "/softbridge/token/refresh",
            {
              method: "POST",
              body: JSON.stringify({ refreshToken }),
            },
          );
          if (!response.idToken) {
            throw new Error("SoftBridge Accounts did not return a refreshed token.");
          }
          savedToken = response.idToken;
          if (response.refreshToken) {
            localStorage.setItem("backstage_refresh_token", response.refreshToken);
          }
          restoredUser = response.user ?? restoredUser;
          if (response.uid) restoredUser.uid = response.uid;
        } catch {
          const valid = await validateToken(savedToken);
          if (valid === false) {
            clearStoredSession();
            if (active) setIsLoading(false);
            return;
          }
          if (valid?.user) restoredUser = valid.user;
        }
      } else {
        const valid = await validateToken(savedToken);
        if (valid === false) {
          clearStoredSession();
          if (active) setIsLoading(false);
          return;
        }
        if (valid?.user) restoredUser = valid.user;
      }

      if (!active) return;
      saveSession(savedToken, restoredUser);
      setToken(savedToken);
      setUser(restoredUser);
      setIsLoading(false);
    };

    void restore().catch(() => {
      if (!active) return;
      setToken(savedToken);
      setUser({
        name: localStorage.getItem("backstage_name") || undefined,
        email: localStorage.getItem("backstage_email") || undefined,
        uid: localStorage.getItem("backstage_uid") || undefined,
      });
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await softbridgeRequest<AuthResponse>(
      "/softbridge/login",
      {
        method: "POST",
        body: JSON.stringify({ email, password }),
      },
    );
    if (!response.idToken) {
      throw new Error(response.error || response.message || "Login did not return an ID token.");
    }
    const signedInUser = response.user ?? { email };
    clearStoredSession();
    saveSession(response.idToken, signedInUser, response.refreshToken, response.uid);
    setToken(response.idToken);
    setUser({ ...signedInUser, uid: response.uid || signedInUser.uid });
  }, []);

  const signOut = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ isLoading, token, user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

async function validateToken(token: string): Promise<AuthResponse | false | undefined> {
  try {
    const response = await softbridgeRequest<AuthResponse>(
      "/softbridge/token/validate",
      {
        method: "POST",
        body: JSON.stringify({ token, tokenType: "id" }),
      },
    );
    return response.valid ? response : false;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return false;
    }
    return undefined;
  }
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return value;
}
