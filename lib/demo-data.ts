import { dateInIndia } from "@/lib/format";
import type { WorkspaceData } from "@/lib/types";

const today = dateInIndia();
const names = [
  "Aarav Mehta", "Anaya Kulkarni", "Ishaan Shah", "Diya Nair", "Kabir Joshi", "Saanvi Deshmukh",
  "Reyansh Patil", "Aadhya Iyer", "Vivaan Rao", "Myra Kapoor", "Arjun Bhosale", "Kiara Menon",
  "Advait Jadhav", "Sara Khan", "Atharv Pawar", "Tara Pillai", "Krish Malhotra", "Aanya Sethi",
  "Rudra Chavan", "Mira Reddy", "Neil Gokhale", "Ira Fernandes", "Omkar Shinde", "Riya Bose",
];
const guardians = [
  "Sonal", "Nitin", "Priya", "Suresh", "Pooja", "Amit", "Neha", "Rahul", "Meera", "Vikram", "Kavita", "Rohan",
];
const batchIds = ["batch-jee-10", "batch-maths-9", "batch-neet-11", "batch-science-8"];
const grades = ["Grade 10", "Grade 9", "Grade 11", "Grade 8"];
const monthsAgo = (days: number) => {
  const date = new Date(`${today}T12:00:00`);
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
};

const students = names.map((name, index) => ({
  id: `student-${String(index + 1).padStart(3, "0")}`,
  admissionNo: `CP${String(2601 + index)}`,
  name,
  grade: grades[index % 4],
  batchId: batchIds[index % 4],
  guardianName: `${guardians[index % guardians.length]} ${name.split(" ").at(-1)}`,
  guardianPhone: `+91 98${String(63120410 + index * 327).slice(0, 8)}`,
  guardianEmail: `parent${index + 1}@example.in`,
  email: `student${index + 1}@example.in`,
  status: index === 17 ? "on_leave" as const : index === 23 ? "inactive" as const : "active" as const,
  joinedOn: monthsAgo(40 + index * 7),
}));

const fees = students.map((student, index) => {
  const amount = 420000 + (index % 4) * 35000;
  const paid = index < 8 ? amount : index < 11 ? Math.round(amount * 0.45) : 0;
  const dueDate = index < 7 ? monthsAgo(14) : index < 11 ? today : monthsAgo(index % 2 === 0 ? 11 : -5);
  return {
    id: `fee-${student.id}`,
    studentId: student.id,
    installment: "December tuition",
    dueDate,
    amountMinor: amount,
    paidMinor: paid,
    status: paid >= amount ? "paid" as const : paid > 0 ? "partial" as const : dueDate < today ? "overdue" as const : "due" as const,
  };
});

export const DEMO_WORKSPACE: WorkspaceData = {
  institution: {
    id: "demo-institution-pune",
    name: "BrightPath Academy",
    city: "Pune, Maharashtra",
    timezone: "Asia/Kolkata",
    currency: "INR",
    academicYear: "2026–27",
    phone: "+91 20 4120 8800",
    email: "hello@brightpath.example",
    address: "14, Prabhat Road, Deccan Gymkhana, Pune 411004",
    notificationSettings: { attendanceAlerts: true, feeReminders: true, testResults: true, announcements: true, weeklySummary: false },
  },
  students,
  teachers: [
    { id: "teacher-ananya", name: "Ananya Rao", email: "ananya@brightpath.example", phone: "+91 98220 11041", subject: "Mathematics", status: "active", initials: "AR" },
    { id: "teacher-rohan", name: "Rohan Kulkarni", email: "rohan@brightpath.example", phone: "+91 98220 11042", subject: "Physics", status: "active", initials: "RK" },
    { id: "teacher-meera", name: "Meera Shah", email: "meera@brightpath.example", phone: "+91 98220 11043", subject: "Biology", status: "active", initials: "MS" },
    { id: "teacher-kabir", name: "Kabir Nair", email: "kabir@brightpath.example", phone: "+91 98220 11044", subject: "Science", status: "active", initials: "KN" },
  ],
  batches: [
    { id: batchIds[0], name: "JEE Foundations · 10A", course: "JEE Foundations", subject: "Physics & Maths", teacherId: "teacher-rohan", schedule: "Mon, Wed, Fri · 4:00 PM", capacity: 18, status: "active", studentIds: students.filter((s) => s.batchId === batchIds[0]).map((s) => s.id) },
    { id: batchIds[1], name: "Maths Excellence · 9B", course: "Mathematics", subject: "Mathematics", teacherId: "teacher-ananya", schedule: "Tue, Thu, Sat · 5:30 PM", capacity: 18, status: "active", studentIds: students.filter((s) => s.batchId === batchIds[1]).map((s) => s.id) },
    { id: batchIds[2], name: "NEET Biology · 11A", course: "NEET Preparation", subject: "Biology", teacherId: "teacher-meera", schedule: "Mon, Wed, Fri · 6:00 PM", capacity: 16, status: "active", studentIds: students.filter((s) => s.batchId === batchIds[2]).map((s) => s.id) },
    { id: batchIds[3], name: "Science Explorers · 8A", course: "Foundation Science", subject: "Science", teacherId: "teacher-kabir", schedule: "Tue, Thu · 4:00 PM", capacity: 20, status: "active", studentIds: students.filter((s) => s.batchId === batchIds[3]).map((s) => s.id) },
  ],
  attendance: Array.from({ length: 7 }, (_, dayIndex) => {
    const date = monthsAgo(dayIndex);
    return students.map((student, index) => ({
      id: `attendance-${student.id}-${date}`,
      studentId: student.id,
      batchId: student.batchId,
      date,
      status: index < 17 + (dayIndex % 3) ? "present" as const : index < 20 + (dayIndex % 3) ? "late" as const : index < 22 ? "absent" as const : index === 22 ? "leave" as const : "present" as const,
      markedAt: `${date}T10:05:00+05:30`,
    }));
  }).flat(),
  fees,
  payments: students.slice(0, 10).map((student, index) => ({
    id: `payment-${student.id}`,
    studentId: student.id,
    feeId: `fee-${student.id}`,
    amountMinor: index < 8 ? fees[index].amountMinor : fees[index].paidMinor,
    paidAt: `${monthsAgo(index % 7)}T${String(9 + index).padStart(2, "0")}:20:00+05:30`,
    method: (["UPI", "UPI", "Cash", "Bank transfer", "UPI", "Card", "Cash", "UPI", "UPI", "Cash"] as const)[index],
    reference: `BP-${String(4890 + index)}`,
    status: "paid" as const,
  })),
  templates: [
    { id: "template-absent", name: "Absence alert", category: "attendance", body: "Hi {{parent_name}}, {{student_name}} was marked absent from {{batch_name}} today. Reply here if you need any help. — BrightPath Academy", active: true },
    { id: "template-late", name: "Late arrival", category: "attendance", body: "Hello {{parent_name}}, {{student_name}} arrived late to {{batch_name}} today at {{time}}. — BrightPath Academy", active: true },
    { id: "template-fee", name: "Fee reminder", category: "fees", body: "Hi {{parent_name}}, a friendly reminder that {{amount}} for {{student_name}} is due on {{due_date}}. Pay at the academy office or ask us for a secure payment link. — BrightPath Academy", active: true },
    { id: "template-receipt", name: "Payment receipt", category: "fees", body: "Payment received: {{amount}} for {{student_name}} on {{date}}. Receipt {{receipt_no}}. Thank you! — BrightPath Academy", active: true },
    { id: "template-test", name: "Test marks", category: "academics", body: "{{student_name}} scored {{marks}}/{{total_marks}} in {{test_name}}. We have shared feedback with the student. — BrightPath Academy", active: true },
  ],
  notifications: [
    { id: "notice-1", studentId: students[20].id, studentName: students[20].guardianName, phone: students[20].guardianPhone, template: "Absence alert", body: "Today’s absence update is ready to review.", channel: "WhatsApp", status: "queued", createdAt: `${today}T08:35:00+05:30` },
    { id: "notice-2", studentId: students[21].id, studentName: students[21].guardianName, phone: students[21].guardianPhone, template: "Fee reminder", body: "A December fee reminder is ready for review.", channel: "WhatsApp", status: "previewed", createdAt: `${today}T08:14:00+05:30` },
    { id: "notice-3", studentId: students[7].id, studentName: students[7].guardianName, phone: students[7].guardianPhone, template: "Payment receipt", body: "Receipt preview is ready for review. No message was sent.", channel: "WhatsApp", status: "previewed", createdAt: `${monthsAgo(1)}T12:10:00+05:30` },
  ],
  tests: [
    { id: "test-physics-mock", name: "Weekly Physics Mock", subject: "Physics", batchId: batchIds[0], date: monthsAgo(-3), totalMarks: 100, status: "upcoming" },
    { id: "test-algebra", name: "Algebra & Functions", subject: "Mathematics", batchId: batchIds[1], date: monthsAgo(-6), totalMarks: 50, status: "upcoming" },
    { id: "test-botany", name: "Botany Unit Test", subject: "Biology", batchId: batchIds[2], date: monthsAgo(4), totalMarks: 80, status: "marks_due" },
    { id: "test-science", name: "Matter Around Us", subject: "Science", batchId: batchIds[3], date: monthsAgo(10), totalMarks: 40, status: "published" },
  ],
  marks: students.slice(0, 8).map((student, index) => ({ id: `mark-${student.id}`, testId: "test-science", studentId: student.id, score: 29 + ((index * 7) % 12) })),
  syllabus: [
    { id: "topic-algebra-1", subject: "Mathematics", batchId: batchIds[1], title: "Linear equations & inequalities", position: 1, progress: 100, status: "complete" },
    { id: "topic-algebra-2", subject: "Mathematics", batchId: batchIds[1], title: "Polynomials and factorisation", position: 2, progress: 72, status: "in_progress" },
    { id: "topic-algebra-3", subject: "Mathematics", batchId: batchIds[1], title: "Coordinate geometry", position: 3, progress: 0, status: "not_started" },
    { id: "topic-physics-1", subject: "Physics", batchId: batchIds[0], title: "Motion and laws of motion", position: 1, progress: 84, status: "in_progress" },
    { id: "topic-physics-2", subject: "Physics", batchId: batchIds[0], title: "Work, energy & power", position: 2, progress: 28, status: "in_progress" },
    { id: "topic-biology-1", subject: "Biology", batchId: batchIds[2], title: "Cell structure and function", position: 1, progress: 100, status: "complete" },
    { id: "topic-biology-2", subject: "Biology", batchId: batchIds[2], title: "Plant physiology", position: 2, progress: 60, status: "in_progress" },
    { id: "topic-science-1", subject: "Science", batchId: batchIds[3], title: "Matter around us", position: 1, progress: 100, status: "complete" },
  ],
  announcements: [
    { id: "announcement-1", title: "Winter break schedule", body: "Classes will follow the regular schedule through 23 December.", audience: "All families", createdAt: `${today}T09:00:00+05:30`, status: "queued" },
    { id: "announcement-2", title: "Saturday doubt-solving session", body: "Extra maths support this Saturday at 11 AM.", audience: "Maths Excellence · 9B", createdAt: `${monthsAgo(1)}T13:30:00+05:30`, status: "sent" },
  ],
};
