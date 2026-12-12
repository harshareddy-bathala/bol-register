// Grey placeholders while data loads, shaped like what will arrive.
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`skeleton block rounded-xl ${className}`} />
}

/** A stack of card-shaped placeholders (due list, people list, visits). */
export function SkeletonCards({ count = 3, label }: { count?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-2.5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** The size of TodaySummary (ring + two lines), held while Today loads so nothing below moves. */
export function SkeletonSummary() {
  return (
    <div aria-hidden className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-3.5 w-2/5" />
      </div>
    </div>
  )
}
