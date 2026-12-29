const FILTERED = '[Filtered]';
const SENSITIVE_KEY =
  /authorization|api[-_]?key|token|jwt|e-?mail|nick-?name|room[-_]?code/i;
const BEARER_TOKEN = /\b(Bearer\s+)[^\s,;]+/gi;
const JWT_TOKEN = /\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g;

function scrubString(value: string): string {
  return value
    .replace(/https?:\/\/[^\s"'<>]+/gi, (url) =>
      /\/object\/sign\//i.test(url)
        ? '[URL redacted]'
        : url.split(/[?#]/, 1)[0],
    )
    .replace(/\/[^\s"'<>]*\/object\/sign\/[^\s"'<>]*/gi, '[Signed URL removed]')
    .replace(/(https?:\/\/[^\s"'<>?#]+|\/[^\s"'<>?#]+)\?[^\s"'<>]*/gi, '$1')
    .replace(/\/room\/[A-Za-z0-9_-]+/gi, '/room/[redacted]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[Email redacted]')
    .replace(/(\b[A-Za-z0-9_-]*(?:access_token|refresh_token|token|apikey|api_key)[A-Za-z0-9_-]*=)[^\s&#;]+/gi, '$1[Filtered]')
    .replace(BEARER_TOKEN, '$1[Filtered]')
    .replace(JWT_TOKEN, '[Token redacted]');
}

function scrubValue(value: unknown, seen: WeakSet<object>): void {
  if (typeof value !== 'object' || value === null || seen.has(value)) return;
  seen.add(value);

  if (Array.isArray(value)) {
    const entries: unknown[] = value;
    for (let index = 0; index < entries.length; index += 1) {
      const item = entries[index];
      if (typeof item === 'string') {
        entries[index] = scrubString(item);
      } else {
        scrubValue(item, seen);
      }
    }
    return;
  }

  if (!isRecord(value)) return;
  for (const [key, nestedValue] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) {
      value[key] = FILTERED;
    } else if (typeof nestedValue === 'string') {
      value[key] = scrubString(nestedValue);
    } else {
      scrubValue(nestedValue, seen);
    }
  }
}

function isRecord(value: object): value is Record<string, unknown> {
  return !Array.isArray(value);
}

export function scrubSentryPayload(value: unknown): void {
  scrubValue(value, new WeakSet<object>());
}
