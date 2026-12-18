/**
 * Real Excel / CSV downloads for Souq Platform dashboards.
 * - Excel: Office Open XML (.xlsx) with real columns, teal header, freeze, RTL.
 * - CSV: UTF-8 BOM + comma (Excel / Sheets / re-import). Import also accepts old UTF-16 `;` files.
 */
import JSZip from 'jszip';

function escapeXml(v: string): string {
  return v
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Long digit strings Excel would show as 9.665E+11 */
function looksLikePhoneOrId(text: string): boolean {
  const digits = text.replace(/[\s\-()+]/g, '');
  return /^\d{9,}$/.test(digits);
}

function looksLikePlainNumber(text: string): boolean {
  const t = text.trim().replace(/,/g, '');
  if (!t || looksLikePhoneOrId(t)) return false;
  return /^-?\d+(\.\d+)?$/.test(t);
}

function cellWidthChars(text: string): number {
  let w = 0;
  for (const ch of text) {
    w += /[\u0600-\u06FF]/.test(ch) ? 1.6 : 1;
  }
  return w;
}

function colWidthPoints(maxChars: number): number {
  return Math.min(64, Math.max(14, Math.ceil(maxChars * 1.2) + 8));
}

function colLetter(index0: number): string {
  let n = index0 + 1;
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s || 'A';
}

export type SpreadsheetDownloadOptions = {
  /** Right-to-left sheet (Arabic locale) */
  rtl?: boolean;
  /** 0-based column indexes forced as text (phones, order #, references) */
  textColumnIndexes?: number[];
  /** 0-based column indexes as real numbers (Amount / Fee / Net) — no green triangle */
  numberColumnIndexes?: number[];
  /** Header row height (default 32) */
  headerHeight?: number;
};

const BORDER_BLOCK = `<Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>`;

/**
 * SpreadsheetML workbook (fallback only). Primary download is real .xlsx.
 */
export function buildXlsxXml(
  sheetName: string,
  rows: string[][],
  options: SpreadsheetDownloadOptions = {},
): string {
  const safeName = escapeXml((sheetName || 'Sheet1').slice(0, 31) || 'Sheet1');
  if (!rows.length) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Worksheet ss:Name="${safeName}"><Table/></Worksheet>
</Workbook>`;
  }

  const colCount = Math.max(...rows.map((r) => r.length), 0);
  const textCols = new Set(options.textColumnIndexes || []);
  const numberCols = new Set(options.numberColumnIndexes || []);

  for (let ci = 0; ci < colCount; ci++) {
    if (numberCols.has(ci)) continue;
    for (let ri = 1; ri < rows.length; ri++) {
      const v = String(rows[ri]?.[ci] ?? '');
      if (looksLikePhoneOrId(v)) {
        textCols.add(ci);
        break;
      }
    }
  }

  const maxLens: number[] = Array.from({ length: colCount }, () => 10);
  for (const row of rows) {
    for (let ci = 0; ci < colCount; ci++) {
      const len = cellWidthChars(String(row[ci] ?? ''));
      if (len > maxLens[ci]) maxLens[ci] = len;
    }
  }

  const columnXml = maxLens
    .map((chars, i) => `<Column ss:Index="${i + 1}" ss:AutoFitWidth="0" ss:Width="${colWidthPoints(chars)}"/>`)
    .join('');

  const headerH = Math.max(28, Math.min(48, Number(options.headerHeight) || 34));
  const rowXml = rows
    .map((cells, ri) => {
      const isHeader = ri === 0;
      const isAlt = !isHeader && ri % 2 === 0;
      const cellXml = Array.from({ length: colCount }, (_, ci) => {
        const raw = String(cells[ci] ?? '');
        if (isHeader) {
          return `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(raw)}</Data></Cell>`;
        }

        const asNumber = numberCols.has(ci) && looksLikePlainNumber(raw);
        if (asNumber) {
          const num = Number(raw.trim().replace(/,/g, ''));
          const styleId = isAlt ? 'MoneyAlt' : 'Money';
          return `<Cell ss:StyleID="${styleId}"><Data ss:Type="Number">${Number.isFinite(num) ? num : 0}</Data></Cell>`;
        }

        const forceText = textCols.has(ci) || looksLikePhoneOrId(raw);
        const display = forceText && looksLikePhoneOrId(raw) ? `\t${raw}` : raw;
        let styleId = 'Data';
        if (forceText && isAlt) styleId = 'TextAlt';
        else if (forceText) styleId = 'Text';
        else if (isAlt) styleId = 'Alt';
        return `<Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(display)}</Data></Cell>`;
      }).join('');
      return `<Row ss:AutoFitHeight="0" ss:Height="${isHeader ? headerH : 22}">${cellXml}</Row>`;
    })
    .join('');

  const rtlBlock = options.rtl ? '\n   <DisplayRightToLeft/>' : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center" ss:WrapText="0"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#115E59"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#115E59"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#115E59"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#115E59"/>
   </Borders>
  </Style>
  <Style ss:ID="Data">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="0"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
  <Style ss:ID="Alt">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="0"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <Interior ss:Color="#F0FDFA" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
  <Style ss:ID="Text">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="0"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <NumberFormat ss:Format="@"/>
   <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
  <Style ss:ID="TextAlt">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="0"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <NumberFormat ss:Format="@"/>
   <Interior ss:Color="#F0FDFA" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
  <Style ss:ID="Money">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <NumberFormat ss:Format="#,##0.00"/>
   <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
  <Style ss:ID="MoneyAlt">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Tahoma" ss:Size="11" ss:Color="#0F172A"/>
   <NumberFormat ss:Format="#,##0.00"/>
   <Interior ss:Color="#F0FDFA" ss:Pattern="Solid"/>
   ${BORDER_BLOCK}
  </Style>
 </Styles>
 <Worksheet ss:Name="${safeName}">
  <Table ss:ExpandedColumnCount="${colCount}" ss:ExpandedRowCount="${rows.length}" ss:DefaultRowHeight="22">${columnXml}${rowXml}</Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <FreezePanes/>
   <FrozenNoSplit/>
   <SplitHorizontal>1</SplitHorizontal>
   <TopRowBottomPane>1</TopRowBottomPane>
   <ActivePane>2</ActivePane>${rtlBlock}
  </WorksheetOptions>
 </Worksheet>
</Workbook>`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sheetColMeta(rows: string[][], options: SpreadsheetDownloadOptions) {
  const colCount = Math.max(...rows.map((r) => r.length), 0);
  const textCols = new Set(options.textColumnIndexes || []);
  const numberCols = new Set(options.numberColumnIndexes || []);
  for (let ci = 0; ci < colCount; ci++) {
    if (numberCols.has(ci)) continue;
    for (let ri = 1; ri < rows.length; ri++) {
      if (looksLikePhoneOrId(String(rows[ri]?.[ci] ?? ''))) {
        textCols.add(ci);
        break;
      }
    }
  }
  const maxLens: number[] = Array.from({ length: colCount }, () => 10);
  for (const row of rows) {
    for (let ci = 0; ci < colCount; ci++) {
      const len = cellWidthChars(String(row[ci] ?? ''));
      if (len > maxLens[ci]) maxLens[ci] = len;
    }
  }
  return { colCount, textCols, numberCols, maxLens };
}

/** Real .xlsx blob Excel opens as separate columns (locale-proof). */
export async function buildXlsxBlob(
  sheetName: string,
  rows: string[][],
  options: SpreadsheetDownloadOptions = {},
): Promise<Blob> {
  const safeName = (sheetName || 'Sheet1').slice(0, 31) || 'Sheet1';
  const table = rows.length ? rows : [['']];
  const { colCount, textCols, numberCols, maxLens } = sheetColMeta(table, options);
  const headerH = Math.max(28, Math.min(48, Number(options.headerHeight) || 34));
  const rtl = options.rtl ? ' rightToLeft="1"' : '';

  const colsXml = maxLens
    .map((chars, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(12, colWidthPoints(chars) / 6).toFixed(2)}" customWidth="1"/>`)
    .join('');

  const sheetRows = table
    .map((cells, ri) => {
      const r = ri + 1;
      const ht = ri === 0 ? ` ht="${headerH}" customHeight="1"` : '';
      const cellXml = Array.from({ length: colCount }, (_, ci) => {
        const ref = `${colLetter(ci)}${r}`;
        const raw = String(cells[ci] ?? '');
        if (ri === 0) {
          return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${escapeXml(raw)}</t></is></c>`;
        }
        const asNumber = numberCols.has(ci) && looksLikePlainNumber(raw);
        if (asNumber) {
          const num = Number(raw.trim().replace(/,/g, ''));
          return `<c r="${ref}" s="3"><v>${Number.isFinite(num) ? num : 0}</v></c>`;
        }
        const forceText = textCols.has(ci) || looksLikePhoneOrId(raw);
        const style = forceText ? 2 : ri % 2 === 0 ? 4 : 0;
        return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${escapeXml(raw)}</t></is></c>`;
      }).join('');
      return `<row r="${r}"${ht}>${cellXml}</row>`;
    })
    .join('');

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${escapeXml(safeName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="3">
<font><sz val="11"/><color rgb="FF0F172A"/><name val="Tahoma"/></font>
<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font>
<font><sz val="11"/><color rgb="FF0F172A"/><name val="Tahoma"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor rgb="FF0F766E"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/><bgColor rgb="FFF0FDFA"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border>
<left style="thin"><color rgb="FFE2E8F0"/></left>
<right style="thin"><color rgb="FFE2E8F0"/></right>
<top style="thin"><color rgb="FFE2E8F0"/></top>
<bottom style="thin"><color rgb="FFE2E8F0"/></bottom>
<diagonal/>
</border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>
</cellXfs>
</styleSheet>`,
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"${rtl}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${colsXml}</cols>
<sheetData>${sheetRows}</sheetData>
</worksheet>`,
  );

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    compression: 'DEFLATE',
  });
}

/**
 * Download a real Excel workbook (.xlsx) with split columns.
 */
export function downloadXlsx(
  filename: string,
  sheetName: string,
  rows: string[][],
  options: SpreadsheetDownloadOptions = {},
): void {
  if (!rows.length) return;
  const base = String(filename || 'export')
    .replace(/\.xlsx$/i, '')
    .replace(/\.xls$/i, '')
    .replace(/\.csv$/i, '');
  void buildXlsxBlob(sheetName, rows, options)
    .then((blob) => triggerDownload(blob, `${base}.xlsx`))
    .catch(() => {
      const xml = buildXlsxXml(sheetName, rows, options);
      const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      triggerDownload(blob, `${base}.xls`);
    });
}

/** Escape one CSV cell; always quote so Arabic commas / phones stay intact. */
export function escapeCsvCell(cell: unknown): string {
  const s = String(cell ?? '');
  if (looksLikePhoneOrId(s)) {
    return `"=""${s.replace(/"/g, '""')}"""`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Download CSV Excel / Sheets can open with real columns.
 * UTF-8 BOM + comma — import parser still reads old UTF-16 `;` files.
 */
export function downloadCsv(filename: string, rows: string[][]): void {
  if (!rows.length) return;
  const body = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF', `${body}\r\n`], { type: 'text/csv;charset=utf-8;' });
  const name = String(filename || 'export.csv');
  triggerDownload(blob, name.toLowerCase().endsWith('.csv') ? name : `${name}.csv`);
}

/**
 * Download real Excel (.xlsx) + CSV pair (staggered so browsers don't block the 2nd file).
 */
export function downloadSpreadsheetBundle(
  filenameBase: string,
  sheetName: string,
  rows: string[][],
  options: SpreadsheetDownloadOptions & { csvDelayMs?: number } = {},
): void {
  if (!rows.length) return;
  const base = String(filenameBase || 'export').replace(/\.(xlsx|xls|csv)$/i, '');
  downloadXlsx(base, sheetName, rows, options);
  const delay = Math.max(250, Number(options.csvDelayMs) || 450);
  window.setTimeout(() => {
    downloadCsv(`${base}.csv`, rows);
  }, delay);
}
