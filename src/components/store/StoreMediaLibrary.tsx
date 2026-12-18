import React, { Suspense, lazy, useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Image as ImageIcon,
  Film,
  UploadCloud,
  HardDrive,
  Search,
  Filter,
  Grid,
  List,
  SortAsc,
  Trash2,
  RefreshCw,
  Copy,
  ExternalLink,
  Edit3,
  Check,
  AlertTriangle,
  FileText,
  Tag,
  Folder,
  Layers,
  Sparkles,
  ArrowUpDown,
  Plus,
  Eye,
  CheckCircle2,
  X,
  Maximize2,
  ShieldAlert,
  Boxes,
  ArrowLeft,
  Wand2,
  Video,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import type { MediaAsset, MediaFolderRecord, MediaType, MediaUsage } from '../../types/media';
import { SYSTEM_MEDIA_FOLDERS, mediaFolderLabel } from '../../constants/mediaFolders';
import * as tenantApi from '../../api/tenantApi';
import {
  formatBytes,
  detectMediaType,
  optimizeImageFile,
  extractVideoMetadata,
  getCacheBustedUrl
} from '../../utils/mediaOptimizer';
import { absolutizeMediaUrl, resolveMediaAssetUrl, resolveMediaThumbUrl } from '../../utils/mediaUrl';
import { ConnectedWorkspaceBanner } from '../common/ConnectedWorkspaceBanner';
import { ModernSegmentedTabs } from '../common/ModernSegmentedTabs';
import { isApiEnabled } from '../../api/client';
import { uploadMediaFile, replaceMediaWithFile } from '../../api/tenantApi';
import { CanvaImageStudioModal } from './CanvaImageStudioModal';
import { getStudioQuota } from '../../services/ksaAutomationEngine';
import { AdvanceFeatureComingSoonModal } from '../common/AdvanceFeatureComingSoonModal';
import {
  useAdvanceFeatures,
  type AdvanceFeatureConfig,
} from '../../services/advanceFeaturesService';
import { guardUploadFile, uploadGuardMessage } from '../../utils/uploadFileGuard';
import { isStoreControlEnabled } from '../../services/storeControlService';

const StoreAiStudio = lazy(() =>
  import('./StoreAiStudio').then((m) => ({ default: m.StoreAiStudio })),
);
const StoreAiMediaGenerator = lazy(() =>
  import('./StoreAiMediaGenerator').then((m) => ({ default: m.StoreAiMediaGenerator })),
);
const StoreAiPaymentModal = lazy(() =>
  import('./StoreAiPaymentModal').then((m) => ({ default: m.StoreAiPaymentModal })),
);

type ViewMode = 'grid' | 'list';
type SortOption = 'newest' | 'oldest' | 'largest' | 'smallest' | 'most_used' | 'name';
type MediaAiTool = 'studio' | 'image' | 'video';
type MediaGridCols = 4 | 6 | 8 | 10;

function mediaGridClass(cols: MediaGridCols): string {
  if (cols === 10) return 'grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10';
  if (cols === 8) return 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8';
  if (cols === 4) return 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4';
  return 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6';
}

export const StoreMediaLibrary: React.FC = () => {
  const {
    activeStore,
    currentMedia,
    currentProducts,
    addMediaAsset,
    updateMediaAsset,
    deleteMediaAsset,
    replaceMediaAsset,
    getMediaUsages,
    syncProductImagesToMedia,
    revalidateResource,
  } = useTenant();
  const { locale, t } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const hasArabicScript = (value: string) => /[\u0600-\u06FF]/.test(value);
  const hasLatinScript = (value: string) => /[A-Za-z]/.test(value);

  /** Locale-pure card/list title — no EN+AR mash in one string. */
  const mediaDisplayTitle = useCallback(
    (asset: MediaAsset): string => {
      const meta = (asset.metadata || {}) as {
        productId?: string;
        context?: string;
      };
      const productId = meta.productId ? String(meta.productId) : '';
      if (productId) {
        const prod = currentProducts.find((p) => p.id === productId);
        if (prod) {
          const base = (
            isAr ? prod.nameAr || prod.name : prod.name || prod.nameAr || prod.sku || ''
          ).trim();
          if (base) {
            const ctx = String(meta.context || '');
            if (ctx.startsWith('gallery')) {
              const n = Number(ctx.replace(/\D/g, '')) || 0;
              if (n > 1) {
                return isAr ? `${base} (صورة ${n})` : `${base} (image ${n})`;
              }
            }
            return base;
          }
        }
      }

      let title = String(asset.title || '').trim();
      // Strip legacy bilingual mash from older sync seeds
      title = title
        .replace(/\s*\/\s*الشعار الرسمي\s*/g, '')
        .replace(/\s*\(صورة إضافية\s*\d+\)\s*/g, '')
        .trim();

      const fromFile = String(asset.fileName || '')
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();

      if (isAr) {
        if (title && hasArabicScript(title)) return title;
        return title || fromFile || asset.fileName || '';
      }

      // EN chrome: never show Arabic-only title when Latin alternative exists
      if (title && hasLatinScript(title) && !hasArabicScript(title)) return title;
      if (title && hasLatinScript(title) && hasArabicScript(title)) {
        const parts = title.split(/\s*[\/|]\s*/).map((p) => p.trim()).filter(Boolean);
        const latinOnly = parts.find((p) => hasLatinScript(p) && !hasArabicScript(p));
        if (latinOnly) return latinOnly;
      }
      if (fromFile && hasLatinScript(fromFile)) return fromFile;
      return title || fromFile || asset.fileName || '';
    },
    [currentProducts, isAr],
  );

  const linkedProductForAsset = useCallback(
    (asset: MediaAsset) => {
      const meta = (asset.metadata || {}) as { productId?: string };
      const metaId = meta.productId ? String(meta.productId) : '';
      if (metaId) {
        const byMeta = currentProducts.find((p) => p.id === metaId);
        if (byMeta) return byMeta;
      }
      const usages = getMediaUsages(asset.id, activeStore.id);
      const usage = usages.find(
        (u) =>
          (u.type === 'product_image' ||
            u.type === 'product_gallery' ||
            u.type === 'product_variant') &&
          u.referenceId,
      );
      if (usage?.referenceId) {
        return currentProducts.find((p) => p.id === usage.referenceId) || null;
      }
      return null;
    },
    [activeStore.id, currentProducts, getMediaUsages],
  );

  const productSkuLabel = useCallback(
    (asset: MediaAsset): { sku: string; productName: string } | null => {
      const prod = linkedProductForAsset(asset);
      if (!prod) return null;
      const sku = String(prod.sku || '').trim();
      const productName = (
        isAr ? prod.nameAr || prod.name : prod.name || prod.nameAr || ''
      ).trim();
      if (!sku && !productName) return null;
      return { sku, productName };
    },
    [isAr, linkedProductForAsset],
  );

  const mediaTypeLabel = (fileType: string) => {
    if (fileType === 'video') return isAr ? 'فيديو' : 'Video';
    if (fileType === 'gif') return isAr ? 'صورة متحركة' : 'GIF';
    if (fileType === 'svg') return isAr ? 'رسم' : 'SVG';
    return isAr ? 'صورة' : 'Image';
  };
  const [mediaLoading, setMediaLoading] = useState(false);

  // Live Hostinger media list (fixes blank grid from stale localStorage-only rows)
  useEffect(() => {
    if (!isApiEnabled() || !activeStore?.id) return;
    let cancelled = false;
    setMediaLoading(true);
    void revalidateResource(activeStore.id, 'media')
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setMediaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore.id, revalidateResource]);

  // Layout & Filtering State
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [gridCols, setGridCols] = useState<MediaGridCols>(6);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [customFolders, setCustomFolders] = useState<MediaFolderRecord[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderSaving, setFolderSaving] = useState(false);
  const [editingFolderSlug, setEditingFolderSlug] = useState<string | null>(null);
  const [editFolderDraft, setEditFolderDraft] = useState('');
  const [folderApplying, setFolderApplying] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const systemFolderSlugs = useMemo(
    () => new Set<string>(SYSTEM_MEDIA_FOLDERS.map((f) => f.slug)),
    [],
  );

  const allFolderSlugs = useMemo(() => {
    const slugs = new Set<string>(SYSTEM_MEDIA_FOLDERS.map((f) => f.slug));
    customFolders.forEach((f) => slugs.add(f.slug));
    currentMedia.forEach((m) => {
      if (m.folder) slugs.add(m.folder);
    });
    return Array.from(slugs).sort();
  }, [customFolders, currentMedia]);

  const loadCustomFolders = useCallback(async () => {
    if (!isApiEnabled()) {
      setCustomFolders([]);
      return;
    }
    try {
      const list = await tenantApi.fetchMediaFolders(activeStore.id);
      setCustomFolders(list);
    } catch {
      setCustomFolders([]);
    }
  }, [activeStore.id]);

  useEffect(() => {
    void loadCustomFolders();
  }, [loadCustomFolders]);

  useEffect(() => {
    const refresh = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; url?: string }>).detail;
      if (!detail?.id || !detail.url) return;
      updateMediaAsset(detail.id, {
        originalUrl: detail.url,
        optimizedUrl: detail.url,
        thumbnailUrl: detail.url,
      }, activeStore.id);
    };
    window.addEventListener('unityteck-media-changed', refresh);
    return () => window.removeEventListener('unityteck-media-changed', refresh);
  }, [activeStore.id, updateMediaAsset]);

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    if (!isApiEnabled()) {
      toast(isAr ? 'يتطلب اتصال واجهة البرمجة' : 'API connection required', 'error');
      return;
    }
    setFolderSaving(true);
    try {
      const created = await tenantApi.createMediaFolder(activeStore.id, { name });
      setCustomFolders((prev) => [...prev, created]);
      setNewFolderName('');
      toast(isAr ? 'تم إنشاء المجلد' : 'Folder created', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Create folder failed', 'error');
    } finally {
      setFolderSaving(false);
    }
  };

  const handleDeleteCustomFolder = async (folder: MediaFolderRecord) => {
    if (!isApiEnabled()) return;
    try {
      await tenantApi.deleteMediaFolder(activeStore.id, folder.id, true);
      setCustomFolders((prev) => prev.filter((f) => f.id !== folder.id));
      if (selectedFolder === folder.slug) setSelectedFolder('all');
      if (editingFolderSlug === folder.slug) {
        setEditingFolderSlug(null);
        setEditFolderDraft('');
      }
      toast(isAr ? 'تم حذف المجلد ونقل الملفات إلى عام' : 'Folder deleted; assets moved to General', 'success');
      currentMedia
        .filter((m) => m.folder === folder.slug)
        .forEach((m) => updateMediaAsset(m.id, { folder: 'general' }));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete folder failed', 'error');
    }
  };

  const startEditFolder = (slug: string, currentLabel: string) => {
    setEditingFolderSlug(slug);
    setEditFolderDraft(currentLabel);
  };

  const cancelEditFolder = () => {
    setEditingFolderSlug(null);
    setEditFolderDraft('');
  };

  const applyFolderEdit = async () => {
    const slug = editingFolderSlug;
    const name = editFolderDraft.trim();
    if (!slug || !name) return;
    if (!isApiEnabled()) {
      toast(isAr ? 'يتطلب اتصال واجهة البرمجة' : 'API connection required', 'error');
      return;
    }

    const existing = customFolders.find((f) => f.slug === slug);
    const currentLabel = existing ? existing.name : mediaFolderLabel(slug, isAr);
    if (currentLabel.trim() === name) {
      cancelEditFolder();
      return;
    }

    setFolderApplying(true);
    try {
      if (existing) {
        // Rename only — keep slug so media paths stay stable
        const updated = await tenantApi.updateMediaFolder(activeStore.id, existing.id, { name });
        setCustomFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        if (selectedFolder === slug && updated.slug !== slug) {
          setSelectedFolder(updated.slug);
        }
        if (updated.slug !== slug) {
          currentMedia
            .filter((m) => m.folder === slug)
            .forEach((m) => updateMediaAsset(m.id, { folder: updated.slug }));
          if (selectedAsset?.folder === slug) {
            setSelectedAsset({ ...selectedAsset, folder: updated.slug });
          }
        }
      } else {
        // System / orphan slug: save display-name override with SAME slug
        const created = await tenantApi.createMediaFolder(activeStore.id, { name, slug });
        setCustomFolders((prev) => [...prev, created]);
        if (created.slug !== slug) {
          currentMedia
            .filter((m) => (m.folder || 'general') === slug)
            .forEach((m) => updateMediaAsset(m.id, { folder: created.slug }));
          if (selectedFolder === slug) setSelectedFolder(created.slug);
          if (selectedAsset?.folder === slug) {
            setSelectedAsset({ ...selectedAsset, folder: created.slug });
          }
        }
      }
      cancelEditFolder();
      toast(isAr ? 'تم تطبيق تعديل المجلد' : 'Folder changes applied', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Folder update failed', 'error');
    } finally {
      setFolderApplying(false);
    }
  };
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showOnlyUnused, setShowOnlyUnused] = useState(false);

  // Canva-Style AI Image Studio Modal State
  const [isCanvaStudioOpen, setIsCanvaStudioOpen] = useState(false);
  const [canvaTargetAsset, setCanvaTargetAsset] = useState<MediaAsset | null>(null);
  const [comingSoonModalFeature, setComingSoonModalFeature] = useState<AdvanceFeatureConfig | null>(null);
  const { getFeature } = useAdvanceFeatures();
  const canvaFeat = getFeature('canva_editing');
  const isCanvaHidden = canvaFeat?.mode === 'hidden';
  const isCanvaSoon = canvaFeat?.mode === 'coming_soon';
  const studioQuota = getStudioQuota(activeStore.id);

  /** Media edit pencil → Design Studio (same asset). */
  const openAssetInDesignStudio = (asset?: MediaAsset | null) => {
    const target =
      asset?.fileType === 'image'
        ? asset
        : selectedAsset?.fileType === 'image'
          ? selectedAsset
          : currentMedia.find((m) => m.fileType === 'image') || null;

    if (!target) {
      toast(
        isAr ? 'لا توجد صورة لفتحها في استوديو التصميم' : 'No image available for Design Studio',
        'error',
      );
      return;
    }
    if (isCanvaHidden) {
      toast(
        isAr ? 'استوديو التصميم غير متاح لهذه الباقة' : 'Design Studio is not available on this plan',
        'error',
      );
      return;
    }
    if (isCanvaSoon && canvaFeat) {
      setComingSoonModalFeature(canvaFeat);
      return;
    }
    setIsDetailsOpen(false);
    setCanvaTargetAsset(target);
    setIsCanvaStudioOpen(true);
  };

  const openDesignStudio = () => openAssetInDesignStudio(selectedAsset);

  const [aiTool, setAiTool] = useState<MediaAiTool | null>(null);
  const [aiPayOpen, setAiPayOpen] = useState(false);
  const [aiPayPackages, setAiPayPackages] = useState<
    import('../../services/storeAiSuiteApi').AiPaymentPackage[]
  >([]);
  const [aiPayBank, setAiPayBank] = useState<
    import('../../services/storeAiSuiteApi').BankTransferDetails | null
  >(null);
  const [aiPayOnline, setAiPayOnline] = useState<{
    ready?: boolean;
    gateway?: string;
    methods?: string[];
    status?: string;
  } | null>(null);
  const [aiPayTrial, setAiPayTrial] = useState<
    import('../../services/storeAiSuiteApi').AiTrialStatus | null
  >(null);
  const aiToolsEnabled = isStoreControlEnabled(activeStore.id, 'ai-media');

  const openAiPaymentModal = useCallback(async () => {
    setAiPayOpen(true);
    try {
      const { fetchAiSuiteStatus } = await import('../../services/storeAiSuiteApi');
      const status = await fetchAiSuiteStatus(activeStore.id);
      setAiPayPackages(status.payment_packages || []);
      setAiPayBank(status.bank_transfer_details || null);
      setAiPayOnline(status.online_payment || null);
      setAiPayTrial(status.trial || null);
    } catch {
      /* modal still opens with empty packages → fallback inside modal */
    }
  }, [activeStore.id]);

  const openAiTool = (tool: MediaAiTool) => {
    if (!aiToolsEnabled) {
      toast(
        isAr
          ? 'أدوات الذكاء الاصطناعي غير متاحة لهذا المتجر'
          : 'AI tools are not available for this store',
        'error',
      );
      return;
    }
    setAiTool(tool);
  };

  const closeAiTool = () => {
    setAiTool(null);
    void revalidateResource(activeStore.id, 'media');
  };

  // Sync product catalog images once when Media Library opens
  React.useEffect(() => {
    syncProductImagesToMedia(activeStore.id);
  }, [activeStore.id, syncProductImagesToMedia]);

  // Replace Asset State
  const [replaceTargetAsset, setReplaceTargetAsset] = useState<MediaAsset | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  // Delete Protection Dialog
  const [deleteTargetAsset, setDeleteTargetAsset] = useState<MediaAsset | null>(null);
  const [deleteUsages, setDeleteUsages] = useState<MediaUsage[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Upload Dropzone & Queue
  const [uploadQueue, setUploadQueue] = useState<
    Array<{
      id: string;
      name: string;
      size: number;
      progress: number;
      status: 'optimizing' | 'ready' | 'failed';
      savings?: string;
      thumb?: string;
    }>
  >([]);
  const [isDragging, setIsDragging] = useState(false);
  const mainFileInputRef = useRef<HTMLInputElement>(null);

  // Copied toast state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Calculate Storage & Usage Statistics
  const stats = useMemo(() => {
    let totalBytes = 0;
    let imagesCount = 0;
    let videosCount = 0;
    let gifsCount = 0;
    let unusedCount = 0;

    currentMedia.forEach((asset) => {
      totalBytes += asset.fileSize || 0;
      if (asset.fileType === 'image' || asset.fileType === 'svg') imagesCount++;
      if (asset.fileType === 'video') videosCount++;
      if (asset.fileType === 'gif') gifsCount++;

      const usages = getMediaUsages(asset.id, activeStore.id);
      if (usages.length === 0) unusedCount++;
    });

    return {
      totalCount: currentMedia.length,
      totalBytes,
      imagesCount,
      videosCount,
      gifsCount,
      unusedCount,
    };
  }, [currentMedia, getMediaUsages, activeStore.id]);

  // Filtered & Sorted media
  const processedMedia = useMemo(() => {
    const seen = new Set<string>();
    let list = currentMedia.filter((item) => {
      const id = String(item.id || '');
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    // Filter by type
    if (selectedType !== 'all') {
      list = list.filter((item) => item.fileType === selectedType);
    }

    // Filter by folder
    if (selectedFolder !== 'all') {
      list = list.filter((item) => (item.folder || 'general') === selectedFolder);
    }

    // Filter by Unused
    if (showOnlyUnused) {
      list = list.filter((item) => {
        const usages = getMediaUsages(item.id, activeStore.id);
        return usages.length === 0;
      });
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((m) => {
        const linked = linkedProductForAsset(m);
        const skuHit =
          String(linked?.sku || '')
            .toLowerCase()
            .includes(q) ||
          (linked?.variations || []).some((v) =>
            String(v.sku || '')
              .toLowerCase()
              .includes(q),
          );
        const nameHit =
          String(linked?.name || '')
            .toLowerCase()
            .includes(q) ||
          String(linked?.nameAr || '')
            .toLowerCase()
            .includes(q);
        return (
          m.fileName.toLowerCase().includes(q) ||
          m.title?.toLowerCase().includes(q) ||
          m.altText?.toLowerCase().includes(q) ||
          m.caption?.toLowerCase().includes(q) ||
          m.tags?.some((t) => t.toLowerCase().includes(q)) ||
          skuHit ||
          nameHit
        );
      });
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime();
      }
      if (sortBy === 'largest') {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      if (sortBy === 'smallest') {
        return (a.fileSize || 0) - (b.fileSize || 0);
      }
      if (sortBy === 'most_used') {
        const uA = getMediaUsages(a.id, activeStore.id).length;
        const uB = getMediaUsages(b.id, activeStore.id).length;
        return uB - uA;
      }
      if (sortBy === 'name') {
        return a.fileName.localeCompare(b.fileName);
      }
      return 0;
    });

    return list;
  }, [
    currentMedia,
    selectedType,
    selectedFolder,
    showOnlyUnused,
    searchQuery,
    sortBy,
    getMediaUsages,
    activeStore.id,
    linkedProductForAsset,
  ]);

  // Upload handler with client-side WebP compression & poster generation
  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const allowed: File[] = [];
    for (const file of fileArray) {
      const checked = guardUploadFile(file, 'media_library', { maxBytes: 35 * 1024 * 1024 });
      if (!checked.ok) {
        toast(uploadGuardMessage(checked, isAr), 'error');
        continue;
      }
      allowed.push(checked.file);
    }
    if (allowed.length === 0) return;

    const newQueueItems = allowed.map((file, idx) => ({
      id: `queue-${Date.now()}-${idx}`,
      name: file.name,
      size: file.size,
      progress: 30,
      status: 'optimizing' as const,
    }));
    setUploadQueue((prev) => [...newQueueItems, ...prev]);

    for (let i = 0; i < allowed.length; i++) {
      const file = allowed[i];
      const qId = newQueueItems[i].id;
      const type = detectMediaType(file.type, file.name);

      // Check video size limit (max 35MB for web streaming speed)
      if (type === 'video' && file.size > 35 * 1024 * 1024) {
        toast(
          isAr
            ? `حجم الفيديو "${file.name}" كبير جداً (${formatBytes(file.size)}). الحد الأقصى المسموح 35 ميجابايت لضمان سرعة تحميل المتجر.`
            : `Video "${file.name}" exceeds 35MB limit (${formatBytes(file.size)}). Please compress video or use web format to keep store fast.`,
          'error',
        );
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === qId ? { ...item, status: 'failed', progress: 100 } : item,
          ),
        );
        continue;
      }

      try {
        if (type === 'image' || type === 'gif' || type === 'svg') {
          let optimizedResult;
          if (type === 'image') {
            optimizedResult = await optimizeImageFile(file);
          } else {
            const dataUrl = await new Promise<string>((res) => {
              const reader = new FileReader();
              reader.onload = (e) => res(e.target?.result as string);
              reader.readAsDataURL(file);
            });
            optimizedResult = {
              file,
              dataUrl,
              webpUrl: dataUrl,
              thumbnailDataUrl: dataUrl,
              width: 800,
              height: 800,
              originalSize: file.size,
              compressedSize: file.size,
              savingsPct: 0,
            };
          }

          let serverAsset: MediaAsset | null = null;
          const uploadTargetFile = optimizedResult.file || file;
          if (isApiEnabled() && activeStore) {
            try {
              serverAsset = await uploadMediaFile(activeStore.id, uploadTargetFile, {
                folder: selectedFolder !== 'all' ? selectedFolder : 'general',
              });
            } catch (apiErr) {
              console.warn('API multipart upload failed, using local asset:', apiErr);
            }
          }

          const localThumb = optimizedResult.thumbnailDataUrl || optimizedResult.dataUrl;
          const serverOriginal = serverAsset?.originalUrl
            ? absolutizeMediaUrl(serverAsset.originalUrl, activeStore.id)
            : '';
          const serverThumb = serverAsset?.thumbnailUrl
            ? absolutizeMediaUrl(serverAsset.thumbnailUrl, activeStore.id)
            : '';
          // Prefer local thumb so grid never goes blank if /storage is slow/404 on Vite.
          const displayThumb = localThumb || serverThumb || serverOriginal;
          const displayOriginal = serverOriginal || optimizedResult.dataUrl;
          const displayOptimized =
            (serverAsset?.optimizedUrl
              ? absolutizeMediaUrl(serverAsset.optimizedUrl, activeStore.id)
              : '') ||
            optimizedResult.webpUrl ||
            displayOriginal;

          setUploadQueue((prev) =>
            prev.map((item) =>
              item.id === qId
                ? {
                    ...item,
                    progress: 100,
                    status: 'ready',
                    savings:
                      optimizedResult.savingsPct > 0
                        ? `-${optimizedResult.savingsPct}% WebP`
                        : 'WebP',
                    thumb: displayThumb,
                  }
                : item,
            ),
          );

          const newAsset = addMediaAsset({
            fileName: file.name,
            title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
            fileType: type,
            mimeType: serverAsset?.mimeType || file.type || 'image/jpeg',
            fileSize: serverAsset?.fileSize || optimizedResult.compressedSize,
            width: serverAsset?.width || optimizedResult.width,
            height: serverAsset?.height || optimizedResult.height,
            originalUrl: displayOriginal,
            optimizedUrl: displayOptimized,
            webpUrl:
              (serverAsset?.webpUrl
                ? absolutizeMediaUrl(serverAsset.webpUrl, activeStore.id)
                : '') ||
              optimizedResult.webpUrl ||
              displayOptimized,
            thumbnailUrl: displayThumb,
            folder: selectedFolder !== 'all' ? selectedFolder : 'general',
            tags: [type, activeStore.category?.toLowerCase() || 'general'],
            processingStatus: 'ready',
            optimizationStatus: 'optimized',
            source: 'upload',
            metadata: {
              originalSize: file.size,
              compressionRatio: `${optimizedResult.savingsPct}% saved`,
              serverId: serverAsset?.id,
            },
          });

          setSelectedAsset(newAsset);
        } else if (type === 'video') {
          const videoMeta = await extractVideoMetadata(file);
          let serverAsset: MediaAsset | null = null;
          if (isApiEnabled() && activeStore) {
            try {
              serverAsset = await uploadMediaFile(activeStore.id, file, {
                folder: selectedFolder !== 'all' ? selectedFolder : 'marketing',
              });
            } catch (apiErr) {
              console.warn('API multipart upload failed for video, using local asset:', apiErr);
            }
          }

          const localDataUrl = await new Promise<string>((res) => {
            const reader = new FileReader();
            reader.onload = (e) => res(e.target?.result as string);
            reader.readAsDataURL(file);
          });
          const serverOriginal = serverAsset?.originalUrl
            ? absolutizeMediaUrl(serverAsset.originalUrl, activeStore.id)
            : '';
          const dataUrl = serverOriginal || localDataUrl;
          const poster =
            videoMeta.posterUrl ||
            (serverAsset?.posterUrl
              ? absolutizeMediaUrl(serverAsset.posterUrl, activeStore.id)
              : '') ||
            (serverAsset?.thumbnailUrl
              ? absolutizeMediaUrl(serverAsset.thumbnailUrl, activeStore.id)
              : '');

          setUploadQueue((prev) =>
            prev.map((item) =>
              item.id === qId
                ? {
                    ...item,
                    progress: 100,
                    status: 'ready',
                    savings: 'Web Streaming',
                    thumb: poster || dataUrl,
                  }
                : item,
            ),
          );

          const newAsset = addMediaAsset({
            fileName: file.name,
            title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
            fileType: 'video',
            mimeType: serverAsset?.mimeType || file.type || 'video/mp4',
            fileSize: serverAsset?.fileSize || file.size,
            width: serverAsset?.width || videoMeta.width,
            height: serverAsset?.height || videoMeta.height,
            duration: videoMeta.duration,
            originalUrl: dataUrl,
            optimizedUrl:
              (serverAsset?.optimizedUrl
                ? absolutizeMediaUrl(serverAsset.optimizedUrl, activeStore.id)
                : '') || dataUrl,
            posterUrl: poster,
            thumbnailUrl: poster || dataUrl,
            folder: selectedFolder !== 'all' ? selectedFolder : 'marketing',
            tags: ['video', 'marketing'],
            processingStatus: 'ready',
            optimizationStatus: 'optimized',
            source: 'upload',
            metadata: { serverId: serverAsset?.id },
          });

          setSelectedAsset(newAsset);
        }
      } catch (err) {
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === qId ? { ...item, status: 'failed', progress: 100 } : item,
          ),
        );
      }
    }

    toast(
      isAr
        ? 'تم رفع وتحسين ملفات الوسائط بنجاح'
        : 'Media files uploaded & optimized successfully',
      'success',
    );
  };

  // Replace Asset Flow
  const handleTriggerReplace = (asset: MediaAsset) => {
    setReplaceTargetAsset(asset);
    replaceInputRef.current?.click();
  };

  const handleExecuteReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetAsset) return;
    const checked = guardUploadFile(file, 'media_library', { maxBytes: 35 * 1024 * 1024 });
    if (!checked.ok) {
      toast(uploadGuardMessage(checked, isAr), 'error');
      e.target.value = '';
      return;
    }
    const safeFile = checked.file;

    const type = detectMediaType(safeFile.type, safeFile.name);

    let optResult: any = null;
    let targetUploadFile = safeFile;

    if (type === 'image') {
      optResult = await optimizeImageFile(safeFile);
      targetUploadFile = optResult.file;
    }

    if (isApiEnabled() && activeStore) {
      try {
        const replaceRes = await replaceMediaWithFile(activeStore.id, replaceTargetAsset.id, targetUploadFile);
        if (replaceRes?.url) {
          replaceMediaAsset(replaceTargetAsset.id, {
            url: replaceRes.url,
            optimizedUrl: replaceRes.url,
            webpUrl: replaceRes.url,
            thumbnailUrl: replaceRes.url,
            fileName: targetUploadFile.name,
            fileSize: optResult?.compressedSize || file.size,
            fileType: type,
            mimeType: targetUploadFile.type || 'image/webp',
          });

          toast(
            isAr
              ? 'تم استبدال الملف وتحديث جميع مواضع الاستخدام مع تفريغ الكاش القديم فورا!'
              : 'Media replaced successfully! All product/banner references updated with 0ms cache refresh.',
            'success',
          );
          setReplaceTargetAsset(null);
          return;
        }
      } catch (err) {
        console.warn('API replaceMediaWithFile failed, falling back to local replace:', err);
      }
    }

    if (type === 'image') {
      const opt = optResult || (await optimizeImageFile(file));
      replaceMediaAsset(replaceTargetAsset.id, {
        url: opt.dataUrl,
        optimizedUrl: opt.webpUrl,
        webpUrl: opt.webpUrl,
        thumbnailUrl: opt.thumbnailDataUrl,
        fileName: opt.file.name,
        fileSize: opt.compressedSize,
        width: opt.width,
        height: opt.height,
        mimeType: 'image/webp',
        fileType: 'image',
      });
    } else {
      const dataUrl = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onload = (ev) => res(ev.target?.result as string);
        reader.readAsDataURL(file);
      });
      replaceMediaAsset(replaceTargetAsset.id, {
        url: dataUrl,
        optimizedUrl: dataUrl,
        thumbnailUrl: dataUrl,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'video/mp4',
        fileType: type,
      });
    }

    toast(
      isAr
        ? 'تم استبدال الملف وتحديث جميع مواضع الاستخدام مع تفريغ الكاش القديم فورا!'
        : 'Media replaced successfully! All product/banner references updated with 0ms cache refresh.',
      'success',
    );
    setReplaceTargetAsset(null);
  };

  // Delete with protection check
  const handleRequestDelete = (asset: MediaAsset) => {
    const usages = getMediaUsages(asset.id, activeStore.id);
    setDeleteTargetAsset(asset);
    setDeleteUsages(usages);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetAsset) return;
    deleteMediaAsset(deleteTargetAsset.id);
    setIsDeleteModalOpen(false);
    if (selectedAsset?.id === deleteTargetAsset.id) {
      setSelectedAsset(null);
      setIsDetailsOpen(false);
    }
    toast(
      isAr ? 'تم حذف الملف من مكتبة الوسائط' : 'Media asset deleted from library',
      'info',
    );
    setDeleteTargetAsset(null);
  };

  // Quick Copy Helper — copies image/file URL for paste (Ctrl+V) elsewhere
  const copyToClipboard = (text: string, key: string) => {
    const value = String(text || '').trim();
    if (!value) {
      toast(isAr ? 'لا يوجد رابط للنسخ' : 'No link to copy', 'error');
      return;
    }
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast(
      isAr
        ? 'تم نسخ رابط الصورة — الصقه بـ Ctrl+V في المنتج أو البانر أو الواتساب'
        : 'Image URL copied — paste with Ctrl+V in product, banner, or WhatsApp',
      'success',
    );
  };

  const copyAssetUrl = (asset: MediaAsset) => {
    const url =
      resolveMediaAssetUrl(asset) ||
      absolutizeMediaUrl(asset.originalUrl || '', asset.storeId) ||
      asset.originalUrl;
    copyToClipboard(url, `url-${asset.id}`);
  };

  if (aiTool) {
    const toolTitle =
      aiTool === 'studio'
        ? isAr
          ? 'استوديو الصور'
          : 'Image Studio'
        : aiTool === 'video'
          ? isAr
            ? 'مولّد الفيديو بالذكاء الاصطناعي'
            : 'AI Video Generator'
          : isAr
            ? 'مولّد الصور بالذكاء الاصطناعي'
            : 'AI Image Generator';

    return (
      <div
        className="u-page p-4 sm:p-6 space-y-4 max-w-[1600px] mx-auto min-w-0 w-full"
        style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          className="flex items-center justify-between gap-3 p-3 rounded-2xl border"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <button
            type="button"
            onClick={closeAiTool}
            className="inline-flex items-center gap-1.5 text-xs font-black cursor-pointer hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {isAr ? 'العودة لمكتبة الوسائط' : 'Back to Media Library'}
          </button>
          <span className="text-xs font-black flex items-center gap-1.5 min-w-0" style={{ color: 'var(--text)' }}>
            {aiTool === 'video' ? (
              <Video className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            ) : aiTool === 'studio' ? (
              <ImageIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            ) : (
              <Wand2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            )}
            <span className="truncate">{toolTitle}</span>
          </span>
        </div>
        <ModernSegmentedTabs
          value={aiTool}
          onChange={(id) => openAiTool(id as MediaAiTool)}
          aria-label={isAr ? 'أدوات الوسائط' : 'Media tools'}
          items={[
            { id: 'studio', label: isAr ? 'استوديو الصور' : 'Image Studio', icon: ImageIcon },
            { id: 'image', label: isAr ? 'مولّد الصور' : 'AI Image Generator', icon: Wand2 },
            { id: 'video', label: isAr ? 'مولّد الفيديو' : 'AI Video Generator', icon: Video },
          ]}
        />
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center min-h-[320px] gap-3">
              <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
              <span className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'جاري فتح الأداة...' : 'Opening tool...'}
              </span>
            </div>
          }
        >
          {aiTool === 'studio' ? (
            <StoreAiStudio />
          ) : (
            <StoreAiMediaGenerator
              key={aiTool}
              initialKind={aiTool === 'video' ? 'video' : 'image'}
              onPaymentRequired={() => {
                void openAiPaymentModal();
              }}
            />
          )}
        </Suspense>
        {aiPayOpen ? (
          <Suspense fallback={null}>
            <StoreAiPaymentModal
              isOpen={aiPayOpen}
              onClose={() => setAiPayOpen(false)}
              isAr={isAr}
              storeId={activeStore.id}
              packages={aiPayPackages}
              bankDetails={aiPayBank}
              onlinePayment={aiPayOnline}
              trial={aiPayTrial}
              onPaymentSuccess={() => {
                setAiPayOpen(false);
                toast(
                  isAr ? 'تم إرسال طلب الدفع — بانتظار المراجعة' : 'Payment submitted — awaiting review',
                  'success',
                );
              }}
            />
          </Suspense>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="u-page p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto min-w-0 w-full"
      style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
    >
      {/* ── Hidden file input for Replace ── */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,.gif,.svg"
        className="hidden"
        onChange={handleExecuteReplace}
      />
      <input
        ref={mainFileInputRef}
        type="file"
        multiple
        accept="image/*,video/mp4,video/webm,.gif,.svg"
        className="hidden"
        onChange={(e) => e.target.files && handleUploadFiles(e.target.files)}
      />

      {/* ── Page Header ── */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-1" data-page-title-block>
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shadow-xs border"
              style={{
                background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                color: 'var(--accent)',
              }}
            >
              <ImageIcon className="w-4 h-4" strokeWidth={2.25} />
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {isAr ? 'مكتبة الوسائط' : 'Media Library'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'رفع وتحسين الصور والفيديو، وتتبع مواضع الاستخدام.'
              : 'Upload & optimize images/videos, and track where files are used.'}
          </p>
        </div>

        {/* Top actions */}
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          {!isCanvaHidden && (
            <button
              type="button"
              onClick={openDesignStudio}
              className="group relative overflow-hidden inline-flex items-center gap-2.5 ps-2 pe-3.5 py-1.5 rounded-2xl text-white cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              style={{
                background: isCanvaSoon
                  ? 'linear-gradient(135deg, #d97706 0%, #b45309 100%)'
                  : 'var(--portal-cta)',
                boxShadow: isCanvaSoon
                  ? '0 10px 28px color-mix(in srgb, #d97706 35%, transparent)'
                  : '0 10px 28px color-mix(in srgb, var(--accent) 32%, transparent)',
              }}
              title={
                isAr
                  ? 'استوديو التصميم وعزل الخلفية'
                  : 'Design studio & background cutout'
              }
            >
              <span
                className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background:
                    'linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.22) 50%, transparent 65%)',
                }}
                aria-hidden
              />
              <span
                className="u-media-studio-mark relative z-[1] w-9 h-9 rounded-xl flex items-center justify-center shadow-inner shrink-0 border"
                style={{
                  background: '#ffffff',
                  borderColor: 'rgba(255,255,255,0.55)',
                  color: 'var(--accent, #1d8b94)',
                }}
              >
                <Sparkles
                  className="w-4 h-4 shrink-0"
                  strokeWidth={2.25}
                  style={{ color: 'var(--accent, #1d8b94)', stroke: 'currentColor' }}
                  aria-hidden
                />
              </span>
              <span className="relative z-[1] flex flex-col items-start min-w-0 leading-tight text-start">
                <span className="text-[12px] sm:text-[13px] font-black tracking-tight">
                  {isAr ? 'استوديو التصميم' : 'Design Studio'}
                </span>
                <span className="text-[10px] font-semibold text-white/85 truncate max-w-[9.5rem] sm:max-w-none">
                  {isCanvaSoon
                    ? isAr
                      ? canvaFeat?.comingSoonTagAr || 'قريباً'
                      : canvaFeat?.comingSoonTagEn || 'Coming soon'
                    : isAr
                      ? 'عزل الخلفية والتعديلات'
                      : 'Cutout & creative edit'}
                </span>
              </span>
              <span className="relative z-[1] ms-0.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-white/20 border border-white/30 tabular-nums shrink-0">
                {studioQuota.usedToday}/{studioQuota.dailyLimit}
              </span>
            </button>
          )}

          <ModernSegmentedTabs
            onChange={(id) => openAiTool(id as MediaAiTool)}
            aria-label={isAr ? 'أدوات الذكاء الاصطناعي' : 'AI media tools'}
            items={[
              { id: 'studio', label: isAr ? 'استوديو الصور' : 'Image Studio', icon: ImageIcon },
              { id: 'image', label: isAr ? 'مولّد الصور' : 'AI Image Generator', icon: Wand2 },
              { id: 'video', label: isAr ? 'مولّد الفيديو' : 'AI Video Generator', icon: Video },
            ]}
          />

          <button
            type="button"
            onClick={() => mainFileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-md flex items-center gap-2 cursor-pointer transition-all hover:opacity-90 unity-btn-primary"
          >
            <UploadCloud className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden />
            <span>{isAr ? 'رفع وسائط' : 'Upload media'}</span>
          </button>
        </div>
      </div>

      {/* ── Connected Local Project Workspace Banner ── */}
      <ConnectedWorkspaceBanner page="media" />

      {/* ── Storage & Insights Metric Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          className="p-4 rounded-2xl border shadow-xs space-y-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'إجمالي الملفات' : 'Total Assets'}</span>
            <Layers className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-xl font-black">{stats.totalCount}</div>
        </div>

        <div
          className="p-4 rounded-2xl border shadow-xs space-y-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'المساحة المستخدمة' : 'Storage Used'}</span>
            <HardDrive className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-xl font-black font-mono">{formatBytes(stats.totalBytes)}</div>
        </div>

        <div
          className="p-4 rounded-2xl border shadow-xs space-y-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'الصور العادية' : 'Optimized Images'}</span>
            <ImageIcon className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-black">{stats.imagesCount}</div>
        </div>

        <div
          className="p-4 rounded-2xl border shadow-xs space-y-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'فيديوهات' : 'Videos'}</span>
            <Film className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-black">{stats.videosCount}</div>
        </div>

        <div
          className="p-4 rounded-2xl border shadow-xs space-y-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'صور متحركة' : 'GIFs'}</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="text-xl font-black">{stats.gifsCount}</div>
        </div>

        <div
          onClick={() => setShowOnlyUnused((v) => !v)}
          className={`p-4 rounded-2xl border shadow-xs space-y-1 cursor-pointer transition-all ${
            showOnlyUnused ? 'ring-2 ring-amber-500 bg-amber-500/10' : ''
          }`}
          style={{
            background: showOnlyUnused ? undefined : 'var(--surface)',
            borderColor: showOnlyUnused ? 'var(--accent)' : 'var(--border)',
          }}
        >
          <div className="flex items-center justify-between text-muted text-[11px] font-bold">
            <span>{isAr ? 'غير مستخدمة' : 'Unused Assets'}</span>
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-500">{stats.unusedCount}</div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <aside
          className="w-full lg:w-56 shrink-0 p-4 rounded-2xl border space-y-2.5 lg:sticky lg:top-3 lg:z-20 lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wide text-muted">
              {isAr ? 'المجلدات' : 'Folders'}
            </span>
            <Folder className="w-4 h-4 text-muted" />
          </div>
          <button
            type="button"
            onClick={() => {
              cancelEditFolder();
              setSelectedFolder('all');
            }}
            className={`w-full text-start px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
              selectedFolder === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isAr ? 'جميع الأقسام' : 'All folders'}
          </button>
          {allFolderSlugs.map((slug) => {
            const custom = customFolders.find((f) => f.slug === slug);
            const count = currentMedia.filter((m) => (m.folder || 'general') === slug).length;
            if (count === 0 && selectedFolder !== slug && !custom) return null;
            const label = custom ? custom.name : mediaFolderLabel(slug, isAr);
            const isSystem = systemFolderSlugs.has(slug);
            const isEditing = editingFolderSlug === slug;

            if (isEditing) {
              return (
                <div
                  key={slug}
                  className="rounded-xl border p-2 space-y-2"
                  style={{ borderColor: 'var(--accent)', background: 'var(--bg)' }}
                >
                  <input
                    type="text"
                    value={editFolderDraft}
                    onChange={(e) => setEditFolderDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void applyFolderEdit();
                      }
                      if (e.key === 'Escape') cancelEditFolder();
                    }}
                    autoFocus
                    className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border focus:outline-none focus:border-[var(--accent)]"
                    style={{
                      background: 'var(--input-bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--input-fg)',
                    }}
                    aria-label={isAr ? 'اسم المجلد' : 'Folder name'}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={folderApplying || !editFolderDraft.trim()}
                      onClick={() => void applyFolderEdit()}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-black text-white disabled:opacity-50 unity-btn-primary flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {folderApplying
                        ? isAr
                          ? 'جارٍ…'
                          : 'Saving…'
                        : isAr
                          ? 'تطبيق'
                          : 'Apply'}
                    </button>
                    <button
                      type="button"
                      disabled={folderApplying}
                      onClick={cancelEditFolder}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={slug} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedFolder(slug)}
                  className={`flex-1 min-w-0 text-start px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    selectedFolder === slug
                      ? 'bg-[var(--accent)] text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="break-words">{label}</span>
                  <span className="opacity-70 ms-1">({count})</span>
                </button>
                <button
                  type="button"
                  title={isAr ? 'إعادة تسمية المجلد' : 'Rename folder'}
                  onClick={() => startEditFolder(slug, label)}
                  className="p-1.5 rounded-lg shrink-0 hover:bg-slate-100 dark:hover:bg-slate-800"
                  style={{ color: 'var(--accent)' }}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                {custom && !isSystem ? (
                  <button
                    type="button"
                    title={isAr ? 'حذف المجلد' : 'Delete folder'}
                    onClick={() => void handleDeleteCustomFolder(custom)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            );
          })}
          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateFolder();
                }
              }}
              placeholder={isAr ? 'مجلد جديد…' : 'New folder…'}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--border)',
                color: 'var(--input-fg)',
              }}
            />
            <button
              type="button"
              disabled={folderSaving || !newFolderName.trim()}
              onClick={() => void handleCreateFolder()}
              className="w-full py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50 flex items-center justify-center gap-1 unity-btn-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              {isAr ? 'إنشاء مجلد' : 'Create folder'}
            </button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-4 w-full">
      {/* ── Drag & Drop Fast Upload Banner ── */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) {
            handleUploadFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => mainFileInputRef.current?.click()}
        className={`p-6 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all ${
          isDragging ? 'scale-[1.005]' : 'hover:bg-slate-50 dark:hover:bg-slate-900/30'
        }`}
        style={{
          background: 'var(--surface)',
          borderColor: isDragging ? 'var(--accent)' : 'var(--border)',
          boxShadow: isDragging ? '0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent)' : undefined,
        }}
      >
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
              color: 'var(--accent)',
            }}
          >
            <UploadCloud className="w-6 h-6" />
          </div>
          <div className="text-center sm:text-start min-w-0">
            <div className="font-extrabold text-sm flex flex-wrap items-center justify-center sm:justify-start gap-2" style={{ color: 'var(--text)' }}>
              <span>
                {isAr
                  ? 'اسحب الملفات هنا أو اضغط للرفع والتحسين التلقائي'
                  : 'Drag & drop here, or click to upload & optimize'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                {isAr ? 'مضغوط تلقائياً بالكيلوبايت' : 'Auto AI KB Optimized'}
              </span>
            </div>
            <p className="text-[11px] text-muted mt-0.5">
              {isAr
                ? 'تحويل ذكي للصور إلى WebP بحجم خفيف، وتقييد الفيديوهات حتى 35 ميجابايت.'
                : 'Smart WebP in KB range. Videos capped at 35MB for fast storefront speed.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Filters, Search & Sort Control Strip ── */}
      <div
        className="p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {/* Search Bar */}
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'بحث بالاسم، رمز المنتج، الوسم، النص البديل...'
                : 'Search by file name, SKU, tag, alt text...'
            }
            className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--border)',
              color: 'var(--input-fg)',
            }}
          />
        </div>

        {/* Media Type Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}>
          {(['all', 'image', 'video', 'gif'] as const).map((tId) => (
            <button
              key={tId}
              type="button"
              onClick={() => setSelectedType(tId)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedType === tId
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-muted hover:text-white'
              }`}
            >
              {tId === 'all'
                ? isAr
                  ? 'الكل'
                  : 'All'
                : tId === 'image'
                  ? isAr
                    ? 'صور'
                    : 'Images'
                  : tId === 'video'
                    ? isAr
                      ? 'فيديو'
                      : 'Videos'
                    : isAr
                      ? 'صور متحركة'
                      : 'GIFs'}
            </button>
          ))}
        </div>

        {/* Folder Selector */}
        <select
          value={selectedFolder}
          onChange={(e) => setSelectedFolder(e.target.value)}
          className="px-3 py-2 text-xs font-bold rounded-xl border focus:outline-none cursor-pointer"
          style={{
            background: 'var(--input-bg)',
            borderColor: 'var(--border)',
            color: 'var(--input-fg)',
          }}
        >
          <option value="all">{isAr ? 'جميع الأقسام' : 'All Folders'}</option>
          {allFolderSlugs.map((slug) => {
            const custom = customFolders.find((f) => f.slug === slug);
            return (
              <option key={slug} value={slug}>
                {custom ? custom.name : mediaFolderLabel(slug, isAr)}
              </option>
            );
          })}
        </select>

        {/* Sort Selector */}
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 text-xs font-bold rounded-xl border focus:outline-none cursor-pointer"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--border)',
              color: 'var(--input-fg)',
            }}
          >
            <option value="newest">{isAr ? 'الأحدث أولاً' : 'Newest'}</option>
            <option value="oldest">{isAr ? 'الأقدم أولاً' : 'Oldest'}</option>
            <option value="largest">{isAr ? 'الأكبر حجماً' : 'Largest size'}</option>
            <option value="smallest">{isAr ? 'الأصغر حجماً' : 'Smallest size'}</option>
            <option value="most_used">{isAr ? 'الأكثر استخداماً' : 'Most used'}</option>
            <option value="name">{isAr ? 'أبجدياً' : 'Alphabetical'}</option>
          </select>

          {viewMode === 'grid' ? (
            <div
              className="flex items-center p-0.5 rounded-xl border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              role="group"
              aria-label={isAr ? 'عدد الصور في الصف' : 'Images per row'}
              title={isAr ? 'عدد الصور في الصف' : 'Images per row'}
            >
              {([4, 6, 8, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setGridCols(n)}
                  className="min-w-[1.75rem] px-1.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                  style={
                    gridCols === n
                      ? { background: 'var(--accent)', color: '#fff' }
                      : { color: 'var(--muted)' }
                  }
                  title={isAr ? `${n} في الصف` : `${n} per row`}
                  aria-pressed={gridCols === n}
                >
                  {n}
                </button>
              ))}
            </div>
          ) : null}

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'grid' ? 'bg-slate-200 dark:bg-slate-700' : 'opacity-60 hover:opacity-100'
              }`}
              title={isAr ? 'عرض الشبكة' : 'Grid view'}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'list' ? 'bg-slate-200 dark:bg-slate-700' : 'opacity-60 hover:opacity-100'
              }`}
              title={isAr ? 'عرض القائمة' : 'List view'}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Media Content Area ── */}
      {mediaLoading && processedMedia.length === 0 ? (
        <div
          className="p-12 rounded-3xl border text-center space-y-3"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <RefreshCw className="w-8 h-8 mx-auto text-[var(--accent)] animate-spin" />
          <p className="text-xs font-bold text-muted">
            {isAr ? 'جاري تحميل مكتبة الوسائط…' : 'Loading media library…'}
          </p>
        </div>
      ) : processedMedia.length === 0 ? (
        <div
          className="p-12 rounded-3xl border text-center space-y-3"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <ImageIcon className="w-8 h-8" />
          </div>
          <h3 className="font-black text-base" style={{ color: 'var(--text)' }}>
            {isAr ? 'لم يتم العثور على أي وسائط مطابقة' : 'No matching media assets found'}
          </h3>
          <p className="text-xs text-muted max-w-md mx-auto">
            {isAr
              ? 'جرّب تغيير خيارات البحث أو الفلتر، أو قم برفع وسائط جديدة بالضغط على زر الرفع.'
              : 'Try clearing your search terms or filters, or upload new files to your store library.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* ── GRID VIEW ── */
        <div className={`grid ${mediaGridClass(gridCols)} gap-3 sm:gap-4`}>
          {processedMedia.map((asset) => {
            const usages = getMediaUsages(asset.id, activeStore.id);
            const isSelected = selectedAsset?.id === asset.id;
            const cardTitle = mediaDisplayTitle(asset);
            const skuInfo = productSkuLabel(asset);

            return (
              <div
                key={asset.id}
                onClick={() => {
                  setSelectedAsset(asset);
                  setIsDetailsOpen(true);
                }}
                className={`group rounded-2xl border overflow-hidden transition-all duration-200 cursor-pointer flex flex-col shadow-2xs hover:shadow-md ${
                  isSelected ? 'scale-[0.99]' : 'hover:border-slate-400 dark:hover:border-slate-600'
                }`}
                style={{
                  background: 'var(--surface)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  boxShadow: isSelected ? '0 0 0 2px var(--accent)' : undefined,
                }}
              >
                {/* Thumbnail */}
                <div className="relative aspect-square w-full bg-slate-100 dark:bg-slate-900/60 overflow-hidden flex items-center justify-center">
                  {asset.fileType === 'video' ? (
                    <div className="relative w-full h-full flex items-center justify-center">
                      {asset.posterUrl || asset.thumbnailUrl ? (
                        <img
                          src={asset.posterUrl || asset.thumbnailUrl}
                          alt={asset.fileName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-10 h-10 text-slate-400" />
                      )}
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                          <Film className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                        </div>
                      </div>
                    </div>
                  ) : resolveMediaThumbUrl(asset) || resolveMediaAssetUrl(asset) ? (
                    <img
                      src={resolveMediaThumbUrl(asset) || resolveMediaAssetUrl(asset)}
                      alt={asset.altText || asset.fileName}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        const el = e.target as HTMLImageElement;
                        const fallback = resolveMediaAssetUrl(asset);
                        if (fallback && el.src !== fallback) {
                          el.src = fallback;
                          return;
                        }
                        el.style.display = 'none';
                        const ph = el.nextElementSibling as HTMLElement | null;
                        if (ph) ph.classList.remove('hidden');
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <ImageIcon className="w-8 h-8" />
                    </div>
                  )}
                  <div className="hidden w-full h-full absolute inset-0 flex items-center justify-center text-slate-400 bg-slate-100 dark:bg-slate-900">
                    <ImageIcon className="w-8 h-8" />
                  </div>

                  {/* Badges */}
                  <span className="absolute top-2.5 start-2.5 px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-black/70 backdrop-blur-xs text-white tracking-wide">
                    {mediaTypeLabel(asset.fileType)}
                  </span>

                  {/* Usage Badge — Holst accent, not blue brand */}
                  {usages.length > 0 ? (
                    <span
                      className="absolute top-2.5 end-2.5 px-2 py-0.5 rounded-md text-[9px] font-bold text-white shadow-xs"
                      style={{ background: 'var(--accent)' }}
                    >
                      {usages.length} {isAr ? 'موضع' : 'used'}
                    </span>
                  ) : (
                    <span className="absolute top-2.5 end-2.5 px-2 py-0.5 rounded-md text-[9px] font-bold bg-amber-500/90 text-slate-950 shadow-xs">
                      {isAr ? 'غير مستخدم' : 'Unused'}
                    </span>
                  )}

                  {/* Quick actions — high contrast hover (dark icon on white) */}
                  <div
                    className={`absolute inset-x-0 bottom-0 z-10 p-1.5 sm:p-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-wrap items-center justify-center gap-1.5 transition-opacity ${
                      isSelected
                        ? 'opacity-100'
                        : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                    }`}
                  >
                    {asset.fileType === 'image' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAssetInDesignStudio(asset);
                        }}
                        className={`p-2 rounded-xl text-white transition-colors shadow-md shrink-0 ${
                          isCanvaSoon
                            ? 'bg-amber-600 hover:bg-amber-500'
                            : isCanvaHidden
                              ? 'bg-slate-500/80 hover:bg-slate-500'
                              : 'bg-emerald-500 hover:bg-emerald-400'
                        }`}
                        title={
                          isAr ? 'فتح في استوديو التصميم' : 'Open in Design Studio'
                        }
                        aria-label={isAr ? 'استوديو التصميم' : 'Design Studio'}
                      >
                        <Edit3 className="w-3.5 h-3.5 text-white" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTriggerReplace(asset);
                      }}
                      className="group/act p-2 rounded-xl bg-white/20 hover:bg-white text-white transition-colors shadow-md shrink-0"
                      title={isAr ? 'استبدال الملف' : 'Replace Media'}
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-white group-hover/act:!text-slate-900" strokeWidth={2.25} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        copyAssetUrl(asset);
                      }}
                      className="group/act p-2 rounded-xl bg-white/20 hover:bg-white text-white transition-colors shadow-md shrink-0"
                      title={
                        isAr
                          ? 'نسخ رابط الصورة (الصق بـ Ctrl+V)'
                          : 'Copy image URL (paste with Ctrl+V)'
                      }
                    >
                      <Copy className="w-3.5 h-3.5 text-white group-hover/act:!text-slate-900" strokeWidth={2.25} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRequestDelete(asset);
                      }}
                      className="p-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors shadow-md shrink-0"
                      title={isAr ? 'حذف' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-white" />
                    </button>
                  </div>
                </div>

                {/* Meta — title clear in 2 lines, fixed height for even cards */}
                <div className="p-3 space-y-1.5 min-h-[4.25rem]">
                  <h4
                    className="text-[12px] font-bold leading-snug line-clamp-2 break-words"
                    style={{ overflowWrap: 'anywhere', minHeight: '2.4em' }}
                    title={cardTitle}
                  >
                    {cardTitle}
                  </h4>
                  {skuInfo ? (
                    <p
                      className="text-[10px] font-semibold leading-snug line-clamp-2"
                      style={{ color: 'var(--muted)' }}
                      title={
                        skuInfo.sku
                          ? `${isAr ? 'رمز المنتج' : 'SKU'} ${skuInfo.sku} — ${skuInfo.productName}`
                          : skuInfo.productName
                      }
                    >
                      {skuInfo.sku ? (
                        <span className="font-mono" style={{ color: 'var(--accent)' }}>
                          {isAr ? 'رمز' : 'SKU'} {skuInfo.sku}
                        </span>
                      ) : null}
                      {skuInfo.sku && skuInfo.productName ? ' · ' : null}
                      {skuInfo.productName}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted">
                    <span className="shrink-0 font-semibold">{formatBytes(asset.fileSize)}</span>
                    {asset.width && asset.height ? (
                      <span className="font-mono shrink-0 tabular-nums">
                        {asset.width}×{asset.height}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── LIST VIEW ── */
        <div
          className="rounded-2xl border overflow-hidden shadow-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="border-b text-muted font-bold" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}>
                  <th className="py-3 px-4 text-start">{isAr ? 'الملف' : 'Asset'}</th>
                  <th className="py-3 px-4 text-start">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="py-3 px-4 text-start">{isAr ? 'الأبعاد والحجم' : 'Dimensions & Size'}</th>
                  <th className="py-3 px-4 text-start">{isAr ? 'المواضع المستخدمة' : 'Used In'}</th>
                  <th className="py-3 px-4 text-start">{isAr ? 'تاريخ الرفع' : 'Uploaded'}</th>
                  <th className="py-3 px-4 text-end">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {processedMedia.map((asset) => {
                  const usages = getMediaUsages(asset.id, activeStore.id);
                  const skuInfo = productSkuLabel(asset);

                  return (
                    <tr
                      key={asset.id}
                      onClick={() => {
                        setSelectedAsset(asset);
                        setIsDetailsOpen(true);
                      }}
                      className="border-b transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40 cursor-pointer"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="u-media-list-thumb rounded-xl border overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-900 flex items-center justify-center"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            {asset.fileType === 'video' ? (
                              <Film className="w-5 h-5 text-blue-500" />
                            ) : (
                              <img
                                src={resolveMediaThumbUrl(asset)}
                                alt=""
                                width={48}
                                height={48}
                                className="u-media-list-thumb-img"
                              />
                            )}
                          </div>
                          <div className="min-w-0 max-w-xs">
                            <p
                              className="font-bold text-xs leading-snug line-clamp-2 break-words"
                              style={{ overflowWrap: 'anywhere' }}
                              title={mediaDisplayTitle(asset)}
                            >
                              {mediaDisplayTitle(asset)}
                            </p>
                            <p className="text-[10px] text-muted font-mono truncate">{asset.fileName}</p>
                            {skuInfo ? (
                              <p
                                className="text-[10px] font-semibold truncate"
                                title={`${skuInfo.sku || ''} ${skuInfo.productName}`.trim()}
                              >
                                {skuInfo.sku ? (
                                  <span className="font-mono" style={{ color: 'var(--accent)' }}>
                                    {skuInfo.sku}
                                  </span>
                                ) : null}
                                {skuInfo.sku && skuInfo.productName ? ' · ' : null}
                                {skuInfo.productName}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                          {mediaTypeLabel(asset.fileType)}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-[11px] font-semibold">
                          {asset.width && asset.height ? `${asset.width} × ${asset.height} px` : '—'}
                        </div>
                        <div className="text-[10px] text-muted">{formatBytes(asset.fileSize)}</div>
                      </td>

                      <td className="py-3 px-4">
                        {skuInfo?.productName || skuInfo?.sku ? (
                          <div className="min-w-0 max-w-[14rem]">
                            <p className="text-[11px] font-bold leading-snug line-clamp-2" title={skuInfo.productName}>
                              {skuInfo.productName || (isAr ? 'منتج مرتبط' : 'Linked product')}
                            </p>
                            {skuInfo.sku ? (
                              <p className="text-[10px] font-mono font-bold" style={{ color: 'var(--accent)' }}>
                                {isAr ? 'رمز' : 'SKU'} {skuInfo.sku}
                              </p>
                            ) : null}
                          </div>
                        ) : usages.length > 0 ? (
                          <span
                            className="px-2 py-0.5 rounded-lg text-[10px] font-bold"
                            style={{
                              background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                              color: 'var(--accent)',
                            }}
                          >
                            {usages.length} {isAr ? 'عنصر' : 'items'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-muted">
                            {isAr ? 'غير مستخدم' : 'Unused'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-muted text-[11px]">
                        {new Date(asset.uploadDate).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                      </td>

                      <td className="py-3 px-4 text-end">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {asset.fileType === 'image' ? (
                            <button
                              type="button"
                              onClick={() => openAssetInDesignStudio(asset)}
                              className="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                              title={isAr ? 'فتح في استوديو التصميم' : 'Open in Design Studio'}
                              aria-label={isAr ? 'استوديو التصميم' : 'Design Studio'}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleTriggerReplace(asset)}
                            className="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            style={{ borderColor: 'var(--border)' }}
                            title={isAr ? 'استبدال' : 'Replace'}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyAssetUrl(asset)}
                            className="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            style={{ borderColor: 'var(--border)' }}
                            title={
                              isAr
                                ? 'نسخ رابط الصورة (الصق بـ Ctrl+V)'
                                : 'Copy image URL (paste with Ctrl+V)'
                            }
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(asset)}
                            className="p-1.5 rounded-lg border text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                            style={{ borderColor: 'var(--border)' }}
                            title={isAr ? 'حذف' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

        </div>
      </div>

      {/* ── Media preview popup (portaled — escapes .u-page crush CSS) ── */}
      {isDetailsOpen && selectedAsset ? (
        <GlobalModal
          isOpen
          onClose={() => setIsDetailsOpen(false)}
          aria-label={isAr ? 'معاينة الوسائط' : 'Media preview'}
          zIndexClassName="z-[10000]"
        >
          {(() => {
            const meta = (selectedAsset.metadata || {}) as {
              gdriveEmbedUrl?: string;
              gdriveSourceUrl?: string;
              gdriveFileId?: string;
            };
            const sourceUrl = String(meta.gdriveSourceUrl || selectedAsset.originalUrl || '');
            const isGdriveVideo =
              selectedAsset.source === 'gdrive' && selectedAsset.fileType === 'video';
            const isGoogleVids =
              /docs\.google\.com\/videos\//i.test(sourceUrl) ||
              /docs\.google\.com\/videos\//i.test(String(meta.gdriveEmbedUrl || ''));
            const openUrl =
              sourceUrl ||
              (meta.gdriveFileId
                ? isGoogleVids
                  ? `https://docs.google.com/videos/d/${meta.gdriveFileId}/play`
                  : `https://drive.google.com/file/d/${meta.gdriveFileId}/view`
                : selectedAsset.originalUrl);
            const canSafeEmbed =
              isGdriveVideo &&
              !isGoogleVids &&
              /drive\.google\.com\/file\//i.test(
                String(meta.gdriveEmbedUrl || selectedAsset.originalUrl),
              );
            const previewSrc =
              resolveMediaAssetUrl(selectedAsset) ||
              absolutizeMediaUrl(selectedAsset.originalUrl || '', selectedAsset.storeId);
            const displayName = mediaDisplayTitle(selectedAsset);
            const uploadedLabel = selectedAsset.uploadDate
              ? new Date(selectedAsset.uploadDate).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : '—';
            const usages = getMediaUsages(selectedAsset.id, activeStore.id);
            const skuInfo = productSkuLabel(selectedAsset);
            const showStudio = selectedAsset.fileType === 'image';

            return (
              <div
                className="flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
                style={{
                  width: 'min(100vw - 1.5rem, 400px)',
                  maxWidth: 400,
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                  boxSizing: 'border-box',
                }}
                data-media-preview-card="true"
              >
                {/* Header — title clear 2 lines */}
                <div
                  className="flex items-start gap-2 px-4 pt-4 pb-3 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-sm font-black leading-snug line-clamp-2 break-words"
                      style={{ overflowWrap: 'anywhere' }}
                      title={displayName}
                    >
                      {displayName}
                    </p>
                    {selectedAsset.fileName &&
                    displayName &&
                    selectedAsset.fileName !== displayName ? (
                      <p
                        className="mt-1 text-[11px] font-mono leading-snug line-clamp-1"
                        style={{ color: 'var(--muted)', overflowWrap: 'anywhere' }}
                        title={selectedAsset.fileName}
                      >
                        {selectedAsset.fileName}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={openUrl || selectedAsset.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                      title={isAr ? 'فتح بالحجم الكامل' : 'Open full size'}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsDetailsOpen(false)}
                      className="p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      style={{ borderColor: 'var(--border)' }}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Image preview — compact modern stage */}
                <div className="px-4 pt-3">
                  <div
                    className="relative rounded-xl overflow-hidden border shadow-inner"
                    style={{
                      height: 210,
                      borderColor: 'var(--border)',
                      background: '#0f172a',
                    }}
                  >
                    <div
                      className="absolute inset-0 opacity-[0.12] pointer-events-none"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #fff 25%, transparent 25%), linear-gradient(-45deg, #fff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #fff 75%), linear-gradient(-45deg, transparent 75%, #fff 75%)',
                        backgroundSize: '14px 14px',
                        backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
                      }}
                      aria-hidden
                    />
                    <div className="absolute inset-0 flex items-center justify-center p-3">
                      {selectedAsset.fileType === 'video' ? (
                        isGdriveVideo && !canSafeEmbed ? (
                          <div className="relative z-[1] flex flex-col items-center gap-2 max-w-[260px] text-center">
                            <Film className="w-5 h-5 text-emerald-400" />
                            <p className="text-xs font-bold text-white leading-snug">
                              {isAr
                                ? 'معاينة الفيديو غير متاحة. افتحه في جوجل أو ارفع الملف.'
                                : 'Preview unavailable. Open in Google or upload the file.'}
                            </p>
                            <a
                              href={openUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white unity-btn-primary"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              {isAr ? 'فتح الفيديو' : 'Open video'}
                            </a>
                          </div>
                        ) : isGdriveVideo && canSafeEmbed ? (
                          <iframe
                            title={selectedAsset.title || selectedAsset.fileName}
                            src={String(meta.gdriveEmbedUrl || selectedAsset.originalUrl)}
                            className="w-full h-full border-0 rounded-lg bg-black"
                            allow="encrypted-media; picture-in-picture"
                            allowFullScreen
                            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <video
                            src={selectedAsset.originalUrl}
                            poster={selectedAsset.posterUrl}
                            controls
                            className="max-w-full max-h-full object-contain rounded-md"
                          />
                        )
                      ) : (
                        <img
                          src={previewSrc}
                          alt={selectedAsset.altText || selectedAsset.fileName}
                          className="max-w-full max-h-full object-contain rounded-md"
                          onError={(e) => {
                            const el = e.currentTarget;
                            if (selectedAsset.originalUrl && el.src !== selectedAsset.originalUrl) {
                              el.src = selectedAsset.originalUrl;
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Meta cards */}
                <div className="grid grid-cols-2 gap-2 px-4 pt-3">
                  <div
                    className="rounded-xl border px-3 py-2.5"
                    style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                  >
                    <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'الأبعاد' : 'Dimensions'}
                    </p>
                    <p className="text-sm font-black font-mono tabular-nums">
                      {selectedAsset.width && selectedAsset.height
                        ? `${selectedAsset.width} × ${selectedAsset.height}`
                        : '—'}
                    </p>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2.5"
                    style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                  >
                    <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'تاريخ الرفع' : 'Uploaded'}
                    </p>
                    <p className="text-sm font-black leading-snug" style={{ overflowWrap: 'anywhere' }}>
                      {uploadedLabel}
                    </p>
                  </div>
                </div>

                {/* Body */}
                <div className="px-4 py-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono border"
                      style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                    >
                      {selectedAsset.fileSize > 0 ? formatBytes(selectedAsset.fileSize) : '—'}
                    </span>
                    {usages.length === 0 ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/12 text-amber-600 dark:text-amber-400">
                        {isAr ? 'غير مستخدم' : 'Unused'}
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                        style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                      >
                        <Boxes className="w-3.5 h-3.5" />
                        {usages.length} {isAr ? 'موضع' : 'used'}
                      </span>
                    )}
                  </div>
                  {skuInfo ? (
                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                    >
                      <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'مستخدم في المنتج' : 'Used by product'}
                      </p>
                      <p className="text-sm font-black leading-snug" style={{ overflowWrap: 'anywhere' }}>
                        {skuInfo.productName || (isAr ? 'منتج مرتبط' : 'Linked product')}
                      </p>
                      {skuInfo.sku ? (
                        <p className="mt-1 text-[11px] font-mono font-bold" style={{ color: 'var(--accent)' }}>
                          {isAr ? 'رمز المنتج' : 'SKU'}: {skuInfo.sku}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        resolveMediaAssetUrl(selectedAsset) || selectedAsset.originalUrl,
                        'orig-url',
                      )
                    }
                    className="w-full px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>
                      {copiedKey === 'orig-url'
                        ? isAr
                          ? 'تم نسخ الرابط'
                          : 'Link copied'
                        : isAr
                          ? 'نسخ رابط الملف'
                          : 'Copy file link'}
                    </span>
                  </button>

                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'العنوان' : 'Title'}
                      </label>
                      <input
                        type="text"
                        value={selectedAsset.title || ''}
                        onChange={(e) =>
                          updateMediaAsset(selectedAsset.id, { title: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[var(--accent)]"
                        style={{
                          background: 'var(--input-bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--input-fg)',
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'النص البديل' : 'Alt text'}
                      </label>
                      <input
                        type="text"
                        value={selectedAsset.altText || ''}
                        onChange={(e) =>
                          updateMediaAsset(selectedAsset.id, { altText: e.target.value })
                        }
                        placeholder={isAr ? 'وصف مختصر للصورة' : 'Short image description'}
                        className="w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[var(--accent)]"
                        style={{
                          background: 'var(--input-bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--input-fg)',
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold block" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'المجلد' : 'Folder'}
                      </label>
                      <select
                        value={selectedAsset.folder || 'general'}
                        onChange={(e) =>
                          updateMediaAsset(selectedAsset.id, { folder: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                        style={{
                          background: 'var(--input-bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--input-fg)',
                        }}
                      >
                        {allFolderSlugs.map((slug) => {
                          const custom = customFolders.find((f) => f.slug === slug);
                          return (
                            <option key={slug} value={slug}>
                              {custom ? custom.name : mediaFolderLabel(slug, isAr)}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div
                  className="px-4 pb-4 pt-1 grid gap-2"
                  style={{
                    gridTemplateColumns: showStudio ? '1fr 1fr 1fr' : '1fr 1fr',
                    borderColor: 'var(--border)',
                  }}
                >
                  {showStudio ? (
                    <button
                      type="button"
                      onClick={() => openAssetInDesignStudio(selectedAsset)}
                      className="px-2.5 py-2.5 rounded-xl text-xs font-black text-white flex items-center justify-center gap-1.5 cursor-pointer min-w-0"
                      style={{
                        background: isCanvaSoon
                          ? 'linear-gradient(135deg, #d97706, #b45309)'
                          : 'var(--portal-cta)',
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{isAr ? 'استوديو التصميم' : 'Design Studio'}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleTriggerReplace(selectedAsset)}
                    className="px-2.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate">{isAr ? 'استبدال' : 'Replace'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(selectedAsset)}
                    className="px-2.5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer min-w-0"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isAr ? 'حذف' : 'Delete'}</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </GlobalModal>
      ) : null}

      {/* ── Canva-Style AI Image Studio & BG Remover Modal ── */}
      <CanvaImageStudioModal
        isOpen={isCanvaStudioOpen}
        onClose={() => setIsCanvaStudioOpen(false)}
        initialAsset={canvaTargetAsset}
        onSaveNewAsset={(dataUrl, title, width, height) => {
          addMediaAsset({
            fileName: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'studio-design'}.webp`,
            originalUrl: dataUrl,
            optimizedUrl: dataUrl,
            webpUrl: dataUrl,
            thumbnailUrl: dataUrl,
            fileType: 'image',
            mimeType: 'image/webp',
            fileSize: Math.round(dataUrl.length * 0.72),
            width,
            height,
            title,
            altText: `${title} - ${activeStore.name}`,
            caption: isAr
              ? `تصميم من استوديو المنصة —${activeStore.name}`
              : `Created in platform design studio — ${activeStore.name}`,
            folder: 'marketing',
            tags: ['ksa-template', 'studio', activeStore.slug],
            processingStatus: 'ready',
            optimizationStatus: 'optimized',
            source: 'upload',
          });
          toast(
            isAr
              ? 'تم حفظ التصميم الجديد في مكتبة وسائط المتجر بنجاح!'
              : 'New design saved to your store Media Library!',
            'success',
          );
        }}
        onReplaceAsset={(assetId, dataUrl, width, height) => {
          replaceMediaAsset(assetId, {
            url: dataUrl,
            optimizedUrl: dataUrl,
            webpUrl: dataUrl,
            thumbnailUrl: dataUrl,
            fileName: `edited-${Date.now()}.webp`,
            fileSize: Math.round(dataUrl.length * 0.72),
            width,
            height,
            mimeType: 'image/webp',
            fileType: 'image',
          });
          toast(
            isAr
              ? 'تم تحديث الصورة وتطبيق التعديلات فوراً!'
              : 'Image updated with Canva AI Studio changes!',
            'success',
          );
        }}
      />

      {/* Advance Feature Coming Soon Modal */}
      <AdvanceFeatureComingSoonModal
        isOpen={!!comingSoonModalFeature}
        onClose={() => setComingSoonModalFeature(null)}
        feature={comingSoonModalFeature}
      />

      {/* ── Delete Protection Warning Modal ── */}
      {isDeleteModalOpen && deleteTargetAsset && (
        <GlobalModal
          isOpen
          onClose={() => setIsDeleteModalOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'تأكيد حذف ملف الوسائط' : 'Delete Media Confirmation'}
          role="alertdialog"
        >
          <div
            className="w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-black text-base text-rose-600">
                  {isAr ? 'تأكيد حذف ملف الوسائط' : 'Delete Media Confirmation'}
                </h3>
                <p className="text-xs text-muted leading-relaxed">
                  {isAr
                    ? `هل أنت متأكد من حذف "${deleteTargetAsset.fileName}"؟`
                    : `Are you sure you want to permanently delete "${deleteTargetAsset.fileName}"?`}
                </p>
              </div>
            </div>

            {/* If the media is currently used in products/categories/banners */}
            {deleteUsages.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-rose-600">
                  <ShieldAlert className="w-4 h-4" />
                  <span>
                    {isAr
                      ? `تنبيه: هذا الملف مستخدم حالياً في${deleteUsages.length}موضع في متجرك!`
                      : `Warning: This media is currently in use by ${deleteUsages.length} item(s)!`}
                  </span>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto custom-scroll text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {deleteUsages.map((u) => (
                    <div key={u.id} className="flex items-center gap-1.5">
                      <span>•</span>
                      <span>{u.label}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-muted">
                  {isAr
                    ? 'حذفه سيؤدي إلى ظهور صورة مفقودة في هذه الأقسام ما لم تقم باستبدالها أولاً.'
                    : 'Deleting it will cause broken image links in these sections unless replaced.'}
                </p>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-md cursor-pointer"
              >
                {isAr ? 'نعم، حذف نهائي' : 'Yes, Delete Permanently'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );
};
