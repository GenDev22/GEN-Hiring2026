"use client";

import {
  BarChart3, BookOpenCheck, Building2, Check, ChevronDown, ClipboardCheck, GraduationCap,
  HelpCircle, Layers, LayoutDashboard, MessageCircle, Settings2, UsersRound, WalletCards, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/workspace-context";

export type ViewKey = "overview" | "students" | "attendance" | "batches" | "teachers" | "fees" | "whatsapp" | "academics" | "reports" | "settings";

const sections = [
  { title: "Workspace", items: [{ key: "overview", label: "Overview", icon: LayoutDashboard }] },
  { title: "People", items: [{ key: "students", label: "Students", icon: UsersRound }, { key: "batches", label: "Batches", icon: Layers }, { key: "teachers", label: "Teachers", icon: GraduationCap }] },
  { title: "Daily operations", items: [{ key: "attendance", label: "Attendance", icon: ClipboardCheck }, { key: "fees", label: "Fees & payments", icon: WalletCards }, { key: "whatsapp", label: "WhatsApp centre", icon: MessageCircle }] },
  { title: "Learning", items: [{ key: "academics", label: "Academics & tests", icon: BookOpenCheck }, { key: "reports", label: "Reports", icon: BarChart3 }] },
  { title: "Manage", items: [{ key: "settings", label: "Institution settings", icon: Settings2 }] },
] satisfies Array<{ title: string; items: Array<{ key: ViewKey; label: string; icon: typeof LayoutDashboard }> }>;

export function Sidebar({ activeView, onNavigate, mobile = false, onClose }: {
  activeView: ViewKey; onNavigate: (view: ViewKey) => void; mobile?: boolean; onClose?: () => void;
}) {
  const { data, mode } = useWorkspace();
  return (
    <aside className={cn("flex h-full w-[252px] shrink-0 flex-col border-r border-line bg-white", mobile && "w-full border-0")} aria-label="Main navigation">
      <div className="flex h-[72px] items-center justify-between border-b border-line px-5">
        <button onClick={() => onNavigate("overview")} className="flex items-center gap-2.5 text-left" aria-label="ClassPing overview">
          <span className="relative flex size-9 items-center justify-center rounded-xl bg-plum text-white shadow-sm">
            <MessageCircle size={19} strokeWidth={2.2} />
            <Check size={9} strokeWidth={3.5} className="absolute bottom-[8px] right-[8px]" />
          </span>
          <span>
            <span className="block text-[17px] font-extrabold tracking-[-.055em] text-ink">classping<span className="text-plum">.</span></span>
            <span className="-mt-0.5 block text-[10px] font-medium tracking-[.045em] text-[#94958e]">INSTITUTE DESK</span>
          </span>
        </button>
        {mobile ? <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close navigation"><X size={18} /></Button> : null}
      </div>

      <div className="px-3 pb-3 pt-4">
        <button className="group flex w-full items-center gap-3 rounded-xl border border-[#eeeae3] bg-[#fbfaf7] px-3 py-2.5 text-left transition hover:border-[#ddd3e2] hover:bg-[#f8f5fa]">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#eee8f1] text-plum"><Building2 size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-semibold text-ink">{data.institution.name}</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted">{data.institution.city || "Institution workspace"}</span>
          </span>
          <ChevronDown size={14} className="shrink-0 text-[#9a9b94] transition group-hover:text-plum" />
        </button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Sections">
        {sections.map((section) => (
          <div className="mb-4" key={section.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[.12em] text-[#a0a199]">{section.title}</p>
            <div className="space-y-0.5">
              {section.items.map(({ key, label, icon: Icon }) => {
                const active = activeView === key;
                const count = key === "students" ? data.students.length : key === "whatsapp" ? data.notifications.filter((n) => n.status === "queued").length : 0;
                return <button key={key} onClick={() => { onNavigate(key); onClose?.(); }} aria-current={active ? "page" : undefined}
                  className={cn("group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left transition", active ? "bg-[#f1eaf3] font-semibold text-plum" : "text-[#60635d] hover:bg-[#f7f5f0] hover:text-ink")}>
                  <Icon size={17} strokeWidth={active ? 2.2 : 1.8} className={active ? "text-plum" : "text-[#83857e] group-hover:text-ink"} />
                  <span className="flex-1 text-[12.5px]">{label}</span>
                  {count > 0 && key === "whatsapp" ? <Badge tone={active ? "plum" : "neutral"} className="px-1.5 py-1">{count}</Badge> : null}
                  {active ? <span className="h-1.5 w-1.5 rounded-full bg-plum" /> : null}
                </button>;
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 pb-3">
        <div className="mb-3 rounded-xl border border-[#e7e0e9] bg-[#faf7fb] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#5a4565]">{mode === "demo" ? "Demo workspace" : "Connected workspace"}</span>
            <Badge tone={mode === "demo" ? "plum" : "green"} className="px-1.5 py-1">{mode === "demo" ? "SAMPLE" : "LIVE"}</Badge>
          </div>
          <p className="mt-1.5 text-[11px] leading-[1.55] text-[#77717b]">{mode === "demo" ? "Explore the full ClassPing flow with sample academy data." : "Protected by your institution's Supabase policies."}</p>
        </div>
        <button onClick={() => onNavigate("settings")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#73756e] hover:bg-[#f7f5f0] hover:text-ink"><HelpCircle size={15} /> Help & support</button>
        <div className="mt-3 flex items-center gap-2.5 border-t border-line px-2 pt-3">
          <div className="flex size-8 items-center justify-center rounded-full bg-[#e7eee9] text-[10px] font-bold text-forest">AK</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold text-ink">Ananya Kulkarni</div>
            <div className="mt-0.5 text-[10px] capitalize text-[#898a83]">{mode === "demo" ? "Owner · Demo" : roleLabel()}</div>
          </div>
          <ChevronDown size={14} className="text-[#97988f]" />
        </div>
      </div>
    </aside>
  );
}

function roleLabel() {
  return "Institution owner";
}
