import { useEffect, useRef } from 'react';
import { reportConnectionFailure } from '../../lib/network/connectionStore';

export function useRoomResync(
  roomId: string | null,
  resync: () => Promise<void>,
): void {
  const resyncRef = useRef(resync);
  resyncRef.current = resync;

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    let inFlight: Promise<void> | null = null;

    const requestResync = () => {
      if (!active || inFlight) return;
      inFlight = resyncRef.current()
        .catch((error: unknown) => {
          reportConnectionFailure(error);
        })
        .finally(() => {
          inFlight = null;
        });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') requestResync();
    };

    window.addEventListener('online', requestResync);
    window.addEventListener('pageshow', requestResync);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('online', requestResync);
      window.removeEventListener('pageshow', requestResync);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [roomId]);
}
