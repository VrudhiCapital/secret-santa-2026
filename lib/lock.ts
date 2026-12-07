import type { Store } from "./store";

/** Runs fn while holding a short lock, so two people drawing at the same moment are handled one after the other. */
export async function withLock<T>(store: Store, key: string, fn: () => Promise<T>): Promise<T> {
  let token: string | null = null;
  for (let i = 0; i < 80 && !token; i++) {
    token = await store.lock(key, 8);
    if (!token) await new Promise((r) => setTimeout(r, 100 + Math.random() * 80));
  }
  if (!token) throw new Error("busy");
  try {
    return await fn();
  } finally {
    await store.unlock(key, token);
  }
}
