import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Database, Json } from "@/lib/database.types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const runtime = "nodejs";

function secureEqualHex(actual: string, expected: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(actual) || !/^[a-f0-9]{64}$/i.test(expected)) return false;
  const left = Buffer.from(actual, "hex");
  const right = Buffer.from(expected, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!secret) return NextResponse.json({ error: "Webhook verification is not configured." }, { status: 503 });
  const rawBody = await request.text();
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  if (!secureEqualHex(signature, expected)) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });

  let parsedPayload: unknown;
  try { parsedPayload = JSON.parse(rawBody) as unknown; } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  if (!isRecord(parsedPayload)) return NextResponse.json({ error: "Invalid webhook event object." }, { status: 400 });
  const payload = parsedPayload;
  const eventId = request.headers.get("x-razorpay-event-id") ?? payload.id;
  const eventType = payload.event;
  if (typeof eventId !== "string" || typeof eventType !== "string") return NextResponse.json({ error: "Missing provider event identifiers." }, { status: 400 });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Webhook storage is not configured." }, { status: 503 });

  const eventPayload = isRecord(payload.payload) ? payload.payload : {};
  const paymentLink = isRecord(eventPayload.payment_link) ? eventPayload.payment_link : {};
  const payment = isRecord(eventPayload.payment) ? eventPayload.payment : {};
  const linkEntity = isRecord(paymentLink.entity) ? paymentLink.entity : {};
  const paymentEntity = isRecord(payment.entity) ? payment.entity : {};
  const providerLinkId = typeof linkEntity.id === "string" ? linkEntity.id : typeof paymentEntity.payment_link_id === "string" ? paymentEntity.payment_link_id : null;
  if (!providerLinkId) return NextResponse.json({ received: true, processed: false, reason: "No payment link reference in event." });
  const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: link, error: linkError } = await admin.from("payment_links").select("institution_id,student_id,fee_installment_id,provider_link_id").eq("provider", "razorpay").eq("provider_link_id", providerLinkId).maybeSingle();
  if (linkError) return NextResponse.json({ error: "Could not resolve the payment link in the institution ledger." }, { status: 500 });
  if (!link) return NextResponse.json({ received: true, processed: false, reason: "Payment link not found; no ledger was changed." });

  const paymentId = typeof paymentEntity?.id === "string" ? paymentEntity.id : null;
  const paidAt = typeof paymentEntity?.created_at === "number" ? new Date(paymentEntity.created_at * 1000).toISOString() : new Date().toISOString();
  const amountMinor = typeof paymentEntity?.amount === "number" ? paymentEntity.amount : typeof linkEntity?.amount_paid === "number" ? linkEntity.amount_paid : 0;
  const currency = typeof paymentEntity?.currency === "string" ? paymentEntity.currency : "INR";
  const { data: processed, error } = await admin.rpc("process_razorpay_webhook", {
    p_event_id: eventId,
    p_event_type: eventType,
    p_provider_link_id: providerLinkId,
    p_provider_payment_id: paymentId,
    p_amount_minor: amountMinor,
    p_currency: currency,
    p_paid_at: paidAt,
    p_payload: parsedPayload as Json,
  });
  if (error) return NextResponse.json({ error: "Verified webhook could not be applied to the ledger." }, { status: 500 });
  return NextResponse.json({ received: true, processed: Boolean(processed) });
}
