"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight, BookOpenCheck, CalendarDays, ClipboardCheck, Mail, MessageCircle, Phone, ReceiptText, UserRound, WalletCards } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, StatusBadge } from "@/components/ui/patterns";
import { useWorkspace } from "@/lib/workspace-context";
import { formatDate, formatINR } from "@/lib/format";
import { calculateFeeTotals } from "@/lib/domain";
import type { ViewKey } from "@/components/app-shell";

export function StudentProfileDialog({ studentId, onOpenChange, onNavigate }: { studentId: string | null; onOpenChange: (open: boolean) => void; onNavigate: (view: ViewKey) => void }) {
  const { data } = useWorkspace();
  const [tab, setTab] = useState("overview");
  const student = data.students.find((item) => item.id === studentId);
  const batch = student ? data.batches.find((item) => item.id === student.batchId) : undefined;
  const teacher = data.teachers.find((item) => item.id === batch?.teacherId);
  const attendance = data.attendance.filter((record) => record.studentId === studentId).sort((a, b) => b.date.localeCompare(a.date));
  const fees = data.fees.filter((fee) => fee.studentId === studentId).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const payments = data.payments.filter((payment) => payment.studentId === studentId).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const tests = data.tests.filter((test) => data.marks.some((mark) => mark.testId === test.id && mark.studentId === studentId));
  const history = data.notifications.filter((notice) => notice.studentId === studentId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const attendanceRate = attendance.length ? Math.round((attendance.filter((record) => record.status === "present" || record.status === "late").length / attendance.length) * 100) : 0;
  const outstanding = calculateFeeTotals(fees).outstandingMinor;

  return <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
    {student ? <DialogContent className="max-w-[850px] overflow-hidden p-0">
      <div className="bg-[linear-gradient(120deg,#f7f3f8_0%,#fbfaf7_72%)] px-5 pb-5 pt-6 sm:px-7">
        <DialogHeader className="mb-0">
          <div className="flex items-start gap-4">
            <Avatar name={student.name} size="lg" className="size-[58px] text-base ring-4 ring-white" />
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><DialogTitle className="text-[21px]">{student.name}</DialogTitle><StatusBadge status={student.status} /></div><DialogDescription className="mt-1">{student.admissionNo} · {student.grade} · Joined {formatDate(student.joinedOn, { year: "numeric" })}</DialogDescription><div className="mt-3 flex flex-wrap items-center gap-2"><Badge tone="plum">{batch?.name ?? "No batch assigned"}</Badge>{teacher ? <span className="text-[10px] text-muted">with {teacher.name}</span> : null}</div></div>
          </div>
        </DialogHeader>
        <div className="mt-5 grid grid-cols-3 gap-2"><ProfileMetric label="Attendance" value={`${attendanceRate}%`} icon={<ClipboardCheck size={14} />} /><ProfileMetric label="Open fees" value={formatINR(outstanding, true)} icon={<WalletCards size={14} />} /><ProfileMetric label="Tests taken" value={String(tests.length)} icon={<BookOpenCheck size={14} />} /></div>
      </div>
      <div className="border-b border-line px-5 sm:px-7"><div className="flex gap-5 overflow-x-auto">{["overview", "attendance", "fees", "messages"].map((item) => <button key={item} onClick={() => setTab(item)} className={`relative shrink-0 py-3 text-[11px] font-semibold capitalize ${tab === item ? "text-plum" : "text-[#777971] hover:text-ink"}`}>{item}{tab === item ? <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-plum" /> : null}</button>)}</div></div>
      <div className="max-h-[min(60dvh,560px)] overflow-y-auto px-5 py-5 sm:px-7">
        {tab === "overview" ? <div className="grid grid-cols-1 gap-5 md:grid-cols-[1.1fr_.9fr]">
          <div className="space-y-4">
            <section className="rounded-xl border border-line p-4"><h3 className="text-xs font-bold">Parent / guardian</h3><div className="mt-3 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-lg bg-[#f2f0eb] text-[#666963]"><UserRound size={16} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{student.guardianName}</p><a href={`tel:${student.guardianPhone}`} className="mt-1.5 flex items-center gap-1.5 text-[10px] text-muted hover:text-plum"><Phone size={12} />{student.guardianPhone}</a>{student.guardianEmail ? <a href={`mailto:${student.guardianEmail}`} className="mt-1 flex items-center gap-1.5 text-[10px] text-muted hover:text-plum"><Mail size={12} />{student.guardianEmail}</a> : null}</div><Badge tone="teal">Primary contact</Badge></div></section>
            <section className="rounded-xl border border-line p-4"><h3 className="text-xs font-bold">Learning group</h3><div className="mt-3 flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-lg bg-[#f1eaf3] text-plum"><BookOpenCheck size={16} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{batch?.course ?? "Not enrolled in a batch"}</p><p className="mt-1 text-[10px] text-muted">{batch?.schedule ?? "Add a batch assignment"}</p></div><span className="text-right"><span className="block text-[10px] font-semibold">{batch?.studentIds.length ?? 0}/{batch?.capacity ?? 0}</span><span className="block text-[9px] text-muted">seats</span></span></div></section>
          </div>
          <div className="space-y-4">
            <section className="rounded-xl border border-line p-4"><h3 className="text-xs font-bold">Fee ledger</h3>{fees.length ? <div className="mt-3 space-y-2">{fees.slice(0, 3).map((fee) => <div key={fee.id} className="flex items-center justify-between gap-3 border-t border-[#f1efe9] pt-2.5 first:border-0 first:pt-0"><div><p className="text-[10px] font-semibold">{fee.installment}</p><p className="mt-0.5 text-[9px] text-muted">Due {formatDate(fee.dueDate)}</p></div><div className="text-right"><StatusBadge status={fee.status} /><p className="mt-1 text-[9px] text-muted">{formatINR(fee.paidMinor)} / {formatINR(fee.amountMinor)}</p></div></div>)}</div> : <p className="mt-3 text-[10px] text-muted">No fee installments are linked to this profile.</p>}</section>
            <section className="rounded-xl border border-line p-4"><h3 className="text-xs font-bold">Latest progress</h3>{tests.length ? tests.slice(0, 3).map((test) => { const mark = data.marks.find((item) => item.testId === test.id && item.studentId === student.id); return <div key={test.id} className="mt-3 flex items-center justify-between gap-2 border-t border-[#f1efe9] pt-2.5 first:border-0 first:pt-0"><div><p className="text-[10px] font-semibold">{test.name}</p><p className="mt-0.5 text-[9px] text-muted">{test.subject}</p></div><span className="text-xs font-bold text-forest">{mark?.score ?? "—"}<span className="ml-1 text-[9px] font-medium text-muted">/ {test.totalMarks}</span></span></div>; }) : <p className="mt-3 text-[10px] text-muted">Marks will appear here after the first test.</p>}</section>
          </div>
        </div> : null}
        {tab === "attendance" ? <div className="space-y-4"><div className="grid grid-cols-3 gap-2"><ProfileMetric label="Marked days" value={String(attendance.length)} icon={<CalendarDays size={14} />} /><ProfileMetric label="Present / late" value={String(attendance.filter((item) => item.status === "present" || item.status === "late").length)} icon={<ClipboardCheck size={14} />} /><ProfileMetric label="Attendance rate" value={`${attendanceRate}%`} icon={<ArrowUpRight size={14} />} /></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left"><thead><tr className="table-header"><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Batch</th><th className="px-4 py-2.5 text-right">Status</th></tr></thead><tbody>{attendance.slice(0, 20).map((record) => <tr key={record.id} className="border-t border-[#f1efe9]"><td className="px-4 py-2.5 text-[10px]">{formatDate(record.date)}</td><td className="px-4 py-2.5 text-[10px] text-muted">{data.batches.find((item) => item.id === record.batchId)?.name ?? "—"}</td><td className="px-4 py-2.5 text-right"><StatusBadge status={record.status} /></td></tr>)}</tbody></table></div></div> : null}
        {tab === "fees" ? <div><div className="mb-4 flex items-center justify-between rounded-xl bg-[#f8f6f1] p-4"><div><p className="text-[10px] font-medium text-muted">Outstanding balance</p><p className="mt-1 text-xl font-bold tracking-[-.04em]">{formatINR(outstanding)}</p></div><Button size="sm" onClick={() => { onOpenChange(false); onNavigate("fees"); }}><ReceiptText size={14} />Open fees</Button></div><div className="space-y-2">{fees.map((fee) => <div key={fee.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3"><div><div className="text-[11px] font-semibold">{fee.installment}</div><div className="mt-1 text-[10px] text-muted">Due {formatDate(fee.dueDate)} · {formatINR(fee.paidMinor)} paid</div></div><div className="text-right"><StatusBadge status={fee.status} /><div className="mt-1 text-[10px] font-semibold">{formatINR(fee.amountMinor - fee.paidMinor)} left</div></div></div>)}{!fees.length ? <p className="py-8 text-center text-xs text-muted">No fee ledger yet.</p> : null}</div>{payments.length ? <section className="mt-4 rounded-xl border border-line p-4"><h3 className="text-xs font-bold">Recent payment receipts</h3><div className="mt-3 space-y-2">{payments.slice(0, 5).map((payment) => <div key={payment.id} className="flex items-center justify-between gap-3 border-t border-[#f1efe9] pt-2.5 first:border-0 first:pt-0"><div><p className="text-[10px] font-semibold">{payment.reference}</p><p className="mt-0.5 text-[9px] text-muted">{formatDate(payment.paidAt)} · {payment.method}</p></div><div className="text-right"><StatusBadge status={payment.status === "paid" ? "paid" : payment.status === "failed" ? "failed" : "queued"} /><p className="mt-1 text-[9px] font-semibold">{formatINR(payment.amountMinor)}</p></div></div>)}</div></section> : null}</div> : null}
        {tab === "messages" ? <div className="space-y-2">{history.map((notice) => <div key={notice.id} className="rounded-xl border border-line p-3"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-lg bg-[#e8f2f0] text-teal"><MessageCircle size={14} /></span><div><p className="text-[10px] font-semibold">{notice.template}</p><p className="mt-0.5 text-[9px] text-muted">{formatDate(notice.createdAt)} · WhatsApp</p></div></div><StatusBadge status={notice.status} /></div><p className="mt-2 border-t border-[#f1efe9] pt-2 text-[10px] leading-5 text-[#686a64]">{notice.body}</p></div>)}{!history.length ? <div className="rounded-xl bg-[#faf9f6] px-4 py-8 text-center"><p className="text-xs font-semibold">No communication history yet</p><p className="mt-1 text-[10px] text-muted">Parent updates and delivery outcomes will show here.</p></div> : null}</div> : null}
      </div>
    </DialogContent> : null}
  </Dialog>;
}

function ProfileMetric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="rounded-xl border border-line bg-white p-3"><div className="flex items-center gap-1.5 text-[9px] font-medium text-muted">{icon}{label}</div><div className="mt-1.5 text-sm font-bold tracking-[-.02em]">{value}</div></div>;
}
