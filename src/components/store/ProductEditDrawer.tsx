import React, { useMemo, useState, useEffect, useRef } from 'react';
import type { Product, StoreCategory } from '../../types';
import { ProductCategoryMultiPicker } from './ProductCategoryMultiPicker';
import { usePrefs } from '../../i18n/PrefsContext';
import { useTenant } from '../../context/TenantContext';
import { useToast } from '../common/ToastProvider';
import { MediaPickerModal } from '../common/MediaPickerModal';
import {
  handleImageError,
  FALLBACK_PRODUCT_IMAGE,
  sanitizeProductImageUrl,
} from '../../utils/imageFallback';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { RichTextEditor } from '../common/RichTextEditor';
import { CoffeeLearnMoreProductSection } from './CoffeeLearnMoreProductSection';
import type { CustomFieldItem } from './StoreProductEditorView';
import {
  isCoffeeProductEditorStore,
  isPurchaseCustomField,
} from '../../utils/coffeeLearnMoreFields';
import {
  X,
  Maximize2,
  Save,
  ImageIcon,
  FileText,
  Tag,
  Box,
  Layers,
  FileSpreadsheet,
  Search,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Edit,
  Check,
  UploadCloud,
  RotateCw,
  Star,
  Truck,
  Sparkles,
} from 'lucide-react';
import { commerceTerm } from '../../i18n/commerceTerms';
import { aiChrome } from '../../i18n/aiChrome';
import * as tenantApi from '../../api/tenantApi';
import { isApiEnabled } from '../../api/client';

/** Edit-panel sections merchants can show/hide via the Products toolbar Filter. */
export type ProductEditSectionKey =
  | 'images'
  | 'basic'
  | 'pricing'
  | 'inventory'
  | 'variations'
  | 'customFields'
  | 'learnMore'
  | 'seo'
  | 'categoryTags';

/** Default sections for Large Image (grid) and List edit drawers.
 * Variations / Product Options hidden by default (restore via Filter / Show chip). */
export const DEFAULT_PRODUCT_EDIT_SECTIONS: Record<ProductEditSectionKey, boolean> = {
  images: true,
  basic: true,
  pricing: true,
  inventory: true,
  variations: false,
  customFields: true,
  learnMore: true,
  seo: true,
  categoryTags: true,
};

export const PRODUCT_EDIT_SECTION_OPTIONS: {
  id: ProductEditSectionKey;
  labelEn: string;
  labelAr: string;
}[] = [
  { id: 'images', labelEn: 'Product Images', labelAr: 'صور المنتج' },
  { id: 'basic', labelEn: 'Product Name & Basic Info', labelAr: 'اسم المنتج والمعلومات الأساسية' },
  { id: 'pricing', labelEn: 'Price & Pricing', labelAr: 'السعر والتسعير' },
  { id: 'inventory', labelEn: 'Inventory & Shipping', labelAr: 'المخزون والشحن' },
  { id: 'variations', labelEn: 'Product Options & Variations', labelAr: 'خيارات وتنوعات المنتج' },
  { id: 'categoryTags', labelEn: 'Category & Tags', labelAr: 'التصنيف والوسوم' },
  { id: 'learnMore', labelEn: 'Learn More Page', labelAr: 'صفحة اعرف المزيد' },
  { id: 'customFields', labelEn: 'Custom Fields', labelAr: 'الحقول المخصصة' },
  { id: 'seo', labelEn: 'SEO Settings', labelAr: 'إعدادات تحسين محركات البحث' },
];

export interface ProductEditDrawerProps {
  isOpen: boolean;
  product: Product | null;
  storeId: string;
  categories: string[];
  /** Hierarchical labels (category + subcategory). Falls back to `categories`. */
  categoryOptions?: { value: string; label: string; depth?: number; id?: string }[];
  storeCategories?: StoreCategory[];
  availableBrands?: { id: string; name: string }[];
  onCategoriesCreated?: () => void;
  onClose: () => void;
  onSave: (updatedData: Partial<Product>) => void;
  onExpandFullView?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onNavigateTab?: (tab: string) => void;
  /** Section visibility (all sections shown — Filter toggles removed). */
  visibleSections?: Record<ProductEditSectionKey, boolean>;
}

export const ProductEditDrawer: React.FC<ProductEditDrawerProps> = ({
  isOpen,
  product,
  storeId,
  categories,
  categoryOptions,
  storeCategories = [],
  availableBrands = [],
  onCategoriesCreated,
  onClose,
  onSave,
  onExpandFullView,
  onDelete,
  onDuplicate,
  onNavigateTab,
  visibleSections = DEFAULT_PRODUCT_EDIT_SECTIONS,
}) => {
  const { t, locale, money } = usePrefs();
  const { toast } = useToast();
  const { storeActiveTheme, activeStore, updateProduct } = useTenant();
  const isAr = locale === 'ar';
  const coffeeThemeId =
    (storeId && storeActiveTheme?.[storeId]) ||
    (activeStore?.id && storeActiveTheme?.[activeStore.id]) ||
    '';
  const showCoffeeLearnMore = isCoffeeProductEditorStore({
    storeId: storeId || activeStore?.id,
    themeId: coffeeThemeId,
    slug: activeStore?.slug,
  });

  // Section Open/Close States (accordions)
  const [sectionsOpen, setSectionsOpen] = useState<Record<string, boolean>>({
    images: true,
    basic: true,
    pricing: true,
    inventory: true,
    variations: false,
    learnMore: true,
    customFields: false,
    seo: false,
  });

  const isSectionVisible = (key: ProductEditSectionKey) => {
    if (key === 'learnMore' && !showCoffeeLearnMore) return false;
    return visibleSections[key] !== false;
  };

  const aiUi = aiChrome(isAr);

  // Form Fields
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [sku, setSku] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [subtitleAr, setSubtitleAr] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const [brand, setBrand] = useState('');
  const [badge, setBadge] = useState<string>('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [tags, setTags] = useState<string[]>([]);

  // Pricing
  const [price, setPrice] = useState<number>(0);
  const [salePrice, setSalePrice] = useState<number | string>('');
  const [costPrice, setCostPrice] = useState<number>(0);
  const [taxRate, setTaxRate] = useState<number>(15);
  const [discountStartAt, setDiscountStartAt] = useState('');
  const [discountEndAt, setDiscountEndAt] = useState('');

  // Inventory & Shipping
  const [stock, setStock] = useState<number>(0);
  const [lowStockAlert, setLowStockAlert] = useState<number>(5);
  const [stockStatus, setStockStatus] = useState<string>('In Stock');
  const [weightKg, setWeightKg] = useState<number>(0.8);
  const [shippingClass, setShippingClass] = useState<string>('Shoes');
  const [dimensions, setDimensions] = useState<{ length: number; width: number; height: number }>({
    length: 30,
    width: 20,
    height: 12,
  });
  const [shippingMode, setShippingMode] = useState<'store_default' | 'own_delivery' | 'shipping_company'>(
    'store_default',
  );
  const [allowOwnDelivery, setAllowOwnDelivery] = useState(true);
  const [allowShippingCompany, setAllowShippingCompany] = useState(true);
  const [requiresOwnDriver, setRequiresOwnDriver] = useState(false);

  // Images
  const [mainImage, setMainImage] = useState<string>('');
  const [gallery, setGallery] = useState<string[]>([]);
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'main' | 'gallery' | 'thumbnail'>('gallery');
  const [targetThumbnailIndex, setTargetThumbnailIndex] = useState<number | null>(null);

  // Hidden File Inputs for Instant Device Selection (Ultra Fast)
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const thumbFileInputRef = useRef<HTMLInputElement>(null);
  const addFilesInputRef = useRef<HTMLInputElement>(null);

  // Custom Fields (+ coffee Learn More content blocks live in the same array)
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [learnMoreVideoUrl, setLearnMoreVideoUrl] = useState('');

  // SEO
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [aiSuggestBusy, setAiSuggestBusy] = useState(false);

  const purchaseCustomFields = useMemo(
    () => (showCoffeeLearnMore ? customFields.filter((f) => isPurchaseCustomField(f)) : customFields),
    [customFields, showCoffeeLearnMore],
  );

  // Populate from active product
  useEffect(() => {
    if (product) {
      setName(product.name || '');
      setNameAr(product.nameAr || '');
      setNameEn(product.nameEn || product.name || '');
      setSku(product.sku || '');
      setSubtitle(product.subtitle || '');
      setSubtitleAr(product.subtitleAr || '');
      setDescription(typeof product.description === 'string' ? product.description : '');
      setCategory(product.category || (categories[0] || ''));
      setProductCategories(Array.isArray(product.categories) && product.categories.length ? product.categories : (product.category ? [product.category] : []));
      setBrand(product.brand || '');
      setBadge(product.badge || '');
      setIsFeatured(
        Boolean(
          product.isFeatured ||
            product.badge === 'featured' ||
            (Array.isArray(product.tags) && product.tags.includes('featured')),
        ),
      );
      setTags(Array.isArray(product.tags) ? product.tags : []);

      setPrice(product.price ?? 0);
      setSalePrice(product.discountedPrice ?? '');
      setCostPrice(Number(product.costPrice ?? 0) || 0);
      setTaxRate(product.taxRate ?? 15);
      setDiscountStartAt(product.discountStartAt ? String(product.discountStartAt).slice(0, 16) : '');
      setDiscountEndAt(product.discountEndAt ? String(product.discountEndAt).slice(0, 16) : '');

      setStock(product.stock ?? 0);
      setLowStockAlert(Number(product.lowStockAlert ?? 5) || 5);
      setStockStatus(product.stockStatus || (product.stock > 0 ? 'In Stock' : 'Out of Stock'));
      setWeightKg(product.weightKg ?? 0.8);
      setShippingClass((product as any).shippingClass || (product.category === 'Shoes' ? 'Shoes' : 'Standard'));
      const dims = product.dimensions;
      if (dims && typeof dims === 'object') {
        setDimensions({
          length: Number(dims.length ?? 30) || 30,
          width: Number(dims.width ?? 20) || 20,
          height: Number(dims.height ?? 12) || 12,
        });
      } else {
        setDimensions({ length: 30, width: 20, height: 12 });
      }
      const mode = product.shippingMode;
      setShippingMode(
        mode === 'own_delivery' || mode === 'shipping_company' || mode === 'store_default'
          ? mode
          : 'store_default',
      );
      setAllowOwnDelivery(product.allowOwnDelivery !== false);
      setAllowShippingCompany(product.allowShippingCompany !== false);
      setRequiresOwnDriver(Boolean(product.requiresOwnDriver));

      setMainImage(product.image || '');
      const list = [...(product.galleryUrls || [])];
      if (product.image && !list.includes(product.image)) {
        list.unshift(product.image);
      }
      setGallery(list.filter(Boolean));

      const rawFields = Array.isArray((product as any).customFields)
        ? ((product as any).customFields as CustomFieldItem[])
        : [];
      setCustomFields(
        rawFields.map((f, i) => ({
          id: f.id || `cf_${i}`,
          name: f.name || '',
          nameAr: f.nameAr || '',
          description: f.description || '',
          type: f.type || 'Text',
          required: !!f.required,
          conditionalRule: f.conditionalRule || '—',
          conditions: Array.isArray(f.conditions) ? f.conditions : [],
          conditionJoin: f.conditionJoin === 'OR' ? 'OR' : 'AND',
          extraPrice: f.extraPrice ?? 0,
          options: Array.isArray(f.options) ? f.options : [],
          imageUrl: f.imageUrl || '',
          videoUrl: f.videoUrl || '',
          contentEn: f.contentEn || '',
          contentAr: f.contentAr || '',
          hidden: !!f.hidden,
          value: f.value || '',
        })),
      );
      setLearnMoreVideoUrl(String((product as any).videoUrl || ''));

      setSeoTitle(product.seoTitle || product.name || '');
      setSeoDescription(product.seoDescription || '');
      setCustomUrl(product.customUrl || (product as any).slug || '');
    }
  }, [product, categories]);

  if (!isOpen || !product) return null;

  const toggleAccordion = (secKey: string) => {
    setSectionsOpen((prev) => ({ ...prev, [secKey]: !prev[secKey] }));
  };

  // Instant direct file upload from computer for Main Image (Auto-Optimized to WebP in KB)
  const handleMainFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const opt = await optimizeImageFile(file, 1200, 200 * 1024);
      const url = opt.webpUrl || URL.createObjectURL(opt.file);
      setMainImage(url);
      const updatedGallery = [url, ...gallery.filter((u) => u !== url)];
      setGallery(updatedGallery);
      if (updateProduct && product?.id) {
        updateProduct(product.id, { image: url, galleryUrls: updatedGallery }, storeId);
      }
      toast(isAr ? `تم ضغط وتحسين الصورة بنجاح (${opt.savingsPct}% وفر)` : `Main image optimized (${opt.savingsPct}% smaller)`, 'success');
    } catch {
      const url = URL.createObjectURL(file);
      setMainImage(url);
      const updatedGallery = [url, ...gallery.filter((u) => u !== url)];
      setGallery(updatedGallery);
      if (updateProduct && product?.id) {
        updateProduct(product.id, { image: url, galleryUrls: updatedGallery }, storeId);
      }
      toast(isAr ? 'تم تغيير وتحديث الصورة الرئيسية فوراً' : 'Main image updated instantly', 'success');
    }
    e.target.value = '';
  };

  // Instant direct file upload from computer for a specific thumbnail (Auto-Optimized to WebP)
  const handleThumbFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || targetThumbnailIndex === null) return;
    try {
      const opt = await optimizeImageFile(file, 1200, 200 * 1024);
      const url = opt.webpUrl || URL.createObjectURL(opt.file);
      const updated = [...gallery];
      const oldUrl = updated[targetThumbnailIndex];
      updated[targetThumbnailIndex] = url;
      setGallery(updated);
      const isTargetMain = mainImage === oldUrl || targetThumbnailIndex === 0;
      if (isTargetMain) {
        setMainImage(url);
      }
      if (updateProduct && product?.id) {
        updateProduct(
          product.id,
          {
            galleryUrls: updated,
            ...(isTargetMain ? { image: url } : {}),
          },
          storeId
        );
      }
      toast(isAr ? `تم تحسين الصورة بنجاح (${opt.savingsPct}% وفر)` : `Image optimized (${opt.savingsPct}% smaller)`, 'success');
    } catch {
      const url = URL.createObjectURL(file);
      const updated = [...gallery];
      const oldUrl = updated[targetThumbnailIndex];
      updated[targetThumbnailIndex] = url;
      setGallery(updated);
      const isTargetMain = mainImage === oldUrl || targetThumbnailIndex === 0;
      if (isTargetMain) {
        setMainImage(url);
      }
      if (updateProduct && product?.id) {
        updateProduct(
          product.id,
          {
            galleryUrls: updated,
            ...(isTargetMain ? { image: url } : {}),
          },
          storeId
        );
      }
      toast(isAr ? 'تم استبدال الصورة بنجاح' : 'Image replaced successfully', 'success');
    }
    setTargetThumbnailIndex(null);
    e.target.value = '';
  };

  // Instant direct file upload for adding multiple new gallery images (Auto-Optimized to WebP)
  const handleAddMultipleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const optimizedUrls = await Promise.all(
        files.map(async (f) => {
          try {
            const opt = await optimizeImageFile(f, 1200, 200 * 1024);
            return opt.webpUrl || URL.createObjectURL(opt.file);
          } catch {
            return URL.createObjectURL(f);
          }
        })
      );
      const updated = [...gallery, ...optimizedUrls];
      setGallery(updated);
      if (!mainImage && optimizedUrls[0]) {
        setMainImage(optimizedUrls[0]);
      }
      if (updateProduct && product?.id) {
        updateProduct(
          product.id,
          {
            galleryUrls: updated,
            ...(mainImage ? {} : { image: optimizedUrls[0] }),
          },
          storeId
        );
      }
      toast(isAr ? `تم ضغط وإضافة${optimizedUrls.length}صور في أجزاء من الثانية` : `Added & optimized ${optimizedUrls.length} images instantly`, 'success');
    } catch {
      const newUrls = files.map((f) => URL.createObjectURL(f));
      const updated = [...gallery, ...newUrls];
      setGallery(updated);
      if (!mainImage && newUrls[0]) {
        setMainImage(newUrls[0]);
      }
      if (updateProduct && product?.id) {
        updateProduct(
          product.id,
          {
            galleryUrls: updated,
            ...(mainImage ? {} : { image: newUrls[0] }),
          },
          storeId
        );
      }
      toast(isAr ? `تمت إضافة${newUrls.length}صور فوراً` : `Added ${newUrls.length} images instantly`, 'success');
    }
    e.target.value = '';
  };

  // Safe and robust Media Picker selection handler
  const handleMediaSelect = (selected: any) => {
    const extractUrl = (item: any): string => {
      if (!item) return '';
      if (typeof item === 'string') return item;
      return (
        item.optimizedUrl ||
        item.webpUrl ||
        item.originalUrl ||
        item.thumbnailUrl ||
        item.url ||
        item.previewUrl ||
        ''
      );
    };

    if (pickerTarget === 'main') {
      const url = extractUrl(selected);
      if (!url) return;
      setMainImage(url);
      const updatedGallery = [url, ...gallery.filter((u) => u !== url)];
      setGallery(updatedGallery);
      if (updateProduct && product?.id) {
        updateProduct(product.id, { image: url, galleryUrls: updatedGallery }, storeId);
      }
      toast(isAr ? 'تم تغيير الصورة الرئيسية بنجاح' : 'Main image changed successfully', 'success');
    } else if (pickerTarget === 'thumbnail' && targetThumbnailIndex !== null) {
      const url = extractUrl(selected);
      if (!url) return;
      const updated = [...gallery];
      const oldUrl = updated[targetThumbnailIndex];
      updated[targetThumbnailIndex] = url;
      setGallery(updated);
      const isTargetMain = mainImage === oldUrl || targetThumbnailIndex === 0;
      if (isTargetMain) {
        setMainImage(url);
      }
      if (updateProduct && product?.id) {
        updateProduct(
          product.id,
          {
            galleryUrls: updated,
            ...(isTargetMain ? { image: url } : {}),
          },
          storeId
        );
      }
      toast(isAr ? 'تم استبدال الصورة بنجاح' : 'Image replaced successfully', 'success');
      setTargetThumbnailIndex(null);
    } else {
      const items = Array.isArray(selected) ? selected : [selected];
      const urls = items.map(extractUrl).filter(Boolean);
      if (urls.length > 0) {
        const updated = Array.from(new Set([...gallery, ...urls]));
        setGallery(updated);
        if (!mainImage && urls[0]) {
          setMainImage(urls[0]);
        }
        if (updateProduct && product?.id) {
          updateProduct(
            product.id,
            {
              galleryUrls: updated,
              ...(mainImage ? {} : { image: urls[0] }),
            },
            storeId
          );
        }
        toast(isAr ? `تمت إضافة${urls.length}صور للمعرض` : `Added ${urls.length} images to gallery`, 'success');
      }
    }
    setIsMediaPickerOpen(false);
  };

  const handleRemoveImage = (imgUrl: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = gallery.filter((u) => u !== imgUrl);
    setGallery(updated);
    let nextMain = mainImage;
    if (mainImage === imgUrl) {
      nextMain = updated[0] || '';
      setMainImage(nextMain);
    }
    if (updateProduct && product?.id) {
      updateProduct(product.id, { image: nextMain, galleryUrls: updated }, storeId);
    }
    toast(isAr ? 'تم حذف الصورة' : 'Image removed', 'info');
  };

  const aiNameReady = name.trim().length >= 2;

  const runAiAutoFillDetails = async () => {
    if (!storeId || !isApiEnabled()) {
      toast(aiUi.needApi, 'error');
      return;
    }
    if (!aiNameReady) {
      toast(aiUi.needNameToast, 'error');
      return;
    }
    const seedCategory =
      category.trim() ||
      productCategories.find((c) => String(c).trim()) ||
      '';
    const rawImg = String(mainImage || gallery[0] || product?.image || '').trim();
    const imageUrl =
      rawImg &&
      /^https?:\/\//i.test(rawImg) &&
      rawImg !== FALLBACK_PRODUCT_IMAGE &&
      !/placeholder|fallback|dummy/i.test(rawImg)
        ? rawImg
        : undefined;
    const categoryPool = (
      categoryOptions && categoryOptions.length > 0
        ? categoryOptions.map((o) => o.value || o.label)
        : categories
    )
      .map((c) => String(c || '').trim())
      .filter(Boolean)
      .slice(0, 80);
    const brandPool = (availableBrands || [])
      .map((b) => String(typeof b === 'string' ? b : b?.name || '').trim())
      .filter(Boolean)
      .slice(0, 60);

    setAiSuggestBusy(true);
    try {
      const data = await tenantApi.suggestProductCopy(storeId, {
        name: name.trim(),
        category: String(seedCategory).trim() || undefined,
        brand: brand.trim() || undefined,
        product_type: product?.productType || product?.type || undefined,
        locale: isAr ? 'ar' : 'en',
        image_url: imageUrl,
        available_categories: categoryPool,
        available_brands: brandPool,
      });
      const titleEn = String(data.title_en || (!isAr ? data.title : '') || '').trim();
      const titleAr = String(data.title_ar || (isAr ? data.title : '') || '').trim();
      const subEn = String(data.subtitle_en || (!isAr ? data.subtitle : '') || '').trim();
      const subAr = String(data.subtitle_ar || (isAr ? data.subtitle : '') || '').trim();
      const localTitle = (isAr ? titleAr || data.title : titleEn || data.title || '').trim();
      const localSub = (isAr ? subAr || data.subtitle : subEn || data.subtitle || '').trim();
      const localDesc = (
        isAr
          ? data.description_ar || data.description
          : data.description_en || data.description || ''
      ).trim();
      const nextSeoTitle =
        (isAr ? data.seo_title_ar || data.seo_title : data.seo_title_en || data.seo_title || '').trim() ||
        localTitle;
      const nextSeoDesc =
        (isAr
          ? data.seo_description_ar || data.seo_description
          : data.seo_description_en || data.seo_description || ''
        ).trim() ||
        (localDesc
          ? localDesc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)
          : '');
      if (titleEn) setNameEn(titleEn);
      if (titleAr) setNameAr(titleAr);
      if (localTitle) setName(localTitle);
      if (subAr) setSubtitleAr(subAr);
      if (localSub) setSubtitle(localSub);
      if (localDesc) setDescription(localDesc);
      if (nextSeoTitle) setSeoTitle(nextSeoTitle.slice(0, 70));
      if (nextSeoDesc) setSeoDescription(nextSeoDesc.slice(0, 160));
      const tagsForLocale =
        (isAr
          ? data.tags_ar?.length
            ? data.tags_ar
            : data.tags
          : data.tags_en?.length
            ? data.tags_en
            : data.tags) || [];
      if (Array.isArray(tagsForLocale) && tagsForLocale.length > 0) {
        const incoming = tagsForLocale
          .map((t) => String(t || '').trim())
          .filter((t) => t.length > 0 && t.length <= 40);
        if (incoming.length) {
          setTags((prev) => {
            const merged = [...prev];
            for (const t of incoming) {
              if (!merged.some((x) => x.toLowerCase() === t.toLowerCase())) {
                merged.push(t);
              }
            }
            return merged.slice(0, 24);
          });
        }
      }
      if (data.brand && String(data.brand).trim()) {
        setBrand(String(data.brand).trim());
      }
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        const matched = data.categories
          .map((c) => String(c || '').trim())
          .filter(Boolean)
          .filter((c) =>
            categoryPool.length === 0
              ? true
              : categoryPool.some((opt) => opt.toLowerCase() === c.toLowerCase()),
          );
        if (matched.length) {
          setProductCategories(matched);
          setCategory(matched[0]);
        }
      }
      if (
        data.price_sar != null &&
        Number(data.price_sar) > 0 &&
        (data.price_source === 'image' || data.price_source === 'known_model')
      ) {
        setPrice(Number(data.price_sar));
      }
      if (data.weight_kg != null && Number(data.weight_kg) > 0) {
        setWeightKg(Number(data.weight_kg));
      }
      if (titleEn || localTitle) {
        const latinSlug = (titleEn || localTitle)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
        if (latinSlug.length >= 3) {
          setCustomUrl(latinSlug.slice(0, 80));
        }
      }
      toast(data.used_image ? aiUi.appliedAllWithImage : aiUi.appliedAll, 'success');
    } catch (err) {
      const raw = err instanceof Error && err.message ? err.message : '';
      const low = raw.toLowerCase();
      let msg = raw;
      if (!msg) {
        msg = aiUi.fetchFailed;
      } else if (low.includes('quota') || low.includes('rate limit') || low.includes('resource_exhausted')) {
        msg = aiUi.quota;
      } else if (low.includes('high demand') || low.includes('busy')) {
        msg = aiUi.busy;
      }
      toast(msg, 'error');
    } finally {
      setAiSuggestBusy(false);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast(isAr ? 'يرجى إدخال اسم المنتج' : 'Product name is required', 'error');
      return;
    }

    const updatedData: Partial<Product> = {
      name: (isAr ? nameEn || name : name).trim() || name.trim(),
      nameAr: (nameAr || (isAr ? name : '')).trim() || null,
      nameEn: (nameEn || (!isAr ? name : '')).trim() || undefined,
      sku,
      subtitle: subtitle.trim() || null,
      subtitleAr: (subtitleAr || (isAr ? subtitle : '')).trim() || null,
      description: description || null,
      category: productCategories[0] || category,
      categories: productCategories,
      brand,
      badge: badge || undefined,
      isFeatured,
      tags,
      price: Number(price) || 0,
      discountedPrice: salePrice !== '' ? Number(salePrice) : undefined,
      costPrice: Number(costPrice) || 0,
      taxRate: Number(taxRate) || 15,
      discountStartAt: discountStartAt || null,
      discountEndAt: discountEndAt || null,
      stock: Number(stock) || 0,
      lowStockAlert: Number(lowStockAlert) || 0,
      stockStatus,
      weightKg: Number(weightKg) || 0.8,
      shippingClass: shippingClass as any,
      dimensions,
      shippingMode,
      allowOwnDelivery,
      allowShippingCompany,
      requiresOwnDriver,
      image: sanitizeProductImageUrl(mainImage || gallery[0] || ''),
      galleryUrls: gallery.map((u) => sanitizeProductImageUrl(u)).filter(Boolean),
      customFields: customFields as any,
      videoUrl: showCoffeeLearnMore ? learnMoreVideoUrl.trim() || null : (product as any).videoUrl,
      seoTitle,
      seoDescription,
      customUrl,
    };

    onSave(updatedData);
  };

  return (
    <>
      <div
        className="bg-[var(--surface)] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-md flex flex-col h-full max-h-full overflow-hidden animate-in fade-in slide-in-from-end-4 duration-150"
      >
        {/* ── Top Header Bar ── */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900/40 shrink-0">
          <div className="min-w-0">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-1">
              {isAr ? 'تعديل المنتج' : 'Edit Product'} — {name || product.name}
            </h3>
            <p className="text-[11px] text-slate-500 font-mono">
              {isAr ? 'رمز المنتج' : 'SKU'}: {sku || product.sku}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onExpandFullView && (
              <button
                type="button"
                onClick={onExpandFullView}
                title={isAr ? 'توسيع إلى ملء الشاشة' : 'Expand to Full Page'}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-600 cursor-pointer shadow-2xs"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title={isAr ? 'إغلاق' : 'Close'}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-rose-600 cursor-pointer shadow-2xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ── Accordion Sections List (Scrollable Area) ── */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 space-y-3.5">
          {/* 1. Product Images */}
          {isSectionVisible('images') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('images')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="u-icon-brand w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'صور المنتج' : 'Product Images'}
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    {isAr ? 'أضف صوراً عالية الجودة لعرض منتجك.' : 'Add high-quality images to showcase your product.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.images ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.images && (
              <div className="p-3.5 pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800/80">
                {/* Hidden File Inputs for Zero-lag Instant Selection */}
                <input
                  ref={mainFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleMainFileChange}
                />
                <input
                  ref={thumbFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleThumbFileChange}
                />
                <input
                  ref={addFilesInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={handleAddMultipleFiles}
                />

                {/* Main Image Large Preview */}
                <div className="u-media-stage relative min-h-72 w-full rounded-xl overflow-hidden flex items-center justify-center group">
                  {sanitizeProductImageUrl(mainImage) ? (
                  <img
                    src={sanitizeProductImageUrl(mainImage)}
                    alt={name}
                    onError={(e) => handleImageError(e, FALLBACK_PRODUCT_IMAGE)}
                    className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-102"
                  />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 p-6 text-center" style={{ color: 'var(--muted)' }}>
                      <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                        {isAr ? 'لا توجد صورة' : 'No image'}
                      </span>
                      <span className="text-[11px]">
                        {isAr ? 'ارفع صورة للمنتج' : 'Upload a product image'}
                      </span>
                    </div>
                  )}
                  
                  {/* Badge */}
                  <span
                    className="absolute top-2.5 start-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-xs"
                    style={{ background: 'color-mix(in srgb, var(--portal-950) 82%, transparent)' }}
                  >
                    {isAr ? 'الصورة الرئيسية' : 'Main Image'}
                  </span>

                  {/* Top-end actions: Instant replace from device, media library, and delete */}
                  <div className="absolute top-2.5 end-2.5 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => mainFileInputRef.current?.click()}
                      className="unity-btn-primary px-2 py-1 rounded-lg flex items-center gap-1 text-[11px] font-bold shadow-xs cursor-pointer transition-colors"
                      title={isAr ? 'تغيير من جهازك فوراً' : 'Upload & replace from device'}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{isAr ? 'تغيير' : 'Change'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPickerTarget('main');
                        setIsMediaPickerOpen(true);
                      }}
                      className="p-1.5 rounded-lg bg-white/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-200 hover:text-teal-600 shadow-xs cursor-pointer transition-colors"
                      title={isAr ? 'اختيار من مكتبة الوسائط' : 'Choose from Media Library'}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                    {mainImage && (
                      <button
                        type="button"
                        onClick={(e) => handleRemoveImage(mainImage, e)}
                        className="p-1.5 rounded-lg bg-white/95 dark:bg-slate-800/95 text-rose-600 hover:bg-rose-50 shadow-xs cursor-pointer transition-colors"
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Quick Bottom Hint */}
                  <div className="absolute bottom-2 start-2 end-2 text-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/75 text-white backdrop-blur-xs">
                      {isAr ? 'يمكنك استبدال أي صورة بالضغط على أزرار التعديل' : 'You can replace any image instantly using the edit buttons'}
                    </span>
                  </div>
                </div>

                {/* Thumbnails Strip & Multi-Action Per Image */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium px-0.5">
                    <span>{isAr ? `معرض الصور (${gallery.length})` : `Gallery Images (${gallery.length})`}</span>
                    <span>{isAr ? 'اضغط لتحديد الرئيسية أو استبدل أي صورة' : 'Click to set main or replace any image'}</span>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-1 pt-0.5">
                    {gallery.map((imgUrl, idx) => {
                      const isMain = mainImage === imgUrl;
                      return (
                        <div
                          key={idx}
                          className={`group/thumb relative w-16 h-16 rounded-xl border-2 cursor-pointer shrink-0 overflow-hidden p-1 bg-white dark:bg-slate-800 transition-all ${
                            isMain
                              ? 'border-teal-600 ring-2 ring-teal-500/25 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                          }`}
                          onClick={() => setMainImage(imgUrl)}
                          title={isAr ? 'اضغط لتعيينها كصورة رئيسية' : 'Click to set as main image'}
                        >
                          <img
                            src={imgUrl}
                            alt={`thumb-${idx}`}
                            onError={(e) => handleImageError(e, FALLBACK_PRODUCT_IMAGE)}
                            className="w-full h-full object-contain"
                          />

                          {/* Main Star Indicator */}
                          {isMain && (
                            <span className="unity-btn-primary absolute bottom-0.5 start-0.5 px-1 py-0.2 rounded text-[8px] font-bold">
                              {isAr ? 'رئيسية' : 'Main'}
                            </span>
                          )}

                          {/* Hover Actions: Replace From Device, Replace From Library, Delete */}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex flex-col justify-between p-1">
                            <div className="flex items-center justify-between w-full">
                              {/* Replace from Device */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTargetThumbnailIndex(idx);
                                  thumbFileInputRef.current?.click();
                                }}
                                className="unity-btn-primary p-0.5 rounded transition-colors cursor-pointer"
                                title={isAr ? 'استبدال من جهازك فوراً' : 'Replace from device'}
                              >
                                <UploadCloud className="w-2.5 h-2.5" />
                              </button>

                              {/* Delete Thumbnail */}
                              <button
                                type="button"
                                onClick={(e) => handleRemoveImage(imgUrl, e)}
                                className="p-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
                                title={isAr ? 'حذف هذه الصورة' : 'Delete this image'}
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-center w-full">
                              {/* Replace from Media Library */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPickerTarget('thumbnail');
                                  setTargetThumbnailIndex(idx);
                                  setIsMediaPickerOpen(true);
                                }}
                                className="px-1 py-0.5 rounded bg-white/90 text-slate-800 hover:bg-white text-[8px] font-bold transition-colors cursor-pointer"
                                title={isAr ? 'استبدال من المكتبة' : 'Replace from Library'}
                              >
                                {isAr ? 'تغيير' : 'Change'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Direct Upload from Device Button */}
                    <button
                      type="button"
                      onClick={() => addFilesInputRef.current?.click()}
                      className="w-16 h-16 rounded-xl border-2 border-dashed border-teal-500 hover:border-teal-600 hover:bg-teal-50/60 dark:hover:bg-teal-950/40 text-teal-700 dark:text-teal-300 flex flex-col items-center justify-center shrink-0 cursor-pointer transition-all"
                      title={isAr ? 'رفع صور جديدة من جهازك فوراً' : 'Upload new images from device'}
                    >
                      <UploadCloud className="w-4 h-4 mb-0.5" />
                      <span className="text-[8px] font-bold leading-tight">{isAr ? '+ رفع' : '+ Upload'}</span>
                    </button>

                    {/* Media Library Add Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setPickerTarget('gallery');
                        setIsMediaPickerOpen(true);
                      }}
                      className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 flex flex-col items-center justify-center shrink-0 cursor-pointer transition-all"
                      title={isAr ? 'اختيار من مكتبة الوسائط' : 'Choose from Media Library'}
                    >
                      <ImageIcon className="w-4 h-4 mb-0.5" />
                      <span className="text-[8px] font-bold leading-tight">{isAr ? 'المكتبة' : 'Library'}</span>
                    </button>

                    {/* AI image from prompt — Coming Soon */}
                    <button
                      type="button"
                      onClick={() => toast(aiUi.imgPromptToast, 'info')}
                      className="w-16 h-16 rounded-xl border-2 border-dashed flex flex-col items-center justify-center shrink-0 cursor-not-allowed opacity-80 transition-all"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--accent) 35%, var(--border))',
                        color: 'var(--muted)',
                        background: 'color-mix(in srgb, var(--accent) 5%, var(--surface))',
                      }}
                      title={aiUi.imgPromptTitle}
                      aria-disabled="true"
                    >
                      <Sparkles className="w-3.5 h-3.5 mb-0.5" style={{ color: 'var(--accent)' }} />
                      <span className="text-[8px] font-bold leading-tight" style={{ color: 'var(--text)' }}>
                        {aiUi.short}
                      </span>
                      <span className="text-[7px] font-extrabold" style={{ color: 'var(--accent)' }}>
                        {aiUi.imgPromptSoon}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          )}

          {/* 2. Basic Information */}
          {isSectionVisible('basic') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div
                className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                onClick={() => toggleAccordion('basic')}
              >
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'المعلومات الأساسية' : 'Basic Information'}
                  </h4>
                  <p className="text-[10px] text-slate-500 truncate">
                    {aiNameReady ? aiUi.hintReady : aiUi.hintNeedName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={aiSuggestBusy || !aiNameReady}
                  onClick={(e) => {
                    e.stopPropagation();
                    void runAiAutoFillDetails();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: aiNameReady ? 'var(--accent)' : 'var(--muted)', color: '#fff' }}
                  title={!aiNameReady ? aiUi.needName : aiUi.autoFillTitle}
                >
                  <Sparkles className={`w-3 h-3 ${aiSuggestBusy ? 'animate-pulse' : ''}`} />
                  <span>{aiSuggestBusy ? aiUi.fetching : aiUi.autoFillShort}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleAccordion('basic')}
                  className="p-0.5 cursor-pointer"
                  aria-label={sectionsOpen.basic ? (isAr ? 'طي' : 'Collapse') : isAr ? 'توسيع' : 'Expand'}
                >
                  {sectionsOpen.basic ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>
            </div>

            {sectionsOpen.basic && (
              <div className="p-3.5 pt-0 space-y-3 border-t border-slate-100 dark:border-slate-800/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'اسم المنتج' : 'Product Name'} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        const v = e.target.value;
                        setName(v);
                        if (isAr) setNameAr(v);
                        else setNameEn(v);
                      }}
                      placeholder={isAr ? 'مثال: اسم المنتج' : 'e.g. Product name'}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'رمز المنتج' : 'SKU'} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder={isAr ? 'مثال: PRD-001' : 'e.g. PRD-001'}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold uppercase focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    {isAr ? 'التصنيفات' : 'Categories'}
                  </label>
                  <ProductCategoryMultiPicker
                    compact
                    selected={productCategories}
                    options={
                      categoryOptions && categoryOptions.length > 0
                        ? categoryOptions
                        : categories.map((c) => ({ value: c, label: c }))
                    }
                    storeCategories={storeCategories}
                    storeId={storeId}
                    isAr={isAr}
                    locale={locale}
                    showAddButton
                    onChange={(next, primary) => {
                      setProductCategories(next);
                      setCategory(primary || next[0] || '');
                    }}
                    onCategoriesCreated={onCategoriesCreated}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    {isAr ? 'العنوان الفرعي' : 'Subtitle'}
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    maxLength={200}
                    placeholder={
                      isAr
                        ? 'سطر قصير يظهر تحت اسم المنتج...'
                        : 'Short line under the product name...'
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5 font-mono">{subtitle.length}/200</p>
                </div>

                <div>
                  <RichTextEditor
                    label=                    {isAr ? 'الوصف الكامل (عناوين، صور، فيديو)' : 'Full Description (headings, images, video)'}
                    value={description}
                    onChange={setDescription}
                    placeholder={
                      isAr
                        ? 'اكتب وصفاً منسقاً مع عناوين وصور وفيديو...'
                        : 'Write a rich description with headings, images, and video...'
                    }
                    minHeight={140}
                    isAr={isAr}
                    enableHeadings
                    enableMedia
                  />
                </div>

                {/* Feature / highlight on homepage */}
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                      {isAr ? 'تمييز / إبراز المنتج' : 'Highlight / Feature product'}
                    </p>
                    <p className="text-[10px] text-amber-700/80 dark:text-amber-300/70">
                      {isAr
                        ? 'يظهر في أقسام المنتجات المميزة بالصفحة الرئيسية'
                        : 'Shows in homepage featured product sections'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isFeatured}
                    onClick={() => {
                      const next = !isFeatured;
                      setIsFeatured(next);
                      if (next && !badge) setBadge('featured');
                      if (!next && badge === 'featured') setBadge('');
                    }}
                    className={`relative w-10 h-5 rounded-full transition-colors shrink-0 cursor-pointer ${
                      isFeatured ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        isFeatured ? 'start-5' : 'start-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Highlight Badge */}
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    {isAr ? 'شارة تميز المنتج' : 'Product Highlight Ribbon'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: '', labelAr: 'بدون شارة', labelEn: 'None' },
                      { id: 'trending', labelAr: 'الأكثر رواجاً 🔥', labelEn: 'Top Trending' },
                      { id: 'best_sellers', labelAr: 'الأكثر مبيعاً ⭐', labelEn: 'Best Seller' },
                      { id: 'best_products', labelAr: 'أفضل المنتجات 👑', labelEn: 'Top Product' },
                      { id: 'featured', labelAr: 'منتج مميز ✨', labelEn: 'Featured' },
                      { id: 'new', labelAr: 'وصل حديثاً 🆕', labelEn: 'New Arrival' },
                    ].map((bItem) => {
                      const isSel = badge === bItem.id;
                      return (
                        <button
                          key={bItem.id}
                          type="button"
                          onClick={() => {
                            setBadge(bItem.id);
                            if (bItem.id === 'featured') setIsFeatured(true);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all text-start flex items-center justify-between cursor-pointer ${
                            isSel
                              ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-700 dark:text-teal-300 shadow-xs'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <span className="truncate">{isAr ? bItem.labelAr : bItem.labelEn}</span>
                          {isSel && <Check className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}
          </div>

          )}

          {/* 3. Pricing */}
          {isSectionVisible('pricing') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('pricing')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'التسعير' : 'Pricing'}
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    {isAr ? 'حدد السعر والضريبة لمنتجك.' : 'Set the pricing and tax for your product.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.pricing ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.pricing && (
              <div className="p-3.5 pt-0 space-y-2.5 border-t border-slate-100 dark:border-slate-800/80">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'السعر الأساسي (ر.س)' : 'Regular Price (SAR)'}{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'سعر العرض (ر.س)' : 'Sale Price (SAR)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="-"
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'سعر التكلفة (ر.س)' : 'Cost Price (SAR)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={costPrice}
                      onChange={(e) => setCostPrice(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'نسبة الضريبة' : 'Tax Rate'}
                    </label>
                    <select
                      value={taxRate}
                      onChange={(e) => setTaxRate(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
                    >
                      <option value={15}>{isAr ? '١٥٪ (ضريبة القيمة المضافة)' : '15% (KSA VAT)'}</option>
                      <option value={5}>{isAr ? '٥٪ (مخفضة)' : '5% (Reduced)'}</option>
                      <option value={0}>{isAr ? '٠٪ (معفى)' : '0% (Exempt)'}</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'بداية الخصم' : 'Discount Start'}
                    </label>
                    <input
                      type="datetime-local"
                      value={discountStartAt}
                      onChange={(e) => setDiscountStartAt(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'نهاية الخصم' : 'Discount End'}
                    </label>
                    <input
                      type="datetime-local"
                      value={discountEndAt}
                      onChange={(e) => setDiscountEndAt(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          )}

          {/* 4. Inventory & Shipping */}
          {isSectionVisible('inventory') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('inventory')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Box className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'المخزون والشحن' : 'Inventory & Shipping'}
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    {isAr ? 'إدارة المخزون والوزن وفئات الشحن.' : 'Manage stock, weight and shipping details.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.inventory ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.inventory && (
              <div className="p-3.5 pt-2.5 space-y-2.5 border-t border-slate-100 dark:border-slate-800/80">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'كمية المخزون' : 'Stock Quantity'} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'تنبيه انخفاض المخزون' : 'Low Stock Alert'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={lowStockAlert}
                      onChange={(e) => setLowStockAlert(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'حالة المخزون' : 'Stock Status'}
                    </label>
                    <select
                      value={stockStatus}
                      onChange={(e) => setStockStatus(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
                    >
                      <option value="In Stock">{isAr ? 'متوفر' : 'In Stock'}</option>
                      <option value="Low Stock">{isAr ? 'مخزون منخفض' : 'Low Stock'}</option>
                      <option value="Out of Stock">{isAr ? 'نفذ المخزون' : 'Out of Stock'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'الوزن (كجم)' : 'Weight (kg)'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                      {isAr ? 'الأبعاد (سم)' : 'Dimensions (cm)'}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="number"
                        min="0"
                        value={dimensions.length}
                        onChange={(e) => setDimensions({ ...dimensions, length: Number(e.target.value) })}
                        placeholder={isAr ? 'طول' : 'L'}
                        className="w-full px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                      <input
                        type="number"
                        min="0"
                        value={dimensions.width}
                        onChange={(e) => setDimensions({ ...dimensions, width: Number(e.target.value) })}
                        placeholder={isAr ? 'عرض' : 'W'}
                        className="w-full px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                      <input
                        type="number"
                        min="0"
                        value={dimensions.height}
                        onChange={(e) => setDimensions({ ...dimensions, height: Number(e.target.value) })}
                        placeholder={isAr ? 'ارتفاع' : 'H'}
                        className="w-full px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <label className="text-[11px] font-bold block text-slate-700 dark:text-slate-300">
                    {isAr ? 'خيارات التوصيل للمنتج' : 'Product delivery options'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !allowOwnDelivery;
                        setAllowOwnDelivery(next);
                        setRequiresOwnDriver(next);
                        if (next) setShippingMode('own_delivery');
                        else if (allowShippingCompany) setShippingMode('shipping_company');
                        else setShippingMode('store_default');
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        allowOwnDelivery
                          ? 'bg-[var(--portal-cta,#0f172a)] text-white border-transparent'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {commerceTerm('ownDelivery', isAr)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !allowShippingCompany;
                        setAllowShippingCompany(next);
                        if (next && !allowOwnDelivery) setShippingMode('shipping_company');
                        else if (!next && allowOwnDelivery) setShippingMode('own_delivery');
                        else if (!next && !allowOwnDelivery) setShippingMode('store_default');
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        allowShippingCompany
                          ? 'bg-[var(--portal-cta,#0f172a)] text-white border-transparent'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {commerceTerm('shippingCompany', isAr)}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          )}

          {/* 5. Product Options & Variations */}
          {isSectionVisible('variations') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('variations')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'خيارات وتنوعات المنتج' : 'Product Options & Variations'}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.variations ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.variations && (
              <div className="p-3.5 pt-0 border-t border-slate-100 dark:border-slate-800/80">
                <p className="text-[11px] text-slate-500 mb-2">
                  {isAr ? 'إدارة الألوان والمقاسات والخيارات المتعددة.' : 'Configure sizes, colors, and options for this catalog item.'}
                </p>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {isAr ? 'التنوعات النشطة' : 'Active Variations'}: {Array.isArray((product as any).variations) ? (product as any).variations.length : 0}
                  </span>
                  <button
                    type="button"
                    onClick={onExpandFullView}
                    className="text-teal-600 dark:text-teal-400 font-bold hover:underline cursor-pointer text-xs"
                  >
                    {isAr ? 'إدارة تفصيلية' : 'Manage in Full Editor'} &rarr;
                  </button>
                </div>
              </div>
            )}
          </div>

          )}

          {/* 6. Coffee Learn More Page (per-SKU) — coffee theme only */}
          {isSectionVisible('learnMore') && showCoffeeLearnMore ? (
            <CoffeeLearnMoreProductSection
              isAr={isAr}
              videoUrl={learnMoreVideoUrl}
              onVideoUrlChange={setLearnMoreVideoUrl}
              customFields={customFields}
              onCustomFieldsChange={setCustomFields}
            />
          ) : null}

          {/* 7. Custom Fields */}
          {isSectionVisible('customFields') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('customFields')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'الحقول المخصصة' : 'Custom Fields'}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.customFields ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.customFields && (
              <div className="p-3.5 pt-0 space-y-2 border-t border-slate-100 dark:border-slate-800/80">
                {purchaseCustomFields.map((f) => (
                  <div key={f.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder={isAr ? 'اسم الحقل' : 'Field name'}
                      value={f.name}
                      onChange={(e) => {
                        setCustomFields(
                          customFields.map((row) =>
                            row.id === f.id ? { ...row, name: e.target.value } : row,
                          ),
                        );
                      }}
                      className="w-1/2 px-2.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? 'القيمة' : 'Value'}
                      value={f.value || ''}
                      onChange={(e) => {
                        setCustomFields(
                          customFields.map((row) =>
                            row.id === f.id ? { ...row, value: e.target.value } : row,
                          ),
                        );
                      }}
                      className="w-1/2 px-2.5 py-1 text-xs rounded-lg border bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomFields(customFields.filter((row) => row.id !== f.id))}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setCustomFields([
                      ...customFields,
                      {
                        id: `cf_${Date.now()}`,
                        name: '',
                        value: '',
                        type: 'Text',
                        required: false,
                        conditionalRule: '—',
                        extraPrice: 0,
                        options: [],
                      },
                    ])
                  }
                  className="text-xs text-teal-600 font-bold hover:underline flex items-center gap-1 cursor-pointer pt-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة حقل جديد' : '+ Add Custom Field'}</span>
                </button>
                {showCoffeeLearnMore ? (
                  <p className="text-[10px] pt-1" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'محتوى اعرف المزيد في القسم أعلاه — لا يُحذف من هنا.'
                      : 'Learn More content is in the section above — not edited here.'}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          )}

          {/* 8. SEO Settings */}
          {isSectionVisible('seo') && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50">
            <div
              onClick={() => toggleAccordion('seo')}
              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Search className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'إعدادات تحسين محركات البحث' : 'SEO Settings'}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {sectionsOpen.seo ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </div>

            {sectionsOpen.seo && (
              <div className="p-3.5 pt-0 space-y-2.5 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    {isAr ? 'عنوان الصفحة' : 'Page Title'}
                  </label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    {isAr ? 'الوصف التعريفي' : 'Meta Description'}
                  </label>
                  <textarea
                    rows={2}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            )}
          </div>
          )}
        </div>

        {/* ── Fixed Bottom Actions Footer ── */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-[var(--surface)] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={aiSuggestBusy}
            className="unity-btn-primary text-white px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5 text-white" />
            <span className="text-white">{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Media Picker Modal */}
      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={handleMediaSelect}
        multiple={pickerTarget === 'gallery'}
        allowedTypes={['image', 'gif']}
      />
    </>
  );
};
