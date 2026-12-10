import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-neutral-light text-neutral ring-line",
  plum: "bg-plum-light text-plum ring-line",
  green: "bg-forest-light text-forest ring-line",
  teal: "bg-teal-light text-teal ring-line",
  amber: "bg-amber-light text-amber ring-line",
  red: "bg-danger-light text-danger ring-line",
} as const;

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: keyof typeof tones; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}
