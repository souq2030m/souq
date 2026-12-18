import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTenant } from '../../context/TenantContext';
import { FloatingPopover } from '../common/FloatingPopover';
import {
  fetchProductsPage,
  fetchProduct,
  fetchStorefrontCatalogPage,
  fetchCategories,
  restoreProduct as restoreProductApi,
  forceDeleteProduct as forceDeleteProductApi,
} from '../../api/tenantApi';
import { isApiEnabled } from '../../api/client';
import type { Product, StoreCategory } from '../../types';
import { usePrefs } from '../../i18n/PrefsContext';
import { AdminPageShell } from '../common/AdminPageHeader';
import { GlobalModal } from '../common/GlobalModal';
import { productCategoryPickerOptions } from '../../utils/categoryHierarchy';
import { SkeletonProductGrid, SkeletonTable } from '../common/skeleton';
import {
  Package,
  Plus,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  Copy,
  UploadCloud,
  Check,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  X,
  Tag,
  Folder,
  Box,
  Info,
  Globe,
  Layers,
  ShoppingBag,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link2,
  ExternalLink,
  ShieldAlert,
  RotateCcw,
  Bookmark,
  AlertTriangle,
  FolderSearch,
  FileSpreadsheet,
  Palette,
  Sparkles,
  Wand2,
  GripVertical,
  Sliders,
  LayoutGrid,
  MoreVertical,
} from 'lucide-react';
import { useToast } from '../common/ToastProvider';
import { canAddProduct, planInfoForStore } from '../../auth/plans';
import { resolveSubscription } from '../../auth/subscriptions';
import { StoreBrandsView, getStoreBrands } from './StoreBrandsView';
import { MediaPickerModal } from '../common/MediaPickerModal';
import { BulkProductUploadModal } from './BulkProductUploadModal';
import {
  ProductCreateMethodChooser,
  type ProductCreateMethod,
} from './ProductCreateMethodChooser';
import { isCoffeeProductEditorStore } from '../../utils/coffeeLearnMoreFields';
import { ConnectedWorkspaceBanner } from '../common/ConnectedWorkspaceBanner';
import { WindowedPagination } from '../common/WindowedPagination';
import { ProductVariationsPanel } from './ProductVariationsPanel';
import type { ProductColorOption } from '../../types';
import { SEAT_COLORS, getProductColors } from '../../data/blecoStoreData';
import {
  getProductDisplayName,
  getProductDisplayCategory,
  getBrandDisplayLabel,
} from '../../utils/storeLocalization';
import {
  handleImageError,
  FALLBACK_PRODUCT_IMAGE,
  sanitizeProductImageUrl,
} from '../../utils/imageFallback';
import {
  parseOrderDate,
  periodCountGrowth,
} from '../../utils/liveSeries';
import { StoreProductEditorView } from './StoreProductEditorView';
import {
  ProductEditDrawer,
  DEFAULT_PRODUCT_EDIT_SECTIONS,
} from './ProductEditDrawer';
import { ProductFiltersPanel, type ProductFilterCriteria } from './ProductFiltersPanel';
import { getProductChannelLabel } from '../../config/productChannels';
import { getProductTypeLabel, productTypeMatchesFilter } from '../../config/productTypes';
import { resolveGoogleTaxonomyLabel } from '../../config/googleProductTaxonomy';
import { mergeProductCatalogExtras } from '../../utils/productCatalogExtras';
import { ProductCategoryMultiPicker } from './ProductCategoryMultiPicker';
import { useAdminInnerLayer } from '../../hooks/useAdminInnerLayer';

/**
 * StoreProducts — Store Admin Products & Catalog Directory & Editor
 * 100% Pixel Perfect to Mockup 06 (Products List) and Mockup 07 (Product Edit)
 * Scoped strictly to activeStore.id with plan limits and zero stale state.
 */
export interface StoreProductsProps {
  onNavigateTab?: (tab: string) => void;
  /** Topbar live search — sync into products list (AR/EN). */
  externalSearch?: string;
  onExternalSearchChange?: (value: string) => void;
}

export const StoreProducts: React.FC<StoreProductsProps> = ({
  onNavigateTab,
  externalSearch,
  onExternalSearchChange,
}) => {
  const {
    activeStore,
    currentProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    togglePublishProduct,
    revalidateResource,
    dataSource,
    apiError,
  } = useTenant();
  const { t, money, locale, dir } = usePrefs();
  const { toast, confirm } = useToast();
  const isAr = locale === 'ar';

  const [apiRows, setApiRows] = useState<Product[]>([]);
  const [apiTotal, setApiTotal] = useState(0);
  const [apiLastPage, setApiLastPage] = useState(1);
  const [catalogNonce, setCatalogNonce] = useState(0);
  const [apiCounts, setApiCounts] = useState<{ total: number; active: number; out_of_stock: number; draft: number } | null>(null);
  const planGate = canAddProduct(activeStore, isApiEnabled() ? apiTotal : currentProducts.length);
  const planInfo = planInfoForStore(activeStore);
  const sub = resolveSubscription(activeStore.id);

  // Navigation / View State: 'list' | 'edit' | 'brands' | 'filters'
  const [currentView, setCurrentView] = useState<'list' | 'edit' | 'brands' | 'filters'>('list');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  /** Grid density: products per row on large screens (3–10). */
  const [gridCols, setGridCols] = useState<3 | 4 | 5 | 6 | 8 | 10>(3);
  const [isSideDrawerOpen, setIsSideDrawerOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  /** Full product (options + variations) fetched on edit open — list rows may omit them. */
  const [editingProductDetail, setEditingProductDetail] = useState<Product | null>(null);
  /** Unsaved manual create draft — never persisted until user clicks Save */
  const [creatingProduct, setCreatingProduct] = useState<Product | null>(null);
  /** Animated success popup after new-product create → then auto back to list */
  const [createSaveSuccess, setCreateSaveSuccess] = useState<{ message: string } | null>(null);

  const closeProductsInner = useCallback(() => {
    setCreatingProduct(null);
    setEditingProductId(null);
    setEditingProductDetail(null);
    setIsSideDrawerOpen(false);
    setCurrentView('list');
  }, []);

  const productsInnerOpen = currentView !== 'list';
  const { requestClose: requestCloseProductsInner } = useAdminInnerLayer(
    productsInnerOpen,
    closeProductsInner,
  );

  // List View Controls
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showProductsMoreMenu, setShowProductsMoreMenu] = useState(false);
  const productsMoreMenuRef = useRef<HTMLDivElement | null>(null);
  const [showCreateMethodChooser, setShowCreateMethodChooser] = useState(false);
  const isCoffeeStoreUi = isCoffeeProductEditorStore({
    storeId: activeStore.id,
    slug: activeStore.slug,
    themeId: undefined,
  });
  const [search, setSearchLocal] = useState('');
  const setSearch = useCallback(
    (value: string) => {
      setSearchLocal(value);
      onExternalSearchChange?.(value);
    },
    [onExternalSearchChange],
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const actionMenuAnchorRef = useRef<HTMLElement | null>(null);
  const [page, setPage] = useState(1);

  // Topbar → products: apply external query (page reset via search effect below)
  useEffect(() => {
    if (externalSearch === undefined) return;
    if (externalSearch === search) return;
    setSearchLocal(externalSearch);
  }, [externalSearch, search]);
  /** Admin list: default 40 rows per page so one long page shows a full batch. */
  const [pageSize, setPageSize] = useState(40);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  // Makdah Flowers Catalog Table & Inline Edit State (Spec Section 6 & 9)
  const [isInlineEdit, setIsInlineEdit] = useState(false);
  const [showColumnsPopover, setShowColumnsPopover] = useState(false);
  const [columnSearch, setColumnSearch] = useState('');
  const [bulkAction, setBulkAction] = useState<string>('');
  const columnsBtnRef = useRef<HTMLButtonElement>(null);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    image: true,
    name: true,
    sku: true,
    price: true,
    salePrice: true,
    stock: true,
    category: true,
    status: true,
    weight: true,
    brand: true,
    productType: true,
    googleCategories: true,
    salesChannels: true,
    // BAQI: date / sales-count clutter off by default (still toggleable in Customize Columns)
    discountStartDate: false,
    discountEndDate: false,
    actions: true,
  });

  const formatProductDate = (value: string | null | undefined) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    return raw.slice(0, 10);
  };

  /** All edit sections stay visible — no Filter toggles on product edit. */
  const visibleEditSections = DEFAULT_PRODUCT_EDIT_SECTIONS;

  const openColumnsPopover = () => {
    setShowColumnsPopover((v) => !v);
  };

  const closeProductActionMenu = () => {
    setActiveActionMenuId(null);
    actionMenuAnchorRef.current = null;
  };

  const closeFloatingPopovers = () => {
    setShowColumnsPopover(false);
    closeProductActionMenu();
  };

  const toggleProductActionMenu = (prodId: string, el: HTMLElement) => {
    if (activeActionMenuId === prodId) {
      closeProductActionMenu();
      return;
    }
    actionMenuAnchorRef.current = el;
    setActiveActionMenuId(prodId);
  };

  const [catalogBusy, setCatalogBusy] = useState(false);

  const rowCacheRef = useRef<Record<string, Product[]>>({});
  const catalogReqSeqRef = useRef(0);

  useEffect(() => {
    const cached = activeStore?.id ? rowCacheRef.current[activeStore.id] : undefined;
    setApiRows(cached ?? []);
    if (!cached?.length) {
      setApiTotal(0);
      setApiCounts(null);
    }
  }, [activeStore?.id]);

  /** After create success popup animation → leave editor for products list */
  useEffect(() => {
    if (!createSaveSuccess) return;
    const timer = window.setTimeout(() => {
      setCreateSaveSuccess(null);
      setPage(1);
      setCatalogNonce((n) => n + 1);
      // Soft close via requestClose — never history.back (jumped to random tabs).
      requestCloseProductsInner();
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [createSaveSuccess, requestCloseProductsInner]);

  const reloadCatalog = () => {
    if (!activeStore?.id) return;
    setPage(1);
    setCatalogNonce((n) => n + 1);
  };

  /** Side-edit open → hide secondary cols so the list pane stays readable. */
  const tableCompact = Boolean(isSideDrawerOpen && editingProductId);

  const liveCatalog = isApiEnabled();
  const emptyCatalogMessage = catalogBusy
    ? isAr
      ? 'جاري تحميل المنتجات…'
      : 'Loading products…'
    : currentProducts.length === 0 && (!liveCatalog || apiRows.length === 0)
      ? apiError
        ? apiError
        : !liveCatalog
          ? isAr
            ? 'الكتالوج غير متصل بواجهة البرمجة حالياً — سجّل الدخول من جديد لتحميل المنتجات الحقيقية.'
            : 'Catalog is not connected to the live API — sign in again to load real products.'
          : isAr
            ? 'لا توجد منتجات مسجلة في هذا المتجر حالياً.'
            : 'No records found for this store.'
      : isAr
        ? 'لا توجد منتجات مطابقة لخيارات البحث.'
        : 'No products found matching your criteria.';

  // Advanced Filters (Filters panel only — Deleted Products opens from Products ⋮ menu)
  const [filterCriteria, setFilterCriteria] = useState<ProductFilterCriteria>({
    channel: 'All',
    brand: 'All',
    search: '',
    productType: 'All',
    category: 'All',
    status: 'All',
  });

  useEffect(() => {
    // Lifetime: guest-readable /products must load whenever API mode is on —
    // never wait for dataSource==='api' / Sanctum PAT (that left coffee/flowers empty).
    if (!isApiEnabled() || !activeStore?.id) return;
    let cancelled = false;
    const reqId = (catalogReqSeqRef.current += 1);
    // Soft refresh: only show Loading when this store has no painted rows yet.
    const warm = (rowCacheRef.current[activeStore.id]?.length || 0) > 0;
    setCatalogBusy(!warm);
    const status =
      filterCriteria.status === 'Draft'
        ? 'draft'
        : filterCriteria.status === 'Archived'
          ? 'archived'
          : filterCriteria.status === 'Active'
            ? 'published'
            : undefined;
    const q = (filterCriteria.search.trim() || search.trim()) || undefined;
    const category =
      filterCriteria.category !== 'All'
        ? filterCriteria.category
        : selectedCategory !== 'all'
          ? selectedCategory
          : undefined;
    const applyPage = (res: {
      data: Product[];
      meta: { total: number; last_page: number; counts?: Record<string, number> | null };
    }) => {
      if (cancelled || reqId !== catalogReqSeqRef.current) return;
      const enriched = (res.data || []).map((row) =>
        mergeProductCatalogExtras(activeStore.id, row),
      );
      rowCacheRef.current[activeStore.id] = enriched;
      setApiRows(enriched);
      setApiTotal(res.meta.total);
      setApiLastPage(res.meta.last_page);
      if (res.meta.counts) setApiCounts(res.meta.counts as any);
    };
    const timer = window.setTimeout(() => {
      void fetchProductsPage(activeStore.id, {
        page,
        per_page: pageSize,
        q,
        status,
        category,
        stock:
          filterCriteria.status === 'Out of Stock'
            ? 'out'
            : filterCriteria.status === 'Low Stock'
              ? 'low'
              : undefined,
        sort: 'updated_at',
        dir: 'desc',
      })
        .then((res) => applyPage(res))
        .catch(async () => {
          if (cancelled || reqId !== catalogReqSeqRef.current) return;
          // Live search API 500 / timeout → client filter cache so AR/EN typing still works
          const qLower = (q || '').toLowerCase();
          const pool = rowCacheRef.current[activeStore.id] || [];
          if (qLower && pool.length > 0) {
            const seen = new Set<string>();
            const matched = pool.filter((p) => {
              if (!p?.id || seen.has(p.id)) return false;
              seen.add(p.id);
              const hay = [
                p.name,
                p.nameAr,
                p.nameEn,
                p.sku,
                ...(p.variations || []).map((v) => v.sku),
                p.category,
                p.categoryAr,
                p.categoryEn,
                getProductDisplayName(p, locale),
                getProductDisplayCategory(p, locale),
                String((p as { brand?: string }).brand || ''),
              ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
              return hay.includes(qLower);
            });
            const start = (Math.max(1, page) - 1) * pageSize;
            applyPage({
              data: matched.slice(start, start + pageSize),
              meta: {
                total: matched.length,
                last_page: Math.max(1, Math.ceil(matched.length / pageSize) || 1),
              },
            });
            return;
          }
          try {
            // Admin /products timed out or aborted — public catalog keeps the table usable.
            const catalog = await fetchStorefrontCatalogPage(activeStore.id, page, pageSize);
            applyPage({
              data: catalog.data,
              meta: {
                total: catalog.total,
                last_page: catalog.lastPage,
              },
            });
            return;
          } catch {
            /* fall through to cache */
          }
          const cached = rowCacheRef.current[activeStore.id];
          if (cached?.length) {
            setApiRows(cached.map((row) => mergeProductCatalogExtras(activeStore.id, row)));
          }
        })
        .finally(() => {
          // Clear busy for this request generation only — never leave "Loading…" stuck.
          if (reqId === catalogReqSeqRef.current) setCatalogBusy(false);
        });
    }, q ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeStore?.id,
    page,
    pageSize,
    search,
    selectedCategory,
    filterCriteria.status,
    filterCriteria.category,
    filterCriteria.search,
    catalogNonce,
    locale,
  ]);

  const [filterBrand, setFilterBrand] = useState('All');
  const [filterChannel, setFilterChannel] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterCat, setFilterCat] = useState('All');
  const [filterType, setFilterType] = useState('All');
  const [searchDeleted, setSearchDeleted] = useState('');
  const [selectedDeletedIds, setSelectedDeletedIds] = useState<string[]>([]);
  const [deletedPage, setDeletedPage] = useState(1);
  const [deletedProducts, setDeletedProducts] = useState<any[]>([]);
  const [showRecycleBin, setShowRecycleBin] = useState(false);
  const [recycleBusy, setRecycleBusy] = useState(false);

  type TrashRow = {
    id: string;
    name: string;
    sku: string;
    productType: string;
    price: number;
    category: string;
    deletedAt: string;
    image?: string;
    rawProduct?: Product;
  };

  const toTrashRow = useCallback(
    (p: Product, deletedAt?: string): TrashRow => ({
      id: p.id,
      name: getProductDisplayName(p, locale) || p.name || '',
      sku: p.sku || '',
      productType: p.productType || (p as { type?: string }).type || (isAr ? 'منتج' : 'Product'),
      price: Number(p.price) || 0,
      category: getProductDisplayCategory(p, locale) || p.category || '',
      deletedAt: deletedAt || new Date().toLocaleString(isAr ? 'ar-SA' : 'en-US'),
      image: p.image || '',
      rawProduct: p,
    }),
    [locale, isAr],
  );

  const refreshRecycleBin = useCallback(async () => {
    if (!activeStore?.id || !isApiEnabled()) return;
    try {
      const page = await fetchProductsPage(activeStore.id, {
        status: 'archived',
        per_page: 100,
        page: 1,
      });
      const rows = (page.data || []).map((p) =>
        toTrashRow(p, p.publishedAt || new Date().toISOString()),
      );
      setDeletedProducts(rows);
    } catch {
      /* keep last trash list */
    }
  }, [activeStore?.id, dataSource, toTrashRow]);

  useEffect(() => {
    setDeletedProducts([]);
    setSelectedDeletedIds([]);
    void refreshRecycleBin();
  }, [activeStore?.id, refreshRecycleBin]);

  useEffect(() => {
    if (!showProductsMoreMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      const el = productsMoreMenuRef.current;
      if (el && !el.contains(e.target as Node)) setShowProductsMoreMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showProductsMoreMenu]);

  useEffect(() => {
    if (!activeActionMenuId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProductActionMenu();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeActionMenuId]);

  useEffect(() => {
    closeProductActionMenu();
  }, [page, viewMode, search, activeStore?.id]);

  // Dynamically load brands for active store
  const [availableStoreBrands, setAvailableStoreBrands] = useState(() => getStoreBrands(activeStore.id));
  React.useEffect(() => {
    setAvailableStoreBrands(getStoreBrands(activeStore.id));
    const handleBrandsUpdate = (e: any) => {
      if (!e.detail || e.detail.storeId === activeStore.id) {
        setAvailableStoreBrands(getStoreBrands(activeStore.id));
      }
    };
    window.addEventListener('unityteck-brands-updated', handleBrandsUpdate);
    return () => window.removeEventListener('unityteck-brands-updated', handleBrandsUpdate);
  }, [activeStore.id]);

  // Current editing product (existing) or unsaved create draft
  const editingProduct = useMemo(() => {
    if (creatingProduct) return creatingProduct;
    if (!editingProductId) return null;
    if (editingProductDetail?.id === editingProductId) return editingProductDetail;
    return (
      apiRows.find((p) => p.id === editingProductId) ||
      currentProducts.find((p) => p.id === editingProductId) ||
      null
    );
  }, [creatingProduct, currentProducts, editingProductId, apiRows, editingProductDetail]);
  const isCreatingProduct = Boolean(creatingProduct);

  // ── 4 KPI Summary Cards matching Mockup 06 (Store Scoped) ──
  const kpi = useMemo(() => {
    if (liveCatalog && apiCounts) {
      return {
        total: apiCounts.total,
        active: apiCounts.active,
        outOfStock: apiCounts.out_of_stock,
        draft: apiCounts.draft,
        totalGrowth: { pct: 0, current: 0, previous: 0, hasData: false },
        activeGrowth: { pct: 0, current: 0, previous: 0, hasData: false },
        outOfStockGrowth: { pct: 0, current: 0, previous: 0, hasData: false },
      };
    }
    const total = currentProducts.length;
    const active = currentProducts.filter(
      (p) => (p.status === 'published' || (p as any).status === 'active') && p.stock > 0
    ).length;
    const outOfStock = currentProducts.filter((p) => p.stock === 0).length;
    const draft = currentProducts.filter((p) => p.status === 'draft').length;

    const productDate = (p: (typeof currentProducts)[number]) =>
      parseOrderDate(p.publishedAt) || parseOrderDate((p as { createdAt?: string }).createdAt);

    const totalGrowth = periodCountGrowth(currentProducts, productDate);
    const activeGrowth = periodCountGrowth(
      currentProducts,
      productDate,
      (p) => (p.status === 'published' || (p as { status?: string }).status === 'active') && p.stock > 0,
    );
    const outOfStockGrowth = periodCountGrowth(currentProducts, productDate, (p) => p.stock === 0);

    return { total, active, outOfStock, draft, totalGrowth, activeGrowth, outOfStockGrowth };
  }, [currentProducts, dataSource, apiCounts]);

  // Store taxonomy (roots + subcategories) — not only categories already used on products
  const [storeCategoryRows, setStoreCategoryRows] = useState<StoreCategory[]>([]);

  const reloadStoreCategories = useCallback(async () => {
    const sid = activeStore?.id;
    if (!sid) {
      setStoreCategoryRows([]);
      return;
    }
    try {
      if (isApiEnabled()) {
        const list = await fetchCategories(sid, { all: true });
        setStoreCategoryRows(Array.isArray(list) ? list : []);
        return;
      }
      const raw = localStorage.getItem(`unityteck_store_categories_${sid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreCategory[];
        setStoreCategoryRows(Array.isArray(parsed) ? parsed : []);
      } else {
        setStoreCategoryRows([]);
      }
    } catch {
      setStoreCategoryRows([]);
    }
  }, [activeStore?.id]);

  useEffect(() => {
    void reloadStoreCategories();
    const onCategoriesUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | { storeId?: string; categories?: StoreCategory[] }
        | undefined;
      if (detail?.storeId && detail.storeId !== activeStore.id) return;
      if (Array.isArray(detail?.categories)) {
        setStoreCategoryRows(detail.categories);
        return;
      }
      void reloadStoreCategories();
    };
    // Only categories/products tags — not every platform soft-refresh (was /categories?all=1 storm).
    const onData = (e: Event) => {
      const tag = String((e as CustomEvent).detail?.tag ?? '');
      if (
        tag.includes(`:${activeStore.id}:categories`) ||
        tag.includes(`:${activeStore.id}:products`)
      ) {
        void reloadStoreCategories();
      }
    };
    window.addEventListener('unityteck-categories-updated', onCategoriesUpdated as EventListener);
    window.addEventListener('unityteck-data', onData as EventListener);
    return () => {
      window.removeEventListener('unityteck-categories-updated', onCategoriesUpdated as EventListener);
      window.removeEventListener('unityteck-data', onData as EventListener);
    };
  }, [activeStore.id, reloadStoreCategories]);

  const categoryOptions = useMemo(
    () => productCategoryPickerOptions(storeCategoryRows, isAr),
    [storeCategoryRows, isAr],
  );

  // Unique category values for filters / pickers (taxonomy first, then any product-only leftovers)
  const categories = useMemo(() => {
    const set = new Set<string>();
    categoryOptions.forEach((o) => {
      if (o.value) set.add(o.value);
    });
    currentProducts.forEach((p) => {
      if (p.category) set.add(p.category);
      if (p.categoryEn) set.add(p.categoryEn);
      if (p.categoryAr) set.add(p.categoryAr);
    });
    return Array.from(set);
  }, [categoryOptions, currentProducts]);

  // Filtered products list
  const filteredProducts = useMemo(() => {
    return currentProducts.filter((p) => {
      // 1. Category filter
      const cat = filterCriteria.category !== 'All' ? filterCriteria.category : (selectedCategory !== 'all' ? selectedCategory : 'all');
      if (cat !== 'all') {
        const catLower = cat.toLowerCase();
        const pCat = (p.category || '').toLowerCase();
        const pCatAr = (p.categoryAr || '').toLowerCase();
        const pCatEn = (p.categoryEn || '').toLowerCase();
        if (pCat !== catLower && !pCat.includes(catLower) && !pCatAr.includes(catLower) && !pCatEn.includes(catLower)) {
          return false;
        }
      }

      // 2. Brand filter
      if (filterCriteria.brand !== 'All') {
        const pBrand = ((p as any).brand || (p as any).brandName || '').toLowerCase();
        if (!pBrand.includes(filterCriteria.brand.toLowerCase())) return false;
      }

      // Recycle-bin products stay out of the main catalog (open Recycle Bin modal instead).
      if (p.status === 'archived' && filterCriteria.status !== 'Archived') return false;

      // 3. Status filter
      if (filterCriteria.status !== 'All') {
        if (filterCriteria.status === 'Active') {
          const isActive = (p.status === 'published' || (p as any).status === 'active') && (p.stock > 0 || (p as any).trackInventory === false);
          if (!isActive) return false;
        } else if (filterCriteria.status === 'Out of Stock') {
          if (p.stock > 0) return false;
        } else if (filterCriteria.status === 'Low Stock') {
          if (p.stock <= 0 || p.stock > 5) return false;
        } else if (filterCriteria.status === 'Draft') {
          if (p.status !== 'draft') return false;
        } else if (filterCriteria.status === 'Archived') {
          if (p.status !== 'archived') return false;
        }
      }

      // 4. Product Type filter — Single / Group / Bundled
      if (filterCriteria.productType !== 'All') {
        const pType = String((p as any).productType || (p as any).type || 'single');
        if (!productTypeMatchesFilter(pType, filterCriteria.productType)) return false;
      }

      // 5. Sales Channel filter
      if (filterCriteria.channel !== 'All') {
        const channels = (p as any).channels || (p as any).salesChannels || ['Online Store'];
        if (Array.isArray(channels)) {
          if (!channels.some((c: string) => c.toLowerCase().includes(filterCriteria.channel.toLowerCase()))) return false;
        }
      }

      // 6. Search query filter — AR + EN fields (topbar + page + filters panel)
      const q = (filterCriteria.search.trim() || search.trim()).toLowerCase();
      if (q) {
        const brand = String((p as { brand?: string; brandName?: string }).brand || (p as { brandName?: string }).brandName || '').toLowerCase();
        const matchName =
          p.name?.toLowerCase().includes(q) ||
          p.nameAr?.toLowerCase().includes(q) ||
          p.nameEn?.toLowerCase().includes(q) ||
          getProductDisplayName(p, locale).toLowerCase().includes(q);
        const matchSku =
          p.sku?.toLowerCase().includes(q) ||
          String(p.id || '').toLowerCase().includes(q) ||
          (p.variations || []).some((v) => String(v.sku || '').toLowerCase().includes(q));
        const matchCat =
          p.category?.toLowerCase().includes(q) ||
          p.categoryAr?.toLowerCase().includes(q) ||
          p.categoryEn?.toLowerCase().includes(q) ||
          getProductDisplayCategory(p, locale).toLowerCase().includes(q);
        const matchBrand = brand.includes(q);
        if (!matchName && !matchSku && !matchCat && !matchBrand) return false;
      }
      return true;
    });
  }, [currentProducts, selectedCategory, filterCriteria, search, locale]);

  const skuLookupHits = useMemo(() => {
    const q = (filterCriteria.search.trim() || search.trim()).toLowerCase();
    if (q.length < 2) return [] as Array<{ id: string; sku: string; name: string; viaVariant: boolean }>;
    const hits: Array<{ id: string; sku: string; name: string; viaVariant: boolean }> = [];
    for (const p of filteredProducts) {
      const name = getProductDisplayName(p, locale);
      const parentSku = String(p.sku || '').trim();
      if (parentSku && parentSku.toLowerCase().includes(q)) {
        hits.push({ id: p.id, sku: parentSku, name, viaVariant: false });
      }
      for (const v of p.variations || []) {
        const vSku = String(v.sku || '').trim();
        if (vSku && vSku.toLowerCase().includes(q)) {
          hits.push({ id: p.id, sku: vSku, name, viaVariant: true });
        }
      }
      if (hits.length >= 8) break;
    }
    return hits.slice(0, 8);
  }, [filteredProducts, filterCriteria.search, search, locale]);

  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    const ts = (p: (typeof list)[number]) => {
      const raw =
        (p as { updatedAt?: string }).updatedAt ||
        (p as { createdAt?: string }).createdAt ||
        p.publishedAt ||
        '';
      const n = Date.parse(String(raw));
      return Number.isFinite(n) ? n : 0;
    };
    // Latest first (matches API sort=updated_at&dir=desc)
    list.sort((a, b) => {
      const d = ts(b) - ts(a);
      if (d !== 0) return d;
      return (a.name || '').localeCompare(b.name || '');
    });
    return list;
  }, [filteredProducts]);

  // True page windows: Show 50 → rows 1–50 on page 1, 51–100 on page 2, etc.
  const totalCount = liveCatalog ? apiTotal : sortedProducts.length;
  // Never trust a stale/wrong last_page when total + pageSize already imply fewer pages
  const pageCountFromTotal = Math.max(1, Math.ceil((totalCount || 0) / pageSize) || 1);
  const pageCount =
    liveCatalog
      ? Math.max(1, Math.min(Math.max(1, apiLastPage), pageCountFromTotal))
      : pageCountFromTotal;
  const safePage = Math.min(pageCount, Math.max(1, page));
  const pagedProducts = useMemo(() => {
    if (liveCatalog) {
      if (apiRows.length > 0) return apiRows;
      if (safePage <= 1 && currentProducts.length > 0 && !search.trim() && filterCriteria.search.trim() === '') {
        return currentProducts
          .slice(0, pageSize)
          .map((p) => mergeProductCatalogExtras(activeStore.id, p));
      }
      return apiRows;
    }
    const start = (safePage - 1) * pageSize;
    return sortedProducts.slice(start, start + pageSize);
  }, [
    liveCatalog,
    apiRows,
    sortedProducts,
    safePage,
    pageSize,
    currentProducts,
    search,
    filterCriteria.search,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    pageSize,
    search,
    selectedCategory,
    activeStore.id,
    filterCriteria.channel,
    filterCriteria.brand,
    filterCriteria.search,
    filterCriteria.productType,
    filterCriteria.category,
    filterCriteria.status,
  ]);

  // Bulk Actions Execution (Spec Section 11)
  const handleApplyBulkAction = async () => {
    if (selectedProductIds.length === 0) {
      toast(isAr ? 'يرجى تحديد منتجات أولاً' : 'Please select products first', 'info');
      return;
    }
    if (!bulkAction) {
      toast(isAr ? 'يرجى اختيار إجراء من القائمة' : 'Please select an action from the dropdown', 'info');
      return;
    }

    if (bulkAction === 'publish') {
      selectedProductIds.forEach((id) => {
        updateProduct(id, { status: 'published', isActive: true }, activeStore.id);
      });
      toast(isAr ? `تم نشر${selectedProductIds.length}منتج بنجاح` : `Published ${selectedProductIds.length} products successfully`, 'success');
      setSelectedProductIds([]);
    } else if (bulkAction === 'draft') {
      selectedProductIds.forEach((id) => {
        updateProduct(id, { status: 'draft', isActive: false }, activeStore.id);
      });
      toast(isAr ? `تم تحويل${selectedProductIds.length}منتج إلى مسودة` : `Moved ${selectedProductIds.length} products to draft`, 'success');
      setSelectedProductIds([]);
    } else if (bulkAction === 'delete') {
      const ok = await confirm({
        title: isAr ? 'نقل إلى سلة المحذوفات' : 'Move to Recycle Bin',
        message: isAr
          ? `سيتم نقل ${selectedProductIds.length} منتج إلى سلة المحذوفات. يمكنك استعادتها لاحقاً.`
          : `${selectedProductIds.length} products will move to the Recycle Bin. You can restore them later.`,
        confirmLabel: isAr ? 'نقل إلى السلة' : 'Move to Bin',
        danger: true,
      });
      if (ok) {
        const moving = pagedProducts.filter((p) => selectedProductIds.includes(p.id));
        moving.forEach((p) => {
          setDeletedProducts((prev) => [toTrashRow(p), ...prev.filter((x) => x.id !== p.id)]);
          deleteProduct(p.id, activeStore.id);
        });
        toast(
          isAr
            ? `تم نقل ${selectedProductIds.length} منتج إلى سلة المحذوفات`
            : `Moved ${selectedProductIds.length} products to Recycle Bin`,
          'success',
        );
        setSelectedProductIds([]);
        void refreshRecycleBin();
      }
    }
  };

  // Inline field update handler (Spec Section 8)
  const handleInlineFieldChange = (productId: string, field: keyof Product, value: any) => {
    updateProduct(productId, { [field]: value }, activeStore.id);
  };

  const productSelectedCategories = (prod: Product): string[] => {
    if (Array.isArray(prod.categories) && prod.categories.length > 0) {
      return prod.categories.filter(Boolean);
    }
    return prod.category ? [prod.category] : [];
  };

  const handleInlineCategoriesChange = (productId: string, next: string[], primary: string) => {
    updateProduct(
      productId,
      {
        categories: next,
        category: primary || next[0] || '',
      },
      activeStore.id,
    );
  };

  // Checkbox handlers
  const toggleSelectAll = () => {
    if (selectedProductIds.length === pagedProducts.length) {
      setSelectedProductIds([]);
    } else {
      setSelectedProductIds(pagedProducts.map((p) => p.id));
    }
  };

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Open Edit — always full StoreProductEditorView (same fields as create/full page).
  // Side drawer was a partial form; Owner needs pricing/inventory/options/SEO/brand parity.
  const handleOpenEdit = (product: Product, _openAsFullPage = false) => {
    setCreatingProduct(null);
    setEditingProductId(product.id);
    setEditingProductDetail(product);
    setIsSideDrawerOpen(false);
    setCurrentView('edit');
    if (isApiEnabled() && activeStore?.id) {
      void fetchProduct(activeStore.id, product.id)
        .then((full) => {
          setEditingProductDetail(full);
        })
        .catch(() => {
          /* keep list row; editor still loads variations via fetchVariations */
        });
    }
  };

  // Open New Product — straight into full editor (default: ready / physical product)
  const handleOpenNewProduct = useCallback((opts?: { grouped?: boolean }) => {
    if (!sub.writable) {
      toast(sub.message ?? t('subNotWritable'), 'error');
      return;
    }
    if (!planGate.ok) {
      toast(planGate.message, 'error');
      return;
    }
    const grouped = Boolean(opts?.grouped);
    const draft: Product = {
      id: `draft-${Date.now()}`,
      storeId: activeStore.id,
      name: '',
      sku: grouped ? `GRP-${Date.now().toString(36).toUpperCase()}` : '',
      category: categories[0] || 'General',
      categories: categories[0] ? [categories[0]] : [],
      price: 0,
      discountedPrice: 0,
      costPrice: 0,
      taxRate: 15,
      stock: 0,
      status: 'draft',
      isActive: true,
      isStale: false,
      publishedAt: '',
      image: '',
      galleryUrls: [],
      description: '',
      subtitle: '',
      productType: grouped ? 'grouped' : 'single',
      type: grouped ? 'grouped-product' : 'ready-product',
      isGrouped: grouped,
      purchasable: !grouped,
      groupChildren: [],
      brand: '',
      countryOfOrigin: 'Saudi Arabia',
      requiresShipping: true,
      trackInventory: !grouped,
      salesCount: 0,
      customUrl: '',
      seoTitle: '',
      seoDescription: '',
      tags: [],
      isFeatured: false,
    };
    setCreatingProduct(draft);
    setEditingProductId(null);
    setEditingProductDetail(null);
    setIsSideDrawerOpen(false);
    setCurrentView('edit');
  }, [activeStore.id, categories, isAr, planGate, sub, t, toast]);

  const handleCreateMethodSelect = useCallback(
    (method: ProductCreateMethod) => {
      setShowCreateMethodChooser(false);
      if (method === 'bulk') {
        setShowBulkModal(true);
        return;
      }
      if (method === 'grouped') {
        handleOpenNewProduct({ grouped: true });
        return;
      }
      handleOpenNewProduct();
    },
    [handleOpenNewProduct],
  );

  const handleAddProductClick = useCallback(() => {
    if (isCoffeeStoreUi) {
      if (!sub.writable) {
        toast(sub.message ?? t('subNotWritable'), 'error');
        return;
      }
      if (!planGate.ok) {
        toast(planGate.message, 'error');
        return;
      }
      setShowCreateMethodChooser(true);
      return;
    }
    handleOpenNewProduct();
  }, [handleOpenNewProduct, isCoffeeStoreUi, planGate, sub, t, toast]);

  useEffect(() => {
    const handleSubView = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail === 'type-picker') {
        handleOpenNewProduct();
        return;
      }
      if (!detail || detail === 'list') {
        setCurrentView('list');
        return;
      }
      if (detail === 'edit' || detail === 'brands' || detail === 'filters') {
        setCurrentView(detail);
      }
    };
    window.addEventListener('unityteck-product-view', handleSubView);
    return () => window.removeEventListener('unityteck-product-view', handleSubView);
  }, [handleOpenNewProduct]);

  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-products-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });
  useLayoutEffect(() => {
    const syncHost = () => {
      const host = document.querySelector('[data-products-header-actions="1"]');
      setHeaderActionsHost(host instanceof HTMLElement ? host : null);
    };
    syncHost();
    const wrap = document.querySelector('[data-store-tab-header-wrap="1"]') || document.body;
    const obs = new MutationObserver(syncHost);
    obs.observe(wrap, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  // Soft-delete → Recycle Bin (store-scoped, restoreable)
  const handleDeleteProduct = async (product: Product) => {
    const ok = await confirm({
      title: isAr ? 'نقل إلى سلة المحذوفات' : 'Move to Recycle Bin',
      message: isAr
        ? `سيتم نقل «${getProductDisplayName(product, locale) || product.name}» إلى سلة المحذوفات.`
        : `“${getProductDisplayName(product, locale) || product.name}” will move to the Recycle Bin.`,
      confirmLabel: isAr ? 'نقل إلى السلة' : 'Move to Bin',
      danger: true,
    });
    if (ok) {
      setDeletedProducts((prev) => [toTrashRow(product), ...prev.filter((x) => x.id !== product.id)]);
      deleteProduct(product.id, activeStore.id);
      if (editingProductId === product.id) {
        setCurrentView('list');
        setEditingProductId(null);
        setEditingProductDetail(null);
        setIsSideDrawerOpen(false);
      }
      toast(
        isAr ? 'تم نقل المنتج إلى سلة المحذوفات' : 'Product moved to Recycle Bin',
        'success',
      );
      void refreshRecycleBin();
    }
  };

  const handleRestoreTrashItem = async (item: TrashRow) => {
    setRecycleBusy(true);
    try {
      if (isApiEnabled()) {
        await restoreProductApi(activeStore.id, item.id);
        await revalidateResource(activeStore.id, 'products');
        setCatalogNonce((n) => n + 1);
      } else if (item.rawProduct) {
        addProduct({ ...item.rawProduct, status: 'draft', isActive: false }, activeStore.id);
      }
      setDeletedProducts((prev) => prev.filter((p) => p.id !== item.id));
      setSelectedDeletedIds((prev) => prev.filter((id) => id !== item.id));
      toast(isAr ? 'تم استرجاع المنتج بنجاح' : 'Product restored successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر الاسترجاع' : 'Restore failed', 'error');
    } finally {
      setRecycleBusy(false);
    }
  };

  const handleForceDeleteTrashItem = async (item: TrashRow) => {
    const ok = await confirm({
      title: isAr ? 'حذف نهائي' : 'Permanent Delete',
      message: isAr
        ? `حذف «${item.name}» نهائياً؟ لا يمكن التراجع.`
        : `Permanently delete “${item.name}”? This cannot be undone.`,
      confirmLabel: isAr ? 'حذف نهائي' : 'Delete Forever',
      danger: true,
    });
    if (!ok) return;
    setRecycleBusy(true);
    try {
      if (isApiEnabled()) {
        await forceDeleteProductApi(activeStore.id, item.id);
      }
      setDeletedProducts((prev) => prev.filter((p) => p.id !== item.id));
      setSelectedDeletedIds((prev) => prev.filter((id) => id !== item.id));
      toast(isAr ? 'تم الحذف النهائي للمنتج' : 'Product permanently deleted', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Delete failed', 'error');
    } finally {
      setRecycleBusy(false);
    }
  };

  // Duplicate product handler
  const handleDuplicateProduct = (product: Product) => {
    if (!sub.writable) {
      toast(sub.message ?? t('subNotWritable'), 'error');
      return;
    }
    const dup: Product = {
      ...product,
      id: `prod-${Date.now()}`,
      name: isAr ? `${product.name}(نسخة)` : `${product.name} (Copy)`,
      sku: `${product.sku}-COPY`,
      salesCount: 0,
      status: 'draft',
    };
    addProduct(dup, activeStore.id);
    toast(isAr ? 'تم نسخ المنتج بنجاح كمسودة' : 'Product duplicated as draft', 'success');
  };

  const handleBulkImport = (newProducts: Omit<Product, 'id' | 'storeId' | 'publishedAt' | 'isStale'>[]) => {
    newProducts.forEach((p) => {
      addProduct(p, activeStore.id);
    });
  };

  // Status Badge — opaque ink (never glass --surface / white-on-white)
  const getStatusChip = (status: string, stock: number) => {
    if (stock === 0) {
      return (
        <span
          className="u-product-status-chip u-product-status-chip--out px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 border"
          style={{
            background: '#fff1f2',
            borderColor: '#fecdd3',
            color: '#be123c',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#e11d48' }} />
          <span>{t('outOfStock')}</span>
        </span>
      );
    }
    if (status === 'published' || status === 'active') {
      return (
        <span
          className="u-product-status-chip u-product-status-chip--active px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 border"
          style={{
            background: '#ecfdf5',
            borderColor: '#a7f3d0',
            color: '#047857',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#10b981' }} />
          <span>{t('activeProducts')}</span>
        </span>
      );
    }
    return (
      <span
        className="u-product-status-chip u-product-status-chip--draft px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 border"
        style={{
          background: '#f1f5f9',
          borderColor: '#cbd5e1',
          color: '#0f172a',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#64748b' }} />
        <span>{t('draftProducts')}</span>
      </span>
    );
  };

  // ────────────────────────────────────────────────
  //  VIEW 2: 3-COLUMN PRODUCT EDITOR (Mockup 07 Exact)
  // ────────────────────────────────────────────────
  if (currentView === 'edit' && editingProduct) {
    return (
      <>
      <StoreProductEditorView
        key={editingProduct.id}
        product={editingProduct}
        mode={isCreatingProduct ? 'create' : 'edit'}
        saveSuccessBusy={Boolean(createSaveSuccess)}
        storeName={activeStore.name}
        storeSlug={activeStore.slug}
        storeId={activeStore.id}
        canMutate={sub.writable}
        onNavigateTab={onNavigateTab}
        categories={categories}
        categoryOptions={categoryOptions.map((o) => ({ value: o.value, label: o.label, id: o.id, depth: o.depth }))}
        storeCategories={storeCategoryRows}
        onCategoriesCreated={() => void reloadStoreCategories()}
        onBrandsCreated={() => setAvailableStoreBrands(getStoreBrands(activeStore.id))}
        availableBrands={availableStoreBrands.map((b: any) => (typeof b === 'string' ? b : (b.nameEn || b.nameAr || b.name || '')))}
        visibleSections={visibleEditSections}
        catalogProducts={[...apiRows, ...currentProducts]}
        onOpenProduct={(childId) => {
          setCreatingProduct(null);
          setEditingProductId(childId);
          setEditingProductDetail(null);
          setIsSideDrawerOpen(false);
          setCurrentView('edit');
          void fetchProduct(activeStore.id, childId)
            .then((full) => setEditingProductDetail(full))
            .catch(() => undefined);
        }}
        onBack={() => {
          if (createSaveSuccess) return;
          requestCloseProductsInner();
        }}
        onSave={(updatedData) => {
          if (createSaveSuccess) return;
          if (isCreatingProduct) {
            const { id: _id, storeId: _storeId, publishedAt: _publishedAt, isStale: _isStale, ...restDraft } =
              editingProduct;
            const isGroupedCreate =
              (updatedData.productType || restDraft.productType) === 'grouped' ||
              Boolean(updatedData.isGrouped || restDraft.isGrouped);
            addProduct(
              {
                ...restDraft,
                ...updatedData,
                name: (updatedData.name ?? restDraft.name ?? '').trim(),
                sku: (updatedData.sku ?? restDraft.sku ?? '').trim(),
                productType: isGroupedCreate ? 'grouped' : (updatedData.productType ?? restDraft.productType),
                isGrouped: isGroupedCreate,
                purchasable: isGroupedCreate ? false : (updatedData.purchasable ?? true),
                status: updatedData.status ?? 'draft',
                isActive: updatedData.isActive ?? true,
                image: sanitizeProductImageUrl(updatedData.image),
                galleryUrls: (updatedData.galleryUrls || [])
                  .map((u) => sanitizeProductImageUrl(u))
                  .filter(Boolean),
                salesCount: 0,
              },
              activeStore.id,
            );
            const successMsg = isGroupedCreate
              ? isAr
                ? 'تم إنشاء المجموعة. افتحها مجدداً لإضافة المنتجات الفرعية (3–4).'
                : 'Group created. Re-open it to add 3–4 child products.'
              : t('productCreatedSuccess');
            setCreateSaveSuccess({ message: successMsg });
            return;
          }
          updateProduct(
            editingProduct.id,
            {
              ...updatedData,
              image: sanitizeProductImageUrl(updatedData.image),
              galleryUrls: (updatedData.galleryUrls || [])
                .map((u) => sanitizeProductImageUrl(u))
                .filter(Boolean),
            },
            activeStore.id,
          );
          setCatalogNonce((n) => n + 1);
          toast(t('productSavedSuccess'), 'success');
        }}
        onDelete={() => {
          if (isCreatingProduct) {
            requestCloseProductsInner();
            return;
          }
          handleDeleteProduct(editingProduct);
        }}
        onDuplicate={
          isCreatingProduct
            ? undefined
            : (prod) => {
                const duplicateId = `prod_${Date.now()}`;
                const duplicateProduct: Product = {
                  ...prod,
                  id: duplicateId,
                  storeId: activeStore.id,
                  name: isAr ? `${prod.name}(نسخة)` : `${prod.name} (Copy)`,
                  sku: `${prod.sku}-COPY`,
                  publishedAt: new Date().toISOString(),
                  isStale: false,
                };
                addProduct(duplicateProduct, activeStore.id);
                setEditingProductId(duplicateId);
                toast(isAr ? 'تم نسخ المنتج بنجاح' : 'Product duplicated successfully', 'success');
              }
        }
      />
      <GlobalModal
        isOpen={Boolean(createSaveSuccess)}
        onClose={() => undefined}
        closeOnBackdrop={false}
        closeOnEscape={false}
        zIndexClassName="z-[120000]"
        contentClassName="w-full max-w-sm"
        aria-label={createSaveSuccess?.message || (isAr ? 'تم الحفظ' : 'Saved')}
        role="alertdialog"
      >
        <div
          className="product-save-success-card rounded-3xl border p-7 sm:p-8 text-center space-y-4 shadow-2xl"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <div className="product-save-success-icon-wrap mx-auto relative flex h-20 w-20 items-center justify-center">
            <span className="product-save-success-ring absolute inset-0 rounded-full" aria-hidden />
            <span
              className="product-save-success-icon relative flex h-16 w-16 items-center justify-center rounded-full text-white"
              style={{ background: 'var(--portal-cta, var(--accent))' }}
            >
              <CheckCircle2 className="h-9 w-9" strokeWidth={2.25} />
            </span>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text)' }}>
              {isAr ? 'تم الحفظ' : 'Saved'}
            </h3>
            <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--muted)' }}>
              {createSaveSuccess?.message}
            </p>
            <p className="text-[11px] font-semibold pt-1" style={{ color: 'var(--accent)' }}>
              {isAr ? 'جاري الرجوع إلى المنتجات…' : 'Returning to products…'}
            </p>
          </div>
        </div>
      </GlobalModal>
    </>
    );
  }

  // VIEW 5: ADVANCED FILTERS (Deleted Products lives under Products ⋮ menu)
  if (currentView === 'filters') {
    return (
      <AdminPageShell className="pb-16 max-w-[1600px] mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => requestCloseProductsInner()}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border flex items-center gap-2 cursor-pointer"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{isAr ? 'المنتجات فقط' : 'Products Only'}</span>
          </button>
        </div>

        <ProductFiltersPanel
          storeId={activeStore.id}
          criteria={filterCriteria}
          onCriteriaChange={setFilterCriteria}
          onApply={() => {
            requestCloseProductsInner();
            toast(isAr ? 'تم تطبيق الفلاتر على قائمة المنتجات' : 'Filters applied to catalog', 'success');
          }}
          onClear={() => {
            setFilterCriteria({
              channel: 'All',
              brand: 'All',
              search: '',
              productType: 'All',
              category: 'All',
              status: 'All',
            });
            setSelectedCategory('all');
          }}
          availableBrands={availableStoreBrands}
          availableCategories={categories}
          showHeader={true}
          onNavigateBack={() => requestCloseProductsInner()}
        />
      </AdminPageShell>
    );
  }

  // ────────────────────────────────────────────────
  //  VIEW 1: PRODUCTS LIST DIRECTORY (Mockup 06 Exact)
  // ────────────────────────────────────────────────
  return (
    <AdminPageShell className="max-w-[1600px] mx-auto flex flex-col -mb-16 pb-4">
      {/* All-Products subnav toolbar removed — navigation via sidebar + header actions */}
      <ConnectedWorkspaceBanner page="products" />

      {/* Action Controls — title row on wide screens; wrap below when space is tight */}
      {(() => {
        const actions = (
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0 w-full justify-end">
          {/* + Add Product — first on mobile so it doesn't collide with chrome */}
          <button
            type="button"
            onClick={handleAddProductClick}
            className="order-1 sm:order-none px-3.5 sm:px-4 py-2 text-xs font-bold text-white rounded-xl flex items-center gap-2 shadow-xs cursor-pointer transition-all hover:opacity-95 shrink-0"
            style={{ background: 'var(--portal-cta)' }}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t('addProduct')}</span>
          </button>

          {/* Plan Limit Info Pill */}
          <div
            className="order-3 sm:order-none px-3 py-1.5 rounded-xl border text-[11px] font-bold shrink-0"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            {planInfo.name}: {currentProducts.length} / {planInfo.productLimit === Infinity ? '∞' : planInfo.productLimit}
          </div>

          {/* Search Input — live filter; clear never overlaps text (AR/EN) */}
          <div className="order-2 sm:order-none relative w-full sm:w-auto min-w-0 sm:min-w-[220px] md:min-w-[280px] grow sm:grow-0 basis-full sm:basis-auto z-[1]">
            <Search
              className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-[1]"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={t('searchProductsPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className={`w-full ps-10 py-2 text-xs rounded-xl border focus:outline-none transition-shadow ${
                search ? 'pe-9' : 'pe-4'
              }`}
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
              aria-label={t('searchProductsPlaceholder')}
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 w-5 h-5 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 cursor-pointer z-[1]"
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setCurrentView('filters')}
            className="order-3 sm:order-none px-3.5 py-2 text-xs font-bold rounded-xl border flex items-center gap-2 shadow-xs cursor-pointer transition-all hover:opacity-90 shrink-0"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <Filter className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'الفلاتر' : 'Filters'}</span>
          </button>

          {/* Products more menu: Import Products + Deleted Products — desktop only (broken on mobile) */}
          <div ref={productsMoreMenuRef} className="hidden sm:block order-3 sm:order-none relative shrink-0">
            <button
              type="button"
              onClick={() => setShowProductsMoreMenu((open) => !open)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl border shadow-xs cursor-pointer transition-all hover:opacity-90 overflow-hidden"
              style={{
                background: showProductsMoreMenu ? 'var(--bg)' : 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
              aria-label={isAr ? 'المزيد' : 'More actions'}
              aria-expanded={showProductsMoreMenu}
              aria-haspopup="menu"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {showProductsMoreMenu && (
              <div
                role="menu"
                className="absolute end-0 top-full mt-1.5 z-40 min-w-[11.5rem] rounded-xl border shadow-lg overflow-hidden py-1"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowProductsMoreMenu(false);
                    setShowBulkModal(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-[var(--bg)] cursor-pointer text-start"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{isAr ? 'استيراد منتجات' : 'Import Products'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowProductsMoreMenu(false);
                    onNavigateTab?.('ai-product-import');
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-[var(--bg)] cursor-pointer text-start"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{isAr ? 'استيراد المنتجات بـ AI' : 'AI Import & Manage Products'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowProductsMoreMenu(false);
                    void refreshRecycleBin();
                    setShowRecycleBin(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-[var(--bg)] cursor-pointer text-start"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{isAr ? 'المنتجات المحذوفة' : 'Deleted Products'}</span>
                  {deletedProducts.length > 0 ? (
                    <span
                      className="ms-auto min-w-[1.15rem] h-[1.15rem] px-1 rounded-full text-[10px] font-black text-white flex items-center justify-center"
                      style={{ background: 'var(--accent)' }}
                    >
                      {deletedProducts.length > 99 ? '99+' : deletedProducts.length}
                    </span>
                  ) : null}
                </button>
              </div>
            )}
          </div>
        </div>
        );
        return headerActionsHost ? createPortal(actions, headerActionsHost) : actions;
      })()}

      {/* ── 4 KPI CARDS — Holst surface (no slate/blue/purple gray washes) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
        {(
          [
            {
              key: 'total',
              label: t('totalProductsCard'),
              value: kpi.total,
              growth: kpi.totalGrowth,
              icon: Package,
              tone: 'accent' as const,
            },
            {
              key: 'active',
              label: t('activeProducts'),
              value: kpi.active,
              growth: kpi.activeGrowth,
              icon: TrendingUp,
              tone: 'success' as const,
            },
            {
              key: 'oos',
              label: t('outOfStock'),
              value: kpi.outOfStock,
              growth: kpi.outOfStockGrowth,
              icon: AlertTriangle,
              tone: 'danger' as const,
            },
            {
              key: 'draft',
              label: t('draftProducts'),
              value: kpi.draft,
              growth: null as null,
              icon: Tag,
              tone: 'muted' as const,
              badge: isAr ? 'مسودات' : 'Draft',
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const iconColor =
            card.tone === 'success'
              ? 'var(--tone-success)'
              : card.tone === 'danger'
                ? 'var(--tone-danger)'
                : card.tone === 'muted'
                  ? 'var(--muted)'
                  : 'var(--accent)';
          return (
            <div
              key={card.key}
              className="store-glass-kpi p-3 sm:p-5 rounded-2xl border flex flex-col justify-between transition-all min-w-0"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
                boxShadow: 'none',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {card.label}
                </span>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--icon-box-bg)',
                    color: iconColor,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between mt-3 gap-2">
                <span className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
                  {card.value.toLocaleString()}
                </span>
                {card.growth && card.growth.hasData ? (
                  <span
                    className="text-xs font-bold flex items-center gap-0.5 px-2 py-0.5 rounded-md"
                    style={{
                      color: card.growth.pct >= 0 ? 'var(--tone-success)' : 'var(--tone-danger)',
                      background:
                        card.growth.pct >= 0
                          ? 'color-mix(in srgb, var(--tone-success) 12%, transparent)'
                          : 'color-mix(in srgb, var(--tone-danger) 12%, transparent)',
                    }}
                  >
                    {card.growth.pct >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    <span>{Math.abs(card.growth.pct)}%</span>
                  </span>
                ) : card.badge ? (
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-md"
                    style={{
                      color: 'var(--muted)',
                      background: 'color-mix(in srgb, var(--muted) 10%, transparent)',
                    }}
                  >
                    {card.badge}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── CATALOG CONTAINER (TABLE OR GRID) + SIDE DRAWER (Screenshot 2 Exact) ── */}
      <div className={isSideDrawerOpen && editingProduct ? 'flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-0' : 'flex-1 flex flex-col w-full min-h-0'}>
        {/* Main Catalog View (Left Column if Drawer Open) */}
        <div className={isSideDrawerOpen && editingProduct ? 'lg:col-span-5 xl:col-span-6 min-w-0 flex flex-col min-h-0' : 'w-full flex flex-col flex-1 min-h-0'}>
          {/* ── PRODUCTS TABLE / GRID CARD CONTAINER (Makdah Flowers Spec & Mockup 06 Exact) ── */}
          <div
            className="rounded-2xl border flex flex-col flex-1 overflow-hidden"
            style={{
              minHeight: 'calc(100dvh - 12rem)',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              boxShadow: 'none',
            }}
          >
            {/* ── TABLE TOOLBAR — top corners match card (no square bleed) ── */}
            <div
              className="p-3 border-b flex flex-col gap-3 relative z-30 rounded-t-2xl"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
                {/* Left: Bulk Selection & Actions & Grid/List View Toggles */}
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <label
                    className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none"
                    style={{ color: 'var(--text)' }}
                  >
                    <input
                      type="checkbox"
                      checked={pagedProducts.length > 0 && selectedProductIds.length === pagedProducts.length}
                      onChange={toggleSelectAll}
                      className="rounded cursor-pointer"
                    />
                    <span>{isAr ? 'تحديد الكل' : 'Select All'}</span>
                  </label>
                  <select
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-xl border focus:outline-none shrink-0"
                    style={{
                      background: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                    aria-label={isAr ? 'عمليات تحديد' : 'Selection Operations'}
                  >
                    <option value="">{isAr ? 'عمليات تحديد' : 'Selection Operations'}</option>
                    <option value="publish">{isAr ? 'نشر المنتج' : 'Publish Product'}</option>
                    <option value="draft">{isAr ? 'تحويل إلى مسودة' : 'Convert to Draft'}</option>
                    <option value="delete">{isAr ? 'حذف المحدد' : 'Delete Selected'}</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleApplyBulkAction}
                    disabled={selectedProductIds.length === 0}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold disabled:opacity-40 transition-colors cursor-pointer border shrink-0"
                    style={{
                      background: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>

                  <div
                    className="flex items-center p-0.5 rounded-xl border shadow-2xs ms-0 sm:ms-1 shrink-0"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('grid');
                        if (showColumnsPopover) closeFloatingPopovers();
                      }}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        viewMode === 'grid' ? 'text-white shadow-xs' : ''
                      }`}
                      style={
                        viewMode === 'grid'
                          ? { background: 'var(--accent)', color: '#fff' }
                          : { color: 'var(--muted)' }
                      }
                      title={isAr ? 'عرض شبكي' : 'Grid View'}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        viewMode === 'list' ? 'text-white shadow-xs' : ''
                      }`}
                      style={
                        viewMode === 'list'
                          ? { background: 'var(--accent)', color: '#fff' }
                          : { color: 'var(--muted)' }
                      }
                      title={isAr ? 'عرض جدولي' : 'List View'}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>

                  {viewMode === 'grid' && !tableCompact && (
                    <div
                      className="hidden sm:flex items-center p-0.5 rounded-xl border shadow-2xs shrink-0"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                      role="group"
                      aria-label={isAr ? 'عدد المنتجات في الصف' : 'Items per row'}
                      title={isAr ? 'عدد المنتجات في الصف' : 'Items per row'}
                    >
                      {([3, 4, 5, 6, 8, 10] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setGridCols(n)}
                          className="min-w-[1.75rem] px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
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
                  )}

                  {selectedProductIds.length > 0 && (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                        color: 'var(--accent)',
                      }}
                    >
                      {selectedProductIds.length} {isAr ? 'محدد' : 'selected'}
                    </span>
                  )}
                </div>

                {/* Right: Inline Edit + Customize Columns — own cluster, never overlaps left toolbar */}
                {viewMode === 'list' && (
                  <div className="flex items-center gap-2 flex-wrap justify-start lg:justify-end relative z-40 shrink-0 isolate">
                    <label
                      className="flex items-center gap-2 cursor-pointer px-2.5 py-1.5 rounded-xl border shadow-2xs shrink-0"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--text)' }}>
                        {isAr ? 'تعديل مباشر' : 'Inline Edit'}
                      </span>
                      <div className="relative inline-flex items-center">
                        <input
                          type="checkbox"
                          checked={isInlineEdit}
                          onChange={(e) => setIsInlineEdit(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div
                          className="w-8 h-4 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border after:rounded-full after:h-3 after:w-3.5 after:transition-all"
                          style={{
                            background: isInlineEdit ? 'var(--accent)' : 'color-mix(in srgb, var(--muted) 25%, transparent)',
                            borderColor: 'var(--border)',
                          }}
                        />
                      </div>
                      <div
                        title={
                          isAr
                            ? 'تعديل حقول المنتجات مباشرة في الجدول مع الحفظ التلقائي'
                            : 'Edit catalog fields inline with automatic persistence'
                        }
                        className="cursor-help"
                      >
                        <Info className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
                      </div>
                    </label>

                    <div className="relative shrink-0 z-40">
                      <button
                        ref={columnsBtnRef}
                        type="button"
                        onClick={openColumnsPopover}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors whitespace-nowrap"
                        style={
                          showColumnsPopover
                            ? {
                                background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent)',
                              }
                            : {
                                background: 'var(--surface)',
                                borderColor: 'var(--border)',
                                color: 'var(--text)',
                              }
                        }
                        aria-expanded={showColumnsPopover}
                        aria-haspopup="dialog"
                      >
                        <Sliders className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'تخصيص الأعمدة' : 'Customize Columns'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── CONDITIONAL VIEW: GRID OR TABLE ── */}
            <div
              ref={listScrollRef}
              className="relative z-0 flex-1 overflow-x-auto overflow-y-visible"
              style={{
                /* Long page: show ~40 rows without a short clipped inner box. */
                minHeight: 'min(85dvh, calc(100dvh - 10rem))',
              }}
            >
            {skuLookupHits.length > 0 ? (
              <div
                className="mx-4 sm:mx-5 mt-3 mb-1 rounded-xl border px-3 py-2.5 space-y-1.5"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <p className="text-[11px] font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'رمز المنتج مستخدم في:' : 'SKU used by:'}
                </p>
                <ul className="space-y-1">
                  {skuLookupHits.map((hit) => (
                    <li key={`${hit.id}-${hit.sku}`} className="text-[11px] font-semibold leading-snug">
                      <span className="font-mono" style={{ color: 'var(--accent)' }}>{hit.sku}</span>
                      <span style={{ color: 'var(--muted)' }}>
                        {isAr ? ' ← ' : ' → '}
                        {hit.name}
                        {hit.viaVariant ? (isAr ? ' (خيار)' : ' (variant)') : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {viewMode === 'grid' ? (
              /* ── 1. GRID VIEW (Mockup 06 & Screenshot 2 Exact) ── */
              <div className="p-4 sm:p-5 pb-8 flex-1">
                {catalogBusy && pagedProducts.length === 0 ? (
                  <SkeletonProductGrid count={8} columns={gridCols as any} />
                ) : pagedProducts.length === 0 ? (
                  <div className="py-16 text-center text-xs space-y-3" style={{ color: 'var(--muted)' }}>
                    <p>{emptyCatalogMessage}</p>
                    {(search.trim() ||
                      selectedCategory !== 'all' ||
                      filterCriteria.channel !== 'All' ||
                      filterCriteria.brand !== 'All' ||
                      filterCriteria.status !== 'All' ||
                      filterCriteria.productType !== 'All' ||
                      filterCriteria.category !== 'All' ||
                      filterCriteria.search.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setSelectedCategory('all');
                          setFilterCriteria({
                            channel: 'All',
                            brand: 'All',
                            search: '',
                            productType: 'All',
                            category: 'All',
                            status: 'All',
                          });
                          setPage(1);
                        }}
                        className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                      >
                        {isAr ? 'مسح عوامل التصفية' : 'Clear filters'}
                      </button>
                    )}
                    {currentProducts.length === 0 && (
                      <button
                        type="button"
                        onClick={reloadCatalog}
                        className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer block mx-auto"
                      >
                        {isAr ? 'إعادة تحميل المنتجات' : 'Reload products'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={`grid gap-4 sm:gap-5 ${
                      isSideDrawerOpen && editingProduct
                        ? /* Edit open: max 2/row so side editor stays wider on every laptop */
                          'grid-cols-1 sm:grid-cols-2'
                        : gridCols === 10
                          ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10'
                          : gridCols === 8
                            ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8'
                            : gridCols === 6
                              ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                              : gridCols === 5
                                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                                : gridCols === 4
                                  ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {pagedProducts.map((prod) => {
                      const isChecked = selectedProductIds.includes(prod.id);
                      const isEditing = editingProductId === prod.id && isSideDrawerOpen;
                      const cardImgUrl = prod.image || FALLBACK_PRODUCT_IMAGE;
                      const cardImgContain = true;

                      return (
                        <div
                          key={prod.id}
                          className={`u-product-card h-full min-h-[300px] rounded-2xl border p-3.5 flex flex-col group relative overflow-visible ${
                            isEditing
                              ? 'ring-2 shadow-sm u-product-card--focus'
                              : ''
                          }`}
                          style={{
                            background: 'var(--surface)',
                            borderColor: isEditing ? 'var(--accent)' : 'var(--border)',
                            boxShadow: isEditing
                              ? '0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent)'
                              : undefined,
                            color: 'var(--text)',
                          }}
                        >
                          {/* Top Controls Row inside Card */}
                          <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                            {/* Checkbox */}
                            <label className="cursor-pointer p-0.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectProduct(prod.id)}
                                className="rounded cursor-pointer w-4 h-4 border-slate-300"
                                style={{ accentColor: 'var(--accent)' }}
                              />
                            </label>

                            {/* Single ⋮ actions menu — keeps product data visible on mobile */}
                            <div className="relative z-20 pointer-events-auto bg-transparent">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  toggleProductActionMenu(prod.id, e.currentTarget);
                                }}
                                className="h-9 w-9 min-h-9 min-w-9 p-0 rounded-xl border shadow-2xs cursor-pointer transition-colors hover:opacity-90 touch-manipulation inline-flex items-center justify-center overflow-hidden"
                                style={{ borderColor: 'var(--border)', color: 'var(--muted)', background: 'var(--surface)' }}
                                title={isAr ? 'إجراءات المنتج' : 'Product actions'}
                                aria-label={isAr ? 'إجراءات المنتج' : 'Product actions'}
                                aria-expanded={activeActionMenuId === prod.id}
                                aria-haspopup="menu"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Product Image — full product visible, no half crop */}
                          <div
                            onClick={() => handleOpenEdit(prod)}
                            className={`aspect-square w-full max-h-[220px] sm:max-h-[240px] rounded-xl flex items-center justify-center cursor-pointer transition-transform overflow-hidden mb-3 shrink-0 ${cardImgContain ? 'p-3' : 'p-0'}`}
                            style={{
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <img
                              src={cardImgUrl}
                              alt={getProductDisplayName(prod, locale)}
                              onError={(e) => handleImageError(e, FALLBACK_PRODUCT_IMAGE)}
                              className={
                                cardImgContain
                                  ? 'max-w-full max-h-full w-auto h-auto object-contain'
                                  : 'w-full h-full object-cover object-center'
                              }
                            />
                          </div>

                          {/* Grid: heading + SKU — always fully visible (never clipped by card overflow) */}
                          <div className="mt-auto shrink-0 min-h-[3.5rem] pt-0.5">
                            <h4
                              onClick={() => handleOpenEdit(prod)}
                              title={getProductDisplayName(prod, locale)}
                              className="font-bold text-sm line-clamp-2 leading-snug cursor-pointer mb-1 min-h-[2.5rem]"
                              style={{ color: 'var(--text)' }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.color = 'var(--accent)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.color = 'var(--text)';
                              }}
                            >
                              {getProductDisplayName(prod, locale)}
                            </h4>
                            <p className="text-xs font-mono font-medium" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'رمز المنتج' : 'SKU'}: {prod.sku}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* ── 2. TABLE VIEW — fixed column mins + horizontal scroll (no column squash) ── */
              <div
                className={`min-w-0 w-full overflow-x-auto rounded-xl border ${isInlineEdit ? 'u-products-inline-edit' : ''}`}
                style={{ borderColor: 'var(--border)' }}
              >
                <table className="w-max min-w-full text-start text-xs border-separate border-spacing-0">
                  <thead className="sticky top-0 z-20" style={{ background: 'var(--surface)' }}>
                    <tr style={{ background: 'var(--surface)' }}>
                      {/* Selection Checkbox */}
                      <th className="py-3 px-2 w-10 min-w-[40px] text-center whitespace-nowrap" style={{ borderBottom: '1px solid var(--border)' }}>
                        <input
                          type="checkbox"
                          checked={pagedProducts.length > 0 && selectedProductIds.length === pagedProducts.length}
                          onChange={toggleSelectAll}
                          className="rounded cursor-pointer"
                        />
                      </th>

                      {/* Drag Handle Column when Inline Edit is Active */}
                      {isInlineEdit && (
                        <th className="py-3 px-1.5 w-8 min-w-[32px] text-center" style={{ borderBottom: '1px solid var(--border)' }}>
                          <span className="sr-only">{isAr ? 'إعادة ترتيب' : 'Reorder'}</span>
                        </th>
                      )}

                      {/* Image */}
                      {visibleColumns.image && (
                        <th className="py-3 px-2 w-14 min-w-[56px] text-center font-bold text-[11px] whitespace-nowrap" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'الصورة' : 'Image'}
                        </th>
                      )}

                      {/* Product Name */}
                      {visibleColumns.name && (
                        <th className="py-3 px-2 min-w-[180px] w-[200px] text-start font-bold text-[11px] whitespace-nowrap" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {t('product')}
                        </th>
                      )}

                      {/* SKU */}
                      {visibleColumns.sku && (
                        <th className="py-3 px-2 min-w-[120px] text-start font-bold text-[11px] whitespace-nowrap hidden sm:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'رمز المنتج' : 'SKU'}
                        </th>
                      )}

                      {/* Price */}
                      {visibleColumns.price && (
                        <th className="py-3 px-2 min-w-[96px] text-start font-bold text-[11px] whitespace-nowrap" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'السعر (⃁)' : 'Price (⃁)'}
                        </th>
                      )}

                      {/* Discount Price */}
                      {visibleColumns.salePrice && (
                        <th className="py-3 px-2 min-w-[120px] text-start font-bold text-[11px] whitespace-nowrap hidden md:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'سعر الخصم' : 'Discount Price (⃁)'}
                        </th>
                      )}

                      {/* Stock */}
                      {visibleColumns.stock && (
                        <th className="py-3 px-2 min-w-[72px] text-start font-bold text-[11px] whitespace-nowrap" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {t('stockCount')}
                        </th>
                      )}

                      {/* Category */}
                      {visibleColumns.category && (
                        <th
                          className="py-3 px-2 min-w-[180px] text-start font-bold text-[11px] whitespace-nowrap"
                          style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}
                        >
                          {t('categoryLabel')}
                        </th>
                      )}

                      {/* Status */}
                      {visibleColumns.status && (
                        <th className="py-3 px-2 min-w-[100px] text-start font-bold text-[11px] whitespace-nowrap" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'الحالة' : 'Status'}
                        </th>
                      )}

                      {/* Weight */}
                      {visibleColumns.weight && !tableCompact && (
                        <th className="py-3 px-2 min-w-[96px] text-start font-bold text-[11px] whitespace-nowrap hidden lg:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'الوزن (كجم)' : 'Weight (kg)'}
                        </th>
                      )}

                      {/* Brand */}
                      {visibleColumns.brand && !tableCompact && (
                        <th
                          className="py-3 ps-2 pe-4 min-w-[140px] text-start font-bold text-[11px] whitespace-nowrap hidden lg:table-cell"
                          style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}
                        >
                          {isAr ? 'العلامة التجارية' : 'Brand'}
                        </th>
                      )}

                      {/* Product Type */}
                      {visibleColumns.productType && !tableCompact && (
                        <th className="py-3 px-2 min-w-[120px] text-start font-bold text-[11px] whitespace-nowrap hidden lg:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'نوع المنتج' : 'Product Type'}
                        </th>
                      )}

                      {/* Google Categories */}
                      {visibleColumns.googleCategories && !tableCompact && (
                        <th className="py-3 px-2 min-w-[180px] text-start font-bold text-[11px] whitespace-nowrap hidden xl:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'تصنيفات جوجل' : 'Google Categories'}
                        </th>
                      )}

                      {/* Sales Channels */}
                      {visibleColumns.salesChannels && !tableCompact && (
                        <th className="py-3 px-2 min-w-[140px] text-start font-bold text-[11px] whitespace-nowrap hidden xl:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'قنوات البيع' : 'Sales Channels'}
                        </th>
                      )}

                      {/* Discount Start Date */}
                      {visibleColumns.discountStartDate && !tableCompact && (
                        <th className="py-3 px-2 min-w-[130px] text-start font-bold text-[11px] whitespace-nowrap hidden xl:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'بداية الخصم' : 'Discount Start Date'}
                        </th>
                      )}

                      {/* Discount End Date */}
                      {visibleColumns.discountEndDate && !tableCompact && (
                        <th className="py-3 px-2 min-w-[130px] text-start font-bold text-[11px] whitespace-nowrap hidden xl:table-cell" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                          {isAr ? 'نهاية الخصم' : 'Discount End Date'}
                        </th>
                      )}

                      {/* Actions — sticky end; opaque bg (glass --surface is translucent → Brand bleed) */}
                      {visibleColumns.actions && (
                        <th
                          className="u-products-actions-sticky py-3 px-1.5 text-center font-bold text-[11px] w-14 min-w-[3.5rem] max-w-[3.5rem] whitespace-nowrap sticky end-0 z-30"
                          style={{
                            color: 'var(--muted)',
                            borderBottom: '1px solid var(--border)',
                            borderInlineStart: '1px solid var(--border)',
                          }}
                        >
                          <span className="sr-only">{isAr ? 'إجراءات' : 'Actions'}</span>
                          <MoreVertical className="w-3.5 h-3.5 mx-auto opacity-60" aria-hidden />
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {catalogBusy && pagedProducts.length === 0 ? (
                      Array.from({ length: 8 }).map((_, rIdx) => (
                        <SkeletonTableRow key={`prod-skel-${rIdx}`} columns={10} />
                      ))
                    ) : pagedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={24} className="py-12 text-center text-xs" style={{ color: 'var(--muted)' }}>
                          <div className="space-y-3">
                            <p>{emptyCatalogMessage}</p>
                            {(search.trim() ||
                              selectedCategory !== 'all' ||
                              filterCriteria.channel !== 'All' ||
                              filterCriteria.brand !== 'All' ||
                              filterCriteria.status !== 'All' ||
                              filterCriteria.productType !== 'All' ||
                              filterCriteria.category !== 'All' ||
                              filterCriteria.search.trim()) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearch('');
                                  setSelectedCategory('all');
                                  setFilterCriteria({
                                    channel: 'All',
                                    brand: 'All',
                                    search: '',
                                    productType: 'All',
                                    category: 'All',
                                    status: 'All',
                                  });
                                  setPage(1);
                                }}
                                className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                              >
                                {isAr ? 'مسح عوامل التصفية' : 'Clear filters'}
                              </button>
                            )}
                            {currentProducts.length === 0 && (
                              <button
                                type="button"
                                onClick={reloadCatalog}
                                className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                              >
                                {isAr ? 'إعادة تحميل المنتجات' : 'Reload products'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      pagedProducts.map((prod) => {
                        const isChecked = selectedProductIds.includes(prod.id);
                        const brandRaw = String(prod.brand || (prod as any).brandName || '').trim();
                        const brandVal = getBrandDisplayLabel(brandRaw, locale, availableStoreBrands);
                        const productTypeVal = String(prod.productType || prod.type || '').trim();
                        const productTypeLabel = getProductTypeLabel(productTypeVal, isAr);
                        const googleCategoryVal = resolveGoogleTaxonomyLabel(prod.googleTaxonomy, isAr);
                        const salesChannelVals = Array.isArray(prod.salesChannels)
                          ? prod.salesChannels
                          : Array.isArray((prod as any).channels)
                            ? (prod as any).channels
                            : [];
                        const discountStartVal = formatProductDate(prod.discountStartAt);
                        const discountEndVal = formatProductDate(prod.discountEndAt);

                        return (
                          <tr
                            key={prod.id}
                            className="group/prod-row border-b hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            {/* Checkbox */}
                            <td className="py-2.5 px-2 w-10 min-w-[40px] text-center align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectProduct(prod.id)}
                                className="rounded cursor-pointer"
                              />
                            </td>

                            {/* Drag Handle if Inline Edit is ON */}
                            {isInlineEdit && (
                              <td className="py-2.5 px-1.5 w-8 min-w-[32px] text-center align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                <GripVertical className="w-3.5 h-3.5 text-slate-400 mx-auto cursor-grab" />
                              </td>
                            )}

                            {/* Image Thumbnail */}
                            {visibleColumns.image && (
                              <td className="py-2 px-2 w-14 min-w-[56px] text-center align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                <img
                                  src={prod.image || FALLBACK_PRODUCT_IMAGE}
                                  alt={getProductDisplayName(prod, locale)}
                                  onError={(e) => handleImageError(e, FALLBACK_PRODUCT_IMAGE)}
                                  width={40}
                                  height={40}
                                  className="u-product-list-thumb rounded-lg object-contain border mx-auto p-0.5"
                                  style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
                                />
                              </td>
                            )}

                            {/* Product Name */}
                            {visibleColumns.name && (
                              <td className="py-2.5 px-2 min-w-[180px] w-[200px] align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="text"
                                    defaultValue={getProductDisplayName(prod, locale)}
                                    onBlur={(e) => handleInlineFieldChange(prod.id, 'name', e.target.value)}
                                    className="w-full min-w-0 px-2 py-1 text-xs font-semibold rounded-lg border bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : (
                                  <span
                                    onClick={() => handleOpenEdit(prod)}
                                    title={getProductDisplayName(prod, locale)}
                                    className="font-bold text-xs line-clamp-2 leading-snug cursor-pointer hover:underline hover:text-[var(--accent)] block max-w-[184px]"
                                    style={{ color: 'var(--text)', overflowWrap: 'anywhere' }}
                                  >
                                    {getProductDisplayName(prod, locale)}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* SKU — never break character-by-character */}
                            {visibleColumns.sku && (
                              <td className="py-2.5 px-2 min-w-[120px] hidden sm:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="text"
                                    defaultValue={prod.sku}
                                    onBlur={(e) => handleInlineFieldChange(prod.id, 'sku', e.target.value)}
                                    className="w-full min-w-[100px] px-1.5 py-1 text-xs font-mono font-bold rounded-lg border bg-white dark:bg-slate-900 uppercase focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : (
                                  <span className="text-[11px] font-mono text-slate-400 font-bold whitespace-nowrap truncate block max-w-[140px]" title={prod.sku}>
                                    {prod.sku}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* Price */}
                            {visibleColumns.price && (
                              <td className="py-2.5 px-2 min-w-[96px] whitespace-nowrap font-bold text-xs align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="number"
                                    min="0"
                                    defaultValue={prod.price}
                                    onBlur={(e) => handleInlineFieldChange(prod.id, 'price', Number(e.target.value))}
                                    className="w-[4.5rem] px-1.5 py-1 text-xs font-bold font-mono rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : (
                                  money(prod.price)
                                )}
                              </td>
                            )}

                            {/* Sale Price */}
                            {visibleColumns.salePrice && (
                              <td className="py-2.5 px-2 min-w-[120px] whitespace-nowrap font-bold text-xs hidden md:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="number"
                                    min="0"
                                    defaultValue={prod.discountedPrice ?? ''}
                                    placeholder="-"
                                    onBlur={(e) =>
                                      handleInlineFieldChange(
                                        prod.id,
                                        'discountedPrice',
                                        e.target.value ? Number(e.target.value) : null
                                      )
                                    }
                                    className="w-[4.5rem] px-1.5 py-1 text-xs font-bold font-mono rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : prod.discountedPrice ? (
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    {money(prod.discountedPrice)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Stock with colored dot */}
                            {visibleColumns.stock && (
                              <td className="py-2.5 px-2 min-w-[72px] whitespace-nowrap text-xs align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      prod.stock === 0
                                        ? 'bg-rose-500'
                                        : prod.stock < 10
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500'
                                    }`}
                                    title={
                                      prod.stock === 0
                                        ? isAr
                                          ? 'نفدت الكمية'
                                          : 'Out of stock'
                                        : prod.stock < 10
                                          ? isAr
                                            ? 'مخزون منخفض'
                                            : 'Low stock'
                                          : isAr
                                            ? 'متوفر'
                                            : 'In stock'
                                    }
                                  />
                                  {isInlineEdit ? (
                                    <input
                                      type="number"
                                      min="0"
                                      defaultValue={prod.stock}
                                      onBlur={(e) => handleInlineFieldChange(prod.id, 'stock', Number(e.target.value))}
                                      className="w-14 px-1.5 py-1 text-xs font-mono font-bold rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                      style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                    />
                                  ) : (
                                    <span className="font-medium font-mono">{prod.stock}</span>
                                  )}
                                </div>
                              </td>
                            )}

                            {/* Category — inline edit: one row (picker + Add) EN/AR */}
                            {visibleColumns.category && (
                              <td
                                className="py-2 px-2 min-w-[180px] max-w-[220px] font-medium text-xs align-middle"
                                style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}
                              >
                                {isInlineEdit ? (
                                  <div className="w-full min-w-0 max-w-[200px]">
                                    <ProductCategoryMultiPicker
                                      compact
                                      selected={productSelectedCategories(prod)}
                                      options={
                                        categoryOptions.length > 0
                                          ? categoryOptions
                                          : categories.map((c) => ({
                                              value: c,
                                              label: getProductDisplayCategory(c, locale),
                                            }))
                                      }
                                      storeCategories={storeCategoryRows}
                                      storeId={activeStore.id}
                                      isAr={isAr}
                                      locale={locale}
                                      onChange={(next, primary) => handleInlineCategoriesChange(prod.id, next, primary)}
                                      onCategoriesCreated={() => void reloadStoreCategories()}
                                    />
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap gap-0.5 max-w-[160px]">
                                    {productSelectedCategories(prod).length > 0 ? (
                                      productSelectedCategories(prod).slice(0, 2).map((cat) => (
                                        <span
                                          key={cat}
                                          className="truncate max-w-full px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold"
                                          title={getProductDisplayCategory(cat, locale)}
                                        >
                                          {getProductDisplayCategory(cat, locale)}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-slate-400">-</span>
                                    )}
                                    {productSelectedCategories(prod).length > 2 ? (
                                      <span className="text-[10px] font-bold text-slate-500">
                                        +{productSelectedCategories(prod).length - 2}
                                      </span>
                                    ) : null}
                                  </div>
                                )}
                              </td>
                            )}

                            {/* Status */}
                            {visibleColumns.status && (
                              <td className="py-2.5 px-2 min-w-[100px] whitespace-nowrap text-xs align-middle" style={{ borderBottom: '1px solid var(--border)' }}>
                                {isInlineEdit ? (
                                  <select
                                    defaultValue={prod.status}
                                    onChange={(e) => handleInlineFieldChange(prod.id, 'status', e.target.value as any)}
                                    className="u-product-status-select px-2 py-1 text-xs font-bold rounded-lg border focus:outline-none"
                                    style={{
                                      borderColor: '#cbd5e1',
                                      color: '#0f172a',
                                      background: '#ffffff',
                                    }}
                                  >
                                    <option value="published">{isAr ? 'منشور' : 'Published'}</option>
                                    <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
                                  </select>
                                ) : (
                                  getStatusChip(prod.status, prod.stock)
                                )}
                              </td>
                            )}

                            {/* Weight (kg) — empty when API has null (never invent 0.8) */}
                            {visibleColumns.weight && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[96px] whitespace-nowrap text-xs hidden lg:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    defaultValue={prod.weightKg ?? ''}
                                    onBlur={(e) => {
                                      const raw = e.target.value.trim();
                                      handleInlineFieldChange(
                                        prod.id,
                                        'weightKg',
                                        raw === '' ? null : Number(raw),
                                      );
                                    }}
                                    className="w-14 px-1.5 py-1 text-xs font-mono rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                    placeholder="—"
                                  />
                                ) : (
                                  <span className="font-mono text-slate-500">
                                    {prod.weightKg != null && Number.isFinite(Number(prod.weightKg))
                                      ? `${prod.weightKg} ${isAr ? 'كجم' : 'kg'}`
                                      : '—'}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* Brand — roomy so sticky Actions never sits on the label */}
                            {visibleColumns.brand && !tableCompact && (
                              <td
                                className="py-2.5 ps-2 pe-4 min-w-[140px] whitespace-nowrap text-xs hidden lg:table-cell align-middle"
                                style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}
                              >
                                {isInlineEdit ? (
                                  <input
                                    type="text"
                                    defaultValue={brandRaw}
                                    onBlur={(e) => handleInlineFieldChange(prod.id, 'brand', e.target.value)}
                                    className="w-full min-w-[6.5rem] max-w-[9rem] px-1.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : brandVal ? (
                                  <span className="max-w-[9rem] truncate block pe-1" title={brandVal}>
                                    {brandVal}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Product Type */}
                            {visibleColumns.productType && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[120px] whitespace-nowrap text-xs hidden lg:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="text"
                                    defaultValue={productTypeVal}
                                    onBlur={(e) => handleInlineFieldChange(prod.id, 'productType', e.target.value)}
                                    className="w-24 px-1.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : productTypeLabel ? (
                                  <span
                                    className="max-w-[130px] truncate block"
                                    title={productTypeLabel}
                                  >
                                    {productTypeLabel}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Google Categories — ellipsis, no vertical letter stack */}
                            {visibleColumns.googleCategories && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[180px] text-xs hidden xl:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {googleCategoryVal ? (
                                  <span className="max-w-[220px] truncate whitespace-nowrap block" title={googleCategoryVal}>
                                    {googleCategoryVal}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Sales Channels */}
                            {visibleColumns.salesChannels && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[140px] text-xs hidden xl:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {salesChannelVals.length > 0 ? (
                                  <span
                                    className="max-w-[160px] truncate whitespace-nowrap block"
                                    title={salesChannelVals.map((c: string) => getProductChannelLabel(c, isAr)).join(', ')}
                                  >
                                    {salesChannelVals.map((c: string) => getProductChannelLabel(c, isAr)).join(', ')}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Discount Start Date */}
                            {visibleColumns.discountStartDate && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[130px] whitespace-nowrap text-xs hidden xl:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="date"
                                    defaultValue={discountStartVal}
                                    onBlur={(e) =>
                                      handleInlineFieldChange(
                                        prod.id,
                                        'discountStartAt',
                                        e.target.value || null,
                                      )
                                    }
                                    className="px-1.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : discountStartVal ? (
                                  <span className="font-mono text-slate-500">{discountStartVal}</span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Discount End Date */}
                            {visibleColumns.discountEndDate && !tableCompact && (
                              <td className="py-2.5 px-2 min-w-[130px] whitespace-nowrap text-xs hidden xl:table-cell align-middle" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                                {isInlineEdit ? (
                                  <input
                                    type="date"
                                    defaultValue={discountEndVal}
                                    onBlur={(e) =>
                                      handleInlineFieldChange(
                                        prod.id,
                                        'discountEndAt',
                                        e.target.value || null,
                                      )
                                    }
                                    className="px-1.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-900 focus:outline-none"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                                  />
                                ) : discountEndVal ? (
                                  <span className="font-mono text-slate-500">{discountEndVal}</span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            )}

                            {/* Actions — opaque sticky (no Brand bleed through glass surface) */}
                            {visibleColumns.actions && (
                              <td
                                className="u-products-actions-sticky py-2.5 px-1.5 text-center whitespace-nowrap relative w-14 min-w-[3.5rem] max-w-[3.5rem] align-middle sticky end-0 z-20 group-hover/prod-row:bg-slate-50 dark:group-hover/prod-row:bg-slate-900"
                                style={{
                                  borderBottom: '1px solid var(--border)',
                                  borderInlineStart: '1px solid var(--border)',
                                }}
                              >
                                <div className="inline-flex items-center justify-center w-full relative z-20 pointer-events-auto">
                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        toggleProductActionMenu(prod.id, e.currentTarget);
                                      }}
                                      className="h-8 w-8 min-h-8 min-w-8 p-0 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors touch-manipulation inline-flex items-center justify-center overflow-hidden bg-white dark:bg-slate-950"
                                      style={{
                                        borderColor: 'var(--border)',
                                        color: 'var(--muted)',
                                        boxShadow: 'none',
                                      }}
                                      title={isAr ? 'إجراءات المنتج' : 'Product actions'}
                                      aria-label={isAr ? 'إجراءات المنتج' : 'Product actions'}
                                      aria-expanded={activeActionMenuId === prod.id}
                                      aria-haspopup="menu"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
            </div>

            {/* ── PAGINATION CONTROLS MATCHING MOCKUP 06 ── */}
            <div className="mt-auto">
            <WindowedPagination
              currentPage={safePage}
              totalPages={pageCount}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={(next) => {
                setPage(next);
                listScrollRef.current?.scrollTo({ top: 0 });
              }}
              onPageSizeChange={setPageSize}
              isAr={isAr}
              itemLabel={isAr ? 'منتج' : 'products'}
              pageSizeOptions={[10, 20, 30, 40, 50]}
            />
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: PRODUCT EDIT DRAWER (MATCHING SCREENSHOT 2) ── */}
        {isSideDrawerOpen && editingProduct && (
          <div className="lg:col-span-7 xl:col-span-6 min-w-0 sticky top-2 self-start h-[calc(100dvh-5rem)] max-h-[calc(100dvh-5rem)]">
            <ProductEditDrawer
              isOpen={isSideDrawerOpen}
              product={editingProduct}
              storeId={activeStore.id}
              categories={categories}
              categoryOptions={categoryOptions.map((o) => ({ value: o.value, label: o.label, id: o.id, depth: o.depth }))}
              storeCategories={storeCategoryRows}
              onCategoriesCreated={() => void reloadStoreCategories()}
              availableBrands={availableStoreBrands}
              visibleSections={visibleEditSections}
              onNavigateTab={onNavigateTab}
              onClose={() => {
                setIsSideDrawerOpen(false);
                setEditingProductId(null);
                setEditingProductDetail(null);
              }}
              onSave={(updatedData) => {
                updateProduct(editingProduct.id, updatedData, activeStore.id);
                toast(t('productSavedSuccess'), 'success');
                setIsSideDrawerOpen(false);
                setEditingProductId(null);
                setEditingProductDetail(null);
              }}
              onExpandFullView={() => {
                setIsSideDrawerOpen(false);
                setCurrentView('edit');
              }}
              onDelete={() => {
                setIsSideDrawerOpen(false);
                handleDeleteProduct(editingProduct);
              }}
              onDuplicate={() => {
                handleDuplicateProduct(editingProduct);
              }}
            />
          </div>
        )}
      </div>

      {/* Product ⋮ menu — body portal + solid panel (glass --surface stays opaque here) */}
      {(() => {
        const prod =
          (activeActionMenuId &&
            (pagedProducts.find((p) => p.id === activeActionMenuId) ||
              apiRows.find((p) => p.id === activeActionMenuId) ||
              currentProducts.find((p) => p.id === activeActionMenuId))) ||
          null;
        const isPublished = !!prod && (prod.status === 'published' || (prod as any).status === 'active');
        return (
          <FloatingPopover
            open={!!activeActionMenuId && !!prod}
            anchorRef={actionMenuAnchorRef}
            onClose={closeProductActionMenu}
            width={192}
            align="end"
            estimatedHeight={240}
            className="u-products-action-menu rounded-xl border shadow-xl p-1 text-xs font-semibold"
          >
            {!prod ? null : (
              <div role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleOpenEdit(prod);
                    closeProductActionMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{t('editProduct')}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleDuplicateProduct(prod);
                    closeProductActionMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>{isAr ? 'نسخ المنتج' : 'Duplicate Product'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleOpenEdit(prod, true);
                    closeProductActionMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                  <span>{t('viewProduct')}</span>
                </button>
                {!isPublished ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      updateProduct(prod.id, { status: 'published', isActive: true }, activeStore.id);
                      closeProductActionMenu();
                      toast(isAr ? 'تم نشر المنتج' : 'Product published', 'success');
                    }}
                    className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>{isAr ? 'نشر المنتج' : 'Publish Product'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      updateProduct(prod.id, { status: 'draft', isActive: false }, activeStore.id);
                      closeProductActionMenu();
                      toast(isAr ? 'تم تحويل المنتج إلى مسودة' : 'Converted to draft', 'success');
                    }}
                    className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                    <span>{isAr ? 'تحويل إلى مسودة' : 'Convert to Draft'}</span>
                  </button>
                )}
                <div className="h-px my-1" style={{ background: '#e2e8f0' }} />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeProductActionMenu();
                    void handleDeleteProduct(prod);
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('deleteProduct')}</span>
                </button>
              </div>
            )}
          </FloatingPopover>
        );
      })()}

      {/* Body-portal menus — anchored to trigger (never mid-screen / clipped) */}
      <FloatingPopover
        open={showColumnsPopover}
        anchorRef={columnsBtnRef}
        onClose={closeFloatingPopovers}
        width={280}
        align="end"
        estimatedHeight={380}
        preferBelow
        className="rounded-2xl border shadow-xl p-3 space-y-2.5"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="flex items-center justify-between pb-2 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <span className="font-bold text-xs" style={{ color: 'var(--text)' }}>
            {isAr ? 'تخصيص الأعمدة' : 'Customize Columns'}
          </span>
          <button
            type="button"
            onClick={closeFloatingPopovers}
            className="cursor-pointer"
            style={{ color: 'var(--muted)' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            placeholder={isAr ? 'بحث في الأعمدة...' : 'Search columns...'}
            value={columnSearch}
            onChange={(e) => setColumnSearch(e.target.value)}
            className="w-full ps-8 pe-2.5 py-1 text-xs rounded-lg border focus:outline-none"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        <div className="max-h-80 overflow-y-auto space-y-1.5 custom-scroll pe-1">
          {[
            { id: 'image', label: isAr ? 'الصورة' : 'Image' },
            { id: 'name', label: isAr ? 'اسم المنتج' : 'Product Name' },
            { id: 'sku', label: isAr ? 'رمز المنتج' : 'SKU' },
            { id: 'price', label: isAr ? 'السعر (⃁)' : 'Price (⃁)' },
            { id: 'salePrice', label: isAr ? 'سعر الخصم' : 'Discount Price (⃁)' },
            { id: 'stock', label: isAr ? 'المخزون' : 'Stock' },
            { id: 'category', label: isAr ? 'التصنيف' : 'Category' },
            { id: 'status', label: isAr ? 'الحالة' : 'Status' },
            { id: 'weight', label: isAr ? 'الوزن (كجم)' : 'Weight (kg)' },
            { id: 'brand', label: isAr ? 'العلامة التجارية' : 'Brand' },
            { id: 'productType', label: isAr ? 'نوع المنتج' : 'Product Type' },
            { id: 'googleCategories', label: isAr ? 'تصنيفات جوجل' : 'Google Categories' },
            { id: 'salesChannels', label: isAr ? 'قنوات البيع' : 'Sales Channels' },
            { id: 'discountStartDate', label: isAr ? 'بداية الخصم' : 'Discount Start Date' },
            { id: 'discountEndDate', label: isAr ? 'نهاية الخصم' : 'Discount End Date' },
            { id: 'actions', label: isAr ? 'إجراءات' : 'Actions' },
          ]
            .filter((c) => c.label.toLowerCase().includes(columnSearch.toLowerCase()))
            .map((col) => (
              <label
                key={col.id}
                className="flex items-center justify-between p-1.5 rounded-lg cursor-pointer text-xs"
                style={{ color: 'var(--text)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--hover-bg)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <span className="font-medium">{col.label}</span>
                <input
                  type="checkbox"
                  checked={visibleColumns[col.id] !== false}
                  onChange={(e) =>
                    setVisibleColumns((prev) => ({
                      ...prev,
                      [col.id]: e.target.checked,
                    }))
                  }
                  className="rounded cursor-pointer"
                />
              </label>
            ))}
        </div>

        <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={() => {
              setVisibleColumns({
                image: true,
                name: true,
                sku: true,
                price: true,
                salePrice: true,
                stock: true,
                category: true,
                status: true,
                weight: true,
                brand: true,
                productType: true,
                googleCategories: true,
                salesChannels: true,
                discountStartDate: false,
                discountEndDate: false,
                actions: true,
              });
              setColumnSearch('');
            }}
            className="text-[11px] font-bold hover:underline cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            {isAr ? 'إعادة ضبط للافتراضي' : 'Reset to Default'}
          </button>
        </div>
      </FloatingPopover>

      {/* ── DELETED PRODUCTS MODAL (store-scoped trash; opened from Products ⋮ menu) ── */}
      <GlobalModal
        isOpen={showRecycleBin}
        onClose={() => setShowRecycleBin(false)}
        dir={dir}
        aria-label={isAr ? 'المنتجات المحذوفة' : 'Deleted Products'}
        contentClassName="w-full max-w-4xl mx-4"
      >
        <div
          data-global-modal
          className="rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[min(88vh,720px)]"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
            fontFamily: 'var(--font-ui)',
          }}
        >
          <div
            className="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0"
            style={{ background: 'var(--portal-950)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'color-mix(in srgb, var(--portal-400) 22%, transparent)' }}
              >
                <Trash2 className="w-5 h-5" style={{ color: 'var(--portal-400)' }} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-white truncate">
                  {isAr ? 'المنتجات المحذوفة' : 'Deleted Products'}
                </h2>
                <p className="text-[11px] text-white/70">
                  {isAr
                    ? `${deletedProducts.length} منتج محذوف · استعادة أو حذف نهائي`
                    : `${deletedProducts.length} deleted · restore or delete forever`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRecycleBin(false)}
              className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-3 border-b flex flex-wrap items-center gap-2 shrink-0" style={{ borderColor: 'var(--border)' }}>
            <div className="relative flex-1 min-w-[12rem]">
              <Search className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={searchDeleted}
                onChange={(e) => setSearchDeleted(e.target.value)}
                placeholder={isAr ? 'بحث في المنتجات المحذوفة...' : 'Search deleted products...'}
                className="w-full ps-8 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                style={{ background: 'var(--input-bg, var(--bg))', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <button
              type="button"
              disabled={selectedDeletedIds.length === 0 || recycleBusy}
              onClick={async () => {
                const ids = [...selectedDeletedIds];
                for (const id of ids) {
                  const item = deletedProducts.find((p) => p.id === id);
                  if (item) await handleRestoreTrashItem(item);
                }
              }}
              className="px-3 py-2 text-xs font-bold rounded-xl text-white disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
              style={{ background: 'var(--portal-cta)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isAr ? 'استعادة المحدد' : 'Restore Selected'}
            </button>
            <button
              type="button"
              disabled={selectedDeletedIds.length === 0 || recycleBusy}
              onClick={async () => {
                const ids = [...selectedDeletedIds];
                for (const id of ids) {
                  const item = deletedProducts.find((p) => p.id === id);
                  if (item) await handleForceDeleteTrashItem(item);
                }
              }}
              className="px-3 py-2 text-xs font-bold rounded-xl border disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
              style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isAr ? 'حذف نهائي' : 'Delete Forever'}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {deletedProducts.filter((p) => {
              if (!searchDeleted.trim()) return true;
              const q = searchDeleted.toLowerCase();
              return (
                String(p.name || '').toLowerCase().includes(q) ||
                String(p.sku || '').toLowerCase().includes(q) ||
                String(p.category || '').toLowerCase().includes(q)
              );
            }).length === 0 ? (
              <div className="py-16 text-center text-xs opacity-60">
                {isAr ? 'لا توجد منتجات محذوفة' : 'No deleted products found in trash.'}
              </div>
            ) : (
              <table className="w-full text-start text-xs">
                <thead className="sticky top-0 z-10" style={{ background: 'var(--bg)' }}>
                  <tr className="border-b text-[11px] font-bold opacity-70" style={{ borderColor: 'var(--border)' }}>
                    <th className="py-2.5 px-4 w-10">
                      <input
                        type="checkbox"
                        className="rounded cursor-pointer"
                        checked={
                          deletedProducts.length > 0 &&
                          selectedDeletedIds.length ===
                            deletedProducts.filter((p) => {
                              if (!searchDeleted.trim()) return true;
                              const q = searchDeleted.toLowerCase();
                              return (
                                String(p.name || '').toLowerCase().includes(q) ||
                                String(p.sku || '').toLowerCase().includes(q)
                              );
                            }).length
                        }
                        onChange={() => {
                          const visible = deletedProducts.filter((p) => {
                            if (!searchDeleted.trim()) return true;
                            const q = searchDeleted.toLowerCase();
                            return (
                              String(p.name || '').toLowerCase().includes(q) ||
                              String(p.sku || '').toLowerCase().includes(q) ||
                              String(p.category || '').toLowerCase().includes(q)
                            );
                          });
                          setSelectedDeletedIds((prev) =>
                            prev.length === visible.length ? [] : visible.map((p) => p.id),
                          );
                        }}
                      />
                    </th>
                    <th className="py-2.5 px-3">{isAr ? 'المنتج' : 'Product'}</th>
                    <th className="py-2.5 px-3 hidden sm:table-cell">{isAr ? 'السعر' : 'Price'}</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">{isAr ? 'تاريخ الحذف' : 'Deleted'}</th>
                    <th className="py-2.5 px-4 text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {deletedProducts
                    .filter((p) => {
                      if (!searchDeleted.trim()) return true;
                      const q = searchDeleted.toLowerCase();
                      return (
                        String(p.name || '').toLowerCase().includes(q) ||
                        String(p.sku || '').toLowerCase().includes(q) ||
                        String(p.category || '').toLowerCase().includes(q)
                      );
                    })
                    .map((item) => (
                      <tr key={item.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            className="rounded cursor-pointer"
                            checked={selectedDeletedIds.includes(item.id)}
                            onChange={() =>
                              setSelectedDeletedIds((prev) =>
                                prev.includes(item.id) ? prev.filter((i) => i !== item.id) : [...prev, item.id],
                              )
                            }
                          />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.image ? (
                              <img
                                src={item.image}
                                alt=""
                                className="w-9 h-9 rounded-xl object-contain border shrink-0 p-0.5"
                                style={{ borderColor: 'var(--border)' }}
                                onError={handleImageError}
                              />
                            ) : (
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ background: 'var(--bg)' }}
                              >
                                <Package className="w-4 h-4 opacity-40" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold truncate">{item.name}</div>
                              <div className="text-[10px] opacity-55 font-mono truncate">
                                {isAr ? 'رمز المنتج' : 'SKU'}: {item.sku || '—'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-bold tabular-nums hidden sm:table-cell">{money(item.price)}</td>
                        <td className="py-3 px-3 text-[11px] opacity-60 hidden md:table-cell whitespace-nowrap">
                          {item.deletedAt}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={recycleBusy}
                              onClick={() => void handleRestoreTrashItem(item)}
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-white cursor-pointer disabled:opacity-40 flex items-center gap-1"
                              style={{ background: 'var(--portal-cta)' }}
                            >
                              <RotateCcw className="w-3 h-3" />
                              {isAr ? 'استعادة' : 'Restore'}
                            </button>
                            <button
                              type="button"
                              disabled={recycleBusy}
                              onClick={() => void handleForceDeleteTrashItem(item)}
                              className="p-1.5 rounded-lg cursor-pointer disabled:opacity-40"
                              style={{ color: '#e11d48' }}
                              title={isAr ? 'حذف نهائي' : 'Delete forever'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </GlobalModal>

      {/* ── BULK PRODUCT UPLOAD & EXPORT MODAL ── */}
      <BulkProductUploadModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onImportProducts={handleBulkImport}
        currentProducts={liveCatalog && apiRows.length > 0 ? apiRows : currentProducts}
        catalogTotal={liveCatalog ? apiTotal || apiRows.length : currentProducts.length}
        storeName={activeStore.name}
        storeId={activeStore.id}
      />

      {isCoffeeStoreUi && (
        <ProductCreateMethodChooser
          open={showCreateMethodChooser}
          isAr={isAr}
          onClose={() => setShowCreateMethodChooser(false)}
          onSelect={handleCreateMethodSelect}
        />
      )}
    </AdminPageShell>
  );
};

