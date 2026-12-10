"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays, ChevronRight, GraduationCap, Layers, MoreHorizontal, Pencil, Plus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionHeading, Avatar } from "@/components/ui/patterns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/lib/workspace-context";
import { batchSchema } from "@/lib/validation";
import type { Batch, BatchInput } from "@/lib/types";
import type { ViewKey } from "@/components/app-shell";

export function BatchesView({ onNavigate, onOpenStudent }: { onNavigate: (view: ViewKey) => void; onOpenStudent: (id: string) => void }) {
  const { data, addBatch, updateBatch, archiveBatch } = useWorkspace();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Batch | null>(null);
  const [rosterBatch, setRosterBatch] = useState<Batch | null>(null);
  const activeBatches = data.batches.filter((batch) => batch.status === "active");
  const archivedBatches = data.batches.filter((batch) => batch.status === "archived");
  const occupiedSeats = activeBatches.reduce((sum, batch) => sum + batch.studentIds.length, 0);
  const totalSeats = activeBatches.reduce((sum, batch) => sum + batch.capacity, 0);

  function startCreate() { setEditing(null); setEditorOpen(true); }
  async function handleArchive(batch: Batch) {
    if (!window.confirm(`Archive “${batch.name}”? The student and attendance history will be kept.`)) return;
    try { await archiveBatch(batch.id); toast.success("Batch archived", { description: "History is preserved. You can still find it in the archive." }); }
    catch (error) { toast.error("Could not archive batch", { description: error instanceof Error ? error.message : "Please try again." }); }
  }

  return <div>
    <PageHeader title="Batches" description="Build a tidy roster for each course, class and schedule." eyebrow={`${activeBatches.length} active batches · ${data.teachers.length} teachers`}
      actions={<><Button variant="secondary" onClick={() => onNavigate("teachers")}><GraduationCap size={15} /> Manage teachers</Button><Button onClick={startCreate}><Plus size={16} /> Create batch</Button></>} />
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3"><Stat label="Active batches" value={String(activeBatches.length)} icon={<Layers size={16} />} /><Stat label="Students assigned" value={String(occupiedSeats)} icon={<UsersRound size={16} />} /><Stat label="Seat capacity" value={`${occupiedSeats} / ${totalSeats}`} icon={<CalendarDays size={16} />} /></div>
    <div className="mb-4 flex items-center justify-between"><SectionHeading title="Your batches" description="Teacher, schedule and student roster at a glance" className="mb-0" /><Badge tone="neutral">{activeBatches.length} active</Badge></div>
    {activeBatches.length ? <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {activeBatches.map((batch) => {
        const teacher = data.teachers.find((item) => item.id === batch.teacherId);
        const seatsPercent = Math.min(Math.round((batch.studentIds.length / Math.max(batch.capacity, 1)) * 100), 100);
        return <Card key={batch.id} className="overflow-hidden transition hover:border-[#d8cbdc]">
          <div className="flex items-start gap-3.5 px-4 pt-4 sm:px-5 sm:pt-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f1eaf3] text-plum"><Layers size={18} /></span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-[13px] font-bold">{batch.name}</h3><Badge tone="green">Active</Badge></div><p className="mt-1 truncate text-[10px] text-muted">{batch.course} · {batch.subject}</p></div>
            <div className="flex items-center gap-0.5"><button onClick={() => { setEditing(batch); setEditorOpen(true); }} className="rounded-lg p-1.5 text-[#898b84] hover:bg-[#f5f2ed] hover:text-plum" aria-label={`Edit ${batch.name}`}><Pencil size={14} /></button><button onClick={() => void handleArchive(batch)} className="rounded-lg p-1.5 text-[#898b84] hover:bg-[#f9eae8] hover:text-[#a9443d]" aria-label={`Archive ${batch.name}`}><MoreHorizontal size={15} /></button></div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#f1efe9] px-4 py-3 sm:grid-cols-2 sm:px-5">
            <div className="flex items-center gap-2.5"><Avatar name={teacher?.name ?? "Unassigned"} size="sm" /><div className="min-w-0"><p className="text-[10px] font-semibold">{teacher?.name ?? "Teacher not assigned"}</p><p className="mt-0.5 text-[9px] text-muted">{teacher?.subject ?? "Choose a teacher"}</p></div></div>
            <div className="flex items-center gap-2 text-[#60625c]"><span className="flex size-7 items-center justify-center rounded-lg bg-[#f7f5f0]"><CalendarDays size={13} /></span><span className="text-[10px]">{batch.schedule}</span></div>
          </div>
          <div className="border-t border-[#f1efe9] px-4 py-3 sm:px-5">
            <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold text-[#575a54]">Student roster</span><button onClick={() => setRosterBatch(batch)} className="inline-flex items-center gap-1 text-[10px] font-semibold text-plum hover:underline">View roster <ChevronRight size={12} /></button></div>
            <div className="flex items-center gap-2"><div className="flex flex-1 items-center gap-1.5">{batch.studentIds.slice(0, 5).map((studentId) => { const student = data.students.find((item) => item.id === studentId); return student ? <button key={studentId} onClick={() => onOpenStudent(studentId)} title={student.name}><Avatar name={student.name} size="sm" className="size-7 text-[8px] ring-2 ring-white" /></button> : null; })}{batch.studentIds.length > 5 ? <span className="flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#f3f1eb] text-[8px] font-bold text-[#73756e]">+{batch.studentIds.length - 5}</span> : null}<span className="ml-1 text-[10px] text-muted">{batch.studentIds.length} of {batch.capacity} seats</span></div><span className="text-[9px] font-semibold text-[#75776f]">{seatsPercent}%</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f1efe9]"><div className={`h-full rounded-full ${seatsPercent > 90 ? "bg-amber" : "bg-plum"}`} style={{ width: `${seatsPercent}%` }} /></div>
          </div>
        </Card>;
      })}
    </div> : <Card><EmptyState icon={Layers} title="No active batches" description="Create your first batch, assign a teacher and start building a roster." action="Create a batch" onAction={startCreate} /></Card>}

    {archivedBatches.length ? <Card className="mt-5"><div className="flex items-center justify-between px-5 py-4"><div><h3 className="text-xs font-bold">Archived batches</h3><p className="mt-1 text-[10px] text-muted">History stays available for reports and student profiles.</p></div><Badge tone="neutral">{archivedBatches.length}</Badge></div><div className="divide-y divide-[#f1efe9]">{archivedBatches.map((batch) => <div key={batch.id} className="flex items-center justify-between px-5 py-3 text-[11px]"><span className="font-medium">{batch.name}</span><span className="text-muted">{batch.studentIds.length} students · archived</span></div>)}</div></Card> : null}

    <BatchEditor key={`${editorOpen ? "open" : "closed"}:${editing?.id ?? "new"}`} open={editorOpen} batch={editing} onOpenChange={setEditorOpen} onSave={async (input) => { if (editing) await updateBatch(editing.id, input); else await addBatch(input); }} />
    <Dialog open={Boolean(rosterBatch)} onOpenChange={(open) => { if (!open) setRosterBatch(null); }}><DialogContent className="max-w-[620px]"><DialogHeader><DialogTitle>{rosterBatch?.name} roster</DialogTitle><DialogDescription>{rosterBatch?.studentIds.length ?? 0} learners enrolled · {rosterBatch?.schedule}</DialogDescription></DialogHeader><div className="max-h-[420px] overflow-y-auto rounded-xl border border-line">{rosterBatch?.studentIds.map((id) => { const student = data.students.find((item) => item.id === id); return student ? <button key={id} onClick={() => { setRosterBatch(null); onOpenStudent(id); }} className="flex w-full items-center gap-3 border-b border-[#f1efe9] px-4 py-3 text-left last:border-0 hover:bg-[#faf9f6]"><Avatar name={student.name} size="sm" /><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold">{student.name}</span><span className="mt-0.5 block text-[9px] text-muted">{student.admissionNo} · {student.grade}</span></span><span className="text-[10px] text-muted">{student.guardianPhone}</span><ChevronRight size={14} className="text-[#a0a199]" /></button> : null; })}{!rosterBatch?.studentIds.length ? <div className="p-8 text-center text-xs text-muted">No students assigned to this batch yet.</div> : null}</div></DialogContent></Dialog>
  </div>;
}

function Stat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) { return <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3.5 shadow-card"><span className="flex size-9 items-center justify-center rounded-xl bg-[#f1eaf3] text-plum">{icon}</span><span><span className="block text-[10px] font-semibold text-muted">{label}</span><span className="mt-0.5 block text-[17px] font-bold tracking-[-.03em]">{value}</span></span></div>; }

function BatchEditor({ open, batch, onOpenChange, onSave }: { open: boolean; batch: Batch | null; onOpenChange: (open: boolean) => void; onSave: (input: BatchInput) => Promise<unknown> }) {
  const { data } = useWorkspace();
  const [values, setValues] = useState<BatchInput>(() => batch
    ? { name: batch.name, course: batch.course, subject: batch.subject, teacherId: batch.teacherId, schedule: batch.schedule, capacity: batch.capacity }
    : { name: "", course: "", subject: "", teacherId: data.teachers[0]?.id ?? "", schedule: "", capacity: 18 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); const parsed = batchSchema.safeParse(values); if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]))); return; } setSaving(true); try { await onSave(parsed.data); toast.success(batch ? "Batch updated" : "Batch created"); onOpenChange(false); } catch (error) { toast.error("Could not save batch", { description: error instanceof Error ? error.message : "Please try again." }); } finally { setSaving(false); } }
  const set = (key: keyof BatchInput, value: string | number) => setValues((current) => ({ ...current, [key]: value }));
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-[600px]"><DialogHeader><DialogTitle>{batch ? "Edit batch" : "Create a batch"}</DialogTitle><DialogDescription>Set up the learning group, teacher and recurring schedule.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Batch name" htmlFor="batch-name" required error={errors.name}><Input id="batch-name" value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Maths Excellence · 9B" /></Field><Field label="Course / programme" htmlFor="batch-course" required error={errors.course}><Input id="batch-course" value={values.course} onChange={(e) => set("course", e.target.value)} placeholder="e.g. Mathematics" /></Field><Field label="Subject" htmlFor="batch-subject" required error={errors.subject}><Input id="batch-subject" value={values.subject} onChange={(e) => set("subject", e.target.value)} placeholder="e.g. Algebra" /></Field><Field label="Assigned teacher" htmlFor="batch-teacher" required error={errors.teacherId}><Select id="batch-teacher" value={values.teacherId} onChange={(e) => set("teacherId", e.target.value)}><option value="">Choose a teacher</option>{data.teachers.filter((teacher) => teacher.status === "active").map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name} · {teacher.subject}</option>)}</Select></Field><Field label="Weekly schedule" htmlFor="batch-schedule" required hint="e.g. Mon, Wed, Fri · 4:00 PM" error={errors.schedule}><Input id="batch-schedule" value={values.schedule} onChange={(e) => set("schedule", e.target.value)} placeholder="Tue, Thu · 5:30 PM" /></Field><Field label="Seat capacity" htmlFor="batch-capacity" required error={errors.capacity}><Input id="batch-capacity" type="number" min={1} max={300} value={values.capacity} onChange={(e) => set("capacity", Number(e.target.value))} /></Field></div><div className="flex justify-end gap-2 border-t border-line pt-4"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : batch ? "Save changes" : "Create batch"}</Button></div></form></DialogContent></Dialog>;
}
