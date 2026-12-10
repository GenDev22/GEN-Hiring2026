"use client";

import type { ReactNode } from "react";
import {
  ArrowRight, CalendarDays, CircleCheck, ClipboardCheck, Clock3,
  MessageCircle, ReceiptText, UserRoundPlus, UsersRound, WalletCards,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/patterns";
import { Badge } from "@/components/ui/badge";
import { calculateFeeTotals } from "@/lib/domain";
import { dateInIndia, formatDate, formatDateLong, formatINR } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";
import type { ViewKey } from "@/components/app-shell";

export function OverviewView({ onNavigate, onOpenStudent, onAddStudent }: {
  onNavigate: (view: ViewKey) => void;
  onOpenStudent: (id: string) => void;
  onAddStudent: () => void;
}) {
  const { data } = useWorkspace();
  const today = dateInIndia();
  const monthKey = today.slice(0, 7);
  const studentById = new Map(data.students.map((student) => [student.id, student]));
  const eligibleStudents = data.students.filter((student) => student.status !== "inactive");
  const todayAttendance = data.attendance.filter((record) => {
    if (record.date.slice(0, 10) !== today) return false;
    return studentById.get(record.studentId)?.status !== "inactive";
  });
  const presentToday = todayAttendance.filter((record) => record.status === "present" || record.status === "late").length;
  const absentToday = todayAttendance.filter((record) => record.status === "absent").length;
  const onLeaveToday = todayAttendance.filter((record) => record.status === "leave").length;
  const attendanceRate = eligibleStudents.length ? Math.round((presentToday / eligibleStudents.length) * 100) : 0;
  const activeBatches = data.batches.filter((batch) => batch.status === "active");
  const batchesAwaitingAttendance = activeBatches.filter((batch) => !todayAttendance.some((record) => record.batchId === batch.id)).length;

  const paidPayments = data.payments.filter((payment) => payment.status === "paid" && payment.amountMinor > 0);
  const paymentsToday = paidPayments.filter((payment) => payment.paidAt.slice(0, 10) === today);
  const paymentsThisMonth = paidPayments.filter((payment) => payment.paidAt.slice(0, 7) === monthKey);
  const collectedToday = paymentsToday.reduce((sum, payment) => sum + payment.amountMinor, 0);
  const collectedThisMonth = paymentsThisMonth.reduce((sum, payment) => sum + payment.amountMinor, 0);
  const feeTotals = calculateFeeTotals(data.fees);
  const monthFees = data.fees.filter((fee) => fee.dueDate.slice(0, 7) === monthKey);
  const monthlyFeeTotals = calculateFeeTotals(monthFees);
  const openFees = data.fees.filter((fee) => fee.paidMinor < fee.amountMinor);
  const studentsWithDues = new Set(openFees.map((fee) => fee.studentId)).size;
  const collectionRate = monthlyFeeTotals.billedMinor ? Math.round((monthlyFeeTotals.collectedMinor / monthlyFeeTotals.billedMinor) * 100) : 0;

  function amountForDate(date: string): number {
    return paidPayments
      .filter((payment) => payment.paidAt.slice(0, 10) === date)
      .reduce((sum, payment) => sum + payment.amountMinor, 0);
  }

  const collectionTrend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - (6 - index));
    const key = dateInIndia(date);
    return {
      day: index === 6 ? "Today" : new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }).format(date),
      amountMinor: amountForDate(key),
      date: key,
    };
  });
  const lastWeekCollection = collectionTrend.reduce((sum, day) => sum + day.amountMinor, 0);
  const previousWeekCollection = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - (13 - index));
    return amountForDate(dateInIndia(date));
  }).reduce((sum, amount) => sum + amount, 0);
  const collectionChange = previousWeekCollection
    ? `${lastWeekCollection >= previousWeekCollection ? "+" : ""}${Math.round(((lastWeekCollection - previousWeekCollection) / previousWeekCollection) * 100)}% vs last week`
    : lastWeekCollection ? "Payments this week" : "No recent payments";

  const recentPayments = [...paidPayments]
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
    .slice(0, 4);

  const gradeGroups = [
    { label: "Class 1–3", min: 1, max: 3, color: "bg-skybrand-700" },
    { label: "Class 4–6", min: 4, max: 6, color: "bg-skybrand-800" },
    { label: "Class 7–9", min: 7, max: 9, color: "bg-skybrand-400" },
    { label: "Class 10–12", min: 10, max: 12, color: "bg-skybrand-300" },
  ].map((group) => {
    const groupStudentIds = new Set(data.students.filter((student) => {
      const grade = Number.parseInt(student.grade.match(/\d+/)?.[0] ?? "0", 10);
      return grade >= group.min && grade <= group.max;
    }).map((student) => student.id));
    const groupFees = monthFees.filter((fee) => groupStudentIds.has(fee.studentId));
    const billed = groupFees.reduce((sum, fee) => sum + fee.amountMinor, 0);
    const collected = groupFees.reduce((sum, fee) => sum + Math.min(fee.amountMinor, fee.paidMinor), 0);
    return { ...group, billed, percentage: billed ? Math.min(100, Math.round((collected / billed) * 100)) : 0 };
  });

  const nextDueFee = [...openFees]
    .filter((fee) => fee.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const dueDateFees = nextDueFee ? openFees.filter((fee) => fee.dueDate === nextDueFee.dueDate) : [];
  const upcomingEvents = [
    ...data.tests
      .filter((test) => test.status === "upcoming" && test.date >= today)
      .map((test) => ({
        id: test.id,
        date: test.date,
        title: test.name,
        subtitle: `${test.subject} · ${data.batches.find((batch) => batch.id === test.batchId)?.name ?? "Batch to be confirmed"}`,
      })),
    ...data.announcements
      .filter((announcement) => announcement.status === "queued" && announcement.createdAt.slice(0, 10) > today)
      .map((announcement) => ({
        id: announcement.id,
        date: announcement.createdAt.slice(0, 10),
        title: announcement.title,
        subtitle: `Queued announcement · ${announcement.audience}`,
      })),
    ...(nextDueFee ? [{
      id: `fee-${nextDueFee.id}`,
      date: nextDueFee.dueDate,
      title: "Fee follow-up due",
      subtitle: `${dueDateFees.length} installment${dueDateFees.length === 1 ? "" : "s"} · ${formatINR(dueDateFees.reduce((sum, fee) => sum + Math.max(0, fee.amountMinor - fee.paidMinor), 0))} outstanding`,
    }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);

  const newThisMonth = data.students.filter((student) => student.joinedOn.slice(0, 7) === monthKey).length;
  const totalStudentNote = newThisMonth ? `${newThisMonth} new this month` : "Current institute roster";

  return <div className="pb-2">
    <div className="mb-3 flex items-center justify-between gap-3">
      <div><h2 className="text-[16px] font-semibold tracking-[-.03em] text-ink">Today at a glance</h2><p className="mt-0.5 text-[10px] text-muted">{formatDateLong(today)} · Your institute, at a glance.</p></div>
      <Badge tone="neutral" className="border border-line bg-neutral-light px-3 py-1.5 text-[10px]">Today</Badge>
    </div>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricTile label="Total students" value={String(data.students.length)} note={totalStudentNote} tone="plum" icon={<UsersRound size={17} />} />
      <MetricTile label="Present today" value={todayAttendance.length ? `${attendanceRate}%` : "—"} note={todayAttendance.length ? `${presentToday} of ${eligibleStudents.length} students` : "No roll call yet"} tone="green" icon={<CircleCheck size={17} />} />
      <MetricTile label="Fees collected" value={formatINR(collectedToday)} note={`${paymentsToday.length} receipt${paymentsToday.length === 1 ? "" : "s"} today`} tone="teal" icon={<WalletCards size={17} />} />
      <MetricTile label="Fees outstanding" value={formatINR(feeTotals.outstandingMinor)} note={studentsWithDues ? `${studentsWithDues} students to follow up` : "No open balances"} tone="amber" icon={<ReceiptText size={17} />} />
    </div>

    <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.42fr)_minmax(360px,.95fr)]">
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="pb-0">
          <div><CardTitle>Fee collection</CardTitle><p className="mt-1 text-[10px] text-muted">Payments received over the last 7 days</p></div>
          <Badge tone={!lastWeekCollection && !previousWeekCollection ? "neutral" : lastWeekCollection >= previousWeekCollection ? "green" : "amber"}>{collectionChange}</Badge>
        </CardHeader>
        <CardContent className="pb-4 pt-3">
          <div className="px-1"><div className="text-[24px] font-bold tracking-[-.045em] text-ink sm:text-[26px]">{formatINR(collectedThisMonth)}</div><p className="mt-0.5 text-[10px] text-muted">Collected this month</p></div>
          <div className="mt-2 h-[166px] w-full" role="img" aria-label="Fee collections over the last seven days">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collectionTrend} margin={{ top: 8, right: 8, left: 2, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#98d5ee" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#0f5e83", fontSize: 9 }} dy={7} />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "rgba(23, 134, 180, .1)" }}
                  contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #98d5ee", borderRadius: 10, color: "#04202e", boxShadow: "0 10px 28px rgba(4,32,46,.12)", fontSize: 11 }}
                  formatter={(value) => [formatINR(Number(value)), "Collected"]}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.date ? formatDate(payload[0].payload.date, { year: "numeric" }) : label}
                />
                <Bar dataKey="amountMinor" radius={[7, 7, 2, 2]} maxBarSize={44}>
                  {collectionTrend.map((day, index) => <Cell key={day.date} fill={index === collectionTrend.length - 1 ? "#1786b4" : "#98d5ee"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="pb-0">
          <div><CardTitle>Attendance today</CardTitle><p className="mt-1 text-[10px] text-muted">A quick pulse across your classes</p></div>
          <Badge tone="teal">{activeBatches.length} active batches</Badge>
        </CardHeader>
        <CardContent className="pb-4 pt-4">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <div className="relative size-[116px] shrink-0" role="img" aria-label={`${attendanceRate}% attendance today`}>
              <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#e1f2fa" strokeWidth="10" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#0f5e83" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(attendanceRate / 100) * 263.9} 263.9`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-[21px] font-bold tracking-[-.05em] text-ink">{todayAttendance.length ? `${attendanceRate}%` : "—"}</span><span className="mt-0.5 text-[9px] text-muted">present</span></div>
            </div>
            <div className="w-full min-w-0 flex-1 space-y-3">
              <AttendanceLine label="Present" count={presentToday} tone="green" />
              <AttendanceLine label="Absent" count={absentToday} tone="red" />
              <AttendanceLine label="On leave" count={onLeaveToday} tone="amber" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-[9px] text-muted">{batchesAwaitingAttendance ? `${batchesAwaitingAttendance} ${batchesAwaitingAttendance === 1 ? "batch" : "batches"} still need attendance` : "All active batches have checked in"}</p>
            <button onClick={() => onNavigate("attendance")} className="inline-flex shrink-0 items-center gap-1 text-[9px] font-semibold text-plum hover:underline">Open roll call <ArrowRight size={12} /></button>
          </div>
        </CardContent>
      </Card>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.42fr)_minmax(360px,.95fr)]">
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="pb-3">
          <div><CardTitle>Recent fee payments</CardTitle><p className="mt-1 text-[10px] text-muted">The latest receipts in your ledger</p></div>
          <button onClick={() => onNavigate("fees")} className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-plum hover:underline">View all <ArrowRight size={12} /></button>
        </CardHeader>
        <CardContent className="space-y-0 pb-2">
          {recentPayments.length ? recentPayments.map((payment, index) => {
            const student = studentById.get(payment.studentId);
            return <div key={payment.id} className={`flex items-center gap-3 py-2.5 ${index ? "border-t border-line" : ""}`}>
              <button onClick={() => student && onOpenStudent(student.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open ${student?.name ?? "student"} profile`}>
                <Avatar name={student?.name ?? "Student"} size="md" className="!size-[34px] !text-[9px] !bg-skybrand-100 !text-skybrand-800" />
                <span className="min-w-0"><span className="block truncate text-[11px] font-semibold text-ink">{student?.name ?? "Student"}</span><span className="mt-0.5 block truncate text-[9px] text-muted">{student?.grade ?? "Student"} · {formatDate(payment.paidAt)}</span></span>
              </button>
              <span className="hidden rounded-full bg-plum-light px-2 py-1 text-[9px] font-semibold text-plum sm:inline-flex">{payment.method}</span>
              <span className="w-[76px] shrink-0 text-right text-[11px] font-semibold text-ink">{formatINR(payment.amountMinor)}</span>
            </div>;
          }) : <div className="py-8 text-center text-[11px] text-muted">Payment receipts will appear here.</div>}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="pb-0">
          <div><CardTitle>Fees due this month</CardTitle><p className="mt-1 text-[10px] text-muted">Collection progress by class group</p></div>
          <Badge tone="green">{collectionRate}% collected</Badge>
        </CardHeader>
        <CardContent className="pb-4 pt-3">
          <div className="flex items-baseline justify-between gap-3"><p className="text-[24px] font-bold tracking-[-.045em] text-ink">{formatINR(monthlyFeeTotals.outstandingMinor)}</p><span className="text-[9px] text-muted">outstanding</span></div>
          <div className="mt-4 space-y-3.5">
            {gradeGroups.map((group) => <div key={group.label}>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[9px]"><span className="text-muted">{group.label}</span><span className="font-semibold text-ink">{group.billed ? `${group.percentage}%` : "—"}</span></div>
              <div className="h-[7px] overflow-hidden rounded-full bg-skybrand-100"><div className={`h-full rounded-full ${group.color}`} style={{ width: `${group.percentage}%` }} /></div>
            </div>)}
          </div>
          <button onClick={() => onNavigate("fees")} className="mt-4 inline-flex items-center gap-1 border-t border-line pt-3 text-[9px] font-semibold text-plum hover:underline">Open fee ledger <ArrowRight size={12} /></button>
        </CardContent>
      </Card>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.42fr)_minmax(360px,.95fr)]">
      <Card className="min-w-0">
        <CardHeader className="pb-3"><div><CardTitle>Quick actions</CardTitle><p className="mt-1 text-[10px] text-muted">The everyday tasks, one tap away</p></div></CardHeader>
        <CardContent className="grid grid-cols-2 gap-2.5 pb-4 sm:grid-cols-4">
          <ActionTile icon={<UserRoundPlus size={16} />} title="Add student" tone="plum" onClick={onAddStudent} />
          <ActionTile icon={<ClipboardCheck size={16} />} title="Mark attendance" tone="green" onClick={() => onNavigate("attendance")} />
          <ActionTile icon={<WalletCards size={16} />} title="Collect fees" tone="amber" onClick={() => onNavigate("fees")} />
          <ActionTile icon={<MessageCircle size={16} />} title="Send WhatsApp" tone="teal" onClick={() => onNavigate("whatsapp")} />
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="pb-2"><div><CardTitle>Coming up</CardTitle><p className="mt-1 text-[10px] text-muted">Upcoming institute milestones</p></div><button onClick={() => onNavigate("academics")} className="inline-flex shrink-0 items-center gap-1 text-[9px] font-semibold text-plum hover:underline">View calendar <ArrowRight size={12} /></button></CardHeader>
        <CardContent className="pb-3">
          {upcomingEvents.length ? <div className="divide-y divide-line">{upcomingEvents.map((event) => <div key={event.id} className="flex items-center gap-3 py-2.5 first:pt-2">
            <div className="flex size-[38px] shrink-0 flex-col items-center justify-center rounded-[9px] bg-plum-light text-center"><span className="text-[12px] font-bold leading-none text-plum">{new Intl.DateTimeFormat("en-IN", { day: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(`${event.date}T12:00:00`))}</span><span className="mt-1 text-[8px] font-semibold uppercase text-muted">{new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${event.date}T12:00:00`))}</span></div>
            <div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold text-ink">{event.title}</p><p className="mt-0.5 truncate text-[9px] text-muted">{event.subtitle}</p></div>
            <CalendarDays size={14} className="shrink-0 text-muted" />
          </div>)}</div> : <div className="flex flex-col items-center py-7 text-center"><span className="flex size-9 items-center justify-center rounded-xl bg-skybrand-100 text-muted"><Clock3 size={16} /></span><p className="mt-2 text-[10px] font-semibold">Nothing scheduled yet</p><p className="mt-1 text-[9px] text-muted">Tests and fee reminders will appear here.</p></div>}
        </CardContent>
      </Card>
    </div>

    <p className="mt-4 pb-1 text-[9px] text-muted">ClassPing · Simple tools for better-run institutions.</p>
  </div>;
}

function MetricTile({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: ReactNode; tone: "plum" | "green" | "teal" | "amber" }) {
  const tones = {
    plum: "bg-skybrand-100 text-skybrand-800",
    green: "bg-skybrand-300 text-skybrand-950",
    teal: "bg-skybrand-400 text-skybrand-950",
    amber: "bg-skybrand-800 text-white",
  };
  const noteTones = { plum: "text-plum", green: "text-forest", teal: "text-teal", amber: "text-amber" };
  return <div className="app-card h-[116px] min-w-0 p-4 transition hover:-translate-y-0.5 hover:shadow-soft">
    <div className="flex h-[34px] items-center gap-3"><span className={`flex size-[34px] shrink-0 items-center justify-center rounded-[9px] ${tones[tone]}`}>{icon}</span><p className="truncate text-[10px] font-medium text-muted">{label}</p></div>
    <p className="mt-2 text-[23px] font-bold leading-[29px] tracking-[-.045em] text-ink sm:text-[24px]">{value}</p>
    <p className={`mt-0.5 truncate text-[9px] font-medium leading-[11px] ${noteTones[tone]}`}>{note}</p>
  </div>;
}

function AttendanceLine({ label, count, tone }: { label: string; count: number; tone: "green" | "red" | "amber" }) {
  const colors = { green: "bg-skybrand-800", red: "bg-skybrand-950", amber: "bg-skybrand-400" };
  return <div className="flex items-center gap-2 text-[10px]"><span className={`size-[7px] shrink-0 rounded-full ${colors[tone]}`} /><span className="flex-1 text-muted">{label}</span><span className="font-semibold text-ink">{count}</span></div>;
}

function ActionTile({ icon, title, tone, onClick }: { icon: ReactNode; title: string; tone: "plum" | "green" | "amber" | "teal"; onClick: () => void }) {
  const tones = {
    plum: "bg-skybrand-100 text-skybrand-800",
    green: "bg-skybrand-300 text-skybrand-950",
    amber: "bg-skybrand-800 text-white",
    teal: "bg-skybrand-900 text-white",
  };
  return <button onClick={onClick} className="group flex min-h-[92px] flex-col items-start justify-between rounded-[11px] border border-line bg-surface p-3 text-left transition hover:-translate-y-0.5 hover:border-skybrand-700 hover:bg-skybrand-100">
    <span className={`flex size-8 items-center justify-center rounded-[9px] ${tones[tone]} transition group-hover:scale-105`}>{icon}</span>
    <span className="truncate text-[10px] font-semibold text-ink">{title}</span>
  </button>;
}
