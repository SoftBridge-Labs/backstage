"use client";

import Icon from "@/components/backstage-icon";
import {
  buildGoogleCalendarUrl,
  downloadAppleIcsFile,
  printQrPassPdf,
  type CalendarEventInput,
} from "@/lib/calendar-wallet";

export default function EventCalendarActions({
  event,
  ticketCode,
  holderName,
}: {
  event: CalendarEventInput;
  ticketCode?: string;
  holderName?: string;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
      <a
        className="button button-outline button-small"
        href={buildGoogleCalendarUrl(event)}
        rel="noopener noreferrer"
        target="_blank"
      >
        <Icon name="calendar" size={14} /> Google Calendar
      </a>
      <button
        className="button button-outline button-small"
        onClick={() => downloadAppleIcsFile(event)}
        type="button"
      >
        <Icon name="calendar" size={14} /> Apple / .ics
      </button>
      {ticketCode && (
        <button
          className="button button-outline button-small"
          onClick={() =>
            printQrPassPdf({
              ticketCode,
              eventTitle: event.title,
              startsAt: event.startsAt,
              locationOrUrl: event.locationOrUrl,
              holderName,
            })
          }
          type="button"
        >
          <Icon name="ticket" size={14} /> QR Pass PDF
        </button>
      )}
    </div>
  );
}
