"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Archive, ArrowDownToLine, ArrowRight, ChevronLeft, ChevronRight, CircleHelp, FileSpreadsheet, Filter, Pencil, Plus, Search, Upload, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionHeading, StatusBadge, Avatar } from "@/components/ui/patterns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { analyzeImportRows, downloadStudentTemplate, readStudentFile, STUDENT_IMPORT_FIELDS, suggestColumnMapping, type ColumnMapping, type ImportRowResult } from "@/lib/csv-import";
import { studentSchema } from "@/lib/validation";
import { formatDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";
import type { Student, StudentInput } from "@/lib/types";

const PAGE_SIZE = 8;

export function StudentsView({ onOpenStudent, search, onSearchChange, autoOpenAdd = false, onAutoOpenAddHandled }: { onOpenStudent: (id: string) => void; onNavigate: (view: "overview" | "students" | "attendance" | "batches" | "teachers" | "fees" | "whatsapp" | "academics" | "reports" | "settings") => void; search: string; onSearchChange: (value: string) => void; autoOpenAdd?: boolean; onAutoOpenAddHandled?: () => void }) {
  const { data, addStudent, updateStudent, archiveStudent } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const filteredStudents = useMemo(() => data.students.filter((student) => {
    const matchesSearch = !search.trim() || `${student.name} ${student.admissionNo} ${student.guardianName} ${student.guardianPhone}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || student.status === statusFilter;
    const matchesBatch = batchFilter === "all" || student.batchId === batchFilter;
    return matchesSearch && matchesStatus && matchesBatch;
  }), [data.students, search, statusFilter, batchFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const shown = filteredStudents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function openAdd() { setEditingStudent(null); setEditorOpen(true); }
  function openEdit(student: Student) { setEditingStudent(student); setEditorOpen(true); }
  async function handleArchive(student: Student) {
    if (!window.confirm(`Archive ${student.name}? Their history stays available in reports.`)) return;
    try { await archiveStudent(student.id); toast.success("Student archived", { description: `${student.name} is no longer in the active directory.` }); }
    catch (error) { toast.error("Could not archive student", { description: error instanceof Error ? error.message : "Please try again." }); }
  }

  return <div>
    <PageHeader title="Students" description="Your student directory, family contacts and academic details." eyebrow={`${data.students.length} students · ${data.batches.length} active batches`}
      actions={<><Button variant="secondary" onClick={() => setImportOpen(true)}><Upload size={15} /> Import students</Button><Button onClick={openAdd}><Plus size={16} /> Add student</Button></>} />

    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MiniStat label="Active learners" value={String(data.students.filter((s) => s.status === "active").length)} tone="plum" />
      <MiniStat label="On leave" value={String(data.students.filter((s) => s.status === "on_leave").length)} tone="amber" />
      <MiniStat label="With open fees" value={String(new Set(data.fees.filter((fee) => fee.paidMinor < fee.amountMinor).map((fee) => fee.studentId)).size)} tone="teal" />
      <MiniStat label="Parent contacts" value={String(data.students.filter((s) => s.guardianPhone).length)} tone="green" />
    </div>

    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <SectionHeading title="All students" description={`${filteredStudents.length} ${filteredStudents.length === 1 ? "record" : "records"} found`} className="mb-0" />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:flex-none"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96978f]" /><input value={search} onChange={(event) => { onSearchChange(event.target.value); setPage(1); }} className="h-9 w-full rounded-lg border border-line bg-[#fbfaf7] pl-8 pr-3 text-xs outline-none placeholder:text-[#9b9b96] focus:border-plum focus:ring-2 focus:ring-plum/10 sm:w-[215px]" placeholder="Find a student…" aria-label="Filter students" /></div>
          <div className="relative"><Filter size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#92938b]" /><select value={batchFilter} onChange={(event) => { setBatchFilter(event.target.value); setPage(1); }} className="h-9 appearance-none rounded-lg border border-line bg-white pl-8 pr-7 text-[11px] font-medium text-[#62645e] outline-none focus:border-plum"><option value="all">All batches</option>{data.batches.filter((batch) => batch.status === "active").map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select></div>
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className="h-9 rounded-lg border border-line bg-white px-2.5 text-[11px] font-medium text-[#62645e] outline-none focus:border-plum" aria-label="Filter by student status"><option value="all">All status</option><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></select>
        </div>
      </div>
      {shown.length ? <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left"><thead><tr className="table-header"><th className="px-5 py-3">Student</th><th className="px-4 py-3">Batch / class</th><th className="px-4 py-3">Parent / guardian</th><th className="px-4 py-3">Fee status</th><th className="px-4 py-3">Joined</th><th className="px-5 py-3 text-right">Status</th><th className="w-12 px-3 py-3"><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {shown.map((student) => {
          const batch = data.batches.find((item) => item.id === student.batchId);
          const fee = data.fees.find((item) => item.studentId === student.id && item.paidMinor < item.amountMinor);
          const studentAttendance = data.attendance.filter((record) => record.studentId === student.id).slice(0, 30);
          const attended = studentAttendance.length ? Math.round((studentAttendance.filter((record) => record.status === "present" || record.status === "late").length / studentAttendance.length) * 100) : 0;
          return <tr key={student.id} className="group border-t border-[#f1efe9] transition hover:bg-[#fdfcf9]">
            <td className="px-5 py-3.5"><button onClick={() => onOpenStudent(student.id)} className="flex items-center gap-3 text-left"><Avatar name={student.name} /><span className="min-w-0"><span className="block max-w-[190px] truncate text-[12px] font-semibold text-ink group-hover:text-plum">{student.name}</span><span className="mt-0.5 block text-[10px] text-muted">{student.admissionNo} · {student.grade}</span></span></button></td>
            <td className="px-4 py-3.5"><div className="max-w-[180px] truncate text-[11px] font-medium text-[#4c4f49]">{batch?.name ?? "Not assigned"}</div><div className="mt-1 flex items-center gap-1 text-[9px] text-muted"><span className="size-1.5 rounded-full bg-teal" />{attended}% attendance</div></td>
            <td className="px-4 py-3.5"><div className="text-[11px] font-medium text-[#4c4f49]">{student.guardianName}</div><a href={`tel:${student.guardianPhone}`} className="mt-1 block text-[10px] text-[#85877f] hover:text-plum">{student.guardianPhone}</a></td>
            <td className="px-4 py-3.5">{fee ? <div><StatusBadge status={fee.status} /><div className="mt-1 text-[9px] text-muted">{formatDate(fee.dueDate)} · {formatCurrencyShort(fee.amountMinor - fee.paidMinor)}</div></div> : <div><StatusBadge status="paid" /><div className="mt-1 text-[9px] text-muted">No open installment</div></div>}</td>
            <td className="px-4 py-3.5 text-[10px] text-[#6e706a]">{formatDate(student.joinedOn, { year: "numeric" })}</td>
            <td className="px-5 py-3.5 text-right"><StatusBadge status={student.status} /></td>
            <td className="px-3 py-3.5"><div className="flex items-center justify-end gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100"><button onClick={() => openEdit(student)} aria-label={`Edit ${student.name}`} className="rounded-lg p-1.5 text-[#888a83] hover:bg-[#f1eaf3] hover:text-plum"><Pencil size={14} /></button><button onClick={() => void handleArchive(student)} aria-label={`Archive ${student.name}`} className="rounded-lg p-1.5 text-[#888a83] hover:bg-[#f9eae8] hover:text-[#a9443d]"><Archive size={14} /></button></div></td>
          </tr>;
        })}
      </tbody></table></div> : <EmptyState icon={UsersRound} title={search ? "No matching students" : "No students yet"} description={search ? "Try another name, admission number or parent contact." : "Add a learner or import your existing student list to get started."} action={search ? undefined : "Add a student"} onAction={search ? undefined : openAdd} />}
      {filteredStudents.length > 0 ? <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"><p className="text-[10px] text-muted">Showing <span className="font-semibold text-ink">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredStudents.length)}</span> of <span className="font-semibold text-ink">{filteredStudents.length}</span> students</p><div className="flex items-center gap-2"><Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={13} />Previous</Button><span className="px-1 text-[10px] text-muted">Page {page} of {pageCount}</span><Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next<ChevronRight size={13} /></Button></div></div> : null}
    </Card>

    <StudentEditor key={`${editorOpen || autoOpenAdd ? "open" : "closed"}:${autoOpenAdd ? "new" : editingStudent?.id ?? "new"}`} open={editorOpen || autoOpenAdd} student={autoOpenAdd ? null : editingStudent} onOpenChange={(open) => { setEditorOpen(open); if (!open) onAutoOpenAddHandled?.(); }} onSave={async (input) => { const student = autoOpenAdd ? null : editingStudent; if (student) await updateStudent(student.id, input); else await addStudent(input); }} />
    <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
  </div>;
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: "plum" | "amber" | "teal" | "green" }) {
  const colors = { plum: "bg-[#f1eaf3] text-plum", amber: "bg-[#fbf1e4] text-amber", teal: "bg-[#e8f2f0] text-teal", green: "bg-[#e8f2ed] text-forest" };
  return <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-card"><p className="text-[10px] font-semibold text-muted">{label}</p><p className="mt-1.5 flex items-center gap-2 text-[20px] font-bold tracking-[-.04em]">{value}<span className={`size-1.5 rounded-full ${colors[tone]}`} /></p></div>;
}

function StudentEditor({ open, student, onOpenChange, onSave }: { open: boolean; student: Student | null; onOpenChange: (open: boolean) => void; onSave: (input: StudentInput) => Promise<unknown> }) {
  const { data } = useWorkspace();
  const [values, setValues] = useState<StudentInput>(() => student
    ? { name: student.name, admissionNo: student.admissionNo, grade: student.grade, batchId: student.batchId || data.batches[0]?.id || "", guardianName: student.guardianName, guardianPhone: student.guardianPhone, guardianEmail: student.guardianEmail, email: student.email, status: student.status }
    : { ...emptyStudent(), batchId: data.batches[0]?.id ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = studentSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const result = await onSave({ ...parsed.data, status: values.status ?? "active" });
      void result;
      toast.success(student ? "Student profile updated" : "Student added", { description: `${values.name} is now in your student directory.` });
      onOpenChange(false);
    } catch (error) {
      toast.error("Could not save student", { description: error instanceof Error ? error.message : "Please try again." });
    } finally { setSaving(false); }
  }
  const set = (key: keyof StudentInput, value: string) => setValues((current) => ({ ...current, [key]: value } as StudentInput));

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-[640px]"><DialogHeader><DialogTitle>{student ? "Edit student profile" : "Add a student"}</DialogTitle><DialogDescription>Student and guardian details stay within your institution workspace.</DialogDescription></DialogHeader>
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Student full name" htmlFor="student-name" required error={errors.name}><Input id="student-name" value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Aanya Mehta" /></Field>
        <Field label="Admission number" htmlFor="student-admission" required error={errors.admissionNo}><Input id="student-admission" value={values.admissionNo} onChange={(e) => set("admissionNo", e.target.value)} placeholder="e.g. CP2601" /></Field>
        <Field label="Grade / class" htmlFor="student-grade" required error={errors.grade}><Input id="student-grade" value={values.grade} onChange={(e) => set("grade", e.target.value)} placeholder="e.g. Grade 10" /></Field>
        <Field label="Batch" htmlFor="student-batch" required error={errors.batchId}><Select id="student-batch" value={values.batchId} onChange={(e) => set("batchId", e.target.value)}><option value="">Choose a batch</option>{data.batches.filter((batch) => batch.status === "active").map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select></Field>
        <Field label="Parent / guardian name" htmlFor="guardian-name" required error={errors.guardianName}><Input id="guardian-name" value={values.guardianName} onChange={(e) => set("guardianName", e.target.value)} placeholder="e.g. Sonal Mehta" /></Field>
        <Field label="Parent phone" htmlFor="guardian-phone" required hint="Include +91 for international formatting." error={errors.guardianPhone}><Input id="guardian-phone" value={values.guardianPhone} onChange={(e) => set("guardianPhone", e.target.value)} placeholder="+91 98765 43210" /></Field>
        <Field label="Parent email" htmlFor="guardian-email" error={errors.guardianEmail}><Input id="guardian-email" type="email" value={values.guardianEmail ?? ""} onChange={(e) => set("guardianEmail", e.target.value)} placeholder="parent@example.in" /></Field>
        <Field label="Student email" htmlFor="student-email" error={errors.email}><Input id="student-email" type="email" value={values.email ?? ""} onChange={(e) => set("email", e.target.value)} placeholder="student@example.in" /></Field>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between"><div className="flex items-center gap-1.5 text-[10px] text-muted"><CircleHelp size={13} />Required fields are marked with an asterisk.</div><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : student ? "Save changes" : "Add student"}</Button></div></div>
    </form>
  </DialogContent></Dialog>;
}

function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data, addStudent } = useWorkspace();
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<"upload" | "mapping" | "preview" | "summary">("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [results, setResults] = useState<ImportRowResult[]>([]);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState({ imported: 0, skipped: 0 });
  const validRows = results.filter((result) => result.input && !result.duplicate);
  const invalidRows = results.filter((result) => !result.input);

  function reset() {
    setStage("upload"); setFileName(""); setHeaders([]); setRows([]); setMapping({}); setResults([]); setSummary({ imported: 0, skipped: 0 });
  }
  function handleOpenChange(nextOpen: boolean) { if (!nextOpen) reset(); onOpenChange(nextOpen); }
  async function loadFile(file?: File) {
    if (!file) return;
    setReading(true);
    try {
      const allRows = await readStudentFile(file);
      if (allRows.length < 2) throw new Error("Add a header row and at least one student row to import.");
      const fileHeaders = allRows[0].map((cell) => String(cell ?? "").trim());
      setHeaders(fileHeaders); setRows(allRows.slice(1)); setMapping(suggestColumnMapping(fileHeaders)); setFileName(file.name); setStage("mapping");
    } catch (error) {
      toast.error("Could not read that file", { description: error instanceof Error ? error.message : "Please check the file format." });
    } finally { setReading(false); }
  }
  function makePreview() {
    const analyzed = analyzeImportRows(headers, rows, mapping, data.students, data.batches);
    setResults(analyzed);
    setStage("preview");
  }
  async function runImport() {
    setImporting(true);
    let imported = 0;
    for (const item of validRows) {
      if (!item.input) continue;
      try { await addStudent(item.input); imported += 1; } catch (error) { toast.error(`Row ${item.rowNumber} could not be imported`, { description: error instanceof Error ? error.message : "Please retry this row." }); }
    }
    setSummary({ imported, skipped: results.length - imported });
    setStage("summary"); setImporting(false);
    if (imported) toast.success(`${imported} student${imported === 1 ? "" : "s"} imported`, { description: `${results.length - imported} row${results.length - imported === 1 ? "" : "s"} skipped or need review.` });
  }

  return <Dialog open={open} onOpenChange={handleOpenChange}><DialogContent className="max-w-[760px]"><DialogHeader><div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-[#f1eaf3] text-plum"><FileSpreadsheet size={18} /></span><div><DialogTitle>Import students</DialogTitle><DialogDescription>Upload a CSV or Excel file, map columns, then review before saving.</DialogDescription></div></div></DialogHeader>
    <div className="mb-5 flex items-center gap-2">{(["Upload", "Map columns", "Preview"] as const).map((label, index) => { const current = stage === "upload" ? 0 : stage === "mapping" ? 1 : stage === "preview" ? 2 : 3; const done = index < current; return <div key={label} className="flex flex-1 items-center gap-2"><span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${done || index === current ? "bg-plum text-white" : "bg-[#f0eee8] text-[#8d8e87]"}`}>{done ? <CheckIcon /> : index + 1}</span><span className={`hidden text-[10px] font-semibold sm:inline ${index === current ? "text-ink" : "text-muted"}`}>{label}</span>{index < 2 ? <span className="h-px flex-1 bg-[#e8e4dc]" /> : null}</div>; })}</div>
    {stage === "upload" ? <div className="space-y-4">
      <button onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void loadFile(event.dataTransfer.files[0]); }} className="flex min-h-[210px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d8cbdc] bg-[#fcf9fd] px-5 py-8 text-center transition hover:border-plum hover:bg-[#faf6fb]">
        <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-white text-plum shadow-card"><Upload size={21} /></span><span className="text-sm font-bold">{reading ? "Reading your file…" : "Drop your student file here"}</span><span className="mt-1.5 text-xs text-muted">or click to browse · CSV or Excel XLSX · max 10 MB / 50,000 rows</span><span className="mt-3 rounded-lg border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-[#5f615b]">Choose a file</span>
      </button>
      <input ref={inputRef} type="file" accept=".csv,.xlsx" className="sr-only" onChange={(event: ChangeEvent<HTMLInputElement>) => void loadFile(event.target.files?.[0])} />
      <div className="flex flex-col justify-between gap-3 rounded-xl bg-[#f8f6f1] p-4 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold">Starting from a spreadsheet?</p><p className="mt-1 text-[10px] text-muted">Use our template for the cleanest import. You can map different column names too.</p></div><Button variant="secondary" size="sm" onClick={downloadStudentTemplate}><ArrowDownToLine size={14} /> Download template</Button></div>
      <div className="flex items-start gap-2 rounded-xl border border-[#f0e4cd] bg-[#fffaf0] p-3 text-[10px] leading-5 text-[#795b32]"><CircleHelp size={14} className="mt-0.5 shrink-0" /><span>Duplicate admission numbers and guardian phone numbers will be flagged. Your file is validated before any row is saved.</span></div>
    </div> : null}
    {stage === "mapping" ? <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl bg-[#f8f6f1] px-3.5 py-3"><div><p className="text-xs font-semibold">{fileName}</p><p className="mt-0.5 text-[10px] text-muted">{rows.length} rows found · map each ClassPing field to a column</p></div><button onClick={() => setStage("upload")} className="text-[10px] font-semibold text-plum hover:underline">Change file</button></div>
      <div className="max-h-[330px] overflow-y-auto rounded-xl border border-line"><div className="grid grid-cols-[1fr_1fr] gap-3 bg-[#faf9f6] px-3 py-2.5 text-[10px] font-bold uppercase tracking-[.08em] text-[#85877f]"><span>ClassPing field</span><span>File column</span></div>
        {STUDENT_IMPORT_FIELDS.map((field) => <div key={field.key} className="grid grid-cols-[1fr_1fr] items-center gap-3 border-t border-[#f1efe9] px-3 py-2.5"><label htmlFor={`map-${field.key}`} className="text-[11px] font-medium">{field.label}{field.required ? <span className="ml-1 text-[#a9443d]">*</span> : <span className="ml-1 text-[9px] text-muted">Optional</span>}</label><select id={`map-${field.key}`} value={mapping[field.key] ?? ""} onChange={(event) => setMapping((current) => ({ ...current, [field.key]: event.target.value === "" ? undefined : Number(event.target.value) }))} className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[11px] outline-none focus:border-plum"><option value="">— Not mapped —</option>{headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header || `Column ${index + 1}`}</option>)}</select></div>)}
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-4"><Button variant="secondary" onClick={() => setStage("upload")}>Back</Button><Button onClick={makePreview}>Review {rows.length} rows <ArrowRight size={14} /></Button></div>
    </div> : null}
    {stage === "preview" ? <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2"><SummaryTile label="Ready to import" value={String(validRows.length)} tone="green" /><SummaryTile label="Needs review" value={String(invalidRows.filter((row) => !row.duplicate).length)} tone="amber" /><SummaryTile label="Duplicates" value={String(results.filter((row) => row.duplicate).length)} tone="red" /></div>
      <div className="overflow-x-auto rounded-xl border border-line"><table className="w-full min-w-[690px] text-left"><thead><tr className="table-header"><th className="px-3 py-2.5">Row</th><th className="px-3 py-2.5">Student</th><th className="px-3 py-2.5">Admission</th><th className="px-3 py-2.5">Parent phone</th><th className="px-3 py-2.5">Batch</th><th className="px-3 py-2.5">Validation</th></tr></thead><tbody>{results.slice(0, 10).map((row) => <tr key={row.rowNumber} className="border-t border-[#f1efe9]"><td className="px-3 py-2.5 text-[10px] text-muted">{row.rowNumber}</td><td className="px-3 py-2.5 text-[11px] font-semibold">{row.values.name || "—"}</td><td className="px-3 py-2.5 text-[10px]">{row.values.admissionNo || "—"}</td><td className="px-3 py-2.5 text-[10px]">{row.values.guardianPhone || "—"}</td><td className="px-3 py-2.5 text-[10px]">{row.values.batch || "Default batch"}</td><td className="px-3 py-2.5">{row.input ? <Badge tone="green">Ready</Badge> : <Badge tone={row.duplicate ? "red" : "amber"}>{row.duplicate ? "Duplicate" : "Check row"}</Badge>}<span className="mt-1 block max-w-[190px] text-[9px] leading-4 text-[#a9443d]">{row.issues[0] ?? ""}</span></td></tr>)}</tbody></table></div>
      {results.length > 10 ? <p className="text-center text-[10px] text-muted">Showing first 10 of {results.length} rows. All rows are included in the import summary.</p> : null}
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-[10px] text-muted">Invalid and duplicate rows will not be imported.</p><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setStage("mapping")}>Back to mapping</Button><Button disabled={!validRows.length || importing} onClick={() => void runImport()}>{importing ? "Importing…" : `Import ${validRows.length} students`}</Button></div></div>
    </div> : null}
    {stage === "summary" ? <div className="py-5 text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e8f2ed] text-forest"><CheckIcon /></span><h3 className="mt-4 text-lg font-bold">Import complete</h3><p className="mt-1 text-xs text-muted">Your student list has been processed.</p><div className="mx-auto mt-5 grid max-w-[360px] grid-cols-2 gap-3"><SummaryTile label="Imported" value={String(summary.imported)} tone="green" /><SummaryTile label="Skipped / review" value={String(summary.skipped)} tone="amber" /></div><Button className="mt-6" onClick={() => handleOpenChange(false)}>Done</Button></div> : null}
  </DialogContent></Dialog>;
}

function SummaryTile({ label, value, tone }: { label: string; value: string; tone: "green" | "amber" | "red" }) {
  const styles = { green: "text-forest bg-[#e8f2ed]", amber: "text-amber bg-[#fbf1e4]", red: "text-[#a9443d] bg-[#f9eae8]" };
  return <div className="rounded-xl border border-line bg-white p-3 text-center"><div className={`mx-auto inline-flex min-w-8 items-center justify-center rounded-lg px-2 py-1 text-[15px] font-bold ${styles[tone]}`}>{value}</div><div className="mt-1.5 text-[9px] font-medium text-muted">{label}</div></div>;
}

function emptyStudent(): StudentInput {
  return { name: "", admissionNo: "", grade: "", batchId: "", guardianName: "", guardianPhone: "", guardianEmail: "", email: "", status: "active" };
}
function formatCurrencyShort(minor: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100); }
function CheckIcon() { return <CheckCircleIcon />; }
function CheckCircleIcon() { return <span className="text-base font-bold">✓</span>; }
