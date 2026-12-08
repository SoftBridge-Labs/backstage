"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import "./styles/dialogs.css";
import {
  cdnFileUrl,
  responseEntity,
  softbridgeRequest,
  type JsonRecord,
} from "@/lib/backstage-api";

type PublicCertificate = {
  recipientName: string;
  imageFileName: string;
  issuedAt?: string;
  templateNumber: number;
  event: {
    title: string;
    startsAt?: string;
    endsAt?: string;
    mode?: string;
    locationOrUrl?: string;
  };
  community: {
    name: string;
    location?: string;
  };
};

function displayDate(value?: string) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not provided"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
}

export default function CertificateVerification({
  certificateId,
}: {
  certificateId: string;
}) {
  const [certificate, setCertificate] = useState<PublicCertificate | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    let active = true;
    void softbridgeRequest<JsonRecord>(
      `/backstage/certificates/${encodeURIComponent(certificateId)}`,
    )
      .then((response) => {
        if (!active) return;
        const result = responseEntity<PublicCertificate>(response, "certificate");
        if (!result) throw new Error("Certificate details are missing.");
        setCertificate(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(error instanceof Error ? error.message : "Could not load this certificate.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [certificateId]);

  if (isLoading) {
    return <main className="certificate-verify-page"><p>Loading certificate…</p></main>;
  }
  if (errorMessage || !certificate) {
    return (
      <main className="certificate-verify-page">
        <section className="certificate-verify-card">
          <div className="section-eyebrow">BACKSTAGE CERTIFICATE</div>
          <h1>Certificate unavailable</h1>
          <p>{errorMessage || "This certificate could not be found."}</p>
        </section>
      </main>
    );
  }

  const imageUrl = cdnFileUrl(certificate.imageFileName);
  const recipientName = certificate.recipientName;
  async function downloadCertificate() {
    if (!imageUrl) return;
    setShareMessage("");
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error("Could not download certificate image.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `certificate-${certificateId || "backstage"}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setShareMessage("Could not download the certificate image. Please try again.");
    }
  }

  async function shareCertificate() {
    setShareMessage("");
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${recipientName}'s Backstage certificate`,
          url: window.location.href,
        });
        setShareMessage("Certificate link shared.");
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage("Certificate link copied to your clipboard.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareMessage("Could not share the certificate link. Copy the page URL from your browser.");
    }
  }

  return (
    <main className="certificate-verify-page">
      <article className="certificate-verify-card">
        <div className="section-eyebrow">VERIFIED BACKSTAGE CERTIFICATE</div>
        <h1>{certificate.recipientName}</h1>
        <p className="certificate-verify-subtitle">
          Certificate of participation for <strong>{certificate.event.title}</strong>
        </p>
        <div className="certificate-verify-image">
          <Image
            alt={`Certificate for ${certificate.recipientName} — ${certificate.event.title}`}
            height={1414}
            src={imageUrl}
            unoptimized
            width={2000}
          />
        </div>
        <dl className="certificate-verify-details">
          <div><dt>Event</dt><dd>{certificate.event.title}</dd></div>
          <div><dt>Community</dt><dd>{certificate.community.name}</dd></div>
          <div><dt>Event date</dt><dd>{displayDate(certificate.event.startsAt)}</dd></div>
          <div><dt>Location</dt><dd>{certificate.event.locationOrUrl || certificate.community.location || "Not provided"}</dd></div>
          <div><dt>Issued</dt><dd>{displayDate(certificate.issuedAt)}</dd></div>
        </dl>
        <div className="certificate-verify-actions">
          <button className="button button-outline" onClick={() => void shareCertificate()} type="button">
            Share certificate
          </button>
          <button className="button button-dark" onClick={() => void downloadCertificate()} type="button">
            Download certificate
          </button>
          <Link className="button button-outline" href="/">
            Host your event on Backstage
          </Link>
        </div>
        {shareMessage && <p className="field-hint" role="status">{shareMessage}</p>}
      </article>
    </main>
  );
}
