import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { StoneDrawnEvent } from '../../types/realtime';
import { drawNextStone } from './drawService';

export function useDraw(
  roomId: string,
  roundId: string,
  onStoneDrawn: (event: StoneDrawnEvent) => void,
) {
  const mutation = useMutation({
    mutationFn: () => drawNextStone(roomId, roundId),
    onSuccess: onStoneDrawn,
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
