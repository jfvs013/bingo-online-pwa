import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  generateCard,
  getMyCard,
  updateCardMarks,
  type MyCard,
} from './cardsService';
import { toggleMark } from './lib/marks';

const pendingMarksByCard = new Map<string, number[]>();

export function useMyCard(
  roundId: string,
  userId: string,
  autoMark: boolean,
  autoGenerate = false,
) {
  const queryClient = useQueryClient();
  const pendingKey = `${userId}:${roundId}`;
  const queryKey = useMemo(
    () => ['my-card', userId, roundId] as const,
    [roundId, userId],
  );
  const pendingMarks = useRef<number[] | null>(
    pendingMarksByCard.get(pendingKey) ?? null,
  );
  const confirmedMarks = useRef<number[]>([]);
  const flushTimer = useRef<number | null>(null);
  const isFlushing = useRef(false);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [markError, setMarkError] = useState<string | null>(null);
  const autoGenerateAttempted = useRef(false);

  const cardQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const card = await getMyCard(roundId);
      if (card) confirmedMarks.current = card.marked_numbers;
      if (card && pendingMarks.current !== null) {
        return { ...card, marked_numbers: pendingMarks.current };
      }
      return card;
    },
  });

  useEffect(() => {
    if (cardQuery.data && pendingMarks.current === null) {
      confirmedMarks.current = cardQuery.data.marked_numbers;
    }
  }, [cardQuery.data]);

  const cardId = cardQuery.data?.id;
  const syncPendingMarks = useCallback(async () => {
    if (autoMark || !cardId || isFlushing.current) return;
    if (!window.navigator.onLine) {
      setHasPendingSync(true);
      return;
    }

    isFlushing.current = true;
    try {
      while (pendingMarks.current !== null) {
        const marksToSave = pendingMarks.current;
        pendingMarks.current = null;
        try {
          const savedCard = await updateCardMarks(cardId, marksToSave);
          confirmedMarks.current = savedCard.marked_numbers;
          if (pendingMarks.current === null) {
            queryClient.setQueryData<MyCard | null>(queryKey, savedCard);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message.toLowerCase() : '';
          const latestMarks = pendingMarks.current ?? marksToSave;
          const isNetworkError =
            !window.navigator.onLine ||
            error instanceof TypeError ||
            message.includes('fetch') ||
            message.includes('network');

          if (isNetworkError) {
            pendingMarks.current = latestMarks;
            pendingMarksByCard.set(pendingKey, latestMarks);
            setHasPendingSync(true);
            setMarkError(null);
            break;
          }

          pendingMarks.current = null;
          pendingMarksByCard.delete(pendingKey);
          setHasPendingSync(false);
          queryClient.setQueryData<MyCard | null>(queryKey, (currentCard) =>
            currentCard
              ? { ...currentCard, marked_numbers: confirmedMarks.current }
              : currentCard,
          );
          setMarkError(
            'Não foi possível salvar as marcações. As alterações foram desfeitas.',
          );
          break;
        }
      }
    } finally {
      isFlushing.current = false;
      if (pendingMarks.current === null) {
        pendingMarksByCard.delete(pendingKey);
      }
      setHasPendingSync(pendingMarks.current !== null);
      if (pendingMarks.current !== null && window.navigator.onLine) {
        flushTimer.current = window.setTimeout(() => {
          void syncPendingMarks();
        }, 2000);
      }
    }
  }, [autoMark, cardId, pendingKey, queryClient, queryKey]);

  const generateMutation = useMutation({
    mutationFn: () => generateCard(roundId),
    onSuccess: (card) => {
      confirmedMarks.current = card.marked_numbers;
      pendingMarks.current = null;
      pendingMarksByCard.delete(pendingKey);
      queryClient.setQueryData(queryKey, card);
      setHasPendingSync(false);
    },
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
      if (autoMark) return;
      const currentCard = queryClient.getQueryData<MyCard | null>(queryKey);
      if (!currentCard) return;

      const nextMarks = toggleMark(currentCard.marked_numbers, number);
      pendingMarks.current = nextMarks;
      pendingMarksByCard.set(pendingKey, nextMarks);
      queryClient.setQueryData<MyCard | null>(queryKey, {
        ...currentCard,
        marked_numbers: nextMarks,
      });
      setMarkError(null);
      setHasPendingSync(true);

      if (flushTimer.current !== null) {
        window.clearTimeout(flushTimer.current);
      }
      flushTimer.current = window.setTimeout(() => {
        void syncPendingMarks();
      }, 180);
    },
    [autoMark, pendingKey, queryClient, queryKey, syncPendingMarks],
  );

  useEffect(() => {
    if (cardId && pendingMarks.current !== null) {
      void syncPendingMarks();
    }
  }, [cardId, syncPendingMarks]);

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
    generateError,
    generate,
    refetch: () => cardQuery.refetch(),
    toggleNumber,
  };
}
