import { useEffect, useState } from 'react';
import { audio } from '../../lib/audio';
import { cancelPendingSpeech } from '../../lib/tts';
import { isHapticsSupported } from '../../lib/haptics';
import { usePreferencesStore } from './preferencesStore';

export function PreferencesPanel() {
  const vibrationEnabled = usePreferencesStore(
    (state) => state.vibrationEnabled,
  );
  const highContrastEnabled = usePreferencesStore(
    (state) => state.highContrastEnabled,
  );
  const keepScreenAwake = usePreferencesStore(
    (state) => state.keepScreenAwake,
  );
  const isMuted = usePreferencesStore((state) => state.isMuted);
  const volume = usePreferencesStore((state) => state.volume);
  const setVibrationEnabled = usePreferencesStore(
    (state) => state.setVibrationEnabled,
  );
  const setHighContrastEnabled = usePreferencesStore(
    (state) => state.setHighContrastEnabled,
  );
  const setKeepScreenAwake = usePreferencesStore(
    (state) => state.setKeepScreenAwake,
  );
  const setMuted = usePreferencesStore((state) => state.setMuted);
  const setVolume = usePreferencesStore((state) => state.setVolume);
  const [supportsVibration, setSupportsVibration] = useState(false);

  useEffect(() => {
    setSupportsVibration(isHapticsSupported());
  }, []);

  return (
    <section className="preferences-options" aria-label="Preferências do jogo">
      {supportsVibration ? (
        <label className="preference-option">
          <input
            checked={vibrationEnabled}
            onChange={(event) => setVibrationEnabled(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>Vibração para marcações, pedras e resultados</span>
        </label>
      ) : (
        <p className="helper-copy" role="status">
          Este aparelho não oferece vibração.
        </p>
      )}
      <label className="preference-option">
        <input
          checked={highContrastEnabled}
          onChange={(event) =>
            setHighContrastEnabled(event.currentTarget.checked)
          }
          type="checkbox"
        />
        <span>Alto contraste</span>
      </label>
      <label className="preference-option">
        <input
          checked={keepScreenAwake}
          onChange={(event) =>
            setKeepScreenAwake(event.currentTarget.checked)
          }
          type="checkbox"
        />
        <span>Manter a tela ativa durante a sala</span>
      </label>
      <label className="preference-option">
        <input
          checked={isMuted}
          onChange={(event) => {
            const muted = event.currentTarget.checked;
            setMuted(muted);
            audio.setVolume(muted ? 0 : volume);
            if (muted) cancelPendingSpeech();
          }}
          type="checkbox"
        />
        <span>Silenciar locução e efeitos</span>
      </label>
      <label className="volume-control">
        <span>Volume da locução e dos efeitos</span>
        <input
          aria-label="Volume da locução e dos efeitos"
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
    </section>
  );
}
