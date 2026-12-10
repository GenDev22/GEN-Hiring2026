"use client";

import {
  ArrowUpRight, BarChart3, BookOpenCheck, Building2, ChevronDown, ClipboardCheck, GraduationCap,
  HelpCircle, Layers, LayoutDashboard, MessageCircle, Settings2, UsersRound, WalletCards, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/workspace-context";

export type ViewKey = "overview" | "students" | "attendance" | "batches" | "teachers" | "fees" | "whatsapp" | "academics" | "reports" | "settings";

const sections = [
  { title: "Workspace", items: [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "students", label: "Students", icon: UsersRound },
    { key: "attendance", label: "Attendance", icon: ClipboardCheck },
    { key: "academics", label: "Academics & tests", icon: BookOpenCheck },
    { key: "batches", label: "Batches & timetable", icon: Layers },
    { key: "teachers", label: "Teachers", icon: GraduationCap },
    { key: "fees", label: "Fees & payments", icon: WalletCards },
    { key: "whatsapp", label: "WhatsApp centre", icon: MessageCircle },
  ] },
  { title: "Manage", items: [
    { key: "reports", label: "Reports", icon: BarChart3 },
    { key: "settings", label: "Institution settings", icon: Settings2 },
  ] },
] satisfies Array<{ title: string; items: Array<{ key: ViewKey; label: string; icon: typeof LayoutDashboard }> }>;

export function Sidebar({ activeView, onNavigate, mobile = false, onClose }: {
  activeView: ViewKey; onNavigate: (view: ViewKey) => void; mobile?: boolean; onClose?: () => void;
}) {
  const { data, mode, role } = useWorkspace();
  const pendingMessages = data.notifications.filter((item) => item.status === "queued" || item.status === "previewed").length;
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);

  return <aside className={cn("sticky top-0 flex h-screen w-[236px] shrink-0 flex-col border-r border-line bg-surface", mobile && "relative h-full w-full border-0")} aria-label="Main navigation">
    <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-line px-6">
      <button onClick={() => onNavigate("overview")} className="flex items-center gap-2 text-left" aria-label="ClassPing overview">
        <span className="flex size-8 items-center justify-center text-[24px] font-extrabold leading-none tracking-[-.09em] text-plum">c.</span>
        <span className="text-[18px] font-bold tracking-[-.055em] text-ink">classping</span>
      </button>
      {mobile ? <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close navigation"><X size={18} /></Button> : null}
    </div>

    <div className="shrink-0 border-b border-line px-6 py-3.5">
      <button className="group flex w-full items-center gap-2 text-left" aria-label={`Current institution: ${data.institution.name}`}>
        <Building2 size={14} className="shrink-0 text-plum" />
        <span className="min-w-0 flex-1 truncate text-[9px] font-semibold uppercase tracking-[.11em] text-muted">{data.institution.name}</span>
        <ChevronDown size={13} className="shrink-0 text-muted transition group-hover:text-plum" />
      </button>
      {data.institution.city ? <p className="mt-1 truncate pl-[22px] text-[9px] text-muted">{data.institution.city}</p> : null}
    </div>

    <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-2 pt-4" aria-label="Sections">
      {sections.map((section) => <div className="mb-4" key={section.title}>
        <p className="mb-1.5 px-3 text-[9px] font-semibold uppercase tracking-[.13em] text-muted">{section.title}</p>
        <div className="space-y-0.5">
          {section.items.map(({ key, label, icon: Icon }) => {
            const active = activeView === key;
            const count = key === "whatsapp" ? pendingMessages : 0;
            return <button key={key} onClick={() => { onNavigate(key); onClose?.(); }} aria-current={active ? "page" : undefined}
              className={cn("group flex h-[39px] w-full items-center gap-2.5 rounded-[9px] px-3 text-left transition", active ? "bg-plum-light font-semibold text-plum" : "text-muted hover:bg-line hover:text-ink")}>
              <Icon size={16} strokeWidth={active ? 2.1 : 1.8} className={active ? "shrink-0 text-plum" : "shrink-0 text-muted group-hover:text-ink"} />
              <span className="min-w-0 flex-1 truncate text-[11px]">{label}</span>
              {count > 0 ? <Badge tone={active ? "plum" : "neutral"} className="px-1.5 py-1 text-[9px]">{count}</Badge> : null}
              {active ? <span className="size-1.5 shrink-0 rounded-full bg-plum" /> : null}
            </button>;
          })}
        </div>
      </div>)}
    </nav>

    <div className="shrink-0 px-3 pb-3">
      <div className="rounded-[14px] border border-line bg-surface p-3.5">
        <div className="flex items-center gap-2"><HelpCircle size={15} className="text-plum" /><span className="text-[11px] font-semibold text-ink">Need a hand?</span></div>
        <p className="mt-1.5 text-[10px] leading-4 text-muted">Chat with our support team.</p>
        <button onClick={() => { onNavigate("settings"); onClose?.(); }} className="mt-2 inline-flex items-center gap-1 rounded-full bg-plum-light px-2.5 py-1.5 text-[9px] font-semibold text-plum transition hover:bg-line">Help centre <ArrowUpRight size={11} /></button>
      </div>
      <div className="mt-3 flex items-center gap-2.5 border-t border-line px-2 pt-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-plum-light text-[9px] font-bold text-plum">SD</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[10px] font-semibold text-ink">Shree Dawange</span><span className="mt-0.5 block truncate text-[9px] text-muted">{roleLabel}{mode === "demo" ? " · Demo" : ""}</span></span>
        <ChevronDown size={13} className="shrink-0 text-muted" />
      </div>
    </div>
  </aside>;
}
