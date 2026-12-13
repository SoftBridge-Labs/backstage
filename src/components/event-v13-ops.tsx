"use client";

import { useEffect, useState } from "react";
import {
  assignClubStaff,
  backstageRequest,
  createEventPromoCode,
  downloadEventCsv,
  responseList,
  sendEventReminders,
  syncEventCheckins,
  type ClubStaffRole,
  type JsonRecord,
} from "@/lib/backstage-api";

type ClubMemberOption = {
  uid: string;
  label: string;
};

const ROLE_DESCRIPTIONS: Record<ClubStaffRole, string> = {
  CHECKIN_STAFF: "Can scan & check in attendee tickets on event day.",
  MARKETING: "Can send event reminders, manage promo codes & broadcasts.",
  CO_ORGANIZER: "Full event & member management (excluding club deletion).",
};

const inputStyle = {
  border: "1px solid rgba(25, 31, 24, 0.2)",
  borderRadius: 8,
  padding: "7px 10px",
  background: "#fff",
} as const;

export default function EventV13Ops({
  eventId,
  clubIdOrSlug,
  token,
}: {
  eventId: string;
  clubIdOrSlug?: string;
  token: string;
}) {
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState<string>("");

  // Promo code state
  const [promoCode, setPromoCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [promoValue, setPromoValue] = useState("20");
  const [maxUses, setMaxUses] = useState("50");

  // Staff role state
  const [members, setMembers] = useState<ClubMemberOption[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [staffUid, setStaffUid] = useState("");
  const [staffRole, setStaffRole] = useState<ClubStaffRole>("CHECKIN_STAFF");

  useEffect(() => {
    if (!clubIdOrSlug || !token) return;
    let active = true;
    setMembersLoading(true);
    void backstageRequest<JsonRecord>(
      `/backstage/communities/${encodeURIComponent(clubIdOrSlug)}/members`,
      token,
    )
      .then((res) => {
        if (!active) return;
        const list = responseList<JsonRecord>(res, "members")
          .map((m) => {
            const uid = String(m.userId || m.uid || m.memberUid || m.id || "");
            const name = String(m.name || m.displayName || "");
            const email = String(m.email || "");
            const label = name && email ? `${name} (${email})` : name || email || uid;
            return uid ? { uid, label } : null;
          })
          .filter((x): x is ClubMemberOption => Boolean(x));
        setMembers(list);
        if (list[0]?.uid) setStaffUid(list[0].uid);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setMembersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clubIdOrSlug, token]);

  // Offline check-in sync state
  const [offlineCodes, setOfflineCodes] = useState("");

  async function runAction(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setStatusMsg("");
    setErrorMsg("");
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="rsvp-state-panel" style={{ marginTop: 14, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div>
          <strong>Event-Day Operations</strong>
          <div style={{ fontSize: "0.84rem", opacity: 0.78 }}>
            Export attendees, send reminders, manage promo codes, staff roles, and offline check-in sync.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="button button-outline button-small"
            disabled={busy === "csv"}
            onClick={() =>
              void runAction("csv", async () => {
                await downloadEventCsv(eventId, token);
                setStatusMsg("Attendee CSV downloaded.");
              })
            }
            type="button"
          >
            {busy === "csv" ? "Exporting…" : "Export CSV"}
          </button>
          <button
            className="button button-dark button-small"
            disabled={busy === "remind"}
            onClick={() =>
              void runAction("remind", async () => {
                await sendEventReminders(eventId, token);
                setStatusMsg("Reminders sent to confirmed attendees.");
              })
            }
            type="button"
          >
            {busy === "remind" ? "Sending…" : "Send Reminders"}
          </button>
        </div>
      </div>

      {statusMsg && <div style={{ color: "#2f503c", fontSize: "0.86rem", fontWeight: 600 }}>{statusMsg}</div>}
      {errorMsg && <div style={{ color: "#b42318", fontSize: "0.86rem" }}>{errorMsg}</div>}

      <div style={{ display: "grid", gap: 10, paddingTop: 10, borderTop: "1px solid rgba(25,31,24,0.08)" }}>
        <strong style={{ fontSize: "0.88rem" }}>Create Promo Code</strong>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", fontWeight: 600 }}>
            <span>Promo code</span>
            <input
              aria-label="Promo code"
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="EARLYBIRD20"
              style={{ ...inputStyle, width: 140 }}
              value={promoCode}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", fontWeight: 600 }}>
            <span>Discount type</span>
            <select
              aria-label="Discount type"
              onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
              style={inputStyle}
              value={discountType}
            >
              <option value="PERCENT">% Off</option>
              <option value="FIXED">Flat Off</option>
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", fontWeight: 600 }}>
            <span>{discountType === "PERCENT" ? "Discount (%)" : "Discount amount"}</span>
            <input
              aria-label="Discount value"
              onChange={(e) => setPromoValue(e.target.value)}
              placeholder="20"
              style={{ ...inputStyle, width: 100 }}
              type="number"
              value={promoValue}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", fontWeight: 600 }}>
            <span>Max uses</span>
            <input
              aria-label="Max uses"
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="50"
              style={{ ...inputStyle, width: 90 }}
              type="number"
              value={maxUses}
            />
          </label>
          <button
            className="button button-outline button-small"
            disabled={busy === "promo" || !promoCode.trim()}
            onClick={() =>
              void runAction("promo", async () => {
                await createEventPromoCode(
                  eventId,
                  {
                    code: promoCode.trim(),
                    discountType,
                    value: Number(promoValue) || 0,
                    maxUses: Number(maxUses) || undefined,
                  },
                  token,
                );
                setPromoCode("");
                setStatusMsg(`Promo code ${promoCode.trim()} created.`);
              })
            }
            type="button"
          >
            {busy === "promo" ? "Saving…" : "Add Promo"}
          </button>
        </div>
      </div>

      {clubIdOrSlug && (
        <div style={{ display: "grid", gap: 8, paddingTop: 10, borderTop: "1px solid rgba(25,31,24,0.08)" }}>
          <strong style={{ fontSize: "0.88rem" }}>Assign Team / Check-In Staff</strong>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select
              aria-label="Select community member"
              disabled={membersLoading || members.length === 0}
              onChange={(e) => setStaffUid(e.target.value)}
              style={{ ...inputStyle, minWidth: 220, flex: 1 }}
              value={staffUid}
            >
              {membersLoading ? (
                <option value="">Loading members…</option>
              ) : members.length === 0 ? (
                <option value="">No community members found</option>
              ) : (
                members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.label}
                  </option>
                ))
              )}
            </select>
            <select
              aria-label="Staff role"
              onChange={(e) => setStaffRole(e.target.value as ClubStaffRole)}
              style={inputStyle}
              value={staffRole}
            >
              <option value="CHECKIN_STAFF">CHECKIN_STAFF</option>
              <option value="MARKETING">MARKETING</option>
              <option value="CO_ORGANIZER">CO_ORGANIZER</option>
            </select>
            <button
              className="button button-outline button-small"
              disabled={busy === "staff" || !staffUid.trim()}
              onClick={() =>
                void runAction("staff", async () => {
                  await assignClubStaff(
                    clubIdOrSlug,
                    { targetUid: staffUid.trim(), role: staffRole },
                    token,
                  );
                  setStatusMsg(`Assigned ${staffRole} role.`);
                })
              }
              type="button"
            >
              {busy === "staff" ? "Assigning…" : "Assign Role"}
            </button>
          </div>
          <div style={{ fontSize: "0.8rem", opacity: 0.78 }}>
            {ROLE_DESCRIPTIONS[staffRole]}
          </div>
        </div>
      )}

      <div style={{ display: "grid", gap: 10, paddingTop: 10, borderTop: "1px solid rgba(25,31,24,0.08)" }}>
        <strong style={{ fontSize: "0.88rem" }}>Offline Check-In Sync</strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            aria-label="Offline ticket codes"
            onChange={(e) => setOfflineCodes(e.target.value)}
            placeholder="Comma-separated ticket codes (e.g. BST-A1B2C3D4)"
            style={{ ...inputStyle, minWidth: 240, flex: 1 }}
            value={offlineCodes}
          />
          <button
            className="button button-outline button-small"
            disabled={busy === "sync" || !offlineCodes.trim()}
            onClick={() =>
              void runAction("sync", async () => {
                const now = new Date().toISOString();
                const scans = offlineCodes
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((ticketCode) => ({ ticketCode, scannedAt: now }));
                await syncEventCheckins(eventId, scans, token);
                setOfflineCodes("");
                setStatusMsg(`Synced ${scans.length} offline check-in(s).`);
              })
            }
            type="button"
          >
            {busy === "sync" ? "Syncing…" : "Sync Scans"}
          </button>
        </div>
      </div>
    </div>
  );
}
