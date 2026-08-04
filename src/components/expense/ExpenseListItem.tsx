import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CalendarClock, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { categoryMeta } from "@/lib/categories";
import { requestBackup } from "@/lib/backupTrigger";
import { formatINR } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ExpenseListItem({
  expense,
  onEdit,
  onDeleted,
  showDate,
  hideDelete,
  upcoming,
}: {
  expense: Expense;
  onEdit: (expense: Expense) => void;
  onDeleted?: () => void;
  showDate?: boolean;
  /** Hide the delete button — used for auto-generated recurring occurrences,
   *  where deleting a single occurrence shouldn't remove the whole template. */
  hideDelete?: boolean;
  /** Show a small "upcoming" chip — used for future recurring occurrences. */
  upcoming?: boolean;
}) {
  const { removeExpense } = useApp();
  const meta = categoryMeta(expense.category, expense.type);
  const isIncome = expense.type === "income";

  const handleDelete = () => {
    try {
      removeExpense(expense._id);
      toast.success("Entry deleted");
      requestBackup();
      onDeleted?.();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Could not delete");
    }
  };

  return (
    <div className="clay-soft flex items-center gap-3.5 p-3.5 transition-transform duration-150 hover:-translate-y-0.5">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg"
        style={{ background: meta.color, boxShadow: "var(--clay-shadow-soft)" }}
      >
        {meta.emoji}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold">
          {expense.description || meta.label}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-muted-foreground">
          <span>{meta.label}</span>
          {expense.paymentMethod && <span>· {expense.paymentMethod}</span>}
          {expense.recurring && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE9CE] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#7a4a21]">
              <RefreshCw className="h-2.5 w-2.5" />
              {expense.frequency}
            </span>
          )}
          {upcoming && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D8E7FF] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#1f4f8c]">
              <CalendarClock className="h-2.5 w-2.5" />
              upcoming
            </span>
          )}
          {showDate && expense.date && <span>· {expense.date}</span>}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <p
          className={cn(
            "text-sm font-extrabold tabular-nums",
            isIncome ? "text-[#2b7a4b]" : "text-[#c2402f]",
          )}
        >
          {isIncome ? "+" : "−"}
          {formatINR(expense.amount)}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="clay-btn h-9 w-9 bg-[#F4E8D7] text-muted-foreground"
          onClick={() => onEdit(expense)}
          aria-label="Edit entry"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        {!hideDelete && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="clay-btn h-9 w-9 bg-[#FBE3E3] text-destructive"
                aria-label="Delete entry"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="clay border-0">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-display text-xl">
                  Delete this entry?
                </AlertDialogTitle>
                <AlertDialogDescription className="font-medium">
                  {expense.description || meta.label} · {formatINR(expense.amount)} will be
                  removed permanently.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="h-11 font-bold">Keep it</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="clay-btn h-11 bg-destructive font-extrabold text-white"
                >
                  Yes, delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}
