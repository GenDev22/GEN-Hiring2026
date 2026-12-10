"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, CheckCheck, ClipboardCheck, Clock3, MessageCircle, RotateCcw, Save, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Avatar } from "@/components/ui/patterns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/lib/workspace-context";
import { dateInIndia, formatDate } from "@/lib/format";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/types";
import type { ViewKey } from "@/components/app-shell";

const statuses: Array<{ value: AttendanceStatus; short: string; label: string; icon: React.ReactNode; active: string; inactive: string }> = [
  { value: "present", short: "P", label: "Present", icon: <Check size={12} />, active: "border-[#b8d7c7] bg-[#e8f2ed] text-forest", inactive: "text-[#74766f] hover:bg-[#eef5f0]" },
  { value: "absent", short: "A", label: "Absent", icon: <X size={12} />, active: "border-[#edc8c3] bg-[#f9eae8] text-[#a9443d]", inactive: "text-[#74766f] hover:bg-[#fbf0ee]" },
  { value: "late", short: "L", label: "Late", icon: <Clock3 size={12} />, active: "border-[#ecd4b1] bg-[#fbf1e4] text-amber", inactive: "text-[#74766f] hover:bg-[#fcf5eb]" },
  { value: "leave", short: "LV", label: "Leave", icon: <CalendarDays size={12} />, active: "border-[#c2deda] bg-[#e8f2f0] text-teal", inactive: "text-[#74766f] hover:bg-[#eff7f5]" },
];

export function AttendanceView({ onNavigate }: { onNavigate: (view: ViewKey) => void }) {
  const { data, markAttendance, queueNotification } = useWorkspace();
  const today = dateInIndia();
  const activeBatches = data.batches.filter((batch) => batch.status === "active");
  const initialBatchId = activeBatches[0]?.id ?? "";
  const [requestedBatchId, setRequestedBatchId] = useState(initialBatchId);
  const batchId = activeBatches.some((item) => item.id === requestedBatchId) ? requestedBatchId : initialBatchId;
  const [date, setDate] = useState(today);
  const attendanceScope = `${batchId}:${date}`;
  const [draftState, setDraftState] = useState(() => ({
    scope: attendanceScope,
    values: draftFromRecords(data.attendance, batchId, date),
  }));
  if (draftState.scope !== attendanceScope) {
    setDraftState({ scope: attendanceScope, values: draftFromRecords(data.attendance, batchId, date) });
  }
  const draft = draftState.values;
  const [saving, setSaving] = useState(false);
  const [sendingAlerts, setSendingAlerts] = useState(false);
  const batch = activeBatches.find((item) => item.id === batchId);
  const roster = useMemo(() => data.students.filter((student) => student.batchId === batchId && student.status !== "inactive").sort((a, b) => a.name.localeCompare(b.name)), [batchId, data.students]);
  const recorded = useMemo(() => data.attendance.filter((item) => item.batchId === batchId && item.date.slice(0, 10) === date), [batchId, data.attendance, date]);

  const counts = statuses.map((item) => ({ ...item, count: Object.values(draft).filter((status) => status === item.value).length }));
  const unmarked = roster.filter((student) => !draft[student.id]).length;
  const unsaved = Object.entries(draft).some(([studentId, status]) => recorded.find((record) => record.studentId === studentId)?.status !== status);
  const absenceCount = Object.values(draft).filter((status) => status === "absent" || status === "late").length;

  function markAll(status: AttendanceStatus) {
    setDraftState((current) => ({ ...current, values: Object.fromEntries(roster.map((student) => [student.id, status])) }));
  }
  function changeStatus(studentId: string, status: AttendanceStatus) {
    setDraftState((current) => ({ ...current, values: { ...current.values, [studentId]: status } }));
  }

  async function saveRollCall() {
    if (!batchId) return;
    setSaving(true);
    const records: AttendanceRecord[] = Object.entries(draft).map(([studentId, status]) => ({
      id: `attendance-${batchId}-${studentId}-${date}`, studentId, batchId, date, status, markedAt: new Date().toISOString(),
    }));
    try { await markAttendance(records); toast.success("Attendance saved", { description: `${records.length} student records for ${batch?.name} on ${formatDate(date)}.` }); }
    catch (error) { toast.error("Attendance could not be saved", { description: error instanceof Error ? error.message : "Please try again." }); }
    finally { setSaving(false); }
  }

  async function createParentPreviews() {
    const absentStudents = roster.filter((student) => draft[student.id] === "absent" || draft[student.id] === "late");
    if (!absentStudents.length) { toast.info("No absence or late alerts to prepare."); return; }
    setSendingAlerts(true);
    try {
      for (const student of absentStudents) {
        const late = draft[student.id] === "late";
        const template = data.templates.find((item) => item.id === (late ? "template-late" : "template-absent")) ?? data.templates.find((item) => item.category === "attendance");
        const message = (template?.body ?? "Hello {{parent_name}}, attendance update for {{student_name}} on {{date}}.")
          .replaceAll("{{parent_name}}", student.guardianName || "parent")
          .replaceAll("{{student_name}}", student.name)
          .replaceAll("{{batch_name}}", batch?.name ?? "class")
          .replaceAll("{{time}}", "today")
          .replaceAll("{{date}}", formatDate(date));
        await queueNotification({ studentId: student.id, studentName: student.guardianName || "Parent", phone: student.guardianPhone, template: late ? "Late arrival" : "Absence alert", body: message });
      }
      toast.success(`${absentStudents.length} parent alert preview${absentStudents.length === 1 ? "" : "s"} prepared`, { description: "No WhatsApp messages were sent. Review them in WhatsApp centre." });
    } catch (error) { toast.error("Could not prepare all alerts", { description: error instanceof Error ? error.message : "Please try again." }); }
    finally { setSendingAlerts(false); }
  }

  return <div>
    <PageHeader title="Attendance" description="A fast roll call for every class, with family follow-ups ready when you need them." eyebrow="DAILY OPERATIONS"
      actions={<Button variant="secondary" onClick={() => onNavigate("whatsapp")}><MessageCircle size={15} /> WhatsApp centre</Button>} />
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{counts.map((item) => <div key={item.value} className="rounded-xl border border-line bg-white p-3 shadow-card"><div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">{item.icon}{item.label}</div><div className="mt-1.5 text-[20px] font-bold tracking-[-.04em]">{item.count}</div></div>)}</div>
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div><label htmlFor="attendance-batch" className="mb-1 block text-[9px] font-bold uppercase tracking-[.09em] text-[#898a83]">Class / batch</label><select id="attendance-batch" value={batchId} onChange={(event) => setRequestedBatchId(event.target.value)} className="h-9 max-w-[280px] rounded-lg border border-line bg-white px-3 text-[11px] font-semibold outline-none focus:border-plum">{activeBatches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div>
          <div><label htmlFor="attendance-date" className="mb-1 block text-[9px] font-bold uppercase tracking-[.09em] text-[#898a83]">Date</label><input id="attendance-date" type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} className="h-9 rounded-lg border border-line bg-white px-3 text-[11px] outline-none focus:border-plum" /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Button variant="secondary" size="sm" onClick={() => markAll("present")}><CheckCheck size={14} /> Mark all present</Button><Button variant="ghost" size="sm" onClick={() => setDraftState((current) => ({ ...current, values: draftFromRecords(recorded, batchId, date) }))}><RotateCcw size={14} /> Reset edits</Button></div>
      </div>
      {!batchId || !roster.length ? <EmptyState icon={ClipboardCheck} title="No students in this batch" description="Assign students to an active batch before taking attendance." action="View batches" onAction={() => onNavigate("batches")} /> : <>
        <div className="flex flex-col gap-2 border-b border-[#f1efe9] bg-[#fcfbf8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div className="flex items-center gap-2 text-[10px] text-muted"><span className="flex size-7 items-center justify-center rounded-lg bg-[#f1eaf3] text-plum"><UsersRound size={14} /></span><span><strong className="text-ink">{roster.length} students</strong> · {batch?.schedule} · {formatDate(date)}</span></div><div className="flex items-center gap-2"><span className={`text-[10px] font-semibold ${unmarked ? "text-amber" : "text-forest"}`}>{unmarked ? `${unmarked} not marked` : "Everyone marked"}</span><Badge tone={unsaved ? "amber" : "green"}>{unsaved ? "Unsaved changes" : "Saved"}</Badge></div></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="table-header"><th className="px-5 py-3">Student</th><th className="px-4 py-3">Admission no.</th><th className="px-4 py-3">Parent contact</th><th className="px-4 py-3">Attendance status</th><th className="px-5 py-3 text-right">Quick mark</th></tr></thead><tbody>{roster.map((student) => { const selected = draft[student.id]; return <tr key={student.id} className="border-t border-[#f1efe9] hover:bg-[#fdfcf9]"><td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={student.name} size="sm" /><span><span className="block text-[11px] font-semibold">{student.name}</span><span className="mt-0.5 block text-[9px] text-muted">{student.grade}</span></span></div></td><td className="px-4 py-3 text-[10px] text-[#62645e]">{student.admissionNo}</td><td className="px-4 py-3"><span className="block text-[10px] font-medium">{student.guardianName}</span><span className="mt-0.5 block text-[9px] text-muted">{student.guardianPhone}</span></td><td className="px-4 py-3">{selected ? <Badge tone={selected === "present" ? "green" : selected === "absent" ? "red" : selected === "late" ? "amber" : "teal"}>{selected.charAt(0).toUpperCase() + selected.slice(1)}</Badge> : <span className="inline-flex items-center gap-1.5 text-[10px] text-[#a17439]"><span className="size-1.5 rounded-full bg-[#d5a45b]" />Not marked</span>}</td><td className="px-5 py-3"><div className="flex justify-end gap-1"><div className="inline-flex rounded-lg border border-[#eae6de] bg-white p-0.5" role="group" aria-label={`Mark attendance for ${student.name}`}>{statuses.map((item) => <button key={item.value} onClick={() => changeStatus(student.id, item.value)} aria-pressed={selected === item.value} aria-label={`${student.name}: ${item.label}`} title={item.label} className={`flex h-7 min-w-7 items-center justify-center gap-1 rounded-md border px-1.5 text-[9px] font-bold transition ${selected === item.value ? item.active : `border-transparent ${item.inactive}`}`}>{item.icon}<span className="hidden sm:inline">{item.short}</span></button>)}</div></div></td></tr>; })}</tbody></table></div>
        <div className="flex flex-col gap-3 border-t border-line bg-[#fcfbf8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"><p className="flex items-start gap-1.5 text-[10px] leading-4 text-muted"><AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber" />Saving updates the unique student · batch · date record. You can revise it later.</p><div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" size="sm" disabled={!absenceCount || sendingAlerts} onClick={() => void createParentPreviews()}><MessageCircle size={14} />{sendingAlerts ? "Preparing…" : `Prepare ${absenceCount} parent alert${absenceCount === 1 ? "" : "s"}`}</Button><Button size="sm" disabled={!Object.keys(draft).length || saving} onClick={() => void saveRollCall()}><Save size={14} />{saving ? "Saving…" : "Save attendance"}</Button></div></div>
      </>}
    </Card>
    <p className="mt-3 text-[10px] text-muted">Tip: choose a batch and date, mark everyone present, then update any absences, late arrivals or approved leave.</p>
  </div>;
}

function draftFromRecords(records: AttendanceRecord[], batchId: string, date: string): Record<string, AttendanceStatus> {
  return Object.fromEntries(records
    .filter((record) => record.batchId === batchId && record.date.slice(0, 10) === date)
    .map((record) => [record.studentId, record.status]));
}
