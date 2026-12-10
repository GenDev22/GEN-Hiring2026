"use client";

import { useState, type FormEvent } from "react";
import { Mail, MoreHorizontal, Phone, Plus, UserRoundCheck, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Avatar, StatusBadge } from "@/components/ui/patterns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/lib/workspace-context";
import { teacherSchema } from "@/lib/validation";
import type { Teacher, TeacherInput } from "@/lib/types";
import type { ViewKey } from "@/components/app-shell";

export function TeachersView({ onNavigate }: { onNavigate: (view: ViewKey) => void }) {
  const { data, addTeacher, updateTeacher, archiveTeacher } = useWorkspace();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const activeTeachers = data.teachers.filter((teacher) => teacher.status === "active");
  const unassigned = data.batches.filter((batch) => batch.status === "active" && !batch.teacherId).length;
  function create() { setEditing(null); setEditorOpen(true); }
  async function archive(teacher: Teacher) { if (!window.confirm(`Archive ${teacher.name}? Batch history will be preserved.`)) return; try { await archiveTeacher(teacher.id); toast.success("Teacher archived"); } catch (error) { toast.error("Could not archive teacher", { description: error instanceof Error ? error.message : "Please try again." }); } }
  return <div>
    <PageHeader title="Teachers" description="Keep your teaching team, subjects and batch assignments organized." eyebrow={`${activeTeachers.length} active educators`}
      actions={<><Button variant="secondary" onClick={() => onNavigate("batches")}><UsersRound size={15} /> View batches</Button><Button onClick={create}><Plus size={16} /> Add teacher</Button></>} />
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3"><TeacherStat label="Active teachers" value={String(activeTeachers.length)} /><TeacherStat label="Batches assigned" value={String(data.batches.filter((batch) => batch.status === "active" && batch.teacherId).length)} /><TeacherStat label="Need a teacher" value={String(unassigned)} warning={unassigned > 0} /></div>
    {activeTeachers.length ? <Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="text-sm font-bold">Teaching team</h2><p className="mt-1 text-[11px] text-muted">{activeTeachers.length} active educators in this workspace</p></div><Badge tone="teal">Team directory</Badge></div><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead><tr className="table-header"><th className="px-5 py-3">Teacher</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Assigned batches</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3 text-right">Status</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr></thead><tbody>{activeTeachers.map((teacher) => { const batches = data.batches.filter((batch) => batch.teacherId === teacher.id && batch.status === "active"); return <tr key={teacher.id} className="group border-t border-[#f1efe9] hover:bg-[#fdfcf9]"><td className="px-5 py-4"><div className="flex items-center gap-3"><Avatar name={teacher.name} /><div><p className="text-[12px] font-semibold">{teacher.name}</p><p className="mt-0.5 text-[10px] text-muted">{teacher.email}</p></div></div></td><td className="px-4 py-4"><Badge tone="plum">{teacher.subject}</Badge></td><td className="px-4 py-4"><div className="flex flex-wrap gap-1">{batches.length ? batches.map((batch) => <span key={batch.id} className="max-w-[140px] truncate rounded-md bg-[#f6f4ef] px-2 py-1 text-[9px] font-medium text-[#62645e]">{batch.name}</span>) : <span className="text-[10px] text-muted">No batches assigned</span>}</div></td><td className="px-4 py-4"><a href={`tel:${teacher.phone}`} className="flex items-center gap-1.5 text-[10px] text-[#666962] hover:text-plum"><Phone size={12} />{teacher.phone}</a><a href={`mailto:${teacher.email}`} className="mt-1 flex items-center gap-1.5 text-[10px] text-[#85877f] hover:text-plum"><Mail size={12} />Email</a></td><td className="px-4 py-4 text-right"><StatusBadge status={teacher.status} /></td><td className="px-4 py-4"><div className="flex gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100"><button onClick={() => { setEditing(teacher); setEditorOpen(true); }} aria-label={`Edit ${teacher.name}`} className="rounded-lg p-1.5 text-[#888a83] hover:bg-[#f1eaf3] hover:text-plum"><MoreHorizontal size={16} /></button><button onClick={() => void archive(teacher)} aria-label={`Archive ${teacher.name}`} className="rounded-lg p-1.5 text-[#888a83] hover:bg-[#f9eae8] hover:text-[#a9443d]"><UserRoundCheck size={15} /></button></div></td></tr>; })}</tbody></table></div><div className="border-t border-line px-5 py-3 text-[10px] text-muted">Teacher access to student and academic records is scoped by institution membership and role policies.</div></Card> : <Card><EmptyState icon={UserRoundCheck} title="No teachers yet" description="Add your educators, then assign them to one or more batches." action="Add a teacher" onAction={create} /></Card>}
    <TeacherEditor key={`${editorOpen ? "open" : "closed"}:${editing?.id ?? "new"}`} open={editorOpen} teacher={editing} onOpenChange={setEditorOpen} onSave={async (input) => { if (editing) await updateTeacher(editing.id, input); else await addTeacher(input); }} />
  </div>;
}

function TeacherStat({ label, value, warning }: { label: string; value: string; warning?: boolean }) { return <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-card"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-muted">{label}</span><span className={`size-2 rounded-full ${warning ? "bg-amber" : "bg-forest"}`} /></div><div className="mt-1.5 text-[21px] font-bold tracking-[-.04em]">{value}</div></div>; }

function TeacherEditor({ open, teacher, onOpenChange, onSave }: { open: boolean; teacher: Teacher | null; onOpenChange: (open: boolean) => void; onSave: (input: TeacherInput) => Promise<unknown> }) {
  const [values, setValues] = useState<TeacherInput>(() => teacher
    ? { name: teacher.name, email: teacher.email, phone: teacher.phone, subject: teacher.subject }
    : { name: "", email: "", phone: "+91 ", subject: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); const parsed = teacherSchema.safeParse(values); if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]))); return; } setSaving(true); try { await onSave(parsed.data); toast.success(teacher ? "Teacher updated" : "Teacher added"); onOpenChange(false); } catch (error) { toast.error("Could not save teacher", { description: error instanceof Error ? error.message : "Please try again." }); } finally { setSaving(false); } }
  const set = (key: keyof TeacherInput, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-[520px]"><DialogHeader><DialogTitle>{teacher ? "Edit teacher" : "Add a teacher"}</DialogTitle><DialogDescription>Use the teacher&apos;s institutional email and preferred contact number.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><Field label="Full name" htmlFor="teacher-name" required error={errors.name}><Input id="teacher-name" value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Ananya Rao" /></Field><Field label="Email" htmlFor="teacher-email" required error={errors.email}><Input id="teacher-email" type="email" value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="teacher@academy.in" /></Field><div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Phone" htmlFor="teacher-phone" required error={errors.phone}><Input id="teacher-phone" value={values.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" /></Field><Field label="Primary subject" htmlFor="teacher-subject" required error={errors.subject}><Input id="teacher-subject" value={values.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Mathematics" /></Field></div><div className="flex justify-end gap-2 border-t border-line pt-4"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : teacher ? "Save changes" : "Add teacher"}</Button></div></form></DialogContent></Dialog>;
}
