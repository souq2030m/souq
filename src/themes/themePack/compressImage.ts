
/** Re-encodes an image as WebP (JPEG where unsupported), at most 1920 px and about 300 KB. */
export async function compressImage(input: Blob, maxSide = 1920): Promise<Blob> {
  const target = (maxSide > 1200 ? 300 : 150) * 1024;
  const bmp = await createImageBitmap(input);
  let scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  let out: Blob | null = null;
  try {
    for (let round = 0; round < 4; round++, scale *= 0.8) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      for (const q of [0.82, 0.7, 0.58]) {
        const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, q));
        out = await encode('image/webp');
        if (out && out.type !== 'image/webp') out = await encode('image/jpeg');
        if (out && out.size <= target) return out;
      }
    }
  } finally {
    bmp.close();
  }
  if (!out) throw new Error('encode failed');
  return out;
}

export const toBase64 = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(',')[1]);
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
