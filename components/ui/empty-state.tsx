import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({ icon: Icon, title, description, action, onAction }: {
  icon: LucideIcon; title: string; description: string; action?: string; onAction?: () => void;
}) {
  return <div className="flex min-h-[260px] flex-col items-center justify-center px-6 py-10 text-center">
    <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#f2eef3] text-plum"><Icon size={21} /></div>
    <h3 className="text-sm font-bold text-ink">{title}</h3>
    <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">{description}</p>
    {action && onAction ? <Button className="mt-5" onClick={onAction}>{action}</Button> : null}
  </div>;
}
