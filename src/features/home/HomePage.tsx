import type { Session } from '@supabase/supabase-js';
import { useProfile } from '../profile/useProfile';
import { JoinRoomForm } from '../lobby/JoinRoomForm';
import { PreferencesPanel } from '../../app/preferences/PreferencesPanel';

interface HomePageProps {
  session: Session | null;
  onNavigate: (path: string, replace?: boolean) => void;
}

export function HomePage({ session, onNavigate }: HomePageProps) {
  const userId = session?.user.id ?? '';
  const profileQuery = useProfile(userId);
  const profile = profileQuery.data;
  const fallbackName = session
    ? session.user.is_anonymous
      ? 'Convidado'
      : (session.user.email?.split('@')[0] ?? 'Jogador')
    : 'Visitante';
  const nickname =
    profile?.nickname ??
    (profileQuery.isPending && session ? 'Carregando perfil…' : fallbackName);
  const avatarInitial = nickname.charAt(0).toLocaleUpperCase();

  return (
    <main className="page-shell">
      <section className="status-card home-page" aria-labelledby="welcome-title">
        <p className="eyebrow">Bingo Online</p>
        <details className="preferences-panel">
          <summary>Preferências</summary>
          <PreferencesPanel />
        </details>
        <div className="home-profile">
          {profile?.avatar_url ? (
            <img
              alt={`Avatar de ${nickname}`}
              className="home-avatar"
              src={profile.avatar_url}
            />
          ) : (
            <span className="home-avatar home-avatar--placeholder" aria-hidden="true">
              {avatarInitial}
            </span>
          )}
          <div className="home-profile-copy">
            <p className="home-greeting">
              {session ? 'Que bom ter você por aqui' : 'Boas-vindas'}
            </p>
            <p className="home-nickname">
              {nickname}
              {profileQuery.isError && session && (
                <span className="home-profile-hint">
                  {' '}
                  · não foi possível carregar o perfil
                </span>
              )}
            </p>
          </div>
        </div>

        <h1 id="welcome-title">Sua próxima rodada começa aqui.</h1>
        <p className="intro-copy">
          Reúna seus amigos para jogar ou entre em uma sala com o código de
          convite.
        </p>

        <div className="home-actions">
          <button
            aria-label="Criar uma sala de bingo"
            className="action-button home-action"
            onClick={() => onNavigate('/rooms')}
            type="button"
          >
            Criar Sala
          </button>
          <button
            className="secondary-button home-action"
            onClick={() => onNavigate('/profile')}
            type="button"
          >
            Meu Perfil
          </button>
        </div>

        <JoinRoomForm
          isAuthenticated={Boolean(session)}
          onNavigate={onNavigate}
        />
      </section>
    </main>
  );
}
