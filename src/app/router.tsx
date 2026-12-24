import { useCallback, useEffect, useState } from 'react';

export type AppRoute = { name: 'home' } | { name: 'not-found' };

function resolveRoute(pathname: string): AppRoute {
  return pathname === '/' ? { name: 'home' } : { name: 'not-found' };
}

export function useRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setPathname(path);
  }, []);

  return { route: resolveRoute(pathname), navigate };
}
