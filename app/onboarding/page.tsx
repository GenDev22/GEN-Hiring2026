"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Check, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [currency, setCurrency] = useState("INR");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const configured = isSupabaseConfigured();

  async function createInstitution(event: FormEvent) {
    event.preventDefault(); setError("");
    if (name.trim().length < 2) { setError("Institution name should be at least two characters."); return; }
    if (!configured) { setError("Connect Supabase and apply the database migration before creating a live institution. You can still explore the demo workspace."); return; }
    setSaving(true);
    try {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error("Supabase is not configured.");
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData.session) { router.replace("/sign-in?next=/onboarding"); return; }
      const { data: institutionId, error: createError } = await client.rpc("bootstrap_institution", { p_name: name.trim(), p_timezone: timezone, p_currency: currency, p_city: city.trim() || null });
      if (createError) throw createError;
      toast.success("Your institution is ready", { description: "You are now the institution owner." });
      router.replace("/"); router.refresh();
      void institutionId;
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create the institution. Please try again."); }
    finally { setSaving(false); }
  }

  return <main className="min-h-screen bg-canvas px-4 py-8 sm:px-6 sm:py-12"><div className="mx-auto max-w-[960px]">
    <Link href="/" className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#777971] hover:text-plum"><ArrowLeft size={14} />Back to ClassPing</Link>
    <div className="mt-6 grid grid-cols-1 overflow-hidden rounded-3xl border border-line bg-white shadow-soft lg:grid-cols-[.8fr_1.2fr]">
      <section className="relative overflow-hidden bg-[#f5f0f6] p-6 sm:p-8 lg:p-9"><span className="absolute -right-20 -top-16 size-64 rounded-full bg-[#e4d7ea]/60 blur-3xl" /><div className="relative"><span className="flex size-10 items-center justify-center rounded-xl bg-plum text-white"><MessageCircle size={19} /></span><h1 className="mt-6 text-[28px] font-bold leading-tight tracking-[-.05em]">Your institute,<br />in one clear place.</h1><p className="mt-3 max-w-xs text-[11px] leading-5 text-[#77717b]">Create a tenant-isolated workspace for the people, batches and families you manage.</p><div className="mt-8 space-y-3">{["Your data stays in your institution", "Roles protect sensitive actions", "Parents stay on WhatsApp"].map((item) => <div key={item} className="flex items-center gap-2 text-[10px] font-medium text-[#5d5461]"><span className="flex size-5 items-center justify-center rounded-full bg-white text-forest"><Check size={11} /></span>{item}</div>)}</div><div className="mt-9 flex items-center gap-2 rounded-xl border border-white bg-white/60 p-3 text-[9px] leading-4 text-[#716779]"><ShieldCheck size={15} className="shrink-0 text-plum" />Supabase Auth + Postgres RLS are the security boundary in connected workspaces.</div></div></section>
      <section className="p-6 sm:p-8 lg:p-10"><div className="mb-6"><span className="flex size-9 items-center justify-center rounded-xl bg-[#f8f6f1] text-[#73756e]"><Building2 size={17} /></span><h2 className="mt-4 text-xl font-bold tracking-[-.035em]">Set up your institution</h2><p className="mt-1.5 text-[11px] text-muted">The first authenticated member becomes the owner.</p></div>
        {error ? <div role="alert" className="mb-4 rounded-xl border border-[#f0d8d5] bg-[#fff6f5] px-3.5 py-3 text-[10px] leading-5 text-[#923d37]">{error}</div> : null}
        <form onSubmit={(event) => void createInstitution(event)} className="space-y-4"><Field label="Institution / academy name" htmlFor="onboard-name" required><Input id="onboard-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. BrightPath Academy" /></Field><Field label="City / region" htmlFor="onboard-city"><Input id="onboard-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="Pune, Maharashtra" /></Field><div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Timezone" htmlFor="onboard-timezone" required><Select id="onboard-timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)}><option value="Asia/Kolkata">Asia/Kolkata (IST)</option><option value="Asia/Dubai">Asia/Dubai (GST)</option><option value="Asia/Singapore">Asia/Singapore</option><option value="Europe/London">Europe/London</option></Select></Field><Field label="Currency" htmlFor="onboard-currency" required><Select id="onboard-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="INR">INR · Indian Rupee</option><option value="USD">USD · US Dollar</option><option value="AED">AED · UAE Dirham</option><option value="SGD">SGD · Singapore Dollar</option></Select></Field></div><Button type="submit" disabled={saving} className="mt-2 w-full">{saving ? "Creating workspace…" : "Create institution"}<ArrowRight size={15} /></Button></form>
        {!configured ? <div className="mt-5 rounded-xl border border-[#f0e4cd] bg-[#fffaf0] p-3 text-[9px] leading-5 text-[#795b32]"><strong>Live setup required.</strong> Add the Supabase values from <code>.env.example</code> and run the migration. This form will not simulate account creation.</div> : null}
        <p className="mt-5 text-center text-[9px] leading-4 text-muted">Already have a workspace? <Link href="/sign-in" className="font-semibold text-plum hover:underline">Sign in</Link></p>
      </section>
    </div>
  </div></main>;
}
