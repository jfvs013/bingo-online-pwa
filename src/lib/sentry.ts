import * as Sentry from '@sentry/react';
import { scrubSentryPayload } from './sentryScrub';

export function initializeSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return;

  Sentry.init({
    dsn,
    beforeSend(event) {
      scrubSentryPayload(event);
      return event;
    },
    beforeBreadcrumb(breadcrumb) {
      scrubSentryPayload(breadcrumb);
      return breadcrumb;
    },
  });
}
