import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const expected = `Bearer ${process.env.VAPI_WEBHOOK_SECRET}`;

  if (!process.env.VAPI_WEBHOOK_SECRET || authHeader !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = body.message;
  console.log(`[vapi] ${message?.type ?? "unknown"}`, JSON.stringify(message));

  return NextResponse.json({ received: true });
}
