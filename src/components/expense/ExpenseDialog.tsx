import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, Plus, RefreshCw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { categoriesForType, categoryMeta, FREQUENCIES, PAYMENT_METHODS, type Frequency } from "@/lib/categories";
import { requestBackup } from "@/lib/backupTrigger";
import { todayKey } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ExpenseDialogState = {
  open: boolean;
  expense: Expense | null;
  defaultType?: "expense" | "income";
};

export function useExpenseDialog() {
  const [state, setState] = useState<ExpenseDialogState>({
    open: false,
    expense: null,
  });
  const openAdd = (type: "expense" | "income" = "expense") =>
    setState({ open: true, expense: null, defaultType: type });
  const openEdit = (expense: Expense) => setState({ open: true, expense });
  const close = () => setState((s) => ({ ...s, open: false }));
  return { state, openAdd, openEdit, close };
}

export function ExpenseDialog({
  state,
  onClose,
}: {
  state: ExpenseDialogState;
  onClose: () => void;
}) {
  const { addExpense, updateExpense } = useApp();

  const editing = state.expense;
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayKey());
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // sync form whenever the dialog opens
  useEffect(() => {
    if (!state.open) return;
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      setCategory(editing.category);
      setDescription(editing.description ?? "");
      setDate(editing.date);
      setPaymentMethod(editing.paymentMethod ?? "UPI");
      setRecurring(editing.recurring);
      setFrequency((editing.frequency as Frequency) ?? "monthly");
      setActive(editing.active ?? true);
    } else {
      setType(state.defaultType ?? "expense");
      setAmount("");
      setCategory(state.defaultType === "income" ? "salary" : "groceries");
      setDescription("");
      setDate(todayKey());
      setPaymentMethod("UPI");
      setRecurring(false);
      setFrequency("monthly");
      setActive(true);
    }
  }, [state.open, editing, state.defaultType]);

  const switchType = (t: "expense" | "income") => {
    setType(t);
    const cats = categoriesForType(t);
    if (!cats.some((c) => c.id === category)) setCategory(cats[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (!category) {
      toast.error("Please pick a category");
      return;
    }
    if (recurring && !frequency) {
      toast.error("Please pick how often this repeats");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        amount: value,
        type,
        category,
        description: description.trim() || undefined,
        date,
        paymentMethod: paymentMethod || undefined,
        recurring,
        frequency: recurring ? frequency : undefined,
        active: recurring ? active : undefined,
      };
      if (editing) {
        updateExpense(editing._id, payload);
        toast.success("Entry updated");
      } else {
        addExpense(payload);
        toast.success(recurring ? "Recurring entry added" : "Entry added");
      }
      requestBackup();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const meta = categoryMeta(category, type);

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="clay border-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {editing ? "Edit entry" : recurring ? "New recurring entry" : "Add a new entry"}
          </DialogTitle>
          <DialogDescription className="font-medium">
            {editing ? "Tweak the details below." : "Add your spend or income — it takes 5 seconds."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* type toggle */}
          <div className="clay-inset grid grid-cols-2 gap-2 p-2">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => switchType(t)}
                className={cn(
                  "h-11 rounded-xl text-sm font-extrabold transition-all",
                  type === t
                    ? t === "expense"
                      ? "bg-[#FFC9C9] shadow-[var(--clay-shadow-inset)]"
                      : "bg-[#D3F0D3] shadow-[var(--clay-shadow-inset)]"
                    : "bg-transparent text-muted-foreground hover:bg-black/5",
                )}
              >
                {t === "expense" ? "💸 Expense" : "💰 Income"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                Amount (₹)
              </Label>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                className="clay-input h-12 border-0 text-lg font-extrabold"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                Date
              </Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="clay-input h-12 border-0 font-bold"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                Category
              </Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="clay-input h-12 w-full border-0 font-bold">
                  <SelectValue>
                    <span className="flex items-center gap-2">
                      <span>{meta.emoji}</span> {meta.label}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="clay-soft">
                  {categoriesForType(type).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <span>{c.emoji}</span> {c.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                Paid via
              </Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="clay-input h-12 w-full border-0 font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="clay-soft">
                  {PAYMENT_METHODS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
              Description <span className="normal-case text-muted-foreground/60">(optional)</span>
            </Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Zomato order, metro recharge…"
              className="clay-input h-12 border-0 font-semibold"
            />
          </div>

          {/* recurring */}
          <div className="clay-soft p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-primary" />
                <span className="text-sm font-extrabold">Repeats every month / week…</span>
              </div>
              <Switch checked={recurring} onCheckedChange={setRecurring} />
            </div>
            {recurring && (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-4 gap-2">
                  {FREQUENCIES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFrequency(f.id)}
                      className={cn(
                        "h-10 rounded-xl text-xs font-extrabold transition-all",
                        frequency === f.id
                          ? "bg-[#FFE9CE] shadow-[var(--clay-shadow-inset)]"
                          : "bg-card text-muted-foreground",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {FREQUENCIES.find((f) => f.id === frequency)?.hint}
                </p>
                {editing && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold text-muted-foreground">Currently active</span>
                    <Switch checked={active} onCheckedChange={setActive} />
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="h-12 font-bold text-muted-foreground"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="clay-btn h-12 bg-primary px-7 font-extrabold text-primary-foreground"
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : editing ? (
                <Save className="mr-2 h-4 w-4" />
              ) : (
                <Plus className="mr-2 h-4 w-4" />
              )}
              {editing ? "Save changes" : "Add entry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
