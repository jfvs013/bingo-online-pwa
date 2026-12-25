export function estimateServerOffset(
  serverNowMs: number,
  clientStartMs: number,
  clientEndMs: number,
): number {
  return serverNowMs - (clientStartMs + clientEndMs) / 2;
}

export function shouldSpeakStone(
  drawnAtServerMs: number,
  serverOffsetMs: number,
  minDelaySec: number,
  clientNowMs: number = Date.now(),
): boolean {
  const lagSec =
    (clientNowMs + serverOffsetMs - drawnAtServerMs) / 1000;
  return Number.isFinite(lagSec) && lagSec <= minDelaySec * 0.7;
}
