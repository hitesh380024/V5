import { ExpenseDialog, useExpenseDialog } from "@/components/expense/ExpenseDialog";
import { ExpenseListItem } from "@/components/expense/ExpenseListItem";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { useApp } from "@/lib/store";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { categoryMeta, categoriesForType, PAYMENT_METHODS } from "@/lib/categories";
import { formatDateLabel, formatINR, monthKeyOf, shiftMonth, todayKey, type MonthKey } from "@/lib/format";
import { occurrenceDatesInMonth } from "@/lib/recurring";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A display row: a real entry, or one auto-generated recurring occurrence.
 *  `rowId` is unique per row; occurrence rows share the template's `_id`. */
type Row = Expense & { rowId: string };

function monthLabel(key: MonthKey) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
    new Date(y, m - 1, 1),
  );
}

export default function Transactions() {
  const { expenses } = useApp();
  const dialog = useExpenseDialog();
  const [searchParams, setSearchParams] = useSearchParams();

  // support the mobile "add" shortcut: /dashboard/transactions?new=1
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      dialog.openAdd("expense");
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income">("all");
  const [monthFilter, setMonthFilter] = useState<MonthKey | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");

  const currentKey = useMemo(() => monthKeyOf(new Date()), []);
  const todayStr = useMemo(() => todayKey(), []);

  // Last 6 months + current, plus future months when a recurring entry is
  // scheduled (so upcoming occurrences can be previewed). Future months are
  // extended all the way to the latest recurring start date.
  const monthOptions = useMemo(() => {
    const set = new Set<MonthKey>([currentKey]);
    for (let i = 1; i <= 6; i++) set.add(shiftMonth(currentKey, -i));
    const activeRecurring = expenses.filter((e) => e.recurring && e.active !== false);
    if (activeRecurring.length > 0) {
      for (let i = 1; i <= 6; i++) set.add(shiftMonth(currentKey, i));
      const latest = activeRecurring.reduce(
        (hi, e) => (e.date.slice(0, 7) > hi ? e.date.slice(0, 7) : hi),
        currentKey,
      );
      let m = shiftMonth(currentKey, 1);
      let guard = 0;
      while (m <= latest && guard < 60) {
        set.add(m);
        m = shiftMonth(m, 1);
        guard++;
      }
    }
    return [...set].sort();
  }, [expenses, currentKey]);

  const templateById = useMemo(
    () => new Map(expenses.map((e) => [e._id, e] as const)),
    [expenses],
  );

  // One row per transaction: one-time entries as-is, plus one row per
  // recurring occurrence in the selected month — or, with "All months", one
  // row for EVERY month from the entry's start date (historic or future)
  // onwards, carrying on each month until the entry is paused or deleted.
  const rows = useMemo(() => {
    const activeRecurring = expenses.filter((e) => e.recurring && e.active !== false);
    const templates = new Map(expenses.filter((e) => e.recurring).map((e) => [e._id, e]));

    const occurrences: Array<{ templateId: string; date: string }> = [];
    const pushMonth = (mk: MonthKey) => {
      const [y, mm] = mk.split("-").map(Number);
      for (const e of activeRecurring) {
        for (const d of occurrenceDatesInMonth(e, y, mm - 1)) {
          occurrences.push({ templateId: e._id, date: d });
        }
      }
    };

    if (monthFilter === "all") {
      if (activeRecurring.length > 0) {
        // Span every month from the earliest start date to the latest start
        // date (both included) — history, the current month, and any future
        // months where a recurring entry has been scheduled to begin.
        let lo: MonthKey = currentKey;
        let hi: MonthKey = currentKey;
        for (const e of activeRecurring) {
          const mk = e.date.slice(0, 7);
          if (mk < lo) lo = mk;
          if (mk > hi) hi = mk;
        }
        let m = lo;
        let guard = 0;
        while (m <= hi && guard < 600) {
          pushMonth(m);
          m = shiftMonth(m, 1);
          guard++;
        }
      }
    } else {
      pushMonth(monthFilter);
    }

    const out: Row[] = expenses.filter((e) => !e.recurring).map((e) => ({ ...e, rowId: e._id }));
    for (const o of occurrences) {
      const t = templates.get(o.templateId);
      if (!t) continue;
      out.push({ ...t, date: o.date, rowId: `${t._id}::${o.date}` });
    }
    return out;
  }, [expenses, monthFilter, currentKey]);

  const filtered = useMemo(
    () =>
      rows.filter((e) => {
        if (typeFilter !== "all" && e.type !== typeFilter) return false;
        if (monthFilter !== "all" && !e.date.startsWith(monthFilter)) return false;
        if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
        if (paymentFilter !== "all" && e.paymentMethod !== paymentFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = `${e.description ?? ""} ${categoryMeta(e.category, e.type).label}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    [rows, typeFilter, monthFilter, categoryFilter, paymentFilter, search],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const e of filtered) {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const totals = useMemo(() => {
    let spent = 0;
    let income = 0;
    for (const e of filtered) {
      if (e.type === "income") income += e.amount;
      else spent += e.amount;
    }
    return { spent, income };
  }, [filtered]);

  const showFilters = expenses.length > 0;

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle={showFilters ? `${filtered.length} entries` : "Every rupee in & out"}
        actions={
          <button
            type="button"
            onClick={() => dialog.openAdd("expense")}
            className="clay-btn flex h-11 items-center gap-2 bg-primary px-5 text-sm font-extrabold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Add entry
          </button>
        }
      />

      {/* filter bar */}
      <div className="clay-soft mb-5 space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="clay-inset flex h-11 w-full items-center gap-1 p-1 sm:w-auto">
            {(["all", "expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={cn(
                  "h-9 flex-1 rounded-lg px-4 text-xs font-extrabold capitalize transition-all sm:flex-none",
                  typeFilter === t
                    ? "bg-card shadow-[var(--clay-shadow-inset)]"
                    : "text-muted-foreground",
                )}
              >
                {t === "all" ? "All" : t === "expense" ? "Spent" : "Income"}
              </button>
            ))}
          </div>
          <div className="clay-input flex h-11 w-full items-center gap-2 px-3 sm:min-w-48 sm:flex-1">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries…"
              className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground/70"
            />
          </div>
        </div>
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          <SlidersHorizontal className="hidden h-4 w-4 text-muted-foreground sm:block" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="clay-input h-11 w-full border-0 px-3 text-sm font-bold sm:w-auto"
          >
            <option value="all">All categories</option>
            {[...categoriesForType("expense"), ...categoriesForType("income")].map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="clay-input h-11 w-full border-0 px-3 text-sm font-bold sm:w-auto"
          >
            <option value="all">All payments</option>
            {PAYMENT_METHODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value as MonthKey | "all")}
            className="clay-input h-11 w-full border-0 px-3 text-sm font-bold sm:w-auto"
          >
            <option value="all">All months</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </div>
        {showFilters && filtered.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs font-extrabold">
            <span className="clay-chip bg-card px-3 py-1 text-muted-foreground">
              Spent · <span className="text-[#c2402f]">{formatINR(totals.spent)}</span>
            </span>
            <span className="clay-chip bg-card px-3 py-1 text-muted-foreground">
              Income · <span className="text-[#2b7a4b]">{formatINR(totals.income)}</span>
            </span>
            <span className="clay-chip bg-card px-3 py-1 text-muted-foreground">
              Net · <span className="text-foreground">{formatINR(totals.income - totals.spent)}</span>
            </span>
          </div>
        )}
      </div>

      {/* list */}
      {filtered.length === 0 ? (
        <EmptyState
          emoji="🔍"
          title={expenses.length === 0 ? "No entries yet" : "Nothing matches your filters"}
          description={
            expenses.length === 0
              ? "Add your first expense to see it here."
              : "Try clearing the search or picking different filters."
          }
        >
          {expenses.length === 0 && (
            <button
              type="button"
              onClick={() => dialog.openAdd("expense")}
              className="clay-btn flex items-center gap-2 bg-primary px-6 py-3 text-sm font-extrabold text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Add entry
            </button>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {groups.map(([date, items]) => {
            const dayNet = items.reduce((s, e) => s + (e.type === "income" ? e.amount : -e.amount), 0);
            return (
              <div key={date}>
                <div className="mb-2 flex items-center gap-3">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted-foreground">
                    {formatDateLabel(date)}
                  </h3>
                  <div className="h-px flex-1 bg-border/70" />
                  <span className="text-xs font-bold text-muted-foreground">
                    {dayNet >= 0 ? "+" : "−"}
                    {formatINR(Math.abs(dayNet))}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.map((e) => {
                    const isOccurrence = e.rowId !== e._id;
                    return (
                      <ExpenseListItem
                        key={e.rowId}
                        expense={e}
                        hideDelete={isOccurrence}
                        upcoming={isOccurrence && e.date > todayStr}
                        onEdit={
                          isOccurrence
                            ? () => dialog.openEdit(templateById.get(e._id)!)
                            : dialog.openEdit
                        }
                      />
                    );
                  })}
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
