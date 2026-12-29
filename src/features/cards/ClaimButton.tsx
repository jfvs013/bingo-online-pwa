import { useCallback } from 'react';
import type { ClaimedMode, RoundStatus, WinRules } from '../../types/domain';
import type {
  BingoCheckingEvent,
  BingoResultEvent,
} from '../../types/realtime';
import type { MyCard } from './cardsService';
import type { ClaimBingoResult } from '../../types/rpc';
import { getClaimErrorMessage, getClaimResultMessage } from './claimsService';
import { canClaim, isWinModeEnabled } from './lib/winRules';
import { useClaim } from './useClaim';
import { useRoomStore } from '../room/roomStore';
import { useConnectionStatus } from '../../lib/network/useConnectionStatus';

interface ClaimButtonProps {
  card: MyCard;
  mode: ClaimedMode;
  nickname: string;
  roundId: string;
  roundStatus: RoundStatus;
  userId: string;
  winRules: WinRules;
}

const modeLabels: Record<ClaimedMode, string> = {
  line: 'Linha',
  full_card: 'Cartela cheia',
};

export function ClaimButton({
  card,
  mode,
  nickname,
  roundId,
  roundStatus,
  userId,
  winRules,
}: ClaimButtonProps) {
  const receiveBingoChecking = useRoomStore(
    (state) => state.receiveBingoChecking,
  );
  const receiveBingoResult = useRoomStore(
    (state) => state.receiveBingoResult,
  );
  const connectionStatus = useConnectionStatus();
  const onSuccess = useCallback(
    (result: ClaimBingoResult, claimedMode: ClaimedMode) => {
      const checking: BingoCheckingEvent = {
        claim_id: result.claim_id,
        user_id: userId,
        nickname,
        card_index: card.card_index,
        claimed_mode: claimedMode,
      };
      const outcome: BingoResultEvent = {
        claim_id: result.claim_id,
        user_id: userId,
        card_index: card.card_index,
        claimed_mode: claimedMode,
        valid: result.valid,
        prize_id: result.prize_id,
      };
      receiveBingoChecking(checking);
      receiveBingoResult(outcome);
    },
    [
      card.card_index,
      nickname,
      receiveBingoChecking,
      receiveBingoResult,
      userId,
    ],
  );
  const claim = useClaim(roundId, card.id, userId, onSuccess);
  const isReady = canClaim(
    card.grid,
    card.marked_numbers,
    winRules,
    mode,
  );
  const isModeEnabled = isWinModeEnabled(winRules, mode);
  const isRoundClaimable =
    roundStatus === 'playing' || roundStatus === 'paused';
  const isConnectionReady = connectionStatus === 'online';
  const result = claim.data;
  const errorMessage = claim.error
    ? getClaimErrorMessage(claim.error)
    : null;

  return (
    <div className="claim-action">
      <button
        aria-label={`Conferir BINGO: ${modeLabels[mode]}`}
        className="action-button claim-button"
        disabled={
          !isReady ||
          !isRoundClaimable ||
          claim.isPending ||
          !isConnectionReady
        }
        onClick={() => claim.submit(mode)}
        type="button"
      >
        {claim.isPending
          ? 'Conferindo…'
          : isModeEnabled && isReady
            ? `BINGO • ${modeLabels[mode]}`
            : isModeEnabled
              ? modeLabels[mode]
              : `${modeLabels[mode]} desativada`}
      </button>
      {!isModeEnabled && (
        <p className="helper-copy">Este tipo de BINGO não está habilitado.</p>
      )}
      {!isConnectionReady && (
        <p className="helper-copy">
          Não é possível iniciar uma conferência enquanto a conexão não estiver
          online.
        </p>
      )}
      {claim.isError && (
        <div className="claim-feedback">
          <p className="form-message form-message--error" role="alert">
            {errorMessage}
          </p>
          {claim.canRetry && (
            <button
              className="text-button"
              disabled={claim.isPending}
              onClick={claim.retry}
              type="button"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}
      {result && (
        <p className="helper-copy" role="status">
          {getClaimResultMessage(result)}
        </p>
      )}
    </div>
  );
}
