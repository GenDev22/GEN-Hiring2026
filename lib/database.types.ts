export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row extends Record<string, unknown>> = {
  Row: Row;
  Insert: Partial<Row> & Record<string, unknown>;
  Update: Partial<Row> & Record<string, unknown>;
  Relationships: Array<{ foreignKeyName: string; columns: string[]; isOneToOne?: boolean; referencedRelation: string; referencedColumns: string[] }>;
};

type TenantRow = { id: string; institution_id: string; created_at: string; updated_at?: string | null };

export type Database = {
  public: {
    Tables: {
      institutions: Table<{ id: string; name: string; slug: string; city: string | null; timezone: string; currency: string; academic_year: string | null; phone: string | null; email: string | null; address: string | null; notification_settings: Json; created_at: string; updated_at: string }>;
      institution_members: Table<{ id: string; institution_id: string; user_id: string; role: "owner" | "admin" | "teacher" | "accountant" | "staff"; full_name: string | null; email: string | null; phone: string | null; is_active: boolean; created_at: string }>;
      subjects: Table<TenantRow & { name: string; code: string | null; description: string | null; is_active: boolean }>;
      teachers: Table<TenantRow & { member_id: string | null; full_name: string; email: string | null; phone: string | null; primary_subject_id: string | null; status: "active" | "inactive"; archived_at: string | null }>;
      batches: Table<TenantRow & { name: string; course: string; subject_id: string | null; teacher_id: string | null; schedule: Json; capacity: number; status: "active" | "archived"; archived_at: string | null }>;
      students: Table<TenantRow & { admission_no: string; full_name: string; grade: string; batch_id: string | null; primary_guardian_name: string | null; primary_guardian_phone: string | null; primary_guardian_email: string | null; email: string | null; status: "active" | "on_leave" | "inactive"; joined_on: string; archived_at: string | null; notes: string | null }>;
      guardian_contacts: Table<TenantRow & { full_name: string; phone: string; email: string | null; relationship: string | null; preferred_channel: string; is_primary: boolean }>;
      student_guardians: Table<{ institution_id: string; student_id: string; guardian_id: string; created_at: string }>;
      enrollments: Table<TenantRow & { student_id: string; batch_id: string; starts_on: string; ends_on: string | null; status: "active" | "completed" | "withdrawn"; fee_plan_id: string | null }>;
      attendance: Table<TenantRow & { student_id: string; batch_id: string; attendance_date: string; status: "present" | "absent" | "late" | "leave"; marked_by: string | null; notes: string | null; marked_at: string }>;
      fee_plans: Table<TenantRow & { name: string; amount_minor: number; currency: string; frequency: string; is_active: boolean }>;
      fee_installments: Table<TenantRow & { fee_plan_id: string | null; student_id: string; label: string; amount_minor: number; paid_minor: number; due_on: string; status: "paid" | "partial" | "due" | "overdue"; created_by: string | null }>;
      payments: Table<TenantRow & { fee_installment_id: string | null; student_id: string; amount_minor: number; currency: string; paid_at: string | null; method: string; provider: string | null; provider_payment_id: string | null; receipt_no: string; status: "pending" | "paid" | "failed"; recorded_by: string | null; notes: string | null }>;
      payment_links: Table<TenantRow & { student_id: string; fee_installment_id: string | null; provider: string; provider_link_id: string | null; url: string | null; amount_minor: number; currency: string; status: string; expires_at: string | null; created_by: string | null }>;
      notification_templates: Table<TenantRow & { name: string; category: string; body: string; is_active: boolean; meta_template_name: string | null }>;
      notification_queue: Table<TenantRow & { student_id: string | null; guardian_id: string | null; channel: string; template_id: string | null; destination: string; rendered_body: string; status: string; scheduled_at: string | null; sent_at: string | null; provider_message_id: string | null; error_message: string | null; created_by: string | null }>;
      communication_logs: Table<TenantRow & { student_id: string | null; channel: string; direction: string; body: string; status: string; provider_message_id: string | null; created_by: string | null }>;
      syllabus_topics: Table<TenantRow & { subject_id: string; batch_id: string | null; title: string; position: number; progress: number; status: string; completed_at: string | null }>;
      tests: Table<TenantRow & { name: string; subject_id: string | null; batch_id: string; test_date: string; total_marks: number; status: "upcoming" | "marks_due" | "published" }>;
      marks: Table<TenantRow & { test_id: string; student_id: string; score: number | null; feedback: string | null; entered_by: string | null; updated_at: string }>;
      announcements: Table<TenantRow & { title: string; body: string; audience: string; status: "draft" | "queued" | "sent"; created_by: string | null; created_at: string }>;
      audit_logs: Table<{ id: string; institution_id: string; actor_id: string | null; action: string; entity_type: string; entity_id: string | null; metadata: Json; created_at: string }>;
      webhook_event_receipts: Table<{ id: string; institution_id: string; provider: string; provider_event_id: string; event_type: string; payload: Json; processed_at: string | null; created_at: string }>;
    };
    Views: Record<string, never>;
    Functions: {
      bootstrap_institution: { Args: { p_name: string; p_timezone?: string; p_currency?: string; p_city?: string | null }; Returns: string };
      record_manual_payment: { Args: { p_institution_id: string; p_student_id: string; p_installment_id: string; p_amount_minor: number; p_method: string; p_reference?: string | null }; Returns: string };
      process_razorpay_webhook: { Args: { p_event_id: string; p_event_type: string; p_provider_link_id: string; p_provider_payment_id: string | null; p_amount_minor: number; p_currency: string | null; p_paid_at: string | null; p_payload: Json }; Returns: boolean };
      user_has_institution_access: { Args: { p_institution_id: string }; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
