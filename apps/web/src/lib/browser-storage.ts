import type { z } from 'zod';

export function loadStored<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key);
    if (!stored) return fallback;
    const result = schema.safeParse(JSON.parse(stored));
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

export function saveStored<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}
