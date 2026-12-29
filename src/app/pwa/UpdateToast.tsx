import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useRoomStore } from '../../features/room/roomStore';

const UPDATE_CHECK_INTERVAL_MS = 60_000;

interface UpdateToastProps {
  isInRoom: boolean;
}

export function UpdateToast({ isInRoom }: UpdateToastProps) {
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);
  const [updateError, setUpdateError] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const lastUpdateCheckAt = useRef(0);
  const roundStatus = useRoomStore((state) => state.roundStatus);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW: (_swUrl, currentRegistration) => {
      setRegistration(currentRegistration ?? null);
    },
    onRegisterError: (error) => {
      console.error('Não foi possível registrar a atualização do app.', error);
      setUpdateError(true);
    },
  });

  useEffect(() => {
    if (!registration) return;

    const checkForUpdate = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastUpdateCheckAt.current < UPDATE_CHECK_INTERVAL_MS) return;

      lastUpdateCheckAt.current = now;
      void registration.update().catch((error: unknown) => {
        console.error('Não foi possível verificar atualizações do app.', error);
        setUpdateError(true);
      });
    };
    const showAgain = () => {
      if (document.visibilityState === 'visible') setDismissed(false);
    };

    document.addEventListener('visibilitychange', checkForUpdate);
    document.addEventListener('visibilitychange', showAgain);
    window.addEventListener('focus', checkForUpdate);
    return () => {
      document.removeEventListener('visibilitychange', checkForUpdate);
      document.removeEventListener('visibilitychange', showAgain);
      window.removeEventListener('focus', checkForUpdate);
    };
  }, [registration]);

  const acceptUpdate = async () => {
    if (isInRoom && (roundStatus === 'playing' || roundStatus === 'paused')) {
      const confirmed = window.confirm(
        'A rodada está ativa. Atualizar agora recarregará a sala; as marcações pendentes neste aparelho serão preservadas. Deseja continuar?',
      );
      if (!confirmed) return;
    }

    setUpdateError(false);
    try {
      await updateServiceWorker(true);
    } catch (error) {
      console.error('Não foi possível aplicar a atualização do app.', error);
      setUpdateError(true);
    }
  };

  if (!needRefresh && !updateError) return null;

  return (
    <aside className="pwa-update-toast" aria-live="polite">
      {needRefresh && !dismissed && (
        <>
          <p>Nova versão disponível</p>
          <div className="pwa-update-actions">
            <button
              className="action-button"
              onClick={() => void acceptUpdate()}
              type="button"
            >
              Atualizar
            </button>
            <button
              className="secondary-button"
              onClick={() => setDismissed(true)}
              type="button"
            >
              Depois
            </button>
          </div>
        </>
      )}
      {updateError && (
        <p role="alert">
          Não foi possível atualizar agora. Tente novamente quando estiver online.
        </p>
      )}
    </aside>
  );
}
