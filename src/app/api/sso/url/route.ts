import { NextRequest, NextResponse } from "next/server";

const ACCOUNTS_URL = "https://account.softbridgelabs.in";

export async function GET(request: NextRequest) {
  const clientId = process.env.SOFTBRIDGE_SSO_CLIENT_ID || "sb_570f7664b88d461d4dc91eb907fb6392";
  const clientSecret = process.env.SOFTBRIDGE_SSO_CLIENT_SECRET || "";
  const origin = request.nextUrl.searchParams.get("origin") || request.nextUrl.origin;

  if (!clientSecret) {
    return NextResponse.json(
      { error: "SoftBridge SSO client secret is not configured on the server." },
      { status: 500 },
    );
  }

  const url = `${ACCOUNTS_URL}/login/popup?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&origin=${encodeURIComponent(origin)}`;
  return NextResponse.json({ url });
}
