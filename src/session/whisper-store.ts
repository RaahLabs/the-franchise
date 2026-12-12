export interface WhisperContent {
  id: string;
  text: string;
  storedAt: number;
}

export interface WhisperStore {
  put(id: string, text: string, now: number): WhisperContent;
  get(id: string, now: number): WhisperContent | undefined;
  purge(now: number): string[];
  size(now: number): number;
}

export const DEFAULT_WHISPER_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export interface WhisperStoreOptions {
  retentionMs?: number;
}

function assertTime(now: number): void {
  if (!Number.isFinite(now) || now < 0) {
    throw new Error(`Time must be a non-negative epoch millisecond value, got ${now}`);
  }
}

/**
 * L1: whisper text lives outside the event log. The session layer writes it
 * here and reads it back for the two participants and the facilitator; the
 * default retention is 30 days. Time is injected so tests and replays never
 * depend on the wall clock.
 */
export function createWhisperStore(
  options: WhisperStoreOptions = {},
): WhisperStore {
  const retentionMs = options.retentionMs ?? DEFAULT_WHISPER_RETENTION_MS;
  if (!Number.isFinite(retentionMs) || retentionMs <= 0) {
    throw new Error("Whisper retention must be a positive number of milliseconds");
  }

  const entries = new Map<string, WhisperContent>();

  function isExpired(entry: WhisperContent, now: number): boolean {
    return now - entry.storedAt >= retentionMs;
  }

  function removeExpired(now: number): string[] {
    const removed: string[] = [];
    for (const [id, entry] of entries) {
      if (isExpired(entry, now)) {
        entries.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }

  return {
    put(id, text, now) {
      assertTime(now);
      if (id.length === 0) throw new Error("Whisper id cannot be empty");
      if (text.trim().length === 0) throw new Error("Whisper text cannot be empty");

      const existing = entries.get(id);
      if (existing && !isExpired(existing, now)) {
        throw new Error(`Whisper ${id} already has stored content`);
      }
      if (existing) entries.delete(id);

      const entry: WhisperContent = { id, text, storedAt: now };
      entries.set(id, entry);
      return entry;
    },

    get(id, now) {
      assertTime(now);
      const entry = entries.get(id);
      if (!entry) return undefined;
      if (isExpired(entry, now)) {
        entries.delete(id);
        return undefined;
      }
      return entry;
    },

    purge(now) {
      assertTime(now);
      return removeExpired(now);
    },

    size(now) {
      assertTime(now);
      removeExpired(now);
      return entries.size;
    },
  };
}
