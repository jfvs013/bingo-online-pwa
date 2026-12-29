import { useCallback, useEffect, useState } from 'react';
import { getSafeRedirect } from '../features/auth/redirect';

export type AppRoute =
  | { name: 'home' }
  | { name: 'rooms' }
  | { name: 'login' }
  | { name: 'reset-password' }
  | { name: 'profile' }
  | { name: 'room'; code: string }
  | { name: 'not-found' };

function resolveRoute(pathname: string): AppRoute {
  if (pathname === '/') return { name: 'home' };
  if (pathname === '/rooms') return { name: 'rooms' };
  if (pathname === '/login') return { name: 'login' };
  if (pathname === '/reset-password') return { name: 'reset-password' };
  if (pathname === '/profile') return { name: 'profile' };

  const roomMatch = /^\/room\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (roomMatch) return { name: 'room', code: roomMatch[1] };

  return { name: 'not-found' };
}

export function useRouter() {
  const [currentUrl, setCurrentUrl] = useState(
    () =>
      `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );

  useEffect(() => {
    const handlePopState = () =>
      setCurrentUrl(
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
      );
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string, replace = false) => {
    const safePath = getSafeRedirect(path, '/');
    if (replace) {
      window.history.replaceState({}, '', safePath);
    } else {
      window.history.pushState({}, '', safePath);
    }
    setCurrentUrl(
      `${window.location.pathname}${window.location.search}${window.location.hash}`,
    );
  }, []);

  const pathname = new URL(currentUrl, window.location.origin).pathname;
  return { route: resolveRoute(pathname), navigate };
}
