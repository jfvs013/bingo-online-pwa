import { Component, type ErrorInfo, type PropsWithChildren } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  PropsWithChildren,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Falha ao carregar a interface do Bingo Online.', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="page-shell">
          <section className="status-card" aria-labelledby="chunk-error-title">
            <p className="eyebrow">Bingo Online</p>
            <h1 id="chunk-error-title">Não foi possível carregar esta tela</h1>
            <p>
              Verifique sua conexão e tente carregar a página novamente.
            </p>
            <button
              className="action-button"
              onClick={() => window.location.reload()}
              type="button"
            >
              Tentar novamente
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
