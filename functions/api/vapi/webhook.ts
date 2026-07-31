/// <reference types="@cloudflare/workers-types" />

import { SquareClient, SquareEnvironment } from "square";

interface Env {
  VAPI_WEBHOOK_SECRET: string;
  SQUARE_ACCESS_TOKEN: string;
  SQUARE_LOCATION_ID: string;
}

// Mirrors the Menu Knowledge Base in the Vapi system prompt. Keep both in sync.
const MENU_PRICES_CENTS: Record<string, number> = {
  "Fish Ceviche": 949,
  "Shrimp Ceviche": 1049,
  "Tuna Ceviche": 1249,
  "Seafoodfest Ceviche": 1599,
  "Roger's Special Cocktail": 2499,
  "Aguachile Classic Shrimp": 1849,
  "Aguachile Shrimp and Octopus": 2099,
  "Tuna Tiradito": 2099,
  "Clamato Special": 1099,
  "Sidral Mundet": 449,
  Coke: 349,
  "Diet Coke": 349,
  "Coke Zero": 349,
  Sprite: 349,
  Water: 349,
};

interface OrderItemInput {
  name: string;
  quantity: number;
  modifiers?: { sauce?: string; spice_level?: number };
}

interface CreateOrderArgs {
  customer_name: string;
  items: OrderItemInput[];
  previous_payment_link_id?: string;
}

interface ToolCall {
  id: string;
  type: string;
  function: { name: string; arguments: string | Record<string, unknown> };
}

function centsToUsd(cents: number): string {
  return (cents / 100).toFixed(2);
}

async function createOrder(args: CreateOrderArgs, env: Env) {
  const client = new SquareClient({
    token: env.SQUARE_ACCESS_TOKEN,
    environment: SquareEnvironment.Production,
  });

  const unknownItems: string[] = [];
  const lineItems = args.items
    .map((item) => {
      const priceCents = MENU_PRICES_CENTS[item.name];
      if (priceCents === undefined) {
        unknownItems.push(item.name);
        return null;
      }
      const noteParts: string[] = [];
      if (item.modifiers?.sauce) noteParts.push(`${item.modifiers.sauce} sauce`);
      if (item.modifiers?.spice_level !== undefined) {
        noteParts.push(`spice level ${item.modifiers.spice_level}`);
      }
      return {
        name: item.name,
        quantity: String(item.quantity),
        basePriceMoney: { amount: BigInt(priceCents), currency: "USD" as const },
        note: noteParts.length ? noteParts.join(", ") : undefined,
      };
    })
    .filter((lineItem): lineItem is NonNullable<typeof lineItem> => lineItem !== null);

  if (unknownItems.length > 0) {
    return { error: `Unknown menu items: ${unknownItems.join(", ")}` };
  }

  // Best-effort: invalidate the previous link if this call is replacing an
  // earlier, still-unpaid order from the same conversation.
  if (args.previous_payment_link_id) {
    try {
      await client.checkout.paymentLinks.delete({ id: args.previous_payment_link_id });
    } catch (err) {
      console.log("[create_order] failed to delete previous payment link", err);
    }
  }

  const response = await client.checkout.paymentLinks.create({
    idempotencyKey: crypto.randomUUID(),
    order: {
      locationId: env.SQUARE_LOCATION_ID,
      referenceId: args.customer_name,
      lineItems,
    },
  });

  const paymentLink = response.paymentLink;
  const order = response.relatedResources?.orders?.[0];

  if (!paymentLink?.url || !paymentLink.id || order?.totalMoney?.amount == null) {
    return { error: "Square did not return a payment link" };
  }

  return {
    payment_link: paymentLink.url,
    payment_link_id: paymentLink.id,
    total: centsToUsd(Number(order.totalMoney.amount)),
  };
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authHeader = context.request.headers.get("authorization");
  const expected = `Bearer ${context.env.VAPI_WEBHOOK_SECRET}`;

  if (!context.env.VAPI_WEBHOOK_SECRET || authHeader !== expected) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { message?: { type?: string; toolCallList?: ToolCall[] } };
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = body.message;
  console.log(`[vapi] ${message?.type ?? "unknown"}`, JSON.stringify(message));

  if (message?.type === "tool-calls" && message.toolCallList) {
    const results = await Promise.all(
      message.toolCallList.map(async (toolCall) => {
        if (toolCall.function.name !== "create_order") {
          return { toolCallId: toolCall.id, result: `Unknown tool: ${toolCall.function.name}` };
        }

        let args: CreateOrderArgs;
        try {
          const rawArgs = toolCall.function.arguments;
          args = typeof rawArgs === "string" ? JSON.parse(rawArgs) : (rawArgs as unknown as CreateOrderArgs);
        } catch (err) {
          console.log("[create_order] failed to parse arguments", toolCall.function.arguments, err);
          return { toolCallId: toolCall.id, result: JSON.stringify({ error: "Invalid arguments" }) };
        }

        try {
          const result = await createOrder(args, context.env);
          return { toolCallId: toolCall.id, result: JSON.stringify(result) };
        } catch (err) {
          console.log("[create_order] failed", err);
          return { toolCallId: toolCall.id, result: JSON.stringify({ error: "create_order failed" }) };
        }
      })
    );
    return Response.json({ results });
  }

  return Response.json({ received: true });
};
