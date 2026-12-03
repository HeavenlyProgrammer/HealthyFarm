export function fitWithin(w: number, h: number, maxSide: number): { w: number; h: number } {
  if (w <= maxSide && h <= maxSide) {
    return { w, h };
  }
  if (w >= h) {
    const ratio = maxSide / w;
    return { w: maxSide, h: Math.max(1, Math.round(h * ratio)) };
  }
  const ratio = maxSide / h;
  return { w: Math.max(1, Math.round(w * ratio)), h: maxSide };
}

export async function compressImage(
  file: File,
  opts: { maxSide?: number; quality?: number } = {},
): Promise<Blob> {
  const maxSide = opts.maxSide ?? 1280;
  const quality = opts.quality ?? 0.8;

  if (typeof createImageBitmap !== 'function' && typeof Image === 'undefined') {
    return file;
  }

  return new Promise<Blob>((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      const { w, h } = fitWithin(img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        'image/jpeg',
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}
