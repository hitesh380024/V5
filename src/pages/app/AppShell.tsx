import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowLeftRight,
  CheckCircle2,
  CloudUpload,
  LayoutDashboard,
  LogOut,
  PieChart,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { useMemo } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/transactions", label: "Transactions", icon: ArrowLeftRight, end: false },
  { to: "/dashboard/recurring", label: "Recurring", icon: RefreshCw, end: false },
  { to: "/dashboard/reports", label: "Reports", icon: PieChart, end: false },
  { to: "/dashboard/settings", label: "Settings", icon: SettingsIcon, end: false },
];

export default function AppShell() {
  const { user, signOut } = useAuth();
  const app = useApp();
  const navigate = useNavigate();

  const isAdmin = user?.role === "admin";
  const backupOk = app.lastSyncStatus === "ok";

  const navItems = useMemo(
    () => (isAdmin ? [...NAV, { to: "/dashboard/admin", label: "Admin", icon: ShieldCheck, end: false }] : NAV),
    [isAdmin],
  );

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  const initials = (user?.username ?? "P")[0]?.toUpperCase() ?? "P";

  return (
    <div className="min-h-screen overflow-x-clip">
      {/* green "backed up" tick — appears after every successful auto-backup */}
      <AnimatePresence>
        {app.backupFlash && app.binConfigured && (
          <motion.div
            key="backup-tick"
            initial={{ opacity: 0, y: -10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 400, damping: 26 }}
            className="clay fixed right-4 top-4 z-50 flex items-center gap-2 bg-[#D8F0DC] px-4 py-2.5"
          >
            <CheckCircle2 className="h-5 w-5 text-[#2b6b2b]" />
            <span className="text-sm font-extrabold text-[#2b6b2b]">Backed up</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col p-4 lg:flex">
        <div className="clay flex h-full flex-col p-4">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 px-2 pt-1">
            <span className="clay-btn flex h-10 w-10 items-center justify-center bg-primary text-base font-extrabold text-primary-foreground">
              ₹
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              Paisa<span className="text-primary">Track</span>
            </span>
          </NavLink>

          <nav className="mt-6 flex flex-1 flex-col gap-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-extrabold transition-all",
                    isActive ? "clay-active text-foreground" : "text-muted-foreground hover:text-foreground",
                  )
                }
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* cloud status */}
          <div className="clay-soft mb-3 flex items-center gap-2.5 p-3">
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-xl",
                backupOk ? "bg-[#D8F0DC] text-[#2b6b2b]" : "bg-card text-muted-foreground",
              )}
            >
              {backupOk ? <CheckCircle2 className="h-4 w-4" /> : app.isOnline ? <CloudUpload className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold">
                {!app.binConfigured
                  ? "No cloud yet"
                  : !app.isOnline
                    ? "Offline"
                    : backupOk
                      ? "Backed up"
                      : "Backing up…"}
              </p>
              <p className="truncate text-[10px] font-semibold text-muted-foreground">
                {!app.isOnline
                  ? "Saved on device"
                  : app.binConfigured
                    ? "jsonstorage.net"
                    : "Set up by admin"}
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="clay-soft flex w-full items-center gap-3 p-2.5 text-left"
              >
                <span
                  className="font-display flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9CE] text-sm font-extrabold"
                  style={{ boxShadow: "var(--clay-shadow-inset)" }}
                >
                  {initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold">@{user?.username ?? "user"}</span>
                  <span className="block truncate text-[10px] font-semibold text-muted-foreground">
                    {user?.role === "admin" ? "admin" : "member"}
                  </span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="clay-soft w-56 border-0">
              <DropdownMenuLabel className="font-display text-sm">My account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/dashboard/settings")} className="cursor-pointer font-semibold">
                <SettingsIcon className="mr-2 h-4 w-4" /> Settings
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem onClick={() => navigate("/dashboard/admin")} className="cursor-pointer font-semibold">
                  <ShieldCheck className="mr-2 h-4 w-4" /> Admin panel
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer font-semibold text-destructive focus:text-destructive">
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 px-4 pt-4 lg:hidden">
        <div className="clay-soft flex items-center justify-between p-3">
          <NavLink to="/dashboard" className="flex items-center gap-2">
            <span className="clay-btn flex h-9 w-9 items-center justify-center bg-primary text-sm font-extrabold text-primary-foreground">
              ₹
            </span>
            <span className="font-display text-lg font-bold">
              Paisa<span className="text-primary">Track</span>
            </span>
          </NavLink>
          <div className="flex items-center gap-2">
            {!app.isOnline && (
              <span className="flex h-9 items-center gap-1 rounded-xl bg-[#FBE3E3] px-2.5 text-[10px] font-extrabold text-[#a03a2f]">
                <WifiOff className="h-3.5 w-3.5" /> offline
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate("/dashboard/transactions?new=1")}
              className="clay-btn flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground"
              aria-label="Add entry"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="px-4 pb-28 pt-6 lg:ml-64 lg:px-8 lg:pb-10 lg:pt-8">
        <div className="mx-auto w-full max-w-5xl">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="clay fixed inset-x-4 bottom-4 z-30 flex items-center justify-around p-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[9px] font-extrabold transition-all sm:text-[10px]",
                isActive ? "clay-active text-primary" : "text-muted-foreground",
              )
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span className="w-full truncate text-center leading-tight">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
