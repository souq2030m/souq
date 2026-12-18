import JSZip from 'jszip';
import type { Product, ProductOptionDefinition } from '../types';

export const IMPORT_FIELDS = [
  'name',
  'nameAr',
  'sku',
  'category',
  'price',
  'stock',
  'description',
  'image',
  'variants',
  'brand',
  'status',
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABELS: Record<ImportField, { en: string; ar: string; required: boolean }> = {
  name: { en: 'Product Name', ar: 'اسم المنتج', required: true },
  nameAr: { en: 'Product Name (AR)', ar: 'اسم المنتج عربي', required: false },
  sku: { en: 'Product SKU', ar: 'رمز المنتج', required: true },
  category: { en: 'Category', ar: 'التصنيف', required: true },
  price: { en: 'Price', ar: 'السعر', required: true },
  stock: { en: 'Quantity', ar: 'الكمية', required: false },
  description: { en: 'Description', ar: 'الوصف', required: false },
  image: { en: 'Image URL', ar: 'رابط الصورة', required: false },
  variants: { en: 'Variants (Size/Color)', ar: 'التنويعات (مقاس/لون)', required: false },
  brand: { en: 'Brand', ar: 'العلامة', required: false },
  status: { en: 'Status', ar: 'الحالة', required: false },
};

const HEADER_ALIASES: Record<string, ImportField> = {
  name: 'name',
  productname: 'name',
  title: 'name',
  nameen: 'name',
  namear: 'nameAr',
  productnamear: 'nameAr',
  sku: 'sku',
  productsku: 'sku',
  category: 'category',
  price: 'price',
  stock: 'stock',
  quantity: 'stock',
  qty: 'stock',
  description: 'description',
  image: 'image',
  imageurl: 'image',
  variants: 'variants',
  variantssizecolor: 'variants',
  sizecolor: 'variants',
  brand: 'brand',
  status: 'status',
};

export type ColumnMap = Partial<Record<ImportField, number>>;

export type ImportRow = {
  rowNumber: number;
  name: string;
  nameAr: string;
  sku: string;
  category: string;
  price: number | null;
  stock: number;
  description: string;
  image: string;
  variants: string;
  brand: string;
  status: string;
  raw: string[];
};

export type RowAction = 'add' | 'update' | 'review' | 'error';

export type ValidatedRow = ImportRow & {
  action: RowAction;
  existingId?: string;
  existingName?: string;
  existingPrice?: number;
  errors: string[];
  warnings: string[];
  duplicateOf?: number;
  selected: boolean;
  aiNote?: string;
  aiFix?: Partial<Pick<ImportRow, 'name' | 'nameAr' | 'category' | 'description' | 'sku'>>;
};

export function normalizeHeader(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-./()]+/g, '');
}

export function detectColumnMap(headers: string[]): ColumnMap {
  const aliases: Record<string, ImportField> = { ...HEADER_ALIASES };
  for (const field of IMPORT_FIELDS) {
    aliases[normalizeHeader(IMPORT_FIELD_LABELS[field].en)] = field;
    aliases[normalizeHeader(IMPORT_FIELD_LABELS[field].ar)] = field;
  }
  const map: ColumnMap = {};
  headers.forEach((h, idx) => {
    const field = aliases[normalizeHeader(h)];
    if (field && map[field] == null) map[field] = idx;
  });
  return map;
}

export function missingRequiredMaps(map: ColumnMap): ImportField[] {
  return (['name', 'sku', 'category', 'price'] as ImportField[]).filter((f) => map[f] == null);
}

function detectDelimiter(headerLine: string): string {
  let inQ = false;
  let commas = 0;
  let semis = 0;
  let tabs = 0;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQ = !inQ;
      continue;
    }
    if (inQ) continue;
    if (ch === ',') commas += 1;
    else if (ch === ';') semis += 1;
    else if (ch === '\t') tabs += 1;
  }
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
  if (semis >= commas) return ';';
  return ',';
}

export function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let insideQuote = false;
  let entry = '';
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (insideQuote && line[i + 1] === '"') {
        entry += '"';
        i += 1;
      } else {
        insideQuote = !insideQuote;
      }
    } else if (char === delimiter && !insideQuote) {
      cells.push(entry.trim());
      entry = '';
    } else {
      entry += char;
    }
  }
  cells.push(entry.trim());
  return cells;
}

export function decodeSheetBytes(buf: ArrayBuffer): string {
  const u8 = new Uint8Array(buf);
  if (u8.length >= 2 && u8[0] === 0xff && u8[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(u8.subarray(2));
  }
  if (u8.length >= 2 && u8[0] === 0xfe && u8[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(u8.subarray(2));
  }
  let zeros = 0;
  const sample = Math.min(u8.length, 240);
  for (let i = 1; i < sample; i += 2) {
    if (u8[i] === 0) zeros += 1;
  }
  if (sample > 24 && zeros > sample / 5) {
    return new TextDecoder('utf-16le').decode(u8);
  }
  let text = new TextDecoder('utf-8').decode(u8);
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return text;
}

function joinedCellLooksLikeSheetRow(cell: string): boolean {
  const t = String(cell || '');
  const semis = (t.match(/;/g) || []).length;
  const commas = (t.match(/,/g) || []).length;
  return semis >= 2 || commas >= 2;
}

/** Recover Excel files that dumped a whole CSV row into one or two cells. */
export function recoverMashedSheet(sheet: { headers: string[]; rows: string[][] }): { headers: string[]; rows: string[][] } {
  const splitRow = (row: string[]): string[] => {
    if (!row.length) return row;
    if (row.length === 1 && joinedCellLooksLikeSheetRow(row[0])) {
      return parseCsvLine(row[0], detectDelimiter(row[0]));
    }
    if (row.length === 2 && joinedCellLooksLikeSheetRow(row[1])) {
      const rest = row[1].replace(/^[;,\t]/, '');
      const delim = detectDelimiter(row[1].includes(';') || row[1].includes(',') ? row[1] : `${row[0]};${row[1]}`);
      return [row[0], ...parseCsvLine(rest, delim)];
    }
    if (row.length <= 2 && row.some((c) => joinedCellLooksLikeSheetRow(c))) {
      const line = row.filter(Boolean).join(';');
      if (joinedCellLooksLikeSheetRow(line)) return parseCsvLine(line, detectDelimiter(line));
    }
    return row;
  };
  const headers = splitRow(sheet.headers || []);
  const rows = (sheet.rows || []).map(splitRow);
  return { headers, rows };
}

export function parseHtmlTable(html: string): { headers: string[]; rows: string[][] } {
  const rowXml = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const table = rowXml
    .map((row) => {
      const cells = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
      return cells.map((cell) => xmlText(cell));
    })
    .filter((r) => r.some((c) => String(c).trim() !== ''));
  if (!table.length) return { headers: [], rows: [] };
  return { headers: table[0], rows: table.slice(1) };
}

export function parseCsvText(text: string): { headers: string[]; rows: string[][] } {
  let body = String(text || '').replace(/^\uFEFF/, '');
  if (body.charCodeAt(0) === 0xfffe || (body.charCodeAt(0) === 0xfe && body.charCodeAt(1) === 0xff)) {
    body = body.slice(1);
  }
  let lines = body.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines[0] && /^sep\s*=/i.test(lines[0].replace(/^\uFEFF/, ''))) lines = lines.slice(1);
  if (lines.length < 1) return { headers: [], rows: [] };
  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => parseCsvLine(line, delimiter));
  return recoverMashedSheet({ headers, rows });
}

function xmlText(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function parseSpreadsheetMl(xml: string): { headers: string[]; rows: string[][] } {
  const rowXml = xml.match(/<Row[\s\S]*?<\/Row>/gi) || [];
  const table = rowXml.map((row) => {
    const cells = row.match(/<Cell[\s\S]*?<\/Cell>/gi) || [];
    return cells.map((cell) => {
      const data = cell.match(/<Data[^>]*>([\s\S]*?)<\/Data>/i);
      return data ? xmlText(data[1]) : '';
    });
  });
  if (!table.length) return { headers: [], rows: [] };
  return recoverMashedSheet({ headers: table[0], rows: table.slice(1) });
}

function colIndexFromRef(ref: string): number {
  const letters = (ref.match(/^[A-Z]+/i) || ['A'])[0].toUpperCase();
  let n = 0;
  for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
  return Math.max(0, n - 1);
}

export async function parseXlsxBuffer(buf: ArrayBuffer): Promise<{ headers: string[]; rows: string[][] }> {
  const zip = await JSZip.loadAsync(buf);
  const sharedXml = (await zip.file('xl/sharedStrings.xml')?.async('string')) || '';
  const shared: string[] = [];
  const si = sharedXml.match(/<si[\s\S]*?<\/si>/gi) || [];
  for (const block of si) {
    const texts = block.match(/<t[^>]*>([\s\S]*?)<\/t>/gi) || [];
    shared.push(texts.map((t) => xmlText(t)).join(''));
  }
  const sheetName =
    Object.keys(zip.files).find((n) => /^xl\/worksheets\/sheet1\.xml$/i.test(n)) ||
    Object.keys(zip.files).find((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n));
  const sheetXml = sheetName ? (await zip.file(sheetName)?.async('string')) || '' : '';
  const rowXml = sheetXml.match(/<row[\s\S]*?<\/row>/gi) || [];
  const table: string[][] = [];
  for (const row of rowXml) {
    const cells = row.match(/<c[\s\S]*?<\/c>/gi) || [];
    const out: string[] = [];
    for (const cell of cells) {
      const ref = (cell.match(/\br="([A-Z]+[0-9]+)"/i) || [])[1] || '';
      const idx = ref ? colIndexFromRef(ref) : out.length;
      const type = (cell.match(/\bt="([^"]+)"/) || [])[1] || '';
      const v = (cell.match(/<v[^>]*>([\s\S]*?)<\/v>/i) || [])[1] || '';
      const is = (cell.match(/<is[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/i) || [])[1] || '';
      let value = '';
      if (type === 's') value = shared[Number(v)] || '';
      else if (type === 'inlineStr') value = xmlText(is);
      else value = xmlText(v);
      while (out.length < idx) out.push('');
      out[idx] = value;
    }
    if (out.some((c) => String(c).trim() !== '')) table.push(out);
  }
  if (!table.length) return { headers: [], rows: [] };
  return recoverMashedSheet({ headers: table[0], rows: table.slice(1) });
}

export async function parseImportFile(file: File): Promise<{ headers: string[]; rows: string[][] }> {
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();
  const u8 = new Uint8Array(buf);
  const isZip = u8.length >= 2 && u8[0] === 0x50 && u8[1] === 0x4b;
  if (name.endsWith('.xlsx') || isZip) {
    return parseXlsxBuffer(buf);
  }
  const text = decodeSheetBytes(buf);
  if (name.endsWith('.xls') || text.includes('<Workbook') || text.includes('<ss:Workbook')) {
    return parseSpreadsheetMl(text);
  }
  if (/<table[\s>]/i.test(text) && /<t[dh][\s>]/i.test(text)) {
    return recoverMashedSheet(parseHtmlTable(text));
  }
  return parseCsvText(text);
}

function cell(row: string[], map: ColumnMap, field: ImportField): string {
  const idx = map[field];
  if (idx == null) return '';
  return String(row[idx] ?? '').trim();
}

export function rowsFromSheet(headers: string[], rows: string[][], map?: ColumnMap): ImportRow[] {
  const col = map && Object.keys(map).length ? map : detectColumnMap(headers);
  return rows
    .map((raw, i) => {
      const priceRaw = cell(raw, col, 'price').replace(/[^\d.-]/g, '');
      const price = priceRaw === '' ? null : Number(priceRaw);
      const stockRaw = cell(raw, col, 'stock');
      const stock = stockRaw === '' ? 0 : Number.parseInt(stockRaw, 10);
      return {
        rowNumber: i + 2,
        name: cell(raw, col, 'name'),
        nameAr: cell(raw, col, 'nameAr'),
        sku: cell(raw, col, 'sku'),
        category: cell(raw, col, 'category'),
        price: Number.isFinite(price as number) ? (price as number) : null,
        stock: Number.isFinite(stock) ? stock : 0,
        description: cell(raw, col, 'description'),
        image: cell(raw, col, 'image'),
        variants: cell(raw, col, 'variants'),
        brand: cell(raw, col, 'brand'),
        status: cell(raw, col, 'status'),
        raw,
      };
    })
    .filter((r) => r.name || r.sku || r.category || r.price != null);
}

export function parseVariantOptions(raw: string): ProductOptionDefinition[] {
  const text = String(raw || '').trim();
  if (!text) return [];
  const groups = text.split(/[;]+/).map((g) => g.trim()).filter(Boolean);
  const options: ProductOptionDefinition[] = [];
  for (const group of groups) {
    const m = group.match(/^([^:：]+)[:：](.+)$/);
    if (!m) continue;
    const name = m[1].trim();
    const values = m[2]
      .split(/[,|،]/)
      .map((v) => v.trim())
      .filter(Boolean);
    if (!name || !values.length) continue;
    const isColor = /color|colour|لون/i.test(name);
    options.push({
      id: `imp-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      type: isColor ? 'color' : 'select',
      visible: true,
      values,
    });
  }
  return options;
}

export function validateImportRows(rows: ImportRow[], catalog: Product[]): ValidatedRow[] {
  const bySku = new Map<string, Product>();
  for (const p of catalog) {
    const sku = String(p.sku || '').trim().toLowerCase();
    if (sku) bySku.set(sku, p);
  }
  const seenSku = new Map<string, number>();
  return rows.map((row) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!row.name) errors.push('missing_name');
    if (!row.sku) errors.push('missing_sku');
    if (!row.category) errors.push('missing_category');
    if (row.price == null || row.price < 0) errors.push('missing_price');
    if (row.image && !/^https?:\/\//i.test(row.image) && !row.image.startsWith('/')) {
      warnings.push('invalid_image');
    }
    const skuKey = row.sku.toLowerCase();
    let duplicateOf: number | undefined;
    if (skuKey) {
      if (seenSku.has(skuKey)) duplicateOf = seenSku.get(skuKey);
      else seenSku.set(skuKey, row.rowNumber);
    }
    if (duplicateOf) errors.push('duplicate_sku');
    const existing = skuKey ? bySku.get(skuKey) : undefined;
    let action: RowAction = 'add';
    if (errors.length) action = 'error';
    else if (existing) action = warnings.length ? 'review' : 'update';
    else if (warnings.length) action = 'review';
    return {
      ...row,
      action,
      existingId: existing?.id,
      existingName: existing?.name,
      existingPrice: existing?.price,
      errors,
      warnings,
      duplicateOf,
      selected: action !== 'error',
    };
  });
}

export function importKpis(catalog: Product[], rows: ValidatedRow[]) {
  return {
    total: catalog.length,
    existing: catalog.length,
    add: rows.filter((r) => r.action === 'add').length,
    update: rows.filter((r) => r.action === 'update' || (r.action === 'review' && r.existingId)).length,
    review: rows.filter((r) => r.action === 'review' || r.action === 'error').length,
    valid: rows.filter((r) => r.action !== 'error').length,
    errors: rows.filter((r) => r.action === 'error').length,
    duplicates: rows.filter((r) => r.errors.includes('duplicate_sku')).length,
  };
}

export function templateHeaders(isAr: boolean): string[] {
  return IMPORT_FIELDS.map((f) => (isAr ? IMPORT_FIELD_LABELS[f].ar : IMPORT_FIELD_LABELS[f].en));
}

export function catalogSampleRows(products: Product[], isAr: boolean): string[][] {
  const headers = templateHeaders(isAr);
  const rows = products.slice(0, 25).map((p) => [
    p.name || '',
    p.nameAr || '',
    p.sku || '',
    p.category || '',
    p.price != null ? String(p.price) : '',
    p.stock != null ? String(p.stock) : '',
    p.description || '',
    p.image || '',
    '',
    p.brand || '',
    p.status || '',
  ]);
  return [headers, ...rows];
}

export function errorLabel(code: string, isAr: boolean): string {
  const map: Record<string, { en: string; ar: string }> = {
    missing_name: { en: 'Missing product name', ar: 'اسم المنتج ناقص' },
    missing_sku: { en: 'Missing SKU', ar: 'رمز المنتج ناقص' },
    missing_category: { en: 'Missing category', ar: 'التصنيف ناقص' },
    missing_price: { en: 'Missing or invalid price', ar: 'السعر ناقص أو غير صالح' },
    duplicate_sku: { en: 'Duplicate SKU in file', ar: 'رمز المنتج مكرر في الملف' },
    invalid_image: { en: 'Image URL is not valid', ar: 'رابط الصورة غير صالح' },
  };
  const hit = map[code];
  if (!hit) return code;
  return isAr ? hit.ar : hit.en;
}
