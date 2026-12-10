import type { AttendanceRecord, FeeRecord } from "@/lib/types";

export function calculateFeeTotals(fees: FeeRecord[]) {
  const billedMinor = fees.reduce((sum, fee) => sum + Math.max(0, fee.amountMinor), 0);
  const collectedMinor = fees.reduce((sum, fee) => sum + Math.min(Math.max(0, fee.paidMinor), Math.max(0, fee.amountMinor)), 0);
  return { billedMinor, collectedMinor, outstandingMinor: Math.max(0, billedMinor - collectedMinor) };
}

export function attendanceKey(record: Pick<AttendanceRecord, "batchId" | "studentId" | "date">): string {
  return `${record.batchId}:${record.studentId}:${record.date}`;
}

/** Idempotent client-side merge. The database also enforces the same key with a unique constraint. */
export function upsertAttendanceRecord(records: AttendanceRecord[], next: AttendanceRecord): AttendanceRecord[] {
  const key = attendanceKey(next);
  const existing = records.findIndex((record) => attendanceKey(record) === key);
  if (existing < 0) return [...records, next];
  return records.map((record, index) => index === existing ? next : record);
}

export function isInInstitution<T extends { institution_id?: string | null }>(row: T, institutionId: string): boolean {
  return Boolean(institutionId) && row.institution_id === institutionId;
}

/** Fail closed when callers forget the active tenant identifier. RLS remains the enforcement boundary. */
export function requireInstitutionId(institutionId: string | null | undefined): string {
  if (!institutionId?.trim()) throw new Error("An active institution is required for this operation.");
  return institutionId;
}
