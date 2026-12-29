import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database';
import { setRealtimeConnection } from '../network/connectionStore';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

let supabaseClient: SupabaseClient<Database> | null = null;

export function readSupabaseConfig(): SupabaseConfig | null {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = import.meta.env;

  if (!VITE_SUPABASE_URL?.trim() || !VITE_SUPABASE_ANON_KEY?.trim()) {
    return null;
  }

  return {
    url: VITE_SUPABASE_URL.trim(),
    anonKey: VITE_SUPABASE_ANON_KEY.trim(),
  };
}

export function createSupabaseClient(
  config: SupabaseConfig | null = readSupabaseConfig(),
): SupabaseClient<Database> {
  if (!config) {
    throw new Error(
      'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para conectar ao Supabase.',
    );
  }

  return createClient<Database>(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
    },
    realtime: {
      worker: true,
      heartbeatCallback: (status) => {
        if (status === 'disconnected') {
          setRealtimeConnection('reconnecting');
          supabaseClient?.realtime.connect();
        }
      },
    },
  });
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabaseClient) {
    supabaseClient = createSupabaseClient();
  }
  return supabaseClient;
}
