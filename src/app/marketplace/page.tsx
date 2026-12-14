"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import Icon, { type IconName } from "@/components/backstage-icon";
import QuickCreateMenu, { type QuickCreateClub } from "@/components/quick-create-menu";
import {
  backstageRequest,
  createSponsorListing,
  createVendorListing,
  createVendorOrder,
  getGeoRecommendations,
  inquireSponsor,
  inquireVendor,
  listMyGoodiesQuotes,
  listSponsors,
  listVendorGoodiesRequests,
  listVendors,
  requestGoodiesQuote,
  responseEntity,
  responseList,
  universalConnect,
  type JsonRecord,
} from "@/lib/backstage-api";
import "@/components/backstage-dashboard.css";
import "./marketplace.css";

type RazorpayPayment = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckoutOptions = {
  key: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  order_id?: string;
  subscription_id?: string;
  handler: (payment: RazorpayPayment) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void };
  }
}

type ContactTarget = {
  kind: "vendor" | "sponsor" | "organizer";
  id: string;
  name: string;
  action: "inquiry" | "pitch" | "connect";
};

type MarketplaceTab = "vendors" | "sponsors" | "goodies" | "quotes" | "vendor-requests" | "nearby";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getLocalDateInputValue(): string {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

async function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return;

  const existingScript = document.querySelector<HTMLScriptElement>(
    'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
  );
  if (existingScript) {
    await new Promise<void>((resolve, reject) => {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Could not load Razorpay checkout.")), { once: true });
    });
    if (window.Razorpay) return;
    throw new Error("Razorpay checkout did not initialize.");
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => {
      if (window.Razorpay) resolve();
      else reject(new Error("Razorpay checkout did not initialize."));
    };
    script.onerror = () => reject(new Error("Could not load Razorpay checkout."));
    document.body.appendChild(script);
  });
}

const navItems: { id: string; label: string; mobileLabel: string; icon: IconName; href: string }[] = [
  { id: "overview", label: "Overview", mobileLabel: "Home", icon: "home", href: "/dashboard" },
  { id: "explore", label: "Explore clubs", mobileLabel: "Explore", icon: "search", href: "/communities" },
  { id: "my-clubs", label: "Your clubs", mobileLabel: "Clubs", icon: "users", href: "/my-clubs" },
  { id: "tickets", label: "My tickets", mobileLabel: "Tickets", icon: "ticket", href: "/tickets" },
  { id: "marketplace", label: "Marketplace", mobileLabel: "Market", icon: "sparkles", href: "/marketplace" },
  { id: "account", label: "Account & plan", mobileLabel: "Account", icon: "user", href: "/profile" },
];

export default function MarketplacePage() {
  const { isLoading: authLoading, token, user, signOut } = useAuth();
  const [tab, setTab] = useState<MarketplaceTab>("vendors");
  const [notice, setNotice] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [quotes, setQuotes] = useState<JsonRecord[]>([]);
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [quotesError, setQuotesError] = useState("Sign in to view your quote history.");
  const [vendorRequests, setVendorRequests] = useState<JsonRecord[]>([]);
  const [vendorRequestsError, setVendorRequestsError] = useState("Sign in to view vendor leads.");
  const [vendorRequestsLoading, setVendorRequestsLoading] = useState(false);
  const [vendorReqCity, setVendorReqCity] = useState("");
  const [vendors, setVendors] = useState<JsonRecord[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState("");
  const [sponsors, setSponsors] = useState<JsonRecord[]>([]);
  const [sponsorsLoading, setSponsorsLoading] = useState(true);
  const [sponsorsError, setSponsorsError] = useState("");

  // Filters
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorFilterCity, setVendorFilterCity] = useState("");
  const [vendorFilterCategory, setVendorFilterCategory] = useState("");
  const [sponsorSearch, setSponsorSearch] = useState("");
  const [sponsorFilterCity, setSponsorFilterCity] = useState("");

  // Geo recommendations
  const [nearbyEvents, setNearbyEvents] = useState<JsonRecord[]>([]);
  const [nearbyVendors, setNearbyVendors] = useState<JsonRecord[]>([]);
  const [nearbySponsors, setNearbySponsors] = useState<JsonRecord[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  // Goodies form
  const [itemName, setItemName] = useState("");
  const [itemQty, setItemQty] = useState("100");
  const [itemNotes, setItemNotes] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [budgetInr, setBudgetInr] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [goodiesBusy, setGoodiesBusy] = useState(false);

  // Vendor form
  const [vendorName, setVendorName] = useState("");
  const [vendorCategory, setVendorCategory] = useState("photography");
  const [vendorCity, setVendorCity] = useState("");
  const [vendorEmail, setVendorEmail] = useState("");
  const [vendorPrice, setVendorPrice] = useState("");
  const [vendorDesc, setVendorDesc] = useState("");
  const [vendorBusy, setVendorBusy] = useState(false);
  const [vendorPhone, setVendorPhone] = useState("");
  const [vendorWebsite, setVendorWebsite] = useState("");

  // Sponsor form
  const [companyName, setCompanyName] = useState("");
  const [sponsorCity, setSponsorCity] = useState("");
  const [budgetRange, setBudgetRange] = useState("₹10,000 - ₹50,000");
  const [sponsorEmail, setSponsorEmail] = useState("");
  const [sponsorDesc, setSponsorDesc] = useState("");
  const [sponsorWebsite, setSponsorWebsite] = useState("");
  const [sponsorIndustries, setSponsorIndustries] = useState<string[]>(["tech"]);
  const [sponsorTypes, setSponsorTypes] = useState<string[]>(["cash", "swag"]);
  const [sponsorBusy, setSponsorBusy] = useState(false);
  const [contactTarget, setContactTarget] = useState<ContactTarget | null>(null);
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactEventTitle, setContactEventTitle] = useState("");
  const [contactBusy, setContactBusy] = useState(false);
  const [manageableClubs, setManageableClubs] = useState<QuickCreateClub[]>([]);
  const [planLabel, setPlanLabel] = useState("FREE");
  const [avatarUrl, setAvatarUrl] = useState("");

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const rawAccount = localStorage.getItem("backstage_account_profile");
        if (rawAccount) {
          const parsed = JSON.parse(rawAccount) as {
            account?: { backstagePaid?: boolean; avatar_url?: string; avatarUrl?: string; photoURL?: string; photoUrl?: string };
            plan?: { planCode?: string; isPaid?: boolean };
          };
          const code = parsed.plan?.planCode || (parsed.plan?.isPaid || parsed.account?.backstagePaid ? "PAID_PRO" : "FREE");
          setPlanLabel(code);
          const av = parsed.account?.avatar_url || parsed.account?.avatarUrl || parsed.account?.photoURL || parsed.account?.photoUrl || "";
          if (av) setAvatarUrl(av);
        }
        const rawClubs = localStorage.getItem("backstage_my_clubs");
        if (rawClubs) {
          const clubs = JSON.parse(rawClubs) as Array<JsonRecord>;
          const manageable = clubs
            .filter((club) => {
              const role = String(club.role || club.membershipRole || "").toUpperCase();
              return Boolean(
                club.isOwner ||
                  club.isOrganizer ||
                  club.isCreator ||
                  ["OWNER", "ORGANIZER", "CREATOR", "ADMIN", "CO_ORGANIZER"].includes(role),
              );
            })
            .map((club) => ({
              id: String(club.id || club._id || ""),
              slug: typeof club.slug === "string" ? club.slug : undefined,
              name: String(club.name || "Club"),
            }))
            .filter((club) => Boolean(club.id));
          setManageableClubs(manageable);
        }
      } catch {
        // Ignore malformed localStorage cache.
      }
    });

    if (!token) {
      return () => {
        active = false;
      };
    }
    void backstageRequest<JsonRecord>("/backstage/me", token)
      .then((res) => {
        if (!active) return;
        const plan = res.plan as { planCode?: string; isPaid?: boolean } | undefined;
        const account = res.user as { backstagePaid?: boolean; avatar_url?: string; avatarUrl?: string; photoURL?: string; photoUrl?: string } | undefined;
        const code = plan?.planCode || (plan?.isPaid || account?.backstagePaid ? "PAID_PRO" : "FREE");
        setPlanLabel(code);
        const av = account?.avatar_url || account?.avatarUrl || account?.photoURL || account?.photoUrl || "";
        if (av) setAvatarUrl(av);
      })
      .catch(() => {});
    void backstageRequest<JsonRecord>("/backstage/my-clubs", token)
      .then((res) => {
        if (!active) return;
        const clubs = responseList<JsonRecord>(res, "clubs");
        const manageable = clubs
          .filter((club) => {
            const role = String(club.role || club.membershipRole || "").toUpperCase();
            return Boolean(
              club.isOwner ||
                club.isOrganizer ||
                club.isCreator ||
                ["OWNER", "ORGANIZER", "CREATOR", "ADMIN", "CO_ORGANIZER"].includes(role),
            );
          })
          .map((club) => ({
            id: String(club.id || club._id || ""),
            slug: typeof club.slug === "string" ? club.slug : undefined,
            name: String(club.name || "Club"),
          }))
          .filter((club) => Boolean(club.id));
        setManageableClubs(manageable);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  function showNotice(message: string, type: "success" | "error" | "info" = "success") {
    setNotice({ message, type });
  }

  useEffect(() => {
    let active = true;
    void listVendors()
      .then((res) => {
        if (active) setVendors(responseList<JsonRecord>(res, "vendors"));
      })
      .catch((error: unknown) => {
        if (active) setVendorsError(getErrorMessage(error, "Could not load vendors."));
      })
      .finally(() => {
        if (active) setVendorsLoading(false);
      });
    void listSponsors()
      .then((res) => {
        if (active) setSponsors(responseList<JsonRecord>(res, "sponsors"));
      })
      .catch((error: unknown) => {
        if (active) setSponsorsError(getErrorMessage(error, "Could not load sponsors."));
      })
      .finally(() => {
        if (active) setSponsorsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setQuotesLoading(true);
      setQuotes([]);
      setQuotesError("");
      void listMyGoodiesQuotes(token)
        .then((res) => {
          if (active) setQuotes(responseList<JsonRecord>(res, "quotes"));
        })
        .catch((error: unknown) => {
          if (active) setQuotesError(getErrorMessage(error, "Could not load your quote history."));
        })
        .finally(() => {
          if (active) setQuotesLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (tab !== "vendor-requests" || !token) return;
    let active = true;
    setVendorRequestsLoading(true);
    setVendorRequestsError("");
    void listVendorGoodiesRequests(token)
      .then((res) => {
        if (!active) return;
        setVendorRequests(responseList<JsonRecord>(res, "requests"));
        setVendorRequestsError("");
      })
      .catch((error: unknown) => {
        if (active) setVendorRequestsError(getErrorMessage(error, "Could not load vendor requests."));
      })
      .finally(() => {
        if (active) setVendorRequestsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, token]);

  async function refreshVendors(resetFilters = false) {
    setVendorsLoading(true);
    setVendorsError("");
    try {
      const res = await listVendors({
        category: resetFilters ? undefined : vendorFilterCategory.trim() || undefined,
        city: resetFilters ? undefined : vendorFilterCity.trim() || undefined,
        search: resetFilters ? undefined : vendorSearch.trim() || undefined,
      });
      setVendors(responseList<JsonRecord>(res, "vendors"));
      if (resetFilters) {
        setVendorFilterCategory("");
        setVendorFilterCity("");
        setVendorSearch("");
      }
    } catch (error) {
      setVendorsError(getErrorMessage(error, "Could not load vendors."));
    } finally {
      setVendorsLoading(false);
    }
  }

  async function refreshSponsors(resetFilters = false) {
    setSponsorsLoading(true);
    setSponsorsError("");
    try {
      const res = await listSponsors({
        city: resetFilters ? undefined : sponsorFilterCity.trim() || undefined,
        search: resetFilters ? undefined : sponsorSearch.trim() || undefined,
      });
      setSponsors(responseList<JsonRecord>(res, "sponsors"));
      if (resetFilters) {
        setSponsorFilterCity("");
        setSponsorSearch("");
      }
    } catch (error) {
      setSponsorsError(getErrorMessage(error, "Could not load sponsors."));
    } finally {
      setSponsorsLoading(false);
    }
  }

  async function refreshQuotes(): Promise<boolean> {
    if (!token) {
      setQuotesError("Sign in to view your quote history.");
      return false;
    }
    setQuotesLoading(true);
    setQuotesError("");
    try {
      const res = await listMyGoodiesQuotes(token);
      setQuotes(responseList<JsonRecord>(res, "quotes"));
      return true;
    } catch (error) {
      setQuotesError(getErrorMessage(error, "Could not load your quote history."));
      return false;
    } finally {
      setQuotesLoading(false);
    }
  }

  async function refreshVendorRequests(city = vendorReqCity.trim()) {
    if (!token) {
      setVendorRequestsError("Sign in to view vendor leads.");
      return;
    }
    setVendorRequestsLoading(true);
    setVendorRequestsError("");
    try {
      const res = await listVendorGoodiesRequests(token, city || undefined);
      setVendorRequests(responseList<JsonRecord>(res, "requests"));
    } catch (error) {
      setVendorRequestsError(getErrorMessage(error, "Could not load vendor requests."));
    } finally {
      setVendorRequestsLoading(false);
    }
  }

  function openContact(target: ContactTarget) {
    setContactTarget(target);
    setContactSubject(target.action === "pitch" ? "Sponsorship inquiry" : target.kind === "vendor" ? "Event collaboration" : "Quotation for your Backstage goodies request");
    setContactMessage(
      target.action === "inquiry"
        ? "Interested in your services for an upcoming Backstage event."
        : target.action === "pitch"
          ? "Looking for event sponsorship."
          : "",
    );
    setContactEventTitle("");
    setNotice(null);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabOrder: MarketplaceTab[] = ["vendors", "sponsors", "goodies", "quotes", "vendor-requests", "nearby"];
    const currentIndex = tabOrder.indexOf(tab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabOrder.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabOrder.length) % tabOrder.length;
    const nextTab = tabOrder[nextIndex];
    setTab(nextTab);
    const tabId = nextTab === "vendor-requests" ? "requests" : nextTab;
    document.getElementById(`marketplace-tab-${tabId}`)?.focus();
    if (nextTab === "nearby" && !nearbyEvents.length && !nearbyVendors.length && !nearbySponsors.length) {
      loadNearbyRecommendations();
    }
  }

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !contactTarget) {
      showNotice("Sign in to contact marketplace members.", "error");
      return;
    }

    setContactBusy(true);
    setNotice(null);
    try {
      if (contactTarget.action === "inquiry") {
        await inquireVendor(token, contactTarget.id, { message: contactMessage.trim() });
      } else if (contactTarget.action === "pitch") {
        await inquireSponsor(token, contactTarget.id, {
          eventTitle: contactEventTitle.trim(),
          message: contactMessage.trim(),
        });
      } else {
        await universalConnect(token, {
          targetType: contactTarget.kind,
          targetId: contactTarget.id,
          subject: contactSubject.trim(),
          message: contactMessage.trim(),
        });
      }

      showNotice(
        contactTarget.action === "inquiry"
          ? `Inquiry sent to ${contactTarget.name}.`
          : contactTarget.action === "pitch"
            ? `Pitch sent to ${contactTarget.name}.`
            : `Message sent to ${contactTarget.name}.`,
      );
      setContactTarget(null);
    } catch (error) {
      showNotice(getErrorMessage(error, "Could not send your message."), "error");
    } finally {
      setContactBusy(false);
    }
  }

  function loadNearbyRecommendations() {
    if (nearbyLoading) return;
    if (!navigator.geolocation) {
      showNotice("Geolocation is not supported in this browser.", "error");
      return;
    }
    setNearbyLoading(true);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await getGeoRecommendations(pos.coords.latitude, pos.coords.longitude, 50, token || "");
          setNearbyEvents(responseList<JsonRecord>(res, "events"));
          setNearbyVendors(responseList<JsonRecord>(res, "vendors"));
          setNearbySponsors(responseList<JsonRecord>(res, "sponsors"));
          showNotice("Nearby recommendations updated.", "success");
        } catch (err) {
          showNotice(getErrorMessage(err, "Could not load nearby recommendations."), "error");
        } finally {
          setNearbyLoading(false);
        }
      },
      () => {
        setNearbyLoading(false);
        showNotice("Location access denied. Enable location to see nearby recommendations.", "error");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <div className="workspace marketplace-workspace">
      <aside className="workspace-sidebar">
        <Link className="workspace-brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></span>
          <div>
            <strong>backstage</strong>
            <small>by SoftBridge Labs</small>
          </div>
        </Link>
        <div className="sidebar-label">YOUR SPACE</div>
        <nav aria-label="Main navigation" className="workspace-nav">
          {navItems.map((item) => (
            <Link
              key={item.id}
              className={`workspace-nav-item ${item.id === "marketplace" ? "is-active" : ""}`}
              href={item.href}
            >
              <span className="nav-icon"><Icon name={item.icon} size={18} /></span>
              <span className="nav-label-full">{item.label}</span>
              <span className="nav-label-mobile">{item.mobileLabel}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-profile">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt="" className="profile-avatar profile-avatar-image" height={40} src={avatarUrl} width={40} />
          ) : (
            <span className="profile-avatar">
              {(user?.name || user?.email || "B").slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="profile-copy">
            <strong>{user?.name || "Backstage Member"}</strong>
            <small>{planLabel} member</small>
          </span>
          <button aria-label="Sign out" className="profile-signout" onClick={signOut} title="Sign out" type="button">
            <Icon name="power-off" size={17} />
          </button>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-breadcrumb">
            <span>Backstage</span>
            <span aria-hidden="true">/</span>
            <strong>Marketplace</strong>
          </div>
          <div className="workspace-top-actions">
            <QuickCreateMenu manageableClubs={manageableClubs} />
          </div>
        </header>

        <main className="workspace-content">
          <div className="page-heading-row marketplace-heading">
            <div>
              <div className="section-eyebrow">BACKSTAGE MARKETPLACE</div>
              <h1>Goodies, Vendors &amp; Sponsors</h1>
              <p>Everything you need to bring your next community event to life—from trusted local services to sponsors and event-ready goodies.</p>
              {!authLoading && !token && (
                <p className="marketplace-auth-note">
                  Browsing as a guest. <Link href="/">Sign in</Link> to contact members, request quotes, or publish a listing.
                </p>
              )}
            </div>
            <div className="marketplace-heading-note">
              <span aria-hidden="true">✦</span>
              <div><strong>Built for community events</strong><small>Discover, connect, and make it happen.</small></div>
            </div>
          </div>

          <div className="my-clubs-tabs marketplace-tabs" onKeyDown={handleTabKeyDown} role="tablist" aria-label="Marketplace sections">
            <button aria-controls="marketplace-panel" aria-selected={tab === "vendors"} className={`my-clubs-tab ${tab === "vendors" ? "is-active" : ""}`} id="marketplace-tab-vendors" onClick={() => setTab("vendors")} role="tab" type="button">
              Vendors (₹49 Forever)
            </button>
            <button aria-controls="marketplace-panel" aria-selected={tab === "sponsors"} className={`my-clubs-tab ${tab === "sponsors" ? "is-active" : ""}`} id="marketplace-tab-sponsors" onClick={() => setTab("sponsors")} role="tab" type="button">
              Sponsors (Free)
            </button>
            <button aria-controls="marketplace-panel" aria-selected={tab === "goodies"} className={`my-clubs-tab ${tab === "goodies" ? "is-active" : ""}`} id="marketplace-tab-goodies" onClick={() => setTab("goodies")} role="tab" type="button">
              Request Goodies
            </button>
            <button aria-controls="marketplace-panel" aria-selected={tab === "quotes"} className={`my-clubs-tab ${tab === "quotes" ? "is-active" : ""}`} id="marketplace-tab-quotes" onClick={() => setTab("quotes")} role="tab" type="button">
              My Quotes ({token ? quotes.length : 0})
            </button>
            <button aria-controls="marketplace-panel" aria-selected={tab === "vendor-requests"} className={`my-clubs-tab ${tab === "vendor-requests" ? "is-active" : ""}`} id="marketplace-tab-requests" onClick={() => setTab("vendor-requests")} role="tab" type="button">
              Vendor Leads{token && vendorRequests.length ? ` (${vendorRequests.length})` : ""}
            </button>
            <button
              aria-controls="marketplace-panel"
              aria-selected={tab === "nearby"}
              className={`my-clubs-tab ${tab === "nearby" ? "is-active" : ""}`}
              id="marketplace-tab-nearby"
              onClick={() => {
                setTab("nearby");
                if (!nearbyLoading && !nearbyEvents.length && !nearbyVendors.length && !nearbySponsors.length) {
                  loadNearbyRecommendations();
                }
              }}
              role="tab"
              type="button"
            >
              Nearby
            </button>
          </div>

          {notice && (
            <div className={`marketplace-notice is-${notice.type}`} role={notice.type === "error" ? "alert" : "status"}>
              <span aria-hidden="true">{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>
              <p>{notice.message}</p>
              <button aria-label="Dismiss message" onClick={() => setNotice(null)} type="button">×</button>
            </div>
          )}

          {tab === "goodies" && (
            <section aria-labelledby="marketplace-tab-goodies" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading">
                <div><span className="marketplace-kicker">PLAN YOUR EVENT</span><h2>Request a goodies quote</h2></div>
                <span className="marketplace-free-badge">Free to request</span>
              </div>
              <p className="marketplace-description">Tell local suppliers what you need. We’ll send your request to our vendor network so they can get back to you with a quote.</p>
              <form
                className="dialog-form marketplace-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return showNotice("Sign in to request a goodies quotation.", "error");
                  setGoodiesBusy(true);
                  setNotice(null);
                  try {
                    await requestGoodiesQuote(token, {
                      items: [{
                        name: itemName.trim(),
                        quantity: Number(itemQty),
                        notes: itemNotes.trim() || undefined,
                      }],
                      deliveryCity: deliveryCity.trim(),
                      neededBy: neededBy || undefined,
                      budgetInr: budgetInr ? Number(budgetInr) : undefined,
                    });
                    setItemName("");
                    setItemQty("100");
                    setItemNotes("");
                    setDeliveryCity("");
                    setBudgetInr("");
                    setNeededBy("");
                    const quotesReloaded = await refreshQuotes();
                    setTab("quotes");
                    showNotice(
                      quotesReloaded
                        ? "Your goodies request has been submitted."
                        : "Your request was submitted, but we couldn’t refresh your quote history.",
                      quotesReloaded ? "success" : "info",
                    );
                  } catch (error) {
                    showNotice(getErrorMessage(error, "Could not submit your goodies request."), "error");
                  } finally {
                    setGoodiesBusy(false);
                  }
                }}
              >
                <div className="dialog-field-grid">
                  <label>Item name<input required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Custom T-Shirts" /></label>
                  <label>Quantity<input required type="number" min={1} step={1} value={itemQty} onChange={(e) => setItemQty(e.target.value)} /></label>
                  <label>Delivery city<input required value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} placeholder="e.g. Bengaluru" /></label>
                  <label>Budget (INR) <span className="marketplace-optional">Optional</span><input type="number" min={0} step={100} value={budgetInr} onChange={(e) => setBudgetInr(e.target.value)} placeholder="35000" /></label>
                  <label>Needed by <span className="marketplace-optional">Optional</span><input type="date" min={getLocalDateInputValue()} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} /></label>
                </div>
                <label>Details for suppliers <span className="marketplace-optional">Optional</span><textarea rows={3} value={itemNotes} onChange={(e) => setItemNotes(e.target.value)} placeholder="Add sizes, print requirements, delivery details, or other preferences." /></label>
                <div className="marketplace-form-footer">
                  <span>Your request is only shared with relevant suppliers.</span>
                  <button className="button button-dark" disabled={goodiesBusy} type="submit">
                    {goodiesBusy ? "Submitting request…" : "Request a quote"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {tab === "quotes" && (
            <section aria-labelledby="marketplace-tab-quotes" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading">
                <div><span className="marketplace-kicker">YOUR REQUESTS</span><h2>Goodies quote history</h2></div>
                <button className="button button-dark" onClick={() => setTab("goodies")} type="button">
                  <Icon name="plus" size={15} /> New request
                </button>
              </div>
              {!token ? (
                <div className="marketplace-empty">
                  <strong>Sign in to view your quotes</strong>
                  <p>Your goodies requests are private to your account.</p>
                  <Link className="button button-dark" href="/">Sign in</Link>
                </div>
              ) : quotesLoading ? (
                <div className="loading-panel"><span className="button-spinner" /> Loading your quotes…</div>
              ) : quotesError ? (
                <div className="marketplace-empty is-error" role="alert">
                  <strong>Couldn’t load your quotes</strong><p>{quotesError}</p>
                  {token && <button className="button button-mini button-outline" onClick={() => void refreshQuotes()} type="button">Try again</button>}
                </div>
              ) : quotes.length ? (
                <ul className="members-list">
                  {quotes.map((q, idx) => {
                    const items = Array.isArray(q.items) ? (q.items as Array<{ name?: string; quantity?: number }>) : [];
                    const requestId = String(q._id || q.id || idx);
                    return <li key={requestId} className="member-row marketplace-listing">
                      <div className="marketplace-listing-copy">
                        <strong>{items.map((i) => `${i.quantity ?? ""}× ${i.name ?? "Item"}`).join(", ") || "Goodies request"}</strong>
                        <p>{String(q.deliveryCity || "City")}{q.budgetInr ? ` · Budget ₹${String(q.budgetInr)}` : ""}{q.neededBy ? ` · Needed by ${new Date(String(q.neededBy)).toLocaleDateString()}` : ""}</p>
                      </div>
                      <span className={`marketplace-status status-${String(q.status || "pending").toLowerCase()}`}>{String(q.status || "Pending").replace(/_/g, " ")}</span>
                    </li>;
                  })}
                </ul>
              ) : (
                <div className="marketplace-empty">
                  <span className="marketplace-empty-icon" aria-hidden="true">✦</span>
                  <strong>No quote requests yet</strong>
                  <p>Your goodies requests and their latest status will appear here.</p>
                  <button className="button button-dark" onClick={() => setTab("goodies")} type="button">Request a quote</button>
                </div>
              )}
            </section>
          )}

          {tab === "vendor-requests" && (
            <section aria-labelledby="marketplace-tab-requests" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading marketplace-panel-heading-wrap">
                <div><span className="marketplace-kicker">FOR ACTIVE SUPPLIERS</span><h2>Open goodies requests</h2><p className="marketplace-description">Connect with organizers looking for event swag and merchandise.</p></div>
                <form
                  className="marketplace-inline-filter"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void refreshVendorRequests();
                  }}
                >
                  <input
                    aria-label="Filter requests by city"
                    placeholder="Filter by city…"
                    value={vendorReqCity}
                    onChange={(e) => setVendorReqCity(e.target.value)}
                  />
                  <button className="button button-dark" disabled={vendorRequestsLoading} type="submit">{vendorRequestsLoading ? "Loading…" : "Apply filter"}</button>
                </form>
              </div>
              {!token ? (
                <div className="marketplace-empty">
                  <strong>Sign in to browse vendor leads</strong>
                  <p>Goodies requests are available to signed-in marketplace members.</p>
                  <Link className="button button-dark" href="/">Sign in</Link>
                </div>
              ) : vendorRequestsLoading ? (
                <div className="loading-panel"><span className="button-spinner" /> Loading open requests…</div>
              ) : vendorRequestsError ? (
                <div className="marketplace-empty is-error" role="alert">
                  <strong>Vendor leads unavailable</strong><p>{vendorRequestsError}</p>
                  {token ? <button className="button button-mini button-outline" onClick={() => void refreshVendorRequests()} type="button">Try again</button> : null}
                </div>
              ) : vendorRequests.length ? (
                <ul className="members-list">
                  {vendorRequests.map((req, idx) => {
                    const items = Array.isArray(req.items) ? (req.items as Array<{ name?: string; quantity?: number; notes?: string }>) : [];
                    return (
                      <li key={String(req._id || req.id || idx)} className="member-row marketplace-listing">
                        <div className="marketplace-listing-copy">
                          <strong>{items.map((i) => `${i.quantity ?? ""}× ${i.name ?? "Item"}`).join(", ") || "Goodies request"}</strong>
                          <p>{String(req.deliveryCity || "Any city")}{req.budgetInr ? ` · Budget ₹${String(req.budgetInr)}` : " · Flexible budget"}{req.neededBy ? ` · Needed by ${new Date(String(req.neededBy)).toLocaleDateString()}` : ""}</p>
                          {items.some((item) => item.notes) && <small>{items.map((item) => item.notes).filter(Boolean).join(" · ")}</small>}
                        </div>
                        {req.userId && token ? (
                          <button
                            className="button button-dark"
                            onClick={() => openContact({
                              kind: "organizer",
                              id: String(req.userId),
                              name: "organizer",
                              action: "connect",
                            })}
                            type="button"
                          >
                            Send a quote
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="marketplace-empty">
                  <span className="marketplace-empty-icon" aria-hidden="true">✦</span>
                  <strong>No open requests right now</strong>
                  <p>Check back later for new event merchandise opportunities.</p>
                </div>
              )}
            </section>
          )}

          {tab === "vendors" && (
            <section aria-labelledby="marketplace-tab-vendors" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading">
                <div><span className="marketplace-kicker">FIND EVENT SERVICES</span><h2>Trusted event vendors</h2></div>
                <span className="marketplace-price-badge">List once · ₹49 forever</span>
              </div>
              <p className="marketplace-description">Discover local event professionals, or list your own business with a one-time payment.</p>
              <form
                className="club-search marketplace-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  void refreshVendors();
                }}
              >
                <label className="search-field">
                  <span className="sr-only">Search vendors</span>
                  <input placeholder="Search vendors…" value={vendorSearch} onChange={(e) => setVendorSearch(e.target.value)} />
                </label>
                <label className="filter-field">
                  <span>Category</span>
                  <input placeholder="e.g. photography" value={vendorFilterCategory} onChange={(e) => setVendorFilterCategory(e.target.value)} />
                </label>
                <label className="filter-field">
                  <span>City</span>
                  <input placeholder="e.g. Bengaluru" value={vendorFilterCity} onChange={(e) => setVendorFilterCity(e.target.value)} />
                </label>
                <button className="button button-dark" disabled={vendorsLoading} type="submit">{vendorsLoading ? "Searching…" : "Search"}</button>
              </form>
              {vendorsLoading ? (
                <div className="loading-panel"><span className="button-spinner" /> Finding vendors…</div>
              ) : vendorsError ? (
                <div className="marketplace-empty is-error" role="alert">
                  <strong>Vendors couldn’t be loaded</strong><p>{vendorsError}</p>
                  <button className="button button-mini button-outline" onClick={() => void refreshVendors()} type="button">Try again</button>
                </div>
              ) : vendors.length ? (
                <ul className="members-list marketplace-grid">
                  {vendors.map((v, idx) => {
                    const vid = String(v._id || v.id || "");
                    const vendorTitle = String(v.businessName || "Vendor");
                    return <li key={vid || `${vendorTitle}-${idx}`} className="member-row marketplace-card">
                      <span className="marketplace-card-icon" aria-hidden="true">{vendorTitle.slice(0, 1).toUpperCase()}</span>
                      <div className="marketplace-card-copy">
                        <strong>{vendorTitle}</strong>
                        <p>{String(v.category || "Event services").replace(/_/g, " ")}{v.city ? ` · ${String(v.city)}` : ""}</p>
                        {v.description ? <small>{String(v.description)}</small> : null}
                        {v.startingPriceInr ? <span className="marketplace-card-price">From ₹{String(v.startingPriceInr)}</span> : null}
                      </div>
                      <div className="marketplace-card-actions">
                        <button className="button button-outline" disabled={!vid || !token} onClick={() => openContact({ kind: "vendor", id: vid, name: vendorTitle, action: "inquiry" })} type="button">Inquire</button>
                        <button className="button button-dark" disabled={!vid || !token} onClick={() => openContact({ kind: "vendor", id: vid, name: vendorTitle, action: "connect" })} type="button">Connect</button>
                      </div>
                    </li>;
                  })}
                </ul>
              ) : (
                <div className="marketplace-empty">
                  <span className="marketplace-empty-icon" aria-hidden="true">⌕</span>
                  <strong>No vendors found</strong>
                  <p>Try a different search or city, or be the first to list your services.</p>
                </div>
              )}
              {token && vendorRequests.length > 0 && (
                <div className="marketplace-leads-preview">
                  <div><strong>Goodies requests</strong><span>{vendorRequests.length} active leads</span></div>
                  <button className="button button-mini button-outline" onClick={() => setTab("vendor-requests")} type="button">View requests</button>
                </div>
              )}
              <hr className="marketplace-divider" />
              <div className="marketplace-form-intro">
                <div><span className="marketplace-kicker">GROW YOUR BUSINESS</span><h3>List your vendor business</h3></div>
                <span className="marketplace-price-badge">One-time ₹49</span>
              </div>
              <p className="marketplace-description">Your listing stays in the directory forever. We’ll ask you to complete payment before publishing.</p>
              <form
                className="dialog-form marketplace-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return showNotice("Sign in to list your business as a vendor.", "error");
                  setVendorBusy(true);
                  setNotice(null);
                  let checkoutOpened = false;
                  try {
                    const orderRes = await createVendorOrder(token);
                    const order = responseEntity<{ id?: string; amount?: number; currency?: string }>(orderRes, "order");
                    const keyValue = responseEntity<unknown>(orderRes, "keyId");
                    const keyId = typeof keyValue === "string" ? keyValue : "";
                    const amount = order?.amount == null ? 4900 : Number(order.amount);
                    if (!order?.id || !keyId || !Number.isFinite(amount) || amount <= 0) {
                      throw new Error("The payment service returned an invalid checkout order.");
                    }
                    await loadRazorpay();
                    if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable in this browser.");
                    const checkout = new window.Razorpay({
                      key: keyId,
                      amount,
                      currency: order.currency || "INR",
                      name: "Backstage",
                      description: "Vendor Directory Forever Listing (₹49)",
                      order_id: order.id,
                      handler: async (payment) => {
                        try {
                          await createVendorListing(token, {
                            businessName: vendorName.trim(),
                            category: vendorCategory,
                            city: vendorCity.trim(),
                            description: vendorDesc.trim(),
                            contactEmail: vendorEmail.trim(),
                            contactPhone: vendorPhone.trim() || undefined,
                            website: vendorWebsite.trim() || undefined,
                            startingPriceInr: vendorPrice ? Number(vendorPrice) : undefined,
                            razorpay_order_id: payment.razorpay_order_id,
                            razorpay_payment_id: payment.razorpay_payment_id,
                            razorpay_signature: payment.razorpay_signature,
                          });
                          setVendorName("");
                          setVendorCity("");
                          setVendorEmail("");
                          setVendorPhone("");
                          setVendorWebsite("");
                          setVendorPrice("");
                          setVendorDesc("");
                          await refreshVendors(true);
                          setVendorPrice("");
                          showNotice("Your vendor listing is live.");
                        } catch (error) {
                          showNotice(getErrorMessage(error, "Payment was received, but we couldn’t publish your listing. Please contact support."), "error");
                        } finally {
                          setVendorBusy(false);
                        }
                      },
                      modal: {
                        ondismiss: () => {
                          setVendorBusy(false);
                          showNotice("Checkout closed. No listing was published.", "info");
                        },
                      },
                    });
                    checkout.open();
                    checkoutOpened = true;
                    showNotice("Complete payment in the secure checkout window.", "info");
                  } catch (error) {
                    showNotice(getErrorMessage(error, "Could not start vendor checkout."), "error");
                  } finally {
                    if (!checkoutOpened) setVendorBusy(false);
                  }
                }}
              >
                <fieldset className="marketplace-vendor-fields" disabled={vendorBusy}>
                  <div className="dialog-field-grid">
                    <label>Business name<input required value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="e.g. PixelFrame Photography" /></label>
                    <label>Category
                      <select value={vendorCategory} onChange={(e) => setVendorCategory(e.target.value)}>
                        <option value="photography">Photography</option>
                        <option value="catering">Catering</option>
                        <option value="venue">Venue</option>
                        <option value="av_tech">AV &amp; Tech</option>
                        <option value="decor">Decor</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label>City<input required value={vendorCity} onChange={(e) => setVendorCity(e.target.value)} placeholder="e.g. Bengaluru" /></label>
                    <label>Contact email<input required type="email" value={vendorEmail} onChange={(e) => setVendorEmail(e.target.value)} /></label>
                    <label>Starting price (INR) <span className="marketplace-optional">Optional</span><input type="number" min={0} step={100} value={vendorPrice} onChange={(e) => setVendorPrice(e.target.value)} /></label>
                    <label>Contact phone <span className="marketplace-optional">Optional</span><input type="tel" value={vendorPhone} onChange={(e) => setVendorPhone(e.target.value)} /></label>
                    <label>Website <span className="marketplace-optional">Optional</span><input type="url" value={vendorWebsite} onChange={(e) => setVendorWebsite(e.target.value)} placeholder="https://" /></label>
                  </div>
                  <label>Description<textarea required rows={2} value={vendorDesc} onChange={(e) => setVendorDesc(e.target.value)} placeholder="Describe your event services" /></label>
                  <div className="marketplace-form-footer">
                    <span>Secure one-time payment · No recurring charges</span>
                    <button className="button button-dark" disabled={vendorBusy || !token} type="submit">
                      {vendorBusy ? "Preparing checkout…" : "Continue to payment · ₹49"}
                    </button>
                  </div>
                </fieldset>
              </form>
            </section>
          )}

          {tab === "sponsors" && (
            <section aria-labelledby="marketplace-tab-sponsors" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading">
                <div><span className="marketplace-kicker">PARTNER WITH EVENTS</span><h2>Find event sponsors</h2></div>
                <span className="marketplace-free-badge">Free listings</span>
              </div>
              <p className="marketplace-description">Explore companies looking to support communities, or create a free listing to share your sponsorship opportunities.</p>
              <form
                className="club-search marketplace-search marketplace-search-sponsors"
                onSubmit={(e) => {
                  e.preventDefault();
                  void refreshSponsors();
                }}
              >
                <label className="search-field">
                  <span className="sr-only">Search sponsors</span>
                  <input placeholder="Search sponsors…" value={sponsorSearch} onChange={(e) => setSponsorSearch(e.target.value)} />
                </label>
                <label className="filter-field">
                  <span>City</span>
                  <input placeholder="e.g. Bengaluru" value={sponsorFilterCity} onChange={(e) => setSponsorFilterCity(e.target.value)} />
                </label>
                <button className="button button-dark" disabled={sponsorsLoading} type="submit">{sponsorsLoading ? "Searching…" : "Search"}</button>
              </form>
              {sponsorsLoading ? (
                <div className="loading-panel"><span className="button-spinner" /> Finding sponsors…</div>
              ) : sponsorsError ? (
                <div className="marketplace-empty is-error" role="alert">
                  <strong>Sponsors couldn’t be loaded</strong><p>{sponsorsError}</p>
                  <button className="button button-mini button-outline" onClick={() => void refreshSponsors()} type="button">Try again</button>
                </div>
              ) : sponsors.length ? (
                <ul className="members-list marketplace-grid">
                  {sponsors.map((s, idx) => {
                    const sid = String(s._id || s.id || "");
                    const sponsorTitle = String(s.companyName || "Sponsor");
                    return <li key={sid || `${sponsorTitle}-${idx}`} className="member-row marketplace-card">
                      <span className="marketplace-card-icon marketplace-sponsor-icon" aria-hidden="true">{sponsorTitle.slice(0, 1).toUpperCase()}</span>
                      <div className="marketplace-card-copy">
                        <strong>{sponsorTitle}</strong>
                        <p>{String(s.city || "Location not listed")}{s.budgetRange ? ` · ${String(s.budgetRange)}` : ""}</p>
                        {Array.isArray(s.industries) && s.industries.length > 0 ? <small>{s.industries.map(String).join(" · ")}</small> : null}
                        {s.description ? <small>{String(s.description)}</small> : null}
                      </div>
                      <div className="marketplace-card-actions">
                        <button className="button button-outline" disabled={!sid || !token} onClick={() => openContact({ kind: "sponsor", id: sid, name: sponsorTitle, action: "pitch" })} type="button">Pitch your event</button>
                        <button className="button button-dark" disabled={!sid || !token} onClick={() => openContact({ kind: "sponsor", id: sid, name: sponsorTitle, action: "connect" })} type="button">Connect</button>
                      </div>
                    </li>;
                  })}
                </ul>
              ) : (
                <div className="marketplace-empty">
                  <span className="marketplace-empty-icon" aria-hidden="true">✦</span>
                  <strong>No sponsors found</strong>
                  <p>Try another search, or add your organization to the directory.</p>
                </div>
              )}
              <hr className="marketplace-divider" />
              <div className="marketplace-form-intro">
                <div><span className="marketplace-kicker">SHARE YOUR OPPORTUNITY</span><h3>Create a sponsor listing</h3></div>
                <span className="marketplace-free-badge">Always free</span>
              </div>
              <form
                className="dialog-form marketplace-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return showNotice("Sign in to create a sponsor listing.", "error");
                  if (!sponsorIndustries.length || !sponsorTypes.length) {
                    showNotice("Choose at least one industry and sponsorship type.", "error");
                    return;
                  }
                  setSponsorBusy(true);
                  setNotice(null);
                  try {
                    await createSponsorListing(token, {
                      companyName: companyName.trim(),
                      industries: sponsorIndustries,
                      sponsorshipTypes: sponsorTypes,
                      budgetRange: budgetRange.trim(),
                      city: sponsorCity.trim(),
                      description: sponsorDesc.trim(),
                      website: sponsorWebsite.trim() || undefined,
                      contactEmail: sponsorEmail.trim(),
                    });
                    setCompanyName("");
                    setSponsorCity("");
                    setBudgetRange("₹10,000 - ₹50,000");
                    setSponsorEmail("");
                    setSponsorDesc("");
                    setSponsorWebsite("");
                    setSponsorIndustries(["tech"]);
                    setSponsorTypes(["cash", "swag"]);
                    await refreshSponsors(true);
                    showNotice("Your sponsor listing has been created.");
                  } catch (error) {
                    showNotice(getErrorMessage(error, "Could not create your sponsor listing."), "error");
                  } finally {
                    setSponsorBusy(false);
                  }
                }}
              >
                <div className="dialog-field-grid">
                  <label>Company name<input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></label>
                  <label>City<input required value={sponsorCity} onChange={(e) => setSponsorCity(e.target.value)} /></label>
                  <label>Budget range<input required value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} placeholder="e.g. ₹10,000 – ₹50,000" /></label>
                  <label>Contact email<input required type="email" value={sponsorEmail} onChange={(e) => setSponsorEmail(e.target.value)} /></label>
                  <label>Website <span className="marketplace-optional">Optional</span><input type="url" value={sponsorWebsite} onChange={(e) => setSponsorWebsite(e.target.value)} placeholder="https://" /></label>
                </div>
                <fieldset className="marketplace-choice-group">
                  <legend>Industries <span className="marketplace-optional">Choose at least one</span></legend>
                  <div className="marketplace-choice-list">
                    {[
                      ["tech", "Technology"],
                      ["education", "Education"],
                      ["food_beverage", "Food & beverage"],
                      ["lifestyle", "Lifestyle"],
                      ["finance", "Finance"],
                      ["other", "Other"],
                    ].map(([value, label]) => (
                      <label key={value} className="marketplace-choice">
                        <input checked={sponsorIndustries.includes(value)} onChange={(event) => setSponsorIndustries((current) => event.target.checked ? [...current, value] : current.filter((entry) => entry !== value))} type="checkbox" />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="marketplace-choice-group">
                  <legend>Sponsorship types <span className="marketplace-optional">Choose at least one</span></legend>
                  <div className="marketplace-choice-list">
                    {[
                      ["cash", "Funding"],
                      ["swag", "Swag & products"],
                      ["services", "Services"],
                    ].map(([value, label]) => (
                      <label key={value} className="marketplace-choice">
                        <input checked={sponsorTypes.includes(value)} onChange={(event) => setSponsorTypes((current) => event.target.checked ? [...current, value] : current.filter((entry) => entry !== value))} type="checkbox" />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>Description<textarea required rows={3} value={sponsorDesc} onChange={(e) => setSponsorDesc(e.target.value)} placeholder="What kind of events or communities are you looking to support?" /></label>
                <div className="marketplace-form-footer">
                  <span>Your listing is visible to event organizers.</span>
                  <button className="button button-dark" disabled={sponsorBusy || !token} type="submit">
                    {sponsorBusy ? "Creating listing…" : "Create free listing"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {tab === "nearby" && (
            <section aria-labelledby="marketplace-tab-nearby" className="members-panel marketplace-panel" id="marketplace-panel" role="tabpanel">
              <div className="marketplace-panel-heading marketplace-panel-heading-wrap">
                <div><span className="marketplace-kicker">AROUND YOU</span><h2>Nearby recommendations</h2><p className="marketplace-description">Events, vendors, and sponsors within 50 km of your location.</p></div>
                <button className="button button-outline" disabled={nearbyLoading} onClick={loadNearbyRecommendations} type="button">
                  {nearbyLoading ? "Locating…" : "Refresh location"}
                </button>
              </div>
              {nearbyLoading ? (
                <div className="loading-panel"><span className="button-spinner" /> Finding nearby events, vendors &amp; sponsors…</div>
              ) : (
                <>
                  <div className="marketplace-nearby-section">
                    <h3>Events <span>{nearbyEvents.length}</span></h3>
                    {nearbyEvents.length ? <ul className="members-list marketplace-grid">
                      {nearbyEvents.map((ev, idx) => {
                        const eventId = String(ev._id || ev.id || "");
                        return <li key={eventId || `${String(ev.title || "event")}-${idx}`} className="member-row marketplace-card">
                          <span className="marketplace-card-icon marketplace-event-icon" aria-hidden="true">↗</span>
                          <div className="marketplace-card-copy">
                            <strong>{String(ev.title || "Event")}</strong>
                            <p>{typeof ev.distanceKm === "number" && Number.isFinite(ev.distanceKm) ? `${ev.distanceKm.toFixed(1)} km away` : "Nearby"}</p>
                          </div>
                          {eventId && <Link className="button button-outline" href={`/event/${encodeURIComponent(eventId)}`}>View event</Link>}
                        </li>;
                      })}
                    </ul> : <p className="marketplace-inline-empty">No nearby events found.</p>}
                  </div>
                  <div className="marketplace-nearby-section">
                    <h3>Vendors <span>{nearbyVendors.length}</span></h3>
                    {nearbyVendors.length ? <ul className="members-list marketplace-grid">
                      {nearbyVendors.map((v, idx) => {
                        const vendorId = String(v._id || v.id || "");
                        const vendorTitle = String(v.businessName || "Vendor");
                        return <li key={vendorId || `${vendorTitle}-${idx}`} className="member-row marketplace-card">
                          <span className="marketplace-card-icon" aria-hidden="true">{vendorTitle.slice(0, 1).toUpperCase()}</span>
                          <div className="marketplace-card-copy">
                            <strong>{vendorTitle}</strong>
                            <p>{String(v.category || "Event services")}{typeof v.distanceKm === "number" && Number.isFinite(v.distanceKm) ? ` · ${v.distanceKm.toFixed(1)} km away` : ""}</p>
                          </div>
                          <button className="button button-dark" disabled={!vendorId || !token} onClick={() => openContact({ kind: "vendor", id: vendorId, name: vendorTitle, action: "connect" })} type="button">Connect</button>
                        </li>;
                      })}
                    </ul> : <p className="marketplace-inline-empty">No nearby vendors found.</p>}
                  </div>
                  <div className="marketplace-nearby-section">
                    <h3>Sponsors <span>{nearbySponsors.length}</span></h3>
                    {nearbySponsors.length ? <ul className="members-list marketplace-grid">
                      {nearbySponsors.map((s, idx) => {
                        const sponsorId = String(s._id || s.id || "");
                        const sponsorTitle = String(s.companyName || "Sponsor");
                        return <li key={sponsorId || `${sponsorTitle}-${idx}`} className="member-row marketplace-card">
                          <span className="marketplace-card-icon marketplace-sponsor-icon" aria-hidden="true">{sponsorTitle.slice(0, 1).toUpperCase()}</span>
                          <div className="marketplace-card-copy">
                            <strong>{sponsorTitle}</strong>
                            <p>{String(s.budgetRange || "Sponsorship opportunities")}{typeof s.distanceKm === "number" && Number.isFinite(s.distanceKm) ? ` · ${s.distanceKm.toFixed(1)} km away` : ""}</p>
                          </div>
                          <button className="button button-dark" disabled={!sponsorId || !token} onClick={() => openContact({ kind: "sponsor", id: sponsorId, name: sponsorTitle, action: "connect" })} type="button">Connect</button>
                        </li>;
                      })}
                    </ul> : <p className="marketplace-inline-empty">No nearby sponsors found.</p>}
                  </div>
                </>
              )}
            </section>
          )}

          {contactTarget && (
            <div className="marketplace-dialog-backdrop">
              <section
                aria-labelledby="marketplace-contact-title"
                aria-modal="true"
                className="marketplace-contact-dialog"
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !contactBusy) setContactTarget(null);
                }}
                role="dialog"
              >
                <div className="marketplace-dialog-heading">
                  <div><span className="marketplace-kicker">{contactTarget.action === "pitch" ? "SPONSORSHIP PITCH" : "START A CONVERSATION"}</span><h2 id="marketplace-contact-title">
                    {contactTarget.action === "inquiry" ? `Inquire with ${contactTarget.name}` : contactTarget.action === "pitch" ? `Pitch ${contactTarget.name}` : `Connect with ${contactTarget.name}`}
                  </h2></div>
                  <button aria-label="Close message form" className="marketplace-dialog-close" disabled={contactBusy} onClick={() => setContactTarget(null)} type="button">×</button>
                </div>
                <form className="dialog-form marketplace-form" onSubmit={(event) => void submitContact(event)}>
                  {contactTarget.action === "pitch" && (
                    <label>Event or community name<input autoFocus required value={contactEventTitle} onChange={(event) => setContactEventTitle(event.target.value)} placeholder="e.g. Bengaluru Design Week" /></label>
                  )}
                  {contactTarget.action === "connect" && (
                    <label>Subject<input autoFocus required value={contactSubject} onChange={(event) => setContactSubject(event.target.value)} maxLength={120} /></label>
                  )}
                  <label>Your message<textarea autoFocus={contactTarget.action === "inquiry"} required rows={5} value={contactMessage} onChange={(event) => setContactMessage(event.target.value)} maxLength={2000} placeholder="Share a little context so they can get back to you." /></label>
                  <div className="marketplace-form-footer">
                    <span>{contactMessage.length}/2000 characters</span>
                    <button className="button button-dark" disabled={contactBusy || !token} type="submit">{contactBusy ? "Sending…" : "Send message"}</button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
