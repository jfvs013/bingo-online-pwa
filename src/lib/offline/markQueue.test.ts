import { describe, expect, it } from 'vitest';
import { createMarkQueue, type MarkQueueStorage } from './markQueue';
import { syncQueuedMarks } from './syncMarks';

class MemoryStorage implements MarkQueueStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const mark = {
  userId: 'user-a',
  roundId: 'round-a',
  cardId: 'card-a',
  markedNumbers: [3, 8],
};

describe('offline card mark queue', () => {
  it('persists final mark state and deduplicates entries by card', () => {
    const storage = new MemoryStorage();
    const firstQueue = createMarkQueue(storage);
    firstQueue.set(mark);
    firstQueue.set({ ...mark, markedNumbers: [3, 8, 12] });

    const reopenedQueue = createMarkQueue(storage);
    expect(reopenedQueue.read()).toEqual([
      { ...mark, markedNumbers: [3, 8, 12] },
    ]);
  });

  it('keeps marks changed during an in-flight save', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);
    const updateResult: {
      finish?: (result: { marked_numbers: number[] }) => void;
    } = {};
    const sync = syncQueuedMarks(
      mark.userId,
      mark.roundId,
      mark.cardId,
      false,
      () =>
        new Promise((resolve) => {
          updateResult.finish = resolve;
        }),
      queue,
    );

    queue.set({ ...mark, markedNumbers: [3, 8, 12] });
    updateResult.finish?.({ marked_numbers: mark.markedNumbers });

    await expect(sync).resolves.toEqual({
      saved: { marked_numbers: mark.markedNumbers },
      pending: true,
    });
    expect(queue.get(mark.userId, mark.roundId, mark.cardId)?.markedNumbers).toEqual([
      3, 8, 12,
    ]);
  });

  it('discards pending entries from a finished round or another card', () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);
    queue.set({ ...mark, cardId: 'other-card', markedNumbers: [4] });
    queue.set({ ...mark, roundId: 'finished-round', markedNumbers: [5] });

    queue.discardOtherCards(mark.userId, mark.roundId, mark.cardId);
    queue.discard(mark.userId, 'finished-round');

    expect(queue.read()).toEqual([mark]);
  });
});
