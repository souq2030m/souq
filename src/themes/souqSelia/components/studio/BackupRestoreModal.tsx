import React, { useRef, useState } from 'react';
import {
  ArchiveRestore,
  CheckCircle2,
  Clock,
  CloudUpload,
  Database,
  Download,
  History,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Locale, ThemeConfig } from '../../types/theme';

export interface ThemeRevisionSummary {
  id: string;
  tenantId: string;
  label: string;
  snapshotType: 'backup' | 'published' | 'auto_checkpoint' | 'initial';
  versionNumber: number;
  createdBy: string;
  createdAt: string;
}

interface BackupRestoreModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  config: ThemeConfig;
  dbEngine: 'mysql' | 'sqlite';
  hostingerConnected: boolean;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  busy: boolean;
  revisions: ThemeRevisionSummary[];
  onSaveDraft: () => Promise<void>;
  onPublishLive: (label?: string) => Promise<void>;
  onCreateBackup: (label: string) => Promise<void>;
  onRestoreRevision: (id: string, publishImmediately: boolean) => Promise<void>;
  onDeleteRevision: (id: string) => Promise<void>;
  onImportJson: (raw: string) => boolean;
  onResetDefaults: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  open,
  onClose,
  locale,
  config,
  dbEngine,
  hostingerConnected,
  publishedVersion,
  hasUnpublishedChanges,
  busy,
  revisions,
  onSaveDraft,
  onPublishLive,
  onCreateBackup,
  onRestoreRevision,
  onDeleteRevision,
  onImportJson,
  onResetDefaults,
}) => {
  const [backupLabel, setBackupLabel] = useState('');
  const [publishNote, setPublishNote] = useState('');
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const isAr = locale === 'ar';

  const handleDownloadJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      tenantId: config.identity.tenantId,
      publishedVersion,
      themeConfig: config,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `selia-theme-backup-v${publishedVersion}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      try {
        const parsed = JSON.parse(text);
        const rawConfig = parsed?.themeConfig ? JSON.stringify(parsed.themeConfig) : text;
        onImportJson(rawConfig);
      } catch {
        onImportJson(text);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const badgeStyle = (type: ThemeRevisionSummary['snapshotType']) => {
    if (type === 'published') {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    }
    if (type === 'backup') {
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    }
    if (type === 'auto_checkpoint') {
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    }
    return 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30';
  };

  const typeLabel = (type: ThemeRevisionSummary['snapshotType']) => {
    if (type === 'published') return isAr ? 'نسخة منشورة' : 'Published';
    if (type === 'backup') return isAr ? 'نسخة احتياطية' : 'Backup';
    if (type === 'auto_checkpoint') return isAr ? 'حماية تلقائية' : 'Auto-Safety';
    return isAr ? 'نقطة البداية' : 'Initial v1';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-restore-modal-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111214] text-neutral-900 dark:text-neutral-100 shadow-2xl flex flex-col"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]">
              <History className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="backup-restore-modal-title" className="text-sm font-bold truncate">
                {isAr
                  ? 'مركز النسخ الاحتياطي والاستعادة والنشر'
                  : 'Backup, Restore & Live Publishing Center'}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 truncate">
                <Database className="h-3 w-3 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>
                  {hostingerConnected
                    ? `Hostinger MySQL Live · Published v${publishedVersion}`
                    : `${dbEngine.toUpperCase()} Database · Published v${publishedVersion}`}
                </span>
                {hasUnpublishedChanges && (
                  <span className="inline-flex items-center rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {isAr ? 'مسودة غير منشورة' : 'Unpublished Draft'}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Draft vs Live Publish Control Bar */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold">
                  {isAr ? 'حفظ المسودة أو النشر للمتجر الحي' : 'Draft & Live Publishing Workflow'}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {isAr
                    ? 'المسودة تحفظ في قاعدة البيانات دون تغيير المتجر الحي. النشر ينشئ نقطة استعادة تلقائية قبل التحديث.'
                    : 'Drafts save to database without altering your live storefront. Publishing auto-creates a rollback point.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={publishNote}
                onChange={(e) => setPublishNote(e.target.value)}
                placeholder={
                  isAr
                    ? 'ملاحظة النشر (اختياري، مثل: تحديث الهيدر والصفحة الرئيسية)...'
                    : 'Optional publish note (e.g. Ramadan hero + mobile polish)...'
                }
                className="flex-1 min-w-[200px] h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 text-xs focus:outline-none focus:border-[var(--theme-primary)]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSaveDraft()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'حفظ مسودة' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onPublishLive(publishNote.trim() || undefined);
                  setPublishNote('');
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'نشر للتجر الحي' : 'Publish Live'}</span>
              </button>
            </div>
          </div>

          {/* 2. Create Instant Safety Backup Checkpoint */}
          <div className="rounded-xl border border-[var(--theme-primary)]/25 bg-[var(--theme-primary)]/5 p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
              <p className="text-xs font-bold">
                {isAr
                  ? 'إنشاء نسخة احتياطية فورية قبل أي تعديل'
                  : 'Create Instant Safety Backup Checkpoint'}
              </p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onCreateBackup(backupLabel.trim());
                setBackupLabel('');
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder={
                  isAr
                    ? 'اسم النسخة (مثلاً: قبل تعديل الصفحة الرئيسية)...'
                    : 'Checkpoint name (e.g. Before Shop Layout Upgrade)...'
                }
                className="flex-1 min-w-[200px] h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 text-xs focus:outline-none focus:border-[var(--theme-primary)]"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--theme-primary)] px-4 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'حفظ نسخة احتياطية' : 'Create Backup Now'}</span>
              </button>
            </form>
          </div>

          {/* 3. Revision & Backup History List (1-Click Restore) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {isAr
                  ? `سجل النسخ الاحتياطية ونقاط الاستعادة (${revisions.length})`
                  : `Saved Backups & Revision History (${revisions.length})`}
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {isAr ? 'استعادة آمنة مع نسخة تلقائية' : 'Auto-backup created before every restore'}
              </span>
            </div>

            {revisions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center text-xs text-neutral-500">
                {isAr
                  ? 'لا توجد نسخ احتياطية بعد. اضغط على "حفظ نسخة احتياطية" أعلاه.'
                  : 'No snapshots yet. Click "Create Backup Now" above to save your first checkpoint.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
                {revisions.map((rev) => {
                  const isConfirming = confirmRestoreId === rev.id;
                  return (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badgeStyle(
                              rev.snapshotType
                            )}`}
                          >
                            {typeLabel(rev.snapshotType)}
                          </span>
                          <span className="text-xs font-semibold truncate">{rev.label}</span>
                        </div>
                        <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{new Date(rev.createdAt).toLocaleString()}</span>
                          <span>·</span>
                          <span>v{rev.versionNumber}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                await onRestoreRevision(rev.id, false);
                                setConfirmRestoreId(null);
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--theme-primary)] px-2.5 text-[11px] font-semibold text-white hover:brightness-110 cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>{isAr ? 'استعادة للمسودة' : 'To Draft'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                await onRestoreRevision(rev.id, true);
                                setConfirmRestoreId(null);
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                            >
                              <span>{isAr ? 'استعادة ونشر' : 'Restore & Live'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRestoreId(null)}
                              className="h-7 rounded-md border border-neutral-300 dark:border-neutral-700 px-2 text-[11px] hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRestoreId(rev.id)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--theme-primary)]/40 bg-[var(--theme-primary)]/10 px-2.5 text-[11px] font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ArchiveRestore className="h-3 w-3" aria-hidden="true" />
                              <span>{isAr ? 'استعادة' : 'Restore'}</span>
                            </button>
                            {revisions.length > 1 && rev.snapshotType !== 'initial' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void onDeleteRevision(rev.id)}
                                aria-label="Delete snapshot"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-400 hover:text-rose-600 hover:border-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Local JSON File Export / Import + Factory Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'تحميل ملف Backup JSON' : 'Download JSON Backup'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'استيراد من ملف JSON' : 'Import JSON Backup'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAr ? 'إعادة الضبط الافتراضي' : 'Reset Defaults'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
