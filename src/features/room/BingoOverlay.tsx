import { memo, useEffect, useState } from 'react';
import { useRoomStore } from './roomStore';

const RESULT_DISPLAY_MS = 5_000;

export const BingoOverlay = memo(function BingoOverlay() {
  const notice = useRoomStore((state) => state.bingoQueue[0] ?? null);
  const dismissBingoNotice = useRoomStore((state) => state.dismissBingoNotice);
  const [readyNoticeKey, setReadyNoticeKey] = useState<string | null>(null);
  const claimId = notice?.checking.claim_id ?? null;
  const noticeKey =
    notice === null ? null : `${notice.checking.claim_id}:${notice.queuedAtMs}`;

  useEffect(() => {
    if (!claimId || !noticeKey) return;

    const timer = window.setTimeout(
      () => setReadyNoticeKey(noticeKey),
      1800,
    );
    return () => window.clearTimeout(timer);
  }, [claimId, noticeKey]);

  const resultIsReady =
    notice?.result !== null &&
    notice?.result !== undefined &&
    readyNoticeKey === noticeKey;

  useEffect(() => {
    if (!claimId || !resultIsReady) return;

    const timer = window.setTimeout(
      () => dismissBingoNotice(claimId),
      RESULT_DISPLAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [claimId, dismissBingoNotice, resultIsReady]);

  if (!notice) return null;

  const { checking, result } = notice;
  const modeName =
    checking.claimed_mode === 'line' ? 'linha' : 'cartela cheia';

  return (
    <div className="bingo-overlay" aria-live="assertive" aria-atomic="true">
      <section className="bingo-overlay-card" aria-label="Resultado do BINGO">
        {!resultIsReady || !result ? (
          <>
            <p className="eyebrow">Conferência</p>
            <h2>Conferindo cartela…</h2>
            <p>
              {checking.nickname} · {modeName}
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow">{modeName}</p>
            <h2>{result.valid ? 'BINGO!' : 'Ainda não foi desta vez'}</h2>
            <p>
              {result.valid
                ? `${checking.nickname} teve o BINGO confirmado.`
                : `${checking.nickname}: cartela inválida ou limite de vencedores atingido.`}
            </p>
          </>
        )}
        <button
          className="secondary-button"
          onClick={() => dismissBingoNotice(checking.claim_id)}
          type="button"
        >
          Fechar
        </button>
      </section>
    </div>
  );
});
