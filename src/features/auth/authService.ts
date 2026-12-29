import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { markQueue } from '../../lib/offline/markQueue';
import { mapError } from '../../lib/errors/mapError';
import { getSafeRedirect } from './redirect';

export async function signUp(
  email: string,
  password: string,
  nickname: string,
): Promise<Session | null> {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { nickname: nickname.trim() },
    },
  });

  if (error) throw error;
  return data.session;
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<Session> {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw error;
  return data.session;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const redirectTo = new URL('/reset-password', window.location.origin).toString();
  const { error } = await getSupabaseClient().auth.resetPasswordForEmail(
    email.trim(),
    { redirectTo },
  );

  if (error) throw error;
}

export async function resendConfirmationEmail(email: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.resend({
    type: 'signup',
    email: email.trim(),
  });

  if (error) throw error;
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.updateUser({ password });
  if (error) throw error;
}

export async function signInWithGoogle(nextPath: string): Promise<void> {
  const destination = getSafeRedirect(nextPath, '/profile');
  const redirectTo = new URL('/login', window.location.origin);
  redirectTo.searchParams.set('next', destination);

  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirectTo.toString() },
  });

  if (error) throw error;
}

export async function signInAnonymously(): Promise<Session | null> {
  const { data, error } =
    await getSupabaseClient().auth.signInAnonymously();

  if (error) throw error;
  return data.session;
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
  markQueue.clearAll();
}

export function isEmailConfirmationPending(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }
  return error.code === 'email_not_confirmed';
}

export function getAuthErrorMessage(
  error: unknown,
  action: 'email' | 'google' | 'anonymous' | 'session',
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error &&
    typeof error.code === 'string'
      ? error.code.toLowerCase()
      : '';

  if (code === 'user_already_exists' || code === 'email_exists') {
    return 'Este e-mail já está cadastrado. Entre com sua senha.';
  }
  if (code === 'weak_password') {
    return 'A senha é muito curta. Use uma senha mais longa.';
  }
  if (code === 'email_not_confirmed') {
    return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  }
  if (code === 'invalid_credentials') {
    return 'E-mail ou senha incorretos.';
  }
  if (
    code === 'provider_disabled' ||
    code === 'anonymous_provider_disabled' ||
    code === 'unsupported_provider'
  ) {
    return action === 'google'
      ? 'O login com Google ainda não está habilitado neste projeto.'
      : 'O login anônimo está desabilitado neste projeto.';
  }
  const mapped = mapError(error);
  if (mapped.tipo !== 'desconhecido') return mapped.mensagem;
  return action === 'session'
    ? 'Não foi possível recuperar sua sessão. Tente recarregar a página.'
    : 'Não foi possível concluir o login. Verifique os dados e tente novamente.';
}
