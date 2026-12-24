export function getSafeRedirect(
  value: string | null | undefined,
  fallback = '/profile',
): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return fallback;
  }
  if (
    value.includes('\\') ||
    [...value].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return fallback;
  }

  try {
    const url = new URL(value, 'https://internal.invalid');
    if (url.origin !== 'https://internal.invalid') return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function getCurrentInternalPath(): string {
  return getSafeRedirect(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
    '/',
  );
}
