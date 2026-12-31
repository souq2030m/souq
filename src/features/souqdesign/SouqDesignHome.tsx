import React, { useMemo, useState } from 'react';
import {
  Search,
  Upload,
  Crown,
  Plus,
  Sparkles,
  Home,
  FolderOpen,
  Palette,
  Grip,
  Trash2,
  Wand2,
  Film,
  Image as ImageIcon,
  PenSquare,
  QrCode,
  MoreHorizontal,
  ExternalLink,
} from 'lucide-react';
import type { Store } from '../../types';
import { savedDesignThumb, type StoreStudioDesignRow } from '../../services/storeStudioDesigns';
import type { EditorOpenOptions, Lang } from './types';
import type { ImportModalTab } from './SouqDesignImportModal';
import { PPT2_IMPORTED_DESIGNS, type ImportedPpt2Design } from './ppt2Designs';
import { Ppt2DesignPreview } from './Ppt2DesignPreview';
import { SIZE_PRESETS } from './templates';

type Props = {
  lang: Lang;
  setLang: (l: Lang) => void;
  store: Store;
  credits: number | null;
  creditsError: string | null;
  designs: StoreStudioDesignRow[];
  designsError: string | null;
  loading: boolean;
  hydratingThumbs?: boolean;
  onOpenDesign: (row: StoreStudioDesignRow) => void;
  onOpenPpt2Design: (item: ImportedPpt2Design) => void;
  onDeleteDesign: (row: StoreStudioDesignRow) => void;
  onBlank: (opts?: EditorOpenOptions) => void;
  onNavigateTab?: (tab: string) => void;
  onOpenImport: (tab?: ImportModalTab) => void;
  onQuickDropFile: (file: File) => void;
};

type CreateArtId =
  | 'card'
  | 'logo'
  | 'ig-post'
  | 'pres'
  | 'flyer'
  | 'doc'
  | 'reel'
  | 'video'
  | 'story'
  | 'photo';

function renderCreateArt(id: CreateArtId): React.ReactNode {
  switch (id) {
    case 'card':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="8" y="13" width="40" height="27" rx="6" fill="#c4b5fd" opacity="0.55" transform="rotate(-6 28 28)" />
          <rect x="7" y="16" width="42" height="27" rx="6" fill="#7c3aed" />
          <circle cx="17" cy="28" r="4" fill="#ffffff" />
          <rect x="25" y="24" width="17" height="3.2" rx="1.6" fill="#ffffff" />
          <rect x="25" y="30" width="12" height="2.6" rx="1.3" fill="#ddd6fe" />
        </svg>
      );
    case 'logo':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="sdLogoG" x1="0" y1="0" x2="56" y2="56">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
          </defs>
          <circle cx="28" cy="28" r="22" fill="url(#sdLogoG)" />
          <text x="28" y="35" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900" fontFamily="Montserrat, sans-serif">
            S
          </text>
        </svg>
      );
    case 'ig-post':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="sdIgG" x1="16" y1="12" x2="40" y2="38">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="50%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <rect x="14" y="6" width="28" height="44" rx="7" fill="#ffffff" stroke="#e5e7eb" strokeWidth="2" />
          <rect x="18" y="12" width="20" height="22" rx="4" fill="url(#sdIgG)" />
          <circle cx="28" cy="23" r="4.5" stroke="#ffffff" strokeWidth="2" />
          <rect x="20" y="39" width="16" height="2.5" rx="1.25" fill="#d1d5db" />
          <rect x="22" y="44" width="12" height="2.2" rx="1.1" fill="#e5e7eb" />
        </svg>
      );
    case 'pres':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="6" y="12" width="44" height="31" rx="6" fill="#ea580c" />
          <rect x="12" y="19" width="14" height="3.2" rx="1.6" fill="#ffffff" />
          <rect x="12" y="25" width="11" height="2.6" rx="1.3" fill="#fed7aa" />
          <circle cx="38" cy="27" r="8" fill="#ffffff" />
          <path d="M38 19a8 8 0 0 1 8 8h-8v-8z" fill="#fb923c" />
        </svg>
      );
    case 'flyer':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="12" y="7" width="32" height="42" rx="6" fill="#2563eb" />
          <rect x="17" y="13" width="22" height="12" rx="3" fill="#93c5fd" />
          <rect x="17" y="29" width="20" height="3" rx="1.5" fill="#ffffff" />
          <rect x="17" y="35" width="14" height="2.5" rx="1.25" fill="#bfdbfe" />
        </svg>
      );
    case 'doc':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="12" y="7" width="32" height="42" rx="6" fill="#0891b2" />
          <rect x="18" y="16" width="20" height="3" rx="1.5" fill="#ffffff" />
          <rect x="18" y="23" width="20" height="2.6" rx="1.3" fill="#cffafe" />
          <rect x="18" y="29" width="16" height="2.6" rx="1.3" fill="#cffafe" />
          <rect x="18" y="35" width="12" height="2.6" rx="1.3" fill="#cffafe" />
        </svg>
      );
    case 'reel':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="13" y="6" width="30" height="44" rx="7" fill="#9333ea" />
          <circle cx="28" cy="28" r="9" fill="#ffffff" opacity="0.92" />
          <path d="M25.5 23.5L33 28l-7.5 4.5v-9z" fill="#9333ea" />
        </svg>
      );
    case 'video':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="6" y="13" width="44" height="30" rx="7" fill="#dc2626" />
          <circle cx="28" cy="28" r="8.5" fill="#ffffff" opacity="0.95" />
          <path d="M25.8 23.8L32.8 28l-7 4.2v-8.4z" fill="#dc2626" />
        </svg>
      );
    case 'story':
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="14" y="6" width="28" height="44" rx="7" fill="#f97316" />
          <rect x="19" y="11" width="18" height="2.4" rx="1.2" fill="#ffedd5" />
          <circle cx="28" cy="29" r="7" fill="#ffffff" opacity="0.9" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <rect x="8" y="11" width="40" height="34" rx="7" fill="#16a34a" />
          <circle cx="20" cy="22" r="4" fill="#fef08a" />
          <path d="M12 39l10-11 7 7 6-6 9 10H12z" fill="#bbf7d0" />
        </svg>
      );
  }
}

const CREATE_TYPES: { art: CreateArtId; en: string; ar: string; sizeId: string }[] = [
  { art: 'pres', en: 'Presentation', ar: 'عرض تقديمي', sizeId: 'yt' },
  { art: 'ig-post', en: 'Instagram Post', ar: 'منشور إنستغرام', sizeId: 'ig-post' },
  { art: 'logo', en: 'Logo', ar: 'شعار', sizeId: 'logo' },
  { art: 'story', en: 'Instagram Story', ar: 'قصة إنستغرام', sizeId: 'story' },
  { art: 'card', en: 'Business Card', ar: 'بطاقة أعمال', sizeId: 'card' },
  { art: 'flyer', en: 'Flyer', ar: 'منشور إعلاني', sizeId: 'flyer' },
  { art: 'doc', en: 'Document', ar: 'مستند', sizeId: 'flyer' },
  { art: 'reel', en: 'Instagram Reel', ar: 'ريل إنستغرام', sizeId: 'reel' },
  { art: 'video', en: 'Landscape Video', ar: 'فيديو أفقي', sizeId: 'yt' },
  { art: 'photo', en: 'Photo Editor', ar: 'محرر الصور', sizeId: 'ig-post' },
];

function sizeForCreate(sizeId: string, ar: boolean): EditorOpenOptions {
  const preset = SIZE_PRESETS.find((row) => row.id === sizeId) || SIZE_PRESETS[0];
  return { width: preset.width, height: preset.height, title: ar ? preset.ar : preset.en };
}

function formatShortDate(iso: string | undefined, ar: boolean): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(ar ? 'ar-SA' : 'en-US', { month: 'short', day: 'numeric' });
}

const SouqDesignHome: React.FC<Props> = React.memo(function SouqDesignHome({
  lang,
  setLang,
  store,
  credits,
  creditsError,
  designs,
  designsError,
  loading,
  hydratingThumbs,
  onOpenDesign,
  onOpenPpt2Design,
  onDeleteDesign,
  onBlank,
  onNavigateTab,
  onOpenImport,
  onQuickDropFile,
}: Props) {
  const ar = lang === 'ar';
  const t = (en: string, arText: string) => (ar ? arText : en);
  const storeName = ar ? store.nameAr || store.name : store.nameEn || store.name;
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'home' | 'projects' | 'trash'>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [openCardMenu, setOpenCardMenu] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState('');

  const filteredDesigns = useMemo(() => {
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();
    if (!q) return null;
    return designs.filter((row) => {
      const titleMatch = (row.title || '').toLowerCase().includes(q) || (row.title || '').includes(trimmed);
      const catMatch = (row.category || '').toLowerCase().includes(q);
      const dimMatch = `${row.width || ''}x${row.height || ''}`.includes(q);
      return titleMatch || catMatch || dimMatch;
    });
  }, [designs, query]);

  const filteredPpt2 = useMemo(() => {
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();
    if (!q) return PPT2_IMPORTED_DESIGNS;
    return PPT2_IMPORTED_DESIGNS.filter(
      (item) =>
        item.nameEn.toLowerCase().includes(q) ||
        item.nameAr.includes(trimmed) ||
        item.category.toLowerCase().includes(q) ||
        item.layers.some((l) => (l.text || '').toLowerCase().includes(q) || (l.text || '').includes(trimmed)),
    );
  }, [query]);

  const renderPpt2Card = (item: ImportedPpt2Design) => (
    <article className="sd-ppt2-card" key={item.id}>
      <button
        type="button"
        className="sd-ppt2-stage"
        onClick={() => onOpenPpt2Design(item)}
        aria-label={ar ? item.nameAr : item.nameEn}
      >
        <Ppt2DesignPreview width={item.width} height={item.height} layers={item.layers} previewWidth={204} />
        <span className="sd-ppt2-cta">{t('Edit design', 'تحرير التصميم')}</span>
      </button>
      <div className="sd-ppt2-meta">
        <strong title={ar ? item.nameAr : item.nameEn}>{ar ? item.nameAr : item.nameEn}</strong>
        <span>
          {item.width}×{item.height} · {item.layers.length} {t('layers', 'طبقة')}
        </span>
      </div>
    </article>
  );

  const renderSkeletonCards = (count = 4) => (
    <div className="sd-continue-grid" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="sd-saved-card sd-skel-card" key={`skel-${idx}`}>
          <div className="sd-saved-stage sd-skel-box" />
          <div className="sd-skel-line" style={{ width: '74%' }} />
          <div className="sd-skel-line" style={{ width: '48%', height: 10 }} />
        </div>
      ))}
    </div>
  );

  const renderSavedCard = (row: StoreStudioDesignRow) => {
    const thumb = savedDesignThumb(store.id, row);
    const boxW = Number(row.width) > 0 ? Number(row.width) : 1080;
    const boxH = Number(row.height) > 0 ? Number(row.height) : 1349;
    const dt = formatShortDate(row.updated_at || row.created_at, ar);
    const dims = `${boxW}×${boxH}${dt ? ` · ${dt}` : ''}`;
    const isMenuOpen = openCardMenu === row.id;
    const savedGrad = Array.isArray(row.design_json?.gradient)
      ? (row.design_json.gradient as [string, string])
      : null;
    const savedHeadline =
      typeof row.design_json?.headline === 'string' && row.design_json.headline.trim()
        ? row.design_json.headline.trim()
        : row.title;
    return (
      <article className="sd-saved-card" key={row.id}>
        <button
          type="button"
          className="sd-saved-dots"
          aria-label={t('Design options', 'خيارات التصميم')}
          onClick={(e) => {
            e.stopPropagation();
            setOpenCardMenu(isMenuOpen ? null : row.id);
          }}
        >
          <MoreHorizontal />
        </button>
        {isMenuOpen && (
          <div className="sd-saved-menu" role="menu">
            <button
              type="button"
              onClick={() => {
                setOpenCardMenu(null);
                onOpenDesign(row);
              }}
            >
              <ExternalLink /> {t('Open', 'فتح')}
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                setOpenCardMenu(null);
                onDeleteDesign(row);
              }}
            >
              <Trash2 /> {t('Delete', 'حذف')}
            </button>
          </div>
        )}
        <button
          type="button"
          className={`sd-saved-stage${!thumb && hydratingThumbs ? ' sd-skel-box' : ''}`}
          style={{ aspectRatio: `${boxW} / ${boxH}` }}
          onClick={() => onOpenDesign(row)}
          aria-label={row.title}
        >
          {thumb ? (
            <img
              src={thumb}
              alt=""
              loading="lazy"
              decoding="async"
              onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const ph = e.currentTarget.nextElementSibling;
                if (ph instanceof HTMLElement) ph.hidden = false;
              }}
            />
          ) : null}
          <span
            className="sd-saved-placeholder"
            hidden={Boolean(thumb)}
            style={
              savedGrad
                ? { background: `linear-gradient(150deg, ${savedGrad[0]}, ${savedGrad[1]})`, color: '#ffffff' }
                : undefined
            }
          >
            <span className="sd-saved-ph-badge">{`${boxW}×${boxH}`}</span>
            <strong dir="auto">{savedHeadline}</strong>
          </span>
        </button>
        <button type="button" className="sd-saved-title" dir="auto" onClick={() => onOpenDesign(row)}>
          {row.title}
        </button>
        <span className="sd-saved-meta">{dims}</span>
      </article>
    );
  };

  const quick = [
    {
      icon: Wand2,
      en: 'Remove background',
      ar: 'إزالة الخلفية',
      gradient: 'linear-gradient(135deg,#0ea5a4,#2563eb)',
      run: () => onBlank({ initialPanel: 'uploads', initialToolbarTab: 'image', openToolbar: true }),
    },
    {
      icon: ImageIcon,
      en: 'Generate image',
      ar: 'توليد صورة',
      gradient: 'linear-gradient(135deg,#f59e0b,#ef4444)',
      run: () => onNavigateTab?.('design-image-gen'),
    },
    {
      icon: PenSquare,
      en: 'Generate image edits',
      ar: 'تعديل صورة بالذكاء',
      gradient: 'linear-gradient(135deg,#0891b2,#22c55e)',
      run: () => onNavigateTab?.('design-image-gen'),
    },
    {
      icon: QrCode,
      en: 'QR code',
      ar: 'رمز استجابة سريعة',
      gradient: 'linear-gradient(135deg,#334155,#0f172a)',
      run: () => {
        if (!store.custom_domain && !store.domain) {
          setNotice(t('No store domain yet.', 'لا يوجد نطاق للمتجر بعد.'));
          return;
        }
        onBlank({
          width: 1080,
          height: 1080,
          title: t('Store QR Code', 'رمز متجرك'),
          initialPanel: 'tools',
          autoQr: true,
        });
      },
    },
    {
      icon: Film,
      en: 'Remove video BG',
      ar: 'إزالة خلفية الفيديو',
      gradient: 'linear-gradient(135deg,#7c3aed,#db2777)',
      run: () =>
        setNotice(
          t(
            'Video background remove is paid and not connected yet.',
            'إزالة خلفية الفيديو مدفوعة وغير متصلة بعد.',
          ),
        ),
    },
  ];

  return (
    <div className="home" onClick={() => openCardMenu && setOpenCardMenu(null)}>
      <header className="sd-topbar">
        <div className="sd-brand">
          <span className="sd-brand-mark">S</span>
          <span className="sd-brand-text">
            {ar ? (
              <>
                سوق<em>ديزاين</em>
              </>
            ) : (
              <>
                Souq<em>Design</em>
              </>
            )}
          </span>
        </div>

        <label className="sd-top-search">
          <Search />
          <input
            className="sd-bare-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'Search your saved & imported designs…',
              'ابحث في تصاميمك المحفوظة والمستوردة…',
            )}
          />
        </label>

        <div className="sd-top-actions">
          <button
            type="button"
            className="sd-pill sd-pill-grad sd-act-import"
            onClick={() => onOpenImport('local')}
          >
            <Upload /> <span>{t('Import', 'استيراد')}</span>
          </button>

          <span className="sd-pill sd-pill-credits sd-act-credits">
            <Crown />{' '}
            {creditsError ? (
              <span className="sd-credits-txt">{t('Credits unavailable', 'الرصيد غير متاح')}</span>
            ) : credits == null ? (
              '…'
            ) : (
              <>
                <span>{credits}</span>
                <span className="sd-credits-lbl"> {t('AI credits', 'رصيد ذكاء')}</span>
              </>
            )}
          </span>

          <div className="sd-lang-toggle" role="group" aria-label={t('Language', 'اللغة')}>
            <button type="button" className={!ar ? 'active' : ''} onClick={() => setLang('en')}>
              EN
            </button>
            <button type="button" className={ar ? 'active' : ''} onClick={() => setLang('ar')}>
              عربي
            </button>
          </div>

          <div className="sd-account">
            <button
              type="button"
              className="sd-avatar"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-label={storeName}
            >
              {(storeName || 'S').slice(0, 1).toUpperCase()}
            </button>
            {menuOpen && (
              <div className="sd-account-menu" role="menu">
                <div className="sd-account-head">
                  <strong>{storeName}</strong>
                  <span>{t('Isolated store designs & AI credits', 'تصاميم ورصيد هذا المتجر فقط')}</span>
                </div>
                <button
                  type="button"
                  className="sd-account-row"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigateTab?.('settings');
                  }}
                >
                  {t('Settings', 'الإعدادات')}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="sd-home-body">
        <nav className="sd-rail" aria-label={t('Main', 'رئيسي')}>
          <button
            type="button"
            className="sd-rail-create"
            onClick={() => onBlank()}
            aria-label={t('Create', 'إنشاء')}
          >
            <Plus />
          </button>
          <span className="sd-rail-create-lbl">{t('Create', 'إنشاء')}</span>

          {[
            { icon: Sparkles, key: 'ai', en: 'SouqDesign AI', ar: 'ذكاء التصميم', run: () => onNavigateTab?.('design-image-gen') },
            { icon: Home, key: 'home', en: 'Home', ar: 'الرئيسية', run: () => { setTab('home'); setQuery(''); } },
            { icon: FolderOpen, key: 'projects', en: 'Projects', ar: 'المشاريع', run: () => { setTab('projects'); setQuery(''); } },
            { icon: Palette, key: 'brand', en: 'Brand', ar: 'الهوية', run: () => onBlank({ initialPanel: 'brand' }) },
            { icon: Grip, key: 'apps', en: 'Apps', ar: 'التطبيقات', run: () => onNavigateTab?.('apps') },
            { icon: Trash2, key: 'trash', en: 'Trash', ar: 'المهملات', run: () => { setTab('trash'); setQuery(''); } },
          ].map((item) => (
            <button
              type="button"
              key={item.key}
              className={tab === item.key ? 'sd-rail-item active' : 'sd-rail-item'}
              onClick={item.run}
            >
              <item.icon />
              <span>{t(item.en, item.ar)}</span>
            </button>
          ))}
        </nav>

        <main
          className={`sd-home-main${dragging ? ' is-file-drag' : ''}`}
          onDragOver={(e) => {
            if (e.dataTransfer.types?.includes('Files')) {
              e.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setDragging(false);
          }}
          onDrop={(e) => {
            if (!e.dataTransfer.files?.length) return;
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) onQuickDropFile(f);
          }}
        >
          {dragging && (
            <div className="sd-home-drop-overlay" aria-hidden="true">
              <Upload />
              <strong>{t('Drop file to import & edit', 'أفلت الملف للاستيراد والتحرير')}</strong>
            </div>
          )}
          <section className="sd-hero">
            <h1>
              {ar ? (
                <>
                  استورد وصمّم <em>بحرية</em> اليوم
                </>
              ) : (
                <>
                  Import &amp; <em>design</em> anything today
                </>
              )}
            </h1>
            <label className="sd-hero-search">
              <Search />
              <input
                className="sd-bare-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Search your saved & imported designs…', 'ابحث في تصاميمك المحفوظة والمستوردة…')}
              />
            </label>
          </section>

          {notice && (
            <div className="sd-notice" role="status">
              {notice}
            </div>
          )}
          {designsError && (
            <div className="sd-notice" role="alert">
              {designsError}
            </div>
          )}

          {filteredDesigns ? (
            <section>
              <div className="sd-sec-head">
                <h2 className="sd-sec-title">
                  {t(`Results for “${query}”`, `نتائج «${query}»`)} ({filteredPpt2.length + filteredDesigns.length})
                </h2>
                <button type="button" className="sd-pill sd-pill-soft" onClick={() => setQuery('')}>
                  {t('Clear search', 'مسح البحث')}
                </button>
              </div>
              {filteredPpt2.length === 0 && filteredDesigns.length === 0 ? (
                <p className="sd-empty">{t('No matching designs found.', 'لا توجد تصاميم مطابقة.')}</p>
              ) : (
                <>
                  {filteredPpt2.length > 0 && (
                    <div className="sd-ppt2-grid" style={{ marginBottom: 20 }}>
                      {filteredPpt2.map(renderPpt2Card)}
                    </div>
                  )}
                  {filteredDesigns.length > 0 && (
                    <div className="sd-continue-grid">{filteredDesigns.map(renderSavedCard)}</div>
                  )}
                </>
              )}
            </section>
          ) : tab === 'home' ? (
            <>
              <section className="sd-create-row" aria-label={t('Create a design', 'إنشاء تصميم')}>
                {CREATE_TYPES.map((c) => (
                  <button
                    type="button"
                    key={c.en}
                    className="sd-create-tile"
                    onClick={() => onBlank(sizeForCreate(c.sizeId, ar))}
                  >
                    <span className="sd-create-art">{renderCreateArt(c.art)}</span>
                    <span>{t(c.en, c.ar)}</span>
                  </button>
                ))}
              </section>

              <section className="sd-sizes-bar" aria-label={t('All sizes', 'كل المقاسات')}>
                <span className="sd-sizes-label">{t('All sizes', 'كل المقاسات')}</span>
                {SIZE_PRESETS.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className="sd-size-pill"
                    onClick={() =>
                      onBlank({ width: p.width, height: p.height, title: ar ? p.ar : p.en })
                    }
                  >
                    {ar ? p.ar : p.en}
                  </button>
                ))}
              </section>

              <section>
                <div className="sd-sec-head">
                  <h2 className="sd-sec-title">{t('Quick actions', 'إجراءات سريعة')}</h2>
                </div>
                <div className="sd-quick-row">
                  {quick.map((q) => (
                    <button
                      type="button"
                      key={q.en}
                      className="sd-quick-card"
                      style={{ background: q.gradient }}
                      onClick={q.run}
                    >
                      <q.icon />
                      <span>{t(q.en, q.ar)}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Imported Editable PPTX Designs (D:\sueman\ppt2) */}
              {PPT2_IMPORTED_DESIGNS.length > 0 && (
                <section>
                  <div className="sd-sec-head">
                    <div className="sd-sec-title-wrap">
                      <h2 className="sd-sec-title">{t('Imported Editable Designs', 'التصاميم المستوردة القابلة للتحرير')}</h2>
                      <span className="sd-sec-sub">
                        {PPT2_IMPORTED_DESIGNS.length} {t('designs · 100% editable layers', 'تصاميم · طبقات قابلة للتحرير بالكامل')}
                      </span>
                    </div>
                  </div>
                  <div className="sd-ppt2-grid">{PPT2_IMPORTED_DESIGNS.map(renderPpt2Card)}</div>
                </section>
              )}

              {designs.length > 0 && (
                <section>
                  <div className="sd-sec-head">
                    <div className="sd-sec-title-wrap">
                      <h2 className="sd-sec-title">{t('Continue designing', 'تابع التصميم')}</h2>
                      <span className="sd-sec-sub">
                        {storeName} · {designs.length} {t('saved', 'محفوظ')}
                      </span>
                    </div>
                    <button type="button" className="sd-pill sd-pill-soft" onClick={() => onBlank()}>
                      <Plus /> {t('Blank canvas', 'لوحة فارغة')}
                    </button>
                  </div>
                  {loading ? (
                    renderSkeletonCards(4)
                  ) : (
                    <div className="sd-continue-grid">{designs.map(renderSavedCard)}</div>
                  )}
                </section>
              )}
            </>
          ) : tab === 'projects' ? (
            <section>
              <div className="sd-sec-head">
                <div className="sd-sec-title-wrap">
                  <h2 className="sd-sec-title">{t('Projects', 'المشاريع')}</h2>
                  <span className="sd-sec-sub">
                    {storeName} · {designs.length} {t('saved', 'محفوظ')}
                  </span>
                </div>
                <button type="button" className="sd-pill sd-pill-primary" onClick={() => onBlank()}>
                  <Plus /> {t('New design', 'تصميم جديد')}
                </button>
              </div>
              {loading ? (
                renderSkeletonCards(6)
              ) : designs.length === 0 ? (
                <p className="sd-empty">{t('No saved designs yet.', 'لا توجد تصاميم محفوظة بعد.')}</p>
              ) : (
                <div className="sd-continue-grid">{designs.map(renderSavedCard)}</div>
              )}
            </section>
          ) : (
            <section>
              <div className="sd-sec-head">
                <h2 className="sd-sec-title">{t('Trash', 'سلة المهملات')}</h2>
              </div>
              <p className="sd-empty">
                {t('Deleted designs are removed immediately from this store.', 'التصاميم المحذوفة تُزال مباشرة من هذا المتجر.')}
              </p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
});

export default SouqDesignHome;
