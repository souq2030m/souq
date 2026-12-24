/**
 * Client-side edge-connected flood-fill background remover (0 AI credits).
 * Samples all 4 image corners and removes only edge-connected background pixels
 * with soft alpha feathering, preserving white labels/highlights inside the product.
 */
export async function floodFillBgRemovePreview(src: string, tolerance: number): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = src;
  });

  const maxDim = 1200;
  const natW = img.naturalWidth || 800;
  const natH = img.naturalHeight || 800;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample 4 corners as background reference colors
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ].map((idx) => [d[idx], d[idx + 1], d[idx + 2]] as const);

  const threshold = Math.max(12, Math.round(tolerance * 2.15));
  const feather = threshold + 26;

  const minColorDist = (idx: number): number => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    let best = 999;
    for (let k = 0; k < corners.length; k += 1) {
      const dr = r - corners[k][0];
      const dg = g - corners[k][1];
      const db = b - corners[k][2];
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < best) best = dist;
    }
    return best;
  };

  // BFS flood-fill starting from all border pixels matching corner background
  const total = w * h;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (minColorDist(p * 4) <= threshold) {
      removed[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x += 1) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (qHead < qTail) {
    const p = queue[qHead++];
    const x = p % w;
    const y = (p - x) / w;
    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ];
    for (let i = 0; i < 4; i += 1) {
      const np = neighbors[i];
      if (np < 0 || visited[np]) continue;
      visited[np] = 1;
      const dist = minColorDist(np * 4);
      if (dist <= threshold) {
        removed[np] = 1;
        queue[qTail++] = np;
      } else if (dist <= feather) {
        // Soft edge feathering
        const alphaRatio = (dist - threshold) / Math.max(1, feather - threshold);
        d[np * 4 + 3] = Math.round(d[np * 4 + 3] * alphaRatio);
      }
    }
  }

  for (let p = 0; p < total; p += 1) {
    if (removed[p]) d[p * 4 + 3] = 0;
  }

  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}
