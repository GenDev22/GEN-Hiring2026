import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-plum text-button-primary shadow-sm hover:bg-plum-dark focus-visible:ring-plum/30",
  secondary: "border border-line bg-surface text-ink hover:bg-line",
  ghost: "bg-transparent text-muted hover:bg-line hover:text-ink",
  danger: "bg-danger text-white hover:brightness-110",
  success: "bg-forest text-button-primary hover:brightness-110",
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
