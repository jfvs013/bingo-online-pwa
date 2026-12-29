import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpeechQueue } from './speechQueue';

describe('SpeechQueue', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('serializes speech and replaces the pending item with the newest one', async () => {
    const completions: Array<(error?: unknown) => void> = [];
    const spoken: string[] = [];
    const queue = new SpeechQueue<string>((item, complete) => {
      spoken.push(item);
      completions.push(complete);
    });

    const first = queue.enqueue('primeira');
    const replaced = queue.enqueue('substituída');
    const latest = queue.enqueue('mais recente');

    expect(spoken).toEqual(['primeira']);
    completions[0]();
    await expect(first).resolves.toBeUndefined();
    await expect(replaced).resolves.toBeUndefined();
    expect(spoken).toEqual(['primeira', 'mais recente']);

    completions[1]();
    await expect(latest).resolves.toBeUndefined();
  });

  it('replaces speech that is waiting to start when voices are unavailable', async () => {
    const completions: Array<(error?: unknown) => void> = [];
    const spoken: string[] = [];
    const queue = new SpeechQueue<string>((item, complete) => {
      spoken.push(item);
      completions.push(complete);
    });
    const waiting = queue.enqueue('sem voz ainda');
    const pending = queue.enqueue('antiga pendente');
    const latest = queue.replaceWaiting('pedra atual');

    expect(spoken).toEqual(['sem voz ainda', 'pedra atual']);
    await expect(waiting).resolves.toBeUndefined();
    await expect(pending).resolves.toBeUndefined();
    completions[1]();
    await expect(latest).resolves.toBeUndefined();
  });

  it('releases the active speech when its completion callback never fires', async () => {
    vi.useFakeTimers();
    const spoken: string[] = [];
    const stopTimedOutSpeech = vi.fn();
    const queue = new SpeechQueue<string>(
      (item) => spoken.push(item),
      100,
      stopTimedOutSpeech,
    );
    const speech = queue.enqueue('número');
    const rejection = expect(speech).rejects.toThrow(
      'A fala não foi concluída a tempo.',
    );

    await vi.advanceTimersByTimeAsync(100);
    await rejection;
    expect(stopTimedOutSpeech).toHaveBeenCalledOnce();
    expect(spoken).toEqual(['número']);
  });

  it('cancels the current and pending items without leaving the queue blocked', async () => {
    const completeCallbacks: Array<(error?: unknown) => void> = [];
    const queue = new SpeechQueue<string>((_item, complete) => {
      completeCallbacks.push(complete);
    });
    const current = queue.enqueue('atual');
    const pending = queue.enqueue('pendente');
    const stop = vi.fn();

    queue.cancel(stop);

    await expect(current).resolves.toBeUndefined();
    await expect(pending).resolves.toBeUndefined();
    expect(stop).toHaveBeenCalledOnce();
    completeCallbacks[0]();
    expect(completeCallbacks).toHaveLength(1);

    const afterCancel = queue.enqueue('após cancelamento');
    expect(completeCallbacks).toHaveLength(2);
    completeCallbacks[1]();
    await expect(afterCancel).resolves.toBeUndefined();
  });

  it('waits briefly after cancellation before starting the next utterance', async () => {
    vi.useFakeTimers();
    const spoken: string[] = [];
    const completions: Array<(error?: unknown) => void> = [];
    const queue = new SpeechQueue<string>(
      (item, complete) => {
        spoken.push(item);
        completions.push(complete);
      },
      100,
      () => undefined,
      50,
    );
    const first = queue.enqueue('antes');
    queue.cancel(() => undefined);
    const next = queue.enqueue('depois');

    expect(spoken).toEqual(['antes']);
    await vi.advanceTimersByTimeAsync(50);
    expect(spoken).toEqual(['antes', 'depois']);
    completions[1]();
    await expect(first).resolves.toBeUndefined();
    await expect(next).resolves.toBeUndefined();
  });
});
