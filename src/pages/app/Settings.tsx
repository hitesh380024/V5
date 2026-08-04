import { PageHeader } from "@/components/app/PageHeader";
import { Loader2, LogOut, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useApp } from "@/lib/store";

function StatusPill({ status }: { status: string | null }) {
  if (!status) {
    return <span className="clay-chip bg-card px-3 py-1 text-xs font-extrabold text-muted-foreground">Never synced</span>;
  }
  if (status === "ok") {
    return <span className="clay-chip bg-[#D8F0DC] px-3 py-1 text-xs font-extrabold text-[#2b6b2b]">✓ Synced</span>;
  }
  return <span className="clay-chip bg-[#FBE3E3] px-3 py-1 text-xs font-extrabold text-[#a03a2f]">⚠ {status.slice(0, 60)}</span>;
}

export default function Settings() {
  const { user, signOut } = useAuth();
  const app = useApp();

  // change password
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  const isAdmin = user?.role === "admin";
  const initial = (user?.username ?? "P")[0]?.toUpperCase() ?? "P";

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPw(true);
    try {
      await app.changePassword(curPw, newPw);
      toast.success("Password updated");
      setCurPw("");
      setNewPw("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setChangingPw(false);
    }
  };

  const handleSignOut = () => {
    signOut();
    window.location.href = "/";
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Profile, cloud backup & account" />

      {/* profile */}
      <div className="clay mb-5 flex flex-wrap items-center gap-4 p-6">
        <div
          className="font-display flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-[#FFE9CE] text-2xl font-extrabold"
          style={{ boxShadow: "var(--clay-shadow-inset)" }}
        >
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-xl font-extrabold">@{user?.username ?? "user"}</p>
          <p className="truncate text-sm font-semibold text-muted-foreground">
            Username &amp; password login — no email needed
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {isAdmin ? (
            <span className="clay-chip flex items-center gap-1 bg-[#E3DDFF] px-3 py-1.5 text-xs font-extrabold text-[#43308c]">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin
            </span>
          ) : (
            <span className="clay-chip bg-card px-3 py-1.5 text-xs font-extrabold text-muted-foreground">User</span>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="clay-btn flex h-10 items-center gap-2 bg-[#FBE3E3] px-4 text-sm font-extrabold text-destructive"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>

      {/* change password */}
      <div className="clay mb-5 p-6">
        <h3 className="font-display text-lg font-extrabold">Change password</h3>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          Forgotten password? Ask your admin to reset it.
        </p>
        <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              placeholder="Current password"
              autoComplete="current-password"
              className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
              required
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="New password (min 4 chars)"
              autoComplete="new-password"
              className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={changingPw || !curPw || !newPw}
            className="clay-btn flex h-11 w-full items-center justify-center gap-2 bg-[#F4E8D7] px-6 text-sm font-extrabold text-foreground sm:w-auto"
          >
            {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </button>
        </form>
      </div>

      {/* cloud backup status (read-only — configured by the admin) */}
      <div className="clay mb-5 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D8E7FF]"
            style={{ boxShadow: "var(--clay-shadow-soft)" }}
          >
            <ShieldCheck className="h-6 w-6 text-[#1f4f8c]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-extrabold">Cloud backup</h3>
            <p className="text-xs font-semibold text-muted-foreground">
              Your data is saved on this device and backed up to the family's{" "}
              <span className="font-extrabold">jsonstorage.net</span> item — every entry is backed up
              automatically when you're online.
            </p>
          </div>
          <StatusPill status={app.lastSyncStatus} />
        </div>

        {app.binConfigured ? (
          <div className="clay-inset mt-5 grid gap-3 p-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">Status</p>
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                {app.isOnline ? <Wifi className="h-4 w-4 text-[#2b6b2b]" /> : <WifiOff className="h-4 w-4 text-[#c2402f]" />}
                {app.isOnline ? "Online — changes back up automatically" : "Offline — saved locally, backs up when back online"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">Managed by</p>
              <p className="text-sm font-extrabold">The admin, from the Admin panel</p>
            </div>
          </div>
        ) : (
          <div className="clay-inset mt-5 p-4">
            <p className="text-sm font-semibold text-muted-foreground">
              Cloud backup isn't set up yet. The <span className="font-extrabold text-foreground">admin</span> adds
              the jsonstorage.net API key once in the{" "}
              <Link to="/dashboard/admin" className="font-extrabold text-primary underline-offset-2 hover:underline">
                Admin panel
              </Link>{" "}
              — everyone else just uses the app.
            </p>
          </div>
        )}
      </div>

      {/* admin shortcut */}
      {isAdmin && (
        <Link to="/dashboard/admin">
          <div className="clay-soft flex items-center gap-4 p-5 transition-transform duration-150 hover:-translate-y-0.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E3DDFF]"
              style={{ boxShadow: "var(--clay-shadow-soft)" }}
            >
              <ShieldCheck className="h-6 w-6 text-[#43308c]" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-extrabold">Admin panel</h3>
              <p className="text-xs font-semibold text-muted-foreground">
                Create users, manage everyone's data &amp; set up the cloud backup.
              </p>
            </div>
            <span className="text-primary">→</span>
          </div>
        </Link>
      )}

      <div className="clay-soft p-5">
        <h3 className="font-display text-lg font-extrabold">About</h3>
        <p className="mt-1 text-sm font-medium leading-relaxed text-muted-foreground">
          PaisaTrack lives on your device (localStorage) and backs up to your family's jsonstorage.net
          item — no server, no email, no ads. Made with 🧡 for India.
        </p>
      </div>
    </div>
  );
}
