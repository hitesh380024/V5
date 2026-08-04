import { ExpenseDialog, useExpenseDialog } from "@/components/expense/ExpenseDialog";
import { ExpenseListItem } from "@/components/expense/ExpenseListItem";
import { EmptyState } from "@/components/app/EmptyState";
import { MonthSwitcher } from "@/components/app/MonthSwitcher";
import { StatCard } from "@/components/app/StatCard";
import {
  ArrowUpRight,
  Loader2,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { categoryMeta } from "@/lib/categories";
import { requestBackup } from "@/lib/backupTrigger";
import { formatFullMonthLabel, formatINR, formatINRCompact, monthKeyOf } from "@/lib/format";
import { monthSummary } from "@/lib/recurring";
import { useApp } from "@/lib/store";
import type { Expense } from "@/lib/types";

function Donut({ expenses, monthKey }: { expenses: Expense[]; monthKey: string }) {
  const [yStr, mStr] = monthKey.split("-");
  const year = Number(yStr);
  const month = Number(mStr) - 1; // 0-based

  const byCat = new Map<string, number>();
  let total = 0;
  for (const e of expenses) {
    if (e.type !== "expense") continue;
    const [ey, em] = e.date.split("-").map(Number);
    if (e.recurring) {
      // recurring counts once whenever it's started and active in this month
      if (ey > year || (ey === year && em - 1 > month)) continue;
      if (e.active === false) continue;
    } else if (ey !== year || em - 1 !== month) {
      continue;
    }
    const cost = e.amount;
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + cost);
    total += cost;
  }

  if (total <= 0) {
    return (
      <div className="flex h-40 items-center justify-center text-center text-sm font-bold text-muted-foreground">
        No expenses yet this month
      </div>
    );
  }

  const entries = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const colors = entries.map(([id]) => categoryMeta(id).color);
  const stops = entries.map(([, v], i) => {
    const start = i === 0 ? 0 : entries.slice(0, i).reduce((s, [, x]) => s + (x / total) * 100, 0);
    const end = start + (v / total) * 100;
    return `${colors[i]} ${start}% ${end}%`;
  });
  const gradient = `conic-gradient(${stops.join(", ")})`;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div
        className="relative h-40 w-40 shrink-0 rounded-full"
        style={{ background: gradient, boxShadow: "var(--clay-shadow-inset)" }}
      >
        <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-card text-center">
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">
            spent
          </span>
          <span className="font-display text-lg font-extrabold">{formatINRCompact(total)}</span>
        </div>
      </div>
      <ul className="w-full flex-1 space-y-2">
        {entries.slice(0, 6).map(([id, v]) => {
          const meta = categoryMeta(id);
          return (
            <li key={id} className="flex items-center gap-2 text-sm">
              <span className="h-3 w-3 rounded-full" style={{ background: meta.color, boxShadow: "var(--clay-shadow-soft)" }} />
              <span className="flex-1 truncate font-semibold">{meta.emoji} {meta.label}</span>
              <span className="font-extrabold">{Math.round((v / total) * 100)}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Overview() {
  const { expenses, seedDemoData } = useApp();
  const [month, setMonth] = useState(monthKeyOf(new Date()));
  const dialog = useExpenseDialog();
  const [seeding, setSeeding] = useState(false);

  const summary = useMemo(() => monthSummary(expenses, month), [expenses, month]);

  const recent = useMemo(
    () =>
      expenses
        .filter((e) => !e.recurring || e.active !== false)
        .slice(0, 6),
    [expenses],
  );

  const handleSeed = () => {
    setSeeding(true);
    try {
      const n = seedDemoData();
      toast.success(`Added ${n} sample entries — explore the reports!`);
      requestBackup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add samples");
    } finally {
      setSeeding(false);
    }
  };

  const hasAny = expenses.length > 0;
  const savings = (summary?.income ?? 0) - (summary?.spent ?? 0);
  const recurringMonthly = expenses
    .filter((e) => e.recurring && e.active !== false)
    .reduce(
      (s, e) =>
        s +
        (e.frequency === "daily"
          ? e.amount * 30
          : e.frequency === "weekly"
            ? e.amount * 4
            : e.frequency === "yearly"
              ? e.amount / 12
              : e.amount),
      0,
    );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            {formatFullMonthLabel(month)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MonthSwitcher month={month} onChange={setMonth} />
          <button
            type="button"
            onClick={() => dialog.openAdd("expense")}
            className="clay-btn flex h-11 items-center gap-2 bg-primary px-5 text-sm font-extrabold text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add entry</span>
          </button>
        </div>
      </div>

      {/* Hero: monthly total */}
      <div className="clay relative overflow-hidden p-7 sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#FFE9CE]/70 blur-2xl" />
        <div className="absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-[#D8F0DC]/60 blur-2xl" />

        <div className="relative grid gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Spent this month
            </p>
            <p className="font-display mt-2 text-5xl font-extrabold tracking-tight sm:text-6xl">
              {formatINR(summary?.spent ?? 0)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="clay-chip bg-card px-3 py-1.5 text-xs font-extrabold text-muted-foreground">
                One-time · {formatINR(summary?.oneTimeSpent ?? 0)}
              </span>
              <span className="clay-chip bg-[#FFE9CE] px-3 py-1.5 text-xs font-extrabold text-[#7a4a21]">
                <RefreshCw className="mr-1 inline h-3 w-3" />
                Recurring · {formatINR(summary?.recurringSpent ?? 0)}
              </span>
            </div>
            <div className="mt-6 grid max-w-md grid-cols-2 gap-3">
              <div className="clay-soft rounded-2xl bg-[#D8F0DC] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-foreground/60">Income</p>
                <p className="font-display mt-1 text-2xl font-extrabold text-[#2b7a4b]">
                  {formatINR(summary?.income ?? 0)}
                </p>
              </div>
              <div className="clay-soft rounded-2xl bg-[#D8E7FF] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-foreground/60">Saved</p>
                <p className={`font-display mt-1 text-2xl font-extrabold ${savings < 0 ? "text-[#c2402f]" : "text-[#1f4f8c]"}`}>
                  {formatINR(savings)}
                </p>
              </div>
            </div>
          </div>

          <div className="clay-inset p-5">
            <p className="mb-4 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Where it went
            </p>
            <Donut expenses={expenses} monthKey={month} />
          </div>
        </div>
      </div>

      {/* stat cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Transactions"
          value={String(expenses.length)}
          icon={<Wallet className="h-5 w-5 text-[#7a4a21]" />}
          color="#FFE9CE"
          sub={`${expenses.filter((e) => e.recurring).length} recurring`}
        />
        <StatCard
          label="Recurring / month"
          value={formatINR(recurringMonthly)}
          icon={<RefreshCw className="h-5 w-5 text-[#2b7a4b]" />}
          color="#D8F0DC"
          sub="rent, EMI, SIP & more"
        />
        <StatCard
          label="Avg per day (month)"
          value={formatINR((summary?.spent ?? 0) / new Date().getDate())}
          icon={<ArrowUpRight className="h-5 w-5 text-[#c2402f]" />}
          color="#FFC9C9"
          sub="this month so far"
        />
        <StatCard
          label="Lifetime saved"
          value={formatINR(expenses.reduce((s, e) => s + (e.type === "income" ? e.amount : -e.amount), 0))}
          icon={<PiggyBank className="h-5 w-5 text-[#1f4f8c]" />}
          color="#D8E7FF"
          sub="income − expenses"
        />
      </div>

      {/* recent + empty state */}
      <div className="mt-6">
        {hasAny ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">Recent activity</h2>
              <button
                type="button"
                onClick={() => dialog.openAdd("expense")}
                className="text-sm font-extrabold text-primary hover:underline"
              >
                + Add
              </button>
            </div>
            {recent.map((e) => (
              <ExpenseListItem key={e._id} expense={e} onEdit={dialog.openEdit} />
            ))}
          </div>
        ) : (
          <EmptyState
            emoji="🪙"
            title="Start tracking your money"
            description="Add your first expense or tap below to explore with realistic Indian sample data."
          >
            <button
              type="button"
              onClick={() => dialog.openAdd("expense")}
              className="clay-btn flex items-center gap-2 bg-primary px-6 py-3 text-sm font-extrabold text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Add your first entry
            </button>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="clay-btn flex items-center gap-2 bg-card px-6 py-3 text-sm font-extrabold text-foreground"
            >
              {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {seeding ? "Adding…" : "Add sample data"}
            </button>
          </EmptyState>
        )}
      </div>

      <ExpenseDialog state={dialog.state} onClose={dialog.close} />
    </div>
  );
}
