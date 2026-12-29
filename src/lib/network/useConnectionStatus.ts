import { useEffect, useState } from 'react';
import {
  attachBrowserConnectionListeners,
  type ConnectionStatus,
  useConnectionStore,
} from './connectionStore';

const RECONNECTING_DISPLAY_DELAY_MS = 2_000;

export function useConnectionStatus(): ConnectionStatus {
  const status = useConnectionStore((state) => state.status);

  useEffect(() => {
    attachBrowserConnectionListeners();
  }, []);

  return status;
}

export function useConnectionDisplayStatus(): ConnectionStatus {
  const status = useConnectionStatus();
  const [delayedStatus, setDelayedStatus] = useState<ConnectionStatus>(
    status === 'reconnecting' ? 'online' : status,
  );

  useEffect(() => {
    if (status !== 'reconnecting') {
      setDelayedStatus(status);
      return;
    }

    const timer = window.setTimeout(
      () => setDelayedStatus('reconnecting'),
      RECONNECTING_DISPLAY_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [status]);

  return delayedStatus;
}
