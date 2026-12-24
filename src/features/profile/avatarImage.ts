export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_SIZE = 512;

const ALLOWED_AVATAR_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function validateAvatarFile(file: File): void {
  if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
    throw new Error('Escolha uma imagem PNG, JPEG ou WebP. HEIC não é compatível.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('A imagem deve ter no máximo 2 MB.');
  }
}

export async function resizeAvatar(file: File): Promise<File> {
  validateAvatarFile(file);

  if (typeof createImageBitmap !== 'function') {
    throw new Error('Este navegador não consegue processar a imagem. Tente PNG ou JPEG.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
  } catch {
    throw new Error(
      'Não foi possível abrir esta imagem. Use um arquivo PNG, JPEG ou WebP válido; HEIC não é compatível.',
    );
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Não foi possível preparar a imagem neste navegador.');
    }

    const cropSize = Math.min(bitmap.width, bitmap.height);
    const sourceX = (bitmap.width - cropSize) / 2;
    const sourceY = (bitmap.height - cropSize) / 2;
    context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      cropSize,
      cropSize,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );

    const jpeg = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Não foi possível converter a imagem para JPEG.'));
        },
        'image/jpeg',
        0.88,
      );
    });

    return new File([jpeg], 'avatar.jpg', {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}
