import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { StoneDrawnEvent } from '../../types/realtime';
import { drawNextStone } from './drawService';
import { mapError } from '../../lib/errors/mapError';

export function useDraw(
  roomId: string,
  roundId: string,
  onStoneDrawn: (event: StoneDrawnEvent) => void,
  onTimeout: () => void,
) {
  const mutation = useMutation({
    mutationFn: () => drawNextStone(roomId, roundId),
    onSuccess: onStoneDrawn,
    onError: (error) => {
      if (mapError(error).tipo === 'timeout') onTimeout();
    },
  });
  const { mutate, mutateAsync } = mutation;
  const drawAsync = useCallback(() => mutateAsync(), [mutateAsync]);
  const requestDraw = useCallback(() => mutate(), [mutate]);

  return {
    drawAsync,
    requestDraw,
    isDrawing: mutation.isPending,
    error: mutation.error,
  };
}
