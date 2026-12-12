import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Backstage | Find your people, make plans together",
  description:
    "Discover communities, join clubs aligned with your interests, and make meaningful plans with people who get it. Backstage connects you with your corner of the world.",
  keywords: ["communities", "clubs", "events", "social", "networking", "meetups", "groups"],
  authors: [{ name: "SoftBridge Labs" }],
  creator: "SoftBridge Labs",
  publisher: "SoftBridge Labs",
  applicationName: "Backstage",
  referrer: "strict-origin-when-cross-origin",
  
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://backstage.softbridgelabs.in",
    siteName: "Backstage",
    title: "Backstage | Find your people, make plans together",
    description:
      "Discover communities, join clubs aligned with your interests, and make meaningful plans with people who get it.",
    images: [
      {
        url: "https://backstage.softbridgelabs.in/og-image.png",
        width: 1200,
        height: 630,
        alt: "Backstage - Find your people",
        type: "image/png",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Backstage | Find your people, make plans together",
    description:
      "Discover communities, join clubs aligned with your interests, and make meaningful plans with people who get it.",
    images: ["https://backstage.softbridgelabs.in/og-image.png"],
    creator: "@softbridgelabs",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },

  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Backstage",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#f6f5f0" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap"
          rel="stylesheet"
        />
        <link rel="canonical" href="https://backstage.softbridgelabs.in" />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
