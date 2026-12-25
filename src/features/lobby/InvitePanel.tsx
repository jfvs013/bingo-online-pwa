import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { createRoomInviteUrl } from './roomCode';

interface InvitePanelProps {
  code: string;
}

export function InvitePanel({ code }: InvitePanelProps) {
  const inviteUrl = createRoomInviteUrl(code, window.location.origin);
  const codeInput = useRef<HTMLInputElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState('');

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
    if (!window.isSecureContext || !navigator.share) {
      await copy(inviteUrl, linkInput.current, 'Link');
      return;
    }

    try {
      await navigator.share({
        title: `Convite para o bingo ${code}`,
        text: `Entre na minha sala de bingo usando o código ${code}.`,
        url: inviteUrl,
      });
      setFeedback('Convite compartilhado.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      await copy(inviteUrl, linkInput.current, 'Link');
    }
  }

  return (
    <section className="invite-panel" aria-labelledby="invite-title">
      <p className="eyebrow">Convite</p>
      <h2 id="invite-title">Compartilhe a sala</h2>
      <div className="invite-qr">
        <QRCodeSVG
          bgColor="#ffffff"
          fgColor="#101a2b"
          level="M"
          marginSize={4}
          size={240}
          title={`QR Code de convite para a sala ${code}`}
          value={inviteUrl}
        />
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
      {feedback && (
        <p className="form-message" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}
