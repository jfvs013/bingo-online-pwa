import type { SupabaseConfig } from './client';

const HEALTH_TIMEOUT_MS = 8_000;

export async function checkSupabaseHealth(
  config: SupabaseConfig,
): Promise<void> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    HEALTH_TIMEOUT_MS,
  );

  try {
    const baseUrl = config.url.replace(/\/+$/, '');
    const response = await fetch(`${baseUrl}/auth/v1/health`, {
      headers: { apikey: config.anonKey },
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `A verificação do Supabase retornou HTTP ${response.status}.`,
      );
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('A verificação do Supabase excedeu o limite de 8 segundos.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
