// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMarkQueue, type MarkQueueStorage } from '../../src/lib/offline/markQueue';
import { syncQueuedMarks } from '../../src/lib/offline/syncMarks';
import { resetFakeNetwork, setNetworkOnline } from '../helpers/fakeNetwork';

class MemoryStorage implements MarkQueueStorage {
  private readonly values = new Map<string, string>();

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
  userId: 'user-1',
  roundId: 'round-1',
  cardId: 'card-1',
  markedNumbers: [4, 9],
};

afterEach(() => {
  resetFakeNetwork();
  window.localStorage.clear();
});

describe('fila local de marcações', () => {
  it('mantém marcações após recarga offline e sincroniza quando a rede volta', async () => {
    const storage = new MemoryStorage();
    createMarkQueue(storage).set(mark);
    const reopenedQueue = createMarkQueue(storage);
    const updateMarks = vi.fn(async (_cardId: string, marks: number[]) => ({
      marked_numbers: marks,
    }));

    setNetworkOnline(false);
    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        updateMarks,
        reopenedQueue,
      ),
    ).resolves.toEqual({ saved: null, pending: true });
    expect(updateMarks).not.toHaveBeenCalled();

    setNetworkOnline(true);
    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        updateMarks,
        reopenedQueue,
      ),
    ).resolves.toEqual({
      saved: { marked_numbers: mark.markedNumbers },
      pending: false,
    });
    expect(reopenedQueue.read()).toEqual([]);
  });

  it('preserva um toque novo durante envio e reenvia o estado final', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);
    const update = {
      finish: null as ((saved: { marked_numbers: number[] }) => void) | null,
    };
    const firstSync = syncQueuedMarks(
      mark.userId,
      mark.roundId,
      mark.cardId,
      false,
      () =>
        new Promise((resolve) => {
        update.finish = resolve;
        }),
      queue,
    );

    queue.set({ ...mark, markedNumbers: [4, 9, 12] });
    update.finish?.({ marked_numbers: mark.markedNumbers });
    await expect(firstSync).resolves.toEqual({
      saved: { marked_numbers: mark.markedNumbers },
      pending: true,
    });

    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        async (_cardId, marks) => ({ marked_numbers: marks }),
        queue,
      ),
    ).resolves.toEqual({
      saved: { marked_numbers: [4, 9, 12] },
      pending: false,
    });
    expect(queue.read()).toEqual([]);
  });

  it('mantém a fila se o envio confirmar no servidor mas a resposta se perder', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);

    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        async () => {
          throw new Error('timeout');
        },
        queue,
      ),
    ).rejects.toThrow('timeout');
    expect(queue.get(mark.userId, mark.roundId, mark.cardId)).toEqual(mark);
  });

  it('não envia marcações de uma rodada anterior para a rodada atual', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);
    const updateMarks = vi.fn(async (_cardId: string, marks: number[]) => ({
      marked_numbers: marks,
    }));

    await expect(
      syncQueuedMarks(
        mark.userId,
        'round-2',
        'card-2',
        false,
        updateMarks,
        queue,
      ),
    ).resolves.toEqual({ saved: null, pending: false });
    expect(updateMarks).not.toHaveBeenCalled();
    expect(queue.get(mark.userId, mark.roundId, mark.cardId)).toEqual(mark);
  });

  it('mantém a fila quando o servidor afeta zero linhas', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);
    const noRowsUpdated = async () => {
      throw new Error(
        'O servidor não confirmou a atualização da cartela; verifique sua permissão na sala.',
      );
    };

    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        noRowsUpdated,
        queue,
      ),
    ).rejects.toThrow('O servidor não confirmou a atualização da cartela');
    expect(queue.get(mark.userId, mark.roundId, mark.cardId)).toEqual(mark);
  });

  it('não confirma uma atualização sem as marcações esperadas', async () => {
    const queue = createMarkQueue(new MemoryStorage());
    queue.set(mark);

    await expect(
      syncQueuedMarks(
        mark.userId,
        mark.roundId,
        mark.cardId,
        false,
        async () => ({ marked_numbers: [] }),
        queue,
      ),
    ).resolves.toEqual({ saved: { marked_numbers: [] }, pending: true });
    expect(queue.get(mark.userId, mark.roundId, mark.cardId)).toEqual(mark);
  });
});
