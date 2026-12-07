import { Redis } from "@upstash/redis";

/** Small storage interface so the app runs on Upstash Redis (Vercel) or in memory (local dev). */
export interface Store {
  getJSON<T>(key: string): Promise<T | null>;
  setJSON(key: string, value: unknown): Promise<void>;
  hgetall(key: string): Promise<Record<string, string>>;
  hsetMany(key: string, values: Record<string, string>): Promise<void>;
  /** Sets the field only if it does not exist yet. Returns true if it was set (atomic). */
  hsetnx(key: string, field: string, value: string): Promise<boolean>;
  hdel(key: string, field: string): Promise<void>;
  del(...keys: string[]): Promise<void>;
  count(key: string): Promise<number>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  /** Tries to take a short-lived lock. Returns a token if acquired, otherwise null. */
  lock(key: string, ttlSeconds: number): Promise<string | null>;
  unlock(key: string, token: string): Promise<void>;
}

class MemoryStore implements Store {
  private kv = new Map<string, string>();
  private hashes = new Map<string, Map<string, string>>();
  private counters = new Map<string, { n: number; exp: number }>();
  private locks = new Map<string, { token: string; exp: number }>();

  async getJSON<T>(key: string) {
    const v = this.kv.get(key);
    return v === undefined ? null : (JSON.parse(v) as T);
  }
  async setJSON(key: string, value: unknown) {
    this.kv.set(key, JSON.stringify(value));
  }
  async hgetall(key: string) {
    return Object.fromEntries(this.hashes.get(key) ?? []);
  }
  async hsetMany(key: string, values: Record<string, string>) {
    const h = this.hashes.get(key) ?? new Map<string, string>();
    for (const [f, v] of Object.entries(values)) h.set(f, v);
    this.hashes.set(key, h);
  }
  async hsetnx(key: string, field: string, value: string) {
    const h = this.hashes.get(key) ?? new Map<string, string>();
    if (h.has(field)) return false;
    h.set(field, value);
    this.hashes.set(key, h);
    return true;
  }
  async hdel(key: string, field: string) {
    this.hashes.get(key)?.delete(field);
  }
  async del(...keys: string[]) {
    for (const k of keys) {
      this.kv.delete(k);
      this.hashes.delete(k);
      this.counters.delete(k);
    }
  }
  async count(key: string) {
    const c = this.counters.get(key);
    if (!c || c.exp < Date.now()) return 0;
    return c.n;
  }
  async incr(key: string, ttlSeconds: number) {
    const c = this.counters.get(key);
    if (!c || c.exp < Date.now()) {
      this.counters.set(key, { n: 1, exp: Date.now() + ttlSeconds * 1000 });
      return 1;
    }
    c.n += 1;
    return c.n;
  }
  async lock(key: string, ttlSeconds: number) {
    const cur = this.locks.get(key);
    if (cur && cur.exp > Date.now()) return null;
    const token = crypto.randomUUID();
    this.locks.set(key, { token, exp: Date.now() + ttlSeconds * 1000 });
    return token;
  }
  async unlock(key: string, token: string) {
    if (this.locks.get(key)?.token === token) this.locks.delete(key);
  }
}

class UpstashStore implements Store {
  constructor(private r: Redis) {}
  async getJSON<T>(key: string) {
    const v = await this.r.get<string>(key);
    return v ? (JSON.parse(v) as T) : null;
  }
  async setJSON(key: string, value: unknown) {
    await this.r.set(key, JSON.stringify(value));
  }
  async hgetall(key: string) {
    return (await this.r.hgetall<Record<string, string>>(key)) ?? {};
  }
  async hsetMany(key: string, values: Record<string, string>) {
    if (Object.keys(values).length) await this.r.hset(key, values);
  }
  async hsetnx(key: string, field: string, value: string) {
    return (await this.r.hsetnx(key, field, value)) === 1;
  }
  async hdel(key: string, field: string) {
    await this.r.hdel(key, field);
  }
  async del(...keys: string[]) {
    if (keys.length) await this.r.del(...keys);
  }
  async count(key: string) {
    return Number((await this.r.get<string>(key)) ?? 0);
  }
  async incr(key: string, ttlSeconds: number) {
    const n = await this.r.incr(key);
    if (n === 1) await this.r.expire(key, ttlSeconds);
    return n;
  }
  async lock(key: string, ttlSeconds: number) {
    const token = crypto.randomUUID();
    const ok = await this.r.set(key, token, { nx: true, ex: ttlSeconds });
    return ok === "OK" ? token : null;
  }
  async unlock(key: string, token: string) {
    if ((await this.r.get<string>(key)) === token) await this.r.del(key);
  }
}

const g = globalThis as unknown as { __ssStore?: Store };

export function getStore(): Store {
  if (g.__ssStore) return g.__ssStore;

  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  if (url && token) {
    g.__ssStore = new UpstashStore(new Redis({ url, token, automaticDeserialization: false }));
  } else if (process.env.VERCEL) {
    throw new Error("Redis is not connected. Add Upstash Redis to this Vercel project (Storage tab).");
  } else {
    console.warn("[secret-santa] No Redis env vars found, using in-memory store (local dev only).");
    g.__ssStore = new MemoryStore();
  }
  return g.__ssStore;
}
