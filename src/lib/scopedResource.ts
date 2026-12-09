/** Short-lived in-memory reads, isolated by login and invalidated after writes. */
export function createScopedResource<T>(ttlMs = 30_000) {
  let entry: {scope: string; value?: T; expires: number; pending?: Promise<T>} | undefined;
  return {
    clear() { entry = undefined; },
    peek(scope: string): T | undefined {
      return entry?.scope === scope && entry.expires > Date.now() ? entry.value : undefined;
    },
    load(scope: string, fetcher: () => Promise<T>): Promise<T> {
      if (entry?.scope === scope) {
        if (entry.pending) return entry.pending;
        if (entry.expires > Date.now() && entry.value !== undefined) return Promise.resolve(entry.value);
      }
      const current: NonNullable<typeof entry> = {scope, expires: 0};
      entry = current;
      current.pending = Promise.resolve().then(fetcher).then(value => {
        if (entry === current) { current.value = value; current.expires = Date.now() + ttlMs; }
        return value;
      }).catch(error => {
        if (entry === current) entry = undefined;
        throw error;
      }).finally(() => { current.pending = undefined; });
      return current.pending;
    },
  };
}
