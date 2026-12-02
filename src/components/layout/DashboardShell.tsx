import { cn } from "@/lib/utils";

/** Shared horizontal bounds for dashboard pages. */
export const dashboardShellClass =
  "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8";

export function DashboardShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn(dashboardShellClass, className)}>{children}</div>;
}

export function DashboardMain({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main className={cn("pt-5 pb-24 sm:pt-7 lg:py-8 lg:pb-10", className)}>
      <DashboardShell>{children}</DashboardShell>
    </main>
  );
}
