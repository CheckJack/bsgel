type CacheEntry<T> = { value: T; expiresAt: number };

const memory = new Map<string, CacheEntry<unknown>>();

/** Simple process memory cache (survives for the Node process / PM2 worker). */
export async function withPerformanceCache<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = memory.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) return hit.value;

  const value = await loader();
  memory.set(key, { value, expiresAt: now + ttlSeconds * 1000 });
  return value;
}

export function clearPerformanceCache(prefix?: string) {
  if (!prefix) {
    memory.clear();
    return;
  }
  Array.from(memory.keys()).forEach((key) => {
    if (key.startsWith(prefix)) memory.delete(key);
  });
}
