/**
 * Build lean public/pptx-studio-pack for deploy: templates/*.json + index with bgUrl.
 *
 *   node scripts/build-pptx-public-pack.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'data/pptx-studio-pack');
const OUT = path.join(ROOT, 'public/pptx-studio-pack');
const OUT_TPL = path.join(OUT, 'templates');
const OUT_IMG = path.join(OUT, 'images');

function largestBgLayer(layers) {
  let best = null;
  let bestArea = 0;
  for (const l of layers) {
    if (!l?.imageUrl || typeof l.imageUrl !== 'string') continue;
    const w = Number(l.width) || 0;
    const h = Number(l.height) || 0;
    const area = w * h;
    if (area > bestArea) {
      bestArea = area;
      best = l;
    }
  }
  return best;
}

function leanPreviewLayers(layers, w, h) {
  return layers
    .filter((l) => l && (l.text || l.bgColor))
    .slice(0, 40)
    .map((l) => ({
      type: l.type,
      text: l.text,
      x: l.x,
      y: l.y,
      width: l.width,
      height: l.height,
      fontSize: l.fontSize,
      fontColor: l.fontColor,
      bgColor: l.bgColor,
      isBold: l.isBold,
      isItalic: l.isItalic,
      textAlign: l.textAlign,
      opacity: l.opacity,
    }));
}

function main() {
  const indexPath = path.join(SRC, 'index.json');
  if (!fs.existsSync(indexPath)) {
    console.error('Run import first: data/pptx-studio-pack/index.json missing');
    process.exit(1);
  }
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  fs.mkdirSync(OUT_TPL, { recursive: true });
  fs.mkdirSync(OUT_IMG, { recursive: true });

  const items = [];
  for (const item of index.items || []) {
    const srcFile = path.join(SRC, item.file || `${item.packKey}.json`);
    if (!fs.existsSync(srcFile)) {
      console.warn('SKIP missing', item.packKey);
      continue;
    }
    const pack = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
    const layers = Array.isArray(pack.layers) ? pack.layers : [];
    const tplName = `${item.packKey}.json`;
    fs.writeFileSync(path.join(OUT_TPL, tplName), JSON.stringify(pack));

    const bg = largestBgLayer(layers);
    let bgUrl;
    if (bg?.imageUrl?.startsWith('data:image/')) {
      const mime = bg.imageUrl.match(/^data:(image\/[^;]+);/)?.[1] || 'image/png';
      const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
      const b64 = bg.imageUrl.split(',')[1];
      if (b64) {
        // ASCII-only filenames — Hostinger FTP + browsers mishandle Arabic basenames (404 / wrong file).
        const imgName = `pack-bg-${String(items.length + 1).padStart(2, '0')}.${ext}`;
        fs.writeFileSync(path.join(OUT_IMG, imgName), Buffer.from(b64, 'base64'));
        bgUrl = `/pptx-studio-pack/images/${imgName}`;
      }
    }

    items.push({
      packKey: item.packKey,
      nameEn: item.nameEn || pack.nameEn,
      nameAr: item.nameAr || pack.nameAr,
      width: pack.width || item.width,
      height: pack.height || item.height,
      category: pack.category || item.category,
      layerCount: layers.length,
      file: `templates/${tplName}`,
      bgUrl,
      previewLayers: leanPreviewLayers(layers, pack.width, pack.height),
    });
    console.log(`OK ${item.packKey} · ${layers.length} layers`);
  }

  fs.writeFileSync(
    path.join(OUT, 'index.json'),
    JSON.stringify({ version: 2, packKeys: items.map((i) => i.packKey), items }, null, 2),
  );
  console.log(`\nPublic pack → ${OUT} (${items.length} templates)`);
}

main();