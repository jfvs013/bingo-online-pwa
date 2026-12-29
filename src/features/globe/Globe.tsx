import { memo, useEffect } from 'react';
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
import { usePreferencesStore } from '../../app/preferences/preferencesStore';

interface GlobeProps {
  roundId: string;
  mode: '75' | '90';
  number: number | null;
  totalDrawn: number;
}

function getColumnLetter(number: number): string | null {
  if (number > 75) return null;
  if (number <= 15) return 'B';
  if (number <= 30) return 'I';
  if (number <= 45) return 'N';
  if (number <= 60) return 'G';
  return 'O';
}

export const Globe = memo(function Globe({
  roundId,
  mode,
  number,
  totalDrawn,
}: GlobeProps) {
  const isMuted = usePreferencesStore((state) => state.isMuted);
  const volume = usePreferencesStore((state) => state.volume);
  const audioReady = useRoomStore((state) => state.audioReady);
  const setMuted = usePreferencesStore((state) => state.setMuted);
  const setVolume = usePreferencesStore((state) => state.setVolume);
  const setAudioReady = useRoomStore((state) => state.setAudioReady);
  const soundError = useRoomStore((state) => state.soundError);
  const setSoundError = useRoomStore((state) => state.setSoundError);
  const reduceMotion = useReducedMotion();
  const needsSoundActivation =
    !audioReady || (tts.isAvailable() && !tts.isReady());

  useEffect(() => {
    audio.setVolume(isMuted ? 0 : volume);
  }, [isMuted, volume]);

  useEffect(() => {
    const updateAudioState = () => {
      if (document.visibilityState !== 'visible') {
        cancelPendingSpeech();
        setAudioReady(false);
        return;
      }
      const ready =
        audio.isReady() || (tts.isAvailable() && tts.isReady());
      setAudioReady(ready);
    };
    document.addEventListener('visibilitychange', updateAudioState);
    const unsubscribe = audio.onStateChange(updateAudioState);
    updateAudioState();
    return () => {
      document.removeEventListener('visibilitychange', updateAudioState);
      unsubscribe();
    };
  }, [setAudioReady]);

  const activateSound = () => {
    setSoundError(null);
    let audioUnlock: Promise<void>;
    let speechUnlock: Promise<void>;
    try {
      audioUnlock = audio.unlock();
    } catch {
      audioUnlock = Promise.reject(
        new Error('Não foi possível ativar os efeitos sonoros.'),
      );
    }
    try {
      speechUnlock = tts.unlock();
    } catch {
      speechUnlock = Promise.reject(
        new Error('Não foi possível ativar a locução.'),
      );
    }
    void Promise.allSettled([audioUnlock, speechUnlock]).then((results) => {
      audio.setVolume(isMuted ? 0 : volume);
      const ready = audio.isReady() || tts.isReady();
      setAudioReady(ready);
      if (!ready) {
        setSoundError('Não foi possível ativar o som neste navegador.');
      } else if (results[1].status === 'rejected' && audio.isReady()) {
        setSoundError(
          'A locução não está disponível; os efeitos sonoros continuam ativos.',
        );
      }
    });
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
        {needsSoundActivation ? (
          <button className="secondary-button" onClick={activateSound} type="button">
            {tts.isReady() ? 'Reativar som' : 'Ativar som'}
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
    </section>
  );
});
