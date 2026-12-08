# Backstage

Backstage is a community and event platform by SoftBridge Labs. Sign-in uses SoftBridge Accounts; account creation is handled at [account.softbridgelabs.in](https://account.softbridgelabs.in/).

After login, members can discover clubs by keyword, topic, and location; create or join clubs; publish club events; RSVP to free or paid events; view and cancel tickets; check in attendees; and send club or event updates through the workspace BCC broadcast API. The account area shows the resolved Backstage tier and hosted-club counts, with an individual Backstage Pro checkout at INR 399 for 30 days.

Organizers can edit community and event details, archive communities and events while preserving history, restore archived events, permanently remove past events only when they have no ticket, certificate, or promotion records, promote events for INR 499 per seven days, manage members and co-organizer roles, and send certificates with public verification pages. The **Manage events** tab in My Clubs lists events for each club the user organizes and exposes the available event actions. Promotion emails go only to opted-in users with matching community topics and location. Backstage Pro includes private community insights for attendance, RSVPs, event activity, and ticket revenue grouped by currency.

## App routes

- `/dashboard` — overview
- `/communities` and `/communities/new` — discover and create clubs
- `/my-clubs` — communities you own or joined, plus event management for clubs you organize
- `/community/<slug-or-id>` — a public community page and its events
- `/community/<slug-or-id>/edit` — owner community editor
- `/community/<slug-or-id>/members` — member directory and organizer controls
- `/community/<slug-or-id>/analytics` — Backstage Pro community insights
- `/community/<slug-or-id>/events/new` — create an event
- `/community/<slug-or-id>/broadcast` — email community members
- `/community/<slug-or-id>/check-in` — organizer ticket check-in
- `/event/<id>` — public event details and RSVP
- `/event/<id>/edit` — organizer event editor
- `/tickets` and `/tickets/<code>` — your tickets and ticket details
- `/verify/<certificateId>` — public certificate details and image download
- `/profile` (also `/billing`) — account and plan

Community discovery, community details, and event details are viewable without signing in. Joining, RSVPing, and organizer tools still require a SoftBridge Accounts session.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API configuration

Login sends `POST /softbridge/login` with an email and password. Set `NEXT_PUBLIC_API_BASE_URL` to the API server's origin if it is different from the app's origin. If left empty, requests use the app's current origin.

Copy `.env.example` to `.env.local` and set the API origin:

```env
NEXT_PUBLIC_API_BASE_URL=https://your-api-host
```

The Firebase ID token and basic profile details are saved in browser local storage on this device. Existing tab-scoped Backstage sessions are migrated automatically. On return, Backstage validates the saved token and refreshes it when the login response includes a refresh token; protected requests also refresh automatically after an expired-token response. Passwords are never stored. Hosted and joined clubs are loaded from the authenticated `/backstage/my-clubs` endpoint and cached locally for faster navigation.

## Windows compiler fallback

The dev and build scripts use Webpack with Next.js's `next/babel` preset and the matching SWC WebAssembly package. This avoids relying on the native SWC binary on Windows machines where Application Control blocks `.node` files; Turbopack does not support the WASM fallback. Tailwind CSS is processed through PostCSS.
