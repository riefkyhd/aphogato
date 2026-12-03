import { DashboardPageShell, Skeleton } from "@/components/loading/Skeleton";

export default function InvoicesLoading() {
  return (
    <DashboardPageShell label="Loading invoice">
      <div className="lg:hidden mb-6 flex items-center gap-5 border-b border-border pb-2.5 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-16 shrink-0" />
        ))}
      </div>
      <header className="mb-8 border-b border-border pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-7 w-36 sm:h-8" />
            <Skeleton className="h-4 w-full max-w-xl" />
          </div>
          <Skeleton className="h-9 w-24" />
        </div>
      </header>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 xl:gap-8 items-start">
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
        <Skeleton className="h-[520px] w-full" />
      </div>
    </DashboardPageShell>
  );
}
