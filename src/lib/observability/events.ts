import * as Sentry from '@sentry/react';
import type { AppErrorType } from '../errors/mapError';

export type FailureType = AppErrorType | 'realtime' | 'sincronizacao';

export interface FailureEvent {
  tipo: FailureType;
  tentativa: number;
  duracao_ms: number;
  online: boolean;
  visibilidade: DocumentVisibilityState | 'indisponivel';
}

const failureCounts = new Map<FailureType, number>();
const failureStartedAt = new Map<FailureType, number>();
const reportedFailures = new Set<FailureType>();
const lastBreadcrumbAt = new Map<FailureType, number>();
const REPORT_THRESHOLD = 3;
const REPORT_DURATION_MS = 30_000;

export function reportFailureEvent(type: FailureType): void {
  const now = Date.now();
  const startedAt = failureStartedAt.get(type) ?? now;
  const attempt = (failureCounts.get(type) ?? 0) + 1;
  failureStartedAt.set(type, startedAt);
  failureCounts.set(type, attempt);

  const event: FailureEvent = {
    tipo: type,
    tentativa: attempt,
    duracao_ms: Math.max(0, now - startedAt),
    online: typeof navigator === 'undefined' ? false : navigator.onLine,
    visibilidade:
      typeof document === 'undefined' ? 'indisponivel' : document.visibilityState,
  };
  if (now - (lastBreadcrumbAt.get(type) ?? 0) >= REPORT_DURATION_MS) {
    lastBreadcrumbAt.set(type, now);
    Sentry.addBreadcrumb({
      category: 'app.falha',
      level: type === 'offline' || type === 'regra' ? 'info' : 'warning',
      data: event,
    });
  }

  if (
    type === 'offline' ||
    type === 'regra' ||
    reportedFailures.has(type) ||
    (attempt < REPORT_THRESHOLD && event.duracao_ms < REPORT_DURATION_MS)
  ) {
    return;
  }

  reportedFailures.add(type);
  Sentry.captureException(new Error(`Falha operacional: ${type}`), {
    tags: { tipo_falha: type },
    extra: { ...event },
  });
}
