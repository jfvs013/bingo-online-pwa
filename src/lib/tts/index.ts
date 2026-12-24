export interface TextToSpeechService {
  unlock(): Promise<void>;
  speak(text: string): Promise<void>;
}

export const tts: TextToSpeechService = {
  async unlock() {},
  async speak() {},
};
