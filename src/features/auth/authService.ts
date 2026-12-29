import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { markQueue } from '../../lib/offline/markQueue';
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
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  return (
    message.includes('email not confirmed') ||
    message.includes('email_not_confirmed')
  );
}

export function getAuthErrorMessage(
  error: unknown,
  action: 'email' | 'google' | 'anonymous' | 'session',
): string {
  const message =
    error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('already registered')) {
    return 'Este e-mail já está cadastrado. Entre com sua senha.';
  }
  if (
    message.includes('password') &&
    (message.includes('characters') || message.includes('weak'))
  ) {
    return 'A senha é muito curta. Use uma senha mais longa.';
  }
  if (message.includes('email not confirmed')) {
    return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  }
  if (message.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (
    message.includes('provider is not enabled') ||
    message.includes('unsupported provider') ||
    (action === 'anonymous' &&
      message.includes('anonymous') &&
      message.includes('disabled')) ||
    (action === 'google' &&
      message.includes('google') &&
      message.includes('disabled'))
  ) {
    return action === 'google'
      ? 'O login com Google ainda não está habilitado neste projeto.'
      : 'O login anônimo está desabilitado neste projeto.';
  }
  if (message.includes('cancel')) {
    return 'O login foi cancelado. Você pode tentar novamente.';
  }
  if (error instanceof TypeError || message.includes('fetch')) {
    return 'Não foi possível conectar. Verifique a internet e tente novamente.';
  }
  if (action === 'session') {
    return 'Não foi possível recuperar sua sessão. Tente recarregar a página.';
  }
  return 'Não foi possível concluir o login. Verifique os dados e tente novamente.';
}
