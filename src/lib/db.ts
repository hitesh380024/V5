import type { Frequency } from "./categories";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Role = "admin" | "user";

export type User = {
  _id: string;
  username: string; // unique, case-insensitive
  passwordSalt: string;
  passwordHash: string; // PBKDF2 (SHA-256, 100k iterations), hex
  role: Role;
  createdAt: number;
  updatedAt: number;
};

export type Expense = {
  _id: string;
  userId: string;
  amount: number;
  type: "expense" | "income";
  category: string;
  description?: string;
  date: string; // YYYY-MM-DD
  paymentMethod?: string;
  recurring: boolean;
  frequency?: Frequency;
  active?: boolean; // recurring on/off (undefined = on)
  createdAt: number;
  updatedAt: number;
};

export type ExpenseInput = {
  amount: number;
  type: "expense" | "income";
  category: string;
  description?: string;
  date: string;
  paymentMethod?: string;
  recurring: boolean;
  frequency?: Frequency;
  active?: boolean;
};

/** The full local database, stored in localStorage and synced to the cloud. */
export type DB = {
  version: 1;
  updatedAt: number; // last local mutation — used for conflict detection
  users: User[];
  expenses: Expense[];
};

/** Cloud (jsonstorage.net) connection settings — stored on-device only, never in the item. */
export type CloudConfig = {
  binId?: string; // item path like "userId/itemId" returned by jsonstorage.net
  apiKey?: string;
  lastSyncStatus?: string;
  lastSyncAt?: number;
};

/** The exact shape written into the jsonstorage.net item. */
export type BinRecord = {
  __app: "paisatrack";
  version: 1;
  updatedAt: number;
  users: User[];
  expenses: Expense[];
};

export type Session = {
  userId: string;
  username: string;
  role: Role;
};

/* ------------------------------------------------------------------ */
/* Storage keys                                                        */
/* ------------------------------------------------------------------ */

const DB_KEY = "paisatrack_db_v1";
const SESSION_KEY = "paisatrack_session_v1";
const CLOUD_KEY = "paisatrack_cloud_v1";

export function emptyDB(): DB {
  return { version: 1, updatedAt: 0, users: [], expenses: [] };
}

export function loadDB(): DB {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) return emptyDB();
    const parsed = JSON.parse(raw) as Partial<DB>;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
      users: Array.isArray(parsed.users) ? (parsed.users as User[]) : [],
      expenses: Array.isArray(parsed.expenses) ? (parsed.expenses as Expense[]) : [],
    };
  } catch {
    return emptyDB();
  }
}

export function saveDB(db: DB) {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // storage full / blocked — non-fatal
  }
}

export function loadSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (!s?.userId) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadCloudConfig(): CloudConfig {
  try {
    const raw = window.localStorage.getItem(CLOUD_KEY);
    if (!raw) return {};
    const c = JSON.parse(raw) as CloudConfig;
    return {
      binId: typeof c.binId === "string" ? c.binId : undefined,
      apiKey: typeof c.apiKey === "string" ? c.apiKey : undefined,
      lastSyncStatus: typeof c.lastSyncStatus === "string" ? c.lastSyncStatus : undefined,
      lastSyncAt: typeof c.lastSyncAt === "number" ? c.lastSyncAt : undefined,
    };
  } catch {
    return {};
  }
}

export function saveCloudConfig(config: CloudConfig) {
  try {
    window.localStorage.setItem(CLOUD_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* IDs & password hashing (WebCrypto PBKDF2)                           */
/* ------------------------------------------------------------------ */

export function uid(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function makeSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Secure context required for login. Open the app over https.");
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/\s+/g, " ");
}

export function usernameValid(username: string): boolean {
  return /^[a-z0-9._-]{3,24}$/.test(normalizeUsername(username));
}

/* ------------------------------------------------------------------ */
/* jsonstorage.net client (browser fetch)                              */
/* ------------------------------------------------------------------ */

const JSONSTORAGE_BASE = "https://api.jsonstorage.net/v1/json";

export function emptyBinRecord(): BinRecord {
  return { __app: "paisatrack", version: 1, updatedAt: 0, users: [], expenses: [] };
}

export function toBinRecord(db: DB): BinRecord {
  return {
    __app: "paisatrack",
    version: 1,
    updatedAt: db.updatedAt,
    users: db.users,
    expenses: db.expenses,
  };
}

function jsonstorageUrl(path: string, apiKey: string): string {
  const key = encodeURIComponent(apiKey);
  return `${JSONSTORAGE_BASE}/${path}?apiKey=${key}`;
}

/**
 * Create a brand-new item and return its path ("userId/itemId") as the bin id.
 * POST /v1/json?apiKey=...  →  201 {"uri":"https://api.jsonstorage.net/v1/json/{userId}/{itemId}"}
 */
export async function jsonstorageCreate(apiKey: string, data: unknown): Promise<string> {
  const key = encodeURIComponent(apiKey);
  const res = await fetch(`${JSONSTORAGE_BASE}?apiKey=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`jsonstorage.net create failed (${res.status}) ${body.slice(0, 140)}`);
  }
  const json = (await res.json()) as { uri?: string };
  const uri = json.uri ?? "";
  // Extract the "userId/itemId" part after /v1/json/
  const m = uri.match(/\/v1\/json\/([^/]+\/[^/?#]+)/);
  const path = m ? m[1] : "";
  if (!path) throw new Error("jsonstorage.net did not return an item path");
  return path;
}

/** Read the latest copy of an item. Returns null when there is no data yet. */
export async function jsonstorageRead(apiKey: string, path: string): Promise<unknown> {
  const res = await fetch(jsonstorageUrl(path, apiKey));
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`jsonstorage.net read failed (${res.status}) ${body.slice(0, 140)}`);
  }
  return res.json();
}

/** Overwrite the item with the given data. */
export async function jsonstorageWrite(apiKey: string, path: string, data: unknown): Promise<void> {
  const res = await fetch(jsonstorageUrl(path, apiKey), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`jsonstorage.net write failed (${res.status}) ${body.slice(0, 140)}`);
  }
}

/** Parse a raw item read into a BinRecord, tolerating foreign/old shapes. */
export function parseBinRecord(value: unknown): BinRecord | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<BinRecord>;
  if (v.__app !== "paisatrack") return null;
  return {
    __app: "paisatrack",
    version: 1,
    updatedAt: typeof v.updatedAt === "number" ? v.updatedAt : 0,
    users: Array.isArray(v.users) ? (v.users as User[]) : [],
    expenses: Array.isArray(v.expenses) ? (v.expenses as Expense[]) : [],
  };
}
