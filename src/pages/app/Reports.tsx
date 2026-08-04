import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { Download, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { categoryMeta, categoriesForType, PAYMENT_METHODS } from "@/lib/categories";
import { formatINR, formatINRCompact, formatINRPlain, formatMonthLabel, monthKeyOf } from "@/lib/format";
import { costForMonth } from "@/lib/recurring";
import { useApp } from "@/lib/store";
import type { Expense } from "@/lib/types";

const CHART_COLORS = ["#ff8a5c", "#7fc8a9", "#ffc94d", "#a78bfa", "#f472b6", "#7dd3c0", "#fbbf77"];

function tooltipStyle() {
  return {
    borderRadius: 16,
    border: "1px solid var(--clay-border)",
    boxShadow: "var(--clay-shadow-soft)",
    background: "var(--card)",
    color: "var(--foreground)",
    fontFamily: "var(--font-sans)",
    fontWeight: 700,
    fontSize: 13,
    padding: "10px 14px",
  };
}

/** Yearly cost of an entry (one-time counts once; recurring is scaled to a full year). */
function yearlyCost(e: Expense, year: number): number {
  const [ey] = e.date.split("-").map(Number);
  if (!e.recurring) return ey === year ? e.amount : 0;
  if (e.active === false) return 0;
  if (ey > year) return 0;
  switch (e.frequency) {
    case "daily": return e.amount * 365;
    case "weekly": return e.amount * 52;
    case "monthly": return e.amount * 12;
    case "yearly": return e.amount;
    default: return e.amount;
  }
}

export default function Reports() {
  const { expenses } = useApp();

  const availableYears = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear()]);
    for (const e of expenses) years.add(Number(e.date.split("-")[0]));
    return [...years].sort((a, b) => b - a);
  }, [expenses]);

  const [year, setYear] = useState(new Date().getFullYear());
  const [donutType, setDonutType] = useState<"expense" | "income" | "all">("expense");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  // last 12 months of the selected year
  const trendMonths = useMemo(() => {
    const list: string[] = [];
    for (let m = 11; m >= 0; m--) {
      const d = new Date(year, m, 1);
      list.push(monthKeyOf(d));
    }
    return list;
  }, [year]);

  const trendData = useMemo(() => {
    return trendMonths.map((mk) => {
      const [y, m] = mk.split("-").map(Number);
      let spent = 0;
      let income = 0;
      for (const e of expenses) {
        const cost = costForMonth(e, y, m - 1);
        if (e.type === "income") income += cost;
        else spent += cost;
      }
      return {
        month: formatMonthLabel(mk).replace(" ", " '"),
        spent: Math.round(spent),
        income: Math.round(income),
      };
    });
  }, [expenses, trendMonths]);

  const periodExpenses = useMemo(() => {
    return expenses
      .filter((e) => {
        if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
        if (paymentFilter !== "all" && e.paymentMethod !== paymentFilter) return false;
        const [ey] = e.date.split("-").map(Number);
        if (e.recurring) return ey <= year;
        return ey === year;
      })
      .map((e) => ({ e, cost: yearlyCost(e, year) }));
  }, [expenses, year, categoryFilter, paymentFilter]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const { e, cost } of periodExpenses) {
      if (donutType !== "all" && e.type !== donutType) continue;
      map.set(e.category, (map.get(e.category) ?? 0) + cost);
    }
    return [...map.entries()]
      .map(([id, value]) => ({
        id,
        label: categoryMeta(id).label,
        emoji: categoryMeta(id).emoji,
        color: categoryMeta(id).color,
        value: Math.round(value),
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [periodExpenses, donutType]);

  const paymentData = useMemo(() => {
    const map = new Map<string, number>();
    for (const { e, cost } of periodExpenses) {
      if (e.type !== "expense") continue;
      const p = e.paymentMethod ?? "Other";
      map.set(p, (map.get(p) ?? 0) + cost);
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [periodExpenses]);

  const recurringVsOneTime = useMemo(() => {
    return trendMonths.map((mk) => {
      const [y, m] = mk.split("-").map(Number);
      let oneTime = 0;
      let recurringCost = 0;
      for (const e of expenses) {
        if (e.type !== "expense") continue;
        const cost = costForMonth(e, y, m - 1);
        if (e.recurring) recurringCost += cost;
        else oneTime += cost;
      }
      return {
        month: formatMonthLabel(mk).replace(" ", " '"),
        "One-time": Math.round(oneTime),
        Recurring: Math.round(recurringCost),
      };
    });
  }, [expenses, trendMonths]);

  const monthlyTable = useMemo(() => {
    return trendMonths.map((mk) => {
      const [y, m] = mk.split("-").map(Number);
      let spent = 0;
      let income = 0;
      for (const e of expenses) {
        const cost = costForMonth(e, y, m - 1);
        if (e.type === "income") income += cost;
        else spent += cost;
      }
      return {
        month: formatMonthLabel(mk),
        spent: Math.round(spent * 100) / 100,
        income: Math.round(income * 100) / 100,
        net: Math.round((income - spent) * 100) / 100,
      };
    });
  }, [expenses, trendMonths]);

  const topCategories = categoryData.slice(0, 8);
  const maxCat = topCategories[0]?.value ?? 1;

  const exportCSV = () => {
    const header = "Date,Type,Category,Description,Amount (INR),Payment Method,Recurring,Frequency";
    const rows = expenses.map((e) =>
      [
        e.date,
        e.type,
        categoryMeta(e.category, e.type).label,
        `"${(e.description ?? "").replace(/"/g, '""')}"`,
        formatINRPlain(e.amount),
        e.paymentMethod ?? "",
        e.recurring ? "yes" : "no",
        e.frequency ?? "",
      ].join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paisatrack-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report exported as CSV");
  };

  if (expenses.length === 0) {
    return (
      <div>
        <PageHeader title="Reports" subtitle="Your money story, visualised" />
        <EmptyState
          emoji="📊"
          title="No data to report yet"
          description="Add a few expenses and the charts will light up."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Understand your spending in ₹, lakhs and patterns"
        actions={
          <>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="clay-input h-11 border-0 px-4 text-sm font-extrabold"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportCSV}
              className="clay-btn flex h-11 items-center gap-2 bg-[#D8F0DC] px-5 text-sm font-extrabold text-[#2b6b2b]"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </>
        }
      />

      {/* filters */}
      <div className="clay-soft mb-5 flex flex-wrap items-center gap-2 p-3.5">
        <div className="clay-inset flex h-10 items-center gap-1 p-1">
          {(["expense", "income", "all"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDonutType(t)}
              className={`h-8 rounded-lg px-3.5 text-xs font-extrabold capitalize transition-all ${
                donutType === t ? "bg-card shadow-[var(--clay-shadow-inset)]" : "text-muted-foreground"
              }`}
            >
              {t === "all" ? "All" : t}
            </button>
          ))}
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="clay-input h-10 w-full border-0 px-3 text-sm font-bold sm:w-auto"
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
          className="clay-input h-10 w-full border-0 px-3 text-sm font-bold sm:w-auto"
        >
          <option value="all">All payments</option>
          {PAYMENT_METHODS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* trend */}
      <div className="clay mb-5 p-6">
        <h3 className="font-display mb-1 text-lg font-extrabold">Monthly trend</h3>
        <p className="mb-4 text-xs font-semibold text-muted-foreground">
          Spent vs income · {year}
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSpent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff8a5c" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#ff8a5c" stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7fc8a9" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#7fc8a9" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={formatINRCompact} tick={{ fontSize: 11, fontWeight: 700, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={56} />
              <Tooltip contentStyle={tooltipStyle()} formatter={(v: number) => formatINR(v)} />
              <Area type="monotone" dataKey="spent" name="Spent" stroke="#ff8a5c" strokeWidth={3} fill="url(#gradSpent)" />
              <Area type="monotone" dataKey="income" name="Income" stroke="#3fae8c" strokeWidth={3} fill="url(#gradIncome)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        {/* category donut */}
        <div className="clay p-6">
          <h3 className="font-display mb-1 text-lg font-extrabold">
            {donutType === "income" ? "Income by category" : "Spending by category"}
          </h3>
          <p className="mb-4 text-xs font-semibold text-muted-foreground">Year {year} · includes recurring commitments</p>
          {categoryData.length === 0 ? (
            <p className="py-10 text-center text-sm font-bold text-muted-foreground">No data for these filters</p>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="label" innerRadius={58} outerRadius={84} paddingAngle={3} stroke="none">
                      {categoryData.map((d, i) => (
                        <Cell key={d.id} fill={d.color === "#E8E4DF" ? CHART_COLORS[i % CHART_COLORS.length] : d.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle()} formatter={(v: number) => formatINR(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-extrabold uppercase text-muted-foreground">total</span>
                  <span className="font-display text-lg font-extrabold">
                    {formatINRCompact(categoryData.reduce((s, d) => s + d.value, 0))}
                  </span>
                </div>
              </div>
              <ul className="w-full flex-1 space-y-2">
                {topCategories.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-center">{d.emoji}</span>
                    <span className="w-28 truncate font-semibold">{d.label}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/5" style={{ boxShadow: "var(--clay-shadow-inset)" }}>
                      <div className="h-full rounded-full" style={{ width: `${(d.value / maxCat) * 100}%`, background: d.color === "#E8E4DF" ? CHART_COLORS[0] : d.color }} />
                    </div>
                    <span className="w-16 text-right font-extrabold">{formatINRCompact(d.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* payment methods */}
        <div className="clay p-6">
          <h3 className="font-display mb-1 text-lg font-extrabold">How you pay</h3>
          <p className="mb-4 text-xs font-semibold text-muted-foreground">UPI vs Cash vs cards · {year}</p>
          {paymentData.length === 0 ? (
            <p className="py-10 text-center text-sm font-bold text-muted-foreground">No expense data for these filters</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentData} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickFormatter={formatINRCompact} tick={{ fontSize: 11, fontWeight: 700, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 12, fontWeight: 700, fill: "var(--foreground)" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle()} formatter={(v: number) => formatINR(v)} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                  <Bar dataKey="value" name="Spent" radius={[0, 10, 10, 0]} barSize={20}>
                    {paymentData.map((d, i) => (
                      <Cell key={d.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        {/* recurring vs one-time */}
        <div className="clay p-6">
          <h3 className="font-display mb-1 text-lg font-extrabold">Recurring vs one-time</h3>
          <p className="mb-4 text-xs font-semibold text-muted-foreground">Where the monthly bleed comes from</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recurringVsOneTime} margin={{ top: 0, right: 5, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <YAxis tickFormatter={formatINRCompact} tick={{ fontSize: 11, fontWeight: 700, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={56} />
                <Tooltip contentStyle={tooltipStyle()} formatter={(v: number) => formatINR(v)} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                <Bar dataKey="One-time" stackId="a" fill="#ffb38f" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Recurring" stackId="a" fill="#ff8a5c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* monthly table */}
        <div className="clay p-6">
          <h3 className="font-display mb-4 text-lg font-extrabold">Month by month · {year}</h3>
          <div className="max-h-64 overflow-x-auto overflow-y-auto pr-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2">Month</th>
                  <th className="pb-2 text-right">Spent</th>
                  <th className="pb-2 text-right">Income</th>
                  <th className="pb-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {monthlyTable.map((row) => (
                  <tr key={row.month} className="border-t border-border/60">
                    <td className="py-2 font-bold">{row.month}</td>
                    <td className="py-2 text-right font-bold text-[#c2402f]">{formatINR(row.spent)}</td>
                    <td className="py-2 text-right font-bold text-[#2b7a4b]">{formatINR(row.income)}</td>
                    <td className={`py-2 text-right font-extrabold ${row.net >= 0 ? "text-[#1f4f8c]" : "text-[#c2402f]"}`}>
                      {formatINR(row.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
