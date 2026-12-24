export interface AudioService {
  unlock(): Promise<void>;
}

export const audio: AudioService = {
  async unlock() {},
};
