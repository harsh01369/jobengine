// JSON list helpers for SQLite-backed array columns.
//
// SQLite has no native array type, so the Prisma schema stores every
// `string[]` as a JSON-encoded column. Reads must JSON.parse; writes must
// JSON.stringify. These helpers keep that conversion noise-free and
// crash-safe (a malformed value falls back to []).

export function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === "string");
    }
    return [];
  } catch {
    return [];
  }
}

export function serializeList(list: readonly string[] | undefined | null): string {
  return JSON.stringify(list ?? []);
}

// Parse an arbitrary JSON column into the given type. Returns null when
// the column is empty or unparseable so callers can branch on absence.
export function parseJson<T>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function serializeJson(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return JSON.stringify(value);
}