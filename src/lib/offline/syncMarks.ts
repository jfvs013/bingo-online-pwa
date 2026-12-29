import {
  markQueue,
  type MarkQueue,
} from './markQueue';

export interface SavedCardMarks {
  marked_numbers: number[];
}

export async function syncQueuedMarks(
  userId: string,
  roundId: string,
  cardId: string,
  autoMark: boolean,
  updateMarks: (cardId: string, markedNumbers: number[]) => Promise<SavedCardMarks>,
  queue: MarkQueue = markQueue,
): Promise<{ saved: SavedCardMarks | null; pending: boolean }> {
  if (autoMark) {
    queue.discard(userId, roundId);
    return { saved: null, pending: false };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { saved: null, pending: true };
  }

  const queued = queue.get(userId, roundId, cardId);
  if (!queued) return { saved: null, pending: false };
  const saved = await updateMarks(cardId, queued.markedNumbers);
  if (
    saved.marked_numbers.length === queued.markedNumbers.length &&
    saved.marked_numbers.every((number, index) => number === queued.markedNumbers[index])
  ) {
    queue.confirm(queued);
  }
  return {
    saved,
    pending: queue.get(userId, roundId, cardId) !== null,
  };
}
