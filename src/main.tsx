import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './app/ErrorBoundary';
import { Providers } from './app/providers';
import { initializeSentry } from './lib/sentry';
import './index.css';

initializeSentry();

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const reloadKey = 'vite-preload-reload-attempted';

  try {
    if (window.sessionStorage.getItem(reloadKey) === 'true') return;
    window.sessionStorage.setItem(reloadKey, 'true');
    window.location.reload();
  } catch {
    // O ErrorBoundary oferece a recuperação manual se sessionStorage estiver indisponível.
  }
});

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Elemento raiz da aplicação não foi encontrado.');
}

createRoot(rootElement).render(
  <StrictMode>
    <Providers>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </Providers>
  </StrictMode>,
);
