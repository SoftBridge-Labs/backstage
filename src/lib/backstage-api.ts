export type JsonRecord = Record<string, unknown>;

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

let refreshInFlight: Promise<string> | null = null;

async function refreshStoredToken(): Promise<string> {
  const refreshToken =
    typeof window === "undefined"
      ? null
      : localStorage.getItem("backstage_refresh_token");
  if (!refreshToken) {
    throw new ApiError("Your session expired. Please sign in again.", 401);
  }

  if (!refreshInFlight) {
    refreshInFlight = request<JsonRecord>(
      "/softbridge/token/refresh",
      null,
      {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      },
    )
      .then((response) => {
        const idToken =
          typeof response.idToken === "string" ? response.idToken : null;
        if (!idToken) {
          throw new ApiError("SoftBridge Accounts did not refresh your session.", 401);
        }
        localStorage.setItem("backstage_id_token", idToken);
        if (typeof response.refreshToken === "string") {
          localStorage.setItem("backstage_refresh_token", response.refreshToken);
        }
        return idToken;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
}

async function request<T extends JsonRecord>(
  path: string,
  token: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
  });
  const text = await response.text();
  let payload: unknown = {};

  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      throw new ApiError("The Backstage API returned an unreadable response.", response.status);
    }
  }

  const record = isRecord(payload) ? payload : null;
  const errorMessage =
    (record && typeof record.error === "string" && record.error) ||
    (record && typeof record.message === "string" && record.message) ||
    `Backstage request failed (${response.status}).`;
  const code = record && typeof record.code === "string" ? record.code : undefined;

  if (!response.ok || record?.success === false) {
    throw new ApiError(errorMessage, response.status, code);
  }

  if (!record) {
    throw new ApiError("The Backstage API returned an unexpected response.", response.status);
  }

  return record as T;
}

export function backstageRequest<T extends JsonRecord>(
  path: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const currentToken =
    typeof window === "undefined"
      ? token
      : localStorage.getItem("backstage_id_token") || token;
  return request<T>(path, currentToken, options).catch(async (error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const refreshedToken = await refreshStoredToken();
    return request<T>(path, refreshedToken, options);
  });
}

export function softbridgeRequest<T extends JsonRecord>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  return request(path, null, options);
}

export async function uploadCdnImage(file: File, token: string): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new ApiError("Choose an image file.", 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError("Images must be 10 MB or smaller.", 413);
  }

  const formData = new FormData();
  formData.append("file", file);
  const currentToken =
    typeof window === "undefined"
      ? token
      : localStorage.getItem("backstage_id_token") || token;
  const upload = (authorizationToken: string) =>
    fetch(`${apiBaseUrl}/cdn/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authorizationToken}` },
      body: formData,
    });
  let response = await upload(currentToken);
  if (response.status === 401) {
    response = await upload(await refreshStoredToken());
  }
  const text = await response.text();
  let payload: unknown = {};
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      throw new ApiError("The CDN returned an unreadable response.", response.status);
    }
  }

  if (!isRecord(payload)) {
    throw new ApiError("The CDN returned an unexpected response.", response.status);
  }
  if (!response.ok || payload.success === false) {
    const message =
      (typeof payload.error === "string" && payload.error) ||
      (typeof payload.message === "string" && payload.message) ||
      `Image upload failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  const result = isRecord(payload.result) ? payload.result : null;
  if (typeof result?.fileName !== "string" || !result.fileName.startsWith("images/")) {
    throw new ApiError("The CDN did not return a valid image path.", response.status);
  }
  return result.fileName;
}

export function cdnFileUrl(fileName: string): string {
  const encodedPath = fileName.split("/").map(encodeURIComponent).join("/");
  return `${apiBaseUrl}/cdn/view/${encodedPath}`;
}

export function sendBackstagePush(
  token: string,
  payload: {
    scope: "COMMUNITY" | "EVENT" | "ALL";
    targetId: string;
    title: string;
    body: string;
    channel?: "new_events" | "rsvp_updates" | "promotions";
  },
): Promise<JsonRecord> {
  return backstageRequest<JsonRecord>("/backstage/push", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function responseList<T>(response: JsonRecord, key: string): T[] {
  const data = isRecord(response.data) ? response.data : null;
  const value = response[key] ?? data?.[key];

  if (!Array.isArray(value)) {
    throw new Error(`The Backstage API response did not include a ${key} list.`);
  }

  return value as T[];
}

export function responseEntity<T>(response: JsonRecord, key: string): T | null {
  const data = isRecord(response.data) ? response.data : null;
  const value = response[key] ?? data?.[key];
  return value === undefined || value === null ? null : (value as T);
}

export async function fetchAllUpcomingCommunityEvents(token = "", limit = 6): Promise<JsonRecord[]> {
  const clubsRes = await backstageRequest<JsonRecord>("/backstage/clubs", token);
  const clubs = responseList<JsonRecord>(clubsRes, "clubs");
  if (!clubs.length) return [];

  const settled = await Promise.allSettled(
    clubs.map((club) => {
      const idOrSlug = String(club.slug || club._id || club.id || "");
      return idOrSlug
        ? backstageRequest<JsonRecord>(`/backstage/clubs/${encodeURIComponent(idOrSlug)}/events`, token)
        : Promise.resolve({ events: [] } as JsonRecord);
    }),
  );

  const now = Date.now();
  const seen = new Set<string>();
  const merged: JsonRecord[] = [];

  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    const events = responseList<JsonRecord>(result.value, "events");
    for (const ev of events) {
      const id = String(ev._id || ev.id || "");
      if (!id || seen.has(id)) continue;
      if (ev.status === "draft" || ev.status === "cancelled" || ev.archivedAt) continue;
      const endMs = ev.endsAt ? new Date(String(ev.endsAt)).getTime() : ev.startsAt ? new Date(String(ev.startsAt)).getTime() : Infinity;
      if (Number.isFinite(endMs) && endMs <= now) continue;
      seen.add(id);
      merged.push(ev);
    }
  }

  merged.sort((a, b) => {
    const aMs = a.startsAt ? new Date(String(a.startsAt)).getTime() : Infinity;
    const bMs = b.startsAt ? new Date(String(b.startsAt)).getTime() : Infinity;
    return aMs - bMs;
  });

  return merged.slice(0, limit);
}
