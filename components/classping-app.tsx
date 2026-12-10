"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, ClipboardCheck, Command, LayoutDashboard, Menu, MessageCircle, Plus, Search, Sparkles, UsersRound, WalletCards } from "lucide-react";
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
  const [startStudentAdd, setStartStudentAdd] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const pendingCount = data.notifications.filter((item) => item.status === "queued" || item.status === "previewed").length;
  const searchResults = useMemo(() => search.trim() ? data.students.filter((student) => `${student.name} ${student.admissionNo} ${student.guardianName} ${student.guardianPhone}`.toLowerCase().includes(search.toLowerCase())).slice(0, 5) : [], [data.students, search]);
  const handleAddStudent = () => { setStartStudentAdd(true); setActiveView("students"); };
  const handleAutoOpenAddHandled = () => setStartStudentAdd(false);

  function renderView() {
    const common = { onOpenStudent: (id: string) => setSelectedStudentId(id), onNavigate: setActiveView };
    switch (activeView) {
      case "students": return <StudentsView {...common} search={search} onSearchChange={setSearch} autoOpenAdd={startStudentAdd} onAutoOpenAddHandled={handleAutoOpenAddHandled} />;
      case "attendance": return <AttendanceView {...common} />;
      case "batches": return <BatchesView {...common} />;
      case "teachers": return <TeachersView {...common} />;
      case "fees": return <FeesView onOpenStudent={setSelectedStudentId} />;
      case "whatsapp": return <WhatsAppView {...common} />;
      case "academics": return <AcademicsView {...common} onOpenStudent={setSelectedStudentId} />;
      case "reports": return <ReportsView {...common} />;
      case "settings": return <SettingsView {...common} />;
      default: return <OverviewView {...common} onAddStudent={handleAddStudent} />;
    }
  }

  return (
    <div className={`min-h-screen bg-canvas text-ink ${activeView === "overview" ? "dashboard-palette" : ""}`}>
      <div className="flex min-h-screen">
        <div className="hidden lg:block"><Sidebar activeView={activeView} onNavigate={setActiveView} /></div>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-line bg-surface px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={19} /></Button>
            <div className="hidden min-w-[250px] sm:block">
              {activeView === "overview" ? <><p className="text-[9px] font-semibold uppercase tracking-[.12em] text-muted">{data.institution.city ? `${data.institution.name} · ${data.institution.city}` : data.institution.name}</p><h1 className="mt-0.5 text-[15px] font-semibold tracking-[-.025em] text-ink">Good morning, Shree</h1></> : <><h1 className="text-[15px] font-semibold tracking-[-.025em] text-ink">{titles[activeView].title}</h1><p className="mt-0.5 text-[9px] text-muted">{titles[activeView].description}</p></>}
            </div>
            <div className="relative ml-auto w-full max-w-[390px]">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                onKeyDown={(event) => { if (event.key === "Enter" && search.trim()) setActiveView("students"); if (event.key === "Escape") setSearch(""); }}
                placeholder="Search anything"
                aria-label="Search students, parents and batches"
                className="h-10 w-full rounded-[10px] border border-line bg-surface pl-9 pr-14 text-xs text-ink outline-none placeholder:text-muted focus:border-plum focus:ring-2 focus:ring-plum/10"
              />
              <kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-1 text-[9px] font-medium text-muted md:flex"><Command size={10} /> K</kbd>
              {searchFocused && search.trim() ? <div className="absolute left-0 right-0 top-[46px] z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                {searchResults.length ? searchResults.map((student) => <button key={student.id} onMouseDown={() => { setSelectedStudentId(student.id); setSearch(""); }} className="flex w-full items-center gap-3 border-b border-line px-3.5 py-3 text-left last:border-0 hover:bg-line">
                  <span className="flex size-8 items-center justify-center rounded-full bg-plum-light text-[10px] font-bold text-plum">{student.name.split(" ").map((s) => s[0]).slice(0,2).join("")}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{student.name}</span><span className="mt-0.5 block text-[10px] text-muted">{student.admissionNo} · {student.guardianName}</span></span>
                  <span className="text-[10px] text-muted">Open profile</span>
                </button>) : <div className="px-4 py-5 text-center text-xs text-muted">No students match “{search}”.</div>}
                {searchResults.length > 0 ? <button onMouseDown={() => setActiveView("students")} className="w-full bg-line px-4 py-2.5 text-left text-[11px] font-semibold text-plum hover:bg-plum-light">View all matching students</button> : null}
              </div> : null}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="hidden items-center gap-1 rounded-full bg-plum-light px-2.5 py-1.5 text-[9px] font-semibold text-plum sm:inline-flex"><span className={`size-1.5 rounded-full ${mode === "demo" ? "bg-skybrand-700" : "bg-skybrand-800"}`} />{mode === "demo" ? "DEMO" : "LIVE"}</span>
              <Button variant="ghost" size="icon" aria-label={`Notifications, ${pendingCount} pending`} onClick={() => setNotificationsOpen(true)} className="relative"><Bell size={17} />{pendingCount > 0 ? <span className="absolute right-[7px] top-[7px] size-1.5 rounded-full border border-surface bg-skybrand-900" /> : null}</Button>
              <Button onClick={handleAddStudent} aria-label="Add a student" className="ml-1 h-[36px] gap-1.5 rounded-[9px] bg-plum px-3 text-[10px] font-semibold text-button-primary shadow-none hover:bg-plum-dark"><Plus size={14} /><span className="hidden sm:inline">Student</span></Button>
              <button onClick={() => setAccountOpen((value) => !value)} className="ml-1 flex items-center gap-2 rounded-xl p-1.5 pl-2 transition hover:bg-line" aria-expanded={accountOpen} aria-label="Account menu">
                <span className="flex size-8 items-center justify-center rounded-full bg-plum-light text-[10px] font-bold text-plum">SD</span>
                <span className="hidden text-left sm:block"><span className="block text-[10px] font-semibold leading-tight">Shree Dawange</span><span className="mt-0.5 block text-[9px] text-muted">Owner</span></span>
                <ChevronDown size={13} className="hidden text-muted sm:block" />
              </button>
            </div>
            {accountOpen ? <div className="absolute right-4 top-[58px] z-50 w-48 rounded-xl border border-line bg-surface p-1.5 shadow-soft">
              <button onClick={() => { setActiveView("settings"); setAccountOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-line">Institution settings</button>
              <button onClick={() => router.push("/sign-in")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-line">Sign in / switch account</button>
            </div> : null}
          </header>

          {mobileNavOpen ? <div className="fixed inset-0 z-50 flex lg:hidden">
            <button className="absolute inset-0 bg-[#22201f]/35" aria-label="Close menu" onClick={() => setMobileNavOpen(false)} />
            <div className="relative z-10 h-full w-[min(300px,86vw)] bg-surface shadow-soft"><Sidebar activeView={activeView} onNavigate={setActiveView} mobile onClose={() => setMobileNavOpen(false)} /></div>
          </div> : null}

          <main className="mx-auto w-full max-w-[1480px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
            {backendError && mode === "demo" ? <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#f0dfc6] bg-[#fffaf1] px-4 py-3 text-xs text-[#79531f]">
              <Sparkles size={16} className="mt-0.5 shrink-0" /><div className="flex-1"><b>Demo workspace is ready.</b> {backendError}</div><button onClick={() => router.push("/sign-in")} className="shrink-0 font-semibold underline underline-offset-2">Set up</button>
            </div> : null}
            {mode === "demo" && !backendError && activeView !== "overview" ? <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#e4d9e9] bg-[#f8f3fa] px-3.5 py-2.5 text-[11px] text-[#654b70] sm:px-4">
              <Sparkles size={14} className="shrink-0" /><span><strong>Demo workspace</strong> · Sample data is clearly labelled and saved only in this browser.</span><button onClick={() => setActiveView("settings")} className="ml-auto hidden shrink-0 font-semibold underline underline-offset-2 sm:block">Explore setup</button>
            </div> : null}
            {isLoading ? <div className="space-y-5" aria-label="Loading workspace"><div className="h-10 w-64 animate-pulse rounded-lg bg-line" /><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}</div><div className="skeleton h-[340px] rounded-2xl" /></div> : <>{renderView()}</>}
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1.5 backdrop-blur-xl lg:hidden" aria-label="Quick navigation">
            {(["overview", "students", "attendance", "fees", "whatsapp"] as ViewKey[]).map((key) => {
              const Icon = key === "overview" ? LayoutDashboard : key === "students" ? UsersRound : key === "attendance" ? ClipboardCheck : key === "fees" ? WalletCards : MessageCircle;
              return <button key={key} onClick={() => setActiveView(key)} aria-current={activeView === key ? "page" : undefined} className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[9px] font-semibold ${activeView === key ? "text-plum" : "text-muted"}`}><Icon size={17} /><span>{key === "overview" ? "Home" : key === "whatsapp" ? "WhatsApp" : key === "attendance" ? "Roll call" : key === "fees" ? "Fees" : "Students"}</span></button>;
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
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-plum-light text-plum"><Bell size={15} /></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold">{notification.template}</span><Badge tone={notification.status === "sent" ? "green" : notification.status === "failed" ? "red" : "amber"}>{notification.status}</Badge></div><p className="mt-1 text-[11px] text-muted">{notification.studentName} · {notification.body}</p></div>
            </div>)}
            {!data.notifications.length ? <div className="rounded-xl bg-line px-4 py-8 text-center text-xs text-muted">Nothing needs attention right now.</div> : null}
          </div>
          <div className="mt-4 flex justify-end"><Button variant="secondary" onClick={() => { setNotificationsOpen(false); setActiveView("whatsapp"); }}>Open WhatsApp centre</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
