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
    <div className="rsvp-state-panel ops-panel">
      <div className="ops-header">
        <div>
          <strong>Event-Day Operations</strong>
          <div className="ops-note">
            Export attendees, send reminders, manage promo codes, staff roles, and offline check-in sync.
          </div>
        </div>
        <div className="ops-header-actions">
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

      {statusMsg && <div className="ops-status">{statusMsg}</div>}
      {errorMsg && <div className="ops-error">{errorMsg}</div>}

      <div className="ops-section">
        <strong className="ops-section-title">Create Promo Code</strong>
        <div className="ops-row">
          <label className="ops-field">
            <span>Promo code</span>
            <input
              aria-label="Promo code"
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="EARLYBIRD20"
              className="ops-input ops-input-140"
              value={promoCode}
            />
          </label>
          <label className="ops-field">
            <span>Discount type</span>
            <select
              aria-label="Discount type"
              onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
              className="ops-input"
              value={discountType}
            >
              <option value="PERCENT">% Off</option>
              <option value="FIXED">Flat Off</option>
            </select>
          </label>
          <label className="ops-field">
            <span>{discountType === "PERCENT" ? "Discount (%)" : "Discount amount"}</span>
            <input
              aria-label="Discount value"
              onChange={(e) => setPromoValue(e.target.value)}
              placeholder="20"
              className="ops-input ops-input-100"
              type="number"
              value={promoValue}
            />
          </label>
          <label className="ops-field">
            <span>Max uses</span>
            <input
              aria-label="Max uses"
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="50"
              className="ops-input ops-input-90"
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
        <div className="ops-section">
          <strong className="ops-section-title">Assign Team / Check-In Staff</strong>
          <div className="ops-header-actions">
            <select
              aria-label="Select community member"
              disabled={membersLoading || members.length === 0}
              onChange={(e) => setStaffUid(e.target.value)}
              className="ops-input ops-input-flex"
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
              className="ops-input"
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
          <div className="ops-note">
            {ROLE_DESCRIPTIONS[staffRole]}
          </div>
        </div>
      )}

      <div className="ops-section">
        <strong className="ops-section-title">Offline Check-In Sync</strong>
        <div className="ops-header-actions">
          <input
            aria-label="Offline ticket codes"
            onChange={(e) => setOfflineCodes(e.target.value)}
            placeholder="Comma-separated ticket codes (e.g. BST-A1B2C3D4)"
            className="ops-input ops-input-flex"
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
