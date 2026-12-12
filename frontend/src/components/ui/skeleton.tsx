import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg bg-muted", className)}>
      <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-background/70 to-transparent" />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-foreground",
        className
      )}
    />
  );
}

/** A real percentage is shown only when the caller knows the completed work. */
export function CircularLoading({ label, progress }: { label: string; progress?: number }) {
  const known = typeof progress === "number" && Number.isFinite(progress);
  const pct = known ? Math.max(0, Math.min(100, Math.round(progress!))) : 0;
  return (
    <div role={known ? "progressbar" : "status"} aria-label={label} aria-valuemin={known ? 0 : undefined} aria-valuemax={known ? 100 : undefined} aria-valuenow={known ? pct : undefined} className="flex flex-col items-center justify-center gap-2 py-5">
      <div className="relative grid h-[76px] w-[76px] place-items-center">
        <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted-foreground/20" />
          <g className={known ? "" : "origin-center animate-spin motion-reduce:animate-none"}><circle cx="40" cy="40" r="34" fill="none" stroke="#cf875f" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={known ? `${pct * 2.136} 213.6` : "55 213.6"} transform="rotate(-90 40 40)" className="transition-all duration-300" /></g>
        </svg>
        <span className="nums text-lg font-semibold">{known ? `${pct}%` : "···"}</span>
      </div>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </div>
  );
}

export function JobCardSkeleton() {
  return <div aria-hidden="true" className="job-tile space-y-4 rounded-xl border p-4">
    <div className="flex items-center gap-3"><Skeleton className="h-10 w-10 shrink-0"/><div className="flex-1 space-y-2"><Skeleton className="h-3 w-2/3"/><Skeleton className="h-2 w-1/2"/></div></div>
    <Skeleton className="h-5 w-4/5"/><Skeleton className="h-3 w-1/2"/>
    <div className="space-y-2"><Skeleton className="h-3 w-full"/><Skeleton className="h-3 w-3/4"/></div>
    <div className="flex gap-2"><Skeleton className="h-6 w-16"/><Skeleton className="h-6 w-16"/></div>
    <div className="flex gap-2 border-t pt-3"><Skeleton className="h-8 flex-[2]"/><Skeleton className="h-8 flex-1"/></div>
  </div>;
}
