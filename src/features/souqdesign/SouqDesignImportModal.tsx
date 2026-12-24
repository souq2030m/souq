import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  HardDrive,
  Link2,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode2,
  FolderArchive,
  Search,
  RefreshCw,
  CheckCircle2,
  Loader2,
  LogOut,
  AlertCircle,
  Presentation,
  FileJson,
  Layers,
} from 'lucide-react';
import type { Lang } from './types';
import {
  SUPPORTED_IMPORT_ACCEPT,
  clearGoogleDriveToken,
  connectGoogleDrive,
  downloadGoogleDriveFile,
  fetchRemoteDesignFile,
  formatImportError,
  hasActiveGoogleDriveSession,
  importDesignFromFile,
  listGoogleDriveFiles,
  type DriveFilterType,
  type GoogleDriveItem,
  type NormalizedImportResult,
} from './importService';

export type ImportModalTab = 'local' | 'gdrive' | 'url';

type Props = {
  open: boolean;
  initialTab?: ImportModalTab;
  lang: Lang;
  onClose: () => void;
  onImported: (result: NormalizedImportResult) => void;
};

const FORMAT_CHIPS = [
  { label: 'PPTX', icon: Presentation, accent: '#ea580c' },
  { label: 'Google Slides', icon: Presentation, accent: '#f59e0b' },
  { label: 'ODP', icon: FileSpreadsheet, accent: '#0284c7' },
  { label: 'PSD', icon: Layers, accent: '#2563eb' },
  { label: 'SVG', icon: FileCode2, accent: '#7c3aed' },
  { label: 'PNG / JPG / WebP', icon: ImageIcon, accent: '#059669' },
  { label: 'JSON', icon: FileJson, accent: '#4f46e5' },
  { label: 'ZIP', icon: FolderArchive, accent: '#64748b' },
];

function formatBytes(raw?: string): string {
  const n = Number(raw || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function driveTypeBadge(item: GoogleDriveItem): string {
  const m = item.mimeType || '';
  const n = (item.name || '').toLowerCase();
  if (m === 'application/vnd.google-apps.presentation') return 'Google Slides → PPTX';
  if (m === 'application/vnd.google-apps.drawing') return 'Google Drawing → SVG';
  if (n.endsWith('.pptx') || m.includes('presentationml')) return 'PPTX';
  if (n.endsWith('.odp') || m.includes('opendocument.presentation')) return 'ODP';
  if (n.endsWith('.psd') || m.includes('photoshop')) return 'PSD';
  if (n.endsWith('.svg') || m === 'image/svg+xml') return 'SVG';
  if (n.endsWith('.json') || m === 'application/json') return 'JSON';
  if (n.endsWith('.zip') || m === 'application/zip') return 'ZIP';
  if (m.startsWith('image/')) return m.replace('image/', '').toUpperCase();
  return 'FILE';
}

export const SouqDesignImportModal: React.FC<Props> = ({
  open,
  initialTab = 'local',
  lang,
  onClose,
  onImported,
}) => {
  const ar = lang === 'ar';
  const t = (en: string, arText: string) => (ar ? arText : en);

  const [tab, setTab] = useState<ImportModalTab>(initialTab);
  const [dragging, setDragging] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Google Drive state
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<GoogleDriveItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveFilter, setDriveFilter] = useState<DriveFilterType>('all');
  const [driveLinkInput, setDriveLinkInput] = useState('');

  // Direct URL state
  const [directUrl, setDirectUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setBusyMsg(null);
    if (hasActiveGoogleDriveSession() && !driveToken) {
      void connectGoogleDrive(ar)
        .then((tok) => setDriveToken(tok))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'gdrive' || !driveToken) return;
    let cancelled = false;
    setDriveLoading(true);
    void listGoogleDriveFiles(driveToken, driveSearch, driveFilter)
      .then((files) => {
        if (!cancelled) setDriveFiles(files);
      })
      .catch((err) => {
        if (!cancelled) {
          if (err instanceof Error && err.message === 'DRIVE_SESSION_EXPIRED') {
            setDriveToken(null);
            setDriveFiles([]);
          }
          setError(formatImportError(err, ar));
        }
      })
      .finally(() => {
        if (!cancelled) setDriveLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, driveToken, driveSearch, driveFilter, ar]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyMsg) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busyMsg, onClose]);

  if (!open) return null;

  const processFile = async (file: File) => {
    setError(null);
    setBusyMsg(
      file.name.toLowerCase().endsWith('.pptx')
        ? t('Parsing PowerPoint slides & editable layers…', 'جارٍ تحليل شرائح PowerPoint والطبقات القابلة للتحرير…')
        : t(`Importing “${file.name}”…`, `جارٍ استيراد «${file.name}»…`),
    );
    try {
      const result = await importDesignFromFile(file);
      setBusyMsg(null);
      onImported(result);
      onClose();
    } catch (err) {
      setBusyMsg(null);
      setError(formatImportError(err, ar));
    }
  };

  const handleConnectDrive = async () => {
    setError(null);
    setDriveLoading(true);
    try {
      const tok = await connectGoogleDrive(ar);
      setDriveToken(tok);
    } catch (err) {
      setError(formatImportError(err, ar));
    } finally {
      setDriveLoading(false);
    }
  };

  const handleImportDriveItem = async (item: GoogleDriveItem) => {
    if (!driveToken) return;
    setError(null);
    setBusyMsg(
      t(`Downloading “${item.name}” from Google Drive…`, `جارٍ تنزيل «${item.name}» من Google Drive…`),
    );
    try {
      const file = await downloadGoogleDriveFile(driveToken, item);
      await processFile(file);
    } catch (err) {
      setBusyMsg(null);
      if (err instanceof Error && err.message === 'DRIVE_SESSION_EXPIRED') {
        setDriveToken(null);
        setDriveFiles([]);
      }
      setError(formatImportError(err, ar));
    }
  };

  const handleImportUrl = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) {
      setError(t('Paste a valid file or Google Drive link first.', 'الصق رابط ملف أو رابط Google Drive أولاً.'));
      return;
    }
    setError(null);
    setBusyMsg(t('Downloading file from link…', 'جارٍ تنزيل الملف من الرابط…'));
    try {
      const file = await fetchRemoteDesignFile(clean);
      await processFile(file);
    } catch (err) {
      setBusyMsg(null);
      setError(formatImportError(err, ar));
    }
  };

  return (
    <div
      className="sd-import-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('Import Design', 'استيراد تصميم')}
      onClick={() => {
        if (!busyMsg) onClose();
      }}
    >
      <div className="sd-import-modal" dir={ar ? 'rtl' : 'ltr'} onClick={(e) => e.stopPropagation()}>
        <div className="sd-import-head">
          <div>
            <h2>{t('Import Design', 'استيراد تصميم')}</h2>
            <p>
              {t(
                'Import from your device, Google Drive, or any link — full editable PPTX slides, PSD, SVG, images, JSON & ZIP.',
                'استورد من جهازك أو Google Drive أو أي رابط — شرائح PPTX قابلة للتحرير بالكامل، PSD، SVG، صور، JSON وZIP.',
              )}
            </p>
          </div>
          <button
            type="button"
            className="sd-import-close"
            disabled={Boolean(busyMsg)}
            onClick={onClose}
            aria-label={t('Close', 'إغلاق')}
          >
            <X />
          </button>
        </div>

        <div className="sd-import-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'local'}
            className={tab === 'local' ? 'sd-import-tab active' : 'sd-import-tab'}
            onClick={() => {
              setTab('local');
              setError(null);
            }}
          >
            <Upload />
            <span>{t('Local Device', 'من الجهاز')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'gdrive'}
            className={tab === 'gdrive' ? 'sd-import-tab active' : 'sd-import-tab'}
            onClick={() => {
              setTab('gdrive');
              setError(null);
            }}
          >
            <HardDrive />
            <span>{t('Google Drive', 'جوجل درايف')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'url'}
            className={tab === 'url' ? 'sd-import-tab active' : 'sd-import-tab'}
            onClick={() => {
              setTab('url');
              setError(null);
            }}
          >
            <Link2 />
            <span>{t('Direct Link', 'رابط مباشر')}</span>
          </button>
        </div>

        {error && (
          <div className="sd-import-alert is-error" role="alert">
            <AlertCircle />
            <span>{error}</span>
          </div>
        )}

        {busyMsg && (
          <div className="sd-import-alert is-busy" role="status">
            <Loader2 className="sd-spin" />
            <span>{busyMsg}</span>
          </div>
        )}

        <div className="sd-import-body">
          {tab === 'local' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept={SUPPORTED_IMPORT_ACCEPT}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                  e.currentTarget.value = '';
                }}
              />
              <div
                className={`sd-dropzone${dragging ? ' is-drag' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void processFile(f);
                }}
                onClick={() => {
                  if (!busyMsg) fileInputRef.current?.click();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !busyMsg) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                <span className="sd-dropzone-icon">
                  <Upload />
                </span>
                <strong>
                  {t(
                    'Drop your PPTX, PSD, SVG, image, JSON, or ZIP here',
                    'اسحب وأفلت ملف PPTX أو PSD أو SVG أو صورة أو JSON أو ZIP هنا',
                  )}
                </strong>
                <span>
                  {t(
                    'Every PowerPoint slide, text box, image, shape, and table opens fully editable.',
                    'كل شريحة PowerPoint ونص وصورة وشكل وجدول تُفتح قابلة للتحرير بالكامل.',
                  )}
                </span>
                <button
                  type="button"
                  className="sd-pill sd-pill-grad"
                  disabled={Boolean(busyMsg)}
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload />
                  <span>{t('Browse Computer', 'اختيار ملف من الجهاز')}</span>
                </button>
              </div>

              <div className="sd-format-section">
                <span className="sd-format-label">{t('Supported formats', 'الصيغ المدعومة')}</span>
                <div className="sd-format-badges">
                  {FORMAT_CHIPS.map((c) => (
                    <span className="sd-format-badge" key={c.label}>
                      <c.icon style={{ color: c.accent }} />
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'gdrive' && (
            <div className="sd-drive-panel">
              {!driveToken ? (
                <div className="sd-drive-connect-card">
                  <div className="sd-drive-connect-info">
                    <span className="sd-drive-logo-badge">
                      <HardDrive />
                    </span>
                    <div>
                      <strong>{t('Browse your Google Drive', 'تصفح ملفات Google Drive')}</strong>
                      <p>
                        {t(
                          'Connect your Google account to browse and import PPTX, Google Slides, PSD, SVG, images & ZIP directly.',
                          'اربط حساب جوجل لتصفح واستيراد ملفات PPTX وGoogle Slides وPSD وSVG والصور وZIP مباشرة.',
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="sd-pill sd-pill-grad"
                    disabled={driveLoading || Boolean(busyMsg)}
                    onClick={() => void handleConnectDrive()}
                  >
                    {driveLoading ? <Loader2 className="sd-spin" /> : <HardDrive />}
                    <span>{t('Connect Google Drive', 'ربط Google Drive')}</span>
                  </button>
                </div>
              ) : (
                <div className="sd-drive-browser">
                  <div className="sd-drive-bar">
                    <label className="sd-drive-search">
                      <Search />
                      <input
                        className="sd-bare-input"
                        value={driveSearch}
                        onChange={(e) => setDriveSearch(e.target.value)}
                        placeholder={t('Search files in Google Drive…', 'ابحث في ملفات Google Drive…')}
                      />
                    </label>
                    <button
                      type="button"
                      className="sd-pill sd-pill-soft"
                      title={t('Refresh', 'تحديث')}
                      onClick={() => setDriveSearch((s) => s)}
                    >
                      <RefreshCw />
                    </button>
                    <button
                      type="button"
                      className="sd-pill sd-pill-soft"
                      title={t('Disconnect', 'فصل الحساب')}
                      onClick={() => {
                        clearGoogleDriveToken();
                        setDriveToken(null);
                        setDriveFiles([]);
                      }}
                    >
                      <LogOut />
                      <span>{t('Disconnect', 'فصل')}</span>
                    </button>
                  </div>

                  <div className="sd-drive-filters">
                    {(
                      [
                        ['all', 'All files', 'كل الملفات'],
                        ['pptx', 'PPTX & Slides', 'عروض PPTX وSlides'],
                        ['psd', 'PSD', 'فوتوشوب PSD'],
                        ['images', 'Images & SVG', 'صور وSVG'],
                        ['other', 'JSON / ZIP', 'JSON وZIP'],
                      ] as const
                    ).map(([key, enLbl, arLbl]) => (
                      <button
                        key={key}
                        type="button"
                        className={driveFilter === key ? 'sd-size-pill active' : 'sd-size-pill'}
                        onClick={() => setDriveFilter(key)}
                      >
                        {t(enLbl, arLbl)}
                      </button>
                    ))}
                  </div>

                  <div className="sd-drive-list">
                    {driveLoading ? (
                      <div className="sd-drive-empty">
                        <Loader2 className="sd-spin" />
                        <span>{t('Loading your Google Drive files…', 'جارٍ تحميل ملفات Google Drive…')}</span>
                      </div>
                    ) : driveFiles.length === 0 ? (
                      <div className="sd-drive-empty">
                        <span>
                          {t(
                            'No matching design files found in your Google Drive.',
                            'لا توجد ملفات تصميم مطابقة في Google Drive.',
                          )}
                        </span>
                      </div>
                    ) : (
                      driveFiles.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="sd-drive-row"
                          disabled={Boolean(busyMsg)}
                          onClick={() => void handleImportDriveItem(item)}
                        >
                          <div className="sd-drive-thumb">
                            {item.thumbnailLink ? (
                              <img src={item.thumbnailLink} alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <Presentation />
                            )}
                          </div>
                          <div className="sd-drive-meta">
                            <strong>{item.name}</strong>
                            <span>
                              <em className="sd-drive-type">{driveTypeBadge(item)}</em>
                              {item.size ? ` · ${formatBytes(item.size)}` : ''}
                            </span>
                          </div>
                          <span className="sd-drive-act">
                            <CheckCircle2 /> {t('Import', 'استيراد')}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className="sd-drive-divider">
                <span>{t('Or paste a Google Drive / Google Slides share link', 'أو الصق رابط مشاركة Google Drive أو Google Slides')}</span>
              </div>

              <form
                className="sd-url-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleImportUrl(driveLinkInput);
                }}
              >
                <input
                  className="sd-field-input"
                  type="url"
                  value={driveLinkInput}
                  onChange={(e) => setDriveLinkInput(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... or https://docs.google.com/presentation/d/..."
                  dir="ltr"
                />
                <button type="submit" className="sd-pill sd-pill-primary" disabled={Boolean(busyMsg)}>
                  {t('Import Link', 'استيراد الرابط')}
                </button>
              </form>
              <p className="sd-url-hint">
                {t(
                  'Tip: Make sure link access is set to “Anyone with the link”. Google Slides links automatically export as full editable PPTX.',
                  'ملاحظة: تأكد أن صلاحية الرابط «أي شخص لديه الرابط». روابط Google Slides تُحوَّل تلقائياً إلى شرائح PPTX قابلة للتحرير.',
                )}
              </p>
            </div>
          )}

          {tab === 'url' && (
            <div className="sd-drive-panel">
              <form
                className="sd-url-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleImportUrl(directUrl);
                }}
              >
                <input
                  className="sd-field-input"
                  type="url"
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://example.com/presentation.pptx"
                  dir="ltr"
                />
                <button type="submit" className="sd-pill sd-pill-grad" disabled={Boolean(busyMsg)}>
                  {t('Fetch & Import', 'جلب واستيراد')}
                </button>
              </form>
              <p className="sd-url-hint">
                {t(
                  'Supports direct HTTPS links, Dropbox share links, Google Drive, Google Slides, PPTX, ODP, PSD, SVG, PNG, JPG, WebP, JSON, and ZIP.',
                  'يدعم الروابط المباشرة، وروابط Dropbox، وGoogle Drive، وGoogle Slides، وملفات PPTX وODP وPSD وSVG وPNG وJPG وWebP وJSON وZIP.',
                )}
              </p>
              <div className="sd-format-section">
                <span className="sd-format-label">{t('Supported formats', 'الصيغ المدعومة')}</span>
                <div className="sd-format-badges">
                  {FORMAT_CHIPS.map((c) => (
                    <span className="sd-format-badge" key={c.label}>
                      <c.icon style={{ color: c.accent }} />
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SouqDesignImportModal;
