type SpeechCompletion = (error?: unknown) => void;
type SpeechRunner<T> = (item: T, complete: SpeechCompletion) => void;

interface QueuedSpeech<T> {
  item: T;
  resolve: () => void;
  reject: (error: unknown) => void;
}

export class SpeechQueue<T> {
  private pending: QueuedSpeech<T> | null = null;
  private active: QueuedSpeech<T> | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;

  constructor(
    private readonly runSpeech: SpeechRunner<T>,
    private readonly timeoutMs = 10_000,
    private readonly stopTimedOutSpeech: () => void = () => undefined,
    private readonly restartDelayMs = 0,
  ) {}

  enqueue(item: T): Promise<void> {
    return new Promise((resolve, reject) => {
      this.pending?.resolve();
      this.pending = { item, resolve, reject };
      this.startNext();
    });
  }

  replaceWaiting(item: T): Promise<void> {
    this.generation += 1;
    this.clearTimeout();
    this.clearRestartTimer();
    this.active?.resolve();
    this.pending?.resolve();
    this.active = null;
    this.pending = null;
    return this.enqueue(item);
  }

  cancel(stopCurrent: () => void): void {
    this.generation += 1;
    this.clearTimeout();
    this.clearRestartTimer();
    this.pending?.resolve();
    this.active?.resolve();
    this.pending = null;
    this.active = null;
    try {
      stopCurrent();
    } finally {
      this.scheduleStart();
    }
  }

  private startNext(): void {
    if (this.active || !this.pending || this.restartTimer !== null) return;

    const speech = this.pending;
    this.pending = null;
    this.active = speech;
    const generation = ++this.generation;
    const complete: SpeechCompletion = (error) => {
      if (generation !== this.generation) return;
      this.clearTimeout();
      this.active = null;
      if (error === undefined) speech.resolve();
      else speech.reject(error);
      this.startNext();
    };

    this.timeout = setTimeout(() => {
      if (generation !== this.generation) return;
      this.generation += 1;
      this.clearTimeout();
      this.active = null;
      let timeoutError = new Error('A fala não foi concluída a tempo.');
      try {
        this.stopTimedOutSpeech();
      } catch (error) {
        timeoutError = new Error(timeoutError.message, { cause: error });
      }
      speech.reject(timeoutError);
      this.scheduleStart();
    }, this.timeoutMs);
    try {
      this.runSpeech(speech.item, complete);
    } catch (error) {
      complete(error);
    }
  }

  private clearTimeout(): void {
    if (this.timeout === null) return;
    clearTimeout(this.timeout);
    this.timeout = null;
  }

  private clearRestartTimer(): void {
    if (this.restartTimer === null) return;
    clearTimeout(this.restartTimer);
    this.restartTimer = null;
  }

  private scheduleStart(): void {
    if (this.restartDelayMs <= 0) {
      this.startNext();
      return;
    }
    this.clearRestartTimer();
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.startNext();
    }, this.restartDelayMs);
  }
}
