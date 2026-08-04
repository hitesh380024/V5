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
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { useApp } from "@/lib/store";
import {
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { formatINR } from "@/lib/format";

function statsFor(expenses: ReturnType<typeof useApp>["allExpenses"], userId: string) {
  const mine = expenses.filter((e) => e.userId === userId);
  let spent = 0;
  let income = 0;
  let recurring = 0;
  for (const e of mine) {
    if (e.type === "expense") {
      spent += e.amount;
      if (e.recurring && e.active !== false) {
        if (e.frequency === "daily") recurring += e.amount * 30;
        else if (e.frequency === "weekly") recurring += e.amount * 4;
        else if (e.frequency === "yearly") recurring += e.amount / 12;
        else recurring += e.amount;
      }
    } else {
      income += e.amount;
    }
  }
  return { count: mine.length, spent: Math.round(spent * 100) / 100, income: Math.round(income * 100) / 100, recurring: Math.round(recurring * 100) / 100 };
}

function CloudStatusPill({ status }: { status: string | null }) {
  if (!status) {
    return <span className="clay-chip bg-card px-3 py-1 text-xs font-extrabold text-muted-foreground">Never synced</span>;
  }
  if (status === "ok") {
    return <span className="clay-chip bg-[#D8F0DC] px-3 py-1 text-xs font-extrabold text-[#2b6b2b]">✓ Backed up</span>;
  }
  return <span className="clay-chip bg-[#FBE3E3] px-3 py-1 text-xs font-extrabold text-[#a03a2f]">⚠ {status.slice(0, 60)}</span>;
}

export default function Admin() {
  const { user } = useAuth();
  const app = useApp();
  const { allUsers, allExpenses, createUser, setUserRole, resetPassword, removeUser } = app;

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPw, setResetPw] = useState("");

  // cloud backup
  const [apiKey, setApiKey] = useState("");
  const [binId, setBinId] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<unknown | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(
    () =>
      allUsers.reduce(
        (acc, u) => {
          const s = statsFor(allExpenses, u._id);
          return { txns: acc.txns + s.count, spent: acc.spent + s.spent };
        },
        { txns: 0, spent: 0 },
      ),
    [allUsers, allExpenses],
  );

  if (user?.role !== "admin") {
    return (
      <div>
        <PageHeader title="Admin panel" />
        <EmptyState
          emoji="🛡️"
          title="Admin access required"
          description="Only the admin (the first account created) can manage users."
        />
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await createUser(newUsername, newPassword);
      toast.success(`User "${newUsername.trim()}" created — share the username & password with them.`);
      setNewUsername("");
      setNewPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create user");
    } finally {
      setCreating(false);
    }
  };

  const handleRole = (userId: string, makeAdmin: boolean) => {
    setBusyId(userId);
    try {
      setUserRole(userId, makeAdmin ? "admin" : "user");
      toast.success(makeAdmin ? "Promoted to admin" : "Demoted to user");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update role");
    } finally {
      setBusyId(null);
    }
  };

  const handleReset = async () => {
    if (!resetId) return;
    setBusyId(resetId);
    try {
      await resetPassword(resetId, resetPw);
      toast.success("Password reset — share the new password with the user.");
      setResetId(null);
      setResetPw("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (userId: string) => {
    setBusyId(userId);
    try {
      removeUser(userId);
      toast.success("User and all their data deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete user");
    } finally {
      setBusyId(null);
    }
  };

  /* -------------------- cloud backup handlers -------------------- */

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      toast.error("Please enter your jsonstorage.net API key");
      return;
    }
    setConnecting(true);
    try {
      const message = await app.connectCloud(binId, apiKey);
      toast.success(message);
      setApiKey("");
      setBinId("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not connect to jsonstorage.net");
    } finally {
      setConnecting(false);
    }
  };

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const message = await app.backupNow();
      toast.success(message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Backup failed");
    } finally {
      setBackingUp(false);
    }
  };

  const handleDisconnect = () => {
    setRemoving(true);
    try {
      app.disconnectCloud();
      toast.success("Cloud backup disconnected — data stays on this device.");
    } finally {
      setRemoving(false);
    }
  };

  const handleExport = () => {
    try {
      const record = app.backupRecord;
      const stamp = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `paisatrack-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Backup file downloaded 📦");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not export backup");
    }
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        setPendingImport(data);
      } catch {
        toast.error("That file isn't valid JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleImport = async () => {
    if (pendingImport == null) return;
    setImporting(true);
    try {
      const msg = await app.importBackup(pendingImport);
      toast.success(msg);
      setPendingImport(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Admin panel"
        subtitle="Create accounts, set up the cloud backup & manage everyone's data"
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Users" value={String(allUsers.length)} icon={<Users className="h-5 w-5 text-[#43308c]" />} color="#E3DDFF" sub="accounts" />
        <StatCard label="Transactions" value={String(totals.txns)} icon={<Eye className="h-5 w-5 text-[#1f4f8c]" />} color="#D8E7FF" sub="across all users" />
        <StatCard label="Total spent" value={formatINR(totals.spent)} icon={<Trash2 className="h-5 w-5 text-[#c2402f]" />} color="#FFC9C9" sub="all users combined" />
        <StatCard label="Cloud" value={app.binConfigured ? "On" : "Off"} icon={<KeyRound className="h-5 w-5 text-[#2b7a4b]" />} color="#D8F0DC" sub="jsonstorage.net sync" />
      </div>

      {/* create user */}
      <div className="clay mb-6 p-6">
        <h3 className="font-display text-lg font-extrabold">Add a user</h3>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          New users can't sign up on their own — you create their username &amp; password here. No email needed.
        </p>
        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="username (3–24 chars)"
            autoCapitalize="none"
            className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
            required
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="password (min 4 chars)"
            autoComplete="new-password"
            className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
            required
          />
          <button
            type="submit"
            disabled={creating}
            className="clay-btn flex h-12 items-center justify-center gap-2 bg-primary px-6 text-sm font-extrabold text-primary-foreground"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Add user
          </button>
        </form>
      </div>

      {/* cloud backup (admin only) */}
      <div className="clay mb-6 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D8F0DC]"
            style={{ boxShadow: "var(--clay-shadow-soft)" }}
          >
            <CloudUpload className="h-6 w-6 text-[#2b7a4b]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-extrabold">Cloud backup (jsonstorage.net)</h3>
            <p className="text-xs font-semibold text-muted-foreground">
              Everyone's data lives in <span className="font-extrabold">one</span> jsonstorage.net item.
              Enter the API key once here — every entry backs up automatically for the whole family.
            </p>
          </div>
          <CloudStatusPill status={app.lastSyncStatus} />
        </div>

        {app.binConfigured ? (
          <>
            <div className="clay-inset mt-5 grid gap-3 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">Status</p>
                <p className="flex items-center gap-1.5 text-sm font-extrabold">
                  {app.isOnline ? <Wifi className="h-4 w-4 text-[#2b6b2b]" /> : <WifiOff className="h-4 w-4 text-[#c2402f]" />}
                  {app.isOnline ? "Online — auto backup on" : "Offline — saved locally"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">Item</p>
                <p className="truncate text-sm font-extrabold">
                  {app.lastSyncStatus === "ok" ? "connected ✓" : app.lastSyncStatus ?? "not synced yet"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">Backed up</p>
                <p className="text-sm font-extrabold">
                  {app.lastSyncStatus === "ok" ? "after every entry" : "waiting…"}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBackupNow}
                disabled={backingUp}
                className="clay-btn flex h-11 flex-1 items-center justify-center gap-2 bg-primary px-5 text-sm font-extrabold text-primary-foreground sm:flex-none"
              >
                {backingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {backingUp ? "Backing up…" : "Back up now"}
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={removing}
                className="clay-btn flex h-11 flex-1 items-center justify-center gap-2 bg-[#FBE3E3] px-5 text-sm font-extrabold text-destructive sm:flex-none"
              >
                <Trash2 className="h-4 w-4" /> Disconnect
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleConnect} className="mt-5 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  API key <span className="text-primary">*</span>
                </label>
                <div className="clay-input relative flex h-12 items-center">
                  <KeyRound className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
                  <input
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="paste your jsonstorage.net API key"
                    className="w-full bg-transparent px-3 text-sm font-bold outline-none"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-black/5"
                    aria-label="Toggle key visibility"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  Item path <span className="font-semibold normal-case">(optional)</span>
                </label>
                <input
                  value={binId}
                  onChange={(e) => setBinId(e.target.value)}
                  placeholder="leave empty to auto-create"
                  className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
                />
              </div>
            </div>
            <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
              <ExternalLink className="mr-1 inline h-3 w-3" />
              Get a free <span className="font-extrabold">jsonstorage.net</span> API key from{" "}
              <a
                href="https://jsonstorage.net/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-primary underline-offset-2 hover:underline"
              >
                jsonstorage.net
              </a>{" "}
              (free tier: 25 items &amp; 1,000 requests/month — plenty for a family tracker). One shared item for
              the whole family; the key is stored only on this device.
            </p>
            <button
              type="submit"
              disabled={connecting}
              className="clay-btn flex h-12 w-full items-center justify-center gap-2 bg-primary px-6 text-sm font-extrabold text-primary-foreground sm:w-auto sm:px-8"
            >
              {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
              {connecting ? "Connecting…" : "Connect & sync"}
            </button>
          </form>
        )}

        {/* JSON file backup / restore */}
        <div className="mt-5 border-t border-border/60 pt-5">
          <h4 className="font-display text-base font-extrabold">Backup file (JSON)</h4>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            Download a full copy of all users &amp; entries as a JSON file, or restore from one — perfect for
            manual backups on your phone or PC.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="clay-btn flex h-11 flex-1 items-center justify-center gap-2 bg-[#D8E7FF] px-5 text-sm font-extrabold text-[#1f4f8c] sm:flex-none"
            >
              <Download className="h-4 w-4" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="clay-btn flex h-11 flex-1 items-center justify-center gap-2 bg-[#F4E8D7] px-5 text-sm font-extrabold text-foreground sm:flex-none"
            >
              <Upload className="h-4 w-4" /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={onPickFile}
            />
          </div>

          <AlertDialog open={pendingImport != null} onOpenChange={(open) => !open && setPendingImport(null)}>
            <AlertDialogTrigger asChild>
              <span />
            </AlertDialogTrigger>
            <AlertDialogContent className="clay border-0">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-display text-xl">Restore this backup?</AlertDialogTitle>
                <AlertDialogDescription className="font-medium">
                  This will <span className="font-extrabold text-destructive">replace everything</span> on this
                  device (all users &amp; entries) with the contents of the file, then push it to the cloud. This
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="h-11 font-bold">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleImport}
                  disabled={importing}
                  className="clay-btn h-11 bg-primary font-extrabold text-white"
                >
                  {importing ? "Restoring…" : "Yes, restore"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {allUsers.length === 0 ? (
        <EmptyState emoji="👋" title="No users yet" description="Add the first user above — they'll appear here." />
      ) : (
        <div className="clay overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border/70 text-left text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-4">User</th>
                  <th className="px-4 py-4">Role</th>
                  <th className="px-4 py-4 text-right">Transactions</th>
                  <th className="px-4 py-4 text-right">Total spent</th>
                  <th className="px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allUsers.map((u) => {
                  const s = statsFor(allExpenses, u._id);
                  const isMe = u._id === user?._id;
                  return (
                    <tr key={u._id} className="border-b border-border/50 last:border-0 hover:bg-black/[0.03]">
                      <td className="px-5 py-3.5">
                        <p className="flex items-center gap-1.5 font-extrabold">
                          @{u.username}
                          {isMe && (
                            <span className="clay-chip bg-[#E3DDFF] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#43308c]">
                              you
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-semibold text-muted-foreground">
                          joined {new Date(u.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`clay-chip px-2.5 py-1 text-[11px] font-extrabold ${u.role === "admin" ? "bg-[#E3DDFF] text-[#43308c]" : "bg-card text-muted-foreground"}`}>
                          {u.role === "admin" ? "🛡️ admin" : "user"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold">{s.count}</td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-[#c2402f]">{formatINR(s.spent)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/dashboard/admin/users/${u._id}`}
                            className="clay-btn flex h-9 w-9 items-center justify-center bg-[#D8E7FF] text-[#1f4f8c]"
                            aria-label="View user data"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {isMe ? (
                            <span
                              className="clay-chip flex h-9 items-center gap-1 bg-[#E3DDFF] px-2.5 text-[11px] font-extrabold text-[#43308c]"
                              title="You can't change your own admin role"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" /> You
                            </span>
                          ) : u.role === "admin" ? (
                            <button
                              type="button"
                              onClick={() => handleRole(u._id, false)}
                              disabled={busyId === u._id}
                              className="clay-btn flex h-9 w-9 items-center justify-center bg-[#F4E8D7] text-muted-foreground"
                              aria-label="Demote user"
                            >
                              <ShieldOff className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRole(u._id, true)}
                              disabled={busyId === u._id}
                              className="clay-btn flex h-9 w-9 items-center justify-center bg-[#E3DDFF] text-[#43308c]"
                              aria-label="Promote to admin"
                            >
                              <ShieldCheck className="h-4 w-4" />
                            </button>
                          )}
                          <AlertDialog
                            open={resetId === u._id}
                            onOpenChange={(open) => {
                              if (!open) {
                                setResetId(null);
                                setResetPw("");
                              }
                            }}
                          >
                            <AlertDialogTrigger asChild>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetId(u._id);
                                  setResetPw("");
                                }}
                                className="clay-btn flex h-9 w-9 items-center justify-center bg-[#FFE9CE] text-[#7a4a21]"
                                aria-label="Reset password"
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="clay border-0">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="font-display text-xl">Reset password for @{u.username}</AlertDialogTitle>
                                <AlertDialogDescription className="font-medium">
                                  Type a new password for this user.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <input
                                type="password"
                                value={resetPw}
                                onChange={(e) => setResetPw(e.target.value)}
                                placeholder="new password (min 4 chars)"
                                autoFocus
                                className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
                              />
                              <AlertDialogFooter>
                                <AlertDialogCancel className="h-11 font-bold">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={handleReset}
                                  disabled={busyId === u._id || resetPw.length < 4}
                                  className="clay-btn h-11 bg-primary font-extrabold text-white"
                                >
                                  {busyId === u._id ? "Resetting…" : "Reset password"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <button
                                type="button"
                                className="clay-btn flex h-9 w-9 items-center justify-center bg-[#FBE3E3] text-destructive"
                                aria-label="Delete user"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="clay border-0">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="font-display text-xl">Delete @{u.username}?</AlertDialogTitle>
                                <AlertDialogDescription className="font-medium">
                                  This permanently removes their account and all{" "}
                                  <span className="font-extrabold">{s.count} transactions</span>. This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="h-11 font-bold">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(u._id)}
                                  disabled={busyId === u._id}
                                  className="clay-btn h-11 bg-destructive font-extrabold text-white"
                                >
                                  {busyId === u._id ? "Deleting…" : "Yes, delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs font-semibold text-muted-foreground">
        All users' data syncs through the same jsonstorage.net item — the admin can view, restore and clean up any
        entry. Use with care. 🧡
      </p>
    </div>
  );
}
