"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const supabaseReady = isSupabaseConfigured();

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!supabaseReady) { setError("Supabase isn't configured yet. Continue to the clearly labelled demo workspace or add your project values to .env.local."); return; }
    if (!email.trim() || !password) { setError("Enter your email and password to sign in."); return; }
    setLoading(true);
    try {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error("Supabase is not configured.");
      const { error: authError } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      const destination = new URLSearchParams(window.location.search).get("next") || "/";
      router.replace(destination);
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "We couldn't sign you in. Check your details and try again."); }
    finally { setLoading(false); }
  }

  return <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(420px,.84fr)]">
    <section className="relative hidden overflow-hidden bg-[#f7f4ed] p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
      <div className="absolute -left-20 top-28 size-[370px] rounded-full bg-[#e9ddec]/55 blur-3xl" /><div className="absolute -bottom-20 right-0 size-[330px] rounded-full bg-[#dcebe5]/65 blur-3xl" />
      <Link href="/" className="relative z-10 inline-flex items-center gap-2.5"><span className="flex size-10 items-center justify-center rounded-xl bg-plum text-white"><MessageCircle size={20} /></span><span className="text-[18px] font-extrabold tracking-[-.06em]">classping<span className="text-plum">.</span></span></Link>
      <div className="relative z-10 max-w-[560px]"><span className="rounded-full border border-[#ddd2e2] bg-white/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-plum">Made for tuition & coaching</span><h1 className="mt-6 text-[44px] font-bold leading-[1.08] tracking-[-.055em] text-ink xl:text-[56px]">One simple dashboard.<br /><span className="text-plum">Parents stay on WhatsApp.</span></h1><p className="mt-5 max-w-lg text-[15px] leading-7 text-[#70726b]">Attendance, student profiles, fees and family updates — organized for the way Indian institutes already work.</p><div className="mt-8 grid grid-cols-3 gap-3"><div className="rounded-xl border border-white/80 bg-white/75 p-3"><p className="text-lg font-bold">01</p><p className="mt-1 text-[9px] font-medium text-muted">Students & batches</p></div><div className="rounded-xl border border-white/80 bg-white/75 p-3"><p className="text-lg font-bold">02</p><p className="mt-1 text-[9px] font-medium text-muted">Attendance & fees</p></div><div className="rounded-xl border border-white/80 bg-white/75 p-3"><p className="text-lg font-bold">03</p><p className="mt-1 text-[9px] font-medium text-muted">Parent updates</p></div></div></div>
      <p className="relative z-10 text-[10px] text-[#8a8b83]">Built for calm, clear institute operations · ClassPing © 2026</p>
    </section>
    <section className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
      <div className="mx-auto w-full max-w-[410px]">
        <Link href="/" className="mb-9 inline-flex items-center gap-2 text-[11px] font-semibold text-[#777971] hover:text-plum lg:hidden"><ArrowLeft size={14} />Back to demo workspace</Link>
        <div className="mb-7"><span className="flex size-11 items-center justify-center rounded-xl bg-[#f1eaf3] text-plum"><LockKeyhole size={19} /></span><h2 className="mt-5 text-[25px] font-bold tracking-[-.045em]">Welcome back</h2><p className="mt-1.5 text-[12px] text-muted">Sign in to your institution workspace.</p></div>
        {error ? <div role="alert" className="mb-4 rounded-xl border border-[#f0d8d5] bg-[#fff6f5] px-3.5 py-3 text-[11px] leading-5 text-[#923d37]">{error}</div> : null}
        <form onSubmit={signIn} className="space-y-4"><Field label="Work email" htmlFor="signin-email" required><Input id="signin-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@academy.in" /></Field><Field label="Password" htmlFor="signin-password" required><div className="relative"><Input id="signin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="pr-11" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#92938b] hover:bg-[#f3f1eb]">{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></Field><Button type="submit" disabled={loading} className="w-full">{loading ? "Signing in…" : "Sign in"}<ArrowRight size={15} /></Button></form>
        <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-line" /><span className="text-[9px] font-medium uppercase tracking-[.12em] text-[#a0a199]">or</span><span className="h-px flex-1 bg-line" /></div>
        <Link href="/" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white text-[11px] font-semibold text-ink transition hover:bg-[#faf9f6]"><MessageCircle size={15} className="text-plum" />Explore the sample workspace</Link>
        <p className="mt-3 text-center text-[9px] text-muted">No account needed. Demo changes stay in this browser and are labelled.</p>
        <div className="mt-8 rounded-xl bg-[#f8f6f1] p-3.5"><p className="text-[10px] font-semibold">New to ClassPing?</p><p className="mt-1 text-[9px] leading-4 text-muted">Create your institution workspace with Supabase authentication and tenant-isolated storage.</p><Link href="/onboarding" className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-plum hover:underline">Set up an institution <ArrowRight size={12} /></Link></div>
        {!supabaseReady ? <p className="mt-5 text-center text-[9px] leading-4 text-[#8e9088]">Authentication requires your own Supabase URL and publishable key. Sign-in is not simulated.</p> : null}
      </div>
    </section>
  </main>;
}
