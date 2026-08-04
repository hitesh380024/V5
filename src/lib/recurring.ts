import type { Frequency } from "./categories";
import { parseMonthKey } from "./format";

export type ExpenseLike = {
  amount: number;
  date: string; // YYYY-MM-DD start date
  recurring: boolean;
  frequency?: Frequency;
  active?: boolean;
  type: "expense" | "income";
};

export function daysInMonth(year: number, month: number /* 0-based */): number {
  return new Date(year, month + 1, 0).getDate();
}

export function toDateKey(year: number, month: number /* 0-based */, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Concrete occurrence dates (YYYY-MM-DD) of one recurring entry that fall
 * inside the given month, starting from the entry's start date:
 *  - daily:   every day from the start date to the end of the month
 *  - weekly:  every 7 days from the start date
 *  - monthly: the same day-of-month each month (clamped to month length)
 *  - yearly:  the same month/day each year
 * Paused entries and months before the start date return nothing.
 */
export function occurrenceDatesInMonth(
  exp: ExpenseLike,
  year: number,
  month: number /* 0-based */,
): string[] {
  if (!exp.recurring || exp.active === false) return [];
  const [sy, sm, sd] = exp.date.split("-").map(Number);
  const start = new Date(sy, sm - 1, sd || 1);
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  if (start > monthEnd) return []; // hasn't started yet

  const out: string[] = [];
  switch (exp.frequency) {
    case "daily": {
      const from = start > monthStart ? start : monthStart;
      const d = new Date(from);
      while (d <= monthEnd) {
        out.push(toDateKey(d.getFullYear(), d.getMonth(), d.getDate()));
        d.setDate(d.getDate() + 1);
      }
      break;
    }
    case "weekly": {
      const d = new Date(start);
      while (d <= monthEnd) {
        if (d >= monthStart) {
          out.push(toDateKey(d.getFullYear(), d.getMonth(), d.getDate()));
        }
        d.setDate(d.getDate() + 7);
      }
      break;
    }
    case "monthly": {
      const day = Math.min(sd || 1, daysInMonth(year, month));
      out.push(toDateKey(year, month, day));
      break;
    }
    case "yearly": {
      if (sm === month + 1 && year >= sy) {
        const day = Math.min(sd || 1, daysInMonth(year, month));
        out.push(toDateKey(year, month, day));
      }
      break;
    }
  }
  return out;
}

/**
 * How much this entry effectively costs (or earns) during a given month.
 * One-time entries only count in the month their date falls in. Recurring
 * entries are scaled by their frequency so a monthly total shows the true
 * monthly commitment.
 */
export function costForMonth(exp: ExpenseLike, year: number, month: number): number {
  const [ey, em, ed] = exp.date.split("-").map(Number);

  if (!exp.recurring) {
    return ey === year && em - 1 === month ? exp.amount : 0;
  }

  if (exp.active === false) return 0;
  // Not started yet?
  const start = new Date(ey, em - 1, ed ?? 1);
  const monthEnd = new Date(year, month + 1, 0);
  if (start > monthEnd) return 0;

  switch (exp.frequency) {
    case "daily":
      return exp.amount * daysInMonth(year, month);
    case "weekly":
      return exp.amount * Math.ceil(daysInMonth(year, month) / 7);
    case "monthly":
      return exp.amount;
    case "yearly":
      return exp.amount / 12;
    default:
      return exp.amount;
  }
}

/** Rough monthly commitment (used in summaries): daily×30, weekly×4, yearly÷12. */
export function monthlyEstimate(exp: ExpenseLike): number {
  if (!exp.recurring || exp.active === false) return 0;
  switch (exp.frequency) {
    case "daily":
      return exp.amount * 30;
    case "weekly":
      return exp.amount * 4;
    case "yearly":
      return exp.amount / 12;
    default:
      return exp.amount;
  }
}

/** When the next occurrence is due, given the start date and frequency. */
export function nextDueDate(exp: ExpenseLike): Date | null {
  if (!exp.recurring || exp.active === false) return null;
  const [y, m, d] = exp.date.split("-").map(Number);
  const start = new Date(y, m - 1, d || 1);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const candidates: Date[] = [];
  const base = new Date(start);

  switch (exp.frequency) {
    case "daily":
      while (base <= now) base.setDate(base.getDate() + 1);
      candidates.push(base);
      break;
    case "weekly":
      while (base <= now) base.setDate(base.getDate() + 7);
      candidates.push(base);
      break;
    case "monthly": {
      // same day-of-month, every month
      const day = Math.min(start.getDate(), 28);
      let probe = new Date(now.getFullYear(), now.getMonth(), day);
      if (probe < start) probe = new Date(start.getFullYear(), start.getMonth(), day);
      while (probe <= now) probe = new Date(probe.getFullYear(), probe.getMonth() + 1, day);
      candidates.push(probe);
      break;
    }
    case "yearly": {
      const next = new Date(now.getFullYear(), start.getMonth(), Math.min(start.getDate(), 28));
      if (next < start) return next; // before the start date
      if (next <= now) next.setFullYear(next.getFullYear() + 1);
      candidates.push(next);
      break;
    }
  }
  return candidates[0] ?? null;
}

export function daysUntil(date: Date): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - now.getTime()) / 86400000);
}

export function monthSummary(
  expenses: ExpenseLike[],
  monthKey: string,
): { spent: number; income: number; oneTimeSpent: number; recurringSpent: number } {
  const { year, month } = parseMonthKey(monthKey);
  let spent = 0;
  let income = 0;
  let oneTimeSpent = 0;
  let recurringSpent = 0;

  for (const e of expenses) {
    const cost = costForMonth(e, year, month);
    if (e.type === "income") {
      income += cost;
    } else {
      spent += cost;
      if (e.recurring) recurringSpent += cost;
      else oneTimeSpent += cost;
    }
  }
  return {
    spent: Math.round(spent * 100) / 100,
    income: Math.round(income * 100) / 100,
    oneTimeSpent: Math.round(oneTimeSpent * 100) / 100,
    recurringSpent: Math.round(recurringSpent * 100) / 100,
  };
}
