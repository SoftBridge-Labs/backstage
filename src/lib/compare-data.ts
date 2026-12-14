export type ComparisonRow = {
  dimension: string;
  backstage: string;
  luma: string;
  konfhub: string;
  townscript: string;
  unstop: string;
};

export const TABLE_A_PRICING: ComparisonRow[] = [
  {
    dimension: "Monthly Quota",
    backstage: "1 Free + 100 Paid events/mo (100 active & 100/mo); increase via support email or premium",
    luma: "Event/guest limits vary by free vs. paid tier",
    konfhub: "Tiered event & registration limits",
    townscript: "Per-ticket fee model",
    unstop: "Partner & competition listing model",
  },
  {
    dimension: "Ticket Revenue Split",
    backstage: "95% You / 5% Platform",
    luma: "95% Free + payment fees (0% fee on paid plan)",
    konfhub: "Plan- & gateway-dependent fees + taxes",
    townscript: "Stacked organizer/buyer/gateway fees",
    unstop: "Event/partner specific",
  },
  {
    dimension: "Featured + Done-For-You Marketing",
    backstage: "₹49 flat (marketing & branding done by us)",
    luma: "Self-serve tools",
    konfhub: "Paid/tiered promotion",
    townscript: "Paid promotional add-ons",
    unstop: "Sponsorship/partner packages",
  },
  {
    dimension: "Premium Plan",
    backstage: "₹400 / month",
    luma: "Paid monthly tier",
    konfhub: "Per-event / custom tiers",
    townscript: "Per-ticket model",
    unstop: "Custom partner/enterprise",
  },
  {
    dimension: "Feature Request SLA",
    backstage: "7 days after review (all user types)",
    luma: "Community feedback / roadmap",
    konfhub: "Support & roadmap",
    townscript: "Support queue",
    unstop: "Partner/roadmap feedback",
  },
];

export const TABLE_B_WORKFLOWS: ComparisonRow[] = [
  {
    dimension: "Promotions",
    backstage: "Email + Push Notifications",
    luma: "Email, SMS & WhatsApp",
    konfhub: "Email & tiered messaging",
    townscript: "Email campaigns",
    unstop: "Email & app notifications",
  },
  {
    dimension: "Check-In",
    backstage: "QR Code & Ticket ID",
    luma: "QR code",
    konfhub: "QR & face detection",
    townscript: "QR code",
    unstop: "QR / attendance",
  },
  {
    dimension: "Custom Forms & Uploads",
    backstage: "Connected to forms.softbridgelabs.in",
    luma: "Custom registration questions",
    konfhub: "Event forms & questions",
    townscript: "Custom form fields",
    unstop: "Multi-round submissions",
  },
  {
    dimension: "Goodies Vendor Requests",
    backstage: "Built-in in-app requests",
    luma: "No",
    konfhub: "No",
    townscript: "No",
    unstop: "No",
  },
  {
    dimension: "Club & Event Customization",
    backstage: "Full club & event customization",
    luma: "Streamlined layout",
    konfhub: "Tier-based branding",
    townscript: "Event page styling",
    unstop: "Standard competition layout",
  },
];

export type CompetitorSlug = "luma" | "konfhub" | "townscript" | "unstop" | "meetup";

export const COMPETITORS: Record<
  CompetitorSlug,
  {
    name: string;
    headline: string;
    summary: string;
    highlights: Array<{ title: string; detail: string }>;
  }
> = {
  luma: {
    name: "Luma",
    headline: "Backstage vs. Luma: Built for Indian & Global Communities",
    summary:
      "Get Luma-grade editorial event pages plus ₹400/mo Premium, 95%/5% ticket split, ₹49 done-for-you marketing, built-in goodies vendors, and 7-day feature request shipping.",
    highlights: [
      { title: "₹49 Done-For-You Marketing", detail: "Instead of self-serve only, get featured placement and branding handled for ₹49 flat." },
      { title: "Built-in Goodies & Vendor Requests", detail: "Source swag, merch, and event vendors directly inside Backstage." },
      { title: "forms.softbridgelabs.in Integration", detail: "Cross-link custom speaker applications, registrations, and feedback forms." },
    ],
  },
  konfhub: {
    name: "KonfHub",
    headline: "Backstage vs. KonfHub: Simpler Pricing & Community-First",
    summary:
      "Skip complex per-event tiers. Host 1 free + 100 paid events/month, keep 95% of ticket revenue, and ship custom feature requests in 7 days.",
    highlights: [
      { title: "Predictable 95% / 5% Split", detail: "Transparent revenue sharing without confusing gateway/tier matrices." },
      { title: "Full Club & Event Customization", detail: "Customize every club and event page with Classic or Spotlight layouts." },
      { title: "7-Day Feature Request SLA", detail: "Every organizer and attendee can submit ideas shipped in 7 days after review." },
    ],
  },
  townscript: {
    name: "Townscript",
    headline: "Backstage vs. Townscript: Modern UX & Zero Stacked Fees",
    summary:
      "Replace dated ticketing forms with fast QR check-ins, offline sync, email + push reminders, and a clean 95% / 5% ticket split.",
    highlights: [
      { title: "No Stacked Buyer/Organizer Fees", detail: "Simple 95% You / 5% Platform split." },
      { title: "Event-Day Check-In Resilience", detail: "QR & Ticket ID check-ins with duplicate-scan alerts and offline bulk sync." },
      { title: "Community Hub Included", detail: "Build a lasting club with member roles, analytics, and broadcasts." },
    ],
  },
  unstop: {
    name: "Unstop",
    headline: "Backstage vs. Unstop: Your Brand, Your Community",
    summary:
      "Own your attendee relationships with custom club pages, direct email + push notifications, and ₹49 featured marketing.",
    highlights: [
      { title: "Full Brand Customization", detail: "Your club, your accent colors, your Spotlight layout—never buried in a generic listing." },
      { title: "Direct CSV Exports & Reminders", detail: "One-click attendee CSV export and automated email + push reminders." },
      { title: "SoftBridge Forms Cross-Linking", detail: "Attach custom multi-field forms from forms.softbridgelabs.in to any event." },
    ],
  },
  meetup: {
    name: "Meetup",
    headline: "Backstage vs. Meetup: 1 Free + 100 Paid Events/Mo Without Heavy Subscriptions",
    summary:
      "Start your community for free, host up to 100 paid events/month, and upgrade to ₹400/month Premium only when you need more.",
    highlights: [
      { title: "Start Free, Scale to 100 Paid Events/Mo", detail: "No steep monthly paywall just to launch a local club." },
      { title: "Built-in Ticketing & Promo Codes", detail: "Multi-tier tickets, promo codes, waitlists, and QR passes included." },
      { title: "₹49 Featured Event Boost", detail: "Get discovered faster with done-for-you marketing and branding." },
    ],
  },
};
