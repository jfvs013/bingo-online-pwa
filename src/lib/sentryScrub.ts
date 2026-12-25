const FILTERED = '[Filtered]';
const SENSITIVE_KEY = /authorization|api[-_]?key|token/i;
const PRIVATE_QUERY_PARAM = /[?&](?:token|access_token|refresh_token|id_token|apikey|api_key)=/i;
const TOKEN_QUERY_PARAM =
  /\b(token|access_token|refresh_token|id_token|apikey|api_key)=([^\s&#;]+)/gi;
const BEARER_TOKEN = /\b(Bearer\s+)[^\s,;]+/gi;
const JWT_TOKEN = /\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g;

function scrubString(value: string): string {
  return value
    .replace(/https?:\/\/[^\s"'<>]+/gi, (url) =>
      /\/object\/sign\//i.test(url) || PRIVATE_QUERY_PARAM.test(url)
        ? '[URL redacted]'
        : url,
    )
    .replace(/\/[^\s"'<>]*\/object\/sign\/[^\s"'<>]*/gi, '[Signed URL removed]')
    .replace(TOKEN_QUERY_PARAM, '$1=[Filtered]')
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
