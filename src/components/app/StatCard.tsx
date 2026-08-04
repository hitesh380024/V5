import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sub,
  icon,
  color,
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <div className={cn("clay-soft flex items-center gap-4 p-5", className)}>
      {icon && (
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ background: color ?? "#FFE9CE", boxShadow: "var(--clay-shadow-soft)" }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="font-display truncate text-xl font-extrabold leading-tight">{value}</p>
        {sub && <p className="truncate text-xs font-semibold text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}
