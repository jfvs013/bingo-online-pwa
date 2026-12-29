import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { createRoomInviteUrl } from './roomCode';
import {
  createInvitePngFile,
  shareInvite as shareRoomInvite,
} from './shareInvite';

const InviteQRCode = lazy(() => import('./InviteQRCode'));

interface InvitePanelProps {
  code: string;
}

export function InvitePanel({ code }: InvitePanelProps) {
  const inviteUrl = createRoomInviteUrl(code, window.location.origin);
  const codeInput = useRef<HTMLInputElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState('');
  const [pngFile, setPngFile] = useState<File | null>(null);
  const onPngReady = useCallback(
    (blob: Blob | null) => {
      setPngFile(blob ? createInvitePngFile(blob, code) : null);
    },
    [code],
  );

  async function copy(
    value: string,
    input: HTMLInputElement | null,
    label: string,
  ) {
    try {
      if (window.isSecureContext && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
        setFeedback(`${label} copiado.`);
        return;
      }
    } catch {
      setFeedback('');
    }

    input?.focus();
    input?.select();
    setFeedback('Selecione o texto destacado e copie manualmente.');
  }

  async function shareInvite() {
    const result = await shareRoomInvite(code, inviteUrl, pngFile, navigator);
    if (result === 'shared') {
      setFeedback('Convite compartilhado.');
    } else if (result === 'unavailable') {
      await copy(inviteUrl, linkInput.current, 'Link');
    }
  }

  function downloadPng() {
    if (!pngFile) return;
    const downloadUrl = URL.createObjectURL(pngFile);
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = pngFile.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    setFeedback('QR Code preparado para baixar.');
  }

  return (
    <section className="invite-panel" aria-labelledby="invite-title">
      <p className="eyebrow">Convite</p>
      <h2 id="invite-title">Compartilhe a sala</h2>
      <div className="invite-qr">
        <Suspense fallback={<p role="status">Carregando QR Code…</p>}>
          <InviteQRCode
            code={code}
            inviteUrl={inviteUrl}
            onPngReady={onPngReady}
          />
        </Suspense>
      </div>
      <p className="invite-qr-caption">
        Escaneie para abrir o convite e entrar na sala.
      </p>
      <label className="form-field invite-code-field">
        <span>Código da sala</span>
        <input
          onFocus={(event) => event.currentTarget.select()}
          readOnly
          ref={codeInput}
          value={code}
        />
      </label>
      <button
        className="secondary-button"
        onClick={() => void copy(code, codeInput.current, 'Código')}
        type="button"
      >
        Copiar código
      </button>
      <label className="form-field">
        <span>Link do convite</span>
        <input
          onFocus={(event) => event.currentTarget.select()}
          readOnly
          ref={linkInput}
          value={inviteUrl}
        />
      </label>
      <div className="invite-actions">
        <button
          className="secondary-button"
          onClick={() => void copy(inviteUrl, linkInput.current, 'Link')}
          type="button"
        >
          Copiar link
        </button>
        <button
          className="action-button"
          onClick={() => void shareInvite()}
          type="button"
        >
          Compartilhar
        </button>
      </div>
      <button
        className="secondary-button"
        disabled={!pngFile}
        onClick={downloadPng}
        type="button"
      >
        {pngFile ? 'Baixar QR Code PNG' : 'Preparando QR Code…'}
      </button>
      {feedback && (
        <p className="form-message" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}
