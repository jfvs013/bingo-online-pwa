import { describe, expect, it } from 'vitest';
import { scrubSentryPayload } from './sentryScrub';

describe('Sentry payload scrubbing', () => {
  it('removes auth headers, API keys, bearer tokens, and signed URLs', () => {
    const payload = {
      request: {
        url: 'https://local.test/storage/v1/object/sign/prizes/p.png?token=signed-secret',
        headers: {
          Authorization: 'Bearer access-secret',
          apikey: 'anonymous-key',
        },
      },
      extra: {
        message: 'request used Bearer another-secret',
      },
    };

    scrubSentryPayload(payload);

    const serialized = JSON.stringify(payload);
    expect(payload.request.url).toBe('[URL redacted]');
    expect(payload.request.headers.Authorization).toBe('[Filtered]');
    expect(payload.request.headers.apikey).toBe('[Filtered]');
    expect(serialized).not.toContain('signed-secret');
    expect(serialized).not.toContain('access-secret');
    expect(serialized).not.toContain('anonymous-key');
    expect(serialized).not.toContain('another-secret');
  });

  it('redacts all URL query strings and JWTs while preserving safe paths', () => {
    const payload = {
      breadcrumb: {
        message: 'https://local.test/rooms/ABC234?tab=players token=private-token',
      },
      detail: 'eyJabcdefghijk.eyJpayload.signature',
    };

    scrubSentryPayload(payload);

    const serialized = JSON.stringify(payload);
    expect(payload.breadcrumb.message).toContain('https://local.test/rooms/ABC234');
    expect(payload.breadcrumb.message).not.toContain('tab=players');
    expect(serialized).not.toContain('private-token');
    expect(serialized).not.toContain('eyJabcdefghijk');
  });

  it('filters token values, Authorization, and API-key fields regardless of casing', () => {
    const payload = {
      Authorization: 'Bearer authorization-secret',
      api_key: 'private-api-key',
      access_token: 'private-access-token',
      refresh_token: 'private-refresh-token',
      jwt: 'eyJabcdefghijk.eyJpayload.signature',
    };

    scrubSentryPayload(payload);

    expect(JSON.stringify(payload)).not.toContain('authorization-secret');
    expect(JSON.stringify(payload)).not.toContain('private-api-key');
    expect(JSON.stringify(payload)).not.toContain('private-access-token');
    expect(JSON.stringify(payload)).not.toContain('private-refresh-token');
    expect(JSON.stringify(payload)).not.toContain('eyJabcdefghijk');
  });

  it('scrubs signed object paths even when they are not absolute URLs', () => {
    const payload = {
      message: '/storage/v1/object/sign/prizes/item.png?token=secret',
    };

    scrubSentryPayload(payload);

    expect(payload.message).toBe('[Signed URL removed]');
    expect(JSON.stringify(payload)).not.toContain('secret');
  });
});
