import { createHash } from "node:crypto";

/**
 * Stable serialisation for replay hashes. Object keys are sorted recursively
 * so a state has the same hash regardless of insertion order.
 */
export function canonicalJson(value: unknown): string {
  const text = JSON.stringify(sortValue(value));
  if (text === undefined) throw new Error("Value cannot be serialised to JSON");
  return text;
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);

  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const child = record[key];
      if (child !== undefined) sorted[key] = sortValue(child);
    }
    return sorted;
  }

  return value;
}

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
