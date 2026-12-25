import { useEffect, useState } from 'react';
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
} from 'framer-motion';
import { audio } from '../../lib/audio';
import { cancelPendingSpeech, tts } from '../../lib/tts';
import { useRoomStore } from '../room/roomStore';

interface WakeLockHandle extends EventTarget {
  release(): Promise<void>;
}

interface WakeLockApi {
  request(type: 'screen'): Promise<WakeLockHandle>;
}

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: WakeLockApi;
};

interface GlobeProps {
  roundId: string;
  mode: '75' | '90';
  number: number | null;
  totalDrawn: number;
  isHost: boolean;
  isPlaying: boolean;
}

function getColumnLetter(number: number): string | null {
  if (number > 75) return null;
  if (number <= 15) return 'B';
  if (number <= 30) return 'I';
  if (number <= 45) return 'N';
  if (number <= 60) return 'G';
  return 'O';
}

export function Globe({
  roundId,
  mode,
  number,
  totalDrawn,
  isHost,
  isPlaying,
}: GlobeProps) {
  const isMuted = useRoomStore((state) => state.isMuted);
  const volume = useRoomStore((state) => state.volume);
  const audioReady = useRoomStore((state) => state.audioReady);
  const setMuted = useRoomStore((state) => state.setMuted);
  const setVolume = useRoomStore((state) => state.setVolume);
  const setAudioReady = useRoomStore((state) => state.setAudioReady);
  const soundError = useRoomStore((state) => state.soundError);
  const setSoundError = useRoomStore((state) => state.setSoundError);
  const [wakeLockAvailable, setWakeLockAvailable] = useState<boolean | null>(
    null,
  );
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    audio.setVolume(isMuted ? 0 : volume);
  }, [isMuted, volume]);

  useEffect(() => {
    const updateAudioState = () => {
      if (document.visibilityState !== 'visible') {
        cancelPendingSpeech();
      }
      const ready = audio.isReady() && tts.isReady();
      setAudioReady(ready);
    };
    document.addEventListener('visibilitychange', updateAudioState);
    updateAudioState();
    return () => document.removeEventListener('visibilitychange', updateAudioState);
  }, [setAudioReady]);

  useEffect(() => {
    if (!isHost || !isPlaying) {
      setWakeLockAvailable(null);
      setWakeLockActive(false);
      return;
    }

    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLock) {
      setWakeLockAvailable(false);
      setWakeLockActive(false);
      return;
    }

    let active = true;
    let lock: WakeLockHandle | null = null;
    const requestLock = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nextLock = await wakeLock.request('screen');
        if (!active) {
          await nextLock.release();
          return;
        }
        lock = nextLock;
        setWakeLockAvailable(true);
        setWakeLockActive(true);
        nextLock.addEventListener('release', () => setWakeLockActive(false), {
          once: true,
        });
      } catch {
        if (active) {
          setWakeLockAvailable(true);
          setWakeLockActive(false);
        }
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void requestLock();
    };

    void requestLock();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (lock) {
        void lock.release().then(undefined, () => {
          if (active) setWakeLockActive(false);
        });
      }
    };
  }, [isHost, isPlaying]);

  const activateSound = async () => {
    setSoundError(null);
    try {
      await Promise.all([audio.unlock(), tts.unlock()]);
      audio.setVolume(isMuted ? 0 : volume);
      setAudioReady(true);
    } catch {
      setAudioReady(false);
      setSoundError('Não foi possível ativar o som neste navegador.');
    }
  };

  const letter = number === null || mode !== '75' ? null : getColumnLetter(number);

  return (
    <section className="status-card globe-panel" aria-labelledby="globe-title">
      <div className="globe-heading">
        <div>
          <p className="eyebrow">Bingo {mode}</p>
          <h2 id="globe-title">Sorteio</h2>
        </div>
        <span className="draw-total" role="status" aria-live="polite">
          {totalDrawn} sorteadas
        </span>
      </div>

      <div
        aria-atomic="true"
        aria-live="polite"
        className="globe-stage"
        role="status"
      >
        <LazyMotion features={domAnimation}>
          <AnimatePresence mode="wait">
            {number === null ? (
              <m.div
                animate={{ opacity: 1, scale: 1 }}
                className="stone-ball stone-ball--empty"
                exit={reduceMotion ? undefined : { opacity: 0, scale: 0.8 }}
                initial={reduceMotion ? false : { opacity: 0, scale: 0.7 }}
                key={`${roundId}:empty`}
                transition={{ duration: reduceMotion ? 0 : 0.25 }}
              >
                <span>Aguardando</span>
                <strong>—</strong>
              </m.div>
            ) : (
              <m.div
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                className="stone-ball"
                exit={reduceMotion ? undefined : { opacity: 0, scale: 0.75, y: -24 }}
                initial={reduceMotion ? false : { opacity: 0, scale: 0.35, rotate: -18 }}
                key={`${roundId}:${totalDrawn}:${number}`}
                transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
              >
                {letter && <span className="stone-letter">{letter}</span>}
                <strong>{number}</strong>
              </m.div>
            )}
          </AnimatePresence>
        </LazyMotion>
      </div>

      <div className="sound-controls">
        {!audioReady ? (
          <button className="secondary-button" onClick={() => void activateSound()} type="button">
            Ativar som
          </button>
        ) : (
          <button
            aria-pressed={isMuted}
            className="secondary-button sound-mute-button"
            onClick={() => {
              const nextMuted = !isMuted;
              setMuted(nextMuted);
              if (nextMuted) cancelPendingSpeech();
            }}
            type="button"
          >
            {isMuted ? 'Ativar áudio' : 'Silenciar'}
          </button>
        )}
        <label className="volume-control">
          <span>Volume</span>
          <input
            aria-label="Volume da locução e do bipe"
            max="1"
            min="0"
            onChange={(event) => {
              const nextVolume = Number(event.currentTarget.value);
              setVolume(nextVolume);
              audio.setVolume(isMuted ? 0 : nextVolume);
              if (nextVolume === 0) cancelPendingSpeech();
            }}
            step="0.05"
            type="range"
            value={volume}
          />
        </label>
      </div>
      {soundError && (
        <p className="form-message form-message--error" role="alert">
          {soundError}
        </p>
      )}
      {isHost && isPlaying && (
        <p className="helper-copy wake-lock-hint" role="status">
          {wakeLockActive
            ? 'A tela está ativa para ajudar a manter o sorteio automático.'
            : wakeLockAvailable === false
              ? 'Mantenha esta tela aberta para não atrasar o sorteio automático.'
              : 'Mantenha esta tela aberta; o navegador pode suspender timers em segundo plano.'}
        </p>
      )}
    </section>
  );
}
