export interface AudioService {
  unlock(): Promise<void>;
  beep(): void;
  isReady(): boolean;
  setVolume(volume: number): void;
}

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let masterVolume = 0.6;

function getContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext();
    masterGain = audioContext.createGain();
    masterGain.gain.value = masterVolume;
    masterGain.connect(audioContext.destination);
  }
  return audioContext;
}

export const audio: AudioService = {
  async unlock() {
    const context = getContext();
    if (context.state !== 'running') {
      await context.resume();
    }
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
