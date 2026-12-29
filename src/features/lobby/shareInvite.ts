export type InviteShareResult = 'shared' | 'cancelled' | 'unavailable';

export interface InviteShareApi {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data?: ShareData) => boolean;
}

export function getInviteShareData(
  roomCode: string,
  inviteUrl: string,
  pngFile: File | null,
  api: InviteShareApi,
): ShareData {
  const data: ShareData = {
    title: `Convite para o bingo ${roomCode}`,
    text: `Entre na minha sala de bingo usando o código ${roomCode}.`,
    url: inviteUrl,
  };
  if (!pngFile || !api.canShare) return data;

  const fileData: ShareData = { ...data, files: [pngFile] };
  try {
    return api.canShare(fileData) ? fileData : data;
  } catch {
    return data;
  }
}

export async function shareInvite(
  roomCode: string,
  inviteUrl: string,
  pngFile: File | null,
  api: InviteShareApi,
): Promise<InviteShareResult> {
  if (!api.share) return 'unavailable';
  try {
    await api.share(getInviteShareData(roomCode, inviteUrl, pngFile, api));
    return 'shared';
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    return 'unavailable';
  }
}

export function createInvitePngFile(blob: Blob, roomCode: string): File | null {
  try {
    return new File([blob], `convite-bingo-${roomCode}.png`, {
      type: 'image/png',
    });
  } catch {
    return null;
  }
}
