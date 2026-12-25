import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database';

export interface LocalSupabaseCredentials {
  url: string;
  anonKey: string;
}

export interface AnonymousTestUser {
  client: SupabaseClient<Database>;
  userId: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function getLocalSupabaseCredentials(): LocalSupabaseCredentials | null {
  const url = process.env.SUPABASE_TEST_URL?.trim();
  const anonKey = process.env.SUPABASE_TEST_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const parsedUrl = new URL(url);
  if (
    !LOCAL_HOSTS.has(parsedUrl.hostname.toLowerCase()) ||
    (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:')
  ) {
    throw new Error(
      'Integração bloqueada: SUPABASE_TEST_URL precisa apontar para localhost, 127.0.0.1 ou ::1.',
    );
  }

  return { url: parsedUrl.origin, anonKey };
}

export async function createAnonymousTestUser(
  credentials: LocalSupabaseCredentials,
): Promise<AnonymousTestUser> {
  const client = createClient<Database>(credentials.url, credentials.anonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) {
    throw new Error('Supabase local não retornou o usuário anônimo de teste.');
  }

  return { client, userId: data.user.id };
}
