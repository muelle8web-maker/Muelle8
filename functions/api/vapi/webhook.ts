/// <reference types="@cloudflare/workers-types" />

interface Env {
  VAPI_WEBHOOK_SECRET: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authHeader = context.request.headers.get("authorization");
  const expected = `Bearer ${context.env.VAPI_WEBHOOK_SECRET}`;

  if (!context.env.VAPI_WEBHOOK_SECRET || authHeader !== expected) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { message?: { type?: string } };
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = body.message;
  console.log(`[vapi] ${message?.type ?? "unknown"}`, JSON.stringify(message));

  return Response.json({ received: true });
};
