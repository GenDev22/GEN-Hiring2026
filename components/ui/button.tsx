import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-plum text-white shadow-sm hover:bg-plum-dark focus-visible:ring-plum/30",
  secondary: "border border-line bg-white text-ink hover:bg-stone-50",
  ghost: "bg-transparent text-[#656861] hover:bg-[#f3f1eb] hover:text-ink",
  danger: "bg-[#a9443d] text-white hover:bg-[#913a34]",
  success: "bg-forest text-white hover:bg-[#215744]",
};
const sizes: Record<Size, string> = {
  sm: "h-8 rounded-lg px-3 text-xs",
  md: "h-10 rounded-xl px-3.5 text-sm",
  lg: "h-11 rounded-xl px-5 text-sm",
  icon: "size-9 rounded-xl p-0",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", type = "button", ...props }, ref,
) {
  return <button ref={ref} type={type} className={cn("inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-50", variants[variant], sizes[size], className)} {...props} />;
});
