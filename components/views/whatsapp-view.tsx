"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, CircleHelp, Copy, MessageCircle, Pencil, Plus, Send, Settings2, ShieldCheck, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Avatar, StatusBadge } from "@/components/ui/patterns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/lib/workspace-context";
import { formatDate } from "@/lib/format";
import { makeId } from "@/lib/utils";
import type { NotificationTemplate } from "@/lib/types";
import type { ViewKey } from "@/components/app-shell";

export function WhatsAppView({ onNavigate }: { onNavigate: (view: ViewKey) => void }) {
  const { data, mode, queueNotification, refreshLiveData, saveTemplate } = useWorkspace();
  const [tab, setTab] = useState<"queue" | "templates" | "setup">("queue");
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(data.templates[0]?.id ?? "");
  const [preview, setPreview] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [metaTemplate, setMetaTemplate] = useState("");
  const [parameters, setParameters] = useState("");
  const [cloudReady, setCloudReady] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    fetch("/api/integrations/status", { cache: "no-store" }).then((response) => response.json()).then((payload) => {
      if (alive) { setCloudReady(Boolean(payload.whatsapp?.configured)); setStatusLoaded(true); }
    }).catch(() => { if (alive) setStatusLoaded(true); });
    return () => { alive = false; };
  }, []);

  const selectedTemplate = data.templates.find((item) => item.id === selectedTemplateId) ?? data.templates[0];
  const selectedStudent = data.students.find((student) => student.id === selectedStudentId) ?? data.students[0];
  const filteredNotifications = data.notifications.filter((item) => filter === "all" || item.status === filter);
  const queued = data.notifications.filter((item) => item.status === "queued").length;
  const sent = data.notifications.filter((item) => item.status === "sent").length;
  const delivered = data.notifications.filter((item) => item.status === "delivered").length;
  const previewed = data.notifications.filter((item) => item.status === "previewed").length;
  const needsProviderCheck = data.notifications.filter((item) => item.status === "unknown").length;

  function renderPreview(template = selectedTemplate, student = selectedStudent) {
    if (!template || !student) { toast.info("Choose a student and template first."); return; }
    const batch = data.batches.find((item) => item.id === student.batchId);
    const fee = data.fees.find((item) => item.studentId === student.id && item.paidMinor < item.amountMinor);
    const test = data.tests.find((item) => data.marks.some((mark) => mark.testId === item.id && mark.studentId === student.id));
    const mark = data.marks.find((item) => item.testId === test?.id && item.studentId === student.id);
    const message = template.body
      .replaceAll("{{parent_name}}", student.guardianName || "Parent")
      .replaceAll("{{student_name}}", student.name)
      .replaceAll("{{batch_name}}", batch?.name ?? "your class")
      .replaceAll("{{amount}}", fee ? `₹${Math.round((fee.amountMinor - fee.paidMinor) / 100).toLocaleString("en-IN")}` : "the fee amount")
      .replaceAll("{{due_date}}", fee ? formatDate(fee.dueDate) : "the due date")
      .replaceAll("{{date}}", formatDate(new Date()))
      .replaceAll("{{marks}}", mark ? String(mark.score) : "—")
      .replaceAll("{{total_marks}}", String(test?.totalMarks ?? "—"))
      .replaceAll("{{test_name}}", test?.name ?? "upcoming test")
      .replaceAll("{{receipt_no}}", "[receipt number]")
      .replaceAll("{{time}}", "today");
    setPreview(message);
  }

  async function addPreview() {
    if (!selectedTemplate || !selectedStudent) return;
    const message = preview || selectedTemplate.body;
    try {
      const item = await queueNotification({ studentId: selectedStudent.id, studentName: selectedStudent.guardianName || "Parent", phone: selectedStudent.guardianPhone, template: selectedTemplate.name, body: message });
      toast.success("Preview added to the queue", { description: "Nothing was sent. Review the message and integration status first." });
      setTab("queue");
      setPreview("");
      void item;
    } catch (error) { toast.error("Could not save preview", { description: error instanceof Error ? error.message : "Please try again." }); }
  }

  async function sendTest(event: FormEvent) {
    event.preventDefault();
    if (!cloudReady || mode !== "connected") { toast.info("Meta WhatsApp Cloud API is not ready", { description: "Configure the server-side credentials and connect an institution first. This preview has not been sent." }); return; }
    setSending(true);
    try {
      const params = parameters.split("\n").map((value) => value.trim()).filter(Boolean);
      const response = await fetch("/api/integrations/whatsapp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ institutionId: data.institution.id, to: testPhone, templateName: metaTemplate, languageCode: "en", parameters: params }) });
      const payload = await response.json() as { error?: unknown; messageId?: unknown };
      if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Test message failed.");
      const tracked = typeof payload.messageId === "string";
      let queueRefreshed = false;
      try { await refreshLiveData(); queueRefreshed = true; } catch { /* The provider acceptance still stands; a reload can refresh the queue later. */ }
      toast.success("Meta accepted the test message", { description: tracked ? `${queueRefreshed ? "The provider acceptance is recorded in the queue. " : "Reload to refresh the local queue. "}Delivery confirmation may arrive through the Meta webhook.` : "Meta returned no message ID. Check the provider dashboard; delivery is not confirmed." });
    } catch (error) { toast.error("Test message was not confirmed", { description: error instanceof Error ? error.message : "Please verify the template and provider delivery logs." }); }
    finally { setSending(false); }
  }

  async function removeTemplate(template: NotificationTemplate) {
    if (!window.confirm(`Delete the “${template.name}” template? Existing notification logs will be kept.`)) return;
    try {
      await saveTemplate({ ...template, active: false, body: `${template.body}\n[Archived]` });
      toast.success("Template archived", { description: "It is inactive; existing message history remains unchanged." });
    } catch (error) { toast.error("Could not archive template", { description: error instanceof Error ? error.message : "Please try again." }); }
  }

  return <div>
    <PageHeader title="WhatsApp centre" description="A calm, review-first place for family messages, with safe preview mode by default." eyebrow="OFFICIAL META CLOUD API · NO UNOFFICIAL AUTOMATION"
      actions={<><Button variant="secondary" onClick={() => setTab("setup")}><Settings2 size={15} /> Integration setup</Button><Button onClick={() => { setEditingTemplate(null); setTemplateEditorOpen(true); }}><Plus size={16} /> New template</Button></>} />
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#e4d9e9] bg-[#faf7fb] p-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-plum shadow-card"><ShieldCheck size={18} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-bold">{cloudReady && mode === "connected" ? "Meta Cloud API configured" : "Preview mode · messages are not being sent"}</p><Badge tone={cloudReady && mode === "connected" ? "green" : "amber"}>{cloudReady && mode === "connected" ? "READY" : statusLoaded ? "SETUP NEEDED" : "CHECKING"}</Badge></div><p className="mt-1 text-[10px] leading-5 text-[#756d79]">{cloudReady && mode === "connected" ? "Outbound sends require an approved Meta template and a deliberate staff action. Provider credentials stay on the server." : "No WhatsApp credentials are configured for this workspace. Preview and queue items are safe local records; they never contact parents."}</p></div><button onClick={() => setTab("setup")} className="hidden shrink-0 text-[10px] font-semibold text-plum hover:underline sm:block">View setup</button></div>
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Ready to review" value={String(queued + previewed)} color="amber" /><Stat label="Preview only" value={String(previewed)} color="plum" /><Stat label="Provider accepted" value={String(sent + delivered)} color="green" /><Stat label="Active templates" value={String(data.templates.filter((template) => template.active).length)} color="teal" /></div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex rounded-xl border border-line bg-white p-1 shadow-card">{(["queue", "templates", "setup"] as const).map((key) => <button key={key} onClick={() => setTab(key)} className={`rounded-lg px-3 py-2 text-[10px] font-semibold capitalize transition ${tab === key ? "bg-[#f1eaf3] text-plum" : "text-[#777971] hover:bg-[#f7f5f0]"}`}>{key === "queue" ? "Notification queue" : key === "templates" ? "Message templates" : "Test & setup"}</button>)}</div><span className="text-[10px] text-muted">All times use {data.institution.timezone}</span></div>

    {tab === "queue" ? <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]">
      {needsProviderCheck > 0 ? <div className="col-span-full rounded-xl border border-[#efd7bc] bg-[#fff9f0] px-4 py-3 text-[10px] leading-5 text-[#765421]" role="status"><strong>{needsProviderCheck} message{needsProviderCheck === 1 ? " has" : "s have"} an uncertain delivery status.</strong> Check Meta delivery logs before retrying to avoid sending a duplicate.</div> : null}
      <Card className="overflow-hidden"><div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div><h2 className="text-sm font-bold">Notification queue</h2><p className="mt-1 text-[10px] text-muted">Every item is reviewable, with delivery status clearly labelled.</p></div><select value={filter} onChange={(event) => setFilter(event.target.value)} className="h-9 rounded-lg border border-line bg-white px-3 text-[10px] outline-none focus:border-plum" aria-label="Filter queue by delivery status"><option value="all">All messages</option><option value="previewed">Preview only</option><option value="queued">Queued</option><option value="sending">Sending</option><option value="sent">Provider accepted</option><option value="delivered">Delivered</option><option value="failed">Failed</option><option value="cancelled">Cancelled</option><option value="unknown">Needs provider check</option></select></div>
        {filteredNotifications.length ? <div className="divide-y divide-[#f1efe9]">{filteredNotifications.map((item) => <div key={item.id} className="flex items-start gap-3 px-4 py-4 sm:px-5"><Avatar name={item.studentName} size="sm" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-[11px] font-semibold">{item.template}</p><StatusBadge status={item.status} /><span className="text-[9px] text-muted">{formatDate(item.createdAt)}</span></div><p className="mt-1 text-[10px] text-[#63665f]">To {item.studentName} · {item.phone}</p><p className="mt-2 line-clamp-2 text-[10px] leading-5 text-muted">{item.body}</p></div><button onClick={() => void navigator.clipboard?.writeText(item.body).then(() => toast.success("Message copied"))} aria-label="Copy message preview" className="rounded-lg p-2 text-[#90918a] hover:bg-[#f2f0eb] hover:text-plum"><Copy size={14} /></button></div>)}</div> : <EmptyState icon={MessageCircle} title="Queue is clear" description="Preview a parent message, or create an absence/late alert from the Attendance page." action="Create a preview" onAction={() => setTab("setup")} />}
      </Card>
      <div className="space-y-4"><Card className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-bold">Try a message preview</h2><p className="mt-1 text-[10px] leading-5 text-muted">Fill in real sample values without contacting a parent.</p></div><span className="flex size-8 items-center justify-center rounded-lg bg-[#e8f2f0] text-teal"><Smartphone size={16} /></span></div><div className="mt-4 space-y-3"><Field label="Student / family" htmlFor="preview-student"><Select id="preview-student" value={selectedStudentId || data.students[0]?.id || ""} onChange={(event) => setSelectedStudentId(event.target.value)}>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.guardianName}</option>)}</Select></Field><Field label="Message template" htmlFor="preview-template"><Select id="preview-template" value={selectedTemplate?.id ?? ""} onChange={(event) => setSelectedTemplateId(event.target.value)}>{data.templates.filter((template) => template.active).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</Select></Field><Button variant="secondary" className="w-full" onClick={() => renderPreview()}><Sparkles size={14} />Generate preview</Button>{preview ? <div className="rounded-xl border border-[#ded4e2] bg-[#fcf9fd] p-3"><p className="mb-1.5 text-[9px] font-bold uppercase tracking-[.08em] text-plum">Preview · not sent</p><p className="whitespace-pre-wrap text-[11px] leading-5 text-[#4d4a4f]">{preview}</p><Button size="sm" className="mt-3 w-full" onClick={() => void addPreview()}>Add to review queue</Button></div> : null}</div></Card><Card className="p-4"><div className="flex items-start gap-2.5"><CircleHelp size={15} className="mt-0.5 shrink-0 text-amber" /><p className="text-[10px] leading-5 text-muted">Messages use institution-approved templates. This centre never uses unofficial WhatsApp web automation or sends a free-form message behind your back.</p></div><Button variant="ghost" size="sm" className="mt-2" onClick={() => onNavigate("attendance")}>Prepare an absence alert <span aria-hidden="true">→</span></Button></Card></div>
    </div> : null}

    {tab === "templates" ? <Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="text-sm font-bold">Message templates</h2><p className="mt-1 text-[10px] text-muted">Use clear, concise templates for parent communication.</p></div><Button size="sm" onClick={() => { setEditingTemplate(null); setTemplateEditorOpen(true); }}><Plus size={14} />Add template</Button></div><div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">{data.templates.map((template) => <div key={template.id} className="rounded-xl border border-line p-4"><div className="flex items-start gap-2"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f1eaf3] text-plum"><MessageCircle size={15} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-[11px] font-bold">{template.name}</h3><Badge tone={template.category === "attendance" ? "amber" : template.category === "fees" ? "teal" : "plum"}>{template.category}</Badge>{!template.active ? <Badge tone="neutral">Inactive</Badge> : null}</div><p className="mt-1 line-clamp-3 text-[10px] leading-5 text-muted">{template.body}</p></div><div className="flex gap-1"><button onClick={() => { setEditingTemplate(template); setTemplateEditorOpen(true); }} aria-label={`Edit ${template.name}`} className="rounded-lg p-1.5 text-[#8b8d86] hover:bg-[#f2f0eb] hover:text-plum"><Pencil size={13} /></button><button onClick={() => void removeTemplate(template)} aria-label={`Archive ${template.name}`} className="rounded-lg p-1.5 text-[#8b8d86] hover:bg-[#f9eae8] hover:text-[#a9443d]"><Trash2 size={13} /></button></div></div><div className="mt-3 flex flex-wrap gap-1">{[...template.body.matchAll(/\{\{(.*?)\}\}/g)].map((match, i) => <span key={`${match[1]}-${i}`} className="rounded-md bg-[#f6f4ef] px-1.5 py-1 text-[8px] font-medium text-[#6f716a]">{match[1]}</span>)}</div></div>)}</div></Card> : null}

    {tab === "setup" ? <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,.95fr)]"><Card className="p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#e8f2f0] text-teal"><ShieldCheck size={19} /></span><div><h2 className="text-sm font-bold">Official WhatsApp Cloud API</h2><p className="mt-1 max-w-xl text-[10px] leading-5 text-muted">ClassPing sends only approved templates through Meta&apos;s server-side Cloud API. Access tokens never enter browser code.</p></div></div><div className="mt-5 space-y-2">{[{ label: "Meta access token", key: "META_WHATSAPP_ACCESS_TOKEN" }, { label: "Phone number ID", key: "META_WHATSAPP_PHONE_NUMBER_ID" }, { label: "App secret + webhook verify token", key: "META_APP_SECRET / META_WHATSAPP_VERIFY_TOKEN" }].map((item, index) => <div key={item.key} className="flex items-center gap-3 rounded-xl border border-line px-3 py-3"><span className={`flex size-7 items-center justify-center rounded-lg ${cloudReady && index < 2 ? "bg-[#e8f2ed] text-forest" : "bg-[#f5f2ed] text-[#8b8d86]"}`}>{cloudReady && index < 2 ? <Check size={14} /> : <Settings2 size={13} />}</span><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold">{item.label}</span><span className="mt-0.5 block font-mono text-[8px] text-muted">{item.key}</span></span><Badge tone={cloudReady && index < 2 ? "green" : "neutral"}>{cloudReady && index < 2 ? "Configured" : "Not configured"}</Badge></div>)}</div><div className="mt-4 rounded-xl border border-[#e7ebe2] bg-[#fbfcf8] p-3 text-[10px] leading-5 text-[#5b6e58]"><strong>Safe setup:</strong> add secrets to your server environment (or deployment platform), then configure Meta&apos;s webhook URL. Do not paste tokens into this screen or commit them to Git.</div></Card>
      <Card className="p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-bold">Send a template test</h2><p className="mt-1 text-[10px] leading-5 text-muted">A real message is sent only after an explicit click and only when Meta setup is complete.</p></div><Badge tone={cloudReady && mode === "connected" ? "green" : "amber"}>{cloudReady && mode === "connected" ? "LIVE TEST" : "DISABLED"}</Badge></div><form onSubmit={(event) => void sendTest(event)} className="mt-4 space-y-3"><Field label="Test recipient (E.164)" htmlFor="test-phone" hint="Include country code, e.g. +919876543210"><Input id="test-phone" value={testPhone} onChange={(event) => setTestPhone(event.target.value)} placeholder="+91 98765 43210" /></Field><Field label="Approved Meta template name" htmlFor="meta-template" hint="Must be approved in your Meta Business account"><Input id="meta-template" value={metaTemplate} onChange={(event) => setMetaTemplate(event.target.value)} placeholder="classping_fee_reminder" /></Field><Field label="Template body parameters" htmlFor="meta-params" hint="One value per line, in the exact order of the approved template"><Textarea id="meta-params" value={parameters} onChange={(event) => setParameters(event.target.value)} placeholder={"Parent name\nStudent name\n₹4,500"} className="min-h-[94px]" /></Field><Button type="submit" disabled={!cloudReady || mode !== "connected" || sending || !testPhone || !metaTemplate} className="w-full"><Send size={14} />{sending ? "Contacting Meta…" : "Send test template"}</Button><p className="text-center text-[9px] leading-4 text-muted">Test sends are logged for audit. Delivery is confirmed asynchronously by Meta&apos;s webhook.</p></form></Card></div> : null}

    <TemplateEditor key={`${templateEditorOpen ? "open" : "closed"}:${editingTemplate?.id ?? "new"}`} open={templateEditorOpen} template={editingTemplate} onOpenChange={setTemplateEditorOpen} onSave={saveTemplate} />
  </div>;
}

function Stat({ label, value, color }: { label: string; value: string; color: "amber" | "plum" | "green" | "teal" }) { const classes = { amber: "bg-[#fbf1e4] text-amber", plum: "bg-[#f1eaf3] text-plum", green: "bg-[#e8f2ed] text-forest", teal: "bg-[#e8f2f0] text-teal" }; return <div className="rounded-xl border border-line bg-white p-3.5 shadow-card"><span className="flex items-center gap-2 text-[10px] font-semibold text-muted"><span className={`size-2 rounded-full ${classes[color]}`} />{label}</span><p className="mt-2 text-[21px] font-bold tracking-[-.04em]">{value}</p></div>; }

function TemplateEditor({ open, template, onOpenChange, onSave }: { open: boolean; template: NotificationTemplate | null; onOpenChange: (open: boolean) => void; onSave: (template: NotificationTemplate) => Promise<void> }) {
  const [name, setName] = useState(template?.name ?? "");
  const [category, setCategory] = useState<NotificationTemplate["category"]>(template?.category ?? "attendance");
  const [body, setBody] = useState(template?.body ?? "Hi {{parent_name}}, {{student_name}} update — {{date}}. — Your academy");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); if (name.trim().length < 2 || body.trim().length < 10) { toast.error("Add a name and a message of at least 10 characters."); return; } setSaving(true); try { await onSave({ id: template?.id ?? makeId("template"), name: name.trim(), category, body: body.trim(), active: true }); toast.success(template ? "Template updated" : "Template saved"); onOpenChange(false); } catch (error) { toast.error("Could not save template", { description: error instanceof Error ? error.message : "Please try again." }); } finally { setSaving(false); } }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-[560px]"><DialogHeader><DialogTitle>{template ? "Edit message template" : "Create message template"}</DialogTitle><DialogDescription>Use placeholders like <code>{"{{parent_name}}"}</code> and <code>{"{{student_name}}"}</code> for a clear preview.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><Field label="Template name" htmlFor="template-name" required><Input id="template-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Class rescheduled" /></Field><Field label="Category" htmlFor="template-category" required><Select id="template-category" value={category} onChange={(event) => setCategory(event.target.value as NotificationTemplate["category"])}><option value="attendance">Attendance</option><option value="fees">Fees</option><option value="academics">Academics</option><option value="announcement">Announcement</option></Select></Field><Field label="Message body" htmlFor="template-body" required hint="WhatsApp templates sent through Meta must separately be approved there."><Textarea id="template-body" value={body} onChange={(event) => setBody(event.target.value)} className="min-h-[140px]" placeholder="Hi {{parent_name}}, …" /></Field><div className="rounded-xl bg-[#f8f6f1] p-3"><p className="text-[9px] font-bold uppercase tracking-[.08em] text-[#83857e]">Useful placeholders</p><p className="mt-1.5 text-[10px] leading-5 text-muted"><code>{"{{parent_name}}"}</code> · <code>{"{{student_name}}"}</code> · <code>{"{{batch_name}}"}</code> · <code>{"{{amount}}"}</code> · <code>{"{{due_date}}"}</code> · <code>{"{{marks}}"}</code></p></div><div className="flex justify-end gap-2 border-t border-line pt-4"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save template"}</Button></div></form></DialogContent></Dialog>;
}
