import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-[#f2f0eb] text-[#656861] ring-[#e7e4dc]",
  plum: "bg-[#f1eaf3] text-[#674878] ring-[#e9dced]",
  green: "bg-[#e8f2ed] text-[#296653] ring-[#d9eae1]",
  teal: "bg-[#e8f2f0] text-[#337d73] ring-[#d8e9e6]",
  amber: "bg-[#fbf1e4] text-[#9a5c1d] ring-[#f2e3ce]",
  red: "bg-[#f9eae8] text-[#a9443d] ring-[#f0d8d5]",
} as const;

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: keyof typeof tones; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}
