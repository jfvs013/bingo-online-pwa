import { useEffect, type ReactNode } from 'react';
import { useAuthStore } from './authStore';

interface ProtectedRouteProps {
  children: ReactNode;
  onLogin: () => void;
}

export function ProtectedRoute({
  children,
  onLogin,
}: ProtectedRouteProps) {
  const session = useAuthStore((state) => state.session);
  const initialized = useAuthStore((state) => state.initialized);

  useEffect(() => {
    if (initialized && !session) onLogin();
  }, [initialized, onLogin, session]);

  if (!initialized) {
    return (
      <main className="page-shell">
        <p role="status">Verificando sua sessão…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="page-shell">
        <p role="status">Redirecionando para o login…</p>
      </main>
    );
  }

  return children;
}
