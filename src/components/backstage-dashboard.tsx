"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon, { type IconName } from "@/components/backstage-icon";
import EventCalendarActions from "@/components/event-calendar-actions";
import EventV13Ops from "@/components/event-v13-ops";
import GuestRsvpAuthSheet from "@/components/guest-rsvp-auth-sheet";
import QuickCreateMenu from "@/components/quick-create-menu";
import {
  ApiError,
  assignClubStaff,
  backstageRequest,
  cdnFileUrl,
  linkEventForm,
  listMyForms,
  responseEntity,
  responseList,
  sendBackstagePush,
  unlinkEventForm,
  uploadCdnImage,
  type JsonRecord,
  type SoftBridgeForm,
} from "@/lib/backstage-api";
import "./backstage-dashboard.css";

type View =
  | "overview"
  | "explore"
  | "my-clubs"
  | "tickets"
  | "marketplace"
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
type Notice = { kind: "success" | "error"; message: string } | null;

type AccountUser = {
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
  clubs?: Club[];
  memberships?: Club[];
};

type Plan = {
  planCode?: string;
  isPaid?: boolean;
  source?: string;
  companyCommissionBps?: number;
  limits?: {
    maxFreeClubs?: number;
    maxPaidClubs?: number;
    maxMembersPerClub?: number;
    maxEventsPerMonth?: number;
    maxActiveEvents?: number;
    maxRsvpsPerEvent?: number;
    maxBccEmailsPerMonth?: number;
    maxBccRecipientsPerMonth?: number;
    maxCoOrganizers?: number;
  };
};

type PageCustomization = {
  accentColor?: string;
  tagline?: string;
  about?: string;
  coverFileName?: string;
  layout?: "classic" | "spotlight";
};

type UsageValue = { current: number; limit: number };
type UsageStats = {
  planCode: string;
  hostedClubs: UsageValue;
  communities: Array<{
    id: string;
    slug: string;
    name: string;
    status: "active" | "archived";
    planCode: string;
    members: UsageValue;
    activeEvents: UsageValue;
    monthlyEvents: UsageValue;
    monthlyBroadcasts: UsageValue;
    monthlyRecipients: UsageValue;
  }>;
};

type Club = {
  id?: string;
  _id?: string;
  slug?: string;
  name: string;
  description?: string;
  topics?: string[];
  location?: string;
  latitude?: number;
  longitude?: number;
  isMember?: boolean;
  isOrganizer?: boolean;
  isOwner?: boolean;
  isCreator?: boolean;
  ownerUid?: string;
  ownerId?: string;
  createdByUid?: string;
  creatorUid?: string;
  organizerUid?: string;
  createdBy?: unknown;
  owner?: unknown;
  role?: string;
  membershipRole?: string;
  members?: unknown[];
  memberCount?: number;
  membersCount?: number;
  status?: "active" | "archived";
  planCode?: "FREE" | "PAID_PRO";
  pageCustomization?: PageCustomization;
};

type EventRecord = {
  id?: string;
  _id?: string;
  eventId?: string;
  title: string;
  description?: string;
  topics?: string[];
  inviteOnly?: boolean;
  mode?: string;
  locationOrUrl?: string;
  startsAt?: string;
  endsAt?: string;
  capacity?: number;
  pricing?: {
    type?: string;
    amount?: number;
    currency?: string;
  };
  bannerFileName?: string;
  status?: "published" | "draft" | "cancelled";
  archivedAt?: string | null;
  featuredUntil?: string | null;
  isFeatured?: boolean;
  featured?: boolean;
  rsvpCount?: number;
  myRsvp?: { ticketCode?: string; status?: string } | null;
  linkedForm?: SoftBridgeForm | null;
  pageCustomization?: PageCustomization;
  community?: {
    name?: string;
    slug?: string;
    location?: string;
    latitude?: number;
    longitude?: number;
    status?: "active" | "archived";
    isOwner?: boolean;
    isOrganizer?: boolean;
    isMember?: boolean;
    planCode?: "FREE" | "PAID_PRO";
  };
};

type ClubMember = {
  uid?: string;
  name: string;
  avatar_url?: string;
  role: "owner" | "co_organizer" | "checkin_staff" | "marketing" | "member";
};

type ClubAnalytics = {
  memberCount: number;
  eventCount: number;
  upcomingEvents: number;
  totalRsvps: number;
  ticketsSold: number;
  checkedIn: number;
  grossRevenueByCurrency: { currency: string; amount: number }[];
  events: EventRecord[];
};

type Ticket = {
  ticketCode: string;
  _id?: string;
  status?: string;
  issuedAt?: string;
  eventId?: string;
  eventTitle?: string;
  event?: EventRecord;
  payment?: {
    grossAmount?: number;
    currency?: string;
    payoutStatus?: string;
    refundStatus?: string;
  };
  attendee?: { name?: string; email?: string };
};

type EventRsvp = Ticket;

type ManagedCertificate = {
  id: string;
  recipientName: string;
  emailStatus: "READY" | "SENT" | "FAILED";
  issuedAt?: string;
  emailSentAt?: string | null;
};

type CheckoutOrder = {
  id: string;
  amount: number;
  currency: string;
};

type RazorpayPayment = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (payment: RazorpayPayment) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

function ticketStatusLabel(status?: string): string {
  switch (status) {
    case "PENDING_APPROVAL": return "Awaiting approval";
    case "PENDING_PAYMENT": return "Payment required";
    case "CHECKED_IN": return "Checked in";
    case "REJECTED": return "Not approved";
    case "CANCELLED": return "Cancelled";
    default: return "Confirmed";
  }
}

const navigation: {
  id: Exclude<View, "club" | "event" | "ticket" | "new-club" | "new-event" | "edit-club" | "edit-event" | "manage-event" | "members" | "analytics" | "broadcast" | "invite" | "check-in">;
  label: string;
  mobileLabel: string;
  icon: IconName;
  href: string;
}[] = [
  { id: "overview", label: "Overview", mobileLabel: "Home", icon: "home", href: "/dashboard" },
  { id: "explore", label: "Explore clubs", mobileLabel: "Explore", icon: "search", href: "/communities" },
  { id: "my-clubs", label: "Your clubs", mobileLabel: "Clubs", icon: "users", href: "/my-clubs" },
  { id: "tickets", label: "My tickets", mobileLabel: "Tickets", icon: "ticket", href: "/tickets" },
  { id: "marketplace", label: "Marketplace", mobileLabel: "Market", icon: "sparkles", href: "/marketplace" },
  { id: "account", label: "Account & plan", mobileLabel: "Account", icon: "user", href: "/profile" },
];

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function clubIdentifier(club: Club): string {
  return club.id || club._id || club.slug || "";
}

function communityRouteIdentifier(club: Club): string {
  return club.slug || club.id || club._id || "";
}

function currentUserIds(accountId?: string): string[] {
  const savedUid =
    typeof window === "undefined" ? "" : localStorage.getItem("backstage_uid") || "";
  return [...new Set([accountId, savedUid].filter((value): value is string => Boolean(value)))];
}

function isClubForUser(club: Club, userIds: string[] = []): boolean {
  const ownershipRole = [club.role, club.membershipRole]
    .filter((role): role is string => Boolean(role))
    .some((role) => ["OWNER", "ORGANIZER", "CREATOR", "ADMIN"].includes(role.toUpperCase()));
  if (
    club.isMember ||
    club.isOrganizer ||
    club.isOwner ||
    club.isCreator ||
    ownershipRole
  ) {
    return true;
  }
  const matchesUser = (value: unknown) => {
    if (typeof value === "string") return userIds.includes(value);
    if (!isRecord(value)) return false;
    return [value.uid, value.id, value._id, value.softbridgeId].some(
      (id) => typeof id === "string" && userIds.includes(id),
    );
  };
  if (
    [
      club.ownerUid,
      club.ownerId,
      club.createdByUid,
      club.creatorUid,
      club.organizerUid,
      club.createdBy,
      club.owner,
    ].some(matchesUser)
  ) {
    return true;
  }
  if (!userIds.length || !Array.isArray(club.members)) return false;
  return club.members.some((member) => {
    if (matchesUser(member)) return true;
    if (!isRecord(member)) return false;
    return [member.userId, member.memberUid].some(matchesUser);
  });
}

function canManageClubEvents(club: Club): boolean {
  return Boolean(
    club.isOwner ||
      club.isOrganizer ||
      club.isCreator ||
      [club.role, club.membershipRole]
        .filter((role): role is string => Boolean(role))
        .some((role) =>
          ["OWNER", "ORGANIZER", "CREATOR", "ADMIN", "CO_ORGANIZER"].includes(
            role.toUpperCase(),
          ),
        ),
  );
}

function eventIdentifier(event: EventRecord): string {
  return event.id || event._id || event.eventId || "";
}

function isSavedEvent(value: unknown): value is EventRecord {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    [value.id, value._id, value.eventId].some((id) => typeof id === "string")
  );
}

function getAvatarUrl(account: AccountUser | null): string | undefined {
  return (
    account?.avatar_url ||
    account?.avatarUrl ||
    account?.photoURL ||
    account?.photoUrl
  );
}

function formatDate(value?: string): string {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date to be announced"
    : date.toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

function toLocalDateTimeInput(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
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

function responseString(response: JsonRecord, key: string): string | null {
  const nested = isRecord(response.data) ? response.data : null;
  const value = response[key] ?? nested?.[key];
  return typeof value === "string" ? value : null;
}

export default function BackstageDashboard({
  token,
  initialUser,
  initialView,
  entityId,
  onSignOut,
  publicMode = false,
}: {
  token: string;
  initialUser: { name?: string; email?: string };
  initialView: View;
  entityId?: string;
  onSignOut?: () => void;
  publicMode?: boolean;
}) {
  const router = useRouter();
  const view = initialView;
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [myClubs, setMyClubs] = useState<Club[]>([]);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [managedEventCounts, setManagedEventCounts] = useState<Record<string, number>>({});
  const [isLoadingManageEvents, setIsLoadingManageEvents] = useState(false);
  const [manageEventsError, setManageEventsError] = useState("");
  const [certificateRefreshVersion, setCertificateRefreshVersion] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);
  const [certificateEvent, setCertificateEvent] = useState<EventRecord | null>(null);
  const [promoteEventTarget, setPromoteEventTarget] = useState<EventRecord | null>(null);
  const [showAndroidAppSheet, setShowAndroidAppSheet] = useState(false);
  const [joinedGroupStep, setJoinedGroupStep] = useState(false);
  const [downloadedAppStep, setDownloadedAppStep] = useState(false);
  const [claimingTrial, setClaimingTrial] = useState(false);
  const [deferredPwaPrompt, setDeferredPwaPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPwaPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [membersTotal, setMembersTotal] = useState(0);
  const [memberOffset, setMemberOffset] = useState(0);
  const [canManageMembers, setCanManageMembers] = useState(false);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [analytics, setAnalytics] = useState<ClubAnalytics | null>(null);
  const [analyticsRequiresPro, setAnalyticsRequiresPro] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const activeTicketByEventId = useMemo(() => {
    const map = new Map<string, Ticket>();
    for (const ticket of tickets) {
      if (!["PENDING_APPROVAL", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"].includes(ticket.status || "")) continue;
      const eid = ticket.eventId || (ticket.event ? eventIdentifier(ticket.event) : "");
      if (eid && !map.has(eid)) map.set(eid, ticket);
    }
    return map;
  }, [tickets]);
  const [ticketNotFound, setTicketNotFound] = useState(false);
  const [ticketErrorMessage, setTicketErrorMessage] = useState("");
  const [eventRsvps, setEventRsvps] = useState<EventRsvp[]>([]);
  const [eventRsvpsEventId, setEventRsvpsEventId] = useState("");
  const [isLoadingEventRsvps, setIsLoadingEventRsvps] = useState(false);
  const [eventRsvpsError, setEventRsvpsError] = useState("");
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);
  const [groupEvents, setGroupEvents] = useState<EventRecord[]>([]);
  const [savedEvents, setSavedEvents] = useState<EventRecord[]>([]);
  const [homeTab, setHomeTab] = useState<"going" | "saved">("going");
  const [feedTab, setFeedTab] = useState<"for-you" | "groups">("for-you");
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [location, setLocation] = useState("");
  const [eventTag, setEventTag] = useState("");
  const [isLoadingClubs, setIsLoadingClubs] = useState(false);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [isLoadingClub, setIsLoadingClub] = useState(false);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [isLoadingUpcomingEvents, setIsLoadingUpcomingEvents] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<EventRecord[]>([]);
  const [busyAction, setBusyAction] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const managedEventsRequestId = useRef(0);

  // Auto-dismiss success notifications after 4 seconds
  useEffect(() => {
    if (notice?.kind === "success") {
      const timeout = setTimeout(() => setNotice(null), 4000);
      return () => clearTimeout(timeout);
    }
  }, [notice]);

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401 && !publicMode) {
      onSignOut?.();
      return;
    }
    setNotice({ kind: "error", message: getErrorMessage(error) });
  }, [onSignOut, publicMode]);
  const name = account?.name || initialUser.name || "there";
  const email = account?.email || initialUser.email || "";
  const planLabel = plan?.planCode || "FREE";
  const hostedClubCount =
    (account?.hostedFreeClubCount ?? 0) + (account?.hostedPaidClubCount ?? 0);

  const joinedClubIds = useMemo(
    () => new Set(myClubs.map(clubIdentifier)),
    [myClubs],
  );

  useEffect(() => {
    const storedClubs = localStorage.getItem("backstage_my_clubs");
    if (storedClubs) {
      try {
        const parsed: unknown = JSON.parse(storedClubs);
        if (Array.isArray(parsed)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore browser-persisted club shortcuts after hydration.
          setMyClubs(
            parsed.filter(
              (club): club is Club =>
                isRecord(club) &&
                typeof club.name === "string" &&
                (typeof club.id === "string" ||
                  typeof club._id === "string" ||
                  typeof club.slug === "string"),
            ),
          );
        }
      } catch {
        localStorage.removeItem("backstage_my_clubs");
        setNotice({
          kind: "error",
          message: "Saved club shortcuts could not be read and were cleared.",
        });
      }
    }
    const cachedProfile = localStorage.getItem("backstage_account_profile");
    if (cachedProfile) {
      try {
        const parsed: unknown = JSON.parse(cachedProfile);
        if (isRecord(parsed)) {
          if (isRecord(parsed.user)) setAccount(parsed.user as AccountUser);
          if (isRecord(parsed.plan)) setPlan(parsed.plan as Plan);
        }
      } catch {
        localStorage.removeItem("backstage_account_profile");
      }
    }
    const storedSavedEvents = localStorage.getItem("backstage_saved_events");
    if (storedSavedEvents) {
      try {
        const parsed: unknown = JSON.parse(storedSavedEvents);
        if (Array.isArray(parsed)) setSavedEvents(parsed.filter(isSavedEvent));
      } catch {
        localStorage.removeItem("backstage_saved_events");
        setNotice({
          kind: "error",
          message: "Saved events could not be read and were cleared.",
        });
      }
    }

    let active = true;
    if (!publicMode) {
      void backstageRequest<JsonRecord>("/backstage/me", token)
        .then((response) => {
          if (!active) return;
          const user = responseEntity<AccountUser>(response, "user");
          const currentPlan = responseEntity<Plan>(response, "plan");
          if (!user) {
            throw new Error("Your Backstage profile was missing from the response.");
          }
          setAccount(user);
          setPlan(currentPlan);
          localStorage.setItem(
            "backstage_account_profile",
            JSON.stringify({ user, plan: currentPlan }),
          );
        })
        .catch((error: unknown) => {
          if (!active) return;
          if (error instanceof ApiError && error.status === 401) {
            onSignOut?.();
            return;
          }
          setNotice({ kind: "error", message: getErrorMessage(error) });
        });
      void backstageRequest<JsonRecord>("/backstage/my-clubs", token)
        .then((response) => {
          if (!active) return;
          const mine = responseList<Club>(response, "clubs");
          setMyClubs(mine);
          localStorage.setItem("backstage_my_clubs", JSON.stringify(mine));
        })
        .catch((error: unknown) => {
          if (active) handleApiError(error);
        });
    }

    const initialQuery =
      initialView === "explore" && typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("q") || ""
        : "";
    if (initialQuery) {
      setSearch(initialQuery);
    }
    void refreshClubs(initialQuery);
    return () => {
      active = false;
    };
    // Load the profile and first club page once for this authenticated session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicMode, token, onSignOut]);

  useEffect(() => {
    if (view !== "overview") return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Start the homepage event-feed loading state.
    setIsLoadingUpcomingEvents(true);
    const feedPath = publicMode
      ? "/backstage/events?limit=8"
      : "/backstage/feed?limit=8";
    void backstageRequest<JsonRecord>(feedPath, token)
      .then((response) => {
        if (!active) return;
        if (publicMode) {
          setUpcomingEvents(responseList<EventRecord>(response, "events"));
          setGroupEvents([]);
        } else {
          const forYou = responseList<EventRecord>(response, "forYou");
          const fromGroups = responseList<EventRecord>(response, "fromGroups");
          // "For you" is the complete discovery feed. Keep the group-only tab
          // available as a focused view, but never hide group events from discovery.
          const allEvents = [...forYou, ...fromGroups].filter(
            (event, index, list) =>
              list.findIndex((candidate) => eventIdentifier(candidate) === eventIdentifier(event)) === index,
          );
          setUpcomingEvents(allEvents);
          setGroupEvents(fromGroups);
        }
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingUpcomingEvents(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Load the homepage event feed when overview is active.
  }, [publicMode, token, view]);

  useEffect(() => {
    if (view !== "tickets" && view !== "overview") return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reflect the active tickets request in the UI.
    setIsLoadingTickets(true);
    void backstageRequest<JsonRecord>("/backstage/tickets/me", token)
      .then((response) => {
        if (active) setTickets(responseList<Ticket>(response, "tickets"));
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingTickets(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, token]);

  useEffect(() => {
    if (view !== "my-clubs" || !myClubs.length) return;
    const manageable = myClubs.filter((club) => canManageClubEvents(club) && Boolean(clubIdentifier(club)));
    if (!manageable.length) return;
    let active = true;
    void Promise.all(
      manageable.map(async (club) => {
        const id = clubIdentifier(club);
        const response = await backstageRequest<JsonRecord>(
          `/backstage/clubs/${encodeURIComponent(id)}/events`,
          token,
        );
        return [id, responseList<EventRecord>(response, "events").length] as const;
      }),
    )
      .then((counts) => {
        if (active) setManagedEventCounts(Object.fromEntries(counts));
      })
      .catch(() => {
        // Individual club loading still reports errors in the management panel.
      });
    return () => { active = false; };
  }, [myClubs, token, view]);

  useEffect(() => {
    if (view !== "account" || publicMode) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reflect the profile usage request in the UI.
    setIsLoadingUsage(true);
    void backstageRequest<JsonRecord>("/backstage/usage", token)
      .then((response) => {
        if (!active) return;
        const result = responseEntity<UsageStats>(response, "usage");
        if (!result) throw new Error("Usage statistics were missing from the Backstage response.");
        setUsage(result);
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingUsage(false);
      });
    return () => {
      active = false;
    };
  }, [handleApiError, publicMode, token, view]);

  useEffect(() => {
    if (
      !entityId ||
      !["club", "new-event", "edit-club", "members", "analytics", "broadcast", "invite", "check-in"].includes(view)
    ) {
      return;
    }

    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Start the route's loading indicator before fetching its data.
    setIsLoadingClub(true);
    setSelectedClub(null);
    setEvents([]);
    const encodedId = encodeURIComponent(entityId);
    const requests = [
      backstageRequest<JsonRecord>(`/backstage/clubs/${encodedId}`, token),
      backstageRequest<JsonRecord>(`/backstage/clubs/${encodedId}/events`, token),
    ];

    void Promise.all(requests)
      .then(([clubResponse, eventResponse]) => {
        if (!active) return;
        const detailedClub = responseEntity<Club>(clubResponse, "club");
        if (!detailedClub) {
          throw new Error("The Backstage API response did not include this club.");
        }
        setSelectedClub(detailedClub);
        if (isClubForUser(detailedClub, currentUserIds(account?.softbridgeId))) {
          saveMyClub(detailedClub);
        }
        setEvents(
          eventResponse ? responseList<EventRecord>(eventResponse, "events") : [],
        );
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingClub(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Load the entity identified by this route.
  }, [account?.softbridgeId, entityId, token, view]);

  useEffect(() => {
    if (view !== "members" || !selectedClub) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Show member loading while the route data is fetched.
    setIsLoadingMembers(true);
    const id = clubIdentifier(selectedClub);
    void backstageRequest<JsonRecord>(
      `/backstage/clubs/${encodeURIComponent(id)}/members?limit=50&offset=${memberOffset}`,
      token,
    )
      .then((response) => {
        if (!active) return;
        setMembers(responseList<ClubMember>(response, "members"));
        setMembersTotal(typeof response.total === "number" ? response.total : 0);
        setCanManageMembers(response.canManageMembers === true);
        setCanManageRoles(response.canManageRoles === true);
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingMembers(false);
      });
    return () => {
      active = false;
    };
  }, [handleApiError, memberOffset, selectedClub, token, view]);

  useEffect(() => {
    if (view !== "analytics" || !selectedClub) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Show analytics loading while the route data is fetched.
    setIsLoadingAnalytics(true);
    setAnalyticsRequiresPro(false);
    const id = clubIdentifier(selectedClub);
    void backstageRequest<JsonRecord>(
      `/backstage/clubs/${encodeURIComponent(id)}/analytics`,
      token,
    )
      .then((response) => {
        if (active) {
          setAnalytics(responseEntity<ClubAnalytics>(response, "analytics"));
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.code === "PREMIUM_REQUIRED") {
          setAnalyticsRequiresPro(true);
          setAnalytics(null);
          return;
        }
        handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingAnalytics(false);
      });
    return () => {
      active = false;
    };
  }, [handleApiError, selectedClub, token, view]);

  useEffect(() => {
    if (!entityId || (view !== "event" && view !== "edit-event")) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Start the route's loading indicator before fetching its data.
    setIsLoadingClub(true);
    setSelectedEvent(null);
    void backstageRequest<JsonRecord>(
      `/backstage/events/${encodeURIComponent(entityId)}`,
      token,
    )
      .then((response) => {
        if (!active) return;
        const event =
          responseEntity<EventRecord>(response, "event") ??
          (typeof response.title === "string" ? (response as EventRecord) : null);
        if (!event) throw new Error("The Backstage API response did not include this event.");
        setSelectedEvent(event);
      })
      .catch((error: unknown) => {
        if (active) handleApiError(error);
      })
      .finally(() => {
        if (active) setIsLoadingClub(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Load the event identified by this route.
  }, [entityId, token, view]);

  useEffect(() => {
    if (
      view !== "event" ||
      publicMode ||
      !selectedEvent ||
      !(selectedEvent.community?.isOwner || selectedEvent.community?.isOrganizer)
    ) {
      return;
    }

    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Show the organizer RSVP loader while fetching attendees.
    setIsLoadingEventRsvps(true);
    setEventRsvpsError("");
    const id = eventIdentifier(selectedEvent);
    void backstageRequest<JsonRecord>(
      `/backstage/events/${encodeURIComponent(id)}/rsvps`,
      token,
    )
      .then((response) => {
        if (active) {
          setEventRsvps(responseList<EventRsvp>(response, "rsvps"));
          setEventRsvpsEventId(id);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setEventRsvpsError(getErrorMessage(error));
          handleApiError(error);
        }
      })
      .finally(() => {
        if (active) setIsLoadingEventRsvps(false);
      });
    return () => {
      active = false;
    };
  }, [handleApiError, publicMode, selectedEvent, token, view]);

  useEffect(() => {
    if (!entityId || view !== "ticket") {
      return;
    }
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Start the route's loading indicator before fetching its data.
    setIsLoadingTickets(true);
    setSelectedTicket(null);
    setTicketNotFound(false);
    setTicketErrorMessage("");
    void backstageRequest<JsonRecord>(
      `/backstage/tickets/${encodeURIComponent(entityId)}`,
      token,
    )
      .then((response) => {
        if (!active) return;
        const ticket =
          responseEntity<Ticket>(response, "ticket") ??
          (typeof response.ticketCode === "string" ? (response as Ticket) : null);
        if (!ticket) throw new Error("The Backstage API response did not include this ticket.");
        if (active) setSelectedTicket(ticket);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) {
          setTicketNotFound(true);
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          handleApiError(error);
          return;
        }
        setTicketErrorMessage(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoadingTickets(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Load the ticket identified by this route.
  }, [entityId, token, view]);

  function setView(nextView: View) {
    const staticPath: Partial<Record<View, string>> = {
      overview: "/dashboard",
      explore: "/communities",
      "my-clubs": "/my-clubs",
      tickets: "/tickets",
      account: "/profile",
      "new-club": "/communities/new",
    };
    const id = selectedClub
      ? communityRouteIdentifier(selectedClub)
      : entityId || "";
    const eventId = selectedEvent ? eventIdentifier(selectedEvent) : entityId || "";
    const dynamicPath: Partial<Record<View, string>> = {
      club: id ? `/community/${encodeURIComponent(id)}` : undefined,
      "new-event": id ? `/community/${encodeURIComponent(id)}/events/new` : undefined,
      "edit-club": id ? `/community/${encodeURIComponent(id)}/edit` : undefined,
      members: id ? `/community/${encodeURIComponent(id)}/members` : undefined,
      analytics: id ? `/community/${encodeURIComponent(id)}/analytics` : undefined,
      invite: id ? `/community/${encodeURIComponent(id)}/invite` : undefined,
      "edit-event": eventId ? `/event/${encodeURIComponent(eventId)}/edit` : undefined,
      broadcast: id ? `/community/${encodeURIComponent(id)}/broadcast` : undefined,
      "check-in": id ? `/community/${encodeURIComponent(id)}/check-in` : undefined,
    };
    const path = staticPath[nextView] || dynamicPath[nextView];
    if (path) router.push(path);
  }

  function saveMyClub(club: Club) {
    const id = clubIdentifier(club);
    if (!id) {
      setNotice({
        kind: "error",
        message: "The API response did not include a club ID or slug.",
      });
      return;
    }
    setMyClubs((current) => {
      const nextClubs = [
        club,
        ...current.filter((existing) => clubIdentifier(existing) !== id),
      ];
      localStorage.setItem("backstage_my_clubs", JSON.stringify(nextClubs));
      return nextClubs;
    });
  }

  async function refreshClubs(query = "") {
    setIsLoadingClubs(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("search", query.trim());
    if (topic.trim()) params.set("topic", topic.trim());
    if (location.trim()) params.set("location", location.trim());
    const suffix = params.size ? `?${params.toString()}` : "";

    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs${suffix}`,
        token,
      );
      const clubList = responseList<Club>(response, "clubs");
      setClubs(clubList);
      const memberships = clubList.filter((club) =>
        isClubForUser(club, currentUserIds(account?.softbridgeId)),
      );
      if (memberships.length) {
        setMyClubs((current) => {
          const byId = new Map(
            [...current, ...memberships].map((club) => [
              clubIdentifier(club),
              club,
            ]),
          );
          const nextClubs = [...byId.values()].filter((club) =>
            Boolean(clubIdentifier(club)),
          );
          localStorage.setItem("backstage_my_clubs", JSON.stringify(nextClubs));
          return nextClubs;
        });
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsLoadingClubs(false);
    }
  }

  function openClub(club: Club) {
    const id = communityRouteIdentifier(club);
    if (!id) {
      setNotice({ kind: "error", message: "This club is missing its ID or slug." });
      return;
    }
    router.push(`/community/${encodeURIComponent(id)}`);
  }

  async function loadManagedClubEvents(club: Club) {
    const id = clubIdentifier(club);
    if (!id) {
      setNotice({ kind: "error", message: "This club is missing its ID or slug." });
      return;
    }
    const requestId = ++managedEventsRequestId.current;
    setSelectedClub(club);
    setEvents([]);
    setManageEventsError("");
    setIsLoadingManageEvents(true);
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/events`,
        token,
      );
      if (requestId === managedEventsRequestId.current) {
        setEvents(responseList<EventRecord>(response, "events"));
      }
    } catch (error) {
      if (requestId === managedEventsRequestId.current) {
        setManageEventsError(getErrorMessage(error));
        handleApiError(error);
      }
    } finally {
      if (requestId === managedEventsRequestId.current) {
        setIsLoadingManageEvents(false);
      }
    }
  }

  async function joinClub(club: Club) {
    const id = clubIdentifier(club);
    if (!id) return;
    setBusyAction(`join:${id}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/join`,
        token,
        { method: "POST" },
      );
      saveMyClub({ ...club, isMember: true });
      if (selectedClub && clubIdentifier(selectedClub) === id) {
        setSelectedClub({ ...selectedClub, isMember: true });
      }
      setNotice({ kind: "success", message: `You joined ${club.name}.` });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function createClub(values: {
    name: string;
    slug: string;
    description: string;
    topics: string[];
    location: string;
    latitude: string;
    longitude: string;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) {
    const hasLatitude = values.latitude.trim() !== "";
    const hasLongitude = values.longitude.trim() !== "";
    if (hasLatitude !== hasLongitude) {
      setNotice({
        kind: "error",
        message: "Add both latitude and longitude, or leave both blank.",
      });
      return;
    }
    const latitude = hasLatitude ? Number(values.latitude) : undefined;
    const longitude = hasLongitude ? Number(values.longitude) : undefined;
    if (
      hasLatitude &&
      (
        latitude === undefined ||
        longitude === undefined ||
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      )
    ) {
      setNotice({
        kind: "error",
        message: "Use latitude from -90 to 90 and longitude from -180 to 180.",
      });
      return;
    }
    setBusyAction("create-club");
    try {
      const slug = values.slug.trim() || slugify(values.name);
      const coverFileName = values.pageCustomization.coverFile
        ? await uploadCdnImage(values.pageCustomization.coverFile, token)
        : "";
      const body = {
        name: values.name.trim(),
        slug,
        description: values.description.trim(),
        topics: values.topics,
        location: values.location.trim(),
        ...(hasLatitude ? { latitude, longitude } : {}),
        ...(plan?.isPaid
          ? {
              pageCustomization: {
                accentColor: values.pageCustomization.accentColor,
                tagline: values.pageCustomization.tagline.trim(),
                about: values.pageCustomization.about.trim(),
                layout: values.pageCustomization.layout,
                coverFileName,
              },
            }
          : {}),
      };
      const response = await backstageRequest<JsonRecord>(
        "/backstage/clubs",
        token,
        { method: "POST", body: JSON.stringify(body) },
      );
      const created = {
        ...(responseEntity<Club>(response, "club") ?? body),
        isMember: true,
        isOwner: true,
        isOrganizer: true,
      };
      saveMyClub(created);
      setView("my-clubs");
      setNotice({ kind: "success", message: `${body.name} is ready for its first members.` });
      void refreshClubs(search);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function updateClub(values: {
    name: string;
    slug: string;
    description: string;
    topics: string[];
    location: string;
    latitude: string;
    longitude: string;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    if (!id) return;
    const hasLatitude = values.latitude.trim() !== "";
    const hasLongitude = values.longitude.trim() !== "";
    if (hasLatitude !== hasLongitude) {
      setNotice({ kind: "error", message: "Add both coordinates or clear both." });
      return;
    }
    setBusyAction("edit-club");
    try {
      const body = {
        name: values.name.trim(),
        slug: (values.slug.trim() || slugify(values.name)).toLowerCase(),
        description: values.description.trim(),
        topics: values.topics,
        location: values.location.trim(),
        ...(hasLatitude
          ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
          : { latitude: null, longitude: null }),
        ...(plan?.isPaid
          ? {
              pageCustomization: {
                accentColor: values.pageCustomization.accentColor,
                tagline: values.pageCustomization.tagline.trim(),
                about: values.pageCustomization.about.trim(),
                layout: values.pageCustomization.layout,
                coverFileName: values.pageCustomization.coverFile
                  ? await uploadCdnImage(values.pageCustomization.coverFile, token)
                  : values.pageCustomization.removeCover
                    ? ""
                    : selectedClub.pageCustomization?.coverFileName || "",
              },
            }
          : {}),
      };
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}`,
        token,
        { method: "PATCH", body: JSON.stringify(body) },
      );
      const updated = responseEntity<Club>(response, "club");
      if (!updated) throw new Error("The Backstage API did not return the updated club.");
      setSelectedClub(updated);
      saveMyClub(updated);
      setNotice({ kind: "success", message: "Your community details were updated." });
      router.push(`/community/${encodeURIComponent(communityRouteIdentifier(updated))}`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function archiveClub() {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    if (!id) return;
    if (!window.confirm("Archive this community? New joins and events will stop, and upcoming events will be cancelled. Ticket history is preserved.")) return;
    setBusyAction("archive-club");
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}`,
        token,
        { method: "DELETE" },
      );
      const archived = responseEntity<Club>(response, "club");
      if (archived) {
        setSelectedClub(archived);
        saveMyClub(archived);
      }
      setNotice({ kind: "success", message: "Community archived. Upcoming event registrations are closed." });
      void refreshClubs(search);
      void refreshAccount().catch(handleApiError);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function restoreClub() {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    if (!id) return;
    setBusyAction("restore-club");
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}`,
        token,
        { method: "PATCH", body: JSON.stringify({ status: "active" }) },
      );
      const restored = responseEntity<Club>(response, "club");
      if (!restored) throw new Error("The Backstage API did not return the restored club.");
      setSelectedClub(restored);
      saveMyClub(restored);
      setNotice({ kind: "success", message: "Your community is active again. Previously cancelled events remain cancelled." });
      void refreshClubs(search);
      void refreshAccount().catch(handleApiError);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function loadClubEvents(club: Club) {
    const id = clubIdentifier(club);
    if (!id) return;
    const response = await backstageRequest<JsonRecord>(
      `/backstage/clubs/${encodeURIComponent(id)}/events`,
      token,
    );
    setEvents(responseList<EventRecord>(response, "events"));
  }

  async function createEvent(values: {
    title: string;
    description: string;
    mode: string;
    locationOrUrl: string;
    startsAt: string;
    endsAt: string;
    capacity: string;
    topics: string[];
    inviteOnly: boolean;
    status: "draft" | "published";
    pricingType: string;
    amount: string;
    currency: string;
    bannerFile: File | null;
    removeBanner: boolean;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    if (!id) return;
    if (new Date(values.endsAt) <= new Date(values.startsAt)) {
      setNotice({ kind: "error", message: "The end time must be after the start time." });
      return;
    }
    setBusyAction("create-event");
    try {
      const bannerFileName = values.bannerFile
        ? await uploadCdnImage(values.bannerFile, token)
        : "";
      const coverFileName = plan?.isPaid && values.pageCustomization.coverFile
        ? await uploadCdnImage(values.pageCustomization.coverFile, token)
        : "";
      const pricing =
        values.pricingType === "paid"
          ? {
              type: "paid",
              amount: Number(values.amount),
              currency: values.currency.trim().toUpperCase(),
            }
          : { type: "free" };
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/events`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            title: values.title.trim(),
            description: values.description.trim(),
            mode: values.mode,
            locationOrUrl: values.locationOrUrl.trim(),
            startsAt: new Date(values.startsAt).toISOString(),
            endsAt: new Date(values.endsAt).toISOString(),
            capacity: Number(values.capacity),
            topics: values.topics,
            inviteOnly: values.inviteOnly,
            status: values.status,
            pricing,
            bannerFileName,
            ...(plan?.isPaid
              ? {
                  pageCustomization: {
                    accentColor: values.pageCustomization.accentColor,
                    tagline: values.pageCustomization.tagline.trim(),
                    about: values.pageCustomization.about.trim(),
                    layout: values.pageCustomization.layout,
                    coverFileName,
                  },
                }
              : {}),
          }),
        },
      );
      const created = responseEntity<EventRecord>(response, "event");
      if (!created) throw new Error("The Backstage API did not return the created event.");
      setSelectedEvent(created);
      await loadClubEvents(selectedClub);
      setNotice({
        kind: "success",
        message: values.status === "draft" ? "Your event draft was saved." : "Your event has been published.",
      });
      router.push(`/event/${encodeURIComponent(eventIdentifier(created))}`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function updateEvent(values: {
    title: string;
    description: string;
    mode: string;
    locationOrUrl: string;
    startsAt: string;
    endsAt: string;
    capacity: string;
    topics: string[];
    inviteOnly: boolean;
    status: "draft" | "published";
    pricingType: string;
    amount: string;
    currency: string;
    bannerFile: File | null;
    removeBanner: boolean;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) {
    if (!selectedEvent) return;
    const id = eventIdentifier(selectedEvent);
    if (!id) return;
    const startDate = new Date(values.startsAt);
    const endDate = new Date(values.endsAt);
    if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) {
      setNotice({ kind: "error", message: "The end time must be after the start time." });
      return;
    }
    setBusyAction("edit-event");
    try {
      const bannerFileName = values.bannerFile
        ? await uploadCdnImage(values.bannerFile, token)
        : values.removeBanner
          ? ""
          : selectedEvent.bannerFileName || "";
      const coverFileName = plan?.isPaid
        ? values.pageCustomization.coverFile
          ? await uploadCdnImage(values.pageCustomization.coverFile, token)
          : values.pageCustomization.removeCover
            ? ""
            : selectedEvent.pageCustomization?.coverFileName || ""
        : "";
      const pricing =
        values.pricingType === "paid"
          ? {
              type: "paid",
              amount: Number(values.amount),
              currency: values.currency.trim().toUpperCase(),
            }
          : { type: "free" };
      const response = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}`,
        token,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: values.title.trim(),
            description: values.description.trim(),
            mode: values.mode,
            locationOrUrl: values.locationOrUrl.trim(),
            startsAt: startDate.toISOString(),
            endsAt: endDate.toISOString(),
            capacity: Number(values.capacity),
            topics: values.topics,
            inviteOnly: values.inviteOnly,
            ...(selectedEvent.status === "cancelled" ? {} : { status: values.status }),
            pricing,
            bannerFileName,
            ...(plan?.isPaid
              ? {
                  pageCustomization: {
                    accentColor: values.pageCustomization.accentColor,
                    tagline: values.pageCustomization.tagline.trim(),
                    about: values.pageCustomization.about.trim(),
                    layout: values.pageCustomization.layout,
                    coverFileName,
                  },
                }
              : {}),
          }),
        },
      );
      const updated = responseEntity<EventRecord>(response, "event");
      if (!updated) throw new Error("The Backstage API did not return the updated event.");
      setSelectedEvent((current) => current
        ? {
            ...current,
            ...updated,
            community: updated.community || current.community,
            myRsvp: updated.myRsvp ?? current.myRsvp,
          }
        : updated);
      if (selectedClub) await loadClubEvents(selectedClub);
      setNotice({
        kind: "success",
        message: selectedEvent.status === "cancelled"
          ? "Event details updated. This event remains cancelled."
          : values.status === "draft"
            ? "Your event draft was updated."
            : "Your event details were updated.",
      });
      router.push(`/event/${encodeURIComponent(id)}`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function cancelEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    if (!window.confirm(`Cancel “${event.title}”? Attendee tickets and payment history will be preserved.`)) return;
    setBusyAction(`cancel-event:${id}`);
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}`,
        token,
        { method: "DELETE" },
      );
      const cancelled = responseEntity<EventRecord>(response, "event");
      if (selectedEvent && eventIdentifier(selectedEvent) === id && cancelled) {
        setSelectedEvent((current) => current
          ? {
              ...current,
              ...cancelled,
              community: cancelled.community || current.community,
              myRsvp: cancelled.myRsvp ?? current.myRsvp,
            }
          : cancelled);
      }
      if (selectedClub) await loadClubEvents(selectedClub);
      setNotice({ kind: "success", message: "Event cancelled. Ticket and payment history remain available." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function archiveEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    if (!window.confirm(`Archive “${event.title}”? Ticket and payment history will be preserved.`)) return;
    setBusyAction(`archive-event:${id}`);
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/archive`,
        token,
        { method: "POST" },
      );
      const archived = responseEntity<EventRecord>(response, "event");
      if (selectedEvent && eventIdentifier(selectedEvent) === id && archived) {
        setSelectedEvent((current) => current ? { ...current, archivedAt: archived.archivedAt } : current);
      }
      if (selectedClub) await loadClubEvents(selectedClub);
      setNotice({ kind: "success", message: "Event archived. Ticket, certificate, and payment history is preserved." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function restoreEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    setBusyAction(`restore-event:${id}`);
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/restore`,
        token,
        { method: "POST", body: JSON.stringify({}) },
      );
      const restored = responseEntity<EventRecord>(response, "event");
      if (!restored) throw new Error("The Backstage API did not return the restored event.");
      setSelectedEvent((current) =>
        current && eventIdentifier(current) === id
          ? { ...current, ...restored, community: restored.community || current.community }
          : current,
      );
      if (selectedClub) await loadClubEvents(selectedClub);
      setNotice({ kind: "success", message: "Event restored from the archive." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function deleteEvent(event: EventRecord, force = false) {
    const id = eventIdentifier(event);
    if (!id) return;
    if (!force && !window.confirm(`Permanently delete “${event.title}”? This is allowed only if it has no ticket, certificate, or promotion history.`)) return;
    if (force && !window.confirm(`Force delete “${event.title}”? This will permanently delete the event AND all its tickets, certificates, and promotions.`)) return;
    setBusyAction(`delete-event:${id}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/permanent${force ? "?force=true" : ""}`,
        token,
        { method: "DELETE" },
      );
      if (selectedClub) await loadClubEvents(selectedClub);
      if (selectedEvent && eventIdentifier(selectedEvent) === id) {
        setSelectedEvent(null);
        router.push("/communities");
      }
      setNotice({ kind: "success", message: force ? "Event and its history were force-deleted." : "The old event was permanently deleted." });
    } catch (error) {
      if (!force && window.confirm(`${getErrorMessage(error)}\n\nDo you want to FORCE DELETE this event and all its tickets, certificates, and promotions?`)) {
        await deleteEvent(event, true);
        return;
      }
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function promoteEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    if (!window.confirm(`Promote “${event.title}” for INR 499? It will be featured for 7 days and emailed to opted-in users matching its topics and community location.`)) return;
    setBusyAction(`promote-event:${id}`);
    let checkoutOpened = false;
    try {
      const orderResponse = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/promote/order`,
        token,
        { method: "POST", body: JSON.stringify({}) },
      );
      const order = responseEntity<CheckoutOrder>(orderResponse, "order");
      const keyId = responseString(orderResponse, "keyId");
      if (!order || !keyId) throw new Error("The Backstage API did not return a promotion payment order.");
      await loadRazorpay();
      if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable in this browser.");

      const checkout = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Backstage by SoftBridge Labs",
        description: "Featured event · 7 days",
        order_id: order.id,
        modal: { ondismiss: () => setBusyAction("") },
        handler: async (payment) => {
          try {
            const response = await backstageRequest<JsonRecord>(
              `/backstage/events/${encodeURIComponent(id)}/promote`,
              token,
              { method: "POST", body: JSON.stringify(payment) },
            );
            const promotion = responseEntity<{ recipientCount?: number; emailStatus?: string }>(response, "promotion");
            const promotedEvent = responseEntity<EventRecord>(response, "event");
            if (promotedEvent) {
              setSelectedEvent((current) =>
                current && eventIdentifier(current) === id
                  ? { ...current, featuredUntil: promotedEvent.featuredUntil }
                  : current,
              );
              setEvents((current) =>
                current.map((item) => eventIdentifier(item) === id
                  ? { ...item, featuredUntil: promotedEvent.featuredUntil }
                  : item),
              );
              if (selectedClub) await loadClubEvents(selectedClub);
            }
            const message = promotion?.emailStatus === "FAILED"
              ? "Event promoted, but the audience email could not be sent. Please contact support."
              : promotion?.emailStatus === "NO_RECIPIENTS"
                ? "Event promoted. No opted-in users matched this event’s topic and location filters."
                : `Event promoted for 7 days. ${promotion?.recipientCount ?? 0} opted-in users were emailed.`;
            setNotice({
              kind: promotion?.emailStatus === "FAILED" ? "error" : "success",
              message,
            });
          } catch (error) {
            handleApiError(error);
          } finally {
            setBusyAction("");
          }
        },
      });
      checkout.open();
      checkoutOpened = true;
    } catch (error) {
      handleApiError(error);
    } finally {
      if (!checkoutOpened) setBusyAction("");
    }
  }

  async function updatePromotionEmailPreference(enabled: boolean) {
    setBusyAction("promotion-email-preference");
    try {
      await backstageRequest<JsonRecord>(
        "/backstage/me/preferences",
        token,
        { method: "PATCH", body: JSON.stringify({ promotionEmailOptIn: enabled }) },
      );
      setAccount((current) => current ? { ...current, promotionEmailOptIn: enabled } : current);
      setNotice({
        kind: "success",
        message: enabled
          ? "You’re opted in to relevant Backstage event promotions."
          : "You’re opted out of Backstage event promotion emails.",
      });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function shareCurrentEvent() {
    if (!selectedEvent) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: selectedEvent.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice({ kind: "success", message: "Event link copied to your clipboard." });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice({ kind: "error", message: "Could not share this event link. Copy the page URL from your browser." });
    }
  }

  async function shareLink(title: string, url: string, copiedMessage: string) {
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice({ kind: "success", message: copiedMessage });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice({ kind: "error", message: `Could not share ${title.toLowerCase()} link. Copy the URL from your browser.` });
    }
  }

  function shareEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    void shareLink(
      event.title,
      `${window.location.origin}/event/${encodeURIComponent(id)}`,
      "Event link copied to your clipboard.",
    );
  }

  function shareCertificate(certificate: ManagedCertificate) {
    void shareLink(
      `${certificate.recipientName}'s certificate`,
      `${window.location.origin}/verify/${encodeURIComponent(certificate.id)}`,
      "Certificate link copied to your clipboard.",
    );
  }

  async function shareCurrentCommunity() {
    if (!selectedClub) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: selectedClub.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice({ kind: "success", message: "Community link copied to your clipboard." });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice({ kind: "error", message: "Could not share this community link. Copy the page URL from your browser." });
    }
  }

  async function reviewRsvpRequest(ticketCode: string, decision: "approve" | "reject") {
    if (!selectedEvent) return;
    const id = eventIdentifier(selectedEvent);
    if (!id) return;
    setBusyAction(`review-rsvp:${ticketCode}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/rsvp-requests/${encodeURIComponent(ticketCode)}`,
        token,
        { method: "PATCH", body: JSON.stringify({ decision }) },
      );
      const nextStatus = decision === "reject"
        ? "REJECTED"
        : selectedEvent.pricing?.type === "paid"
          ? "PENDING_PAYMENT"
          : "CONFIRMED";
      setEventRsvps((current) =>
        current.map((rsvp) => rsvp.ticketCode === ticketCode ? { ...rsvp, status: nextStatus } : rsvp),
      );
      if (decision === "reject") {
        setSelectedEvent((current) =>
          current && eventIdentifier(current) === id
            ? { ...current, rsvpCount: Math.max(0, (current.rsvpCount || 0) - 1) }
            : current,
        );
      }
      setNotice({
        kind: "success",
        message: decision === "approve"
          ? selectedEvent.pricing?.type === "paid"
            ? "Request approved. The attendee can now complete payment."
            : "RSVP request approved."
          : "RSVP request declined and its reserved spot released.",
      });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function updateMemberRole(uid: string, role: "member" | "co_organizer") {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    setBusyAction(`member-role:${uid}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/members/${encodeURIComponent(uid)}`,
        token,
        { method: "PATCH", body: JSON.stringify({ role }) },
      );
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/members?limit=50&offset=${memberOffset}`,
        token,
      );
      setMembers(responseList<ClubMember>(response, "members"));
      setNotice({ kind: "success", message: role === "co_organizer" ? "Co-organizer permissions granted." : "Co-organizer permissions removed." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function removeClubMember(uid: string, isSelf: boolean) {
    if (!selectedClub) return;
    const id = clubIdentifier(selectedClub);
    if (!isSelf && !window.confirm("Remove this member from the community?")) return;
    setBusyAction(`member-remove:${uid}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/members/${encodeURIComponent(uid)}`,
        token,
        { method: "DELETE" },
      );
      if (isSelf) {
        const remainingClubs = myClubs.filter(
          (club) => clubIdentifier(club) !== id,
        );
        setMyClubs(remainingClubs);
        localStorage.setItem("backstage_my_clubs", JSON.stringify(remainingClubs));
        setNotice({ kind: "success", message: "You left the community." });
        setView("explore");
        return;
      }
      const response = await backstageRequest<JsonRecord>(
        `/backstage/clubs/${encodeURIComponent(id)}/members?limit=50&offset=${memberOffset}`,
        token,
      );
      setMembers(responseList<ClubMember>(response, "members"));
      setMembersTotal(typeof response.total === "number" ? response.total : 0);
      setNotice({ kind: "success", message: "Member removed from the community." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function refreshTickets() {
    const response = await backstageRequest<JsonRecord>(
      "/backstage/tickets/me",
      token,
    );
    setTickets(responseList<Ticket>(response, "tickets"));
  }

  async function refreshAccount() {
    const response = await backstageRequest<JsonRecord>("/backstage/me", token);
    const user = responseEntity<AccountUser>(response, "user");
    const currentPlan = responseEntity<Plan>(response, "plan");
    if (!user) throw new Error("Your Backstage profile was missing from the response.");
    setAccount(user);
    setPlan(currentPlan);
    localStorage.setItem(
      "backstage_account_profile",
      JSON.stringify({ user, plan: currentPlan }),
    );
  }

  async function upgradePlan(planKey: "pro_monthly" | "pro_yearly" = "pro_monthly") {
    setBusyAction("upgrade");
    let checkoutOpened = false;
    try {
      const orderResponse = await backstageRequest<JsonRecord>(
        "/backstage/billing/order",
        token,
        {
          method: "POST",
          body: JSON.stringify({ planKey }),
        },
      );
      const order = responseEntity<CheckoutOrder>(orderResponse, "order");
      const keyId = responseString(orderResponse, "keyId");
      if (!order || !keyId) {
        throw new Error("The Backstage API did not return a payment order.");
      }

      await loadRazorpay();
      if (!window.Razorpay) {
        throw new Error("Razorpay checkout is unavailable in this browser.");
      }
      const checkout = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Backstage by SoftBridge Labs",
        description: planKey === "pro_yearly" ? "Backstage Pro · 365 days" : "Backstage Pro · 30 days",
        order_id: order.id,
        modal: {
          ondismiss: () => setBusyAction(""),
        },
        handler: async (payment) => {
          try {
            const activation = await backstageRequest<JsonRecord>(
              "/backstage/billing/activate",
              token,
              {
                method: "POST",
                body: JSON.stringify({ ...payment }),
              },
            );
            await refreshAccount();
            setNotice({
              kind: "success",
              message:
                (typeof activation.message === "string" && activation.message) ||
                "Backstage Pro is active for 30 days.",
            });
          } catch (error) {
            handleApiError(error);
          } finally {
            setBusyAction("");
          }
        },
      });
      checkout.open();
      checkoutOpened = true;
    } catch (error) {
      handleApiError(error);
    } finally {
      if (!checkoutOpened) setBusyAction("");
    }
  }

  async function rsvp(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) return;
    setBusyAction(`rsvp:${id}`);
    try {
      if (event.inviteOnly && event.myRsvp?.status !== "PENDING_PAYMENT") {
        const response = await backstageRequest<JsonRecord>(
          `/backstage/events/${encodeURIComponent(id)}/rsvp`,
          token,
          { method: "POST" },
        );
        const ticket = responseEntity<Ticket>(response, "ticket");
        if (ticket?.status) {
          setSelectedEvent((current) =>
            current && eventIdentifier(current) === id
              ? { ...current, myRsvp: { ticketCode: ticket.ticketCode, status: ticket.status } }
              : current,
          );
        }
        await refreshTickets();
        setNotice({
          kind: "success",
          message: ticket?.status === "PENDING_APPROVAL"
            ? "Your RSVP request was sent. The organizer will review it."
            : ticket?.status === "REJECTED"
              ? "Your RSVP request was not approved."
              : "Your RSVP is already confirmed.",
        });
        return;
      }
      if (event.pricing?.type === "paid") {
        const orderResponse = await backstageRequest<JsonRecord>(
          `/backstage/events/${encodeURIComponent(id)}/order`,
          token,
          { method: "POST" },
        );
        const order = responseEntity<CheckoutOrder>(orderResponse, "order");
        const keyId = responseString(orderResponse, "keyId");
        if (!order || !keyId) {
          throw new Error("The Backstage API did not return a payment order.");
        }
        await loadRazorpay();
        if (!window.Razorpay) {
          throw new Error("Razorpay checkout is unavailable in this browser.");
        }
        const checkout = new window.Razorpay({
          key: keyId,
          amount: order.amount,
          currency: order.currency,
          name: "Backstage by SoftBridge Labs",
          description: event.title,
          order_id: order.id,
          handler: async (payment) => {
            try {
              const response = await backstageRequest<JsonRecord>(
                `/backstage/events/${encodeURIComponent(id)}/rsvp`,
                token,
                { method: "POST", body: JSON.stringify(payment) },
              );
              const ticket = responseEntity<Ticket>(response, "ticket");
              if (ticket?.status) {
                setSelectedEvent((current) =>
                  current && eventIdentifier(current) === id
                    ? { ...current, myRsvp: { ticketCode: ticket.ticketCode, status: ticket.status } }
                    : current,
                );
              }
              await refreshTickets();
              setNotice({ kind: "success", message: "Payment confirmed and ticket issued." });
            } catch (error) {
              handleApiError(error);
            }
          },
        });
        checkout.open();
      } else {
        const response = await backstageRequest<JsonRecord>(
          `/backstage/events/${encodeURIComponent(id)}/rsvp`,
          token,
          { method: "POST" },
        );
        const ticket = responseEntity<Ticket>(response, "ticket");
        if (ticket?.status) {
          setSelectedEvent((current) =>
            current && eventIdentifier(current) === id
              ? { ...current, myRsvp: { ticketCode: ticket.ticketCode, status: ticket.status } }
              : current,
          );
        }
        await refreshTickets();
        setNotice({ kind: "success", message: "You’re on the list. Your ticket is ready." });
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function cancelTicket(ticket: Ticket) {
    setBusyAction(`cancel:${ticket.ticketCode}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/tickets/${encodeURIComponent(ticket.ticketCode)}/cancel`,
        token,
        { method: "POST" },
      );
      await refreshTickets();
      setNotice({ kind: "success", message: "Your ticket was cancelled." });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function checkInTicket(ticketCode: string) {
    const code = ticketCode.trim();
    if (!code) return;
    setBusyAction(`checkin:${code}`);
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/tickets/${encodeURIComponent(code)}/checkin`,
        token,
        { method: "POST" },
      );
      setNotice({ kind: "success", message: `Ticket ${code} checked in.` });
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  async function sendBroadcast(values: {
    scope: "COMMUNITY" | "EVENT";
    targetId: string;
    subject: string;
    htmlContent: string;
  }) {
    if (!selectedClub) return;
    setBusyAction("broadcast");
    try {
      const response = await backstageRequest<JsonRecord>(
        "/backstage/broadcasts",
        token,
        { method: "POST", body: JSON.stringify(values) },
      );
      const broadcast = responseEntity<{ recipientCount?: number }>(
        response,
        "broadcast",
      );
      setNotice({
        kind: "success",
        message: broadcast?.recipientCount
          ? `Update sent to ${broadcast.recipientCount} members by BCC.`
          : "Your update was sent to club members by BCC.",
      });
      setView("club");
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusyAction("");
    }
  }

  function returnToExplore() {
    setView("explore");
    setSelectedClub(null);
  }

  function toggleSavedEvent(event: EventRecord) {
    const id = eventIdentifier(event);
    if (!id) {
      setNotice({ kind: "error", message: "This event is missing its ID and cannot be saved." });
      return;
    }
    const next = savedEvents.some((saved) => eventIdentifier(saved) === id)
      ? savedEvents.filter((saved) => eventIdentifier(saved) !== id)
      : [event, ...savedEvents];
    try {
      localStorage.setItem("backstage_saved_events", JSON.stringify(next));
      setSavedEvents(next);
    } catch {
      setNotice({ kind: "error", message: "This event could not be saved in this browser." });
    }
  }

  const manageableQuickCreateClubs = useMemo(
    () =>
      myClubs
        .filter((club) => canManageClubEvents(club) && Boolean(clubIdentifier(club)))
        .map((club) => ({
          id: clubIdentifier(club),
          slug: club.slug,
          name: club.name,
        })),
    [myClubs],
  );

  return (
    <div className="workspace">
      <aside className={`workspace-sidebar ${publicMode ? "is-public" : ""}`}>
        <Link className="workspace-brand" href="/" aria-label="Backstage home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>
            <strong>backstage</strong>
            <small>by SoftBridge Labs</small>
          </span>
        </Link>

        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="workspace-nav" aria-label="Main navigation">
          {navigation
            .filter((item) => !publicMode || item.id === "explore")
            .map((item) => (
            <Link
              className={`workspace-nav-item ${
                view === item.id ||
                (view === "new-club" && item.id === "explore") ||
                (publicMode &&
                  item.id === "explore" &&
                  (view === "club" || view === "event"))
                  ? "is-active"
                  : ""
              }`}
              href={item.href}
              key={item.id}
              aria-label={item.label}
              aria-current={
                view === item.id ||
                (view === "new-club" && item.id === "explore") ||
                (publicMode &&
                  item.id === "explore" &&
                  (view === "club" || view === "event"))
                  ? "page"
                  : undefined
              }
            >
              <span className="nav-icon"><Icon name={item.icon} size={19} /></span>
              <span className="nav-label-full">{item.label}</span>
              <span aria-hidden="true" className="nav-label-mobile">{item.mobileLabel}</span>
              {item.id === "tickets" && tickets.length > 0 && (
                <span className="nav-count">{tickets.length}</span>
              )}
            </Link>
            ))}
        </nav>

        {!publicMode && (
          <div className="sidebar-promo">
            <strong>{plan?.isPaid ? "Get Backstage App" : "Unlock 1-mo Pro Free"}</strong>
            <p>{plan?.isPaid ? "Available on Google Play & as an installable Web App." : "Join our Google Group & get the Android app to unlock 1 month Pro free."}</p>
            <button
              aria-label="Get it on Google Play"
              onClick={() => setShowAndroidAppSheet(true)}
              style={{ marginTop: 10, background: "transparent", border: "none", padding: 0, cursor: "pointer", display: "block", width: "100%" }}
              type="button"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Get it on Google Play"
                height={38}
                src="/Badge_GetItOnGP_enus_Digital_Fullcolor_GooglePlay.svg"
                style={{ display: "block", width: 135, height: "auto" }}
              />
            </button>
          </div>
        )}

        <div className="sidebar-profile">
          {!publicMode ? (
            <>
              {getAvatarUrl(account) ? (
                <Image
                  alt=""
                  className="profile-avatar profile-avatar-image"
                  height={40}
                  src={getAvatarUrl(account) || ""}
                  unoptimized
                  width={40}
                />
              ) : (
                <span className="profile-avatar">
                  {(name || email || "B").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="profile-copy">
                <strong>{name}</strong>
                <small>{planLabel} member</small>
              </span>
              <button
                aria-label="Sign out"
                className="profile-signout"
                onClick={() => onSignOut?.()}
                title="Sign out"
                type="button"
              >
                <Icon name="power-off" size={17} />
              </button>
            </>
          ) : (
            <Link className="public-signin-link" href="/">
              Sign in to Backstage <Icon name="arrow-up-right" size={15} />
            </Link>
          )}
        </div>
      </aside>

      <main className="workspace-main">
        {!publicMode && !plan?.isPaid && (
          <button
            className="offer-status-bar"
            onClick={() => setShowAndroidAppSheet(true)}
            type="button"
          >
            <span>🎁 Unlock Backstage Pro free for 1 month — Join Google Group &amp; download the Android app</span>
            <strong>View steps →</strong>
          </button>
        )}
        <header className="workspace-topbar">
          <div className="topbar-breadcrumb">
            <span>Backstage</span>
            <span aria-hidden="true">/</span>
            <strong>
              {["club", "new-event", "edit-club", "members", "analytics", "broadcast", "check-in"].includes(view)
                ? selectedClub?.name || "Community"
                : viewLabel(view)}
            </strong>
          </div>
          <div className="workspace-top-actions">
            <button
              aria-label="Get it on Google Play"
              className="topbar-play-badge"
              onClick={() => setShowAndroidAppSheet(true)}
              style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer", display: "inline-flex", alignItems: "center" }}
              type="button"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Get it on Google Play"
                height={28}
                src="/Badge_GetItOnGP_enus_Digital_Fullcolor_GooglePlay.svg"
                style={{ display: "block", width: "auto" }}
              />
            </button>
            {publicMode && (
              <span className="api-status">
                <i />
                Public page
              </span>
            )}
            {!publicMode && (
              <QuickCreateMenu manageableClubs={manageableQuickCreateClubs} />
            )}
          </div>
        </header>

        <div className="workspace-content">
          {notice && notice.kind === "success" && (
            <div className={`workspace-notice ${notice.kind}`} role="status">
              <span><Icon name="check" size={17} /></span>
              <p>{notice.message}</p>
              <button
                aria-label="Dismiss notification"
                onClick={() => setNotice(null)}
                type="button"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          )}

          {notice && notice.kind === "error" && view !== "ticket" && view !== "overview" && (
            <div
              className="error-modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setNotice(null);
              }}
            >
              <section
                aria-labelledby="error-modal-title"
                aria-modal="true"
                className="error-modal-card"
                role="dialog"
              >
                <div className="error-modal-header">
                  <Icon name="alert" size={24} />
                  <h2 id="error-modal-title">Something went wrong</h2>
                </div>
                <p className="error-modal-message">{notice.message}</p>
                <div className="error-modal-actions">
                  <button
                    className="button button-dark"
                    onClick={() => setNotice(null)}
                    type="button"
                  >
                    Got it
                  </button>
                </div>
              </section>
            </div>
          )}

          {view === "overview" && (
            <OverviewView
              hostedClubCount={hostedClubCount}
              name={name}
              plan={planLabel}
              onOpenClub={openClub}
              events={upcomingEvents}
              groupEvents={groupEvents}
              isLoadingEvents={isLoadingUpcomingEvents}
              savedEvents={savedEvents}
              tickets={tickets}
              clubsYouBelongTo={myClubs}
              avatarUrl={getAvatarUrl(account)}
              email={email}
              activeTab={homeTab}
              feedTab={feedTab}
              onFeedTabChange={setFeedTab}
              onTabChange={setHomeTab}
              onOpenEvent={(event) => {
                const id = eventIdentifier(event);
                if (id) router.push(`/event/${encodeURIComponent(id)}`);
              }}
              onViewTickets={() => setView("tickets")}
              search={search}
              onSearchChange={setSearch}
              onSearchSubmit={(query) => {
                const trimmed = query.trim();
                router.push(
                  trimmed
                    ? `/communities?q=${encodeURIComponent(trimmed)}`
                    : "/communities",
                );
              }}
            />
          )}
          {(view === "explore" || view === "new-club") && (
            <ExploreView
              clubs={clubs}
              isLoading={isLoadingClubs}
              joinedClubIds={joinedClubIds}
              location={location}
              onJoin={joinClub}
              onLocationChange={setLocation}
              onOpenClub={openClub}
              onSearch={refreshClubs}
              onTopicChange={setTopic}
              search={search}
              setSearch={setSearch}
              topic={topic}
              busyAction={busyAction}
              publicMode={publicMode}
            />
          )}
          {view === "my-clubs" && (
            <MyClubsView
              clubs={myClubs}
              events={events}
              managedEventCounts={managedEventCounts}
              isLoadingEvents={isLoadingManageEvents}
              eventsError={manageEventsError}
              onCreateClub={() => setView("new-club")}
              onCreateEvent={(club) => {
                const id = communityRouteIdentifier(club);
                if (!id) {
                  setNotice({ kind: "error", message: "This club is missing its ID or slug." });
                  return;
                }
                router.push(`/community/${encodeURIComponent(id)}/events/new`);
              }}
              onExplore={() => setView("explore")}
              onManageEvents={loadManagedClubEvents}
              onOpenClub={openClub}
              onEditEvent={(event) => {
                setSelectedEvent(event);
                const eventId = eventIdentifier(event);
                if (eventId) router.push(`/event/${encodeURIComponent(eventId)}/edit`);
              }}
              onCancelEvent={cancelEvent}
              onArchiveEvent={archiveEvent}
              onRestoreEvent={restoreEvent}
              onDeleteEvent={deleteEvent}
              onPromoteEvent={(event) => setPromoteEventTarget(event)}
              onSendCertificates={(event) => setCertificateEvent(event)}
              busyAction={busyAction}
              token={token}
              onShareEvent={shareEvent}
              onShareCertificate={shareCertificate}
              certificateRefreshVersion={certificateRefreshVersion}
            />
          )}
          {["club", "new-event", "edit-club", "members", "analytics", "broadcast", "invite", "check-in"].includes(view) &&
            selectedClub && (
              <ClubView
                busyAction={busyAction}
                club={selectedClub}
                events={events}
                isLoading={isLoadingClub}
                canOrganize={Boolean(selectedClub.isOwner || selectedClub.isOrganizer)}
                compact={view === "members" || view === "analytics" || view === "invite" || view === "check-in"}
                joined={
                  isClubForUser(
                    selectedClub,
                    currentUserIds(account?.softbridgeId),
                  ) || selectedClub.isMember === true || joinedClubIds.has(clubIdentifier(selectedClub))
                }
                onBack={returnToExplore}
                onEdit={() => setView("edit-club")}
                onArchive={archiveClub}
                onRestore={restoreClub}
                onShare={shareCurrentCommunity}
                onBroadcast={() => setView("broadcast")}
                onInvite={() => setView("invite")}
                onCheckIn={checkInTicket}
                onCheckInPage={() => setView("check-in")}
                onCreateEvent={() => setView("new-event")}
                onJoin={() => joinClub(selectedClub)}
                onMembers={() => {
                  setMemberOffset(0);
                  setView("members");
                }}
                onAnalytics={() => setView("analytics")}
                onRsvp={rsvp}
                publicMode={publicMode}
                showCheckIn={view === "check-in"}
                onEditEvent={(event) => {
                  setSelectedEvent(event);
                  const eventId = eventIdentifier(event);
                  if (eventId) router.push(`/event/${encodeURIComponent(eventId)}/edit`);
                }}
                onCancelEvent={cancelEvent}
                onSaveEvent={toggleSavedEvent}
                savedEvents={savedEvents}
                activeTicketByEventId={activeTicketByEventId}
              />
            )}
          {["club", "new-event", "edit-club", "members", "analytics", "broadcast", "invite", "check-in"].includes(view) &&
            !selectedClub && (
              <div className="loading-panel">
                <span className="button-spinner" />
                {isLoadingClub ? "Loading community…" : "Community unavailable."}
              </div>
            )}
          {view === "members" && selectedClub && (
            <ClubMembersView
              club={selectedClub}
              members={members}
              total={membersTotal}
              offset={memberOffset}
              isLoading={isLoadingMembers}
              canManageMembers={canManageMembers}
              canManageRoles={canManageRoles}
              canLeave={selectedClub.isMember === true && selectedClub.isOwner !== true}
              busyAction={busyAction}
              currentUid={account?.softbridgeId || currentUserIds()[0] || ""}
              onChangeRole={updateMemberRole}
              onRemoveMember={(uid) => removeClubMember(uid, false)}
              onLeave={() => {
                const uid = account?.softbridgeId || currentUserIds()[0];
                if (uid) void removeClubMember(uid, true);
              }}
              onNext={() => setMemberOffset((current) => current + 50)}
              onPrevious={() => setMemberOffset((current) => Math.max(0, current - 50))}
              token={token}
            />
          )}
          {view === "analytics" && selectedClub && (
            <ClubAnalyticsView
              analytics={analytics}
              busy={isLoadingAnalytics}
              requiresPro={analyticsRequiresPro}
              onUpgrade={() => setView("account")}
            />
          )}
          {view === "invite" && selectedClub && (
            <InviteView
              club={selectedClub}
              onOpenCommunity={() => openClub(selectedClub)}
            />
          )}
          {(view === "event" || view === "edit-event") && (
            <EventDetailView
              busy={Boolean(selectedEvent && busyAction === `rsvp:${eventIdentifier(selectedEvent)}`)}
              event={selectedEvent}
              isLoading={isLoadingClub}
              onRsvp={rsvp}
              publicMode={publicMode}
              busyAction={busyAction}
              onEdit={() => setView("edit-event")}
              onCancel={cancelEvent}
              rsvps={
                selectedEvent && eventRsvpsEventId === eventIdentifier(selectedEvent)
                  ? eventRsvps
                  : []
              }
              isLoadingRsvps={isLoadingEventRsvps}
              rsvpsError={eventRsvpsError}
              onReviewRequest={reviewRsvpRequest}
              onShare={shareCurrentEvent}
              onSaveEvent={toggleSavedEvent}
              savedEvents={savedEvents}
              onArchive={archiveEvent}
              onRestore={restoreEvent}
              onDelete={deleteEvent}
              onPromote={promoteEvent}
              onSendCertificates={() => {
                if (selectedEvent) setCertificateEvent(selectedEvent);
              }}
              token={token}
              onLinkedFormChange={(linkedForm) => {
                setSelectedEvent((prev) => (prev ? { ...prev, linkedForm } : prev));
              }}
            />
          )}
          {view === "tickets" && (
            <TicketsView
              busyAction={busyAction}
              isLoading={isLoadingTickets}
              onCancel={cancelTicket}
              tickets={tickets}
            />
          )}
          {view === "account" && (
            <AccountView
              account={account}
              avatarUrl={getAvatarUrl(account)}
              email={email}
              name={name}
              isUpgrading={busyAction === "upgrade"}
              onUpgrade={upgradePlan}
              onOpenAppTrial={() => setShowAndroidAppSheet(true)}
              onSignOut={() => onSignOut?.()}
              plan={plan}
              usage={usage}
              isLoadingUsage={isLoadingUsage}
              isSavingPromotionPreference={busyAction === "promotion-email-preference"}
              onPromotionEmailPreferenceChange={updatePromotionEmailPreference}
            />
          )}
          {view === "ticket" && (
            <TicketDetailView
              busyAction={busyAction}
              isLoading={isLoadingTickets}
              isNotFound={ticketNotFound}
              errorMessage={ticketErrorMessage}
              onCancel={cancelTicket}
              ticket={selectedTicket}
            />
          )}
        </div>
      </main>

      {view === "new-club" && (
        <CreateClubDialog
          busy={busyAction === "create-club"}
          isPaid={Boolean(plan?.isPaid)}
          onClose={() => {
            setView("explore");
          }}
          onSubmit={createClub}
        />
      )}
      {view === "edit-club" && selectedClub && (
        <CreateClubDialog
          busy={busyAction === "edit-club"}
          initialClub={selectedClub}
          isPaid={Boolean(plan?.isPaid)}
          isEditing
          onClose={() => setView("club")}
          onSubmit={updateClub}
        />
      )}
      {view === "new-event" && selectedClub && (
        <CreateEventDialog
          busy={busyAction === "create-event"}
          clubName={selectedClub?.name || "your club"}
          clubIsPro={selectedClub?.planCode === "PAID_PRO"}
          isPaid={Boolean(plan?.isPaid)}
          manageableClubs={myClubs.filter(
            (c) => canManageClubEvents(c) && Boolean(clubIdentifier(c)),
          )}
          selectedClubId={clubIdentifier(selectedClub)}
          onSelectClub={(id) => {
            const found = myClubs.find((c) => clubIdentifier(c) === id);
            if (found) setSelectedClub(found);
          }}
          onClose={() => {
            const cid = communityRouteIdentifier(selectedClub);
            setView(cid ? "club" : "my-clubs");
            router.replace(cid ? `/community/${encodeURIComponent(cid)}` : "/my-clubs");
          }}
          onSubmit={createEvent}
        />
      )}
      {view === "edit-event" && selectedEvent && (
        <CreateEventDialog
          busy={busyAction === "edit-event"}
          clubName={selectedEvent.community?.name || selectedClub?.name || "your community"}
          clubIsPro={selectedEvent.community?.planCode === "PAID_PRO"}
          isPaid={Boolean(plan?.isPaid)}
          initialEvent={selectedEvent}
          isEditing
          onClose={() => {
            const eid = eventIdentifier(selectedEvent);
            setView(eid ? "event" : "my-clubs");
            router.replace(eid ? `/event/${encodeURIComponent(eid)}` : "/my-clubs");
          }}
          onSubmit={updateEvent}
        />
      )}
      {view === "broadcast" && selectedClub && (
        <BroadcastDialog
          busy={busyAction === "broadcast"}
          club={selectedClub}
          events={events}
          token={token}
          onClose={() => {
            setView("club");
          }}
          onPushSent={(message) => {
            setView("club");
            setNotice({ kind: "success", message });
          }}
          onSubmit={sendBroadcast}
        />
      )}
      {certificateEvent && (
        <CertificateDialog
          event={certificateEvent}
          token={token}
          onClose={() => setCertificateEvent(null)}
          onSent={() => {
            setCertificateEvent(null);
            setCertificateRefreshVersion((current) => current + 1);
            setNotice({ kind: "success", message: "Certificate saved and emailed to the recipient." });
          }}
        />
      )}
      {promoteEventTarget && (
        <div
          className="bottom-sheet-backdrop"
          onClick={() => setPromoteEventTarget(null)}
          role="presentation"
        >
          <div
            aria-label="Promote event details"
            aria-modal="true"
            className="bottom-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <div className="bottom-sheet-header">
              <div>
                <div className="section-eyebrow">BACKSTAGE PROMOTION · INR 499</div>
                <h2>Promote “{promoteEventTarget.title}”</h2>
              </div>
              <button
                aria-label="Close"
                className="dialog-close"
                onClick={() => setPromoteEventTarget(null)}
                type="button"
              >
                ×
              </button>
            </div>
            <p className="bottom-sheet-subtitle">
              Boost your event across Backstage for 7 days and reach local members who match your community topics.
            </p>
            <ul className="promote-feature-list">
              <li>
                <strong>7-day Featured placement</strong>
                <span>Pinned at the top of Backstage Discovery &amp; Feed with a Featured badge.</span>
              </li>
              <li>
                <strong>Targeted email reach</strong>
                <span>Sent via BCC to opted-in Backstage members in the same location who share your event’s topics.</span>
              </li>
              <li>
                <strong>One-time INR 499</strong>
                <span>Secure Razorpay checkout. Extends featured duration by 7 days if already active.</span>
              </li>
            </ul>
            <div className="dialog-actions">
              <button
                className="button button-outline"
                onClick={() => setPromoteEventTarget(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="button button-dark"
                disabled={busyAction === `promote-event:${eventIdentifier(promoteEventTarget)}`}
                onClick={() => {
                  const target = promoteEventTarget;
                  setPromoteEventTarget(null);
                  void promoteEvent(target);
                }}
                type="button"
              >
                {busyAction === `promote-event:${eventIdentifier(promoteEventTarget)}`
                  ? "Opening checkout…"
                  : "Proceed to payment · INR 499"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showAndroidAppSheet && (
        <div
          className="bottom-sheet-backdrop"
          onClick={() => setShowAndroidAppSheet(false)}
          role="presentation"
        >
          <div
            aria-label="Download Backstage App"
            aria-modal="true"
            className="bottom-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <div className="bottom-sheet-header">
              <div>
                <div className="section-eyebrow">AVAILABLE ON GOOGLE PLAY &amp; PWA</div>
                <h2>Get the Backstage App</h2>
              </div>
              <button
                aria-label="Close"
                className="dialog-close"
                onClick={() => setShowAndroidAppSheet(false)}
                type="button"
              >
                ×
              </button>
            </div>
            <p className="bottom-sheet-subtitle">
              Join our Google Group &amp; download the Android app to <strong>unlock Backstage Pro free for 1 month</strong> as a trial.
            </p>
            <ul className="promote-feature-list">
              <li>
                <strong>Step 1 · Join SoftBridge Labs Google Group</strong>
                <span>Required for Play Store access. Join first using your Google account.</span>
                <a
                  className="button button-mini button-outline"
                  href="https://groups.google.com/g/softbridge-labs"
                  onClick={() => setJoinedGroupStep(true)}
                  rel="noreferrer"
                  style={{ marginTop: 8, width: "fit-content" }}
                  target="_blank"
                >
                  {joinedGroupStep ? "Joined Google Group ✓" : "Join Google Group"} <Icon name="arrow-up-right" size={14} />
                </a>
              </li>
              <li>
                <strong>Step 2 · Download on Google Play</strong>
                <span>Once you’ve joined the group, install Backstage from Google Play Store.</span>
                <a
                  href="https://play.google.com/store/apps/details?id=in.softbridgelabs.backstage"
                  onClick={() => setDownloadedAppStep(true)}
                  rel="noreferrer"
                  style={{ marginTop: 8, display: "inline-block" }}
                  target="_blank"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt="Get it on Google Play"
                    height={44}
                    src="/Badge_GetItOnGP_enus_Digital_Fullcolor_GooglePlay.svg"
                    style={{ display: "block", width: 155, height: "auto" }}
                  />
                </a>
              </li>
              <li>
                <strong>Step 3 · Unlock 1-Month Backstage Pro Trial</strong>
                <span>Complete Steps 1 &amp; 2, then claim your free 30-day Pro upgrade.</span>
                <button
                  className="button button-mini button-dark"
                  disabled={claimingTrial || !joinedGroupStep || !downloadedAppStep || Boolean(plan?.isPaid)}
                  onClick={async () => {
                    setClaimingTrial(true);
                    try {
                      const res = await backstageRequest<JsonRecord>("/backstage/billing/claim-app-trial", token, {
                        method: "POST",
                        body: JSON.stringify({}),
                      });
                      await refreshAccount();
                      setShowAndroidAppSheet(false);
                      setNotice({
                        kind: "success",
                        message: typeof res.message === "string" ? res.message : "Backstage Pro 1-month trial unlocked!",
                      });
                    } catch (err) {
                      handleApiError(err);
                    } finally {
                      setClaimingTrial(false);
                    }
                  }}
                  style={{ marginTop: 8, width: "fit-content" }}
                  type="button"
                >
                  {plan?.isPaid
                    ? "Backstage Pro Active ✓"
                    : claimingTrial
                      ? "Unlocking Pro…"
                      : "Claim 1-Month Free Pro Trial"}
                </button>
              </li>
              <li>
                <strong>Install Web App (PWA)</strong>
                <span>Add Backstage to your home screen for fast app-like access on any device.</span>
                <button
                  className="button button-mini button-outline"
                  onClick={async () => {
                    if (deferredPwaPrompt) {
                      await deferredPwaPrompt.prompt();
                      setDeferredPwaPrompt(null);
                    } else {
                      setNotice({
                        kind: "success",
                        message: "Use your browser menu → “Install app” or “Add to Home Screen” to install Backstage as a PWA.",
                      });
                    }
                  }}
                  style={{ marginTop: 8, width: "fit-content" }}
                  type="button"
                >
                  {deferredPwaPrompt ? "Install PWA now" : "How to install PWA"}
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );

  function viewLabel(current: View): string {
    if (current === "new-club") return "Create a club";
    if (current === "new-event") return "Create an event";
    if (current === "edit-club") return "Edit community";
    if (current === "edit-event") return "Edit event";
    if (current === "members") return "Community members";
    if (current === "analytics") return "Community insights";
    if (current === "broadcast") return "Email members";
    if (current === "invite") return "Invite your community";
    if (current === "check-in") return "Ticket check-in";
    if (current === "event") return "Event";
    if (current === "ticket") return "Ticket";
    return navigation.find((item) => item.id === current)?.label ?? "Overview";
  }
}

function OverviewView({
  activeTab,
  avatarUrl,
  clubsYouBelongTo,
  email,
  events,
  feedTab,
  groupEvents,
  hostedClubCount,
  isLoadingEvents,
  name,
  onFeedTabChange,
  onOpenClub,
  onOpenEvent,
  onSearchChange,
  onSearchSubmit,
  onTabChange,
  onViewTickets,
  plan,
  savedEvents,
  search,
  tickets,
}: {
  activeTab: "going" | "saved";
  feedTab: "for-you" | "groups";
  avatarUrl?: string;
  clubsYouBelongTo: Club[];
  email: string;
  events: EventRecord[];
  groupEvents: EventRecord[];
  hostedClubCount: number;
  isLoadingEvents: boolean;
  name: string;
  plan: string;
  savedEvents: EventRecord[];
  tickets: Ticket[];
  search: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (query: string) => void;
  onTabChange: (tab: "going" | "saved") => void;
  onFeedTabChange: (tab: "for-you" | "groups") => void;
  onOpenEvent: (event: EventRecord) => void;
  onViewTickets: () => void;
  onOpenClub: (club: Club) => void;
}) {
  const activeEvents = activeTab === "going" ? tickets : savedEvents;
  const feedEvents = feedTab === "for-you" ? events : groupEvents;

  return (
    <div className="home-discovery">
      <main className="home-discovery-main">
        <form
          className="home-search"
          onSubmit={(event) => {
            event.preventDefault();
            onSearchSubmit(search);
          }}
        >
          <label htmlFor="home-community-search">Find a community</label>
          <div className="home-search-controls">
            <span aria-hidden="true"><Icon name="search" size={18} /></span>
            <input
              id="home-community-search"
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search clubs, topics, or cities"
              value={search}
            />
            <button className="button button-dark" type="submit">Search</button>
          </div>
        </form>

        <div className="home-feed-heading">
          <div>
            <div className="home-mobile-greeting">
              Hi{name ? `, ${name.split(" ")[0]}` : ""}
            </div>
            <div className="section-eyebrow">BACKSTAGE DISCOVERY</div>
            <h1>Find your next good thing</h1>
            <p>Meet people nearby, learn something new, and show up for what you love.</p>
          </div>
          <Link className="button button-outline" href="/communities">
            Browse clubs
          </Link>
        </div>

        <div className="home-feed-tabs" role="tablist" aria-label="Event recommendations">
          <button
            aria-selected={feedTab === "for-you"}
            className={feedTab === "for-you" ? "is-active" : ""}
            onClick={() => onFeedTabChange("for-you")}
            role="tab"
            type="button"
          >
            For you
          </button>
          <button
            aria-selected={feedTab === "groups"}
            className={feedTab === "groups" ? "is-active" : ""}
            onClick={() => onFeedTabChange("groups")}
            role="tab"
            type="button"
          >
            From your groups
          </button>
        </div>

        {isLoadingEvents && (
          <div className="loading-panel">
            <span className="button-spinner" />
            {feedTab === "for-you" ? "Finding events for you…" : "Loading events from your groups…"}
          </div>
        )}
        {!isLoadingEvents && feedEvents.length > 0 && (
          <div className="home-event-grid">
            {feedEvents.map((event) => (
              <HomeEventCard
                event={event}
                key={eventIdentifier(event)}
                onOpen={() => onOpenEvent(event)}
              />
            ))}
          </div>
        )}
        {!isLoadingEvents && feedEvents.length === 0 && (
          <div className="home-empty">
            <span aria-hidden="true"><Icon name="sparkles" size={22} /></span>
            <div>
              <strong>
                {feedTab === "for-you" ? "Your next event is out there." : "Your groups are just getting started."}
              </strong>
              <p>
                {feedTab === "for-you"
                  ? "Search communities to discover events happening around shared interests."
                  : clubsYouBelongTo.length
                    ? "Events published by your communities will show up here."
                    : "Join a community to see its upcoming events in your feed."}
              </p>
            </div>
          </div>
        )}

        <section className="home-groups-section">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">YOUR PEOPLE</div>
              <h2>Communities you’re part of</h2>
            </div>
          </div>
          {clubsYouBelongTo.length ? (
            <div className="home-groups-list">
              {clubsYouBelongTo.slice(0, 4).map((club) => (
                <button
                  className="home-group-row"
                  key={clubIdentifier(club)}
                  onClick={() => onOpenClub(club)}
                  type="button"
                >
                  <span className="home-group-mark">
                    {club.pageCustomization?.coverFileName ? (
                      <Image
                        alt=""
                        className="group-logo-image"
                        fill
                        sizes="40px"
                        src={cdnFileUrl(club.pageCustomization.coverFileName)}
                        style={{ objectFit: "cover" }}
                        unoptimized
                      />
                    ) : (
                      club.name.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span><strong>{club.name}</strong><small>{club.location || "Community"}</small></span>
                  <Icon name="arrow-up-right" size={16} />
                </button>
              ))}
            </div>
          ) : (
            <div className="home-empty compact-empty">
              <div><strong>Nothing in your circles yet.</strong><p>Explore communities to find people who share your interests.</p></div>
            </div>
          )}
        </section>
      </main>

      <aside className="home-discovery-rail">
        <section className="home-profile-card">
          <div className="home-rail-avatar">
            {avatarUrl ? (
              <Image alt="" height={50} src={avatarUrl} unoptimized width={50} />
            ) : name.slice(0, 1).toUpperCase()}
          </div>
          <strong>{name}</strong>
          <span>{email || "SoftBridge member"}</span>
          <div className="home-profile-stats">
            <div className="profile-stat">
              <span className="stat-label">Hosted</span>
              <span className="stat-value">{hostedClubCount}</span>
            </div>
            <div className="profile-stat">
              <span className="stat-label">Plan</span>
              <span className={`stat-plan-badge ${plan.toLowerCase()}`}>{plan}</span>
            </div>
          </div>
        </section>

        <section className="home-rail-section">
          <div className="home-rail-title">
            <h2>My schedule</h2>
            <button className="inline-link" onClick={onViewTickets} type="button">All tickets</button>
          </div>
          <div className="home-schedule-tabs">
            <button
              aria-pressed={activeTab === "going"}
              className={activeTab === "going" ? "is-active" : ""}
              onClick={() => onTabChange("going")}
              type="button"
            >Going</button>
            <button
              aria-pressed={activeTab === "saved"}
              className={activeTab === "saved" ? "is-active" : ""}
              onClick={() => onTabChange("saved")}
              type="button"
            >Saved</button>
          </div>
          {activeEvents.length ? (
            <div className="home-schedule-list">
              {activeTab === "going"
                ? (activeEvents as Ticket[]).slice(0, 4).map((ticket) => (
                    <button className="home-schedule-item" key={ticket.ticketCode} onClick={onViewTickets} type="button">
                      <span className="schedule-date">
                        <Icon name={ticket.status === "CONFIRMED" || ticket.status === "CHECKED_IN" ? "check" : "clock"} size={16} />
                      </span>
                      <span>
                        <strong>{ticket.event?.title || ticket.eventTitle || "Backstage event"}</strong>
                        <small>{ticketStatusLabel(ticket.status)} · {ticket.ticketCode}</small>
                      </span>
                    </button>
                  ))
                : (activeEvents as EventRecord[]).slice(0, 4).map((event) => (
                    <button className="home-schedule-item" key={eventIdentifier(event)} onClick={() => onOpenEvent(event)} type="button">
                      <span className="schedule-date"><Icon name="heart" size={15} /></span>
                      <span><strong>{event.title}</strong><small>{formatDate(event.startsAt)}</small></span>
                    </button>
                  ))}
            </div>
          ) : (
            <p className="home-rail-empty">
              {activeTab === "going" ? "Your event tickets and RSVP requests will appear here." : "Save events to keep them close."}
            </p>
          )}
        </section>

        <section className="home-rail-section">
          <div className="home-rail-title"><h2>Your groups</h2></div>
          {clubsYouBelongTo.length ? (
            <div className="home-rail-groups">
              {clubsYouBelongTo.slice(0, 5).map((club) => (
                <button key={clubIdentifier(club)} onClick={() => onOpenClub(club)} type="button" className="home-rail-group-btn">
                  <span className="home-rail-group-logo">
                    {club.pageCustomization?.coverFileName ? (
                      <Image
                        alt=""
                        className="group-logo-image"
                        fill
                        sizes="28px"
                        src={cdnFileUrl(club.pageCustomization.coverFileName)}
                        style={{ objectFit: "cover" }}
                        unoptimized
                      />
                    ) : (
                      club.name.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  {club.name}
                </button>
              ))}
            </div>
          ) : <p className="home-rail-empty">Join a community and it will appear here.</p>}
        </section>
      </aside>
    </div>
  );
}

function HomeEventCard({
  event,
  onOpen,
}: {
  event: EventRecord;
  onOpen: () => void;
}) {
  const location = event.locationOrUrl || event.community?.location || "Location to be announced";
  const isFeatured = Boolean(event.featuredUntil && new Date(event.featuredUntil) > new Date());

  return (
    <article className={`home-event-card ${isFeatured ? "is-featured" : ""}`}>
      <button className="home-event-image" onClick={onOpen} type="button">
        {event.bannerFileName ? (
          <Image
            alt=""
            fill
            sizes="(max-width: 760px) 100vw, 460px"
            src={cdnFileUrl(event.bannerFileName)}
            unoptimized
          />
        ) : <span aria-hidden="true"><Icon name="sparkles" size={23} /></span>}
        {isFeatured && <span className="home-event-featured">Featured</span>}
        <span className="home-event-date">{formatDate(event.startsAt)}</span>
      </button>
      <div className="home-event-copy">
        <div className="home-event-community">{event.community?.name || "Backstage community"}</div>
        <button className="home-event-title" onClick={onOpen} type="button">{event.title}</button>
        <p>{location}</p>
        <div className="home-event-footer">
          <span>{event.pricing?.type === "paid" ? `${event.pricing.currency || "INR"} ${event.pricing.amount}` : "Free"}</span>
          <button className="button button-dark" onClick={onOpen} type="button">
            View event
          </button>
        </div>
      </div>
    </article>
  );
}

function ExploreView({
  clubs,
  isLoading,
  joinedClubIds,
  location,
  onJoin,
  onLocationChange,
  onOpenClub,
  onSearch,
  onTopicChange,
  search,
  setSearch,
  topic,
  busyAction,
  publicMode,
}: {
  clubs: Club[];
  isLoading: boolean;
  joinedClubIds: Set<string>;
  location: string;
  onJoin: (club: Club) => void;
  onLocationChange: (value: string) => void;
  onOpenClub: (club: Club) => void;
  onSearch: (query?: string) => void;
  onTopicChange: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  topic: string;
  busyAction: string;
  publicMode: boolean;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const hasActiveFilters = Boolean(topic.trim() || location.trim());
  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">FIND YOUR PEOPLE</div>
          <h1>Explore clubs</h1>
          <p>From shared interests to new adventures, your next community is out there.</p>
        </div>
      </div>
      <form
        className={`club-search ${filtersOpen ? "is-open" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(search);
        }}
      >
        <label className="search-field">
          <span aria-hidden="true"><Icon name="search" size={18} /></span>
          <input
            aria-label="Search communities"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search communities"
            value={search}
          />
        </label>
        <button
          aria-controls="explore-filters"
          aria-expanded={filtersOpen}
          className={`filters-toggle ${hasActiveFilters ? "has-filters" : ""}`}
          onClick={() => setFiltersOpen((open) => !open)}
          type="button"
        >
          <Icon name="gear" size={16} />
          <span>Filters</span>
          {hasActiveFilters && <i aria-hidden="true" />}
        </button>
        <div className="club-search-filters" id="explore-filters">
          <label className="filter-field">
            <span>Topic</span>
            <input
              aria-label="Filter by topic"
              onChange={(event) => onTopicChange(event.target.value)}
              placeholder="e.g. design"
              value={topic}
            />
          </label>
          <label className="filter-field">
            <span>Location</span>
            <input
              aria-label="Filter by location"
              onChange={(event) => onLocationChange(event.target.value)}
              placeholder="e.g. Bengaluru"
              value={location}
            />
          </label>
        </div>
        <button className="button button-dark" disabled={isLoading} type="submit">
          {isLoading ? "Searching…" : "Search"}
        </button>
      </form>

      <div className="results-heading">
        <strong>{clubs.length ? `${clubs.length} communities to explore` : "Discover a community"}</strong>
        <span>Find a group that feels like yours.</span>
      </div>
      {isLoading ? (
        <div className="loading-panel"><span className="button-spinner" /> Finding communities…</div>
      ) : clubs.length ? (
        <div className="club-grid">
          {clubs.map((club) => (
            <ClubCard
              key={clubIdentifier(club)}
              club={club}
              joined={joinedClubIds.has(clubIdentifier(club)) || club.isMember}
              joinBusy={busyAction === `join:${clubIdentifier(club)}`}
              onJoin={publicMode ? undefined : () => onJoin(club)}
              onOpen={() => onOpenClub(club)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-panel empty-panel-large">
          <span className="empty-illustration"><Icon name="search" size={32} /></span>
          <div>
            <strong>No clubs found just yet.</strong>
            <p>Try a different search, or be the first to start a club around your thing.</p>
          </div>
        </div>
      )}
    </>
  );
}

function MyClubsView({
  clubs,
  events,
  managedEventCounts,
  isLoadingEvents,
  eventsError,
  onCreateClub,
  onCreateEvent,
  onExplore,
  onManageEvents,
  onOpenClub,
  onEditEvent,
  onCancelEvent,
  onArchiveEvent,
  onRestoreEvent,
  onDeleteEvent,
  onPromoteEvent,
  onSendCertificates,
  busyAction,
  token,
  onShareEvent,
  onShareCertificate,
  certificateRefreshVersion,
}: {
  clubs: Club[];
  events: EventRecord[];
  managedEventCounts: Record<string, number>;
  isLoadingEvents: boolean;
  eventsError: string;
  onCreateClub: () => void;
  onCreateEvent: (club: Club) => void;
  onExplore: () => void;
  onManageEvents: (club: Club) => void;
  onOpenClub: (club: Club) => void;
  onEditEvent: (event: EventRecord) => void;
  onCancelEvent: (event: EventRecord) => void;
  onArchiveEvent: (event: EventRecord) => void;
  onRestoreEvent: (event: EventRecord) => void;
  onDeleteEvent: (event: EventRecord) => void;
  onPromoteEvent: (event: EventRecord) => void;
  onSendCertificates: (event: EventRecord) => void;
  busyAction: string;
  token: string;
  onShareEvent: (event: EventRecord) => void;
  onShareCertificate: (certificate: ManagedCertificate) => void;
  certificateRefreshVersion: number;
}) {
  const [activeTab, setActiveTab] = useState<"clubs" | "events">("clubs");
  const [managedClubId, setManagedClubId] = useState("");
  const manageableClubs = clubs.filter(
    (club) => canManageClubEvents(club) && Boolean(clubIdentifier(club)),
  );
  const selectedManageClub =
    manageableClubs.find((club) => clubIdentifier(club) === managedClubId) ??
    manageableClubs[0] ??
    null;
  const managedEventCount = manageableClubs.reduce(
    (count, club) => count + (managedEventCounts[clubIdentifier(club)] ?? 0),
    0,
  );

  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">YOUR PEOPLE, ALL TOGETHER</div>
          <h1>Your clubs</h1>
          <p>Communities you’ve joined or started with your Backstage account.</p>
        </div>
      </div>
      <div className="my-clubs-tabs" role="tablist" aria-label="Club dashboard">
        <button
          aria-selected={activeTab === "clubs"}
          className={`my-clubs-tab ${activeTab === "clubs" ? "is-active" : ""}`}
          onClick={() => setActiveTab("clubs")}
          role="tab"
          type="button"
        >
          My Clubs <span className="my-clubs-tab-count">{clubs.length}</span>
        </button>
        <button
          aria-selected={activeTab === "events"}
          className={`my-clubs-tab ${activeTab === "events" ? "is-active" : ""}`}
          onClick={() => {
            setActiveTab("events");
            if (selectedManageClub) {
              setManagedClubId(clubIdentifier(selectedManageClub));
              onManageEvents(selectedManageClub);
            }
          }}
          role="tab"
          type="button"
        >
          Manage Events <span className="my-clubs-tab-count">{managedEventCount}</span>
        </button>
      </div>
      {activeTab === "clubs" ? (
        clubs.length ? (
          <div className="club-grid" role="tabpanel">
            {clubs.map((club) => (
              <ClubCard
                key={clubIdentifier(club)}
                club={club}
                onOpen={() => onOpenClub(club)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-panel empty-panel-large" role="tabpanel">
            <span className="empty-illustration"><Icon name="users" size={32} /></span>
            <div>
              <strong>No clubs linked to your account yet.</strong>
              <p>Join a community or start one and it will appear here.</p>
            </div>
            <button className="button button-outline" onClick={onExplore} type="button">
              Explore clubs
            </button>
          </div>
        )
      ) : manageableClubs.length ? (
        <section className="manage-events-panel" role="tabpanel">
          <div className="manage-events-toolbar">
            <div>
              <div className="section-eyebrow">ORGANIZER WORKSPACE</div>
              <h2>Manage your club events</h2>
              <p>Update event details, control visibility, promote events, and send certificates.</p>
            </div>
            <div className="manage-events-toolbar-actions">
              {manageableClubs.length > 1 && (
                <label className="manage-events-club-select">
                  <span>Club</span>
                  <select
                    onChange={(change) => {
                      const club = manageableClubs.find(
                        (item) => clubIdentifier(item) === change.target.value,
                      );
                      if (!club) return;
                      setManagedClubId(clubIdentifier(club));
                      onManageEvents(club);
                    }}
                    value={selectedManageClub ? clubIdentifier(selectedManageClub) : ""}
                  >
                    {manageableClubs.map((club) => (
                      <option key={clubIdentifier(club)} value={clubIdentifier(club)}>
                        {club.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {selectedManageClub && (
                <button
                  className="button button-dark"
                  onClick={() => onCreateEvent(selectedManageClub)}
                  type="button"
                >
                  <Icon name="plus" size={15} /> Create event
                </button>
              )}
            </div>
          </div>
          {isLoadingEvents ? (
            <div className="loading-panel"><span className="button-spinner" /> Loading club events…</div>
          ) : eventsError ? (
            <div className="empty-panel" role="alert">
              <span className="empty-illustration"><Icon name="calendar" size={30} /></span>
              <div>
                <strong>Could not load events.</strong>
                <p>{eventsError}</p>
              </div>
            </div>
          ) : events.length ? (
            <div className="managed-event-list">
              {events.map((event) => (
                <ManagedEventCard
                  busyAction={busyAction}
                  event={event}
                  key={eventIdentifier(event)}
                  onEdit={() => onEditEvent(event)}
                  onCancel={() => onCancelEvent(event)}
                  onArchive={() => onArchiveEvent(event)}
                  onRestore={() => onRestoreEvent(event)}
                  onDelete={() => onDeleteEvent(event)}
                  onPromote={() => onPromoteEvent(event)}
                  onSendCertificate={() => onSendCertificates(event)}
                  token={token}
                  onShareEvent={() => onShareEvent(event)}
                  onShareCertificate={onShareCertificate}
                  certificateRefreshVersion={certificateRefreshVersion}
                />
              ))}
            </div>
          ) : (
            <div className="empty-panel">
              <span className="empty-illustration"><Icon name="calendar" size={30} /></span>
              <div>
                <strong>No events for {selectedManageClub?.name || "this club"} yet.</strong>
                <p>Events you create for this club will appear here with their management options.</p>
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="empty-panel empty-panel-large" role="tabpanel">
          <span className="empty-illustration"><Icon name="calendar" size={32} /></span>
          <div>
            <strong>You don’t organize any clubs yet.</strong>
            <p>Manage events will be available for clubs where you’re an owner or organizer.</p>
          </div>
        </div>
      )}
    </>
  );
}

function ManagedEventCard({
  busyAction,
  event,
  onEdit,
  onCancel,
  onArchive,
  onRestore,
  onDelete,
  onPromote,
  onSendCertificate,
  token,
  onShareEvent,
  onShareCertificate,
  certificateRefreshVersion,
}: {
  busyAction: string;
  event: EventRecord;
  onEdit: () => void;
  onCancel: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onPromote: () => void;
  onSendCertificate: () => void;
  token: string;
  onShareEvent: () => void;
  onShareCertificate: (certificate: ManagedCertificate) => void;
  certificateRefreshVersion: number;
}) {
  const [showCertificates, setShowCertificates] = useState(false);
  const [showOps, setShowOps] = useState(false);
  const [certificates, setCertificates] = useState<ManagedCertificate[]>([]);
  const [isLoadingCertificates, setIsLoadingCertificates] = useState(false);
  const [certificatesError, setCertificatesError] = useState("");
  const [busyCertificateId, setBusyCertificateId] = useState("");
  const id = eventIdentifier(event);
  const isPastEvent = Boolean(event.endsAt && new Date(event.endsAt) < new Date());
  const isCancelled = event.status === "cancelled";
  const isArchived = Boolean(event.archivedAt);
  const isFeatured = Boolean(event.featuredUntil && new Date(event.featuredUntil) > new Date());
  const canSendCertificate = event.status === "published";
  const canPromote = event.status === "published" && !isArchived && !isPastEvent;
  const canDelete = isPastEvent && (isArchived || isCancelled);

  const loadCertificates = useCallback(async () => {
    setIsLoadingCertificates(true);
    setCertificatesError("");
    try {
      const response = await backstageRequest<JsonRecord>(
        `/backstage/events/${encodeURIComponent(id)}/certificates`,
        token,
      );
      setCertificates(responseList<ManagedCertificate>(response, "certificates"));
    } catch (error) {
      setCertificatesError(getErrorMessage(error));
    } finally {
      setIsLoadingCertificates(false);
    }
  }, [id, token]);

  useEffect(() => {
    if (!showCertificates) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load or refresh certificates when the panel opens.
    void loadCertificates();
  }, [certificateRefreshVersion, loadCertificates, showCertificates]);

  async function sendCertificateEmail(certificate: ManagedCertificate) {
    setBusyCertificateId(certificate.id);
    setCertificatesError("");
    try {
      await backstageRequest<JsonRecord>(
        `/backstage/certificates/${encodeURIComponent(certificate.id)}/send`,
        token,
        { method: "POST", body: JSON.stringify({}) },
      );
      await loadCertificates();
    } catch (error) {
      setCertificatesError(getErrorMessage(error));
    } finally {
      setBusyCertificateId("");
    }
  }

  return (
    <article className="managed-event-card">
      <div className="managed-event-summary">
        <div className="section-eyebrow">{formatDate(event.startsAt)}</div>
        <h3>
          <Link href={`/event/${encodeURIComponent(id)}`}>{event.title}</Link>
        </h3>
        <p>{event.locationOrUrl || "Location to be announced"}</p>
        <div className="managed-event-statuses">
          {event.status === "draft" && <span className="event-draft-label">Draft</span>}
          {isCancelled && <span className="event-cancelled-label">Cancelled</span>}
          {isArchived && <span className="event-cancelled-label">Archived</span>}
          {isFeatured && <span className="event-featured-notice">Featured</span>}
        </div>
      </div>
      <div className="managed-event-actions">
        {event.status === "published" && !isArchived && (
          <button className="button button-outline" onClick={onShareEvent} type="button">
            Share event
          </button>
        )}
        {event.status === "published" && !isArchived && (
          <button
            className="button button-outline"
            onClick={() => setShowOps((prev) => !prev)}
            type="button"
          >
            {showOps ? "Hide operations" : "Operations"}
          </button>
        )}
        <button
          className="button button-outline"
          disabled={isArchived}
          onClick={onEdit}
          type="button"
        >
          Edit
        </button>
        {event.status !== "cancelled" && !isArchived && (
          <button
            className="button button-outline"
            disabled={busyAction === `cancel-event:${id}`}
            onClick={onCancel}
            type="button"
          >
            {busyAction === `cancel-event:${id}` ? "Cancelling…" : "Cancel"}
          </button>
        )}
        {canPromote && (
          <button
            className="button button-dark"
            disabled={busyAction === `promote-event:${id}`}
            onClick={onPromote}
            type="button"
          >
            {busyAction === `promote-event:${id}`
              ? "Opening checkout…"
              : isFeatured ? "Extend promotion" : "Promote"}
          </button>
        )}
        {canSendCertificate && (
          <button className="button button-outline" onClick={onSendCertificate} type="button">
            Send certificate
          </button>
        )}
        {!isArchived && (
          <button
            className="button button-outline"
            disabled={busyAction === `archive-event:${id}`}
            onClick={onArchive}
            type="button"
          >
            {busyAction === `archive-event:${id}` ? "Archiving…" : "Archive"}
          </button>
        )}
        {isArchived && (
          <button
            className="button button-outline"
            disabled={busyAction === `restore-event:${id}`}
            onClick={onRestore}
            type="button"
          >
            {busyAction === `restore-event:${id}` ? "Restoring…" : "Restore"}
          </button>
        )}
        <button
          className="button button-outline cancel-ticket"
          disabled={busyAction === `delete-event:${id}`}
          onClick={onDelete}
          title={canDelete
            ? "Permanent deletion is also blocked while tickets, certificates, or promotions refer to this event."
            : "Delete is available after the event ends and it has been archived or cancelled."}
          type="button"
        >
          {busyAction === `delete-event:${id}` ? "Deleting…" : "Delete"}
        </button>
        <Link
          className="button button-outline"
          href={`/event/${encodeURIComponent(id)}`}
        >
          Manage RSVPs
        </Link>
        <button
          aria-expanded={showCertificates}
          className="button button-outline"
          onClick={() => {
            const nextVisible = !showCertificates;
            setShowCertificates(nextVisible);
          }}
          type="button"
        >
          {showCertificates ? "Hide certificates" : "Certificates"}
        </button>
      </div>
      {showCertificates && (
        <div className="managed-certificates">
          <div className="managed-certificates-heading">
            <strong>Issued certificates</strong>
            <button
              className="text-button"
              disabled={isLoadingCertificates}
              onClick={() => void loadCertificates()}
              type="button"
            >
              {isLoadingCertificates ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          {isLoadingCertificates ? (
            <div className="loading-panel"><span className="button-spinner" /> Loading certificates…</div>
          ) : certificatesError ? (
            <p className="form-error" role="alert">{certificatesError}</p>
          ) : certificates.length ? (
            <ul className="managed-certificate-list">
              {certificates.map((certificate) => (
                <li key={certificate.id}>
                  <div>
                    <strong>{certificate.recipientName}</strong>
                    <span>
                      {certificate.emailStatus === "SENT"
                        ? "Email sent"
                        : certificate.emailStatus === "FAILED"
                          ? "Email failed"
                          : "Not sent"}
                      {certificate.issuedAt ? ` · ${formatDate(certificate.issuedAt)}` : ""}
                    </span>
                  </div>
                  <div className="managed-certificate-actions">
                    {certificate.emailStatus === "SENT" ? (
                      <button
                        className="text-button"
                        onClick={() => onShareCertificate(certificate)}
                        type="button"
                      >
                        Share certificate
                      </button>
                    ) : (
                      <button
                        className="text-button"
                        disabled={busyCertificateId === certificate.id}
                        onClick={() => void sendCertificateEmail(certificate)}
                        type="button"
                      >
                        {busyCertificateId === certificate.id
                          ? "Sending…"
                          : certificate.emailStatus === "FAILED" ? "Retry email" : "Send email"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">No certificates have been issued for this event yet.</p>
          )}
        </div>
      )}
      {showOps && (
        <div style={{ gridColumn: "1 / -1" }}>
          <EventV13Ops
            clubIdOrSlug={event.community?.slug}
            eventId={id}
            token={token}
          />
        </div>
      )}
    </article>
  );
}

function ClubCard({
  club,
  joined,
  joinBusy,
  onJoin,
  onOpen,
}: {
  club: Club;
  joined?: boolean;
  joinBusy?: boolean;
  onJoin?: () => void;
  onOpen: () => void;
}) {
  const topics = club.topics?.slice(0, 3) ?? [];
  return (
    <article className="club-card">
      <button className="club-card-open" onClick={onOpen} type="button">
        <span className="club-card-art" aria-hidden="true">
          {club.pageCustomization?.coverFileName ? (
            <Image
              alt=""
              className="club-card-banner"
              fill
              sizes="(max-width: 600px) 100px, 150px"
              src={cdnFileUrl(club.pageCustomization.coverFileName)}
              style={{ objectFit: "cover" }}
              unoptimized
            />
          ) : (
            <span className="club-card-symbol">{club.name.slice(0, 1).toUpperCase()}</span>
          )}
          {club.planCode === "PAID_PRO"
            ? <span className="plan-badge pro club-pro-badge">PRO</span>
            : <span className="club-card-stamp">CLUB<br />HOUSE</span>}
        </span>
        <span className="club-card-copy">
          <span className="club-location">{club.location || "A community for everyone"}</span>
          <strong>{club.name}</strong>
          <span className="club-description">
            {club.description || "A place to meet, share ideas, and do more together."}
          </span>
          <span className="topic-list">
            {topics.map((item) => <i key={item}>{item}</i>)}
          </span>
        </span>
      </button>
      <div className="club-card-footer">
        <span>{club.membersCount ?? club.memberCount ?? "—"} members</span>
        <div>
          <button className="text-button" onClick={onOpen} type="button">View club</button>
          {onJoin && !joined && (
            <button
              className="button button-mini"
              disabled={joinBusy}
              onClick={onJoin}
              type="button"
            >
              {joinBusy ? "Joining…" : "Join"}
            </button>
          )}
          {joined && <span className="joined-label">Joined <Icon name="check" size={14} /></span>}
        </div>
      </div>
    </article>
  );
}

function ClubView({
  busyAction,
  club,
  events,
  isLoading,
  canOrganize,
  compact,
  joined,
  onBack,
  onEdit,
  onArchive,
  onRestore,
  onShare,
  onBroadcast,
  onInvite,
  onCheckIn,
  onCheckInPage,
  onCreateEvent,
  onJoin,
  onMembers,
  onAnalytics,
  onRsvp,
  onEditEvent,
  onCancelEvent,
  onSaveEvent,
  savedEvents,
  publicMode,
  showCheckIn,
  activeTicketByEventId,
}: {
  busyAction: string;
  club: Club;
  events: EventRecord[];
  isLoading: boolean;
  canOrganize: boolean;
  compact: boolean;
  joined: boolean;
  onBack: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onShare: () => void;
  onBroadcast: () => void;
  onInvite: () => void;
  onCheckIn: (ticketCode: string) => void;
  onCheckInPage: () => void;
  onCreateEvent: () => void;
  onJoin: () => void;
  onMembers: () => void;
  onAnalytics: () => void;
  onRsvp: (event: EventRecord) => void;
  onEditEvent: (event: EventRecord) => void;
  onCancelEvent: (event: EventRecord) => void;
  onSaveEvent: (event: EventRecord) => void;
  savedEvents: EventRecord[];
  publicMode: boolean;
  showCheckIn: boolean;
  activeTicketByEventId?: Map<string, Ticket>;
}) {
  const customization = club.pageCustomization;
  const accentColor = customization?.accentColor || "#527451";

  return (
    <>
      <button className="back-link" onClick={onBack} type="button"><Icon name="chevron-left" size={17} /> Back to clubs</button>
      <section
        className={`club-hero ${customization?.layout === "spotlight" ? "spotlight-layout" : ""}`}
        style={{ borderColor: accentColor }}
      >
        <div className="club-hero-art" aria-hidden="true">
          {customization?.coverFileName ? (
            <Image
              alt=""
              className="custom-page-cover"
              fill
              sizes="(max-width: 760px) 100vw, 245px"
              src={cdnFileUrl(customization.coverFileName)}
              unoptimized
            />
          ) : (
            <>
              <span style={{ color: accentColor }}>{club.name.slice(0, 1).toUpperCase()}</span>
              <i className="hero-art-star"><Icon name="sparkles" size={22} /></i>
              <i className="hero-art-orbit" />
            </>
          )}
        </div>
        <div className="club-hero-copy">
          <div className="section-eyebrow">{club.location || "A BACKSTAGE COMMUNITY"}</div>
          <div className="club-title-row">
            <h1>{club.name}</h1>
            {club.planCode === "PAID_PRO" && <span className="plan-badge pro">PRO</span>}
          </div>
          {customization?.tagline && <strong className="custom-page-tagline" style={{ color: accentColor }}>{customization.tagline}</strong>}
          <p>{club.description || "Meet people who share your interests and make something happen together."}</p>
          {customization?.about && <p className="custom-page-about">{customization.about}</p>}
          <div className="topic-list">
            {(club.topics ?? []).map((item) => <i key={item}>{item}</i>)}
          </div>
          {club.status === "archived" && (
            <p className="archived-notice">This community is archived. New members and events are paused.</p>
          )}
          <div className="club-hero-actions">
            {club.status !== "archived" && (
              <button className="button button-outline" onClick={onShare} type="button">
                <Icon name="share" size={16} /> Share community
              </button>
            )}
            {!publicMode && joined && canOrganize && club.status !== "archived" && (
              <button className="button button-outline" onClick={onBroadcast} type="button">
                Notify Members
              </button>
            )}
            {!publicMode && joined && canOrganize && (
              <button className="button button-outline" onClick={onInvite} type="button">
                Embed invite
              </button>
            )}
            {!publicMode && !joined && club.status !== "archived" && (
              <button
                className="button button-dark"
                disabled={busyAction.startsWith("join:")}
                onClick={onJoin}
                type="button"
              >
                {busyAction.startsWith("join:") ? "Joining…" : "Join this club"}
              </button>
            )}
            {!publicMode && canOrganize && club.status !== "archived" && (
              <>
                <button className="button button-outline" onClick={onCreateEvent} type="button">
                  <Icon name="plus" size={15} /> Create an event
                </button>
                <button className="button button-outline" onClick={onCheckInPage} type="button">
                  Ticket check-in
                </button>
              </>
            )}
            {!publicMode && joined && (
              <button className="button button-outline" onClick={onMembers} type="button">
                View members
              </button>
            )}
            {!publicMode && canOrganize && (
              <button className="button button-outline" onClick={onAnalytics} type="button">
                Pro insights
              </button>
            )}
            {!publicMode && club.isOwner && club.status !== "archived" && (
              <>
                <button className="button button-outline" onClick={onEdit} type="button">
                  Edit community
                </button>
                <button className="button button-outline" disabled={busyAction === "archive-club"} onClick={onArchive} type="button">
                  {busyAction === "archive-club" ? "Archiving…" : "Archive"}
                </button>
              </>
            )}
            {!publicMode && club.isOwner && club.status === "archived" && (
              <button className="button button-dark" disabled={busyAction === "restore-club"} onClick={onRestore} type="button">
                {busyAction === "restore-club" ? "Restoring…" : "Restore community"}
              </button>
            )}
          </div>
        </div>
      </section>

      {!compact && <section className="section-block club-events-section">
        <div className="section-heading">
          <div>
            <div className="section-eyebrow">MAKE A PLAN</div>
            <h2>Upcoming events</h2>
          </div>
          {!publicMode && canOrganize && club.status !== "archived" && (
            <button className="inline-link" onClick={onCreateEvent} type="button">
              Create event <Icon name="plus" size={15} />
            </button>
          )}
        </div>
        {isLoading ? (
          <div className="loading-panel"><span className="button-spinner" /> Loading club…</div>
        ) : events.length ? (
          <div className="event-list">
            {events.map((event) => (
              <EventCard
                busy={busyAction === `rsvp:${eventIdentifier(event)}`}
                event={event}
                key={eventIdentifier(event)}
                onRsvp={() => onRsvp(event)}
                publicMode={publicMode}
                canManage={canOrganize && club.status !== "archived"}
                busyAction={busyAction}
                onEdit={() => onEditEvent(event)}
                onCancel={() => onCancelEvent(event)}
                onSave={() => onSaveEvent(event)}
                isSaved={savedEvents.some((saved) => eventIdentifier(saved) === eventIdentifier(event))}
                myTicket={activeTicketByEventId?.get(eventIdentifier(event))}
              />
            ))}
          </div>
        ) : (
          <div className="empty-panel">
            <span className="empty-illustration"><Icon name="calendar" size={32} /></span>
            <div>
              <strong>No events on the calendar yet.</strong>
              <p>Start the first one and give the group a reason to get together.</p>
            </div>
            {!publicMode && canOrganize && club.status !== "archived" && (
              <button className="button button-outline" onClick={onCreateEvent} type="button">
                Create an event
              </button>
            )}
          </div>
        )}
      </section>}
      {showCheckIn && !publicMode && (
        <section className="section-block checkin-section">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">ORGANIZER TOOLS</div>
              <h2>Check in a ticket</h2>
            </div>
          </div>
          <TicketCheckinForm busyAction={busyAction} onCheckIn={onCheckIn} />
        </section>
      )}
    </>
  );
}

function ClubMembersView({
  club,
  members,
  total,
  offset,
  isLoading,
  canManageMembers,
  canManageRoles,
  canLeave,
  busyAction,
  currentUid,
  onChangeRole,
  onRemoveMember,
  onLeave,
  onNext,
  onPrevious,
  token,
}: {
  club: Club;
  members: ClubMember[];
  total: number;
  offset: number;
  isLoading: boolean;
  canManageMembers: boolean;
  canManageRoles: boolean;
  canLeave: boolean;
  busyAction: string;
  currentUid: string;
  onChangeRole: (uid: string, role: "member" | "co_organizer") => void;
  onRemoveMember: (uid: string) => void;
  onLeave: () => void;
  onNext: () => void;
  onPrevious: () => void;
  token: string;
}) {
  const [memberQuery, setMemberQuery] = useState("");
  const [openRoleUid, setOpenRoleUid] = useState<string | null>(null);
  const [staffBusyUid, setStaffBusyUid] = useState<string>("");
  const [roleOverrides, setRoleOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!openRoleUid) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenRoleUid(null);
    };
    const onClick = () => setOpenRoleUid(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [openRoleUid]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      [m.name, m.role, m.uid].some((v) => String(v || "").toLowerCase().includes(q)),
    );
  }, [memberQuery, members]);

  async function handleSelectRole(uid: string, roleKey: "member" | "co_organizer" | "MARKETING" | "CHECKIN_STAFF") {
    setOpenRoleUid(null);
    if (roleKey === "member" || roleKey === "co_organizer") {
      setRoleOverrides((prev) => ({ ...prev, [uid]: roleKey }));
      onChangeRole(uid, roleKey);
      return;
    }
    const clubIdOrSlug = communityRouteIdentifier(club);
    if (!clubIdOrSlug || !token) return;
    setStaffBusyUid(uid);
    try {
      await assignClubStaff(clubIdOrSlug, { targetUid: uid, role: roleKey }, token);
      setRoleOverrides((prev) => ({ ...prev, [uid]: roleKey.toLowerCase() }));
    } finally {
      setStaffBusyUid("");
    }
  }

  return (
    <section className="section-block member-directory">
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">YOUR COMMUNITY</div>
          <h1>{club.name} members</h1>
          <p>{total} people are part of this community.</p>
        </div>
        {canLeave && !club.isOwner && (
          <button className="button button-outline" onClick={onLeave} type="button">
            Leave community
          </button>
        )}
      </div>
      <div style={{ marginBottom: 14 }}>
        <input
          aria-label="Search members"
          onChange={(e) => setMemberQuery(e.target.value)}
          placeholder="Search members by name or role…"
          style={{
            width: "100%",
            maxWidth: 360,
            border: "1px solid rgba(25, 31, 24, 0.2)",
            borderRadius: 10,
            padding: "9px 12px",
            background: "#fff",
          }}
          type="search"
          value={memberQuery}
        />
      </div>
      {isLoading ? (
        <div className="loading-panel"><span className="button-spinner" /> Loading members…</div>
      ) : filteredMembers.length ? (
        <div className="member-list">
          {filteredMembers.map((member, index) => {
            const busy = Boolean(member.uid && (
              busyAction === `member-role:${member.uid}` ||
              busyAction === `member-remove:${member.uid}` ||
              staffBusyUid === member.uid
            ));
            const effectiveRole = (member.uid && roleOverrides[member.uid]) || member.role;
            const isMenuOpen = Boolean(member.uid && openRoleUid === member.uid);
            return (
              <article className="member-card" key={member.uid || `${member.name}-${offset + index}`}>
                {member.avatar_url ? (
                  <Image
                    alt=""
                    className="member-avatar"
                    height={48}
                    src={member.avatar_url}
                    unoptimized
                    width={48}
                  />
                ) : (
                  <span className="member-avatar member-avatar-fallback">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="member-card-copy">
                  <strong>{member.name}</strong>
                  <span>{effectiveRole.replace(/_/g, " ")}</span>
                </div>
                {canManageRoles && member.uid && member.role !== "owner" && (
                  <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
                    <button
                      aria-expanded={isMenuOpen}
                      aria-haspopup="menu"
                      className="button button-outline button-mini"
                      disabled={busy}
                      onClick={() => setOpenRoleUid(isMenuOpen ? null : member.uid || null)}
                      type="button"
                    >
                      {busy ? "Saving…" : `Role: ${effectiveRole.replace(/_/g, " ")} ▾`}
                    </button>
                    {isMenuOpen && (
                      <div
                        className="quick-create-popover"
                        role="menu"
                        style={{
                          right: 0,
                          minWidth: 180,
                          maxHeight: 200,
                          overflowY: "auto",
                          zIndex: 50,
                          ...(index >= filteredMembers.length - 2
                            ? { top: "auto", bottom: "calc(100% + 6px)" }
                            : {}),
                        }}
                      >
                        {(
                          [
                            { key: "member", label: "Member" },
                            { key: "co_organizer", label: "Co-Organizer" },
                            { key: "MARKETING", label: "Marketing" },
                            { key: "CHECKIN_STAFF", label: "Check-In Staff" },
                          ] as const
                        ).map((opt) => (
                          <button
                            className="quick-create-item"
                            key={opt.key}
                            onClick={() => void handleSelectRole(member.uid || "", opt.key)}
                            role="menuitem"
                            type="button"
                          >
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {canManageMembers && member.uid && member.role !== "owner" && (
                  <button
                    className="text-button cancel-ticket"
                    disabled={busy || (member.role === "co_organizer" && !canManageRoles)}
                    onClick={() => onRemoveMember(member.uid || "")}
                    type="button"
                  >
                    Remove
                  </button>
                )}
                {currentUid && currentUid === member.uid && <span className="member-you-label">You</span>}
    </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-panel">
          <strong>No member profiles are available yet.</strong>
          <p>New members will appear here after joining.</p>
        </div>
      )}
      {total > 50 && (
        <div className="member-pagination">
          <button className="button button-outline" disabled={offset === 0 || isLoading} onClick={onPrevious} type="button">
            Previous
          </button>
          <span>{offset + 1}–{Math.min(offset + 50, total)} of {total}</span>
          <button className="button button-outline" disabled={offset + 50 >= total || isLoading} onClick={onNext} type="button">
            Next
          </button>
        </div>
      )}
    </section>
  );
}

function ClubAnalyticsView({
  analytics,
  busy,
  requiresPro,
  onUpgrade,
}: {
  analytics: ClubAnalytics | null;
  busy: boolean;
  requiresPro: boolean;
  onUpgrade: () => void;
}) {
  if (requiresPro) {
    return (
      <section className="premium-insights-card">
        <span className="premium-insights-icon"><Icon name="sparkles" size={25} /></span>
        <div className="section-eyebrow">BACKSTAGE PRO</div>
        <h1>Understand your community</h1>
        <p>Unlock member growth, RSVP, check-in, and ticket revenue insights for your organizers.</p>
        <ul>
          <li>Community growth and event activity</li>
          <li>RSVP and attendee check-in totals</li>
          <li>Ticket sales grouped by currency</li>
        </ul>
        <button className="button button-dark" onClick={onUpgrade} type="button">
          Explore Backstage Pro
        </button>
      </section>
    );
  }
  if (busy || !analytics) {
    return <div className="loading-panel"><span className="button-spinner" /> Loading community insights…</div>;
  }

  return (
    <section className="section-block analytics-view">
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">BACKSTAGE PRO INSIGHTS</div>
          <h1>Community insights</h1>
          <p>Performance and attendance across your community’s events.</p>
        </div>
      </div>
      <div className="analytics-stat-grid">
        <article><span>Members</span><strong>{analytics.memberCount}</strong></article>
        <article><span>Events</span><strong>{analytics.eventCount}</strong></article>
        <article><span>Upcoming</span><strong>{analytics.upcomingEvents}</strong></article>
        <article><span>RSVPs</span><strong>{analytics.totalRsvps}</strong></article>
        <article><span>Tickets sold</span><strong>{analytics.ticketsSold}</strong></article>
        <article><span>Checked in</span><strong>{analytics.checkedIn}</strong></article>
        <article className="analytics-revenue">
          <span>Gross ticket revenue</span>
          {analytics.grossRevenueByCurrency.length ? (
            analytics.grossRevenueByCurrency.map((revenue) => (
              <strong key={revenue.currency}>
                {revenue.currency} {revenue.amount.toLocaleString()}
              </strong>
            ))
          ) : <strong>—</strong>}
    </article>
      </div>
      <div className="section-heading">
        <div><div className="section-eyebrow">ACTIVITY</div><h2>Recent events</h2></div>
      </div>
      {analytics.events.length ? (
        <div className="event-list">
          {analytics.events.map((event) => (
            <article className="analytics-event-row" key={eventIdentifier(event)}>
              <div>
                <strong>{event.title}</strong>
                <span>{formatDate(event.startsAt)}</span>
              </div>
              <span className={`event-status-label ${event.status || "published"}`}>{event.status || "published"}</span>
              <span>{event.rsvpCount || 0} RSVPs</span>
              <span>{event.capacity || 0} capacity</span>
    </article>
          ))}
        </div>
      ) : (
        <div className="empty-panel"><strong>No event activity yet.</strong></div>
      )}
    </section>
  );
}

function TicketCheckinForm({
  busyAction,
  onCheckIn,
}: {
  busyAction: string;
  onCheckIn: (ticketCode: string) => void;
}) {
  const [ticketCode, setTicketCode] = useState("");
  return (
    <form
      className="checkin-form"
      onSubmit={(event) => {
        event.preventDefault();
        onCheckIn(ticketCode);
      }}
    >
      <div>
        <strong>Welcome your guests</strong>
        <p>Enter an attendee’s ticket code. Organizer permissions are checked by Backstage.</p>
      </div>
      <input
        aria-label="Ticket code"
        onChange={(event) => setTicketCode(event.target.value)}
        placeholder="BST-A1B2C3D4"
        required
        value={ticketCode}
      />
      <button
        className="button button-dark"
        disabled={busyAction === `checkin:${ticketCode.trim()}`}
        type="submit"
      >
        {busyAction === `checkin:${ticketCode.trim()}` ? "Checking in…" : "Check in"}
      </button>
    </form>
  );
}

function InviteView({
  club,
  onOpenCommunity,
}: {
  club: Club;
  onOpenCommunity: () => void;
}) {
  const [copyMessage, setCopyMessage] = useState("");
  const communityId = communityRouteIdentifier(club);
  const [embedUrl, setEmbedUrl] = useState("");
  useEffect(() => {
    if (communityId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Resolve the origin only in the browser to avoid server/client URL mismatches.
      setEmbedUrl(`${window.location.origin}/embed/community/${encodeURIComponent(communityId)}`);
    }
  }, [communityId]);
  const htmlSnippet = embedUrl
    ? `<iframe src="${escapeEmailHtml(embedUrl)}" title="${escapeEmailHtml(`Join ${club.name}`)}" width="100%" height="420" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    : "";

  async function copyEmbedCode() {
    try {
      await navigator.clipboard.writeText(htmlSnippet);
      setCopyMessage("Embed code copied.");
    } catch {
      setCopyMessage("Clipboard access is unavailable. Select and copy the HTML below.");
    }
  }

  return (
    <section className="invite-view">
      <button className="back-link" onClick={onOpenCommunity} type="button"><Icon name="chevron-left" size={17} /> Back to community</button>
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">GROW YOUR COMMUNITY</div>
          <h1>Embed an invite</h1>
          <p>Share a small Backstage community card on your website. Visitors can open your public page to learn more and join.</p>
        </div>
      </div>
      <div className="invite-layout">
        <section className="invite-code-card">
          <label htmlFor="community-embed-html">HTML embed code</label>
          <textarea id="community-embed-html" readOnly rows={5} value={htmlSnippet} />
          <button className="button button-dark" disabled={!htmlSnippet} onClick={copyEmbedCode} type="button">
            Copy HTML
          </button>
          <p aria-live="polite">{copyMessage}</p>
        </section>
        <section className="invite-preview-card">
          <div className="section-eyebrow">LIVE PREVIEW</div>
          {communityId ? (
            <iframe
              className="community-embed-preview"
              height="420"
              src={`/embed/community/${encodeURIComponent(communityId)}`}
              title={`${club.name} invite preview`}
              width="100%"
            />
          ) : (
            <p>This community needs a public URL before it can be embedded.</p>
          )}
        </section>
      </div>
    </section>
  );
}

function EventDetailView({
  busy,
  event,
  isLoading,
  onRsvp,
  publicMode,
  busyAction,
  onEdit,
  onCancel,
  onArchive,
  onRestore,
  onDelete,
  onPromote,
  onSendCertificates,
  rsvps,
  isLoadingRsvps,
  rsvpsError,
  onReviewRequest,
  onShare,
  onSaveEvent,
  savedEvents,
  token,
  onLinkedFormChange,
}: {
  busy: boolean;
  event: EventRecord | null;
  isLoading: boolean;
  onRsvp: (event: EventRecord) => void;
  publicMode: boolean;
  busyAction: string;
  onEdit: () => void;
  onCancel: (event: EventRecord) => void;
  onArchive: (event: EventRecord) => void;
  onRestore: (event: EventRecord) => void;
  onDelete: (event: EventRecord) => void;
  onPromote: (event: EventRecord) => void;
  onSendCertificates: () => void;
  rsvps: EventRsvp[];
  isLoadingRsvps: boolean;
  rsvpsError: string;
  onReviewRequest: (ticketCode: string, decision: "approve" | "reject") => void;
  onShare: () => void;
  onSaveEvent?: (event: EventRecord) => void;
  savedEvents: EventRecord[];
  token: string;
  onLinkedFormChange: (linkedForm: SoftBridgeForm | null) => void;
}) {
  const [formsOpen, setFormsOpen] = useState(false);
  const [myForms, setMyForms] = useState<SoftBridgeForm[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsError, setFormsError] = useState("");
  const [selectedFormId, setSelectedFormId] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [showGuestAuthSheet, setShowGuestAuthSheet] = useState(false);

  async function handleOpenFormPicker() {
    setFormsOpen(true);
    if (myForms.length > 0 || formsLoading) return;
    setFormsLoading(true);
    setFormsError("");
    try {
      const res = await listMyForms(token);
      const forms = responseList<SoftBridgeForm>(res, "forms");
      setMyForms(forms);
      if (forms[0]?.formId) setSelectedFormId(forms[0].formId);
    } catch (err) {
      setFormsError(getErrorMessage(err));
    } finally {
      setFormsLoading(false);
    }
  }

  async function handleLinkForm() {
    if (!event) return;
    const id = eventIdentifier(event);
    const chosen = myForms.find((f) => f.formId === selectedFormId);
    if (!id || !chosen) return;
    setFormBusy(true);
    setFormsError("");
    try {
      const res = await linkEventForm(
        id,
        { formId: chosen.formId, title: chosen.title, url: chosen.url },
        token,
      );
      const linked = responseEntity<SoftBridgeForm>(res, "linkedForm") || chosen;
      onLinkedFormChange(linked);
      setFormsOpen(false);
    } catch (err) {
      setFormsError(getErrorMessage(err));
    } finally {
      setFormBusy(false);
    }
  }

  async function handleUnlinkForm() {
    if (!event) return;
    const id = eventIdentifier(event);
    if (!id) return;
    setFormBusy(true);
    setFormsError("");
    try {
      await unlinkEventForm(id, token);
      onLinkedFormChange(null);
    } catch (err) {
      setFormsError(getErrorMessage(err));
    } finally {
      setFormBusy(false);
    }
  }
  if (isLoading || !event) {
    return (
      <div className="loading-panel">
        <span className="button-spinner" />
        {isLoading ? "Loading event…" : "Event unavailable."}
      </div>
    );
  }
  const paid = event.pricing?.type === "paid";
  const canManage = event.community?.status !== "archived" &&
    Boolean(event.community?.isOwner || event.community?.isOrganizer);
  const canRegister = event.status === "published" &&
    event.community?.status !== "archived" &&
    !event.archivedAt &&
    (event.endsAt ? new Date(event.endsAt) > new Date() : (!event.startsAt || new Date(event.startsAt) > new Date()));
  const isPastEvent = Boolean(event.endsAt && new Date(event.endsAt) < new Date());
  const isFeatured = Boolean(event.featuredUntil && new Date(event.featuredUntil) > new Date());
  const hasManagementOptions = !publicMode && canManage && (!event.archivedAt || isPastEvent);
  const rsvpStatus = event.myRsvp?.status;
  const alreadyRegistered = rsvpStatus === "CONFIRMED" || rsvpStatus === "CHECKED_IN";
  const isPendingApproval = rsvpStatus === "PENDING_APPROVAL";
  const isPendingPayment = rsvpStatus === "PENDING_PAYMENT";
  const customization = event.pageCustomization;
  const accentColor = customization?.accentColor || "#527451";
  return (
    <article
      className={`event-detail ${customization?.layout === "spotlight" ? "spotlight-layout" : ""}`}
      style={{ borderColor: accentColor }}
    >
      <Link className="back-link" href="/communities"><Icon name="chevron-left" size={17} /> Explore communities</Link>
      <div className="event-detail-eyebrows">
        <div className="section-eyebrow">
          {event.inviteOnly ? "INVITE-ONLY · ORGANIZER APPROVAL" : event.mode || "BACKSTAGE EVENT"}
        </div>
        {event.community?.planCode === "PAID_PRO" && <span className="plan-badge pro">PRO COMMUNITY</span>}
        {event.status === "draft" && <span className="event-draft-label">DRAFT · ONLY ORGANIZERS CAN SEE THIS</span>}
      </div>
      <h1>{event.title}</h1>
      {customization?.tagline && <strong className="custom-page-tagline" style={{ color: accentColor }}>{customization.tagline}</strong>}
      {(customization?.coverFileName || event.bannerFileName) && (
        <Image
          alt={`${event.title} cover`}
          className={`event-detail-banner ${customization?.coverFileName ? "custom-page-cover-banner" : ""}`}
          height={450}
          src={cdnFileUrl(customization?.coverFileName || event.bannerFileName || "")}
          unoptimized
          width={800}
        />
      )}
      <p className="event-detail-date">{formatDate(event.startsAt)}</p>
      {event.status === "cancelled" && (
        <p className="archived-notice">This event has been cancelled. Existing ticket and payment history is preserved.</p>
      )}
      {event.archivedAt && (
        <p className="archived-notice">This event is archived. Ticket, certificate, and payment history is preserved.</p>
      )}
      {isFeatured && (
        <p className="event-featured-notice">Featured on Backstage until {formatDate(event.featuredUntil || undefined)}</p>
      )}
      <p className="event-detail-description">
        {event.description || "Join the community and be part of this event."}
      </p>
      {customization?.about && <p className="custom-page-about">{customization.about}</p>}
      {!!event.topics?.length && (
        <div className="topic-list">{event.topics.map((topic) => <i key={topic}>{topic}</i>)}</div>
      )}
      <dl className="event-detail-facts">
        <div>
          <dt>Hosted by</dt>
          <dd>
            {event.community?.slug ? (
              <Link href={`/community/${encodeURIComponent(event.community.slug)}`}>
                {event.community.name || "Backstage community"}
              </Link>
            ) : event.community?.name || "Backstage community"}
          </dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{event.locationOrUrl || "To be announced"}</dd>
        </div>
        <div>
          <dt>Ends</dt>
          <dd>{formatDate(event.endsAt)}</dd>
        </div>
        <div>
          <dt>Spots reserved</dt>
          <dd>{event.rsvpCount ?? 0} / {event.capacity ?? "Not specified"}</dd>
        </div>
        <div>
          <dt>Ticket</dt>
          <dd>{paid ? `${event.pricing?.currency || "INR"} ${event.pricing?.amount ?? ""}` : "Free"}</dd>
        </div>
      </dl>
      {!publicMode && isPendingApproval && (
        <div className="rsvp-state-panel" role="status">
          Your request is awaiting organizer approval. This spot is reserved while it is reviewed.
        </div>
      )}
      {!publicMode && isPendingPayment && (
        <div className="rsvp-state-panel" role="status">
          Your request was approved. Complete payment to confirm your ticket.
        </div>
      )}
      {!publicMode && alreadyRegistered && event.myRsvp?.ticketCode && (
        <div className="rsvp-state-panel" role="status">
          Your place is confirmed.{" "}
          <Link href={`/tickets/${encodeURIComponent(event.myRsvp.ticketCode)}`}>View your ticket</Link>
        </div>
      )}
      {!publicMode && rsvpStatus === "REJECTED" && (
        <div className="rsvp-state-panel" role="status">Your earlier request was not approved. You may send a new request.</div>
      )}
      {hasManagementOptions && (
        <div className="event-management-heading">
          <div className="section-eyebrow">ORGANIZER TOOLS</div>
          <h2>Manage event</h2>
        </div>
      )}
      {event.status === "published" && !event.archivedAt && (
        <div className="event-detail-action-buttons">
          {!canManage && canRegister && !alreadyRegistered && !isPendingApproval && (
            <button
              className="button button-dark"
              disabled={busy}
              onClick={() => {
                if (publicMode) {
                  setShowGuestAuthSheet(true);
                  return;
                }
                onRsvp(event);
              }}
              type="button"
            >
              {busy
                ? "Reserving…"
                : paid
                  ? `Get ticket · ${event.pricing?.currency || "INR"} ${event.pricing?.amount ?? ""}`
                  : "RSVP · Free"}
            </button>
          )}
          <button className="button button-outline event-share-button" onClick={onShare} type="button">
            <Icon name="share" size={16} /> Share event
          </button>
          {onSaveEvent && (
            <button
              className={`button button-outline event-save-button ${savedEvents.some((saved) => eventIdentifier(saved) === eventIdentifier(event)) ? "is-saved" : ""}`}
              onClick={() => onSaveEvent(event)}
              type="button"
            >
              <Icon name="heart" size={16} filled={savedEvents.some((saved) => eventIdentifier(saved) === eventIdentifier(event))} /> Save event
            </button>
          )}
          {event.linkedForm?.url && (
            <a
              className="button button-dark"
              href={event.linkedForm.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              {event.linkedForm.title || "Open SoftBridge Form"} <Icon name="arrow-up-right" size={16} />
            </a>
          )}
        </div>
      )}
      {event.status === "published" && !event.archivedAt && (
        <EventCalendarActions
          event={{
            title: event.title,
            description: event.description,
            locationOrUrl: event.locationOrUrl,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
          }}
          ticketCode={alreadyRegistered ? event.myRsvp?.ticketCode : undefined}
        />
      )}
      {!publicMode && canManage && !event.archivedAt && (
        <div className="event-detail-actions">
          <button className="button button-outline" onClick={onEdit} type="button">Edit event</button>
          {event.status !== "cancelled" && (
            <button
              className="button button-outline"
              disabled={busyAction === `cancel-event:${eventIdentifier(event)}`}
              onClick={() => onCancel(event)}
              type="button"
            >
              {busyAction === `cancel-event:${eventIdentifier(event)}` ? "Cancelling…" : "Cancel event"}
            </button>
          )}
          {!isPastEvent && event.status === "published" && (
            <button
              className="button button-dark"
              disabled={busyAction === `promote-event:${eventIdentifier(event)}`}
              onClick={() => onPromote(event)}
              type="button"
            >
              {busyAction === `promote-event:${eventIdentifier(event)}` ? "Opening checkout…" : isFeatured ? "Extend promotion · INR 499" : "Promote · INR 499"}
            </button>
          )}
        </div>
      )}
      {!publicMode && canManage && !event.archivedAt && (
        <div className="rsvp-state-panel" style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <strong>SoftBridge Form</strong>
              <div style={{ fontSize: "0.85rem", opacity: 0.8 }}>
                {event.linkedForm
                  ? `Linked: ${event.linkedForm.title}`
                  : "Cross-link a SoftBridge Form for custom registrations, speaker applications, or feedback."}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {event.linkedForm ? (
                <button
                  className="button button-outline button-small"
                  disabled={formBusy}
                  onClick={() => void handleUnlinkForm()}
                  type="button"
                >
                  {formBusy ? "Unlinking…" : "Unlink form"}
                </button>
              ) : (
                <button
                  className="button button-outline button-small"
                  onClick={() => void handleOpenFormPicker()}
                  type="button"
                >
                  Link SoftBridge Form
                </button>
              )}
            </div>
          </div>
          {formsOpen && !event.linkedForm && (
            <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {formsLoading ? (
                <span>Loading your SoftBridge Forms…</span>
              ) : myForms.length > 0 ? (
                <>
                  <select
                    aria-label="Select a SoftBridge Form"
                    onChange={(e) => {
                      if (e.target.value === "__create_new__") {
                        window.open("https://forms.softbridgelabs.in/", "_blank", "noopener,noreferrer");
                        return;
                      }
                      setSelectedFormId(e.target.value);
                    }}
                    value={selectedFormId}
                    style={{ minWidth: 220 }}
                  >
                    {myForms.map((form) => (
                      <option key={form.formId} value={form.formId}>
                        {form.title}
                      </option>
                    ))}
                    <option value="__create_new__">+ Create new SoftBridge Form…</option>
                  </select>
                  <button
                    className="button button-dark button-small"
                    disabled={formBusy || !selectedFormId}
                    onClick={() => void handleLinkForm()}
                    type="button"
                  >
                    {formBusy ? "Linking…" : "Link form"}
                  </button>
                </>
              ) : (
                <span>No SoftBridge Forms found on your account.</span>
              )}
              {formsError && <span style={{ color: "#b42318", fontSize: "0.85rem" }}>{formsError}</span>}
            </div>
          )}
        </div>
      )}
      {!publicMode && canManage &&
        (isPastEvent || (event.status === "cancelled" && !event.archivedAt)) && (
          <div className="event-detail-actions">
            {event.status === "published" && (
              <button className="button button-outline" onClick={onSendCertificates} type="button">
                Send certificate
              </button>
            )}
            {!event.archivedAt && (
              <button
                className="button button-outline"
                disabled={busyAction === `archive-event:${eventIdentifier(event)}`}
                onClick={() => onArchive(event)}
                type="button"
              >
                {busyAction === `archive-event:${eventIdentifier(event)}` ? "Archiving…" : "Archive event"}
              </button>
            )}
            {isPastEvent && (event.archivedAt || event.status === "cancelled") && (
              <button
                className="button button-outline cancel-ticket"
                disabled={busyAction === `delete-event:${eventIdentifier(event)}`}
                onClick={() => onDelete(event)}
                type="button"
              >
                {busyAction === `delete-event:${eventIdentifier(event)}` ? "Deleting…" : "Delete permanently"}
              </button>
            )}
          </div>
        )}
      {!publicMode && canManage && event.archivedAt && (
        <div className="event-detail-actions">
          <button
            className="button button-outline"
            disabled={busyAction === `restore-event:${eventIdentifier(event)}`}
            onClick={() => onRestore(event)}
            type="button"
          >
            {busyAction === `restore-event:${eventIdentifier(event)}` ? "Restoring…" : "Restore event"}
          </button>
        </div>
      )}
      {!publicMode && canManage && (
        <section className="rsvp-review-section">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">ORGANIZER TOOLS</div>
              <h2>RSVPs and attendees</h2>
            </div>
            <span className="rsvp-request-count">{rsvps.length} records</span>
          </div>
          {isLoadingRsvps ? (
            <div className="loading-panel"><span className="button-spinner" /> Loading RSVPs…</div>
          ) : rsvpsError ? (
            <p className="field-hint" role="alert">{rsvpsError}</p>
          ) : rsvps.length ? (
            <div className="rsvp-request-list">
              {rsvps.map((rsvpRecord) => (
                <article className="rsvp-request-card" key={rsvpRecord.ticketCode}>
                  <div>
                    <strong>{rsvpRecord.attendee?.name || "Backstage member"}</strong>
                    {rsvpRecord.attendee?.email && <span>{rsvpRecord.attendee.email}</span>}
                    <small>
                      {rsvpRecord.ticketCode} · {rsvpRecord.issuedAt ? formatDate(String(rsvpRecord.issuedAt)) : "Date unavailable"}
                    </small>
                  </div>
                  <div className="rsvp-request-actions">
                    <span className={`ticket-status ${(rsvpRecord.status || "").toLowerCase()}`}>
                      {ticketStatusLabel(rsvpRecord.status)}
                    </span>
                    {event.status === "published" &&
                      event.inviteOnly &&
                      rsvpRecord.status === "PENDING_APPROVAL" && (
                        <>
                          <button
                            className="button button-outline"
                            disabled={busyAction === `review-rsvp:${rsvpRecord.ticketCode}`}
                            onClick={() => onReviewRequest(rsvpRecord.ticketCode, "reject")}
                            type="button"
                          >Decline</button>
                          <button
                            className="button button-dark"
                            disabled={busyAction === `review-rsvp:${rsvpRecord.ticketCode}`}
                            onClick={() => onReviewRequest(rsvpRecord.ticketCode, "approve")}
                            type="button"
                          >{busyAction === `review-rsvp:${rsvpRecord.ticketCode}` ? "Saving…" : "Approve"}</button>
                        </>
                      )}
                  </div>
    </article>
              ))}
            </div>
          ) : (
            <p className="field-hint">No RSVPs have been recorded for this event.</p>
          )}
        </section>
      )}
      {!publicMode && canManage && paid && event.endsAt && new Date(event.endsAt) < new Date() && (
        <section className="organizer-withdraw-section">
          <div className="organizer-withdraw-header">
            <div className="organizer-withdraw-title">
              <span className="organizer-withdraw-eyebrow">ORGANIZER TOOLS</span>
              <h2>Manage revenue & withdrawals</h2>
            </div>
            <span className="withdraw-info-badge">
              <Icon name="check" size={14} /> Event ended
            </span>
          </div>
          
          <div className="event-revenue-summary">
            <div className="revenue-item">
              <span className="revenue-label">Total RSVPs</span>
              <span className="revenue-value">{event.rsvpCount || 0}</span>
            </div>
            <div className="revenue-item">
              <span className="revenue-label">Ticket Price</span>
              <span className="revenue-value highlight">{event.pricing?.currency || "INR"} {event.pricing?.amount || "0"}</span>
            </div>
            <div className="revenue-item">
              <span className="revenue-label">Gross Revenue</span>
              <span className="revenue-value highlight">{event.pricing?.currency || "INR"} {((event.rsvpCount || 0) * (event.pricing?.amount || 0)).toLocaleString()}</span>
            </div>
          </div>

          <div className="withdraw-info">
            <strong>Payment Processing</strong>
            <p>All ticket payments have been collected. Payouts require Razorpay Route activation and verified linked accounts.</p>
          </div>

          <div className="withdraw-actions">
            <a
              className="withdraw-button primary"
              href="https://forms.softbridgelabs.in/form/6b1806d8526a142d7351cd1d"
              rel="noopener noreferrer"
              target="_blank"
            >
              <Icon name="arrow-up-right" size={16} /> Request payout
            </a>
            <button
              className="withdraw-button secondary"
              onClick={onShare}
              type="button"
            >
              <Icon name="share" size={16} /> Share event
            </button>
          </div>
        </section>
      )}
      {!canManage && (canRegister || alreadyRegistered || isPendingApproval) && (
        <div className="event-sticky-rsvp-bar">
          <div className="event-sticky-rsvp-info">
            <strong>{paid ? `${event.pricing?.currency || "INR"} ${event.pricing?.amount ?? ""}` : "Free event"}</strong>
            <span>{formatDate(event.startsAt)}</span>
          </div>
          {alreadyRegistered && event.myRsvp?.ticketCode ? (
            <Link className="button button-dark" href={`/tickets/${encodeURIComponent(event.myRsvp.ticketCode)}`}>
              View your ticket
            </Link>
          ) : isPendingApproval ? (
            <span className="event-preview-approval">Awaiting approval</span>
          ) : (
            <button
              className="button button-dark"
              disabled={busy}
              onClick={() => {
                if (publicMode) {
                  setShowGuestAuthSheet(true);
                  return;
                }
                onRsvp(event);
              }}
              type="button"
            >
              {busy
                ? "Please wait…"
                : isPendingPayment
                  ? "Pay to confirm"
                  : event.inviteOnly
                    ? rsvpStatus === "REJECTED" ? "Request again" : "Request to attend"
                    : paid ? "Get ticket" : "RSVP"}
            </button>
          )}
        </div>
      )}
      <GuestRsvpAuthSheet
        eventTitle={event.title}
        onAuthenticated={() => {
          window.location.reload();
        }}
        onClose={() => setShowGuestAuthSheet(false)}
        open={showGuestAuthSheet}
      />
    </article>
  );
}

function TicketDetailView({
  busyAction,
  isLoading,
  isNotFound,
  errorMessage,
  onCancel,
  ticket,
}: {
  busyAction: string;
  isLoading: boolean;
  isNotFound: boolean;
  errorMessage: string;
  onCancel: (ticket: Ticket) => void;
  ticket: Ticket | null;
}) {
  if (isNotFound) {
    return (
      <section className="ticket-not-found">
        <Icon name="ticket" size={34} />
        <div className="section-eyebrow">BACKSTAGE TICKETS</div>
        <h1>Ticket not found</h1>
        <p>This ticket code may be incorrect, or the ticket is no longer available.</p>
        <Link className="button button-dark" href="/tickets">View my tickets</Link>
      </section>
    );
  }
  if (isLoading) {
    return (
      <div className="loading-panel">
        <span className="button-spinner" />
        Loading ticket…
      </div>
    );
  }
  if (errorMessage) {
    return (
      <section className="ticket-not-found">
        <Icon name="ticket" size={34} />
        <h1>Ticket unavailable</h1>
        <p>{errorMessage}</p>
        <Link className="button button-dark" href="/tickets">View my tickets</Link>
      </section>
    );
  }
  if (!ticket) {
    return (
      <section className="ticket-not-found">
        <Icon name="ticket" size={34} />
        <h1>Ticket unavailable</h1>
        <p>We couldn’t load this ticket. Your other tickets are still available.</p>
        <Link className="button button-dark" href="/tickets">View my tickets</Link>
      </section>
    );
  }
  const eventTitle = ticket.event?.title || ticket.eventTitle || "Backstage event";
  return (
    <article className="ticket-detail">
      <Link className="back-link" href="/tickets"><Icon name="chevron-left" size={17} /> All tickets</Link>
      <div className="ticket-symbol"><Icon name="ticket" size={28} /></div>
      <div className="section-eyebrow">YOUR BACKSTAGE PASS</div>
      <h1>{eventTitle}</h1>
      <dl className="ticket-detail-facts">
        <div>
          <dt>Event date</dt>
          <dd>{ticket.event?.startsAt ? formatDate(ticket.event.startsAt) : "Not provided"}</dd>
        </div>
        <div>
          <dt>Format</dt>
          <dd>{ticket.event?.mode?.replace(/_/g, " ") || "Not provided"}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{ticket.event?.locationOrUrl || "Not provided"}</dd>
        </div>
      </dl>
      {ticket.ticketCode && (
        <div
          style={{
            margin: "16px auto 12px",
            padding: 14,
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid rgba(25, 31, 24, 0.12)",
            width: "fit-content",
            boxShadow: "0 4px 16px rgba(20, 26, 19, 0.06)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={`Ticket QR code for ${ticket.ticketCode}`}
            height={180}
            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(ticket.ticketCode)}`}
            style={{ display: "block", borderRadius: 8 }}
            width={180}
          />
        </div>
      )}
      <strong className="ticket-detail-code">{ticket.ticketCode}</strong>
      <span className={`ticket-status ${(ticket.status || "").toLowerCase()}`}>
        {ticketStatusLabel(ticket.status)}
      </span>
      {ticket.status === "PENDING_APPROVAL" && (
        <p className="rsvp-state-panel">Your RSVP request is waiting for organizer approval.</p>
      )}
      {ticket.status === "PENDING_PAYMENT" && (
        <p className="rsvp-state-panel">Your request was approved. Open the event page to complete payment.</p>
      )}
      {ticket.status === "CANCELLED" && ticket.payment?.refundStatus === "PENDING" && (
        <p className="rsvp-state-panel">
          Your ticket is cancelled. A payment refund has not been issued automatically and is pending manual processing.
        </p>
      )}
      {ticket.eventId && (
        <Link className="inline-link" href={`/event/${encodeURIComponent(ticket.eventId)}`}>
          {ticket.status === "PENDING_PAYMENT" ? "Continue to payment" : "View event"}
        </Link>
      )}
      {["PENDING_APPROVAL", "PENDING_PAYMENT", "CONFIRMED"].includes(ticket.status || "") && (
        <button
          className="button button-outline"
          disabled={busyAction === `cancel:${ticket.ticketCode}`}
          onClick={() => onCancel(ticket)}
          type="button"
        >
          {busyAction === `cancel:${ticket.ticketCode}` ? "Cancelling…" : "Cancel ticket"}
        </button>
      )}
    </article>
  );
}

function EventCard({
  busy,
  event,
  onRsvp,
  publicMode,
  canManage = false,
  busyAction = "",
  onEdit,
  onCancel,
  onSave,
  isSaved = false,
  myTicket,
}: {
  busy: boolean;
  event: EventRecord;
  onRsvp: () => void;
  publicMode: boolean;
  canManage?: boolean;
  busyAction?: string;
  onEdit?: () => void;
  onCancel?: () => void;
  onSave?: () => void;
  isSaved?: boolean;
  myTicket?: Ticket | null;
}) {
  const paid = event.pricing?.type === "paid";
  const canRegister = event.status === "published" &&
    event.community?.status !== "archived" &&
    !event.archivedAt &&
    (event.endsAt ? new Date(event.endsAt) > new Date() : (!event.startsAt || new Date(event.startsAt) > new Date()));
  const isFeatured = Boolean(event.featuredUntil && new Date(event.featuredUntil) > new Date());
  const rsvpStatus = event.myRsvp?.status || myTicket?.status;
  const ticketCode = event.myRsvp?.ticketCode || myTicket?.ticketCode;
  const alreadyRegistered = rsvpStatus === "CONFIRMED" || rsvpStatus === "CHECKED_IN";
  const isPendingApproval = rsvpStatus === "PENDING_APPROVAL";
  const isPendingPayment = rsvpStatus === "PENDING_PAYMENT";
  return (
    <article className={`event-card ${isFeatured ? "is-featured" : ""}`}>
      {event.bannerFileName && (
        <Image
          alt={`${event.title} banner`}
          className="event-card-banner"
          height={90}
          src={cdnFileUrl(event.bannerFileName)}
          unoptimized
          width={130}
        />
      )}
      <div className="event-card-content">
        <div className="event-date-block">
          <span>{event.startsAt ? new Date(event.startsAt).toLocaleDateString(undefined, { month: "short" }) : "TBD"}</span>
          <strong>{event.startsAt ? new Date(event.startsAt).getDate() : "—"}</strong>
        </div>
        <Link
          className="event-card-main event-card-main-link"
          href={`/event/${encodeURIComponent(eventIdentifier(event))}`}
        >
          <div className="event-meta">
            <span>{formatDate(event.startsAt)}</span>
            <i>·</i>
            <span>{event.mode || "In person"}</span>
            {event.inviteOnly && <span className="event-preview-approval">Approval required</span>}
          </div>
          <h3>{event.title}</h3>
          <p>{event.description || event.locationOrUrl || "Come meet the club and make a plan together."}</p>
          <div className="event-location">
            {event.community?.name ? `${event.community.name} · ` : ""}
            {event.community?.location || event.locationOrUrl || "Location to be announced"}
          </div>
        </Link>
        <div className="event-card-side">
          {event.status === "draft" && <span className="event-draft-label">Draft</span>}
          {event.community?.planCode === "PAID_PRO" && <span className="plan-badge pro">PRO</span>}
          {event.status === "cancelled" && <span className="event-cancelled-label">Cancelled</span>}
          {event.archivedAt && <span className="event-cancelled-label">Archived</span>}
          {isFeatured && <span className="event-featured-notice">Featured</span>}
          <span className={`event-price ${paid ? "paid" : ""}`}>
            {paid
              ? `${event.pricing?.currency || "INR"} ${event.pricing?.amount ?? ""}`
              : "FREE"}
          </span>
          <div className="event-card-actions">
            {!publicMode && onSave && (
              <button
                aria-label={isSaved ? `Remove ${event.title} from saved events` : `Save ${event.title}`}
                className={`event-save-mini-button ${isSaved ? "is-saved" : ""}`}
                onClick={onSave}
                type="button"
              >
                <Icon name="heart" size={15} filled={isSaved} />
              </button>
            )}
            {!publicMode && alreadyRegistered && ticketCode && (
              <Link className="button button-mini button-outline" href={`/tickets/${encodeURIComponent(ticketCode)}`}>
                View ticket
              </Link>
            )}
            {!publicMode && isPendingApproval && (
              <span className="event-preview-approval">Pending approval</span>
            )}
            {!canManage && canRegister && !alreadyRegistered && !isPendingApproval && (
              <button
                className="button button-mini"
                disabled={busy}
                onClick={() => {
                  if (publicMode) {
                    window.location.href = `/?next=${encodeURIComponent(window.location.pathname)}`;
                    return;
                  }
                  onRsvp();
                }}
                type="button"
              >
                {busy
                  ? "Please wait…"
                  : isPendingPayment
                    ? "Complete payment"
                    : event.inviteOnly
                      ? "Request"
                      : paid ? "Get ticket" : "RSVP"}
              </button>
            )}
            {canManage && (
              <Link
                className="text-button event-manage-link"
                href={`/event/${encodeURIComponent(eventIdentifier(event))}`}
              >Manage event</Link>
            )}
            {canManage && event.status !== "cancelled" && !event.archivedAt && (
              <>
                <button className="text-button" onClick={onEdit} type="button">Edit</button>
                <button
                  className="text-button cancel-ticket"
                  disabled={busyAction === `cancel-event:${eventIdentifier(event)}`}
                  onClick={onCancel}
                  type="button"
                >
                  {busyAction === `cancel-event:${eventIdentifier(event)}` ? "Cancelling…" : "Cancel"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function TicketsView({
  busyAction,
  isLoading,
  onCancel,
  tickets,
}: {
  busyAction: string;
  isLoading: boolean;
  onCancel: (ticket: Ticket) => void;
  tickets: Ticket[];
}) {
  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="section-eyebrow">YOUR PLANS, ALL IN ONE PLACE</div>
          <h1>My tickets</h1>
          <p>Every event you’ve said “I’ll be there” to.</p>
        </div>
      </div>
      {isLoading ? (
        <div className="loading-panel"><span className="button-spinner" /> Loading your tickets…</div>
      ) : tickets.length ? (
        <div className="ticket-list">
          {tickets.map((ticket) => {
            const title = ticket.event?.title || ticket.eventTitle || "Backstage event";
            return (
              <article
                className="ticket-card"
                key={ticket.ticketCode}
              >
                <Link
                  aria-label={`Open ticket details for ${title}`}
                  className="ticket-card-main"
                  href={`/tickets/${encodeURIComponent(ticket.ticketCode)}`}
                >
                  <div className="ticket-symbol"><Icon name="ticket" size={21} /></div>
                  <div className="ticket-details">
                    <span className="section-eyebrow">BACKSTAGE TICKET</span>
                    <h3>{title}</h3>
                    <p>
                      {ticket.event?.startsAt ? formatDate(ticket.event.startsAt) : "Event details"}
                      <span className="ticket-code"> · {ticket.ticketCode}</span>
                    </p>
                  </div>
                  <span className={`ticket-status ${(ticket.status || "").toLowerCase()}`}>
                    {ticketStatusLabel(ticket.status)}
                  </span>
                </Link>
                {["PENDING_APPROVAL", "PENDING_PAYMENT", "CONFIRMED"].includes(ticket.status || "") && (
                  <button
                    className="text-button cancel-ticket"
                    disabled={busyAction === `cancel:${ticket.ticketCode}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCancel(ticket);
                    }}
                    type="button"
                  >
                    {busyAction === `cancel:${ticket.ticketCode}` ? "Cancelling…" : "Cancel"}
                  </button>
                )}
    </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-panel empty-panel-large">
          <span className="empty-illustration"><Icon name="ticket" size={32} /></span>
          <div>
            <strong>No tickets yet.</strong>
            <p>When you RSVP to a club event, your ticket will be waiting here.</p>
          </div>
          <Link className="button button-dark empty-panel-cta" href="/communities">
            Explore clubs
          </Link>
        </div>
      )}
    </>
  );
}

function AccountView({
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
  account: AccountUser | null;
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
  plan: Plan | null;
  usage: UsageStats | null;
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
              <p>Backstage Pro · ₹399 for 30 days</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                className="button button-dark"
                disabled={isUpgrading}
                onClick={() => onUpgrade("pro_monthly")}
                type="button"
              >
                {isUpgrading ? "Opening checkout…" : "Pro Monthly · ₹199"}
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

function UsageMeter({ label, value }: { label: string; value: UsageValue }) {
  const current = Math.max(0, Number.isFinite(value.current) ? value.current : 0);
  const limit = Math.max(0, Number.isFinite(value.limit) ? value.limit : 0);
  const percent = limit > 0 ? Math.min(100, (current / limit) * 100) : 0;

  return (
    <div className="usage-meter">
      <div><span>{label}</span><strong>{current} / {limit}</strong></div>
      <div className="usage-meter-track" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

function CreateClubDialog({
  busy,
  initialClub,
  isPaid = false,
  isEditing = false,
  onClose,
  onSubmit,
}: {
  busy: boolean;
  initialClub?: Club;
  isPaid?: boolean;
  isEditing?: boolean;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    slug: string;
    description: string;
    topics: string[];
    location: string;
    latitude: string;
    longitude: string;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) => void;
}) {
  const [name, setName] = useState(initialClub?.name || "");
  const [slug, setSlug] = useState(initialClub?.slug || "");
  const [description, setDescription] = useState(initialClub?.description || "");
  const [topics, setTopics] = useState(initialClub?.topics || []);
  const [topicInput, setTopicInput] = useState("");
  const [location, setLocation] = useState(initialClub?.location || "");
  const [latitude, setLatitude] = useState(initialClub?.latitude?.toString() || "");
  const [longitude, setLongitude] = useState(initialClub?.longitude?.toString() || "");
  const [accentColor, setAccentColor] = useState(initialClub?.pageCustomization?.accentColor || "#527451");
  const [tagline, setTagline] = useState(initialClub?.pageCustomization?.tagline || "");
  const [about, setAbout] = useState(initialClub?.pageCustomization?.about || "");
  const [layout, setLayout] = useState<"classic" | "spotlight">(initialClub?.pageCustomization?.layout || "classic");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);

  function addTopics(value: string) {
    const additions = value.split(",").map((item) => item.trim()).filter(Boolean);
    if (additions.length) {
      setTopics((current) => [...new Set([...current, ...additions])]);
    }
    setTopicInput("");
  }

  return (
    <Dialog title={isEditing ? "Edit community" : "Start a club"} onClose={onClose}>
      <p className="dialog-intro">
        {isEditing ? "Keep your community information up to date." : "Give your people a place to find each other."}
      </p>
      <form
        className="dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          addTopics(topicInput);
          onSubmit({
            name,
            slug,
            description,
            topics: [...new Set([...topics, ...topicInput.split(",").map((item) => item.trim()).filter(Boolean)])],
            location,
            latitude,
            longitude,
            pageCustomization: { accentColor, tagline, about, layout, coverFile, removeCover },
          });
        }}
      >
        <label>
          Club name
          <input
            autoFocus
            onChange={(event) => setName(event.target.value)}
            placeholder="Bengaluru JS & AI"
            required
            value={name}
          />
        </label>
        <label>
          Club URL
          <div className="slug-input">
            <input
              onChange={(event) => setSlug(event.target.value)}
              placeholder={slugify(name) || "your-club"}
              value={slug}
            />
          </div>
        </label>
        <label>
          What’s it about?
          <textarea
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Tell people what brings this community together."
            required
            rows={3}
            value={description}
          />
        </label>
        <label>
          Topics <span className="optional-label">Press Enter or comma to add each topic</span>
          <input
            onChange={(event) => {
              const value = event.target.value;
              if (value.includes(",")) addTopics(value);
              else setTopicInput(value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                addTopics(topicInput);
              }
            }}
            onBlur={() => {
              if (topicInput.trim()) addTopics(topicInput);
            }}
            placeholder="javascript"
            value={topicInput}
          />
          {topics.length > 0 && (
            <div className="topic-chip-editor">
              {topics.map((item) => (
                <span className="topic-chip" key={item}>
                  {item}
                  <button
                    aria-label={`Remove ${item} topic`}
                    onClick={() => setTopics((current) => current.filter((topic) => topic !== item))}
                    type="button"
                  >
                    <Icon name="close" size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </label>
        <label>
          Location
          <input
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Bengaluru, IN"
            value={location}
          />
        </label>
        <GeolocationPicker
          latitude={latitude}
          longitude={longitude}
          onChange={(nextLatitude, nextLongitude) => {
            setLatitude(nextLatitude);
            setLongitude(nextLongitude);
          }}
        />
        <p className="field-hint">Location coordinates are optional and used to surface nearby events. Your browser will ask permission first.</p>
        <section className="premium-customization">
          <div className="premium-customization-heading">
            <div><span className="section-eyebrow">PAGE DESIGN</span><h3>Make this page yours</h3></div>
            <span className="plan-badge pro">PRO</span>
          </div>
          {isPaid ? (
            <>
              <div className="dialog-field-grid">
                <label>
                  Accent color
                  <input aria-label="Community accent color" onChange={(event) => setAccentColor(event.target.value)} type="color" value={accentColor} />
                </label>
                <label>
                  Page layout
                  <select onChange={(event) => setLayout(event.target.value as "classic" | "spotlight")} value={layout}>
                    <option value="classic">Classic</option>
                    <option value="spotlight">Spotlight</option>
                  </select>
                </label>
              </div>
              <label>
                Tagline
                <input maxLength={160} onChange={(event) => setTagline(event.target.value)} placeholder="A place for curious builders" value={tagline} />
              </label>
              <label>
                About this community
                <textarea maxLength={2000} onChange={(event) => setAbout(event.target.value)} placeholder="Add a little more about the people, purpose, and plans." rows={3} value={about} />
              </label>
              <label>
                Cover image <span className="optional-label">SoftBridge CDN · max 10 MB</span>
                <input accept="image/*" onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)} type="file" />
                {coverFile && <span className="field-hint">{coverFile.name}</span>}
                {initialClub?.pageCustomization?.coverFileName && !removeCover && !coverFile && <span className="field-hint">A cover image is currently set.</span>}
                {initialClub?.pageCustomization?.coverFileName && (
                  <div className="inline-checkbox">
                    <input checked={removeCover} onChange={(event) => setRemoveCover(event.target.checked)} type="checkbox" />
                    <span>Remove current cover</span>
                  </div>
                )}
              </label>
            </>
          ) : (
            <div className="premium-customization-locked">
              <p>Choose a custom page color, layout, tagline, and cover image with Backstage Pro.</p>
              <Link className="inline-link" href="/profile">Explore plans <Icon name="arrow-up-right" size={15} /></Link>
            </div>
          )}
        </section>
        <div className="dialog-actions">
          <button className="button button-outline" onClick={onClose} type="button">Cancel</button>
          <button className="button button-dark" disabled={busy} type="submit">
            {busy ? (isEditing ? "Saving…" : "Creating…") : isEditing ? "Save changes" : "Create your club"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function GeolocationPicker({
  latitude,
  longitude,
  onChange,
}: {
  latitude: string;
  longitude: string;
  onChange: (latitude: string, longitude: string) => void;
}) {
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState("");

  function requestLocation() {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }
    setError("");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange(position.coords.latitude.toFixed(6), position.coords.longitude.toFixed(6));
        setIsLocating(false);
      },
      (locationError) => {
        const message = locationError.code === locationError.PERMISSION_DENIED
          ? "Location permission was denied. You can enable it in your browser settings."
          : locationError.code === locationError.TIMEOUT
            ? "Location request timed out. Please try again."
            : "Your current location could not be determined.";
        setError(message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  return (
    <div className="geolocation-picker">
      <div className="geolocation-actions">
        <button className="button button-outline" disabled={isLocating} onClick={requestLocation} type="button">
          {isLocating ? "Finding location…" : latitude && longitude ? "Update my location" : "Use my current location"}
        </button>
        {latitude && longitude && (
          <button className="text-button" onClick={() => onChange("", "")} type="button">Clear coordinates</button>
        )}
      </div>
      {latitude && longitude && (
        <span className="field-hint" aria-live="polite">
          Coordinates saved: {latitude}, {longitude}
        </span>
      )}
      {error && <span className="geolocation-error" role="status">{error}</span>}
    </div>
  );
}

function CreateEventDialog({
  busy,
  clubIsPro = false,
  clubName,
  isPaid = false,
  initialEvent,
  isEditing = false,
  manageableClubs,
  selectedClubId,
  onSelectClub,
  onClose,
  onSubmit,
}: {
  busy: boolean;
  clubIsPro?: boolean;
  clubName: string;
  isPaid?: boolean;
  initialEvent?: EventRecord;
  isEditing?: boolean;
  manageableClubs?: Club[];
  selectedClubId?: string;
  onSelectClub?: (clubId: string) => void;
  onClose: () => void;
  onSubmit: (values: {
    title: string;
    description: string;
    mode: string;
    locationOrUrl: string;
    startsAt: string;
    endsAt: string;
    capacity: string;
    topics: string[];
    inviteOnly: boolean;
    status: "draft" | "published";
    pricingType: string;
    amount: string;
    currency: string;
    bannerFile: File | null;
    removeBanner: boolean;
    pageCustomization: {
      accentColor: string;
      tagline: string;
      about: string;
      layout: "classic" | "spotlight";
      coverFile: File | null;
      removeCover: boolean;
    };
  }) => void;
}) {
  const [title, setTitle] = useState(initialEvent?.title || "");
  const [description, setDescription] = useState(initialEvent?.description || "");
  const [mode, setMode] = useState(initialEvent?.mode || "in_person");
  const [locationOrUrl, setLocationOrUrl] = useState(initialEvent?.locationOrUrl || "");
  const [startsAt, setStartsAt] = useState(toLocalDateTimeInput(initialEvent?.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalDateTimeInput(initialEvent?.endsAt));
  const [capacity, setCapacity] = useState(String(initialEvent?.capacity || 50));
  const [topics, setTopics] = useState<string[]>(initialEvent?.topics || []);
  const [topicInput, setTopicInput] = useState("");
  const [inviteOnly, setInviteOnly] = useState(initialEvent?.inviteOnly || false);
  const [eventStatus, setEventStatus] = useState<"draft" | "published">(
    initialEvent?.status === "draft" ? "draft" : "published",
  );
  const [pricingType, setPricingType] = useState(initialEvent?.pricing?.type || "free");
  const [amount, setAmount] = useState(String(initialEvent?.pricing?.amount || ""));
  const [currency, setCurrency] = useState(initialEvent?.pricing?.currency || "INR");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [removeBanner, setRemoveBanner] = useState(false);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState(
    initialEvent?.bannerFileName ? cdnFileUrl(initialEvent.bannerFileName) : "",
  );
  const bannerObjectUrl = useRef<string | null>(null);
  const eventForm = useRef<HTMLFormElement>(null);
  const [accentColor, setAccentColor] = useState(initialEvent?.pageCustomization?.accentColor || "#527451");
  const [tagline, setTagline] = useState(initialEvent?.pageCustomization?.tagline || "");
  const [about, setAbout] = useState(initialEvent?.pageCustomization?.about || "");
  const [layout, setLayout] = useState<"classic" | "spotlight">(initialEvent?.pageCustomization?.layout || "classic");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const hasAttendees = (initialEvent?.rsvpCount || 0) > 0;
  const hasBannerPreview = Boolean(bannerPreviewUrl && !removeBanner);

  useEffect(() => () => {
    if (bannerObjectUrl.current) URL.revokeObjectURL(bannerObjectUrl.current);
  }, []);

  function chooseBanner(file: File | null) {
    if (bannerObjectUrl.current) URL.revokeObjectURL(bannerObjectUrl.current);
    bannerObjectUrl.current = file ? URL.createObjectURL(file) : null;
    setBannerFile(file);
    setBannerPreviewUrl(
      bannerObjectUrl.current ||
      (initialEvent?.bannerFileName ? cdnFileUrl(initialEvent.bannerFileName) : ""),
    );
    setRemoveBanner(false);
  }

  function submitEvent(status: "draft" | "published") {
    const form = eventForm.current;
    if (!form?.reportValidity()) return;
    setEventStatus(status);
    onSubmit({
      title,
      description,
      mode,
      locationOrUrl,
      startsAt,
      endsAt,
      capacity,
      topics,
      inviteOnly,
      status,
      pricingType,
      amount,
      currency,
      bannerFile,
      removeBanner,
      pageCustomization: { accentColor, tagline, about, layout, coverFile, removeCover },
    });
  }

  return (
    <Dialog className="event-editor-modal" title={isEditing ? "Edit event" : "Create an event"} onClose={onClose}>
      <p className="dialog-intro">
        {isEditing && initialEvent?.status === "cancelled"
          ? "Update the event details. Saving will not reopen this cancelled event."
          : isEditing
            ? `Update the details for ${clubName}.`
            : `Bring ${clubName} together for something good.`}
      </p>
      <form
        ref={eventForm}
        className="dialog-form event-dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          submitEvent(eventStatus);
        }}
      >
        <div className="event-editor-layout">
          <div className="event-editor-fields">
        {!isEditing && manageableClubs && manageableClubs.length > 1 && onSelectClub && (
          <label>
            Publish under club
            <select
              onChange={(e) => onSelectClub(e.target.value)}
              value={selectedClubId || ""}
            >
              {manageableClubs.map((c) => (
                <option key={clubIdentifier(c)} value={clubIdentifier(c)}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Event title
          <input
            autoFocus
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Building AI Agents in Production"
            required
            value={title}
          />
        </label>
        <label>
          Description
          <textarea
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What will people do or learn?"
            required
            maxLength={5000}
            rows={3}
            value={description}
          />
        </label>
        <section className="event-editor-section">
          <div className="event-editor-section-heading">
            <div className="section-eyebrow">DISCOVERY</div>
            <h3>Topics</h3>
          </div>
          <div className="topic-editor-row">
            <input
              aria-label="Add event topic"
              maxLength={40}
              onChange={(event) => setTopicInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const nextTopic = topicInput.trim();
                  if (nextTopic && topics.length < 5 && !topics.some((topic) => topic.toLowerCase() === nextTopic.toLowerCase())) {
                    setTopics((current) => [...current, nextTopic]);
                    setTopicInput("");
                  }
                }
              }}
              placeholder="Add a topic, e.g. AI or design"
              value={topicInput}
            />
            <button
              className="button button-outline"
              disabled={!topicInput.trim() || topics.length >= 5}
              onClick={() => {
                const nextTopic = topicInput.trim();
                if (!nextTopic || topics.some((topic) => topic.toLowerCase() === nextTopic.toLowerCase())) return;
                setTopics((current) => [...current, nextTopic]);
                setTopicInput("");
              }}
              type="button"
            >Add</button>
          </div>
          <div className="topic-chip-editor">
            {topics.map((topic) => (
              <span className="topic-chip" key={topic}>
                {topic}
                <button
                  aria-label={`Remove ${topic}`}
                  onClick={() => setTopics((current) => current.filter((value) => value !== topic))}
                  type="button"
                ><Icon name="close" size={13} /></button>
              </span>
            ))}
          </div>
          <span className="field-hint">Add up to five topics to help people find this event.</span>
        </section>
        <label className="event-invite-toggle">
          <input
            checked={inviteOnly}
            onChange={(event) => setInviteOnly(event.target.checked)}
            type="checkbox"
          />
          <span>
            <strong>Require organizer approval</strong>
            <small>People can request a spot. Their ticket is confirmed only after approval{pricingType === "paid" ? " and payment" : ""}.</small>
          </span>
        </label>
        <label>
          Event banner <span className="optional-label">Add a clear photo · max 10 MB</span>
          <input
            accept="image/*"
            onChange={(event) => chooseBanner(event.target.files?.[0] ?? null)}
            type="file"
          />
          {bannerFile && <span className="field-hint">{bannerFile.name}</span>}
          {isEditing && initialEvent?.bannerFileName && !removeBanner && (
            <span className="field-hint">Current event banner is saved on the SoftBridge CDN.</span>
          )}
          {isEditing && initialEvent?.bannerFileName && (
            <div className="inline-checkbox">
              <input
                checked={removeBanner}
                onChange={(event) => setRemoveBanner(event.target.checked)}
                type="checkbox"
              />
              <span>Remove current banner</span>
            </div>
          )}
        </label>
        <div className="dialog-field-grid">
          <label>
            Format
            <select onChange={(event) => setMode(event.target.value)} value={mode}>
              <option value="in_person">In person</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </label>
          <label>
            Capacity
            <input
              min="1"
              onChange={(event) => setCapacity(event.target.value)}
              required
              type="number"
              value={capacity}
            />
          </label>
        </div>
        <label>
          Location or meeting link
          <input
            onChange={(event) => setLocationOrUrl(event.target.value)}
            placeholder="Address or https://..."
            required
            value={locationOrUrl}
          />
        </label>
        <div className="dialog-field-grid">
          <label>
            Starts
            <input
              onChange={(event) => setStartsAt(event.target.value)}
              required
              type="datetime-local"
              value={startsAt}
            />
          </label>
          <label>
            Ends
            <input
              onChange={(event) => setEndsAt(event.target.value)}
              required
              type="datetime-local"
              value={endsAt}
            />
          </label>
        </div>
        <div className="dialog-field-grid">
          <label>
            Ticket type
            <select
              disabled={hasAttendees}
              onChange={(event) => setPricingType(event.target.value)}
              value={pricingType}
            >
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          {pricingType === "paid" && (
            <div className="dialog-field-grid price-fields">
              <label>
                Price
                <input
                  min="1"
                  disabled={hasAttendees}
                  onChange={(event) => setAmount(event.target.value)}
                  required
                  type="number"
                  value={amount}
                />
              </label>
              <label>
                Currency
                <input
                  maxLength={3}
                  disabled={hasAttendees}
                  onChange={(event) => setCurrency(event.target.value)}
                  required
                  value={currency}
                />
              </label>
            </div>
          )}
        </div>
        {hasAttendees && <p className="field-hint">Ticket pricing is locked because people have already registered.</p>}
        <section className="premium-customization">
          <div className="premium-customization-heading">
            <div><span className="section-eyebrow">PAGE DESIGN</span><h3>Customize event page</h3></div>
            <span className="plan-badge pro">PRO</span>
          </div>
          {isPaid ? (
            <>
              <div className="dialog-field-grid">
                <label>
                  Accent color
                  <input aria-label="Event accent color" onChange={(event) => setAccentColor(event.target.value)} type="color" value={accentColor} />
                </label>
                <label>
                  Page layout
                  <select onChange={(event) => setLayout(event.target.value as "classic" | "spotlight")} value={layout}>
                    <option value="classic">Classic</option>
                    <option value="spotlight">Spotlight</option>
                  </select>
                </label>
              </div>
              <label>
                Tagline
                <input maxLength={160} onChange={(event) => setTagline(event.target.value)} placeholder="A hands-on evening for curious builders" value={tagline} />
              </label>
              <label>
                Extra details
                <textarea maxLength={2000} onChange={(event) => setAbout(event.target.value)} placeholder="Add custom details for your event page." rows={3} value={about} />
              </label>
              <label>
                Page cover image <span className="optional-label">SoftBridge CDN · max 10 MB</span>
                <input accept="image/*" onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)} type="file" />
                {coverFile && <span className="field-hint">{coverFile.name}</span>}
                {initialEvent?.pageCustomization?.coverFileName && !removeCover && !coverFile && <span className="field-hint">A page cover image is currently set.</span>}
                {initialEvent?.pageCustomization?.coverFileName && (
                  <div className="inline-checkbox">
                    <input checked={removeCover} onChange={(event) => setRemoveCover(event.target.checked)} type="checkbox" />
                    <span>Remove current cover</span>
                  </div>
                )}
              </label>
            </>
          ) : (
            <div className="premium-customization-locked">
              <p>Personalize your event page with Backstage Pro.</p>
              <Link className="inline-link" href="/profile">Explore plans <Icon name="arrow-up-right" size={15} /></Link>
            </div>
          )}
        </section>
          </div>
          <aside className="event-editor-aside">
            <section className="event-live-preview" id="event-live-preview">
              <div className="event-editor-section-heading">
                <div className="section-eyebrow">LIVE PREVIEW</div>
                <h3>Your event page</h3>
              </div>
              <div className="event-preview-card">
                <div className="event-preview-image">
                  {hasBannerPreview ? (
                    <Image
                      alt=""
                      fill
                      sizes="(max-width: 800px) 90vw, 360px"
                      src={bannerPreviewUrl}
                      unoptimized
                    />
                  ) : (
                    <div className="event-preview-placeholder">
                      <Icon name="calendar" size={28} />
                      <span>Add an event photo</span>
                    </div>
                  )}
                  <span className="event-preview-price">
                    {pricingType === "paid" ? `${currency.toUpperCase()} ${amount || "0"}` : "FREE"}
                  </span>
                </div>
                <div className="event-preview-copy">
                  <div className="section-eyebrow">{clubName}</div>
                  <h3>{title.trim() || "Your event title"}</h3>
                  <p>{startsAt ? formatDate(new Date(startsAt).toISOString()) : "Choose a date and time"}</p>
                  <p>{locationOrUrl.trim() || "Add a location or meeting link"}</p>
                  {inviteOnly && <span className="event-preview-approval">Approval required</span>}
                  {!!topics.length && (
                    <div className="topic-list">{topics.slice(0, 3).map((topic) => <i key={topic}>{topic}</i>)}</div>
                  )}
                </div>
              </div>
            </section>
            <section className="event-editor-tip">
              <Icon name="sparkles" size={18} />
              <div>
                <strong>Make it easy to say yes</strong>
                <p>A clear title, useful details, and a banner help people know what to expect.</p>
              </div>
            </section>
            {pricingType === "paid" && (
              <section className="event-payment-explainer editor-payment-explainer">
                <div className="section-eyebrow">PAYMENT SPLIT</div>
                <p>
                  {clubIsPro ? "95% organizer / 5% SoftBridge" : "85% organizer / 15% SoftBridge"} is recorded in the payment ledger.
                  Automated organizer payouts are not enabled; Razorpay Route and verified linked accounts are still required.
                </p>
              </section>
            )}
          </aside>
        </div>
        <div className="event-editor-footer">
          <div className="event-editor-footer-secondary">
            <button className="button button-outline" onClick={onClose} type="button">Cancel</button>
            <button
              className="text-button"
              onClick={() => document.getElementById("event-live-preview")?.scrollIntoView({ behavior: "smooth", block: "center" })}
              type="button"
            >Preview</button>
          </div>
          <div className="event-editor-footer-primary">
            {isEditing && initialEvent?.status === "cancelled" ? (
              <button
                className="button button-dark"
                disabled={busy}
                onClick={() => submitEvent("published")}
                type="button"
              >{busy ? "Saving…" : "Save event details"}</button>
            ) : (
              <>
                <button
                  className="button button-outline"
                  disabled={busy || (hasAttendees && initialEvent?.status === "published")}
                  onClick={() => submitEvent("draft")}
                  type="button"
                >Save draft</button>
                <button
                  className="button button-dark"
                  disabled={busy}
                  onClick={() => submitEvent("published")}
                  type="button"
                >{busy ? "Saving…" : isEditing && initialEvent?.status === "published" ? "Save & publish" : "Publish event"}</button>
              </>
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

const certificatePositionGroups = [
  [[210, 569], [1724, 534], [216, 792], [1735, 786]],
  [[304, 633], [1253, 620], [304, 762], [1264, 768]],
  [[768, 601], [1826, 588], [768, 754], [1813, 757]],
  [[133, 572], [1164, 561], [125, 751], [1154, 746]],
] as const;

function getCertificatePositions(templateNumber: number) {
  return certificatePositionGroups[Math.floor((templateNumber - 1) / 2)];
}

const certificateImageCache = new Map<number, HTMLImageElement>();

async function loadCertificateTemplateImage(templateNumber: number): Promise<HTMLImageElement> {
  const cached = certificateImageCache.get(templateNumber);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  const image = new window.Image();
  image.src = `/certificates/${templateNumber}.png`;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not load the selected certificate template."));
  });
  certificateImageCache.set(templateNumber, image);
  return image;
}

async function drawCertificateName(
  canvas: HTMLCanvasElement,
  templateNumber: number,
  recipientName: string,
  position: readonly [number, number],
  normalizedPosition?: { x: number; y: number },
) {
  const image = await loadCertificateTemplateImage(templateNumber);
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Certificate preview is unavailable in this browser.");
  context.drawImage(image, 0, 0);
  const x = normalizedPosition ? normalizedPosition.x * canvas.width : position[0];
  const y = normalizedPosition ? normalizedPosition.y * canvas.height : position[1];
  const maxWidth = Math.max(240, canvas.width * 0.72);
  const baseFontSize = Math.round(canvas.width * 0.044);
  const fontSize = Math.max(36, Math.min(82, Math.min(baseFontSize, maxWidth / (Math.max(recipientName.length, 1) * 0.55))));
  context.font = `bold ${fontSize}px Georgia, serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 3;
  context.strokeStyle = "rgba(255, 255, 255, 0.9)";
  context.strokeText(recipientName || "Recipient Name", x, y, maxWidth);
  context.fillStyle = "#26352d";
  context.fillText(recipientName || "Recipient Name", x, y, maxWidth);
}

function CertificateDialog({
  event,
  token,
  onClose,
  onSent,
}: {
  event: EventRecord;
  token: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [templateNumber, setTemplateNumber] = useState(1);
  const [positionIndex, setPositionIndex] = useState(0);
  const [savedCertificateId, setSavedCertificateId] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const positions = getCertificatePositions(templateNumber);
  const selectedPosition = positions[positionIndex] || positions[0];

  const [sendMode, setSendMode] = useState<"all" | "checked-in" | "specific">("specific");
  const [rsvpList, setRsvpList] = useState<Array<{ ticketCode: string; status?: string; attendee?: { name?: string; email?: string } }>>([]);
  const [rsvpSearch, setRsvpSearch] = useState("");
  const [customPos, setCustomPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.52 });
  const [sendProgress, setSendProgress] = useState<{ sent: number; total: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    const previewCanvas = document.createElement("canvas");
    void drawCertificateName(
      previewCanvas,
      templateNumber,
      sendMode === "all" ? "Attendee Name" : recipientName.trim(),
      selectedPosition,
      customPos,
    )
      .then(() => {
        if (!active || !canvasRef.current) return;
        canvasRef.current.width = previewCanvas.width;
        canvasRef.current.height = previewCanvas.height;
        const context = canvasRef.current.getContext("2d");
        if (!context) throw new Error("Certificate preview is unavailable in this browser.");
        context.drawImage(previewCanvas, 0, 0);
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(getErrorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [customPos, recipientName, selectedPosition, sendMode, templateNumber]);

  async function submit(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    setErrorMessage("");
    setIsBusy(true);
    try {
      let certificateId = savedCertificateId;
      if (!certificateId) {
        const canvas = document.createElement("canvas");
        await drawCertificateName(canvas, templateNumber, recipientName.trim(), selectedPosition, customPos);
        const imageBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) => blob ? resolve(blob) : reject(new Error("Could not compress the certificate image.")),
            "image/jpeg",
            0.86,
          );
        });
        const imageFile = new File([imageBlob], `certificate-${eventIdentifier(event)}.jpg`, {
          type: "image/jpeg",
        });
        const imageFileName = await uploadCdnImage(imageFile, token);
        const createdResponse = await backstageRequest<JsonRecord>(
          "/backstage/certificates",
          token,
          {
            method: "POST",
            body: JSON.stringify({
              eventId: eventIdentifier(event),
              recipientName: recipientName.trim(),
              recipientEmail: recipientEmail.trim(),
              imageFileName,
              templateNumber,
              positionX: selectedPosition[0],
              positionY: selectedPosition[1],
            }),
          },
        );
        const certificate = responseEntity<{ id?: string }>(createdResponse, "certificate");
        if (!certificate?.id) throw new Error("The Backstage API did not return the saved certificate.");
        certificateId = certificate.id;
        setSavedCertificateId(certificateId);
      }

      await backstageRequest<JsonRecord>(
        `/backstage/certificates/${encodeURIComponent(certificateId)}/send`,
        token,
        { method: "POST", body: JSON.stringify({}) },
      );
      onSent();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    const eid = eventIdentifier(event);
    if (!eid) return;
    void backstageRequest<JsonRecord>(`/backstage/events/${encodeURIComponent(eid)}/rsvps`, token)
      .then((res) => {
        if (!active) return;
        const list = responseList<{ ticketCode: string; status?: string; attendee?: { name?: string; email?: string } }>(res, "rsvps");
        setRsvpList(list.filter((r) => ["CONFIRMED", "CHECKED_IN"].includes(r.status || "")));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [event, token]);

  const filteredRsvps = rsvpList.filter((r) => {
    const q = rsvpSearch.trim().toLowerCase();
    if (!q) return true;
    return (r.attendee?.name || "").toLowerCase().includes(q) || (r.attendee?.email || "").toLowerCase().includes(q);
  });

  function nearestAllowedPosition(nx: number, ny: number): readonly [number, number] {
    const canvas = canvasRef.current;
    const w = canvas?.width || 1200;
    const h = canvas?.height || 850;
    const px = nx * w;
    const py = ny * h;
    let best: readonly [number, number] = positions[0] || [600, 425];
    let bestDist = Infinity;
    for (const pos of positions) {
      const d = Math.hypot(pos[0] - px, pos[1] - py);
      if (d < bestDist) {
        bestDist = d;
        best = pos;
      }
    }
    return best;
  }

  return (
    <Dialog className="certificate-dialog" title="Send event certificate" onClose={onClose}>
      <p className="dialog-intro">
        Choose a template, click or drag the dotted box on the certificate to place the name, and send to all RSVPs or a specific attendee.
      </p>
      <form className="dialog-form" onSubmit={async (e) => {
        if (sendMode === "all" || sendMode === "checked-in") {
          e.preventDefault();
          const targets = sendMode === "checked-in"
            ? rsvpList.filter((r) => r.status === "CHECKED_IN")
            : rsvpList;
          if (!targets.length) {
            setErrorMessage(sendMode === "checked-in"
              ? "No checked-in attendees found for this event."
              : "No confirmed RSVPs found for this event.");
            return;
          }
          setIsBusy(true);
          setErrorMessage("");
          setSendProgress({ sent: 0, total: targets.length });
          try {
            const [snapX, snapY] = nearestAllowedPosition(customPos.x, customPos.y);
            let sentCount = 0;
            for (const r of targets) {
              const name = r.attendee?.name || "Attendee";
              const email = r.attendee?.email;
              if (!email) continue;
              const canvas = canvasRef.current;
              if (!canvas) throw new Error("Certificate preview is unavailable.");
              await drawCertificateName(canvas, templateNumber, name, [snapX, snapY], customPos);
              const imageBlob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not compress certificate.")), "image/jpeg", 0.72);
              });
              const imageFile = new File([imageBlob], `certificate-${eventIdentifier(event)}.jpg`, { type: "image/jpeg" });
              const imageFileName = await uploadCdnImage(imageFile, token);
              const createdResponse = await backstageRequest<JsonRecord>("/backstage/certificates", token, {
                method: "POST",
                body: JSON.stringify({
                  eventId: eventIdentifier(event),
                  recipientName: name,
                  recipientEmail: email,
                  imageFileName,
                  templateNumber,
                  positionX: snapX,
                  positionY: snapY,
                }),
              });
              const cert = responseEntity<{ id?: string }>(createdResponse, "certificate");
              if (cert?.id) {
                await backstageRequest<JsonRecord>(`/backstage/certificates/${encodeURIComponent(cert.id)}/send`, token, {
                  method: "POST",
                  body: JSON.stringify({}),
                });
              }
              sentCount += 1;
              setSendProgress({ sent: sentCount, total: targets.length });
            }
            onSent();
          } catch (error) {
            setErrorMessage(getErrorMessage(error));
          } finally {
            setIsBusy(false);
            setSendProgress(null);
          }
          return;
        }
        await submit(e);
      }}>
        <div
          className="certificate-preview-wrap"
          onClick={(e) => {
            if (savedCertificateId) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
            const ny = Math.max(0.1, Math.min(0.9, (e.clientY - rect.top) / rect.height));
            setCustomPos({ x: nx, y: ny });
            const [snapX, snapY] = nearestAllowedPosition(nx, ny);
            const idx = positions.findIndex(([px, py]) => px === snapX && py === snapY);
            if (idx >= 0) setPositionIndex(idx);
          }}
          style={{ position: "relative", cursor: savedCertificateId ? "default" : "crosshair" }}
        >
          <canvas
            aria-label={`Certificate preview for ${recipientName || "recipient name"}`}
            className="certificate-preview-canvas"
            ref={canvasRef}
          />
          {!savedCertificateId && (
            <div
              className="certificate-dotted-box"
              style={{
                left: `${customPos.x * 100}%`,
                top: `${customPos.y * 100}%`,
              }}
              title="Click anywhere on the certificate to place the name"
            />
          )}
        </div>
        <div className="certificate-template-grid" role="radiogroup" aria-label="Certificate templates">
          {Array.from({ length: 8 }, (_, index) => index + 1).map((number) => (
            <button
              key={number}
              type="button"
              disabled={Boolean(savedCertificateId)}
              className={`certificate-template-thumb ${templateNumber === number ? "is-selected" : ""}`}
              onClick={() => {
                setTemplateNumber(number);
                setPositionIndex(0);
              }}
            >
              <img src={`/certificates/${number}.png`} alt={`Template ${number}`} />
              <span>#{number}</span>
            </button>
          ))}
        </div>
        <div className="certificate-send-mode">
          <span>Send to</span>
          <div className="certificate-mode-tabs">
            <button
              type="button"
              className={`button button-mini ${sendMode === "all" ? "button-dark" : "button-outline"}`}
              onClick={() => setSendMode("all")}
            >
              All RSVPs ({rsvpList.length})
            </button>
            <button
              type="button"
              className={`button button-mini ${sendMode === "checked-in" ? "button-dark" : "button-outline"}`}
              onClick={() => setSendMode("checked-in")}
            >
              Checked-in ({rsvpList.filter((r) => r.status === "CHECKED_IN").length})
            </button>
            <button
              type="button"
              className={`button button-mini ${sendMode === "specific" ? "button-dark" : "button-outline"}`}
              onClick={() => setSendMode("specific")}
            >
              Specific
            </button>
          </div>
        </div>
        {sendMode === "specific" && (
          <>
            {rsvpList.length > 0 && (
              <div className="certificate-rsvp-picker">
                <input
                  type="search"
                  placeholder="Search event RSVPs by name or email…"
                  value={rsvpSearch}
                  onChange={(e) => setRsvpSearch(e.target.value)}
                />
                <div className="certificate-rsvp-list">
                  {filteredRsvps.slice(0, 8).map((r) => (
                    <button
                      key={r.ticketCode}
                      type="button"
                      className={`certificate-rsvp-item ${recipientEmail === r.attendee?.email ? "is-selected" : ""}`}
                      onClick={() => {
                        setRecipientName(r.attendee?.name || "");
                        setRecipientEmail(r.attendee?.email || "");
                      }}
                    >
                      <strong>{r.attendee?.name || "Attendee"}</strong>
                      <span>{r.attendee?.email || r.ticketCode}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <label>
              Recipient name
              <input
                disabled={Boolean(savedCertificateId)}
                maxLength={120}
                onChange={(change) => setRecipientName(change.target.value)}
                required
                value={recipientName}
              />
            </label>
            <label>
              To (Email)
              <input
                autoComplete="email"
                disabled={Boolean(savedCertificateId)}
                onChange={(change) => setRecipientEmail(change.target.value)}
                required
                type="email"
                value={recipientEmail}
              />
            </label>
          </>
        )}
        {savedCertificateId && (
          <p className="field-hint">Certificate saved. Retry will resend the verification link to the same recipient.</p>
        )}
        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
        <div className="dialog-actions">
          <button className="button button-outline" disabled={isBusy} onClick={onClose} type="button">Cancel</button>
          <button
            className="button button-dark"
            disabled={isBusy || (sendMode === "all"
              ? rsvpList.length === 0
              : sendMode === "checked-in"
                ? rsvpList.filter((r) => r.status === "CHECKED_IN").length === 0
                : (!recipientName.trim() || !recipientEmail.trim()))}
            type="submit"
          >
            {isBusy && <span className="button-spinner" style={{ marginRight: 8 }} />}
            {isBusy
              ? sendProgress
                ? `Sending ${sendProgress.sent} / ${sendProgress.total}…`
                : "Saving and sending…"
              : savedCertificateId
                ? "Retry email"
                : "Send certificate"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function BroadcastDialog({
  busy,
  club,
  events,
  token,
  onClose,
  onPushSent,
  onSubmit,
}: {
  busy: boolean;
  club: Club;
  events: EventRecord[];
  token: string;
  onClose: () => void;
  onPushSent: (message: string) => void;
  onSubmit: (values: {
    scope: "COMMUNITY" | "EVENT";
    targetId: string;
    subject: string;
    htmlContent: string;
  }) => void;
}) {
  const [mode, setMode] = useState<"email" | "push">("email");
  const [scope, setScope] = useState<"COMMUNITY" | "EVENT">("COMMUNITY");
  const [channel, setChannel] = useState<"new_events" | "rsvp_updates" | "promotions">("new_events");
  const [eventId, setEventId] = useState(events[0] ? eventIdentifier(events[0]) : "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState("");
  const targetId = scope === "COMMUNITY" ? clubIdentifier(club) : eventId;

  return (
    <Dialog title={mode === "email" ? "Email your community" : "Send push notification"} onClose={onClose}>
      <div className="certificate-mode-tabs" style={{ marginBottom: 12 }}>
        <button
          className={`button button-mini ${mode === "email" ? "button-dark" : "button-outline"}`}
          onClick={() => setMode("email")}
          type="button"
        >
          Email broadcast
        </button>
        <button
          className={`button button-mini ${mode === "push" ? "button-dark" : "button-outline"}`}
          onClick={() => setMode("push")}
          type="button"
        >
          Push notification
        </button>
      </div>
      <p className="dialog-intro">
        {mode === "email"
          ? "Share an update with your members. Backstage sends every address by BCC to protect privacy."
          : "Send an instant push notification to subscribed members."}
      </p>
      <form
        className="dialog-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (mode === "push") {
            setPushBusy(true);
            setPushError("");
            try {
              await sendBackstagePush(token, {
                scope,
                targetId,
                title: subject.trim(),
                body: body.trim(),
                channel,
              });
              onPushSent("Push notification sent.");
            } catch (err) {
              setPushError(getErrorMessage(err));
            } finally {
              setPushBusy(false);
            }
            return;
          }
          onSubmit({
            scope,
            targetId,
            subject: subject.trim(),
            htmlContent: `<p>${escapeEmailHtml(body.trim()).replace(/\r?\n/g, "<br />")}</p>`,
          });
        }}
      >
        {mode === "push" && (
          <label>
            Channel
            <select
              onChange={(e) => setChannel(e.target.value as "new_events" | "rsvp_updates" | "promotions")}
              value={channel}
            >
              <option value="new_events">New events</option>
              <option value="rsvp_updates">RSVP updates</option>
              <option value="promotions">Promotions</option>
            </select>
          </label>
        )}
        {pushError && <p className="form-error" role="alert">{pushError}</p>}
        <div className="dialog-field-grid">
          <label>
            Send to
            <select
              onChange={(event) => setScope(event.target.value as "COMMUNITY" | "EVENT")}
              value={scope}
            >
              <option value="COMMUNITY">All community members</option>
              <option disabled={!events.length} value="EVENT">Event attendees</option>
            </select>
          </label>
          {scope === "EVENT" && (
            <label>
              Event
              <select
                onChange={(event) => setEventId(event.target.value)}
                required
                value={eventId}
              >
                {events.map((item) => (
                  <option key={eventIdentifier(item)} value={eventIdentifier(item)}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label>
          Subject
          <input
            autoFocus
            maxLength={150}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="A note for the community"
            required
            value={subject}
          />
        </label>
        <label>
          Message
          <textarea
            maxLength={10000}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write your update here…"
            required
            rows={6}
            value={body}
          />
        </label>
        {scope === "EVENT" && !events.length && (
          <p className="form-error" role="alert">This club has no events to email yet.</p>
        )}
        <div className="dialog-actions">
          <button className="button button-outline" onClick={onClose} type="button">Cancel</button>
          <button
            className="button button-dark"
            disabled={busy || !targetId || (scope === "EVENT" && !events.length)}
            type="submit"
          >
            {busy ? "Sending…" : "Send update"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Dialog({
  className = "",
  children,
  onClose,
  title,
}: {
  className?: string;
  children: React.ReactNode;
  onClose: () => void;
  title: string;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className={`dialog-backdrop ${className ? `${className}-backdrop` : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="dialog-title"
        aria-modal="true"
        className={`dialog-card ${className}`}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <div className="section-eyebrow">BACKSTAGE</div>
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button
            aria-label="Close dialog"
            className="dialog-close"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }}
            type="button"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
