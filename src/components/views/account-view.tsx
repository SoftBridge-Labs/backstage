"use client";

import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/backstage-icon";

export type AccountViewUser = {
  softbridgeId?: string;
  email?: string;
  name?: string;
  avatar_url?: string;
  avatarUrl?: string;
  photoURL?: string;
  photoUrl?: string;
  backstagePaid?: boolean;
  promotionEmailOptIn?: boolean;
  hostedFreeClubCount?: number;
  hostedPaidClubCount?: number;
};

export type AccountViewPlan = {
  planCode?: string;
  isPaid?: boolean;
  source?: string;
};

export type AccountUsageValue = { current: number; limit: number };

export type AccountViewUsageStats = {
  planCode: string;
  hostedClubs: AccountUsageValue;
  communities: Array<{
    id: string;
    slug: string;
    name: string;
    status: "active" | "archived";
    planCode: string;
    members: AccountUsageValue;
    activeEvents: AccountUsageValue;
    monthlyEvents: AccountUsageValue;
    monthlyBroadcasts: AccountUsageValue;
    monthlyRecipients: AccountUsageValue;
  }>;
};

function UsageMeter({ label, value }: { label: string; value: AccountUsageValue }) {
  const current = Math.max(0, Number.isFinite(value.current) ? value.current : 0);
  const limit = Math.max(0, Number.isFinite(value.limit) ? value.limit : 0);
  const percent = limit > 0 ? Math.min(100, (current / limit) * 100) : 0;

  return (
    <div className="usage-meter">
      <div><span>{label}</span><strong>{current} / {limit}</strong></div>
      <div className="usage-meter-track"><span style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

export default function AccountView({
  account,
  avatarUrl,
  email,
  isLoadingUsage,
  isUpgrading,
  name,
  onUpgrade,
  onOpenAppTrial,
  isSavingPromotionPreference,
  onPromotionEmailPreferenceChange,
  onSignOut,
  plan,
  usage,
}: {
  account: AccountViewUser | null;
  avatarUrl?: string;
  email: string;
  isLoadingUsage: boolean;
  isUpgrading: boolean;
  name: string;
  onUpgrade: (planKey?: "pro_monthly" | "pro_yearly") => void;
  onOpenAppTrial: () => void;
  isSavingPromotionPreference: boolean;
  onPromotionEmailPreferenceChange: (enabled: boolean) => void;
  onSignOut: () => void;
  plan: AccountViewPlan | null;
  usage: AccountViewUsageStats | null;
}) {
  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">YOUR SOFTBRIDGE ACCOUNT</div>
          <h1>Account & plan</h1>
          <p>Your Backstage identity and membership at a glance.</p>
        </div>
      </div>
      <section className="account-card">
        <div className="account-card-header">
          <span className="large-account-avatar">
            {avatarUrl ? (
              <Image
                alt={`${name || "Your"} profile photo`}
                className="account-profile-image"
                height={64}
                src={avatarUrl}
                unoptimized
                width={64}
              />
            ) : (
              (name || email || "B").slice(0, 1).toUpperCase()
            )}
          </span>
          <div>
            <h2>{name}</h2>
            <p>{email}</p>
          </div>
          <span className="account-connected">SOFTBRIDGE ACCOUNT</span>
        </div>
        <div className="account-plan-row">
          <div>
            <span className="section-eyebrow">YOUR BACKSTAGE PLAN</span>
            <h3>{plan?.planCode || "FREE"}</h3>
            <p>
              {plan?.source === "softbridge_elite_plus"
                ? "Included with your SoftBridge Elite+ membership."
                : plan?.source === "backstage_individual"
                  ? "Your individual Backstage subscription is active."
                  : "Your free Backstage plan is ready for your first club."}
            </p>
          </div>
          <span className={`plan-badge ${plan?.isPaid ? "pro" : ""}`}>
            {plan?.isPaid ? "PAID PRO" : "FREE PLAN"}
          </span>
        </div>
        {!plan?.isPaid && (
          <div className="account-upgrade-row">
            <div>
              <strong>Make more room for your community.</strong>
              <p>Backstage Pro · ₹399 / month or ₹1,999 / year</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                className="button button-dark"
                disabled={isUpgrading}
                onClick={() => onUpgrade("pro_monthly")}
                type="button"
              >
                {isUpgrading ? "Opening checkout…" : "Pro Monthly · ₹399"}
              </button>
              <button
                className="button button-outline"
                disabled={isUpgrading}
                onClick={() => onUpgrade("pro_yearly")}
                type="button"
              >
                {isUpgrading ? "Opening checkout…" : "Pro Yearly · ₹1,999"}
              </button>
              <button
                className="button button-outline"
                onClick={onOpenAppTrial}
                type="button"
              >
                Unlock 1-Mo Free (App Offer)
              </button>
            </div>
          </div>
        )}
        <div className="account-plan-foot">
          <div className="hosted-clubs-stats">
            <div className="stat-item">
              <span className="stat-label">Free clubs</span>
              <strong className="stat-value">{account?.hostedFreeClubCount ?? 0}</strong>
            </div>
            <div className="stat-item">
              <span className="stat-label">Paid clubs</span>
              <strong className="stat-value">{account?.hostedPaidClubCount ?? 0}</strong>
            </div>
          </div>
          <button className="text-button" onClick={onSignOut} type="button">Sign out</button>
        </div>
      </section>
      <section className="usage-card">
        <div className="section-heading">
          <div>
            <div className="section-eyebrow">YOUR BACKSTAGE ACTIVITY</div>
            <h2>Usage & limits</h2>
            <p>Track current plan limits across your hosted communities.</p>
          </div>
        </div>
        {isLoadingUsage ? (
          <div className="loading-panel"><span className="button-spinner" />Loading your usage…</div>
        ) : usage ? (
          <>
            <UsageMeter label="Hosted communities" value={usage.hostedClubs} />
            {usage.communities.length ? (
              <div className="usage-community-list">
                {usage.communities.map((community) => (
                  <article className="usage-community" key={community.id}>
                    <div className="usage-community-heading">
                      <div><h3>{community.name}</h3><span>{community.planCode}{community.status === "archived" ? " · Archived" : ""}</span></div>
                      <Link className="inline-link" href={`/community/${encodeURIComponent(community.slug || community.id)}`}>View <Icon name="arrow-up-right" size={15} /></Link>
                    </div>
                    <div className="usage-meter-grid">
                      <UsageMeter label="Members" value={community.members} />
                      <UsageMeter label="Active events" value={community.activeEvents} />
                      <UsageMeter label="Events this month" value={community.monthlyEvents} />
                      <UsageMeter label="BCC emails this month" value={community.monthlyBroadcasts} />
                      <UsageMeter label="BCC recipients this month" value={community.monthlyRecipients} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-panel compact-empty">
                <div><strong>No hosted communities to report yet.</strong><p>Start a community to see its member and event limits here.</p></div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-panel compact-empty">
            <div><strong>Usage statistics are unavailable.</strong><p>Try opening your profile again in a moment.</p></div>
          </div>
        )}
      </section>
      {!plan?.isPaid && (
        <div className="plan-info-note">
          <Icon name="sparkles" size={18} />
          <p>
            Need more room to grow? Backstage Pro is available through SoftBridge Elite+ or
            an individual Backstage subscription.
          </p>
        </div>
      )}
      <div className="account-promotion-preference">
        <div className="promotion-preference-copy">
          <span className="promotion-preference-icon">
            <Icon name="bell" size={18} />
          </span>
          <div>
            <span className="section-eyebrow">PERSONALIZED EVENT UPDATES</span>
            <strong id="promotion-preference-label">
              Send me Backstage event promotions that match my community interests and location.
            </strong>
            <p>
              Emails are only sent with your consent when you’re a member of an active community matching the event’s topics and location. You can opt out here anytime.
            </p>
          </div>
        </div>
        <label className="promotion-preference-switch">
          <input
            aria-checked={account?.promotionEmailOptIn !== false}
            aria-labelledby="promotion-preference-label"
            checked={account?.promotionEmailOptIn !== false}
            disabled={isSavingPromotionPreference}
            onChange={(event) => onPromotionEmailPreferenceChange(event.target.checked)}
            role="switch"
            type="checkbox"
          />
          <span aria-hidden="true" className="promotion-preference-switch-track">
            <span />
          </span>
        </label>
      </div>
    </>
  );
}
