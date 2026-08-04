import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthLabel, monthKeyOf, shiftMonth, type MonthKey } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MonthSwitcher({
  month,
  onChange,
  className,
}: {
  month: MonthKey;
  onChange: (m: MonthKey) => void;
  className?: string;
}) {
  const isCurrent = month === monthKeyOf(new Date());
  return (
    <div
      className={cn(
        "clay-chip inline-flex items-center gap-1 bg-card p-1.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, -1))}
        className="clay-btn flex h-9 w-9 items-center justify-center bg-[#FFE9CE] text-foreground"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[7.5rem] px-2 text-center text-sm font-extrabold">
        {formatMonthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, 1))}
        disabled={isCurrent}
        className="clay-btn flex h-9 w-9 items-center justify-center bg-[#FFE9CE] text-foreground disabled:opacity-40"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
