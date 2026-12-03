const MAX_PREVIEW_DATA_URL_LENGTH = 115000;
const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024;

export const MATERIAL_PREVIEW_PATTERN =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function isValidMaterialPreviewUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 120000 &&
    MATERIAL_PREVIEW_PATTERN.test(value)
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image for preview.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Scales and compresses an uploaded photo/diagram into a readable JPEG data URL
 * small enough to store directly in Firestore alongside the study material.
 */
export async function createMaterialImagePreview(file: File): Promise<string | undefined> {
  if (!isImageFile(file) || file.size > MAX_SOURCE_IMAGE_BYTES) {
    return undefined;
  }

  try {
    const img = await loadImage(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return undefined;

    const attempts: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 760, quality: 0.78 },
      { maxDim: 640, quality: 0.72 },
      { maxDim: 520, quality: 0.66 },
      { maxDim: 420, quality: 0.6 },
      { maxDim: 320, quality: 0.55 },
    ];

    for (const { maxDim, quality } of attempts) {
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const width = Math.max(1, Math.round(srcW * scale));
      const height = Math.max(1, Math.round(srcH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_PREVIEW_DATA_URL_LENGTH && isValidMaterialPreviewUrl(dataUrl)) {
        return dataUrl;
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}
