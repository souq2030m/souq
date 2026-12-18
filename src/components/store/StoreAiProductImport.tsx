import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  Layers,
  Link2,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { fetchProducts, createProduct, updateProduct } from '../../api/tenantApi';
import { downloadSpreadsheetBundle } from '../../utils/exportSpreadsheet';
import type { Product } from '../../types';
import {
  IMPORT_FIELDS,
  IMPORT_FIELD_LABELS,
  catalogSampleRows,
  detectColumnMap,
  errorLabel,
  importKpis,
  missingRequiredMaps,
  parseImportFile,
  parseVariantOptions,
  rowsFromSheet,
  templateHeaders,
  validateImportRows,
  type ColumnMap,
  type ImportField,
  type ValidatedRow,
} from '../../services/productImportEngine';
import {
  analyzeImportWithGemini,
  fetchImportHistory,
  saveImportHistory,
  type ImportHistoryRow,
} from '../../services/productImportApi';

type ViewTab = 'preview' | 'validation' | 'history' | 'map' | 'variants';

const DRAFT_KEY = (storeId: string) => `souq_ai_import_draft_${storeId}`;

export const StoreAiProductImport: React.FC = () => {
  const { activeStore, currentProducts } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const storeId = activeStore.id;
  const fallbackCatalogRef = useRef<Product[]>([]);
  fallbackCatalogRef.current = Array.isArray(currentProducts) ? currentProducts : [];
  const catalogLoadSeq = useRef(0);

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [catalogBusy, setCatalogBusy] = useState(true);
  const [headers, setHeaders] = useState<string[]>([]);
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [columnMap, setColumnMap] = useState<ColumnMap>({});
  const [rows, setRows] = useState<ValidatedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [step, setStep] = useState(1);
  const [view, setView] = useState<ViewTab>('preview');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiModel, setAiModel] = useState('');
  const [aiMessage, setAiMessage] = useState('');
  const [history, setHistory] = useState<ImportHistoryRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, ok: 0, fail: 0, total: 0 });
  const [compareSku, setCompareSku] = useState<string>('');

  const loadCatalog = useCallback(async () => {
    const seq = ++catalogLoadSeq.current;
    setCatalogBusy(true);
    try {
      const list = await fetchProducts(storeId, { all: true });
      if (seq !== catalogLoadSeq.current) return;
      setCatalog(Array.isArray(list) ? list : []);
    } catch {
      if (seq !== catalogLoadSeq.current) return;
      setCatalog(fallbackCatalogRef.current);
    } finally {
      if (seq === catalogLoadSeq.current) setCatalogBusy(false);
    }
  }, [storeId]);

  const loadHistory = useCallback(async () => {
    const list = await fetchImportHistory(storeId);
    setHistory(list);
  }, [storeId]);

  useEffect(() => {
    void loadCatalog();
    void loadHistory();
  }, [loadCatalog, loadHistory]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY(storeId));
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        fileName?: string;
        headers?: string[];
        sheetRows?: string[][];
        columnMap?: ColumnMap;
        step?: number;
      };
      if (draft.headers?.length && draft.sheetRows) {
        setFileName(draft.fileName || '');
        setHeaders(draft.headers);
        setSheetRows(draft.sheetRows);
        setColumnMap(draft.columnMap || detectColumnMap(draft.headers));
        setStep(draft.step || 2);
      }
    } catch {
      /* ignore broken draft */
    }
  }, [storeId]);

  const persistDraft = useCallback(
    (next: { fileName: string; headers: string[]; sheetRows: string[][]; columnMap: ColumnMap; step: number }) => {
      try {
        sessionStorage.setItem(DRAFT_KEY(storeId), JSON.stringify(next));
      } catch {
        /* quota */
      }
    },
    [storeId],
  );

  const revalidate = useCallback(
    (map: ColumnMap, nextHeaders = headers, nextSheet = sheetRows) => {
      const parsed = rowsFromSheet(nextHeaders, nextSheet, map);
      setRows(validateImportRows(parsed, catalog));
    },
    [catalog, headers, sheetRows],
  );

  useEffect(() => {
    if (headers.length && sheetRows.length) revalidate(columnMap);
  }, [catalog]); // eslint-disable-line react-hooks/exhaustive-deps

  const kpis = useMemo(() => importKpis(catalog, rows), [catalog, rows]);
  const needMap = missingRequiredMaps(columnMap).length > 0 && headers.length > 0;

  const applySheet = (name: string, nextHeaders: string[], nextRows: string[][]) => {
    const map = detectColumnMap(nextHeaders);
    setFileName(name);
    setHeaders(nextHeaders);
    setSheetRows(nextRows);
    setColumnMap(map);
    const parsed = rowsFromSheet(nextHeaders, nextRows, map);
    setRows(validateImportRows(parsed, catalog));
    setStep(missingRequiredMaps(map).length ? 2 : 3);
    setView(missingRequiredMaps(map).length ? 'map' : 'preview');
    persistDraft({ fileName: name, headers: nextHeaders, sheetRows: nextRows, columnMap: map, step: 3 });
  };

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parseImportFile(file);
      if (!parsed.headers.length || !parsed.rows.length) {
        toast(isAr ? 'الملف لا يحتوي على صفوف منتجات' : 'The file has no product rows', 'error');
        return;
      }
      applySheet(file.name, parsed.headers, parsed.rows);
      toast(isAr ? 'تم رفع الملف' : 'File uploaded', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر قراءة الملف' : 'Could not read the file', 'error');
    }
  };

  const downloadTemplate = (filled: boolean) => {
    const blank = Array.from({ length: templateHeaders(isAr).length }, () => '');
    const table = filled ? catalogSampleRows(catalog, isAr) : [templateHeaders(isAr), blank, blank];
    if (filled && catalog.length === 0) {
      toast(isAr ? 'لا توجد منتجات في هذا المتجر' : 'This store has no products yet', 'info');
    }
    downloadSpreadsheetBundle(
      filled ? `products-sample-${storeId}` : `products-template-${storeId}`,
      isAr ? 'منتجات' : 'Products',
      table,
      { rtl: isAr, textColumnIndexes: [2], numberColumnIndexes: [4, 5], headerHeight: 36 },
    );
  };

  const downloadErrors = () => {
    const bad = rows.filter((r) => r.errors.length || r.warnings.length);
    if (!bad.length) {
      toast(isAr ? 'لا توجد أخطاء للتصدير' : 'No error rows to export', 'info');
      return;
    }
    const table = [
      isAr
        ? ['الصف', 'الاسم', 'الرمز', 'التصنيف', 'السعر', 'الأخطاء']
        : ['Row', 'Name', 'SKU', 'Category', 'Price', 'Errors'],
      ...bad.map((r) => [
        String(r.rowNumber),
        r.name,
        r.sku,
        r.category,
        r.price == null ? '' : String(r.price),
        [...r.errors, ...r.warnings].map((c) => errorLabel(c, isAr)).join(' | '),
      ]),
    ];
    downloadSpreadsheetBundle(`import-errors-${storeId}`, isAr ? 'أخطاء' : 'Errors', table, {
      rtl: isAr,
      textColumnIndexes: [2],
      numberColumnIndexes: [4],
    });
  };

  const exportUpdated = () => {
    if (!rows.length) {
      toast(isAr ? 'لا توجد بيانات للتصدير' : 'No preview rows to export', 'info');
      return;
    }
    const table = [
      templateHeaders(isAr),
      ...rows.map((r) => [
        r.name,
        r.nameAr,
        r.sku,
        r.category,
        r.price == null ? '' : String(r.price),
        String(r.stock),
        r.description,
        r.image,
        r.variants,
        r.brand,
        r.status,
      ]),
    ];
    downloadSpreadsheetBundle(`import-preview-${storeId}`, isAr ? 'معاينة' : 'Preview', table, {
      rtl: isAr,
      textColumnIndexes: [2],
      numberColumnIndexes: [4, 5],
    });
  };

  const runGemini = async () => {
    const target = rows.filter((r) => r.action === 'error' || r.action === 'review' || r.warnings.length);
    const payload = (target.length ? target : rows).slice(0, 40).map((r) => ({
      row: r.rowNumber,
      name: r.name,
      nameAr: r.nameAr,
      sku: r.sku,
      category: r.category,
      price: r.price,
      errors: r.errors,
      warnings: r.warnings,
    }));
    if (!payload.length) {
      toast(isAr ? 'ارفع ملفاً أولاً' : 'Upload a file first', 'info');
      return;
    }
    setAiBusy(true);
    setAiMessage('');
    try {
      const res = await analyzeImportWithGemini(storeId, isAr ? 'ar' : 'en', payload);
      if (!res.ok) {
        setAiMessage(res.message || (isAr ? 'تعذر تحليل الذكاء الاصطناعي' : 'AI analysis failed'));
        toast(res.message || (isAr ? 'الذكاء الاصطناعي غير متصل' : 'AI is not available'), 'error');
        return;
      }
      setAiModel(res.model || 'gemini');
      setRows((prev) =>
        prev.map((row) => {
          const fix = res.fixes.find((f) => Number(f.row) === row.rowNumber);
          if (!fix) return row;
          return {
            ...row,
            aiNote: fix.note || (fix.issues || []).join(' · '),
            aiFix: {
              name: fix.name || undefined,
              nameAr: fix.nameAr || undefined,
              category: fix.category || undefined,
              description: fix.description || undefined,
              sku: fix.sku || undefined,
            },
          };
        }),
      );
      setStep(4);
      setView('validation');
      toast(isAr ? 'اكتمل تحليل الذكاء الاصطناعي' : 'AI analysis complete', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : isAr ? 'فشل التحليل' : 'Analysis failed';
      setAiMessage(msg);
      toast(msg, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const applyAiFixes = () => {
    setRows((prev) =>
      validateImportRows(
        prev.map((r) => ({
          ...r,
          name: r.aiFix?.name || r.name,
          nameAr: r.aiFix?.nameAr || r.nameAr,
          category: r.aiFix?.category || r.category,
          description: r.aiFix?.description || r.description,
          sku: r.aiFix?.sku || r.sku,
        })),
        catalog,
      ),
    );
    toast(isAr ? 'طُبقت اقتراحات الذكاء الاصطناعي على المعاينة' : 'AI suggestions applied to preview', 'success');
  };

  const confirmImport = async () => {
    const selected = rows.filter((r) => r.selected && r.action !== 'error');
    if (!selected.length) {
      toast(isAr ? 'لا توجد صفوف صالحة للاستيراد' : 'No valid rows selected', 'error');
      return;
    }
    setImporting(true);
    setStep(5);
    setProgress({ done: 0, ok: 0, fail: 0, total: selected.length });
    let ok = 0;
    let fail = 0;
    for (const row of selected) {
      try {
        const options = parseVariantOptions(row.variants);
        const status = String(row.status || 'published').toLowerCase();
        const published = status !== 'draft' && status !== 'archived';
        if (row.existingId) {
          await updateProduct(storeId, row.existingId, {
            name: row.name,
            name_ar: row.nameAr || row.name,
            sku: row.sku,
            category: row.category,
            price: Number(row.price),
            stock: row.stock,
            description: row.description || null,
            image_url: row.image || undefined,
            brand: row.brand || null,
            product_options: options.length ? options : undefined,
            status: published ? 'published' : 'draft',
            is_active: published,
          });
        } else {
          await createProduct(storeId, {
            name: row.name,
            name_ar: row.nameAr || row.name,
            sku: row.sku,
            category: row.category,
            price: Number(row.price),
            stock: row.stock,
            description: row.description || null,
            image_url: row.image || undefined,
            brand: row.brand || null,
            product_options: options.length ? options : undefined,
            status: published ? 'published' : 'draft',
            is_active: published,
            visibility: published ? 'active' : 'draft',
          });
        }
        ok += 1;
      } catch {
        fail += 1;
      }
      setProgress({ done: ok + fail, ok, fail, total: selected.length });
    }
    await saveImportHistory(storeId, {
      file_name: fileName || 'import',
      status: fail ? 'partial' : 'done',
      total_rows: selected.length,
      imported: ok,
      failed: fail,
      summary: { add: kpis.add, update: kpis.update },
    });
    await loadCatalog();
    await loadHistory();
    setImporting(false);
    toast(
      isAr ? `تم الاستيراد: ${ok} نجح · ${fail} فشل` : `Import finished: ${ok} saved · ${fail} failed`,
      fail ? 'error' : 'success',
    );
  };

  const card = 'rounded-2xl border p-3 sm:p-4 min-w-0';
  const surface = { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' };

  return (
    <div className="px-3 sm:px-5 lg:px-6 pb-8 max-w-[1650px] mx-auto w-full min-w-0 space-y-4" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {isAr ? 'حماية البيانات: تشغيل' : 'Data Protection: ON'}
        </span>
        <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'استيراد وتحديث المنتجات من إكسل مع فحص الذكاء الاصطناعي لهذا المتجر فقط'
            : 'Import and update products from Excel with AI checks for this store only'}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        {[
          { id: 'history', icon: History, en: 'Import History', ar: 'سجل الاستيراد', subEn: 'Past operations', subAr: 'العمليات السابقة', onClick: () => setView('history') },
          { id: 'errors', icon: Download, en: 'Error Report', ar: 'تقرير الأخطاء', subEn: 'Download error details', subAr: 'تنزيل تفاصيل الأخطاء', onClick: downloadErrors },
          { id: 'variants', icon: Layers, en: 'Manage Variants', ar: 'إدارة التنويعات', subEn: 'Sizes / Colors', subAr: 'المقاسات / الألوان', onClick: () => setView('variants') },
          { id: 'map', icon: Link2, en: 'Map Columns', ar: 'مطابقة الأعمدة', subEn: 'Match Excel columns', subAr: 'مطابقة أعمدة إكسل', onClick: () => setView('map') },
          { id: 'tpl', icon: FileSpreadsheet, en: 'Download Template', ar: 'تنزيل النموذج', subEn: 'Ready-to-use Excel template', subAr: 'نموذج إكسل جاهز', onClick: () => downloadTemplate(false) },
          { id: 'imp', icon: Upload, en: 'Import Products', ar: 'استيراد المنتجات', subEn: 'Add or update products', subAr: 'إضافة أو تحديث المنتجات', onClick: () => fileRef.current?.click() },
        ].map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={btn.onClick}
            className={`${card} text-start cursor-pointer hover:opacity-90`}
            style={btn.id === 'imp' ? { background: 'var(--portal-cta)', borderColor: 'var(--portal-cta)', color: '#fff' } : surface}
          >
            <btn.icon className="w-4 h-4 mb-1" />
            <div className="text-xs font-black">{isAr ? btn.ar : btn.en}</div>
            <div className="text-[10px] font-semibold opacity-80">{isAr ? btn.subAr : btn.subEn}</div>
          </button>
        ))}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(e) => void onPickFile(e.target.files?.[0])}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <aside className={`xl:col-span-3 ${card} space-y-3`} style={surface}>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <div>
              <div className="text-sm font-black">{isAr ? 'نموذج إكسل' : 'Excel Template'}</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {isAr ? 'نزّل النموذج واملأ بيانات منتجات هذا المتجر' : 'Download the template and fill this store’s product data'}
              </div>
            </div>
          </div>
          <button type="button" className="unity-btn-primary w-full py-2 rounded-xl text-xs font-bold" onClick={() => downloadTemplate(false)}>
            {isAr ? 'تنزيل نموذج المنتجات' : 'Download Product Template'}
          </button>
          <div className="text-xs font-black">{isAr ? 'أعمدة النموذج' : 'Template Columns'}</div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr style={{ color: 'var(--muted)' }}>
                  <th className="text-start py-1">{isAr ? 'العمود' : 'Column'}</th>
                  <th className="text-start py-1">{isAr ? 'النوع' : 'Type'}</th>
                </tr>
              </thead>
              <tbody>
                {IMPORT_FIELDS.map((f) => (
                  <tr key={f} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-1.5 font-semibold">
                      {isAr ? IMPORT_FIELD_LABELS[f].ar : IMPORT_FIELD_LABELS[f].en}
                      {IMPORT_FIELD_LABELS[f].required ? ' *' : ''}
                    </td>
                    <td className="py-1.5">
                      <span
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                        style={{
                          background: IMPORT_FIELD_LABELS[f].required
                            ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
                            : 'var(--bg)',
                          color: IMPORT_FIELD_LABELS[f].required ? 'var(--accent)' : 'var(--muted)',
                        }}
                      >
                        {IMPORT_FIELD_LABELS[f].required ? (isAr ? 'مطلوب' : 'Required') : isAr ? 'اختياري' : 'Optional'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="w-full py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
            onClick={() => downloadTemplate(true)}
          >
            {isAr ? 'نموذج معبأ من كتالوج هذا المتجر' : 'Sample filled from this store catalog'}
          </button>
        </aside>

        <section className="xl:col-span-9 space-y-4 min-w-0">
          <div className={`${card}`} style={surface}>
            <div className="text-sm font-black mb-3">{isAr ? 'خطوات الاستيراد والتحديث' : 'Import & Update Steps'}</div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {[
                { n: 1, en: 'Download Template', ar: 'تنزيل النموذج' },
                { n: 2, en: 'Upload File', ar: 'رفع الملف' },
                { n: 3, en: 'Validate & Analyze', ar: 'تحقق وتحليل' },
                { n: 4, en: 'Preview Changes', ar: 'معاينة التغييرات' },
                { n: 5, en: 'Import', ar: 'استيراد' },
              ].map((s) => (
                <div
                  key={s.n}
                  className="rounded-xl border p-2 text-center"
                  style={{
                    borderColor: step >= s.n ? 'var(--accent)' : 'var(--border)',
                    background: step >= s.n ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'var(--bg)',
                  }}
                >
                  <div className="text-[10px] font-black" style={{ color: 'var(--accent)' }}>
                    {s.n}
                  </div>
                  <div className="text-[11px] font-bold">{isAr ? s.ar : s.en}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
            {[
              { label: isAr ? 'إجمالي المنتجات' : 'Total Products', value: catalogBusy ? '…' : String(kpis.total) },
              { label: isAr ? 'منتجات حالية' : 'Existing Products', value: catalogBusy ? '…' : String(kpis.existing) },
              { label: isAr ? 'منتجات جديدة' : 'New Products', value: String(kpis.add) },
              { label: isAr ? 'منتجات للتحديث' : 'Products to Update', value: String(kpis.update) },
              { label: isAr ? 'تحتاج مراجعة' : 'Items Need Review', value: String(kpis.review) },
            ].map((k) => (
              <div key={k.label} className={card} style={surface}>
                <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                  {k.label}
                </div>
                <div className="text-xl font-black">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`lg:col-span-8 ${card} space-y-3`} style={surface}>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['preview', isAr ? 'معاينة البيانات' : 'Preview Data'],
                    ['validation', isAr ? 'التحقق من البيانات' : 'Data Validation'],
                    ['history', isAr ? 'السجل' : 'History'],
                    ['map', isAr ? 'الأعمدة' : 'Columns'],
                    ['variants', isAr ? 'التنويعات' : 'Variants'],
                  ] as Array<[ViewTab, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setView(id)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
                    style={
                      view === id
                        ? { background: 'var(--portal-cta)', color: '#fff', borderColor: 'var(--portal-cta)' }
                        : { borderColor: 'var(--border)', color: 'var(--text)' }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {needMap ? (
                <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                  {isAr ? 'بعض الأعمدة المطلوبة غير مطابقة. افتح مطابقة الأعمدة.' : 'Some required columns are unmatched. Open Map Columns.'}
                </div>
              ) : null}

              {view === 'map' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {IMPORT_FIELDS.map((field) => (
                    <label key={field} className="text-[11px] font-bold space-y-1">
                      <span>
                        {isAr ? IMPORT_FIELD_LABELS[field].ar : IMPORT_FIELD_LABELS[field].en}
                        {IMPORT_FIELD_LABELS[field].required ? ' *' : ''}
                      </span>
                      <select
                        className="w-full rounded-xl border px-2 py-2 text-xs"
                        style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        value={columnMap[field] ?? ''}
                        onChange={(e) => {
                          const next = { ...columnMap, [field]: e.target.value === '' ? undefined : Number(e.target.value) };
                          setColumnMap(next);
                          revalidate(next);
                          persistDraft({ fileName, headers, sheetRows, columnMap: next, step });
                        }}
                      >
                        <option value="">{isAr ? 'غير مربوط' : 'Not mapped'}</option>
                        {headers.map((h, idx) => (
                          <option key={`${h}-${idx}`} value={idx}>
                            {h || `${isAr ? 'عمود' : 'Column'} ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              ) : null}

              {view === 'history' ? (
                history.length === 0 ? (
                  <div className="text-xs py-8 text-center" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'لا توجد سجلات' : 'No records found'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr style={{ color: 'var(--muted)' }}>
                          <th className="text-start py-1">{isAr ? 'الملف' : 'File'}</th>
                          <th className="text-start py-1">{isAr ? 'الحالة' : 'Status'}</th>
                          <th className="text-start py-1">{isAr ? 'تم' : 'Imported'}</th>
                          <th className="text-start py-1">{isAr ? 'فشل' : 'Failed'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((h) => (
                          <tr key={h.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                            <td className="py-1.5">{h.file_name}</td>
                            <td className="py-1.5">{h.status}</td>
                            <td className="py-1.5">{h.imported}</td>
                            <td className="py-1.5">{h.failed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}

              {view === 'variants' ? (
                rows.filter((r) => r.variants).length === 0 ? (
                  <div className="text-xs py-8 text-center" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'لا توجد تنويعات في الملف الحالي' : 'No variants in the current file'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rows
                      .filter((r) => r.variants)
                      .map((r) => (
                        <div key={r.rowNumber} className="rounded-xl border p-2 text-xs" style={{ borderColor: 'var(--border)' }}>
                          <div className="font-black">
                            {r.name} · {r.sku}
                          </div>
                          <div style={{ color: 'var(--muted)' }}>{r.variants}</div>
                          <div className="mt-1">
                            {parseVariantOptions(r.variants)
                              .map((o) => `${o.name}: ${(o.values as string[]).join(', ')}`)
                              .join(' · ') || (isAr ? 'صيغة التنويع: المقاس:صغير|كبير;اللون:أحمر|أزرق' : 'Use Size:S|M;Color:Red|Blue')}
                          </div>
                        </div>
                      ))}
                  </div>
                )
              ) : null}

              {(view === 'preview' || view === 'validation') && (
                <div className="overflow-x-auto">
                  {rows.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="w-full py-10 rounded-2xl border-2 border-dashed text-xs font-bold cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                    >
                      {isAr ? 'ارفع ملف إكسل أو CSV لهذا المتجر' : 'Upload an Excel or CSV file for this store'}
                    </button>
                  ) : (
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr style={{ color: 'var(--muted)' }}>
                          <th className="py-1" />
                          <th className="text-start py-1">#</th>
                          <th className="text-start py-1">{isAr ? 'المنتج' : 'Product Name'}</th>
                          <th className="text-start py-1">{isAr ? 'التصنيف' : 'Category'}</th>
                          <th className="text-start py-1">{isAr ? 'السعر' : 'Price'}</th>
                          <th className="text-start py-1">{isAr ? 'الحالة' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.rowNumber} className="border-t" style={{ borderColor: 'var(--border)' }}>
                            <td className="py-1.5">
                              <input
                                type="checkbox"
                                checked={r.selected}
                                onChange={(e) =>
                                  setRows((prev) => prev.map((x) => (x.rowNumber === r.rowNumber ? { ...x, selected: e.target.checked } : x)))
                                }
                              />
                            </td>
                            <td className="py-1.5">{r.rowNumber}</td>
                            <td className="py-1.5 font-semibold">
                              {r.name || '—'}
                              <div className="font-mono text-[10px]" style={{ color: 'var(--muted)' }}>
                                {r.sku}
                              </div>
                            </td>
                            <td className="py-1.5">{r.category || '—'}</td>
                            <td className="py-1.5">{r.price == null ? '—' : r.price}</td>
                            <td className="py-1.5">
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                style={{
                                  background:
                                    r.action === 'error'
                                      ? 'color-mix(in srgb, #e11d48 16%, transparent)'
                                      : r.action === 'update'
                                        ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
                                        : 'color-mix(in srgb, #059669 16%, transparent)',
                                }}
                              >
                                {r.action === 'add'
                                  ? isAr
                                    ? 'إضافة'
                                    : 'Add New'
                                  : r.action === 'update'
                                    ? isAr
                                      ? 'تحديث'
                                      : 'Update'
                                    : r.action === 'review'
                                      ? isAr
                                        ? 'مراجعة'
                                        : 'Review'
                                      : isAr
                                        ? 'خطأ'
                                        : 'Error'}
                              </span>
                              {view === 'validation' && (r.errors.length || r.warnings.length || r.aiNote) ? (
                                <div className="mt-1" style={{ color: 'var(--muted)' }}>
                                  {[...r.errors, ...r.warnings].map((c) => errorLabel(c, isAr)).join(' · ')}
                                  {r.aiNote ? ` · ${r.aiNote}` : ''}
                                </div>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>

            <aside className={`lg:col-span-4 ${card} space-y-3`} style={surface}>
              <div className="flex items-center gap-2 text-sm font-black">
                <Search className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                {isAr ? 'نتيجة تحليل الذكاء الاصطناعي' : 'AI Analysis Result'}
              </div>
              <div className="text-xs space-y-1">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {isAr ? `بيانات صالحة: ${kpis.valid}` : `Valid data: ${kpis.valid}`}
                </div>
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  {isAr ? `صفوف بأخطاء: ${kpis.errors}` : `Items with errors: ${kpis.errors}`}
                </div>
                <div>
                  {isAr ? `تكرار / تطابق محتمل: ${kpis.duplicates}` : `Duplicate / possible matches: ${kpis.duplicates}`}
                </div>
                {aiModel ? (
                  <div style={{ color: 'var(--muted)' }}>
                    {isAr ? `النموذج: ${aiModel}` : `Model: ${aiModel}`}
                  </div>
                ) : null}
                {aiMessage ? <div className="text-rose-600">{aiMessage}</div> : null}
              </div>
              <button
                type="button"
                disabled={aiBusy || rows.length === 0}
                onClick={() => void runGemini()}
                className="unity-btn-primary w-full py-2 rounded-xl text-xs font-bold disabled:opacity-50"
              >
                {aiBusy ? (isAr ? 'جارٍ التحليل…' : 'Analyzing…') : isAr ? 'تحقق وتحليل بالذكاء الاصطناعي' : 'Validate & Analyze with AI'}
              </button>
              <button
                type="button"
                disabled={!rows.some((r) => r.aiFix)}
                onClick={applyAiFixes}
                className="w-full py-2 rounded-xl text-xs font-bold border disabled:opacity-50"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'تطبيق اقتراحات التصحيح' : 'Apply correction suggestions'}
              </button>
              <button type="button" onClick={downloadErrors} className="w-full py-2 rounded-xl text-xs font-bold border" style={{ borderColor: 'var(--border)' }}>
                {isAr ? 'تنزيل تقرير الأخطاء' : 'Download Error Report'}
              </button>
            </aside>
          </div>

          <div className={`${card} space-y-3`} style={surface}>
            <div className="text-sm font-black">{isAr ? 'تقدم الاستيراد' : 'Import Progress'}</div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
              <div
                className="h-full"
                style={{
                  width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <div>{isAr ? `مستورد: ${progress.ok}` : `Imported: ${progress.ok}`}</div>
              <div>{isAr ? `فشل: ${progress.fail}` : `Failed: ${progress.fail}`}</div>
              <div>{isAr ? `الإجمالي: ${progress.total}` : `Total: ${progress.total}`}</div>
            </div>
            {compareSku ? (
              <div className="text-xs rounded-xl border p-2" style={{ borderColor: 'var(--border)' }}>
                {(() => {
                  const row = rows.find((r) => r.sku === compareSku);
                  if (!row) return isAr ? 'لا يوجد صف للمقارنة' : 'No row to compare';
                  return isAr
                    ? `الحالي: ${row.existingName || '—'} / ${row.existingPrice ?? '—'} ← الملف: ${row.name} / ${row.price ?? '—'}`
                    : `Current: ${row.existingName || '—'} / ${row.existingPrice ?? '—'} → File: ${row.name} / ${row.price ?? '—'}`;
                })()}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1"
                style={{ borderColor: 'var(--border)' }}
                onClick={() => {
                  try {
                    const raw = sessionStorage.getItem(DRAFT_KEY(storeId));
                    if (!raw) {
                      toast(isAr ? 'لا توجد مسودة للاستئناف' : 'No draft to resume', 'info');
                      return;
                    }
                    const draft = JSON.parse(raw);
                    applySheet(draft.fileName || fileName, draft.headers || [], draft.sheetRows || []);
                  } catch {
                    toast(isAr ? 'تعذر استئناف المسودة' : 'Could not resume draft', 'error');
                  }
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {isAr ? 'استئناف الاستيراد' : 'Resume Import'}
              </button>
              <button
                type="button"
                className="px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1"
                style={{ borderColor: 'var(--border)' }}
                onClick={() => {
                  const first = rows.find((r) => r.existingId);
                  if (!first) {
                    toast(isAr ? 'لا توجد صفوف تحديث للمقارنة' : 'No update rows to compare', 'info');
                    return;
                  }
                  setCompareSku(first.sku);
                  setView('preview');
                }}
              >
                <Eye className="w-3.5 h-3.5" />
                {isAr ? 'مقارنة النسخ' : 'Compare Versions'}
              </button>
              <button
                type="button"
                className="px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1"
                style={{ borderColor: 'var(--border)' }}
                onClick={exportUpdated}
              >
                <Download className="w-3.5 h-3.5" />
                {isAr ? 'تصدير الملف المحدّث' : 'Export Updated File'}
              </button>
              <button
                type="button"
                disabled={importing || rows.every((r) => !r.selected || r.action === 'error')}
                onClick={() => void confirmImport()}
                className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-black disabled:opacity-50"
              >
                {importing ? (isAr ? 'جارٍ الاستيراد…' : 'Importing…') : isAr ? 'تأكيد الاستيراد (إضافة / تحديث)' : 'Confirm Import (Add / Update)'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default StoreAiProductImport;
