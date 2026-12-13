export type CalendarEventInput = {
  title: string;
  description?: string;
  locationOrUrl?: string;
  startsAt?: string;
  endsAt?: string;
};

function formatIcsDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const start = formatIcsDate(event.startsAt);
  const end = formatIcsDate(
    event.endsAt ||
      (event.startsAt
        ? new Date(new Date(event.startsAt).getTime() + 2 * 60 * 60 * 1000).toISOString()
        : undefined),
  );
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title || "Backstage Event",
    details: event.description || "Hosted on Backstage by SoftBridge Labs",
    location: event.locationOrUrl || "",
  });
  if (start && end) {
    params.set("dates", `${start}/${end}`);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadAppleIcsFile(event: CalendarEventInput): void {
  const start = formatIcsDate(event.startsAt);
  const end = formatIcsDate(
    event.endsAt ||
      (event.startsAt
        ? new Date(new Date(event.startsAt).getTime() + 2 * 60 * 60 * 1000).toISOString()
        : undefined),
  );
  const uid = `${Date.now()}@backstage.softbridgelabs.in`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SoftBridge Labs//Backstage//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
    start ? `DTSTART:${start}` : "",
    end ? `DTEND:${end}` : "",
    `SUMMARY:${(event.title || "Backstage Event").replace(/\n/g, " ")}`,
    `DESCRIPTION:${(event.description || "").replace(/\n/g, "\\n")}`,
    `LOCATION:${(event.locationOrUrl || "").replace(/\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(event.title || "event").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printQrPassPdf(pass: {
  ticketCode: string;
  eventTitle: string;
  startsAt?: string;
  locationOrUrl?: string;
  holderName?: string;
}): void {
  const win = window.open("", "_blank", "width=480,height=640");
  if (!win) return;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(pass.ticketCode)}`;
  win.document.write(`<!doctype html>
<html>
<head>
  <title>Backstage Pass - ${pass.ticketCode}</title>
  <style>
    body { font-family: Georgia, serif; margin: 0; padding: 32px; background: #f6f7f3; color: #1c241b; display: grid; place-items: center; }
    .pass { background: #fff; border: 1px solid #d7ddd0; border-radius: 20px; padding: 28px; max-width: 360px; width: 100%; text-align: center; }
    .eyebrow { font-family: Arial, sans-serif; font-size: 11px; letter-spacing: 0.14em; color: #5b7a59; font-weight: 700; }
    h1 { font-size: 24px; margin: 10px 0 6px; }
    p { font-family: Arial, sans-serif; font-size: 13px; color: #565d52; margin: 4px 0; }
    img { margin: 18px auto; display: block; border-radius: 12px; border: 1px solid #e6e9e1; padding: 8px; }
    .code { font-family: Consolas, monospace; font-size: 16px; font-weight: 700; letter-spacing: 0.08em; margin-top: 8px; }
    @media print { body { background: #fff; padding: 0; } .pass { border: 1px solid #ccc; } }
  </style>
</head>
<body>
  <div class="pass">
    <div class="eyebrow">BACKSTAGE EVENT PASS</div>
    <h1>${pass.eventTitle}</h1>
    ${pass.holderName ? `<p>Attendee: <strong>${pass.holderName}</strong></p>` : ""}
    ${pass.startsAt ? `<p>${new Date(pass.startsAt).toLocaleString()}</p>` : ""}
    ${pass.locationOrUrl ? `<p>${pass.locationOrUrl}</p>` : ""}
    <img src="${qrUrl}" alt="Ticket QR" width="220" height="220" />
    <div class="code">${pass.ticketCode}</div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 350); };</script>
</body>
</html>`);
  win.document.close();
}
