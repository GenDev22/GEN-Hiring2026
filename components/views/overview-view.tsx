"use client";

import { ArrowDownRight, ArrowUpRight, ArrowRight, BellRing, BookOpenCheck, CalendarClock, CircleCheck, MessageCircle, Plus, ReceiptText, UsersRound, WalletCards, TrendingUp, ClipboardCheck } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, Metric, StatusBadge } from "@/components/ui/patterns";
import { formatDate, formatINR, dateInIndia } from "@/lib/format";
import { calculateFeeTotals } from "@/lib/domain";
import { useWorkspace } from "@/lib/workspace-context";
import type { ViewKey } from "@/components/app-shell";

export function OverviewView({ onNavigate, onOpenStudent, onOpenNotifications }: { onNavigate: (view: ViewKey) => void; onOpenStudent: (id: string) => void; onOpenNotifications: () => void }) {
  const { data } = useWorkspace();
  const today = dateInIndia();
  const todayAttendance = data.attendance.filter((record) => record.date.slice(0, 10) === today);
  const present = todayAttendance.filter((record) => record.status === "present" || record.status === "late").length;
  const attendanceRate = todayAttendance.length ? Math.round((present / todayAttendance.length) * 100) : 0;
  const activeStudents = data.students.filter((student) => student.status === "active").length;
  const collectedThisMonth = data.payments.filter((payment) => payment.status === "paid" && payment.paidAt.slice(0, 7) === today.slice(0, 7)).reduce((sum, payment) => sum + payment.amountMinor, 0);
  const { outstandingMinor } = calculateFeeTotals(data.fees);
  const dueFamilies = data.fees.filter((fee) => fee.paidMinor < fee.amountMinor).length;
  const collectionTarget = Math.max(collectedThisMonth + outstandingMinor, 1);
  const collectionPercent = Math.min(Math.round((collectedThisMonth / collectionTarget) * 100), 100);
  const chartData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - (6 - index));
    const dateKey = dateInIndia(date);
    const records = data.attendance.filter((record) => record.date.slice(0, 10) === dateKey);
    return { day: new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }).format(date), rate: records.length ? Math.round((records.filter((record) => record.status === "present" || record.status === "late").length / records.length) * 100) : 0, count: records.length };
  });
  const latestPayments = [...data.payments].filter((payment) => payment.status === "paid").sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 5);
  const upcomingTests = data.tests.filter((test) => test.status !== "published").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const pending = data.notifications.filter((item) => item.status === "queued" || item.status === "previewed").length;

  return <div>
    <div className="mb-6 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-1.5 flex items-center gap-2"><span className="eyebrow">THURSDAY, {formatDate(today).toUpperCase()}</span><span className="h-px w-8 bg-[#d8d2c9]" /><span className="text-[10px] font-medium text-[#86877f]">{data.institution.academicYear} academic year</span></div>
        <h1 className="text-[26px] font-bold tracking-[-.05em] text-ink sm:text-[32px]">Good morning, Ananya <span aria-hidden="true">☀️</span></h1>
        <p className="mt-1.5 text-[13px] text-muted">Here’s what’s happening at <span className="font-semibold text-[#555852]">{data.institution.name}</span> today.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => onNavigate("attendance")}><ClipboardCheck size={15} /> Mark attendance</Button>
        <Button onClick={() => onNavigate("students")}><Plus size={16} /> Add student</Button>
      </div>
    </div>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Active students" value={String(activeStudents)} change="This academic year" tone="plum" icon={<UsersRound size={17} />} />
      <Metric label="Present today" value={`${present} / ${todayAttendance.length || activeStudents}`} change={todayAttendance.length ? `${attendanceRate}% attendance` : "Not marked yet"} tone="green" icon={<CircleCheck size={17} />} />
      <Metric label="Collected this month" value={formatINR(collectedThisMonth, true)} change="Payments received" tone="teal" icon={<WalletCards size={17} />} />
      <Metric label="Outstanding dues" value={formatINR(outstandingMinor, true)} change={`${dueFamilies} fee ledgers`} tone="amber" icon={<ReceiptText size={17} />} />
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,.85fr)]">
      <Card className="overflow-hidden">
        <CardHeader className="pb-0"><div><CardTitle>Attendance pulse</CardTitle><p className="mt-1 text-[11px] text-muted">Student check-ins over the last 7 days</p></div><Badge tone="green"><span className="mr-1.5 size-1.5 rounded-full bg-forest" />{attendanceRate}% today</Badge></CardHeader>
        <CardContent className="px-2 pb-3 pt-4 sm:px-4">
          <div className="h-[232px] w-full" role="img" aria-label="Attendance trend chart for the last seven days">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs><linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6E4D7D" stopOpacity={0.18} /><stop offset="95%" stopColor="#6E4D7D" stopOpacity={0.015} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#efede7" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#9a9b94", fontSize: 10 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9a9b94", fontSize: 10 }} domain={[50, 100]} tickFormatter={(value) => `${value}%`} />
                <Tooltip cursor={{ stroke: "#d9d1df", strokeDasharray: "4 4" }} contentStyle={{ border: "1px solid #eae6de", borderRadius: 12, boxShadow: "0 8px 22px rgba(41,43,41,.08)", fontSize: 11 }} formatter={(value, _name, payload) => [`${value}% · ${payload.payload.count} students`, "Attendance"]} />
                <Area type="monotone" dataKey="rate" stroke="#6E4D7D" strokeWidth={2.5} fill="url(#attendanceFill)" activeDot={{ r: 4, fill: "#6E4D7D", stroke: "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-[#f1efe9] px-3 pt-3 text-[10px] text-muted"><span><span className="mr-1.5 inline-block size-2 rounded-full bg-plum" />Daily attendance rate</span><button onClick={() => onNavigate("attendance")} className="inline-flex items-center gap-1 font-semibold text-plum hover:underline">View attendance <ArrowRight size={12} /></button></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>Fee collection</CardTitle><p className="mt-1 text-[11px] text-muted">This month at a glance</p></div><button onClick={() => onNavigate("fees")} className="rounded-lg p-1.5 text-[#96978f] hover:bg-[#f6f4ef] hover:text-plum" aria-label="Open fee details"><ArrowUpRight size={16} /></button></CardHeader>
        <CardContent className="pb-5 pt-1">
          <div className="flex items-center gap-5 py-3">
            <div className="relative flex size-[118px] shrink-0 items-center justify-center">
              <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#f1eee7" strokeWidth="9" /><circle cx="50" cy="50" r="42" fill="none" stroke="#337D73" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(collectionPercent / 100) * 263.9} 263.9`} /></svg>
              <div className="absolute text-center"><div className="text-xl font-bold tracking-[-.04em] text-ink">{collectionPercent}%</div><div className="mt-0.5 text-[9px] font-medium text-muted">of billed</div></div>
            </div>
            <div className="min-w-0 flex-1 space-y-4">
              <div><div className="mb-1 flex items-center gap-1.5 text-[10px] text-muted"><span className="size-1.5 rounded-full bg-teal" />Collected</div><div className="text-[16px] font-bold tracking-[-.03em]">{formatINR(collectedThisMonth, true)}</div></div>
              <div><div className="mb-1 flex items-center gap-1.5 text-[10px] text-muted"><span className="size-1.5 rounded-full bg-[#d7c4ab]" />Still due</div><div className="text-[16px] font-bold tracking-[-.03em]">{formatINR(outstandingMinor, true)}</div></div>
            </div>
          </div>
          <div className="rounded-xl bg-[#f5f3ed] p-3"><div className="flex items-center justify-between text-[10px]"><span className="font-medium text-[#6e706a]">Open fee ledgers</span><span className="font-bold text-ink">{dueFamilies} students</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e5e1d8]"><div className="h-full rounded-full bg-teal" style={{ width: `${collectionPercent}%` }} /></div></div>
          <Button variant="secondary" className="mt-3 w-full" onClick={() => onNavigate("fees")}>Open fee overview <ArrowRight size={14} /></Button>
        </CardContent>
      </Card>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)]">
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-4"><div><CardTitle>Quick actions</CardTitle><p className="mt-1 text-[11px] text-muted">A few useful things to move forward</p></div><span className="flex size-8 items-center justify-center rounded-lg bg-[#fbf1e4] text-amber"><SparkleIcon /></span></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 pb-5 sm:grid-cols-4">
            <QuickAction label="Add a student" detail="Create a profile" icon={<UsersRound size={17} />} onClick={() => onNavigate("students")} />
            <QuickAction label="Take roll call" detail="Record attendance" icon={<ClipboardCheck size={17} />} onClick={() => onNavigate("attendance")} />
            <QuickAction label="Record payment" detail="Update a fee ledger" icon={<WalletCards size={17} />} onClick={() => onNavigate("fees")} />
            <QuickAction label="Send an update" detail="Preview a message" icon={<MessageCircleIcon />} onClick={() => onNavigate("whatsapp")} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><div><CardTitle>Recent payments</CardTitle><p className="mt-1 text-[11px] text-muted">Latest receipts recorded by your team</p></div><button onClick={() => onNavigate("fees")} className="inline-flex items-center gap-1 text-[11px] font-semibold text-plum hover:underline">All payments <ArrowRight size={13} /></button></CardHeader>
          <CardContent className="px-0 pb-1">
            {latestPayments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[450px] text-left"><thead><tr className="table-header"><th className="px-5 py-2.5">Student</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Method</th><th className="px-5 py-2.5 text-right">Amount</th></tr></thead><tbody>
              {latestPayments.map((payment) => {
                const student = data.students.find((item) => item.id === payment.studentId);
                return <tr key={payment.id} className="border-t border-[#f1efe9] hover:bg-[#fdfcf9]"><td className="px-5 py-3"><button onClick={() => student && onOpenStudent(student.id)} className="flex items-center gap-2.5 text-left"><Avatar name={student?.name ?? "Student"} size="sm" /><span><span className="block text-[11px] font-semibold text-ink">{student?.name ?? "Student"}</span><span className="mt-0.5 block text-[9px] text-muted">{student?.admissionNo}</span></span></button></td><td className="px-4 py-3 text-[10px] text-[#696b65]">{formatDate(payment.paidAt)}</td><td className="px-4 py-3"><span className="rounded-md bg-[#f6f4ef] px-2 py-1 text-[9px] font-medium text-[#666962]">{payment.method}</span></td><td className="px-5 py-3 text-right text-[11px] font-bold">{formatINR(payment.amountMinor)}</td></tr>;
              })}
            </tbody></table></div> : <div className="px-5 py-8 text-center text-xs text-muted">Payment records will appear here.</div>}
          </CardContent>
        </Card>
      </div>
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3"><div><CardTitle>Needs your attention</CardTitle><p className="mt-1 text-[11px] text-muted">Small follow-ups, all in one place</p></div><span className="flex size-8 items-center justify-center rounded-lg bg-[#fbf1e4] text-amber"><BellRing size={16} /></span></CardHeader>
          <CardContent className="space-y-2 pb-4">
            <button onClick={() => onNavigate("fees")} className="flex w-full items-center gap-3 rounded-xl border border-[#f0e8dc] bg-[#fffcf6] p-3 text-left transition hover:border-[#e3cfb6]"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f8ecdd] text-amber"><ArrowDownRight size={16} /></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold">Fees need a follow-up</span><span className="mt-0.5 block text-[10px] text-muted">{dueFamilies} installment{dueFamilies === 1 ? "" : "s"} are still open.</span></span><ArrowRight size={14} className="text-[#a7a49d]" /></button>
            <button onClick={() => { onOpenNotifications(); }} className="flex w-full items-center gap-3 rounded-xl border border-[#eae2ee] bg-[#fcf9fc] p-3 text-left transition hover:border-[#d8c7df]"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f1eaf3] text-plum"><MessageCircleIcon /></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold">Parent messages to review</span><span className="mt-0.5 block text-[10px] text-muted">{pending} message{pending === 1 ? "" : "s"} in the safe preview queue.</span></span><ArrowRight size={14} className="text-[#a7a49d]" /></button>
            <button onClick={() => onNavigate("academics")} className="flex w-full items-center gap-3 rounded-xl border border-[#e7ebe2] bg-[#fbfcf8] p-3 text-left transition hover:border-[#d5e1d0]"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e9f1e8] text-forest"><BookOpenCheck size={16} /></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold">{data.tests.filter((test) => test.status === "marks_due").length} test result{data.tests.filter((test) => test.status === "marks_due").length === 1 ? "" : "s"} to finish</span><span className="mt-0.5 block text-[10px] text-muted">Enter marks and share progress with families.</span></span><ArrowRight size={14} className="text-[#a7a49d]" /></button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><div><CardTitle>Upcoming tests</CardTitle><p className="mt-1 text-[11px] text-muted">Make time for the next milestones</p></div><CalendarClock size={17} className="text-[#92938b]" /></CardHeader>
          <CardContent className="pb-3">
            {upcomingTests.length ? <div className="divide-y divide-[#f1efe9]">{upcomingTests.map((test) => {
              const batch = data.batches.find((item) => item.id === test.batchId);
              const teacher = data.teachers.find((item) => item.id === batch?.teacherId);
              return <div key={test.id} className="flex items-center gap-3 py-3 first:pt-2"><div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-xl bg-[#f5f2ed] text-center"><span className="text-[13px] font-bold leading-none">{new Intl.DateTimeFormat("en-IN", { day: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(`${test.date}T12:00:00`))}</span><span className="mt-1 text-[8px] font-semibold uppercase text-[#898a83]">{new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${test.date}T12:00:00`))}</span></div><div className="min-w-0 flex-1"><div className="truncate text-[11px] font-semibold">{test.name}</div><div className="mt-0.5 truncate text-[10px] text-muted">{batch?.name ?? test.subject} · {teacher?.name ?? test.subject}</div></div><StatusBadge status={test.status} /></div>;
            })}</div> : <div className="py-6 text-center text-xs text-muted">No tests coming up. Add one in Academics.</div>}
            <button onClick={() => onNavigate("academics")} className="mt-1 flex w-full items-center justify-center gap-1 border-t border-[#f1efe9] pt-3 text-[10px] font-semibold text-plum hover:underline">Open academic planner <ArrowRight size={12} /></button>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>;
}

function QuickAction({ label, detail, icon, onClick }: { label: string; detail: string; icon: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className="group flex min-w-0 flex-col items-start rounded-xl border border-[#eeebe4] bg-[#fdfcf9] p-3 text-left transition hover:-translate-y-0.5 hover:border-[#d6c8dc] hover:bg-[#faf7fb]">
    <span className="flex size-8 items-center justify-center rounded-lg bg-[#f1eaf3] text-plum transition group-hover:bg-plum group-hover:text-white">{icon}</span>
    <span className="mt-2.5 text-[10px] font-bold text-ink">{label}</span><span className="mt-0.5 text-[9px] text-muted">{detail}</span>
  </button>;
}

function SparkleIcon() { return <TrendingUp size={16} />; }
function MessageCircleIcon() { return <MessageCircle size={16} />; }
