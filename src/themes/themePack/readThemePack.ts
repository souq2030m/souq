import JSZip from 'jszip';
import { validateThemePack, type ThemePack } from './themePackSchema';

const KB = 1024;
const MB = 1024 * KB;
const LIMITS = { zip: 60 * MB, total: 100 * MB, json: 200 * KB, image: 10 * MB, files: 80 };

type PackResult = { pack: ThemePack | null; images: Record<string, Uint8Array>; errors: string[] };
const rejected = (...errors: string[]): PackResult => ({ pack: null, images: {}, errors });

const declaredSize = (file: JSZip.JSZipObject): number =>
  (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;

function isImage(path: string, b: Uint8Array): boolean {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (path.endsWith('.webp')) return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (path.endsWith('.png')) return b[0] === 0x89 && ascii(1, 4) === 'PNG';
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

/** Reads a theme pack ZIP. Only theme.json and the images it references are accepted. */
export async function readThemePack(data: ArrayBuffer | Uint8Array): Promise<PackResult> {
  if (data.byteLength > LIMITS.zip) return rejected('ZIP is larger than 60 MB');
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    return rejected('File is not a valid ZIP');
  }
  const files = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/.test(f.name));
  if (files.length > LIMITS.files) return rejected(`ZIP has more than ${LIMITS.files} files`);
  if (files.reduce((sum, f) => sum + declaredSize(f), 0) > LIMITS.total) return rejected('Unpacked ZIP is larger than 100 MB');

  // Accept theme.json at the root or inside one wrapper folder.
  const manifest = files.find((f) => /^([^/]+\/)?theme\.json$/.test(f.name));
  if (!manifest) {
    const raw = files.some((f) => /(^|\/)(package\.json|index\.html)$/.test(f.name));
    return rejected(raw ? 'This is a raw app export. Ask your AI tool for a Souq theme pack with theme.json' : 'theme.json is missing');
  }
  if (declaredSize(manifest) > LIMITS.json) return rejected('theme.json is larger than 200 KB');
  const root = manifest.name.slice(0, -'theme.json'.length);

  let json: unknown;
  try {
    json = JSON.parse((await manifest.async('string')).replace(/^\uFEFF/, ''));
  } catch {
    return rejected('theme.json is not valid JSON');
  }
  const { pack, errors, images: wanted } = validateThemePack(json);
  if (!pack) return rejected(...errors);

  const byPath = new Map(files.map((f) => [f.name.startsWith(root) ? f.name.slice(root.length) : f.name, f]));
  for (const path of byPath.keys()) {
    if (path !== 'theme.json' && !wanted.includes(path)) errors.push(`${path}: not used by theme.json`);
  }
  const images: Record<string, Uint8Array> = {};
  for (const path of wanted) {
    const file = byPath.get(path);
    if (!file) errors.push(`${path}: missing from ZIP`);
    else if (declaredSize(file) > LIMITS.image) errors.push(`${path}: larger than 10 MB`);
    else {
      const bytes = await file.async('uint8array');
      if (isImage(path, bytes)) images[path] = bytes;
      else errors.push(`${path}: content does not match its image type`);
    }
  }
  return errors.length ? rejected(...errors) : { pack, images, errors };
}
