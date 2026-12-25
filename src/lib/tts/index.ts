import { audio } from '../audio';

export interface TextToSpeechService {
  unlock(): Promise<void>;
  speak(text: string, volume?: number): Promise<void>;
  isReady(): boolean;
}

interface PendingSpeech {
  text: string;
  volume: number;
  requestId: number;
}

let unlocked = false;
let pendingSpeech: PendingSpeech | null = null;
let voiceTimer: number | null = null;
let requestId = 0;
let listeningForVoices = false;

function speakWithAvailableVoice(
  synthesis: SpeechSynthesis,
  request: PendingSpeech,
): void {
  const voices = synthesis.getVoices();
  if (voices.length === 0) {
    pendingSpeech = request;
    if (voiceTimer !== null) window.clearTimeout(voiceTimer);
    voiceTimer = window.setTimeout(() => {
      voiceTimer = null;
      if (pendingSpeech?.requestId !== request.requestId) return;
      pendingSpeech = null;
      audio.beep();
    }, 1200);
    return;
  }

  pendingSpeech = null;
  if (voiceTimer !== null) {
    window.clearTimeout(voiceTimer);
    voiceTimer = null;
  }

  const utterance = new SpeechSynthesisUtterance(request.text);
  utterance.lang = 'pt-BR';
  utterance.volume = Math.min(1, Math.max(0, request.volume));
  utterance.voice =
    voices.find((voice) => voice.lang.toLowerCase() === 'pt-br') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('pt')) ??
    voices[0];
  synthesis.cancel();
  synthesis.speak(utterance);
}

function listenForVoices(synthesis: SpeechSynthesis): void {
  if (listeningForVoices) return;
  listeningForVoices = true;
  synthesis.addEventListener('voiceschanged', () => {
    if (pendingSpeech) speakWithAvailableVoice(synthesis, pendingSpeech);
  });
}

export const tts: TextToSpeechService = {
  async unlock() {
    unlocked = true;
    if (!('speechSynthesis' in window)) {
      return;
    }

    const synthesis = window.speechSynthesis;
    listenForVoices(synthesis);
    const silentUtterance = new SpeechSynthesisUtterance('');
    silentUtterance.lang = 'pt-BR';
    silentUtterance.volume = 0;
    synthesis.speak(silentUtterance);
  },

  async speak(text, volume = 1) {
    if (!unlocked) return;
    if (!('speechSynthesis' in window)) {
      audio.beep();
      return;
    }
    const synthesis = window.speechSynthesis;
    listenForVoices(synthesis);
    requestId += 1;
    speakWithAvailableVoice(synthesis, {
      text,
      volume,
      requestId,
    });
  },

  isReady() {
    return unlocked;
  },
};

export function cancelPendingSpeech(): void {
  pendingSpeech = null;
  if (voiceTimer !== null) {
    window.clearTimeout(voiceTimer);
    voiceTimer = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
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

export async function speakStone(
  number: number,
  mode: '75' | '90',
  volume: number,
): Promise<void> {
  await tts.speak(formatStoneSpeech(number, mode), volume);
}
