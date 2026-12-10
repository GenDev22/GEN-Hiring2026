"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEMO_WORKSPACE } from "@/lib/demo-data";
import { dateInIndia, initials } from "@/lib/format";
import { upsertAttendanceRecord } from "@/lib/domain";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { makeId } from "@/lib/utils";
import type {
  AcademicTest, Announcement, AttendanceRecord, Batch, BatchInput, FeeRecord, Institution,
  DeliveryStatus, Mark, NotificationItem, NotificationTemplate, Student, StudentInput, SyllabusTopic, Teacher, TeacherInput,
  WorkspaceData,
} from "@/lib/types";
import type { Database, Json } from "@/lib/database.types";

type Mode = "demo" | "connected";
type WorkspaceContextValue = {
  data: WorkspaceData;
  mode: Mode;
  role: "owner" | "admin" | "teacher" | "accountant" | "staff";
  isLoading: boolean;
  backendError: string | null;
  refreshLiveData: () => Promise<void>;
  updateInstitution: (patch: Partial<Institution>) => Promise<void>;
  addStudent: (input: StudentInput) => Promise<Student>;
  updateStudent: (id: string, input: StudentInput) => Promise<void>;
  archiveStudent: (id: string) => Promise<void>;
  addTeacher: (input: TeacherInput) => Promise<Teacher>;
  updateTeacher: (id: string, input: TeacherInput) => Promise<void>;
  archiveTeacher: (id: string) => Promise<void>;
  addBatch: (input: BatchInput) => Promise<Batch>;
  updateBatch: (id: string, input: BatchInput) => Promise<void>;
  archiveBatch: (id: string) => Promise<void>;
  markAttendance: (records: AttendanceRecord[]) => Promise<void>;
  recordPayment: (studentId: string, feeId: string, amountMinor: number, method: "UPI" | "Cash" | "Bank transfer" | "Card") => Promise<void>;
  queueNotification: (item: Omit<NotificationItem, "id" | "createdAt" | "status" | "channel">) => Promise<NotificationItem>;
  saveTemplate: (template: NotificationTemplate) => Promise<void>;
  addTest: (test: AcademicTest) => Promise<void>;
  updateTestStatus: (id: string, status: AcademicTest["status"]) => Promise<void>;
  saveMark: (mark: Mark) => Promise<void>;
  updateSyllabusTopic: (topic: SyllabusTopic) => Promise<void>;
  addAnnouncement: (announcement: Announcement) => Promise<void>;
  resetDemo: () => void;
};

const STORAGE_KEY = "classping.demo.workspace.v1";
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function fromDbStudent(row: Database["public"]["Tables"]["students"]["Row"]): Student {
  return {
    id: row.id, admissionNo: row.admission_no, name: row.full_name, grade: row.grade,
    batchId: row.batch_id ?? "", guardianName: row.primary_guardian_name ?? "",
    guardianPhone: row.primary_guardian_phone ?? "", guardianEmail: row.primary_guardian_email ?? "",
    email: row.email ?? "", status: row.status, joinedOn: row.joined_on,
  };
}

function fromDbTeacher(row: Database["public"]["Tables"]["teachers"]["Row"]): Teacher {
  return { id: row.id, name: row.full_name, email: row.email ?? "", phone: row.phone ?? "", subject: "Teaching", status: row.status, initials: initials(row.full_name) };
}

function fromDbBatch(
  row: Database["public"]["Tables"]["batches"]["Row"],
  students: Student[],
): Batch {
  const schedule = row.schedule && typeof row.schedule === "object" && !Array.isArray(row.schedule)
    ? String((row.schedule as Record<string, Json>).text ?? "Schedule to be confirmed")
    : String(row.schedule || "Schedule to be confirmed");
  return {
    id: row.id, name: row.name, course: row.course, subject: row.course,
    teacherId: row.teacher_id ?? "", schedule, capacity: row.capacity,
    status: row.status, studentIds: students.filter((student) => student.batchId === row.id).map((student) => student.id),
  };
}

function toDbSchedule(text: string): Json {
  return { text };
}

const deliveryStatuses: DeliveryStatus[] = ["previewed", "queued", "sending", "sent", "delivered", "failed", "cancelled", "unknown"];
function fromDbDeliveryStatus(status: string): DeliveryStatus {
  return deliveryStatuses.includes(status as DeliveryStatus) ? status as DeliveryStatus : "previewed";
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WorkspaceData>(DEMO_WORKSPACE);
  const [mode, setMode] = useState<Mode>("demo");
  const [role, setRole] = useState<WorkspaceContextValue["role"]>("owner");
  const [isLoading, setIsLoading] = useState(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [activeInstitutionId, setActiveInstitutionId] = useState<string | null>(null);
  const [hasHydrated, setHasHydrated] = useState(false);
  const client = getSupabaseBrowserClient();

  const hydrateLive = useCallback(async (institutionId: string, memberRole: WorkspaceContextValue["role"]) => {
    if (!client) return;
    const [institutionResult, studentResult, teacherResult, batchResult, attendanceResult, feeResult, paymentResult, templateResult, queueResult, subjectResult, syllabusResult, testResult, markResult, announcementResult] = await Promise.all([
      client.from("institutions").select("*").eq("id", institutionId).single(),
      client.from("students").select("*").eq("institution_id", institutionId).is("archived_at", null).order("full_name"),
      client.from("teachers").select("*").eq("institution_id", institutionId).is("archived_at", null).order("full_name"),
      client.from("batches").select("*").eq("institution_id", institutionId).is("archived_at", null).order("name"),
      client.from("attendance").select("*").eq("institution_id", institutionId).gte("attendance_date", `${dateInIndia()}T00:00:00`).order("attendance_date", { ascending: false }).limit(600),
      client.from("fee_installments").select("*").eq("institution_id", institutionId).order("due_on", { ascending: true }).limit(1000),
      client.from("payments").select("*").eq("institution_id", institutionId).order("paid_at", { ascending: false }).limit(300),
      client.from("notification_templates").select("*").eq("institution_id", institutionId).order("name"),
      client.from("notification_queue").select("*").eq("institution_id", institutionId).order("created_at", { ascending: false }).limit(100),
      client.from("subjects").select("*").eq("institution_id", institutionId).order("name"),
      client.from("syllabus_topics").select("*").eq("institution_id", institutionId).order("position"),
      client.from("tests").select("*").eq("institution_id", institutionId).order("test_date"),
      client.from("marks").select("*").eq("institution_id", institutionId).limit(1000),
      client.from("announcements").select("*").eq("institution_id", institutionId).order("created_at", { ascending: false }).limit(100),
    ]);
    const error = [institutionResult, studentResult, teacherResult, batchResult, attendanceResult, feeResult, paymentResult, templateResult, queueResult, subjectResult, syllabusResult, testResult, markResult, announcementResult].find((result) => result.error)?.error;
    if (error) throw error;
    if (!institutionResult.data) throw new Error("The active institution could not be loaded.");

    const institution = institutionResult.data;
    const students = (studentResult.data ?? []).map(fromDbStudent);
    const teachers = (teacherResult.data ?? []).map(fromDbTeacher);
    const subjects = subjectResult.data ?? [];
    const batches = (batchResult.data ?? []).map((row) => ({ ...fromDbBatch(row, students), subject: subjects.find((subject) => subject.id === row.subject_id)?.name ?? row.course }));
    const fees: FeeRecord[] = (feeResult.data ?? []).map((row) => ({ id: row.id, studentId: row.student_id, installment: row.label, dueDate: row.due_on, amountMinor: row.amount_minor, paidMinor: row.paid_minor, status: row.status }));
    const payments = (paymentResult.data ?? []).map((row) => ({
      id: row.id, studentId: row.student_id, feeId: row.fee_installment_id ?? undefined,
      amountMinor: row.amount_minor, paidAt: row.paid_at ?? row.created_at, method: (row.method || "UPI") as WorkspaceData["payments"][number]["method"],
      reference: row.receipt_no, status: row.status,
    }));
    const templates: NotificationTemplate[] = (templateResult.data ?? []).map((row) => ({ id: row.id, name: row.name, category: row.category as NotificationTemplate["category"], body: row.body, active: row.is_active }));
    const notifications: NotificationItem[] = (queueResult.data ?? []).map((row) => ({
      id: row.id, studentId: row.student_id ?? undefined,
      studentName: students.find((student) => student.id === row.student_id)?.guardianName ?? "Family",
      phone: row.destination, template: templates.find((template) => template.id === row.template_id)?.name ?? "Message",
      body: row.rendered_body, channel: "WhatsApp", status: fromDbDeliveryStatus(row.status), createdAt: row.created_at,
    }));
    const tests: AcademicTest[] = (testResult.data ?? []).map((row) => ({ id: row.id, name: row.name, subject: subjects.find((subject) => subject.id === row.subject_id)?.name ?? "Subject", batchId: row.batch_id, date: row.test_date, totalMarks: row.total_marks, status: row.status }));
    const marks: Mark[] = (markResult.data ?? []).map((row) => ({ id: row.id, testId: row.test_id, studentId: row.student_id, score: row.score ?? 0 }));
    const syllabus: SyllabusTopic[] = (syllabusResult.data ?? []).map((row) => ({ id: row.id, subject: subjects.find((subject) => subject.id === row.subject_id)?.name ?? "Subject", batchId: row.batch_id ?? "", title: row.title, position: row.position, progress: row.progress, status: row.status as SyllabusTopic["status"] }));
    const announcements: Announcement[] = (announcementResult.data ?? []).map((row) => ({ id: row.id, title: row.title, body: row.body, audience: row.audience, createdAt: row.created_at, status: row.status }));

    setData({
      institution: {
        id: institution.id, name: institution.name, city: institution.city ?? "", timezone: institution.timezone,
        currency: institution.currency, academicYear: institution.academic_year ?? "", phone: institution.phone ?? "",
        email: institution.email ?? "", address: institution.address ?? "",
        notificationSettings: { ...DEMO_WORKSPACE.institution.notificationSettings, ...(institution.notification_settings as Partial<Institution["notificationSettings"]> | null) },
      },
      students, teachers, batches,
      attendance: (attendanceResult.data ?? []).map((row) => ({ id: row.id, studentId: row.student_id, batchId: row.batch_id, date: row.attendance_date, status: row.status, markedAt: row.marked_at })),
      fees, payments, templates, notifications, tests, marks, syllabus, announcements,
    });
    setActiveInstitutionId(institutionId);
    setRole(memberRole);
    setMode("connected");
    setBackendError(null);
    setHasHydrated(true);
  }, [client]);

  const refreshLiveData = useCallback(async () => {
    if (!client || !activeInstitutionId) return;
    await hydrateLive(activeInstitutionId, role);
  }, [activeInstitutionId, client, hydrateLive, role]);

  useEffect(() => {
    let alive = true;
    async function initialize() {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved && alive) {
          try {
            const savedData = JSON.parse(saved) as Partial<WorkspaceData>;
            // Older demo builds could locally simulate payments. Keep other demo edits,
            // but always restore the sample fee ledger and receipts from the safe baseline.
            setData({ ...DEMO_WORKSPACE, ...savedData, fees: DEMO_WORKSPACE.fees, payments: DEMO_WORKSPACE.payments });
          } catch { window.localStorage.removeItem(STORAGE_KEY); }
        }
        if (client) {
          const { data: authData } = await client.auth.getSession();
          const user = authData.session?.user;
          if (user) {
            const { data: membership, error } = await client.from("institution_members").select("institution_id,role").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
            if (error) throw error;
            if (membership) {
              await hydrateLive(membership.institution_id, membership.role);
              return;
            }
            setBackendError("Your sign-in has no institution yet. Create one in onboarding or continue with the demo workspace.");
          }
        }
      } catch (error) {
        if (alive) setBackendError(error instanceof Error ? error.message : "Could not load the connected workspace.");
      } finally {
        if (alive) {
          setIsLoading(false);
          setHasHydrated(true);
        }
      }
    }
    void initialize();
    return () => { alive = false; };
  }, [client, hydrateLive]);

  useEffect(() => {
    if (!hasHydrated || mode !== "demo") return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Private browsing may block local storage; demo still works in memory. */ }
  }, [data, hasHydrated, mode]);

  const updateData = useCallback((updater: (current: WorkspaceData) => WorkspaceData) => {
    setData((current) => updater(current));
  }, []);

  const updateInstitution = useCallback(async (patch: Partial<Institution>) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("institutions").update({
        name: patch.name, city: patch.city, timezone: patch.timezone, currency: patch.currency,
        academic_year: patch.academicYear, phone: patch.phone, email: patch.email, address: patch.address,
        notification_settings: patch.notificationSettings as Json | undefined,
      }).eq("id", activeInstitutionId);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, institution: { ...current.institution, ...patch } }));
  }, [activeInstitutionId, client, mode, updateData]);

  const addStudent = useCallback(async (input: StudentInput) => {
    const local: Student = {
      id: makeId("student"), admissionNo: input.admissionNo.trim(), name: input.name.trim(), grade: input.grade.trim(),
      batchId: input.batchId, guardianName: input.guardianName.trim(), guardianPhone: input.guardianPhone.trim(),
      guardianEmail: input.guardianEmail ?? "", email: input.email ?? "", status: input.status ?? "active", joinedOn: dateInIndia(),
    };
    let student = local;
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: row, error } = await client.from("students").insert({
        institution_id: activeInstitutionId, admission_no: local.admissionNo, full_name: local.name, grade: local.grade,
        batch_id: local.batchId || null, primary_guardian_name: local.guardianName, primary_guardian_phone: local.guardianPhone,
        primary_guardian_email: local.guardianEmail || null, email: local.email || null, status: local.status, joined_on: local.joinedOn,
      }).select("*").single();
      if (error) throw error;
      student = fromDbStudent(row);
      if (student.batchId) {
        const { error: enrollmentError } = await client.from("enrollments").insert({ institution_id: activeInstitutionId, student_id: student.id, batch_id: student.batchId, starts_on: student.joinedOn, status: "active" });
        if (enrollmentError) throw enrollmentError;
      }
    }
    updateData((current) => ({ ...current, students: [student, ...current.students], batches: current.batches.map((batch) => batch.id === student.batchId ? { ...batch, studentIds: [...batch.studentIds, student.id] } : batch) }));
    return student;
  }, [activeInstitutionId, client, mode, updateData]);

  const updateStudent = useCallback(async (id: string, input: StudentInput) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("students").update({ admission_no: input.admissionNo, full_name: input.name, grade: input.grade, batch_id: input.batchId || null, primary_guardian_name: input.guardianName, primary_guardian_phone: input.guardianPhone, primary_guardian_email: input.guardianEmail || null, email: input.email || null, status: input.status ?? "active" }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, students: current.students.map((student) => student.id === id ? { ...student, ...input } : student) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const archiveStudent = useCallback(async (id: string) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("students").update({ archived_at: new Date().toISOString(), status: "inactive" }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, students: current.students.filter((student) => student.id !== id), batches: current.batches.map((batch) => ({ ...batch, studentIds: batch.studentIds.filter((studentId) => studentId !== id) })) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const addTeacher = useCallback(async (input: TeacherInput) => {
    const local: Teacher = { id: makeId("teacher"), ...input, status: "active", initials: initials(input.name) };
    let teacher = local;
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: row, error } = await client.from("teachers").insert({ institution_id: activeInstitutionId, full_name: input.name, email: input.email, phone: input.phone, status: "active" }).select("*").single();
      if (error) throw error;
      teacher = fromDbTeacher(row);
      teacher.subject = input.subject;
    }
    updateData((current) => ({ ...current, teachers: [...current.teachers, teacher] }));
    return teacher;
  }, [activeInstitutionId, client, mode, updateData]);

  const updateTeacher = useCallback(async (id: string, input: TeacherInput) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("teachers").update({ full_name: input.name, email: input.email, phone: input.phone }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, teachers: current.teachers.map((teacher) => teacher.id === id ? { ...teacher, ...input, initials: initials(input.name) } : teacher) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const archiveTeacher = useCallback(async (id: string) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("teachers").update({ archived_at: new Date().toISOString(), status: "inactive" }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, teachers: current.teachers.map((teacher) => teacher.id === id ? { ...teacher, status: "inactive" } : teacher) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const addBatch = useCallback(async (input: BatchInput) => {
    const local: Batch = { id: makeId("batch"), ...input, status: "active", studentIds: [] };
    let batch = local;
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: existingSubject, error: subjectLookupError } = await client.from("subjects").select("id").eq("institution_id", activeInstitutionId).eq("name", input.subject).maybeSingle();
      if (subjectLookupError) throw subjectLookupError;
      let subjectId = existingSubject?.id ?? null;
      if (!subjectId) {
        const { data: subjectRow, error: subjectCreateError } = await client.from("subjects").insert({ institution_id: activeInstitutionId, name: input.subject, is_active: true }).select("id").single();
        if (subjectCreateError) throw subjectCreateError;
        subjectId = subjectRow.id;
      }
      const { data: row, error } = await client.from("batches").insert({ institution_id: activeInstitutionId, name: input.name, course: input.course, subject_id: subjectId, teacher_id: input.teacherId || null, schedule: toDbSchedule(input.schedule), capacity: input.capacity, status: "active" }).select("*").single();
      if (error) throw error;
      batch = fromDbBatch(row, []);
      batch.subject = input.subject;
    }
    updateData((current) => ({ ...current, batches: [...current.batches, batch] }));
    return batch;
  }, [activeInstitutionId, client, mode, updateData]);

  const updateBatch = useCallback(async (id: string, input: BatchInput) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("batches").update({ name: input.name, course: input.course, teacher_id: input.teacherId || null, schedule: toDbSchedule(input.schedule), capacity: input.capacity }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, batches: current.batches.map((batch) => batch.id === id ? { ...batch, ...input } : batch) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const archiveBatch = useCallback(async (id: string) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("batches").update({ archived_at: new Date().toISOString(), status: "archived" }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, batches: current.batches.map((batch) => batch.id === id ? { ...batch, status: "archived" } : batch) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const markAttendance = useCallback(async (records: AttendanceRecord[]) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: authData } = await client.auth.getUser();
      const { error } = await client.from("attendance").upsert(records.map((record) => ({ institution_id: activeInstitutionId, student_id: record.studentId, batch_id: record.batchId, attendance_date: record.date, status: record.status, marked_by: authData.user?.id ?? null, marked_at: new Date().toISOString() })), { onConflict: "institution_id,batch_id,student_id,attendance_date" });
      if (error) throw error;
    }
    updateData((current) => ({ ...current, attendance: records.reduce((all, record) => upsertAttendanceRecord(all, record), current.attendance) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const recordPayment = useCallback(async (studentId: string, feeId: string, amountMinor: number, method: "UPI" | "Cash" | "Bank transfer" | "Card") => {
    if (mode === "demo") throw new Error("Manual payment recording is disabled in demo mode so no payment is represented as received.");
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.rpc("record_manual_payment", { p_institution_id: activeInstitutionId, p_student_id: studentId, p_installment_id: feeId, p_amount_minor: amountMinor, p_method: method });
      if (error) throw error;
      await refreshLiveData();
      return;
    }
    throw new Error("Payment recording is unavailable until an authenticated institution workspace is connected.");
  }, [activeInstitutionId, client, mode, refreshLiveData]);

  const queueNotification = useCallback(async (item: Omit<NotificationItem, "id" | "createdAt" | "status" | "channel">) => {
    const local: NotificationItem = { ...item, id: makeId("notice"), channel: "WhatsApp", status: "previewed", createdAt: new Date().toISOString() };
    let notification = local;
    if (mode === "connected" && client && activeInstitutionId) {
      const template = data.templates.find((candidate) => candidate.name === item.template);
      const { data: row, error } = await client.from("notification_queue").insert({ institution_id: activeInstitutionId, student_id: item.studentId || null, channel: "whatsapp", template_id: template?.id ?? null, destination: item.phone, rendered_body: item.body, status: "previewed" }).select("*").single();
      if (error) throw error;
      notification = { ...local, id: row.id, createdAt: row.created_at };
    }
    updateData((current) => ({ ...current, notifications: [notification, ...current.notifications] }));
    return notification;
  }, [activeInstitutionId, client, data.templates, mode, updateData]);

  const saveTemplate = useCallback(async (template: NotificationTemplate) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const exists = data.templates.some((item) => item.id === template.id);
      const payload = { institution_id: activeInstitutionId, name: template.name, category: template.category, body: template.body, is_active: template.active };
      const { error } = exists
        ? await client.from("notification_templates").update(payload).eq("institution_id", activeInstitutionId).eq("id", template.id)
        : await client.from("notification_templates").insert(payload);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, templates: current.templates.some((item) => item.id === template.id) ? current.templates.map((item) => item.id === template.id ? template : item) : [template, ...current.templates] }));
  }, [activeInstitutionId, client, data.templates, mode, updateData]);

  const addTest = useCallback(async (test: AcademicTest) => {
    let saved = test;
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: existingSubject, error: subjectLookupError } = await client.from("subjects").select("id").eq("institution_id", activeInstitutionId).eq("name", test.subject).maybeSingle();
      if (subjectLookupError) throw subjectLookupError;
      let subjectId = existingSubject?.id ?? null;
      if (!subjectId) {
        const { data: subjectRow, error: subjectCreateError } = await client.from("subjects").insert({ institution_id: activeInstitutionId, name: test.subject, is_active: true }).select("id").single();
        if (subjectCreateError) throw subjectCreateError;
        subjectId = subjectRow.id;
      }
      const { data: row, error } = await client.from("tests").insert({ institution_id: activeInstitutionId, name: test.name, subject_id: subjectId, batch_id: test.batchId, test_date: test.date, total_marks: test.totalMarks, status: test.status }).select("*").single();
      if (error) throw error;
      saved = { ...test, id: row.id };
    }
    updateData((current) => ({ ...current, tests: [saved, ...current.tests] }));
  }, [activeInstitutionId, client, mode, updateData]);

  const updateTestStatus = useCallback(async (id: string, status: AcademicTest["status"]) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("tests").update({ status }).eq("institution_id", activeInstitutionId).eq("id", id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, tests: current.tests.map((test) => test.id === id ? { ...test, status } : test) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const saveMark = useCallback(async (mark: Mark) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: authData } = await client.auth.getUser();
      const { error } = await client.from("marks").upsert({ institution_id: activeInstitutionId, test_id: mark.testId, student_id: mark.studentId, score: mark.score, entered_by: authData.user?.id ?? null, updated_at: new Date().toISOString() }, { onConflict: "institution_id,test_id,student_id" });
      if (error) throw error;
    }
    updateData((current) => ({ ...current, marks: current.marks.some((item) => item.testId === mark.testId && item.studentId === mark.studentId) ? current.marks.map((item) => item.testId === mark.testId && item.studentId === mark.studentId ? mark : item) : [...current.marks, mark] }));
  }, [activeInstitutionId, client, mode, updateData]);

  const updateSyllabusTopic = useCallback(async (topic: SyllabusTopic) => {
    if (mode === "connected" && client && activeInstitutionId) {
      const { error } = await client.from("syllabus_topics").update({ progress: topic.progress, status: topic.status, completed_at: topic.status === "complete" ? new Date().toISOString() : null }).eq("institution_id", activeInstitutionId).eq("id", topic.id);
      if (error) throw error;
    }
    updateData((current) => ({ ...current, syllabus: current.syllabus.map((item) => item.id === topic.id ? topic : item) }));
  }, [activeInstitutionId, client, mode, updateData]);

  const addAnnouncement = useCallback(async (announcement: Announcement) => {
    let saved = announcement;
    if (mode === "connected" && client && activeInstitutionId) {
      const { data: authData } = await client.auth.getUser();
      const { data: row, error } = await client.from("announcements").insert({ institution_id: activeInstitutionId, title: announcement.title, body: announcement.body, audience: announcement.audience, status: "draft", created_by: authData.user?.id ?? null }).select("*").single();
      if (error) throw error;
      saved = { ...announcement, id: row.id, status: row.status, createdAt: row.created_at };
    }
    updateData((current) => ({ ...current, announcements: [saved, ...current.announcements] }));
  }, [activeInstitutionId, client, mode, updateData]);

  const resetDemo = useCallback(() => {
    if (mode === "connected") return;
    setData(DEMO_WORKSPACE);
    window.localStorage.removeItem(STORAGE_KEY);
  }, [mode]);

  const value = useMemo<WorkspaceContextValue>(() => ({
    data, mode, role, isLoading, backendError, refreshLiveData, updateInstitution,
    addStudent, updateStudent, archiveStudent, addTeacher, updateTeacher, archiveTeacher,
    addBatch, updateBatch, archiveBatch, markAttendance, recordPayment, queueNotification,
    saveTemplate, addTest, updateTestStatus, saveMark, updateSyllabusTopic, addAnnouncement, resetDemo,
  }), [
    data, mode, role, isLoading, backendError, refreshLiveData, updateInstitution, addStudent,
    updateStudent, archiveStudent, addTeacher, updateTeacher, archiveTeacher, addBatch,
    updateBatch, archiveBatch, markAttendance, recordPayment, queueNotification,
    saveTemplate, addTest, updateTestStatus, saveMark, updateSyllabusTopic, addAnnouncement, resetDemo,
  ]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within a WorkspaceProvider.");
  return context;
}
