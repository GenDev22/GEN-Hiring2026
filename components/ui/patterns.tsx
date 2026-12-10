import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AttendanceStatus, DeliveryStatus, FeeStatus, StudentStatus } from "@/lib/types";

export function PageHeader({ title, description, eyebrow, actions }: { title: string; description?: string; eyebrow?: string; actions?: ReactNode }) {
  return <div className="mb-6 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
      <h1 className="text-[24px] font-bold tracking-[-.045em] text-ink sm:text-[28px]">{title}</h1>
      {description ? <p className="mt-1.5 max-w-2xl text-[13px] leading-5 text-muted">{description}</p> : null}
    </div>
    {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
  </div>;
}

const statusTones = {
  present: "green", absent: "red", late: "amber", leave: "teal",
  paid: "green", partial: "amber", due: "amber", overdue: "red",
  active: "green", on_leave: "amber", inactive: "neutral",
  queued: "amber", sending: "amber", sent: "green", delivered: "green", failed: "red", previewed: "plum", cancelled: "neutral", unknown: "red",
  upcoming: "teal", marks_due: "amber", published: "green", archived: "neutral",
  draft: "neutral",
} as const;

export function StatusBadge({ status, label, className }: { status: AttendanceStatus | FeeStatus | StudentStatus | DeliveryStatus | "upcoming" | "marks_due" | "published" | "draft" | "archived"; label?: string; className?: string }) {
  const labels: Record<string, string> = {
    present: "Present", absent: "Absent", late: "Late", leave: "On leave", paid: "Paid", partial: "Part paid", due: "Due soon", overdue: "Overdue",
    active: "Active", on_leave: "On leave", inactive: "Inactive", queued: "Queued", sending: "Sending", sent: "Provider accepted", delivered: "Delivered", failed: "Failed", previewed: "Preview only", cancelled: "Cancelled", unknown: "Needs provider check",
    upcoming: "Upcoming", marks_due: "Marks due", published: "Published", draft: "Draft", archived: "Archived",
  };
  return <Badge tone={statusTones[status] ?? "neutral"} className={className}>{label ?? labels[status]}</Badge>;
}

const avatarColors = ["bg-[#e8eef3] text-[#4a6677]", "bg-[#f0e9f2] text-[#745482]", "bg-[#e9f1e8] text-[#456b4a]", "bg-[#f8eee3] text-[#9a672d]", "bg-[#e8f1ef] text-[#39746a]"];
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const color = avatarColors[(name.charCodeAt(0) + name.charCodeAt(name.length - 1)) % avatarColors.length];
  const sizing = size === "sm" ? "size-7 text-[9px]" : size === "lg" ? "size-12 text-sm" : "size-9 text-[10px]";
  return <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold", color, sizing, className)} aria-label={name}>{initials(name)}</span>;
}

export function SectionHeading({ title, description, action, className }: { title: string; description?: string; action?: ReactNode; className?: string }) {
  return <div className={cn("mb-4 flex items-end justify-between gap-3", className)}><div><h2 className="text-sm font-bold text-ink">{title}</h2>{description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}</div>{action}</div>;
}

export function Metric({ label, value, change, icon, tone = "plum" }: { label: string; value: string; change?: string; icon: ReactNode; tone?: "plum" | "green" | "teal" | "amber" }) {
  const colors = { plum: "bg-[#f1eaf3] text-plum", green: "bg-[#e8f2ed] text-forest", teal: "bg-[#e8f2f0] text-teal", amber: "bg-[#fbf1e4] text-amber" };
  return <div className="app-card min-w-0 p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3"><p className="text-[11px] font-semibold text-[#74766f]">{label}</p><span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", colors[tone])}>{icon}</span></div>
    <div className="mt-4 flex items-end justify-between gap-2"><p className="text-[24px] font-bold tracking-[-.045em] text-ink sm:text-[27px]">{value}</p>{change ? <span className="mb-1 rounded-md bg-[#edf4ef] px-1.5 py-1 text-[9px] font-semibold text-forest">{change}</span> : null}</div>
  </div>;
}
