import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  emptyDB,
  emptyBinRecord,
  hashPassword,
  jsonstorageCreate,
  jsonstorageRead,
  jsonstorageWrite,
  loadCloudConfig,
  loadDB,
  loadSession,
  makeSalt,
  normalizeUsername,
  parseBinRecord,
  saveCloudConfig,
  saveDB,
  saveSession,
  toBinRecord,
  uid,
  usernameValid,
  type BinRecord,
  type CloudConfig,
  type DB,
  type Expense,
  type ExpenseInput,
  type Role,
  type Session,
  type User,
} from "./db";
import type { Frequency } from "./categories";
import { registerBackupTrigger } from "./backupTrigger";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

type AppValue = {
  // auth
  currentUser: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  createAdmin: (username: string, password: string) => Promise<void>;
  signOut: () => void;
  changePassword: (current: string, next: string) => Promise<void>;
  // data (current user's)
  expenses: Expense[];
  allUsers: User[];
  allExpenses: Expense[];
  // expense actions
  addExpense: (input: ExpenseInput) => string;
  updateExpense: (id: string, input: ExpenseInput) => void;
  removeExpense: (id: string) => void;
  toggleRecurring: (id: string) => void;
  seedDemoData: () => number;
  // admin actions
  createUser: (username: string, password: string) => Promise<void>;
  setUserRole: (id: string, role: Role) => void;
  resetPassword: (id: string, newPassword: string) => Promise<void>;
  removeUser: (id: string) => void;
  deleteExpenseByAdmin: (id: string) => void;
  // cloud (jsonstorage.net) — configured by the admin only
  binConfigured: boolean;
  lastSyncStatus: string | null;
  isOnline: boolean;
  backupFlash: boolean; // green "backed up" tick pulse after a successful sync
  backupRecord: BinRecord; // full backup object for the JSON file export
  connectCloud: (binId: string, apiKey: string) => Promise<string>;
  disconnectCloud: () => void;
  backupNow: () => Promise<string>;
  importBackup: (value: unknown) => Promise<string>;
  requestSync: () => void;
};

const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <AppProvider>");
  return value;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => loadDB());
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [config, setConfig] = useState<CloudConfig>(() => loadCloudConfig());
  const [isOnline, setIsOnline] = useState<boolean>(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  const [backupFlash, setBackupFlash] = useState(false);

  // refs so the sync engine always reads fresh values without re-subscribing
  const dbRef = useRef(db);
  const configRef = useRef(config);
  const pushTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);

  const commit = useCallback((next: DB) => {
    next.updatedAt = Date.now();
    dbRef.current = next;
    saveDB(next);
    setDb(next);
    schedulePush();
  }, []);

  const requireAdmin = useCallback(() => {
    const me = dbRef.current.users.find((u) => u._id === session?.userId);
    if (me?.role !== "admin") throw new Error("Admin access required");
  }, [session]);

  /* ------------------------- sync engine ------------------------- */

  const schedulePush = useCallback(() => {
    if (pushTimer.current) window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => {
      void pushNow();
    }, 2500);
  }, []);

  const setSyncStatus = useCallback((status: string) => {
    setConfig((prev) => {
      const next = { ...prev, lastSyncStatus: status };
      configRef.current = next;
      saveCloudConfig(next);
      return next;
    });
  }, []);

  const flashGreenTick = useCallback(() => {
    setBackupFlash(true);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setBackupFlash(false), 2600);
  }, []);

  const pushNow = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg.binId || !cfg.apiKey) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    try {
      await jsonstorageWrite(cfg.apiKey, cfg.binId, toBinRecord(dbRef.current));
      const now = Date.now();
      setConfig((prev) => {
        const next = { ...prev, lastSyncStatus: "ok", lastSyncAt: now };
        configRef.current = next;
        saveCloudConfig(next);
        return next;
      });
      flashGreenTick();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "sync failed";
      setSyncStatus(`error: ${msg.slice(0, 80)}`);
    }
  }, [setSyncStatus, flashGreenTick]);

  /** Pull the cloud copy; newer side wins at the whole-item level. */
  const refresh = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg.binId || !cfg.apiKey) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      const raw = await jsonstorageRead(cfg.apiKey, cfg.binId);
      const remote = parseBinRecord(raw);
      if (remote && remote.updatedAt > dbRef.current.updatedAt) {
        const next: DB = {
          version: 1,
          updatedAt: remote.updatedAt,
          users: remote.users,
          expenses: remote.expenses,
        };
        dbRef.current = next;
        saveDB(next);
        setDb(next);
        setSyncStatus("ok");
      } else if (!remote || remote.updatedAt < dbRef.current.updatedAt) {
        // Cloud empty or older — push our copy up.
        void pushNow();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "sync failed";
      setSyncStatus(`error: ${msg.slice(0, 80)}`);
    }
  }, [pushNow, setSyncStatus]);

  const backupNow = useCallback(async (): Promise<string> => {
    const cfg = configRef.current;
    if (!cfg.binId || !cfg.apiKey) {
      throw new Error("Cloud backup is not configured yet");
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new Error("You're offline — changes are saved on this device and will sync when you're back online.");
    }
    try {
      await jsonstorageWrite(cfg.apiKey, cfg.binId, toBinRecord(dbRef.current));
      const now = Date.now();
      setConfig((prev) => {
        const next = { ...prev, lastSyncStatus: "ok", lastSyncAt: now };
        configRef.current = next;
        saveCloudConfig(next);
        return next;
      });
      flashGreenTick();
      return "Cloud backup complete";
    } catch (err) {
      const msg = err instanceof Error ? err.message : "backup failed";
      setSyncStatus(`error: ${msg.slice(0, 80)}`);
      throw new Error(msg);
    }
  }, [setSyncStatus, flashGreenTick]);

  const connectCloud = useCallback(
    async (binId: string, apiKey: string): Promise<string> => {
      requireAdmin();
      const key = apiKey.trim();
      const bin = binId.trim();
      if (!key) throw new Error("Please enter your jsonstorage.net API key");

      setConfig((prev) => {
        const next = { ...prev, binId: bin || undefined, apiKey: key, lastSyncStatus: "connecting" };
        configRef.current = next;
        saveCloudConfig(next);
        return next;
      });

      try {
        if (!bin) {
          // Auto-create a fresh item, then push local data into it.
          const path = await jsonstorageCreate(key, emptyBinRecord());
          setConfig((prev) => {
            const next = { ...prev, binId: path };
            configRef.current = next;
            saveCloudConfig(next);
            return next;
          });
          await jsonstorageWrite(key, path, toBinRecord(dbRef.current));
          setSyncStatus("ok");
          flashGreenTick();
          return "Cloud connected — a new jsonstorage.net item was created for you.";
        }
        // Existing item: pull it (merges by newest), then push any newer local data.
        await refresh();
        void pushNow();
        return "Cloud connected & synced.";
      } catch (err) {
        const msg = err instanceof Error ? err.message : "connection failed";
        setSyncStatus(`error: ${msg.slice(0, 80)}`);
        throw new Error(msg);
      }
    },
    [requireAdmin, refresh, pushNow, setSyncStatus, flashGreenTick],
  );

  const disconnectCloud = useCallback(() => {
    if (pushTimer.current) window.clearTimeout(pushTimer.current);
    const next: CloudConfig = {};
    configRef.current = next;
    saveCloudConfig(next);
    setConfig(next);
  }, []);

  const importBackup = useCallback(
    async (value: unknown): Promise<string> => {
      requireAdmin();
      const record = parseBinRecord(value);
      if (!record) {
        throw new Error("That file isn't a valid PaisaTrack backup.");
      }
      const next: DB = {
        version: 1,
        updatedAt: Date.now(),
        users: record.users,
        expenses: record.expenses,
      };
      dbRef.current = next;
      saveDB(next);
      setDb(next);
      void pushNow();
      return `Restored ${record.users.length} users and ${record.expenses.length} entries.`;
    },
    [requireAdmin, pushNow],
  );

  const requestSync = useCallback(() => {
    void refresh();
    void pushNow();
  }, [refresh, pushNow]);

  // On mount: pull from the cloud if configured, and register the tiny
  // "requestBackup()" bus so existing page code keeps working.
  useEffect(() => {
    void refresh();
    registerBackupTrigger(() => requestSync());
    return () => registerBackupTrigger(() => undefined);
  }, [refresh, requestSync]);

  // Reconnect handling — "data stored locally until internet is available".
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      void refresh();
      void pushNow();
    };
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [refresh, pushNow]);

  /* --------------------------- auth ------------------------------ */

  const signIn = useCallback(
    async (username: string, password: string) => {
      const uname = normalizeUsername(username);
      const user = dbRef.current.users.find((u) => normalizeUsername(u.username) === uname);
      if (!user) {
        throw new Error("No account with that username. Your admin needs to create it first.");
      }
      const hash = await hashPassword(password, user.passwordSalt);
      if (hash !== user.passwordHash) throw new Error("Incorrect password. Try again.");
      const s: Session = { userId: user._id, username: user.username, role: user.role };
      setSession(s);
      saveSession(s);
    },
    [],
  );

  const createAdmin = useCallback(
    async (username: string, password: string) => {
      const uname = normalizeUsername(username);
      if (dbRef.current.users.length > 0) {
        throw new Error("An admin account already exists on this device.");
      }
      if (!usernameValid(uname)) {
        throw new Error("Username must be 3–24 characters (letters, numbers, . _ -).");
      }
      if (password.length < 4) throw new Error("Password must be at least 4 characters.");
      const salt = makeSalt();
      const hash = await hashPassword(password, salt);
      const user: User = {
        _id: uid(),
        username: uname,
        passwordSalt: salt,
        passwordHash: hash,
        role: "admin",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      commit({ ...dbRef.current, users: [...dbRef.current.users, user] });
      const s: Session = { userId: user._id, username: user.username, role: "admin" };
      setSession(s);
      saveSession(s);
    },
    [commit],
  );

  const signOut = useCallback(() => {
    setSession(null);
    saveSession(null);
  }, []);

  const changePassword = useCallback(
    async (current: string, next: string) => {
      const me = dbRef.current.users.find((u) => u._id === session?.userId);
      if (!me) throw new Error("Not signed in");
      const curHash = await hashPassword(current, me.passwordSalt);
      if (curHash !== me.passwordHash) throw new Error("Current password is incorrect");
      if (next.length < 4) throw new Error("New password must be at least 4 characters");
      const salt = makeSalt();
      const hash = await hashPassword(next, salt);
      const users = dbRef.current.users.map((u) =>
        u._id === me._id ? { ...u, passwordSalt: salt, passwordHash: hash, updatedAt: Date.now() } : u,
      );
      commit({ ...dbRef.current, users });
    },
    [commit, session],
  );

  /* ------------------------ expense actions ----------------------- */

  const addExpense = useCallback(
    (input: ExpenseInput): string => {
      if (!session) throw new Error("Not signed in");
      if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Amount must be a positive number");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Invalid date");
      if (input.recurring && !input.frequency) throw new Error("Frequency is required for recurring entries");
      const exp: Expense = {
        _id: uid(),
        userId: session.userId,
        amount: Math.round(input.amount * 100) / 100,
        type: input.type,
        category: input.category,
        description: input.description,
        date: input.date,
        paymentMethod: input.paymentMethod,
        recurring: input.recurring,
        frequency: input.recurring ? input.frequency : undefined,
        active: input.recurring ? (input.active ?? true) : false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      commit({ ...dbRef.current, expenses: [...dbRef.current.expenses, exp] });
      return exp._id;
    },
    [commit, session],
  );

  const updateExpense = useCallback(
    (id: string, input: ExpenseInput) => {
      const expenses = dbRef.current.expenses.map((e) =>
        e._id === id
          ? {
              ...e,
              amount: Math.round(input.amount * 100) / 100,
              type: input.type,
              category: input.category,
              description: input.description,
              date: input.date,
              paymentMethod: input.paymentMethod,
              recurring: input.recurring,
              frequency: input.recurring ? input.frequency : undefined,
              active: input.recurring ? (input.active ?? true) : false,
              updatedAt: Date.now(),
            }
          : e,
      );
      commit({ ...dbRef.current, expenses });
    },
    [commit],
  );

  const removeExpense = useCallback(
    (id: string) => {
      commit({ ...dbRef.current, expenses: dbRef.current.expenses.filter((e) => e._id !== id) });
    },
    [commit],
  );

  const toggleRecurring = useCallback(
    (id: string) => {
      const expenses = dbRef.current.expenses.map((e) =>
        e._id === id && e.recurring
          ? { ...e, active: !e.active, updatedAt: Date.now() }
          : e,
      );
      commit({ ...dbRef.current, expenses });
    },
    [commit],
  );

  const seedDemoData = useCallback((): number => {
    if (!session) throw new Error("Not signed in");
    const existing = dbRef.current.expenses.filter((e) => e.userId === session.userId);
    if (existing.length > 0) throw new Error("Data already exists");

    const today = new Date();
    const daysAgo = (n: number) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    type SampleInput = {
      amount: number;
      type: "expense" | "income";
      category: string;
      description: string;
      days: number;
      paymentMethod: string;
      recurring?: boolean;
      frequency?: Frequency;
    };

    const samples: SampleInput[] = [
      { amount: 58000, type: "income", category: "salary", description: "Monthly salary", days: 3, paymentMethod: "Net Banking", recurring: true, frequency: "monthly" },
      { amount: 15000, type: "expense", category: "rent", description: "House rent", days: 2, paymentMethod: "UPI", recurring: true, frequency: "monthly" },
      { amount: 2400, type: "expense", category: "mobile", description: "Jio recharge", days: 5, paymentMethod: "UPI", recurring: true, frequency: "monthly" },
      { amount: 3200, type: "expense", category: "fuel", description: "Petrol refill", days: 1, paymentMethod: "UPI" },
      { amount: 640, type: "expense", category: "food", description: "Zomato order", days: 1, paymentMethod: "UPI" },
      { amount: 1850, type: "expense", category: "groceries", description: "BigBasket weekly", days: 2, paymentMethod: "Wallet" },
      { amount: 500, type: "expense", category: "entertainment", description: "Netflix + Prime", days: 6, paymentMethod: "Credit Card", recurring: true, frequency: "monthly" },
      { amount: 1200, type: "expense", category: "fuel", description: "Ola to airport", days: 4, paymentMethod: "UPI" },
      { amount: 900, type: "expense", category: "food", description: "Chai + snacks", days: 0, paymentMethod: "Cash" },
      { amount: 250, type: "expense", category: "shopping", description: "Amazon essentials", days: 0, paymentMethod: "Credit Card" },
      { amount: 2000, type: "expense", category: "investments", description: "Nifty 50 SIP", days: 3, paymentMethod: "Net Banking", recurring: true, frequency: "monthly" },
      { amount: 450, type: "expense", category: "medical", description: "Pharmacy", days: 7, paymentMethod: "UPI" },
      { amount: 850, type: "expense", category: "food", description: "Weekend dinner", days: 8, paymentMethod: "Credit Card" },
      { amount: 150, type: "expense", category: "fuel", description: "Metro card top-up", days: 9, paymentMethod: "Wallet" },
    ];

    const now = Date.now();
    const newExpenses: Expense[] = samples.map((s) => ({
      _id: uid(),
      userId: session.userId,
      amount: s.amount,
      type: s.type,
      category: s.category,
      description: s.description,
      date: daysAgo(s.days),
      paymentMethod: s.paymentMethod,
      recurring: s.recurring ?? false,
      frequency: s.frequency,
      active: s.recurring ?? false,
      createdAt: now,
      updatedAt: now,
    }));
    commit({ ...dbRef.current, expenses: [...dbRef.current.expenses, ...newExpenses] });
    return newExpenses.length;
  }, [commit, session]);

  /* ------------------------ admin actions ------------------------- */

  const createUser = useCallback(
    async (username: string, password: string) => {
      requireAdmin();
      const uname = normalizeUsername(username);
      if (!usernameValid(uname)) {
        throw new Error("Username must be 3–24 characters (letters, numbers, . _ -).");
      }
      if (password.length < 4) throw new Error("Password must be at least 4 characters.");
      if (dbRef.current.users.some((u) => normalizeUsername(u.username) === uname)) {
        throw new Error("That username is already taken.");
      }
      const salt = makeSalt();
      const hash = await hashPassword(password, salt);
      const user: User = {
        _id: uid(),
        username: uname,
        passwordSalt: salt,
        passwordHash: hash,
        role: "user",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      commit({ ...dbRef.current, users: [...dbRef.current.users, user] });
    },
    [commit, requireAdmin],
  );

  const setUserRole = useCallback(
    (id: string, role: Role) => {
      requireAdmin();
      if (id === session?.userId && role !== "admin") {
        throw new Error("You cannot remove your own admin role");
      }
      const users = dbRef.current.users.map((u) =>
        u._id === id ? { ...u, role, updatedAt: Date.now() } : u,
      );
      commit({ ...dbRef.current, users });
    },
    [commit, requireAdmin, session],
  );

  const resetPassword = useCallback(
    async (id: string, newPassword: string) => {
      requireAdmin();
      if (newPassword.length < 4) throw new Error("Password must be at least 4 characters.");
      const salt = makeSalt();
      const hash = await hashPassword(newPassword, salt);
      const users = dbRef.current.users.map((u) =>
        u._id === id ? { ...u, passwordSalt: salt, passwordHash: hash, updatedAt: Date.now() } : u,
      );
      commit({ ...dbRef.current, users });
    },
    [commit, requireAdmin],
  );

  const removeUser = useCallback(
    (id: string) => {
      requireAdmin();
      if (id === session?.userId) throw new Error("You cannot delete your own account");
      const expenses = dbRef.current.expenses.filter((e) => e.userId !== id);
      const users = dbRef.current.users.filter((u) => u._id !== id);
      commit({ ...dbRef.current, users, expenses });
    },
    [commit, requireAdmin, session],
  );

  const deleteExpenseByAdmin = useCallback(
    (id: string) => {
      requireAdmin();
      removeExpense(id);
    },
    [requireAdmin, removeExpense],
  );

  /* -------------------------- derived ----------------------------- */

  const currentUser = useMemo(
    () => db.users.find((u) => u._id === session?.userId) ?? null,
    [db, session],
  );

  const expenses = useMemo(
    () =>
      db.expenses
        .filter((e) => e.userId === session?.userId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [db, session],
  );

  const backupRecord = useMemo(() => toBinRecord(db), [db]);

  const value: AppValue = {
    currentUser,
    isAuthenticated: !!session,
    isLoading: false,
    signIn,
    createAdmin,
    signOut,
    changePassword,
    expenses,
    allUsers: db.users,
    allExpenses: db.expenses,
    addExpense,
    updateExpense,
    removeExpense,
    toggleRecurring,
    seedDemoData,
    createUser,
    setUserRole,
    resetPassword,
    removeUser,
    deleteExpenseByAdmin,
    binConfigured: !!config.binId && !!config.apiKey,
    lastSyncStatus: config.lastSyncStatus ?? null,
    isOnline,
    backupFlash,
    backupRecord,
    connectCloud,
    disconnectCloud,
    backupNow,
    importBackup,
    requestSync,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
