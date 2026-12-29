export interface QueuedMark {
  userId: string;
  roundId: string;
  cardId: string;
  markedNumbers: number[];
}

export interface MarkQueueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredMarkQueue {
  version: 1;
  items: QueuedMark[];
}

export interface MarkQueue {
  read(): QueuedMark[];
  get(userId: string, roundId: string, cardId: string): QueuedMark | null;
  set(mark: QueuedMark): boolean;
  confirm(mark: QueuedMark): boolean;
  discard(userId: string, roundId: string, cardId?: string): void;
  discardOtherCards(userId: string, roundId: string, cardId: string): void;
  clearUser(userId: string): void;
  clearAll(): void;
  isStorageAvailable(): boolean;
}

const STORAGE_KEY = 'bingo:pending-card-marks';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isQueuedMark(value: unknown): value is QueuedMark {
  if (!isRecord(value)) return false;
  return (
    typeof value.userId === 'string' &&
    typeof value.roundId === 'string' &&
    typeof value.cardId === 'string' &&
    Array.isArray(value.markedNumbers) &&
    value.markedNumbers.every(
      (number) =>
        typeof number === 'number' &&
        Number.isInteger(number) &&
        number >= 1 &&
        number <= 90,
    ) &&
    new Set(value.markedNumbers).size === value.markedNumbers.length
  );
}

function isSameMark(left: QueuedMark, right: QueuedMark): boolean {
  return (
    left.userId === right.userId &&
    left.roundId === right.roundId &&
    left.cardId === right.cardId &&
    left.markedNumbers.length === right.markedNumbers.length &&
    left.markedNumbers.every((number, index) => number === right.markedNumbers[index])
  );
}

function markKey(mark: Pick<QueuedMark, 'userId' | 'roundId' | 'cardId'>): string {
  return `${mark.userId}:${mark.roundId}:${mark.cardId}`;
}

export function createMarkQueue(
  storage: MarkQueueStorage | null,
): MarkQueue {
  const memory = new Map<string, QueuedMark>();
  let storageAvailable = storage !== null;

  const readStored = (): QueuedMark[] => {
    if (!storage || !storageAvailable) return [];
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        parsed.version !== 1 ||
        !Array.isArray(parsed.items) ||
        !parsed.items.every(isQueuedMark)
      ) {
        return [];
      }
      const unique = new Map<string, QueuedMark>();
      for (const mark of parsed.items) unique.set(markKey(mark), mark);
      return [...unique.values()];
    } catch {
      storageAvailable = false;
      return [];
    }
  };

  const read = (): QueuedMark[] => {
    const combined = new Map<string, QueuedMark>();
    for (const mark of readStored()) combined.set(markKey(mark), mark);
    for (const mark of memory.values()) combined.set(markKey(mark), mark);
    return [...combined.values()];
  };

  const persist = (items: QueuedMark[] = read()): boolean => {
    if (!storage || !storageAvailable) return false;
    try {
      const record: StoredMarkQueue = { version: 1, items };
      storage.setItem(STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      storageAvailable = false;
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        storageAvailable = false;
      }
      return false;
    }
  };

  return {
    read,
    get: (userId, roundId, cardId) =>
      read().find(
        (mark) =>
          mark.userId === userId &&
          mark.roundId === roundId &&
          mark.cardId === cardId,
      ) ?? null,
    set: (mark) => {
      const normalized = [...new Set(mark.markedNumbers)].sort(
        (left, right) => left - right,
      );
      const queued = { ...mark, markedNumbers: normalized };
      memory.set(markKey(queued), queued);
      return persist();
    },
    confirm: (submitted) => {
      const key = markKey(submitted);
      const current = read().find((mark) => markKey(mark) === key);
      if (!current || !isSameMark(current, submitted)) return false;
      memory.delete(key);
      const remaining = read().filter((mark) => markKey(mark) !== key);
      if (storage && storageAvailable) {
        try {
          storage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 1, items: remaining } satisfies StoredMarkQueue),
        );
        } catch {
          storageAvailable = false;
          return false;
        }
      }
      return true;
    },
    discard: (userId, roundId, cardId) => {
      const remaining = read().filter((mark) => {
        const shouldRemove =
          mark.userId === userId &&
          mark.roundId === roundId &&
          (cardId === undefined || mark.cardId === cardId);
        if (shouldRemove) memory.delete(markKey(mark));
        return !shouldRemove;
      });
      persist(remaining);
    },
    discardOtherCards: (userId, roundId, cardId) => {
      for (const mark of read()) {
        if (
          mark.userId === userId &&
          mark.roundId === roundId &&
          mark.cardId !== cardId
        ) {
          memory.delete(markKey(mark));
        }
      }
      const retained = read().filter(
        (mark) =>
          mark.userId !== userId ||
          mark.roundId !== roundId ||
          mark.cardId === cardId,
      );
      if (storage && storageAvailable) {
        try {
          storage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 1, items: retained } satisfies StoredMarkQueue),
          );
        } catch {
          storageAvailable = false;
        }
      }
    },
    clearUser: (userId) => {
      const remaining = read().filter((mark) => {
        if (mark.userId !== userId) return true;
        memory.delete(markKey(mark));
        return false;
      });
      persist(remaining);
    },
    clearAll: () => {
      memory.clear();
      if (storage && storageAvailable) {
        try {
          storage.removeItem(STORAGE_KEY);
        } catch {
          storageAvailable = false;
        }
      }
    },
    isStorageAvailable: () => storageAvailable,
  };
}

function getBrowserStorage(): MarkQueueStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const markQueue = createMarkQueue(getBrowserStorage());
