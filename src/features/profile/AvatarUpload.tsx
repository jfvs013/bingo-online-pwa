import { useRef, useState, type ChangeEvent } from 'react';
import { uploadAvatar } from './profileService';

interface AvatarUploadProps {
  userId: string;
  avatarUrl: string | null;
  onUploaded: (avatarUrl: string) => void;
}

export function AvatarUpload({
  userId,
  avatarUrl,
  onUploaded,
}: AvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBusy(true);
    setErrorMessage('');
    try {
      const profile = await uploadAvatar(userId, file);
      if (!profile.avatar_url) {
        throw new Error('O perfil foi atualizado, mas a URL do avatar não foi retornada.');
      }
      onUploaded(profile.avatar_url);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar a imagem. Tente novamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="avatar-upload">
      {avatarUrl ? (
        <img className="avatar-preview" src={avatarUrl} alt="Seu avatar" />
      ) : (
        <div className="avatar-preview avatar-placeholder" aria-hidden="true">
          ?
        </div>
      )}
      <div>
        <input
          accept="image/png,image/jpeg,image/webp"
          className="visually-hidden"
          onChange={(event) => void handleFileChange(event)}
          ref={inputRef}
          type="file"
        />
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          {busy ? 'Enviando…' : 'Escolher avatar'}
        </button>
        <p className="helper-copy">PNG, JPEG ou WebP; até 2 MB.</p>
        {errorMessage && (
          <p className="form-message form-message--error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}
