import Papa from "papaparse";
import { parseXlsxRows } from "@/lib/xlsx-import";
import { studentSchema } from "@/lib/validation";
import type { Batch, Student, StudentInput } from "@/lib/types";

export const STUDENT_IMPORT_FIELDS = [
  { key: "name", label: "Student name", required: true },
  { key: "admissionNo", label: "Admission number", required: true },
  { key: "grade", label: "Grade / class", required: true },
  { key: "batch", label: "Batch name", required: false },
  { key: "guardianName", label: "Parent / guardian", required: true },
  { key: "guardianPhone", label: "Parent phone", required: true },
  { key: "guardianEmail", label: "Parent email", required: false },
  { key: "email", label: "Student email", required: false },
] as const;

export type ImportField = (typeof STUDENT_IMPORT_FIELDS)[number]["key"];
export type ColumnMapping = Partial<Record<ImportField, number>>;
export type ImportRowResult = {
  rowNumber: number;
  values: Record<ImportField, string>;
  input?: StudentInput;
  issues: string[];
  duplicate: boolean;
};

export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

const headerAliases: Record<ImportField, string[]> = {
  name: ["name", "student_name", "full_name", "student"],
  admissionNo: ["admission_no", "admission_number", "roll_no", "roll_number", "student_id"],
  grade: ["grade", "class", "standard", "year"],
  batch: ["batch", "batch_name", "group"],
  guardianName: ["parent_name", "guardian_name", "parent_guardian", "guardian"],
  guardianPhone: ["parent_phone", "guardian_phone", "phone", "mobile", "contact_number"],
  guardianEmail: ["parent_email", "guardian_email"],
  email: ["student_email", "email"],
};

export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    const field = STUDENT_IMPORT_FIELDS.find((candidate) => headerAliases[candidate.key].includes(normalized));
    if (field) mapping[field.key] = index;
  });
  return mapping;
}

export async function readStudentFile(file: File): Promise<string[][]> {
  if (file.size > 10 * 1024 * 1024) throw new Error("File is larger than 10 MB. Split the sheet and try again.");
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  if (extension === "xlsx") return parseXlsxRows(new Uint8Array(await file.arrayBuffer()));
  if (extension !== "csv") throw new Error("Choose a .csv or .xlsx file.");
  const text = await file.text();
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  if (parsed.data.length > 50_000) throw new Error("This file has more than 50,000 rows. Split the sheet and try again.");
  if (parsed.data.some((row) => row.length > 512)) throw new Error("This file has more than 512 columns. Check the sheet and try again.");
  return parsed.data;
}

export function analyzeImportRows(
  headers: string[],
  rows: string[][],
  mapping: ColumnMapping,
  existingStudents: Student[],
  batches: Batch[],
): ImportRowResult[] {
  const seenAdmission = new Set<string>();
  const existingAdmissions = new Set(existingStudents.map((student) => student.admissionNo.trim().toLowerCase()));
  const existingPhones = new Set(existingStudents.map((student) => normalizePhone(student.guardianPhone)));

  return rows.map((row, index) => {
    const values = Object.fromEntries(STUDENT_IMPORT_FIELDS.map(({ key }) => {
      const sourceIndex = mapping[key];
      return [key, sourceIndex === undefined ? "" : String(row[sourceIndex] ?? "").trim()];
    })) as Record<ImportField, string>;
    const issues: string[] = [];
    const duplicateKey = values.admissionNo.toLowerCase();
    let duplicate = Boolean(duplicateKey) && (existingAdmissions.has(duplicateKey) || seenAdmission.has(duplicateKey));
    if (duplicateKey) seenAdmission.add(duplicateKey);
    const phone = normalizePhone(values.guardianPhone);
    if (phone && existingPhones.has(phone)) duplicate = true;

    const parsed = studentSchema.safeParse({
      name: values.name,
      admissionNo: values.admissionNo,
      grade: values.grade,
      batchId: "unassigned",
      guardianName: values.guardianName,
      guardianPhone: values.guardianPhone,
      guardianEmail: values.guardianEmail,
      email: values.email,
    });
    if (!parsed.success) issues.push(...parsed.error.issues.map((issue) => issue.message));
    if (!values.name && !values.admissionNo && !values.guardianPhone) issues.push("Row is empty or has no recognizable student data.");
    if (values.batch) {
      const batch = batches.find((item) => item.name.toLowerCase() === values.batch.toLowerCase() || item.course.toLowerCase() === values.batch.toLowerCase());
      if (!batch) issues.push(`Batch “${values.batch}” was not found. Map the student to a batch before importing.`);
    }
    const chosenBatch = values.batch
      ? batches.find((item) => item.name.toLowerCase() === values.batch.toLowerCase() || item.course.toLowerCase() === values.batch.toLowerCase())
      : undefined;
    if (duplicate) issues.push("Possible duplicate: admission number or guardian phone already exists.");
    const valid = parsed.success && !duplicate && issues.length === 0;
    return {
      rowNumber: index + 2,
      values,
      input: valid ? {
        name: parsed.data.name,
        admissionNo: parsed.data.admissionNo,
        grade: parsed.data.grade,
        batchId: chosenBatch?.id ?? batches[0]?.id ?? "",
        guardianName: parsed.data.guardianName,
        guardianPhone: parsed.data.guardianPhone,
        guardianEmail: parsed.data.guardianEmail ?? "",
        email: parsed.data.email ?? "",
      } : undefined,
      issues,
      duplicate,
    };
  }).filter((result) => result.values.name || result.values.admissionNo || result.values.guardianPhone);
}

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
}

export function studentTemplateCsv(): string {
  const header = STUDENT_IMPORT_FIELDS.map((field) => field.label).join(",");
  const example = ["Aarav Mehta", "CP2601", "Grade 10", "JEE Foundations · 10A", "Sonal Mehta", "+91 98765 43210", "sonal@example.in", "aarav@example.in"]
    .map((value) => `"${value.replaceAll('"', '""')}"`).join(",");
  return `${header}\r\n${example}\r\n`;
}

export function downloadStudentTemplate(): void {
  const blob = new Blob(["\uFEFF", studentTemplateCsv()], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "classping-student-import-template.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}
