import { audio } from '../audio';
import { SpeechQueue } from './speechQueue';

export interface TextToSpeechService {
  unlock(): Promise<void>;
  speak(text: string, volume?: number): Promise<void>;
  isReady(): boolean;
  isAvailable(): boolean;
}

interface PendingSpeech {
  text: string;
  volume: number;
}

interface WaitingSpeech {
  request: PendingSpeech;
  complete: (error?: unknown) => void;
}

const VOICE_WAIT_MS = 1_200;
const UNLOCK_WAIT_MS = 1_500;

let unlocked = false;
let unlockPromise: Promise<void> | null = null;
let voiceTimer: ReturnType<typeof setTimeout> | null = null;
let waitingSpeech: WaitingSpeech | null = null;
let listeningForVoices = false;

function isSpeechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function clearVoiceTimer(): void {
  if (voiceTimer === null) return;
  clearTimeout(voiceTimer);
  voiceTimer = null;
}

function speakWithAvailableVoice(
  request: PendingSpeech,
  complete: (error?: unknown) => void,
): void {
  const synthesis = window.speechSynthesis;
  const voices = synthesis.getVoices();
  if (voices.length === 0) {
    waitingSpeech = { request, complete };
    if (voiceTimer === null) {
      voiceTimer = setTimeout(() => {
        voiceTimer = null;
        const waiting = waitingSpeech;
        waitingSpeech = null;
        if (!waiting) return;
        audio.beep();
        waiting.complete();
      }, VOICE_WAIT_MS);
    }
    return;
  }

  clearVoiceTimer();
  waitingSpeech = null;
  const utterance = new SpeechSynthesisUtterance(request.text);
  utterance.lang = 'pt-BR';
  utterance.volume = Math.min(1, Math.max(0, request.volume));
  utterance.voice =
    voices.find((voice) => voice.lang.toLowerCase() === 'pt-br') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('pt')) ??
    voices[0];
  utterance.onend = () => complete();
  utterance.onerror = (event) => {
    if (event.error === 'canceled' || event.error === 'interrupted') {
      complete();
    } else {
      complete(new Error(`A locução falhou: ${event.error}.`));
    }
  };
  synthesis.speak(utterance);
}

const speechQueue = new SpeechQueue<PendingSpeech>(
  speakWithAvailableVoice,
  10_000,
  () => {
    if (isSpeechAvailable()) window.speechSynthesis.cancel();
  },
  50,
);

function listenForVoices(): void {
  if (!isSpeechAvailable() || listeningForVoices) return;
  listeningForVoices = true;
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    if (!waitingSpeech) return;
    const waiting = waitingSpeech;
    if (window.speechSynthesis.getVoices().length === 0) return;
    speakWithAvailableVoice(waiting.request, waiting.complete);
  });
}

export const tts: TextToSpeechService = {
  unlock() {
    if (unlocked) return Promise.resolve();
    if (unlockPromise) return unlockPromise;
    if (!isSpeechAvailable()) {
      return Promise.reject(
        new Error('Este navegador não oferece suporte à locução.'),
      );
    }

    listenForVoices();
    const synthesis = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance('');
    utterance.lang = 'pt-BR';
    utterance.volume = 0;
    unlockPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else {
          unlocked = true;
          resolve();
        }
      };
      const timer = setTimeout(
        () => finish(new Error('A locução não foi ativada a tempo.')),
        UNLOCK_WAIT_MS,
      );
      utterance.onstart = () => finish();
      utterance.onend = () => finish();
      utterance.onerror = (event) =>
        finish(new Error(`Não foi possível ativar a locução: ${event.error}.`));
      try {
        synthesis.speak(utterance);
      } catch (error) {
        finish(
          error instanceof Error
            ? error
            : new Error('Não foi possível ativar a locução.'),
        );
      }
    }).finally(() => {
      unlockPromise = null;
    });
    return unlockPromise;
  },

  speak(text, volume = 1) {
    if (!unlocked) return Promise.resolve();
    if (!isSpeechAvailable()) {
      audio.beep();
      return Promise.resolve();
    }
    listenForVoices();
    const request = { text, volume };
    if (waitingSpeech) {
      clearVoiceTimer();
      waitingSpeech = null;
      return speechQueue.replaceWaiting(request);
    }
    return speechQueue.enqueue(request);
  },

  isReady() {
    return unlocked;
  },

  isAvailable() {
    return isSpeechAvailable();
  },
};

export function cancelPendingSpeech(): void {
  clearVoiceTimer();
  waitingSpeech = null;
  if (isSpeechAvailable()) {
    speechQueue.cancel(() => window.speechSynthesis.cancel());
  }
}

export function formatStoneSpeech(
  number: number,
  mode: '75' | '90',
): string {
  if (mode === '90') return String(number);

  const letter =
    number <= 15
      ? 'B'
      : number <= 30
        ? 'I'
        : number <= 45
          ? 'N'
          : number <= 60
            ? 'G'
            : 'O';
  return `${letter}, ${number}`;
}

export function speakStone(
  number: number,
  mode: '75' | '90',
  volume: number,
): Promise<void> {
  return tts.speak(formatStoneSpeech(number, mode), volume);
}
