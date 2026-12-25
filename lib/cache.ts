import fs from "node:fs";
import path from "node:path";

export const TRENDING_TTL_MS = 10 * 60 * 1000; // 10 minutes server cache
export const REFRESH_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes manual refresh cache window
export const REPO_DETAIL_TTL_MS = 30 * 60 * 1000; // 30 minutes repo detail cache

export interface CacheEntry<T> {
  data: T;
  cachedAt: string;
  cachedAtMs: number;
  expiresAt: string;
  expiresAtMs: number;
}

const memoryStore = new Map<string, CacheEntry<unknown>>();
const inFlightStore = new Map<string, Promise<unknown>>();

const CACHE_DIR = path.join(process.cwd(), ".cache");

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}

function getCacheFilePath(key: string): string {
  return path.join(CACHE_DIR, `${sanitizeKey(key)}.json`);
}

function ensureCacheDir(): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch {
    // Ignore read-only filesystem errors; memory cache still works
  }
}

export function getCacheEntry<T>(key: string): {
  entry: CacheEntry<T> | null;
  isFresh: boolean;
} {
  const now = Date.now();
  let entry = memoryStore.get(key) as CacheEntry<T> | undefined;

  if (!entry) {
    try {
      const filePath = getCacheFilePath(key);
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw) as CacheEntry<T>;
        if (
          parsed &&
          typeof parsed.cachedAtMs === "number" &&
          typeof parsed.expiresAtMs === "number" &&
          parsed.data !== undefined
        ) {
          entry = parsed;
          memoryStore.set(key, parsed as CacheEntry<unknown>);
        }
      }
    } catch {
      // Corrupt or unreadable cache file is ignored
    }
  }

  if (!entry) {
    return { entry: null, isFresh: false };
  }

  return {
    entry,
    isFresh: now < entry.expiresAtMs,
  };
}

export function setCacheEntry<T>(key: string, data: T, ttlMs: number): CacheEntry<T> {
  const now = Date.now();
  const entry: CacheEntry<T> = {
    data,
    cachedAt: new Date(now).toISOString(),
    cachedAtMs: now,
    expiresAt: new Date(now + ttlMs).toISOString(),
    expiresAtMs: now + ttlMs,
  };

  memoryStore.set(key, entry as CacheEntry<unknown>);

  try {
    ensureCacheDir();
    const filePath = getCacheFilePath(key);
    const tmpPath = `${filePath}.${process.pid}.${now}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(entry), "utf-8");
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Best-effort disk persistence
  }

  return entry;
}

export function getRemainingCooldownSeconds(
  cachedAtMs: number,
  cooldownMs: number = REFRESH_COOLDOWN_MS
): number {
  const elapsed = Date.now() - cachedAtMs;
  if (elapsed >= cooldownMs) return 0;
  return Math.ceil((cooldownMs - elapsed) / 1000);
}

export function dedupeInFlight<T>(key: string, task: () => Promise<T>): Promise<T> {
  const existing = inFlightStore.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const promise = task().finally(() => {
    inFlightStore.delete(key);
  });
  inFlightStore.set(key, promise as Promise<unknown>);
  return promise;
}
