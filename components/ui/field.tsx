import * as React from "react";
import { cn } from "@/lib/utils";

export function Field({ label, hint, error, htmlFor, required, children, className }: {
  label: string; hint?: string; error?: string; htmlFor?: string; required?: boolean; children: React.ReactNode; className?: string;
}) {
  return <div className={cn("min-w-0", className)}>
    <label htmlFor={htmlFor} className="field-label">{label}{required ? <span className="ml-1 text-[#a9443d]" aria-label="required">*</span> : null}</label>
    {children}
    {error ? <p className="mt-1.5 text-xs font-medium text-[#a9443d]" role="alert">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
  </div>;
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn("input-control", className)} {...props} />;
});
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn("input-control min-h-[96px] resize-y", className)} {...props} />;
});
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return <select ref={ref} className={cn("input-control appearance-none", className)} {...props}>{children}</select>;
});
