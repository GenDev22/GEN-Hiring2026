"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, ChevronDown, ClipboardCheck, Command, Menu, MessageCircle, Search, Sparkles, UsersRound, WalletCards } from "lucide-react";
import { Sidebar, type ViewKey } from "@/components/app-shell";
import { OverviewView } from "@/components/views/overview-view";
import { StudentsView } from "@/components/views/students-view";
import { AttendanceView } from "@/components/views/attendance-view";
import { BatchesView } from "@/components/views/batches-view";
import { TeachersView } from "@/components/views/teachers-view";
import { FeesView } from "@/components/views/fees-view";
import { WhatsAppView } from "@/components/views/whatsapp-view";
import { AcademicsView } from "@/components/views/academics-view";
import { ReportsView } from "@/components/views/reports-view";
import { SettingsView } from "@/components/views/settings-view";
import { StudentProfileDialog } from "@/components/views/student-profile-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateLong } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";

const titles: Record<ViewKey, { title: string; description: string }> = {
  overview: { title: "Overview", description: "A clear view of how your academy is doing." },
  students: { title: "Students", description: "Keep every learner and family detail in one place." },
  attendance: { title: "Attendance", description: "Take a quick roll call and follow up with families." },
  batches: { title: "Batches", description: "Organize courses, schedules and student rosters." },
  teachers: { title: "Teachers", description: "Manage your teaching team and assignments." },
  fees: { title: "Fees & payments", description: "Track collections, dues and student ledgers." },
  whatsapp: { title: "WhatsApp centre", description: "Review parent messages before anything is sent." },
  academics: { title: "Academics & tests", description: "Keep syllabus progress, tests and marks moving." },
  reports: { title: "Reports", description: "Useful summaries for attendance, fees and progress." },
  settings: { title: "Institution settings", description: "Make ClassPing work the way your institute does." },
};

export function ClassPingApp() {
  const router = useRouter();
  const { data, mode, isLoading, backendError } = useWorkspace();
  const [activeView, setActiveView] = useState<ViewKey>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const pendingCount = data.notifications.filter((item) => item.status === "queued" || item.status === "previewed").length;
  const searchResults = useMemo(() => search.trim() ? data.students.filter((student) => `${student.name} ${student.admissionNo} ${student.guardianName} ${student.guardianPhone}`.toLowerCase().includes(search.toLowerCase())).slice(0, 5) : [], [data.students, search]);

  function renderView() {
    const common = { onOpenStudent: (id: string) => setSelectedStudentId(id), onNavigate: setActiveView };
    switch (activeView) {
      case "students": return <StudentsView {...common} search={search} onSearchChange={setSearch} />;
      case "attendance": return <AttendanceView {...common} />;
      case "batches": return <BatchesView {...common} />;
      case "teachers": return <TeachersView {...common} />;
      case "fees": return <FeesView onOpenStudent={setSelectedStudentId} />;
      case "whatsapp": return <WhatsAppView {...common} />;
      case "academics": return <AcademicsView {...common} onOpenStudent={setSelectedStudentId} />;
      case "reports": return <ReportsView {...common} />;
      case "settings": return <SettingsView {...common} />;
      default: return <OverviewView {...common} onOpenNotifications={() => setNotificationsOpen(true)} />;
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="flex min-h-screen">
        <div className="hidden lg:block"><Sidebar activeView={activeView} onNavigate={setActiveView} /></div>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-line bg-[#fffefa]/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={19} /></Button>
            <div className="hidden min-w-[170px] sm:block">
              <div className="text-sm font-bold tracking-[-.02em] text-ink">{titles[activeView].title}</div>
              <div className="mt-0.5 text-[10px] text-muted">{formatDateLong(new Date())}</div>
            </div>
            <div className="relative ml-auto w-full max-w-[390px]">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#96978f]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                onKeyDown={(event) => { if (event.key === "Enter" && search.trim()) setActiveView("students"); if (event.key === "Escape") setSearch(""); }}
                placeholder="Search students, parents, batches…"
                aria-label="Search students, parents and batches"
                className="h-10 w-full rounded-xl border border-[#e8e4dc] bg-[#faf9f6] pl-9 pr-14 text-xs text-ink outline-none placeholder:text-[#a1a199] focus:border-[#cbbad2] focus:bg-white focus:ring-2 focus:ring-plum/10"
              />
              <kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md border border-[#e8e4dc] bg-white px-1.5 py-1 text-[9px] font-medium text-[#96978f] md:flex"><Command size={10} /> K</kbd>
              {searchFocused && search.trim() ? <div className="absolute left-0 right-0 top-[46px] z-50 overflow-hidden rounded-xl border border-line bg-white shadow-soft">
                {searchResults.length ? searchResults.map((student) => <button key={student.id} onMouseDown={() => { setSelectedStudentId(student.id); setSearch(""); }} className="flex w-full items-center gap-3 border-b border-[#f2f0eb] px-3.5 py-3 text-left last:border-0 hover:bg-[#faf8f4]">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f1eaf3] text-[10px] font-bold text-plum">{student.name.split(" ").map((s) => s[0]).slice(0,2).join("")}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{student.name}</span><span className="mt-0.5 block text-[10px] text-muted">{student.admissionNo} · {student.guardianName}</span></span>
                  <span className="text-[10px] text-[#9a9a93]">Open profile</span>
                </button>) : <div className="px-4 py-5 text-center text-xs text-muted">No students match “{search}”.</div>}
                {searchResults.length > 0 ? <button onMouseDown={() => setActiveView("students")} className="w-full bg-[#faf9f6] px-4 py-2.5 text-left text-[11px] font-semibold text-plum hover:bg-[#f3edf5]">View all matching students</button> : null}
              </div> : null}
            </div>
            <div className="flex items-center gap-1">
              {mode === "demo" ? <Badge tone="plum" className="mr-1 hidden sm:inline-flex">DEMO DATA</Badge> : <Badge tone="green" className="mr-1 hidden sm:inline-flex">LIVE DATA</Badge>}
              <div className="relative">
                <Button variant="ghost" size="icon" aria-label={`Notifications, ${pendingCount} pending`} onClick={() => setNotificationsOpen(true)} className="relative"><Bell size={18} />{pendingCount > 0 ? <span className="absolute right-[7px] top-[7px] size-1.5 rounded-full border border-white bg-[#bb7740]" /> : null}</Button>
              </div>
              <button onClick={() => setAccountOpen((value) => !value)} className="ml-1 flex items-center gap-2 rounded-xl p-1.5 pl-2 transition hover:bg-[#f3f1eb]" aria-expanded={accountOpen} aria-label="Account menu">
                <span className="flex size-8 items-center justify-center rounded-full bg-[#e7eee9] text-[10px] font-bold text-forest">AK</span>
                <span className="hidden text-left sm:block"><span className="block text-[11px] font-semibold leading-tight">Ananya K.</span><span className="mt-0.5 block text-[9px] text-muted">Owner</span></span>
                <ChevronDown size={13} className="hidden text-[#92938b] sm:block" />
              </button>
            </div>
            {accountOpen ? <div className="absolute right-4 top-[58px] z-50 w-48 rounded-xl border border-line bg-white p-1.5 shadow-soft">
              <button onClick={() => { setActiveView("settings"); setAccountOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-[#f7f5f0]">Institution settings</button>
              <button onClick={() => router.push("/sign-in")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-[#f7f5f0]">Sign in / switch account</button>
            </div> : null}
          </header>

          {mobileNavOpen ? <div className="fixed inset-0 z-50 flex lg:hidden">
            <button className="absolute inset-0 bg-[#22201f]/35" aria-label="Close menu" onClick={() => setMobileNavOpen(false)} />
            <div className="relative z-10 h-full w-[min(300px,86vw)] bg-white shadow-soft"><Sidebar activeView={activeView} onNavigate={setActiveView} mobile onClose={() => setMobileNavOpen(false)} /></div>
          </div> : null}

          <main className="mx-auto w-full max-w-[1480px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
            {backendError && mode === "demo" ? <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#f0dfc6] bg-[#fffaf1] px-4 py-3 text-xs text-[#79531f]">
              <Sparkles size={16} className="mt-0.5 shrink-0" /><div className="flex-1"><b>Demo workspace is ready.</b> {backendError}</div><button onClick={() => router.push("/sign-in")} className="shrink-0 font-semibold underline underline-offset-2">Set up</button>
            </div> : null}
            {mode === "demo" && !backendError ? <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#e4d9e9] bg-[#f8f3fa] px-3.5 py-2.5 text-[11px] text-[#654b70] sm:px-4">
              <Sparkles size={14} className="shrink-0" /><span><strong>Demo workspace</strong> · Sample data is clearly labelled and saved only in this browser.</span><button onClick={() => setActiveView("settings")} className="ml-auto hidden shrink-0 font-semibold underline underline-offset-2 sm:block">Explore setup</button>
            </div> : null}
            {isLoading ? <div className="space-y-5" aria-label="Loading workspace"><div className="h-10 w-64 animate-pulse rounded-lg bg-white/70" /><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}</div><div className="skeleton h-[340px] rounded-2xl" /></div> : <>{renderView()}</>}
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1.5 backdrop-blur-xl lg:hidden" aria-label="Quick navigation">
            {(["overview", "students", "attendance", "fees", "whatsapp"] as ViewKey[]).map((key) => {
              const Icon = key === "overview" ? Check : key === "students" ? UsersRound : key === "attendance" ? ClipboardCheck : key === "fees" ? WalletCards : MessageCircle;
              return <button key={key} onClick={() => setActiveView(key)} aria-current={activeView === key ? "page" : undefined} className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[9px] font-semibold ${activeView === key ? "text-plum" : "text-[#8c8e87]"}`}><Icon size={17} /><span>{key === "overview" ? "Home" : key === "whatsapp" ? "WhatsApp" : key === "attendance" ? "Roll call" : key === "fees" ? "Fees" : "Students"}</span></button>;
            })}
          </nav>
        </div>
      </div>

      <StudentProfileDialog studentId={selectedStudentId} onOpenChange={(open) => { if (!open) setSelectedStudentId(null); }} onNavigate={(view) => { setSelectedStudentId(null); setActiveView(view); }} />
      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader><DialogTitle>Notifications & follow-ups</DialogTitle><DialogDescription>Items that need a review in {data.institution.name}.</DialogDescription></DialogHeader>
          <div className="space-y-2">
            {data.notifications.slice(0, 8).map((notification) => <div key={notification.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f0eaf3] text-plum"><Bell size={15} /></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold">{notification.template}</span><Badge tone={notification.status === "sent" ? "green" : notification.status === "failed" ? "red" : "amber"}>{notification.status}</Badge></div><p className="mt-1 text-[11px] text-muted">{notification.studentName} · {notification.body}</p></div>
            </div>)}
            {!data.notifications.length ? <div className="rounded-xl bg-[#faf9f6] px-4 py-8 text-center text-xs text-muted">Nothing needs attention right now.</div> : null}
          </div>
          <div className="mt-4 flex justify-end"><Button variant="secondary" onClick={() => { setNotificationsOpen(false); setActiveView("whatsapp"); }}>Open WhatsApp centre</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
