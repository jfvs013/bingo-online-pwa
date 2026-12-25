import { useEffect, useState } from 'react';

function isDrawTooSoon(error: unknown): boolean {
  return error instanceof Error && error.message.toLowerCase().includes('draw_too_soon');
}

export function useAutoDraw(
  enabled: boolean,
  intervalSec: number,
  draw: () => Promise<unknown>,
) {
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let timer: number | null = null;
    setError(null);

    const requestNext = async () => {
      try {
        await draw();
      } catch (drawError) {
        if (!isDrawTooSoon(drawError)) {
          if (active) setError(drawError);
          return;
        }
      }

      if (active) {
        timer = window.setTimeout(() => {
          void requestNext();
        }, intervalSec * 1000);
      }
    };

    timer = window.setTimeout(() => {
      void requestNext();
    }, intervalSec * 1000);

    return () => {
      active = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [draw, enabled, intervalSec]);

  return error;
}
