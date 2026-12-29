import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from '../../lib/network/connectionStore';
import { markQueue } from '../../lib/offline/markQueue';
import { syncQueuedMarks } from '../../lib/offline/syncMarks';
import { useConnectionStatus } from '../../lib/network/useConnectionStatus';
import {
  generateCard,
  getMyCard,
  updateCardMarks,
  type MyCard,
} from './cardsService';
import { toggleMark } from './lib/marks';
import { usePreferencesStore } from '../../app/preferences/preferencesStore';
import { vibrate } from '../../lib/haptics';

export function useMyCard(
  roundId: string,
  userId: string,
  autoMark: boolean,
  autoGenerate = false,
  roundStatus: 'lobby' | 'playing' | 'paused' | 'finished' = 'playing',
) {
  const queryClient = useQueryClient();
  const connectionStatus = useConnectionStatus();
  const queryKey = useMemo(
    () => ['my-card', userId, roundId] as const,
    [roundId, userId],
  );
  const pendingMarks = useRef<number[] | null>(null);
  const confirmedMarks = useRef<number[]>([]);
  const flushTimer = useRef<number | null>(null);
  const isFlushing = useRef(false);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [markError, setMarkError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const autoGenerateAttempted = useRef(false);

  const cardQuery = useQuery({
    queryKey,
    queryFn: async () => {
      let card: MyCard | null;
      try {
        card = await getMyCard(roundId);
      } catch (error) {
        reportConnectionFailure(error);
        throw error;
      }
      reportConnectionSuccess();
      if (!card) return card;
      confirmedMarks.current = card.marked_numbers;
      if (roundStatus === 'finished') {
        markQueue.discard(userId, roundId);
        pendingMarks.current = null;
        return card;
      }
      if (autoMark) {
        markQueue.discard(userId, roundId);
        pendingMarks.current = null;
        return card;
      }

      markQueue.discardOtherCards(userId, roundId, card.id);
      const queued = markQueue.get(userId, roundId, card.id);
      if (!queued) return card;
      const validNumbers = new Set(
        card.grid.cells.flat().filter((number): number is number =>
          typeof number === 'number',
        ),
      );
      if (!queued.markedNumbers.every((number) => validNumbers.has(number))) {
        markQueue.discard(userId, roundId, card.id);
        return card;
      }
      pendingMarks.current = queued.markedNumbers;
      return { ...card, marked_numbers: queued.markedNumbers };
    },
    retry: false,
  });

  useEffect(() => {
    if (cardQuery.data && pendingMarks.current === null) {
      confirmedMarks.current = cardQuery.data.marked_numbers;
    }
  }, [cardQuery.data]);

  const cardId = cardQuery.data?.id;
  const syncPendingMarksRef = useRef<() => Promise<void>>(async () => undefined);
  const syncPendingMarks = useCallback(async () => {
    if (!cardId || autoMark || roundStatus === 'finished' || isFlushing.current) {
      return;
    }
    if (connectionStatus !== 'online' || !navigator.onLine) {
      setHasPendingSync(markQueue.get(userId, roundId, cardId) !== null);
      return;
    }

    isFlushing.current = true;
    try {
      const result = await syncQueuedMarks(
        userId,
        roundId,
        cardId,
        autoMark,
        updateCardMarks,
      );
      if (result.saved) {
        confirmedMarks.current = result.saved.marked_numbers;
        if (!result.pending) {
          queryClient.setQueryData<MyCard | null>(queryKey, (currentCard) =>
            currentCard
              ? { ...currentCard, marked_numbers: result.saved?.marked_numbers ?? [] }
              : currentCard,
          );
        }
        if (!result.pending) pendingMarks.current = null;
        else {
          pendingMarks.current =
            markQueue.get(userId, roundId, cardId)?.markedNumbers ?? null;
        }
      }
      setHasPendingSync(result.pending);
      setStorageWarning(!markQueue.isStorageAvailable());
      if (result.pending) {
        flushTimer.current = window.setTimeout(() => {
          void syncPendingMarksRef.current();
        }, 180);
      }
    } catch (error) {
      reportConnectionFailure(error);
      const message = error instanceof Error ? error.message.toLowerCase() : '';
      const networkFailure =
        !navigator.onLine ||
        error instanceof TypeError ||
        message.includes('fetch') ||
        message.includes('network');
      setHasPendingSync(markQueue.get(userId, roundId, cardId) !== null);
      setStorageWarning(!markQueue.isStorageAvailable());
      if (networkFailure) {
        setMarkError(null);
      } else {
        markQueue.discard(userId, roundId, cardId);
        pendingMarks.current = null;
        setHasPendingSync(false);
        queryClient.setQueryData<MyCard | null>(queryKey, (currentCard) =>
          currentCard
            ? { ...currentCard, marked_numbers: confirmedMarks.current }
            : currentCard,
        );
        setMarkError(
          'Não foi possível salvar as marcações. As alterações foram desfeitas.',
        );
      }
    } finally {
      isFlushing.current = false;
    }
  }, [
    autoMark,
    cardId,
    connectionStatus,
    queryClient,
    queryKey,
    roundId,
    roundStatus,
    userId,
  ]);
  syncPendingMarksRef.current = syncPendingMarks;

  const generateMutation = useMutation({
    mutationFn: () => generateCard(roundId),
    onSuccess: (card) => {
      reportConnectionSuccess();
      confirmedMarks.current = card.marked_numbers;
      pendingMarks.current = null;
      markQueue.discard(userId, roundId);
      queryClient.setQueryData(queryKey, card);
      setHasPendingSync(false);
    },
    onError: reportConnectionFailure,
  });
  const {
    mutate: mutateGenerate,
    isError: generateFailed,
    isPending: isGenerating,
    error: generateError,
  } = generateMutation;

  const generate = useCallback(() => {
    mutateGenerate();
  }, [mutateGenerate]);

  useEffect(() => {
    if (
      !autoGenerate ||
      autoGenerateAttempted.current ||
      cardQuery.isPending ||
      cardQuery.isError ||
      cardQuery.data ||
      isGenerating ||
      generateFailed
    ) {
      return;
    }

    autoGenerateAttempted.current = true;
    generate();
  }, [
    autoGenerate,
    cardQuery.data,
    cardQuery.isError,
    cardQuery.isPending,
    generate,
    generateFailed,
    isGenerating,
  ]);

  const toggleNumber = useCallback(
    (number: number) => {
      if (autoMark || roundStatus === 'finished') return;
      const currentCard = queryClient.getQueryData<MyCard | null>(queryKey);
      if (!currentCard) return;

      vibrate('mark', usePreferencesStore.getState().vibrationEnabled);
      const nextMarks = toggleMark(currentCard.marked_numbers, number);
      const queued = { userId, roundId, cardId: currentCard.id, markedNumbers: nextMarks };
      pendingMarks.current = nextMarks;
      const stored = markQueue.set(queued);
      setStorageWarning(!stored);
      queryClient.setQueryData<MyCard | null>(queryKey, {
        ...currentCard,
        marked_numbers: nextMarks,
      });
      setMarkError(null);
      setHasPendingSync(true);

      if (flushTimer.current !== null) {
        window.clearTimeout(flushTimer.current);
      }
      if (connectionStatus === 'online' && navigator.onLine) {
        flushTimer.current = window.setTimeout(() => {
          void syncPendingMarks();
        }, 180);
      }
    },
    [
      autoMark,
      connectionStatus,
      queryClient,
      queryKey,
      roundId,
      syncPendingMarks,
      userId,
      roundStatus,
    ],
  );

  useEffect(() => {
    if (roundStatus === 'finished') {
      markQueue.discard(userId, roundId);
      pendingMarks.current = null;
      setHasPendingSync(false);
      queryClient.setQueryData<MyCard | null>(queryKey, (currentCard) =>
        currentCard
          ? { ...currentCard, marked_numbers: confirmedMarks.current }
          : currentCard,
      );
      return;
    }
    if (cardId && markQueue.get(userId, roundId, cardId)) {
      void syncPendingMarks();
    }
  }, [
    cardId,
    queryClient,
    queryKey,
    roundId,
    roundStatus,
    syncPendingMarks,
    userId,
  ]);

  useEffect(() => {
    const handleOnline = () => {
      void syncPendingMarks();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncPendingMarks]);

  useEffect(
    () => () => {
      if (flushTimer.current !== null) {
        window.clearTimeout(flushTimer.current);
      }
    },
    [],
  );

  return {
    card: cardQuery.data ?? null,
    cardError: cardQuery.error,
    hasPendingSync,
    isLoading: cardQuery.isPending,
    isGenerating,
    markError,
    storageWarning,
    generateError,
    generate,
    refetch: () => cardQuery.refetch(),
    toggleNumber,
  };
}
