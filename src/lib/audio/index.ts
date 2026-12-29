export interface AudioService {
  unlock(): Promise<void>;
  beep(): void;
  isReady(): boolean;
  onStateChange(listener: () => void): () => void;
  setVolume(volume: number): void;
}

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let masterVolume = 0.6;
const stateListeners = new Set<() => void>();

function getContext(): AudioContext {
  if (!audioContext) {
    if (typeof AudioContext === 'undefined') {
      throw new Error('Este navegador não oferece suporte a áudio.');
    }
    audioContext = new AudioContext();
    masterGain = audioContext.createGain();
    masterGain.gain.value = masterVolume;
    masterGain.connect(audioContext.destination);
    audioContext.addEventListener('statechange', () => {
      stateListeners.forEach((listener) => listener());
    });
  }
  return audioContext;
}

export const audio: AudioService = {
  unlock() {
    const context = getContext();
    if (context.state === 'running') return Promise.resolve();
    return context.resume().then(() => {
      if (context.state !== 'running') {
        throw new Error('O navegador não conseguiu reativar o áudio.');
      }
    });
  },

  beep() {
    if (!audioContext || audioContext.state !== 'running' || masterVolume <= 0) {
      return;
    }

    const oscillator = audioContext.createOscillator();
    const noteGain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, now);
    noteGain.gain.setValueAtTime(0.001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.7, now + 0.015);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    oscillator.connect(noteGain);
    noteGain.connect(masterGain ?? audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.17);
  },

  isReady() {
    return audioContext?.state === 'running';
  },

  onStateChange(listener) {
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  },

  setVolume(volume) {
    masterVolume = Math.min(1, Math.max(0, volume));
    if (audioContext && masterGain) {
      masterGain.gain.setTargetAtTime(
        masterVolume,
        audioContext.currentTime,
        0.04,
      );
    }
  },
};
