import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { signOut } from '../auth/authService';
import { useProfile, profileQueryKey } from './useProfile';
import { updateNickname, type Profile } from './profileService';
import { AvatarUpload } from './AvatarUpload';

interface ProfileSetupProps {
  userId: string;
  isAnonymous: boolean;
  onNavigate: (path: string, replace?: boolean) => void;
}

export function ProfileSetup({
  userId,
  isAnonymous,
  onNavigate,
}: ProfileSetupProps) {
  const queryClient = useQueryClient();
  const profileQuery = useProfile(userId);
  const [nickname, setNickname] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const initializedNickname = useRef(false);
  const profile = profileQuery.data;

  useEffect(() => {
    if (profile && !initializedNickname.current) {
      setNickname(profile.nickname);
      initializedNickname.current = true;
    }
  }, [profile]);

  const saveNickname = useMutation({
    mutationFn: () => updateNickname(userId, nickname.trim()),
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData<Profile>(
        profileQueryKey(userId),
        updatedProfile,
      );
      setErrorMessage('');
    },
    onError: (error: unknown) => {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar o apelido. Tente novamente.',
      );
    },
  });

  async function handleSignOut() {
    if (
      isAnonymous &&
      !window.confirm(
        'Ao sair como convidado, você perderá o acesso a esta sessão. Deseja continuar?',
      )
    ) {
      return;
    }

    try {
      await signOut();
      queryClient.clear();
      onNavigate('/', true);
    } catch {
      setErrorMessage('Não foi possível sair agora. Verifique a conexão e tente novamente.');
    }
  }

  if (profileQuery.isPending) {
    return <p role="status">Carregando seu perfil…</p>;
  }
  if (profileQuery.isError || !profile) {
    return (
      <div>
        <p className="form-message form-message--error" role="alert">
          Não foi possível carregar o perfil.
        </p>
        <button
          className="secondary-button"
          onClick={() => void profileQuery.refetch()}
          type="button"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const trimmedNickname = nickname.trim();
  const nicknameValid =
    trimmedNickname.length >= 2 && trimmedNickname.length <= 20;

  return (
    <section className="status-card profile-card" aria-labelledby="profile-title">
      <p className="eyebrow">Bingo Online</p>
      <h1 id="profile-title">Seu perfil</h1>
      <p className="intro-copy">
        {isAnonymous
          ? 'Você está jogando como convidado.'
          : 'Atualize como você aparece nas salas.'}
      </p>

      <AvatarUpload
        avatarUrl={profile.avatar_url}
        onUploaded={(avatarUrl) =>
          queryClient.setQueryData<Profile>(
            profileQueryKey(userId),
            (previous) =>
              previous ? { ...previous, avatar_url: avatarUrl } : previous,
          )
        }
        userId={userId}
      />

      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          setErrorMessage('');
          if (!nicknameValid) {
            setErrorMessage('O apelido deve ter entre 2 e 20 caracteres.');
            return;
          }
          saveNickname.mutate();
        }}
      >
        <label className="form-field">
          <span>Apelido</span>
          <input
            autoComplete="nickname"
            maxLength={20}
            minLength={2}
            onChange={(event) => {
              saveNickname.reset();
              setNickname(event.target.value);
            }}
            required
            value={nickname}
          />
        </label>
        <button
          className="action-button auth-submit"
          disabled={!nicknameValid || saveNickname.isPending}
          type="submit"
        >
          {saveNickname.isPending ? 'Salvando…' : 'Salvar apelido'}
        </button>
      </form>

      {saveNickname.isSuccess && (
        <p className="form-message" role="status">
          Apelido salvo.
        </p>
      )}
      {errorMessage && (
        <p className="form-message form-message--error" role="alert">
          {errorMessage}
        </p>
      )}
      <button
        className="text-button profile-signout"
        onClick={() => void handleSignOut()}
        type="button"
      >
        Sair
      </button>
    </section>
  );
}
