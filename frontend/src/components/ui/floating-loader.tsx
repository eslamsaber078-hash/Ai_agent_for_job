import { Loader2 } from "lucide-react";
export function FloatingLoader({ label, progress }: { label: string; progress?: { done: number; total: number; label: string } | null }) {
  const known = !!progress && progress.total > 0;
  return <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-5 end-5 z-[70] w-72 max-w-[calc(100vw-2.5rem)] rounded-xl border bg-popover p-4 text-popover-foreground shadow-pop">
    <div className="flex items-center gap-3"><Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary motion-reduce:animate-none" /><span className="flex-1 text-sm font-semibold">{label}</span>{known && <span className="nums text-xs">{progress!.done}/{progress!.total}</span>}</div>
    {known && <><progress className="mt-3 h-2 w-full accent-primary" max={progress!.total} value={Math.min(progress!.total, Math.max(0, progress!.done))} /><p className="mt-1 break-words text-xs text-muted-foreground">{progress!.label}</p></>}
  </div>;
}
