import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useAuth } from "@/hooks/use-auth";
import { useApp } from "@/lib/store";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(
  returnTo: string | null,
  fallback = "/dashboard",
) {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

function Logo() {
  return (
    <Link
      to="/"
      className="clay-btn flex h-14 w-14 items-center justify-center bg-primary text-xl font-extrabold text-primary-foreground"
    >
      ₹
    </Link>
  );
}

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isAuthenticated, signIn } = useAuth();
  const app = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // first run — the very first account becomes the admin
  const needsAdmin = app.allUsers.length === 0;

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirect);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(username, password);
      navigate(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
      setBusy(false);
    }
  };

  const handleCreateAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await app.createAdmin(username, password);
      toast.success("Admin account created — welcome! 🎉");
      navigate(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link
        to="/"
        className="clay-btn absolute left-5 top-5 flex h-10 w-10 items-center justify-center bg-card text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>

      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight">
            Paisa<span className="text-primary">Track</span>
          </h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Track every rupee — no email, no OTP.
          </p>
        </div>

        <Card className="clay overflow-hidden border-0 pb-0 shadow-none">
          <CardHeader className="text-center">
            <CardTitle className="font-display text-2xl">
              {needsAdmin ? "Create the admin account" : "Welcome back"}
            </CardTitle>
            <CardDescription className="font-medium">
              {needsAdmin
                ? "You're the very first user — this account becomes the admin. No email needed."
                : "Log in with the username & password your admin gave you."}
            </CardDescription>
          </CardHeader>
          <form onSubmit={needsAdmin ? handleCreateAdmin : handleSubmit}>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  Username
                </label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. rahul"
                  autoCapitalize="none"
                  autoComplete="username"
                  className="clay-input h-12 w-full px-4 text-sm font-bold outline-none"
                  required
                  disabled={busy}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  Password
                </label>
                <div className="clay-input relative flex h-12 items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={needsAdmin ? "new-password" : "current-password"}
                    className="w-full bg-transparent px-4 text-sm font-bold outline-none"
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-black/5"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {error && (
                <p className="rounded-xl bg-destructive/10 px-3 py-2 text-center text-sm font-semibold text-destructive">
                  {error}
                </p>
              )}
              {needsAdmin && (
                <p className="flex items-center gap-1.5 rounded-xl bg-[#E3DDFF] px-3 py-2 text-center text-xs font-extrabold text-[#43308c]">
                  <ShieldCheck className="h-3.5 w-3.5" /> First account = Admin
                </p>
              )}
              <Button
                type="submit"
                className="clay-btn h-12 w-full bg-primary font-extrabold text-primary-foreground"
                disabled={busy}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : needsAdmin ? (
                  <UserPlus className="mr-2 h-4 w-4" />
                ) : (
                  <LogIn className="mr-2 h-4 w-4" />
                )}
                {busy
                  ? "Please wait…"
                  : needsAdmin
                    ? "Create account & get started"
                    : "Log in"}
              </Button>
            </CardContent>
          </form>

          <div className="border-t border-border/70 bg-[#F6EAD7] px-6 py-4 text-center text-xs font-semibold text-muted-foreground">
            {app.binConfigured ? (
              <>
                ☁️ Cloud backup {app.isOnline ? "connected" : "offline — changes save on this device"}
                {app.lastSyncStatus && app.lastSyncStatus !== "ok" && (
                  <span className="font-extrabold text-destructive"> · {app.lastSyncStatus.slice(0, 40)}</span>
                )}
              </>
            ) : (
              "Your data stays on this device — the admin can turn on cloud backup from the Admin panel"
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense>
      <Auth {...props} />
    </Suspense>
  );
}
