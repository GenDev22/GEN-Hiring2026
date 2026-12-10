import { NextRequest, NextResponse } from "next/server";
import { paymentLinkSchema } from "@/lib/validation";
import { authorizeInstitution } from "@/lib/server/authz";
import { rateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = rateLimit(`payment-link:${ip}`, 12, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Too many payment-link requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = paymentLinkSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment-link details.", issues: parsed.error.flatten().fieldErrors }, { status: 400 });
  const input = parsed.data;
  const authorized = await authorizeInstitution(input.institutionId, ["owner", "admin", "accountant"]);
  if (!authorized.ok) return NextResponse.json({ error: authorized.error }, { status: authorized.status });

  const { data: student, error: studentError } = await authorized.supabase.from("students").select("id,full_name,primary_guardian_name,primary_guardian_phone,primary_guardian_email,email").eq("institution_id", input.institutionId).eq("id", input.studentId).maybeSingle();
  if (studentError || !student) return NextResponse.json({ error: "Student not found in this institution." }, { status: 404 });
  if (input.feeInstallmentId) {
    const { data: installment, error } = await authorized.supabase.from("fee_installments").select("id,student_id,amount_minor,paid_minor").eq("institution_id", input.institutionId).eq("id", input.feeInstallmentId).maybeSingle();
    if (error || !installment || installment.student_id !== student.id) return NextResponse.json({ error: "Fee installment does not belong to this student." }, { status: 400 });
    if (input.amountMinor > installment.amount_minor - installment.paid_minor) return NextResponse.json({ error: "Payment link amount exceeds the remaining installment balance." }, { status: 400 });
  }

  let url: string;
  let providerLinkId: string | null = null;
  let expiresAt: string | null = null;
  if (input.provider === "razorpay") {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret || !process.env.RAZORPAY_WEBHOOK_SECRET) return NextResponse.json({ error: "Razorpay credentials and webhook verification secret are not configured. No payment link was created." }, { status: 503 });
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    try {
      const response = await fetch("https://api.razorpay.com/v1/payment_links", {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: input.amountMinor,
          currency: input.currency,
          description: input.description,
          customer: { name: student.primary_guardian_name || student.full_name, contact: student.primary_guardian_phone || undefined, email: student.primary_guardian_email || student.email || undefined },
          notify: { sms: false, email: false },
          reminder_enable: false,
          notes: { institution_id: input.institutionId, student_id: input.studentId, fee_installment_id: input.feeInstallmentId ?? "" },
        }),
        signal: AbortSignal.timeout(12_000),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.short_url !== "string" || typeof result.id !== "string") {
        return NextResponse.json({ error: "Razorpay did not create a payment link. Verify the server credentials and account permissions." }, { status: 502 });
      }
      providerLinkId = result.id;
      url = result.short_url;
      expiresAt = typeof result.expire_by === "number" ? new Date(result.expire_by * 1000).toISOString() : null;
    } catch {
      return NextResponse.json({ error: "Could not reach Razorpay. No payment link was created." }, { status: 502 });
    }
  } else {
    const vpa = process.env.UPI_VPA;
    if (!vpa || !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(vpa)) return NextResponse.json({ error: "A valid institution UPI_VPA is not configured. No UPI link was created." }, { status: 503 });
    const query = new URLSearchParams({ pa: vpa, pn: "ClassPing Institution", am: (input.amountMinor / 100).toFixed(2), cu: "INR", tn: input.description.slice(0, 80) });
    url = `upi://pay?${query.toString()}`;
  }

  const { data: linkRecord, error: insertError } = await authorized.supabase.from("payment_links").insert({
    institution_id: input.institutionId,
    student_id: input.studentId,
    fee_installment_id: input.feeInstallmentId ?? null,
    provider: input.provider,
    provider_link_id: providerLinkId,
    url,
    amount_minor: input.amountMinor,
    currency: input.currency,
    status: "pending",
    expires_at: expiresAt,
    created_by: authorized.user.id,
  }).select("id").single();
  if (insertError || !linkRecord) return NextResponse.json({ error: "The provider created a link, but ClassPing could not save it to the tenant ledger. Contact your administrator before sharing it." }, { status: 500 });
  return NextResponse.json({ id: linkRecord.id, url, provider: input.provider, status: "pending", expiresAt });
}
