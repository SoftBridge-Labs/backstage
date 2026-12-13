"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import PublicBackstageRoute from "@/components/public-backstage-route";
import Icon from "@/components/backstage-icon";
import { backstageRequest, type JsonRecord } from "@/lib/backstage-api";

const signupUrl = "https://account.softbridgelabs.in/";
const ACCOUNTS_URL = "https://account.softbridgelabs.in";

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.167 10h11.666M10 4.167 15.833 10 10 15.833" />
    </svg>
  );
}

type PublicEvent = {
  _id?: string;
  id?: string;
  title?: string;
  startsAt?: string;
  locationOrUrl?: string;
  bannerFileName?: string;
  status?: string;
  community?: { name?: string; location?: string };
};

function publicEventList(response: JsonRecord): PublicEvent[] {
  const data = response.data && typeof response.data === "object" && !Array.isArray(response.data)
    ? response.data as JsonRecord
    : null;
  const candidates = [response.events, response.items, response.results, data?.events, data?.items, data?.results];
  const list = candidates.find(Array.isArray);
  return (list ?? []) as PublicEvent[];
}

function NearbyEventsSection() {
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [cityLabel, setCityLabel] = useState("you");

  useEffect(() => {
    let active = true;
    void backstageRequest<JsonRecord>("/backstage/events?limit=50", "")
      .then((res) => {
        if (!active) return;
        const list = publicEventList(res)
          .filter((event) => !["draft", "cancelled"].includes((event.status || "").toLowerCase()))
          .sort((a, b) => (a.startsAt || "").localeCompare(b.startsAt || ""));
        setEvents(list.slice(0, 6));
        const firstLoc = list.find((e) => e.community?.location)?.community?.location;
        if (firstLoc) setCityLabel(firstLoc);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <section className="upcoming-events" aria-labelledby="upcoming-events-title">
      <div className="upcoming-events-heading">
        <div>
          <span className="section-eyebrow">WHAT&apos;S HAPPENING</span>
          <h2 id="upcoming-events-title">Upcoming events near {cityLabel}</h2>
          <p>Meet people, try something new, and make a plan worth keeping.</p>
        </div>
        <Link className="upcoming-events-link" href="/communities">Explore all events <ArrowIcon /></Link>
      </div>
      {events.length ? (
        <div className="upcoming-events-grid">
          {events.map((ev) => {
          const eid = ev._id || ev.id || "";
          const date = ev.startsAt ? new Date(ev.startsAt) : null;
          return (
            <Link
              key={eid}
              href={`/event/${encodeURIComponent(eid)}`}
              className="upcoming-event-card"
            >
              <span className="upcoming-event-date" aria-hidden="true">
                <strong>{date ? date.toLocaleDateString(undefined, { day: "numeric" }) : "?"}</strong>
                <small>{date ? date.toLocaleDateString(undefined, { month: "short" }) : "Soon"}</small>
              </span>
              <div className="upcoming-event-copy">
                <span>{date ? date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Date to be announced"}</span>
                <strong>{ev.title || "Backstage Event"}</strong>
                <p>{ev.community?.name || "Backstage community"} · {ev.locationOrUrl || ev.community?.location || "Location TBA"}</p>
              </div>
              <span className="upcoming-event-arrow"><Icon name="arrow-right" size={17} /></span>
            </Link>
          );
          })}
        </div>
      ) : (
        <div className="upcoming-events-empty">New events will appear here as communities publish them.</div>
      )}
    </section>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {visible ? (
        <>
          <path d="M2.5 10s2.5-5 7.5-5 7.5 5 7.5 5-2.5 5-7.5 5-7.5-5-7.5-5Z" />
          <circle cx="10" cy="10" r="2" />
        </>
      ) : (
        <>
          <path d="m3 3 14 14M8.2 5.3A8.3 8.3 0 0 1 10 5c5 0 7.5 5 7.5 5a12 12 0 0 1-2.1 2.7M5.6 5.8C3.5 7.1 2.5 10 2.5 10s2.5 5 7.5 5c.8 0 1.5-.1 2.2-.4" />
          <path d="M8.6 8.6a2 2 0 0 0 2.8 2.8" />
        </>
      )}
    </svg>
  );
}

export default function Home() {
  const { isLoading: isCheckingSession, token, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAllEvents, setShowAllEvents] = useState(false);

  useEffect(() => {
    if (token) router.replace("/dashboard");
  }, [router, token]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await signIn(email, password);
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "We couldn't reach SoftBridge Accounts. Check your connection and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  if (isCheckingSession || token) {
    return (
      <main className="auth-loading-screen">
        <span className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
        <span>Getting your Backstage ready…</span>
      </main>
    );
  }

  if (showAllEvents) {
    return (
      <>
        <PublicBackstageRoute view="explore" />
      </>
    );
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Backstage home">
          <BrandMark />
          <span className="brand-name">backstage</span>
          <span className="brand-by">by SoftBridge Labs</span>
        </Link>
        <div className="topbar-note">
          <span className="status-dot" />
          <span>Make room for good things.</span>
        </div>
      </header>

      <div className="main-grid">
        <section className="welcome-panel" aria-labelledby="welcome-title">
          <div className="eyebrow">
            <span className="eyebrow-line" />
            A place to find your people
          </div>

          <h1 id="welcome-title">
            Good things
            <br />
            happen <span className="headline-accent">together.</span>
          </h1>
          <p className="welcome-copy">
            Find your corner of the world. Join a club, share what you love, and
            make plans worth showing up for.
          </p>

          <button
            className="button button-dark welcome-explore-button"
            onClick={() => setShowAllEvents(true)}
            type="button"
          >
            Explore events <ArrowIcon />
          </button>

          <div className="community-art" aria-label="A snapshot of the Backstage community">
            <div className="art-sun" />
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-label label-top">
              <span className="label-icon label-icon-lilac"><Icon name="users" size={18} /></span>
              <span>
                <strong>People who get it</strong>
                <small>Find your kind of community</small>
              </span>
              <span className="label-arrow"><Icon name="arrow-up-right" size={15} /></span>
            </div>
            <div className="art-label label-bottom">
              <span className="label-icon label-icon-green"><Icon name="calendar" size={18} /></span>
              <span>
                <strong>Plans on the calendar</strong>
                <small>From &ldquo;we should&rdquo; to &ldquo;see you there&rdquo;</small>
              </span>
              <span className="label-arrow"><Icon name="arrow-up-right" size={15} /></span>
            </div>
            <div className="art-caption">
              <span className="caption-avatars" aria-hidden="true">
                <i>J</i>
                <i>M</i>
                <i>A</i>
                <i>+</i>
              </span>
              <span>There&rsquo;s a seat for you.</span>
            </div>
            <svg className="art-sparkle sparkle-one" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1.5 14.3 9.7 22.5 12l-8.2 2.3L12 22.5l-2.3-8.2L1.5 12l8.2-2.3L12 1.5Z" />
            </svg>
            <svg className="art-sparkle sparkle-two" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1.5 14.3 9.7 22.5 12l-8.2 2.3L12 22.5l-2.3-8.2L1.5 12l8.2-2.3L12 1.5Z" />
            </svg>
          </div>

          <div className="welcome-footer">
            <span>COMMUNITIES · EVENTS · GOOD COMPANY</span>
            <span className="footer-heart"><Icon name="heart" size={15} filled /></span>
          </div>

        </section>

        <section className="login-panel" aria-labelledby="login-title">
          <div className="login-card">
            <div className="card-kicker">
              <span className="mini-star"><Icon name="sparkles" size={17} /></span>
              YOUR BACKSTAGE PASS
            </div>
            <>
              <h2 id="login-title">Welcome back.</h2>
              <p className="login-description">
                Your people are right where you left them.
              </p>

              <form className="login-form" onSubmit={handleLogin}>
                  <label htmlFor="email">Email address</label>
                  <input
                    autoComplete="email"
                    id="email"
                    name="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />

                  <div className="password-label-row">
                    <label htmlFor="password">Password</label>
                  </div>
                  <div className="password-field">
                    <input
                      autoComplete="current-password"
                      id="password"
                      name="password"
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      required
                      type={showPassword ? "text" : "password"}
                      value={password}
                    />
                    <button
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      type="button"
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>

                  {error && (
                    <p className="form-error" role="alert">
                      <span aria-hidden="true">!</span>
                      {error}
                    </p>
                  )}

                  <button className="submit-button" disabled={isLoading} type="submit">
                    {isLoading ? (
                      <>
                        <span className="button-spinner" />
                        Signing you in…
                      </>
                    ) : (
                      <>
                        Log in to Backstage
                        <ArrowIcon />
                      </>
                    )}
                  </button>
                  <button
                    className="button button-outline"
                    onClick={async () => {
                      const origin = window.location.origin;
                      const res = await fetch(`/api/sso/url?origin=${encodeURIComponent(origin)}`);
                      const data = (await res.json()) as { url?: string; error?: string };
                      if (!data.url) return;
                      const popupWidth = 450;
                      const popupHeight = 600;
                      const left = window.screen.width / 2 - popupWidth / 2;
                      const top = window.screen.height / 2 - popupHeight / 2;
                      const popup = window.open(
                        data.url,
                        "SoftBridgeLoginPopup",
                        `width=${popupWidth},height=${popupHeight},top=${top},left=${left},resizable=yes,scrollbars=yes`,
                      );
                      if (!popup) return;
                      const onMessage = (event: MessageEvent) => {
                        if (event.origin !== ACCOUNTS_URL) return;
                        const authData = event.data as {
                          success?: boolean;
                          idToken?: string;
                          refreshToken?: string;
                          user?: { name?: string; email?: string; uid?: string };
                        } | null;
                        if (authData?.success && authData.idToken) {
                          window.removeEventListener("message", onMessage);
                          try {
                            localStorage.setItem("backstage_id_token", authData.idToken);
                            if (authData.refreshToken) localStorage.setItem("backstage_refresh_token", authData.refreshToken);
                            if (authData.user?.name) localStorage.setItem("backstage_name", authData.user.name);
                            if (authData.user?.email) localStorage.setItem("backstage_email", authData.user.email);
                            if (authData.user?.uid) localStorage.setItem("backstage_uid", authData.user.uid);
                          } catch {}
                          window.location.href = "/dashboard";
                        }
                      };
                      window.addEventListener("message", onMessage);
                    }}
                    style={{ width: "100%", marginTop: 10, justifyContent: "center" }}
                    type="button"
                  >
                    Continue with SoftBridge SSO
                  </button>
              </form>

              <div className="signup-prompt">
                New around here?
                <a href={signupUrl} rel="noreferrer" target="_blank">
                  Create an account <ArrowIcon />
                </a>
              </div>
            </>

            <div className="card-footnote">
              <span className="lock-icon"><Icon name="lock" size={15} /></span>
              One account, all things SoftBridge
            </div>
          </div>

          <div className="login-aside">
            <span className="aside-sparkle"><Icon name="sparkles" size={20} /></span>
            <p>
              A good community doesn&rsquo;t just happen.
              <br />
              <strong>It starts with showing up.</strong>
            </p>
          </div>
        </section>

        <NearbyEventsSection />
      </div>

      <footer className="page-footer">
        <span>© SoftBridge Labs</span>
        <span className="footer-center">MADE FOR THE MOMENTS THAT MATTER</span>
        <a href={signupUrl} rel="noreferrer" target="_blank">
          SoftBridge Accounts <ArrowIcon />
        </a>
      </footer>
    </main>
  );
}
