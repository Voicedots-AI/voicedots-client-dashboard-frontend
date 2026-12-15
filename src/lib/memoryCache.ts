// Kept while the tab is open, so going back to a screen shows it at once while
// fresh data loads behind it. Keys must include the account (agent id).
const LIMIT = 30;

export function memoryCache<T>() {
  const entries = new Map<string, T>();
  return {
    get: (key: string) => entries.get(key),
    set: (key: string, value: T) => {
      entries.delete(key);
      entries.set(key, value);
      if (entries.size > LIMIT) entries.delete(entries.keys().next().value as string);
    },
  };
}
