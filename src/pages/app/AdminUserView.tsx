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
import { PageHeader } from "@/components/app/PageHeader";
import { useApp } from "@/lib/store";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { categoryMeta } from "@/lib/categories";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function AdminUserView() {
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const { allUsers, allExpenses, deleteExpenseByAdmin } = useApp();

  const target = useMemo(() => allUsers.find((u) => u._id === userId) ?? null, [allUsers, userId]);
  const expenses = useMemo(
    () =>
      allExpenses
        .filter((e) => e.userId === userId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [allExpenses, userId],
  );

  if (user?.role !== "admin") {
    return (
      <div className="flex h-[50vh] items-center justify-center text-sm font-bold text-muted-foreground">
        Admin access required
      </div>
    );
  }

  if (target === null) {
    return (
      <div>
        <PageHeader title="User not found" />
        <Link to="/dashboard/admin" className="text-sm font-extrabold text-primary hover:underline">
          ← Back to admin panel
        </Link>
      </div>
    );
  }

  const spent = expenses.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);

  const handleDelete = (expenseId: string) => {
    try {
      deleteExpenseByAdmin(expenseId);
      toast.success("Entry deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    }
  };

  return (
    <div className="max-w-3xl">
      <Link
        to="/dashboard/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to admin
      </Link>

      <PageHeader title={`@${target.username}`} subtitle={target.role === "admin" ? "Admin" : "User"} />

      <div className="clay mb-6 grid gap-3 p-6 sm:grid-cols-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Transactions</p>
          <p className="font-display mt-1 text-2xl font-extrabold">{expenses.length}</p>
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Total spent</p>
          <p className="font-display mt-1 text-2xl font-extrabold text-[#c2402f]">{formatINR(spent)}</p>
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Member since</p>
          <p className="font-display mt-1 text-2xl font-extrabold">
            {new Date(target.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
      </div>

      <h3 className="font-display mb-3 text-xl font-extrabold">All entries</h3>
      {expenses.length === 0 ? (
        <p className="clay-inset p-8 text-center text-sm font-bold text-muted-foreground">
          This user hasn't added anything yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((e) => {
            const meta = categoryMeta(e.category, e.type);
            const isIncome = e.type === "income";
            return (
              <div key={e._id} className="clay-soft flex items-center gap-3.5 p-3.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-base"
                  style={{ background: meta.color, boxShadow: "var(--clay-shadow-soft)" }}
                >
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold">{e.description || meta.label}</p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {meta.label} · {e.date} {e.recurring && `· repeats ${e.frequency}`}
                  </p>
                </div>
                <p className={cn("text-sm font-extrabold tabular-nums", isIncome ? "text-[#2b7a4b]" : "text-[#c2402f]")}>
                  {isIncome ? "+" : "−"}
                  {formatINR(e.amount)}
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      className="clay-btn flex h-9 w-9 items-center justify-center bg-[#FBE3E3] text-destructive"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="clay border-0">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="font-display text-xl">Delete this entry?</AlertDialogTitle>
                      <AlertDialogDescription className="font-medium">
                        {e.description || meta.label} · {formatINR(e.amount)} will be removed from this user's data.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="h-11 font-bold">Keep it</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDelete(e._id)}
                        className="clay-btn h-11 bg-destructive font-extrabold text-white"
                      >
                        Yes, delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
