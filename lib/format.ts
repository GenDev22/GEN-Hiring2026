import type { AttendanceStatus, FeeStatus } from "@/lib/types";

export function dateInIndia(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const value = typeof date === "string" ? new Date(`${date.slice(0, 10)}T12:00:00`) : date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(options ?? {}),
  }).format(value);
}

export function formatDateLong(date: string | Date): string {
  const value = typeof date === "string" ? new Date(`${date.slice(0, 10)}T12:00:00`) : date;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

export function formatINR(minor: number, compact = false): string {
  const rupees = minor / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    notation: compact && rupees >= 100_000 ? "compact" : "standard",
  }).format(rupees);
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function attendanceLabel(status: AttendanceStatus): string {
  return ({ present: "Present", absent: "Absent", late: "Late", leave: "On leave" })[status];
}

export function feeLabel(status: FeeStatus): string {
  return ({ paid: "Paid", partial: "Part paid", due: "Due soon", overdue: "Overdue" })[status];
}

export function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function downloadCsv(filename: string, rows: Array<Array<string | number>>): void {
  const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
