import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { whatsappSendSchema } from "@/lib/validation";
import { authorizeInstitution } from "@/lib/server/authz";
import { rateLimit } from "@/lib/server/rate-limit";
import type { Database } from "@/lib/database.types";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function providerMessageId(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.messages)) return null;
  const firstMessage = payload.messages[0];
  return isRecord(firstMessage) && typeof firstMessage.id === "string" ? firstMessage.id : null;
}

function providerError(payload: unknown): string {
  if (!isRecord(payload) || !isRecord(payload.error) || typeof payload.error.message !== "string") {
    return "Meta did not accept this test message.";
  }
  return payload.error.message.slice(0, 500);
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = rateLimit(`meta-send:${ip}`, 8, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Too many send attempts. Try again shortly." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = whatsappSendSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid test message details.", issues: parsed.error.flatten().fieldErrors }, { status: 400 });
  const authorized = await authorizeInstitution(parsed.data.institutionId, ["owner", "admin", "staff"]);
  if (!authorized.ok) return NextResponse.json({ error: authorized.error }, { status: authorized.status });

  const token = process.env.META_WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return NextResponse.json({ error: "Official Meta WhatsApp Cloud API is not configured. No message was sent." }, { status: 503 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: "Secure server-side delivery logging is not configured. No message was sent." }, { status: 503 });

  const version = process.env.META_GRAPH_VERSION ?? "v24.0";
  if (!/^v\d+\.\d+$/.test(version)) return NextResponse.json({ error: "META_GRAPH_VERSION is invalid." }, { status: 500 });
  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const renderedBody = `Test template “${parsed.data.templateName}” · ${parsed.data.parameters.length} body parameter${parsed.data.parameters.length === 1 ? "" : "s"}`;
  const { data: queueItem, error: queueError } = await admin.from("notification_queue").insert({
    institution_id: parsed.data.institutionId,
    channel: "whatsapp",
    destination: parsed.data.to,
    rendered_body: renderedBody,
    status: "queued",
    created_by: authorized.user.id,
  }).select("id").single();
  if (queueError || !queueItem) return NextResponse.json({ error: "Could not create a delivery record. No message was sent." }, { status: 503 });
  const { data: sendingItem, error: sendingError } = await admin.from("notification_queue")
    .update({ status: "sending", error_message: null })
    .eq("institution_id", parsed.data.institutionId)
    .eq("id", queueItem.id)
    .eq("status", "queued")
    .select("id")
    .maybeSingle();
  if (sendingError || !sendingItem) return NextResponse.json({ error: "Could not prepare the delivery record. No message was sent." }, { status: 503 });

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: parsed.data.to.replace(/^\+/, ""),
    type: "template",
    template: {
      name: parsed.data.templateName,
      language: { code: parsed.data.languageCode },
      ...(parsed.data.parameters.length ? { components: [{ type: "body", parameters: parsed.data.parameters.map((text) => ({ type: "text", text })) }] } : {}),
    },
  };

  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    const responseBody: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = providerError(responseBody);
      const { error: failureUpdateError } = await admin.from("notification_queue").update({ status: "failed", error_message: message }).eq("institution_id", parsed.data.institutionId).eq("id", queueItem.id);
      if (failureUpdateError) return NextResponse.json({ error: "Meta rejected the test message, but ClassPing could not update its delivery record." }, { status: 502 });
      return NextResponse.json({ error: message }, { status: response.status === 429 ? 429 : 502 });
    }

    const messageId = providerMessageId(responseBody);
    const { error: updateError } = await admin.from("notification_queue").update({
      status: "sent",
      sent_at: new Date().toISOString(),
      provider_message_id: messageId,
      error_message: messageId ? null : "Meta accepted the request without a message ID; delivery cannot be reconciled by webhook.",
    }).eq("institution_id", parsed.data.institutionId).eq("id", queueItem.id);
    if (updateError) {
      await admin.from("notification_queue").update({
        status: "unknown",
        provider_message_id: messageId,
        error_message: "Meta accepted the request, but the delivery record update failed. Check Meta delivery logs before retrying.",
      }).eq("institution_id", parsed.data.institutionId).eq("id", queueItem.id);
      return NextResponse.json({ error: "Meta accepted the message, but ClassPing could not confirm its delivery record. Check Meta delivery logs before retrying." }, { status: 502 });
    }
    return NextResponse.json({ accepted: true, messageId, status: "accepted_by_provider" });
  } catch {
    await admin.from("notification_queue").update({ status: "unknown", error_message: "The request outcome is uncertain. Check Meta delivery logs before retrying." }).eq("institution_id", parsed.data.institutionId).eq("id", queueItem.id);
    return NextResponse.json({ error: "Could not confirm the Meta API response. Delivery status is uncertain; check Meta logs before retrying." }, { status: 502 });
  }
}
