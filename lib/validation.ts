import { z } from "zod";

const phoneSchema = z.string().trim().min(8, "Enter a phone number").max(20, "Phone number is too long").regex(/^\+?[0-9 ()-]+$/, "Use digits and an optional + country code");

export const studentSchema = z.object({
  name: z.string().trim().min(2, "Enter the student's full name").max(120),
  admissionNo: z.string().trim().min(1, "Admission number is required").max(40),
  grade: z.string().trim().min(1, "Select a grade or class").max(80),
  batchId: z.string().min(1, "Choose a batch"),
  guardianName: z.string().trim().min(2, "Parent or guardian name is required").max(120),
  guardianPhone: phoneSchema,
  guardianEmail: z.union([z.string().trim().email(), z.literal("")]).optional(),
  email: z.union([z.string().trim().email(), z.literal("")]).optional(),
});

export const teacherSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: phoneSchema,
  subject: z.string().trim().min(2).max(100),
});

export const batchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  course: z.string().trim().min(2).max(120),
  subject: z.string().trim().min(2).max(100),
  teacherId: z.string().min(1, "Assign a teacher"),
  schedule: z.string().trim().min(3).max(160),
  capacity: z.coerce.number().int().min(1).max(300),
});

export const paymentLinkSchema = z.object({
  institutionId: z.string().uuid(),
  studentId: z.string().uuid(),
  feeInstallmentId: z.string().uuid().optional(),
  amountMinor: z.number().int().positive().max(100_000_000),
  currency: z.enum(["INR"]),
  provider: z.enum(["razorpay", "upi"]),
  description: z.string().trim().min(3).max(180),
});

export const whatsappSendSchema = z.object({
  institutionId: z.string().uuid(),
  to: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, "Use an international phone number, such as +919876543210"),
  templateName: z.string().trim().regex(/^[a-z0-9_]{1,512}$/),
  languageCode: z.string().trim().regex(/^[a-z]{2,3}(?:_[A-Z]{2})?$/).default("en"),
  parameters: z.array(z.string().max(1024)).max(20).default([]),
});
