import { useEffect, useState } from 'react';

interface WakeLockHandle extends EventTarget {
  release(): Promise<void>;
}

interface WakeLockApi {
  request(type: 'screen'): Promise<WakeLockHandle>;
}

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: WakeLockApi;
};

export type WakeLockStatus = 'inactive' | 'active' | 'unsupported' | 'error';

export function useWakeLock(enabled: boolean, inRoom: boolean) {
  const [status, setStatus] = useState<WakeLockStatus>('inactive');

  useEffect(() => {
    if (!enabled || !inRoom) {
      setStatus('inactive');
      return;
    }

    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLock) {
      setStatus('unsupported');
      return;
    }

    let active = true;
    let requesting = false;
    let lock: WakeLockHandle | null = null;
    const requestLock = async () => {
      if (document.visibilityState !== 'visible' || requesting) return;
      requesting = true;
      try {
        const nextLock = await wakeLock.request('screen');
        if (!active) {
          await nextLock.release();
          return;
        }
        lock = nextLock;
        setStatus('active');
        nextLock.addEventListener(
          'release',
          () => {
            if (active) setStatus('inactive');
          },
          { once: true },
        );
      } catch {
        if (active) setStatus('error');
      } finally {
        requesting = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void requestLock();
      else setStatus('inactive');
    };

    void requestLock();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (lock) {
        void lock.release().then(undefined, () => {
          if (active) setStatus('error');
        });
      }
    };
  }, [enabled, inRoom]);

  return status;
}
