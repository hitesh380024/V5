import { ExpenseDialog, useExpenseDialog } from "@/components/expense/ExpenseDialog";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { AlertTriangle, CalendarClock, Loader2, Plus, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { categoryMeta, FREQUENCIES, type Frequency } from "@/lib/categories";
import { requestBackup } from "@/lib/backupTrigger";
import { formatINR } from "@/lib/format";
import { daysUntil, monthlyEstimate, nextDueDate } from "@/lib/recurring";
import { useApp } from "@/lib/store";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

function dueLabel(e: Expense): string {
  const next = nextDueDate(e);
  if (!next) return "paused";
  const days = daysUntil(next);
  if (days === 0) return "due today";
  if (days === 1) return "due tomorrow";
  if (days < 0) return "overdue";
  return `next · ${next.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
}

export default function Recurring() {
  const { expenses, toggleRecurring } = useApp();
  const dialog = useExpenseDialog();
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const recurring = useMemo(
    () => expenses.filter((e) => e.recurring),
    [expenses],
  );

  const byFrequency = useMemo(() => {
    const map = new Map<Frequency, { count: number; total: number }>();
    for (const e of recurring) {
      const f = (e.frequency as Frequency) ?? "monthly";
      const cur = map.get(f) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += e.active === false ? 0 : monthlyEstimate(e);
      map.set(f, cur);
    }
    return map;
  }, [recurring]);

  const totalMonthly = useMemo(
    () => recurring.reduce((s, e) => s + monthlyEstimate(e), 0),
    [recurring],
  );
  const pausedCount = recurring.filter((e) => e.active === false).length;

  const handleToggle = (e: Expense) => {
    setTogglingId(e._id);
    try {
      toggleRecurring(e._id);
      toast.success(e.active === false ? "Re-activated" : "Paused");
      requestBackup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Recurring"
        subtitle="Set bills & income once — they count in every monthly total"
        actions={
          <button
            type="button"
            onClick={() => dialog.openAdd("expense")}
            className="clay-btn flex h-11 items-center gap-2 bg-primary px-5 text-sm font-extrabold text-primary-foreground"
          >
            <RefreshCw className="h-4 w-4" /> New recurring
          </button>
        }
      />

      {/* summary */}
      <div className="clay mb-6 grid gap-4 p-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
            Recurring commitment
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold">{formatINR(totalMonthly)}</p>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">per month, roughly</p>
        </div>
        <div className="flex flex-wrap content-center gap-2">
          {FREQUENCIES.map((f) => {
            const data = byFrequency.get(f.id);
            if (!data) return null;
            return (
              <span key={f.id} className="clay-chip bg-card px-3 py-1.5 text-xs font-extrabold">
                {f.label} · {data.count}× · {formatINR(data.total)}
              </span>
            );
          })}
          {pausedCount > 0 && (
            <span className="clay-chip flex items-center gap-1 bg-[#FBE3E3] px-3 py-1.5 text-xs font-extrabold text-[#a03a2f]">
              <AlertTriangle className="h-3 w-3" /> {pausedCount} paused
            </span>
          )}
        </div>
      </div>

      {/* list */}
      {recurring.length === 0 ? (
        <EmptyState
          emoji="🔁"
          title="No recurring entries yet"
          description="Add rent, EMI, SIPs, recharges or your salary — set the frequency once and PaisaTrack does the rest."
        >
          <button
            type="button"
            onClick={() => dialog.openAdd("expense")}
            className="clay-btn flex items-center gap-2 bg-primary px-6 py-3 text-sm font-extrabold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Add a recurring entry
          </button>
        </EmptyState>
      ) : (
        <div className="space-y-2.5">
          {recurring.map((e) => {
            const meta = categoryMeta(e.category, e.type);
            const isIncome = e.type === "income";
            const paused = e.active === false;
            return (
              <div
                key={e._id}
                className={cn(
                  "clay-soft flex flex-wrap items-center gap-3.5 p-4 transition-all",
                  paused && "opacity-60",
                )}
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg"
                  style={{ background: meta.color, boxShadow: "var(--clay-shadow-soft)" }}
                >
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold">
                    {e.description || meta.label}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFE9CE] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#7a4a21]"
                    >
                      <RefreshCw className="h-2.5 w-2.5" />
                      {e.frequency}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3 w-3" />
                      {paused ? "paused" : dueLabel(e)}
                    </span>
                    {e.paymentMethod && <span>· {e.paymentMethod}</span>}
                  </p>
                </div>
                <p
                  className={cn(
                    "text-sm font-extrabold tabular-nums",
                    isIncome ? "text-[#2b7a4b]" : "text-[#c2402f]",
                  )}
                >
                  {isIncome ? "+" : "−"}
                  {formatINR(e.amount)}
                  <span className="block text-right text-[10px] font-bold uppercase text-muted-foreground">
                    {e.frequency === "daily" ? "/day" : e.frequency === "weekly" ? "/week" : e.frequency === "yearly" ? "/year" : "/month"}
                  </span>
                </p>
                <div className="flex items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!paused}
                      onChange={() => handleToggle(e)}
                      disabled={togglingId === e._id}
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        "flex h-6 w-11 items-center rounded-full p-0.5 transition-colors",
                        paused ? "bg-input" : "bg-primary",
                      )}
                    >
                      <span
                        className={cn(
                          "h-5 w-5 rounded-full bg-white shadow transition-transform",
                          paused ? "translate-x-0" : "translate-x-5",
                        )}
                      />
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => dialog.openEdit(e)}
                    className="clay-btn h-9 w-9 bg-[#F4E8D7] text-muted-foreground"
                    aria-label="Edit recurring entry"
                  >
                    ✏️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExpenseDialog state={dialog.state} onClose={dialog.close} />
    </div>
  );
}
