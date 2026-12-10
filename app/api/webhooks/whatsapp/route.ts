import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Database } from "@/lib/database.types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

export const runtime = "nodejs";

function validSignature(rawBody: string, signature: string, secret: string): boolean {
  if (!signature.startsWith("sha256=")) return false;
  const supplied = signature.slice(7);
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.META_WHATSAPP_VERIFY_TOKEN && challenge) return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const secret = process.env.META_APP_SECRET;
  if (!secret) return NextResponse.json({ error: "Meta webhook verification is not configured." }, { status: 503 });
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!validSignature(rawBody, signature, secret)) return NextResponse.json({ error: "Invalid Meta webhook signature." }, { status: 401 });
  let parsedPayload: unknown;
  try { parsedPayload = JSON.parse(rawBody) as unknown; } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  if (!isRecord(parsedPayload)) return NextResponse.json({ error: "Invalid webhook event object." }, { status: 400 });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Webhook storage is not configured." }, { status: 503 });

  const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const statuses: Record<string, unknown>[] = [];
  for (const entry of records(parsedPayload.entry)) {
    for (const change of records(entry.changes)) {
      const value = isRecord(change.value) ? change.value : {};
      statuses.push(...records(value.statuses));
    }
  }
  for (const status of statuses) {
    const providerId = status.id;
    if (typeof providerId !== "string") continue;
    const providerStatus = status.status;
    const mappedStatus = providerStatus === "failed" ? "failed" : providerStatus === "delivered" || providerStatus === "read" ? "delivered" : providerStatus === "sent" ? "sent" : null;
    if (!mappedStatus) continue;
    const providerErrors = records(status.errors);
    const firstError = providerErrors[0];
    const errorMessage = firstError ? String(firstError.title ?? firstError.message ?? "") : null;
    const { data: matching, error: lookupError } = await admin.from("notification_queue").select("id,institution_id,student_id,rendered_body").eq("channel", "whatsapp").eq("provider_message_id", providerId).limit(1).maybeSingle();
    if (lookupError || !matching) continue;
    const { error: updateError } = await admin.from("notification_queue").update({ status: mappedStatus, sent_at: status?.timestamp ? new Date(Number(status.timestamp) * 1000).toISOString() : new Date().toISOString(), error_message: errorMessage }).eq("institution_id", matching.institution_id).eq("id", matching.id);
    if (updateError) return NextResponse.json({ error: "Could not update a delivery status." }, { status: 500 });
    await admin.from("communication_logs").insert({ institution_id: matching.institution_id, student_id: matching.student_id, channel: "whatsapp", direction: "outbound", body: matching.rendered_body, status: mappedStatus, provider_message_id: providerId });
  }
  return NextResponse.json({ received: true, statusesProcessed: statuses.length });
}
