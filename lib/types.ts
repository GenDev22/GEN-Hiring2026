export type Role = "owner" | "admin" | "teacher" | "accountant" | "staff";
export type StudentStatus = "active" | "on_leave" | "inactive";
export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export type FeeStatus = "paid" | "partial" | "due" | "overdue";
export type DeliveryStatus = "previewed" | "queued" | "sending" | "sent" | "delivered" | "failed" | "cancelled" | "unknown";

export interface Institution {
  id: string;
  name: string;
  city: string;
  timezone: string;
  currency: string;
  academicYear: string;
  phone: string;
  email: string;
  address: string;
  notificationSettings: {
    attendanceAlerts: boolean;
    feeReminders: boolean;
    testResults: boolean;
    announcements: boolean;
    weeklySummary: boolean;
  };
}

export interface Student {
  id: string;
  admissionNo: string;
  name: string;
  grade: string;
  batchId: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  email: string;
  status: StudentStatus;
  joinedOn: string;
  notes?: string;
}

export interface Teacher {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  status: "active" | "inactive";
  initials: string;
}

export interface Batch {
  id: string;
  name: string;
  course: string;
  subject: string;
  teacherId: string;
  schedule: string;
  capacity: number;
  status: "active" | "archived";
  studentIds: string[];
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  batchId: string;
  date: string;
  status: AttendanceStatus;
  markedAt: string;
}

export interface FeeRecord {
  id: string;
  studentId: string;
  installment: string;
  dueDate: string;
  amountMinor: number;
  paidMinor: number;
  status: FeeStatus;
}

export interface Payment {
  id: string;
  studentId: string;
  feeId?: string;
  amountMinor: number;
  paidAt: string;
  method: "UPI" | "Cash" | "Bank transfer" | "Card" | "Razorpay";
  reference: string;
  status: "paid" | "pending" | "failed";
}

export interface NotificationTemplate {
  id: string;
  name: string;
  category: "attendance" | "fees" | "academics" | "announcement";
  body: string;
  active: boolean;
}

export interface NotificationItem {
  id: string;
  studentId?: string;
  studentName: string;
  phone: string;
  template: string;
  body: string;
  channel: "WhatsApp";
  status: DeliveryStatus;
  createdAt: string;
}

export interface AcademicTest {
  id: string;
  name: string;
  subject: string;
  batchId: string;
  date: string;
  totalMarks: number;
  status: "upcoming" | "marks_due" | "published";
}

export interface Mark {
  id: string;
  testId: string;
  studentId: string;
  score: number;
}

export interface SyllabusTopic {
  id: string;
  subject: string;
  batchId: string;
  title: string;
  position: number;
  progress: number;
  status: "not_started" | "in_progress" | "complete";
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
  status: "draft" | "queued" | "sent";
}

export interface WorkspaceData {
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  batches: Batch[];
  attendance: AttendanceRecord[];
  fees: FeeRecord[];
  payments: Payment[];
  templates: NotificationTemplate[];
  notifications: NotificationItem[];
  tests: AcademicTest[];
  marks: Mark[];
  syllabus: SyllabusTopic[];
  announcements: Announcement[];
}

export interface StudentInput {
  name: string;
  admissionNo: string;
  grade: string;
  batchId: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
  email?: string;
  status?: StudentStatus;
}

export interface TeacherInput {
  name: string;
  email: string;
  phone: string;
  subject: string;
}

export interface BatchInput {
  name: string;
  course: string;
  subject: string;
  teacherId: string;
  schedule: string;
  capacity: number;
}
