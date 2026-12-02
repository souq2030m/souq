import React, { useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { HERO_IMAGES } from '../../data/defaultTheme';
import {
  BlogArticleItem,
  BlogTemplateId,
  FaqCategoryId,
  FaqItemConfig,
  FaqTemplateId,
  Locale,
  ThemeConfig,
  WhatsAppIconStyle,
} from '../../types/theme';
import { WhatsAppBrandIcon } from '../storefront/BrandIconsAndClients';
import { NotifyFn } from './VisualSectionManagerPanel';

interface SharedEditorProps {
  config: ThemeConfig;
  editLang: Locale;
  updateConfig: (updater: (prev: ThemeConfig) => ThemeConfig) => void;
  onReadImageFile: (file: File | undefined, cb: (url: string) => void) => void;
  onNotify?: NotifyFn;
}

/* ---------------------------------------------------------------------------
 * 1. WhatsApp Number + Icon Picker + Custom Link Floating Button Editor
 *    Rendered in BOTH Sections tab and Metrics tab so merchants find it immediately
 * ------------------------------------------------------------------------- */
export const WhatsAppFloatingButtonEditor: React.FC<SharedEditorProps> = ({
  config,
  editLang,
  updateConfig,
  onReadImageFile,
  onNotify,
}) => {
  const wa = config.whatsapp;
  const activeIcon: WhatsAppIconStyle = wa.iconStyle || (wa.linkMode === 'custom_url' ? 'link' : 'whatsapp');

  return (
    <section className="space-y-2.5 border-t border-neutral-200 dark:border-neutral-800 pt-4">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#16A34A] text-white">
            <WhatsAppBrandIcon className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-xs font-semibold">WhatsApp Number, Icon &amp; Custom Link</h3>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={wa.enabled}
          onClick={() => {
            const next = !wa.enabled;
            updateConfig((prev) => ({
              ...prev,
              whatsapp: { ...prev.whatsapp, enabled: next },
            }));
            onNotify?.(
              'success',
              next ? 'WhatsApp Button Shown' : 'WhatsApp Button Hidden',
              'Floating button visibility updated live.',
              1800
            );
          }}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            wa.enabled ? 'bg-[var(--theme-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              wa.enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {wa.enabled && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-2.5 space-y-2.5">
          {/* Link Type */}
          <div>
            <label className="block text-[10.5px] text-neutral-500 mb-1">
              Button Action / Link Type
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  updateConfig((prev) => ({
                    ...prev,
                    whatsapp: { ...prev.whatsapp, linkMode: 'whatsapp' },
                  }));
                  onNotify?.(
                    'success',
                    'Mode: WhatsApp Number',
                    'Floating button now opens WhatsApp chat.',
                    1800
                  );
                }}
                className={`rounded-md border py-1.5 text-[11px] font-semibold cursor-pointer ${
                  (wa.linkMode || 'whatsapp') === 'whatsapp'
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950'
                }`}
              >
                WhatsApp Number
              </button>
              <button
                type="button"
                onClick={() => {
                  updateConfig((prev) => ({
                    ...prev,
                    whatsapp: { ...prev.whatsapp, linkMode: 'custom_url' },
                  }));
                  onNotify?.(
                    'success',
                    'Mode: Other / Custom Link',
                    'Button opens your custom URL (Instagram, Tel, Page, etc.).',
                    1800
                  );
                }}
                className={`rounded-md border py-1.5 text-[11px] font-semibold cursor-pointer ${
                  wa.linkMode === 'custom_url'
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950'
                }`}
              >
                Other / Custom Link
              </button>
            </div>
          </div>

          {/* Phone Number or Custom URL */}
          {(wa.linkMode || 'whatsapp') === 'whatsapp' ? (
            <>
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  WhatsApp Phone Number (Country Code + Number)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={wa.phoneNumber}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      whatsapp: { ...prev.whatsapp, phoneNumber: e.target.value },
                    }))
                  }
                  placeholder="966501234567 or 923001234567"
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 font-theme-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  Auto Prefill Message ({editLang.toUpperCase()})
                </label>
                <textarea
                  rows={2}
                  dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                  value={wa.prefillMessage[editLang]}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      whatsapp: {
                        ...prev.whatsapp,
                        prefillMessage: {
                          ...prev.whatsapp.prefillMessage,
                          [editLang]: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-[10.5px] text-neutral-500 mb-1">
                Custom URL (https://, tel:, mailto:, /shop)
              </label>
              <input
                type="url"
                dir="ltr"
                value={wa.customUrl || ''}
                onChange={(e) =>
                  updateConfig((prev) => ({
                    ...prev,
                    whatsapp: { ...prev.whatsapp, customUrl: e.target.value },
                  }))
                }
                placeholder="https://instagram.com/yourstore or tel:+966..."
                className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 font-theme-mono text-xs"
              />
            </div>
          )}

          {/* Floating Button Icon Picker + Custom Icon Upload */}
          <div>
            <label className="block text-[10.5px] text-neutral-500 mb-1">
              Floating Button Icon
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'whatsapp', label: 'WhatsApp', Icon: WhatsAppBrandIcon },
                  { id: 'phone', label: 'Phone', Icon: Phone },
                  { id: 'chat', label: 'Chat', Icon: MessageCircle },
                  { id: 'link', label: 'Link', Icon: ExternalLink },
                  { id: 'sparkles', label: 'VIP', Icon: Sparkles },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => ({
                      ...prev,
                      whatsapp: { ...prev.whatsapp, iconStyle: id },
                    }));
                    onNotify?.('success', 'Button Icon Updated', `Icon changed to ${label}.`, 1600);
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-md border py-1.5 text-[10.5px] font-medium cursor-pointer ${
                    activeIcon === id
                      ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
              <label
                className={`inline-flex items-center justify-center gap-1 rounded-md border py-1.5 text-[10.5px] font-medium cursor-pointer ${
                  activeIcon === 'custom'
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                    : 'border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                <Upload className="h-3 w-3" aria-hidden="true" />
                <span>Custom</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    onReadImageFile(e.target.files?.[0], (url) => {
                      updateConfig((prev) => ({
                        ...prev,
                        whatsapp: {
                          ...prev.whatsapp,
                          iconStyle: 'custom',
                          customIconUrl: url,
                        },
                      }));
                      onNotify?.(
                        'success',
                        'Custom Icon Uploaded',
                        'Your custom floating button icon is now live.',
                        1800
                      );
                    })
                  }
                />
              </label>
            </div>
          </div>

          {/* Label & Position */}
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="block text-[10.5px] text-neutral-500 mb-1">
                Label ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={wa.buttonLabel?.[editLang] || ''}
                onChange={(e) =>
                  updateConfig((prev) => ({
                    ...prev,
                    whatsapp: {
                      ...prev.whatsapp,
                      buttonLabel: {
                        en: prev.whatsapp.buttonLabel?.en || 'WhatsApp Concierge',
                        ar: prev.whatsapp.buttonLabel?.ar || 'خدمة العملاء واتساب',
                        [editLang]: e.target.value,
                      },
                    },
                  }))
                }
                placeholder="WhatsApp Concierge"
                className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[10.5px] text-neutral-500 mb-1">Corner Position</label>
              <div className="grid grid-cols-2 gap-1">
                {(['start', 'end'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        whatsapp: { ...prev.whatsapp, position: pos },
                      }))
                    }
                    className={`rounded border py-1 text-[10px] font-semibold cursor-pointer ${
                      wa.position === pos
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                        : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950'
                    }`}
                  >
                    {pos === 'start' ? 'Left' : 'Right'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* ---------------------------------------------------------------------------
 * 2. Dynamic FAQ Section Editor (2 Global-Theme Designs + Live Q&A CRUD)
 * ------------------------------------------------------------------------- */
export const DynamicFaqEditor: React.FC<SharedEditorProps> = ({
  config,
  editLang,
  updateConfig,
  onNotify,
}) => {
  const faq = config.faq;
  const [selectedId, setSelectedId] = useState<string>(faq.items[0]?.id || '');
  const activeItem = faq.items.find((i) => i.id === selectedId) ?? faq.items[0];

  const updateFaqItem = (id: string, patch: Partial<FaqItemConfig>) => {
    updateConfig((prev) => ({
      ...prev,
      faq: {
        ...prev.faq,
        items: prev.faq.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      },
    }));
  };

  const handleAddFaq = () => {
    const newId = `faq_${Date.now()}`;
    const nextItem: FaqItemConfig = {
      id: newId,
      category: 'shipping',
      question: {
        en: 'New Storefront Question?',
        ar: 'سؤال جديد للمتجر؟',
      },
      answer: {
        en: 'Write your clear answer here — it updates live across both FAQ designs.',
        ar: 'اكتبي إجابتك الواضحة هنا وستظهر فوراً في المتجر.',
      },
      enabled: true,
    };
    updateConfig((prev) => ({
      ...prev,
      faq: { ...prev.faq, items: [...prev.faq.items, nextItem] },
    }));
    setSelectedId(newId);
    onNotify?.('success', 'FAQ Added', 'New question added to your FAQ section.', 1800);
  };

  const handleDeleteFaq = (id: string) => {
    if (faq.items.length <= 1) return;
    updateConfig((prev) => ({
      ...prev,
      faq: { ...prev.faq, items: prev.faq.items.filter((i) => i.id !== id) },
    }));
    onNotify?.('success', 'FAQ Removed', 'Question deleted from your FAQ section.', 1600);
  };

  return (
    <section className="space-y-3 border-t border-neutral-200 dark:border-neutral-800 pt-4">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <div className="flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
          <h3 className="text-xs font-semibold">FAQ Section (3 Global-Theme Designs)</h3>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={faq.enabled}
          onClick={() =>
            updateConfig((prev) => ({
              ...prev,
              faq: { ...prev.faq, enabled: !prev.faq.enabled },
            }))
          }
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            faq.enabled ? 'bg-[var(--theme-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              faq.enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* 3 Design Switcher */}
      <div className="grid grid-cols-1 gap-1.5">
        {(
          [
            {
              id: 'faq_editorial_concierge',
              title: '01 Editorial Concierge',
              sub: 'Sticky search + numbered hairline accordion',
            },
            {
              id: 'faq_luxury_cards',
              title: '02 Luxury Card Grid',
              sub: '2-column expandable editorial cards',
            },
            {
              id: 'faq_minimal_showcase',
              title: '03 Atelier Index (New)',
              sub: 'Centered architectural rows + instant zero-lag reveal',
            },
          ] as { id: FaqTemplateId; title: string; sub: string }[]
        ).map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              updateConfig((prev) => ({
                ...prev,
                faq: { ...prev.faq, selectedTemplate: tpl.id },
              }));
              onNotify?.('success', 'FAQ Design Switched', `Active: ${tpl.title}`, 1600);
            }}
            className={`rounded-md border p-2 text-start cursor-pointer ${
              faq.selectedTemplate === tpl.id
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <p className="text-[11px] font-semibold">{tpl.title}</p>
            <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
          </button>
        ))}
      </div>

      {/* Section Title & Subtitle */}
      <div className="space-y-2">
        <div>
          <label className="block text-[10.5px] text-neutral-500 mb-1">
            FAQ Heading ({editLang.toUpperCase()})
          </label>
          <input
            type="text"
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={faq.heading[editLang]}
            onChange={(e) =>
              updateConfig((prev) => ({
                ...prev,
                faq: {
                  ...prev.faq,
                  heading: { ...prev.faq.heading, [editLang]: e.target.value },
                },
              }))
            }
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[10.5px] text-neutral-500 mb-1">
            FAQ Subtitle ({editLang.toUpperCase()})
          </label>
          <input
            type="text"
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={faq.subtitle[editLang]}
            onChange={(e) =>
              updateConfig((prev) => ({
                ...prev,
                faq: {
                  ...prev.faq,
                  subtitle: { ...prev.faq.subtitle, [editLang]: e.target.value },
                },
              }))
            }
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Questions List + Add */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold text-neutral-500">
            Questions ({faq.items.length})
          </span>
          <button
            type="button"
            onClick={handleAddFaq}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-800 px-2 py-1 text-[10.5px] font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Add Q&amp;A</span>
          </button>
        </div>

        <div className="space-y-1 max-h-36 overflow-y-auto pe-0.5">
          {faq.items.map((item, idx) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 ${
                activeItem?.id === item.id
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/5'
                  : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="flex-1 min-w-0 text-start text-[11px] font-medium truncate cursor-pointer"
              >
                {idx + 1}. {item.question[editLang]}
              </button>
              <button
                type="button"
                disabled={faq.items.length <= 1}
                onClick={() => handleDeleteFaq(item.id)}
                aria-label="Delete FAQ"
                className="p-1 text-neutral-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Edit Active FAQ */}
      {activeItem && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold">Edit Question</span>
            <select
              value={activeItem.category}
              onChange={(e) =>
                updateFaqItem(activeItem.id, { category: e.target.value as FaqCategoryId })
              }
              className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-1.5 py-0.5 text-[10px]"
            >
              <option value="shipping">Shipping</option>
              <option value="payments">Payments</option>
              <option value="sizing">Sizing</option>
              <option value="returns">Returns</option>
            </select>
          </div>
          <input
            type="text"
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={activeItem.question[editLang]}
            onChange={(e) =>
              updateFaqItem(activeItem.id, {
                question: { ...activeItem.question, [editLang]: e.target.value },
              })
            }
            placeholder="Question"
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px]"
          />
          <textarea
            rows={3}
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={activeItem.answer[editLang]}
            onChange={(e) =>
              updateFaqItem(activeItem.id, {
                answer: { ...activeItem.answer, [editLang]: e.target.value },
              })
            }
            placeholder="Answer"
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px]"
          />
        </div>
      )}
    </section>
  );
};

/* ---------------------------------------------------------------------------
 * 3. Dynamic Blog & Editorial Articles Editor (2 Designs + Article CRUD)
 * ------------------------------------------------------------------------- */
export const DynamicBlogEditor: React.FC<SharedEditorProps> = ({
  config,
  editLang,
  updateConfig,
  onReadImageFile,
  onNotify,
}) => {
  const blog = config.blog;
  const [selectedId, setSelectedId] = useState<string>(blog.items[0]?.id || '');
  const activeArticle = blog.items.find((a) => a.id === selectedId) ?? blog.items[0];

  const updateArticle = (id: string, patch: Partial<BlogArticleItem>) => {
    updateConfig((prev) => ({
      ...prev,
      blog: {
        ...prev.blog,
        items: prev.blog.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      },
    }));
  };

  const handleAddArticle = () => {
    const newId = `blog_${Date.now()}`;
    const nextArticle: BlogArticleItem = {
      id: newId,
      category: { en: 'Editorial', ar: 'مقال جديد' },
      title: {
        en: 'New Atelier Journal Story',
        ar: 'مقال جديد في مجلة الدار',
      },
      excerpt: {
        en: 'Share your latest collection inspiration, styling guide, or brand craftsmanship story.',
        ar: 'شاركي عملاءك أحدث أخبار التشكيلة ودليل التنسيق وقصص الحرفية.',
      },
      content: {
        en: 'Write your full article content here. Separate paragraphs with an empty line for clean editorial typography.',
        ar: 'اكتبي محتوى المقال الكامل هنا مع ترك سطر فارغ بين الفقرات لتنسيق أنيق ومريح للقراءة.',
      },
      author: { en: 'Maison Editorial Team', ar: 'فريق تحرير الدار' },
      publishedAt: 'Nov 2026',
      readTimeMinutes: 3,
      coverImage: HERO_IMAGES.riyadhGallery,
      enabled: true,
    };
    updateConfig((prev) => ({
      ...prev,
      blog: { ...prev.blog, items: [nextArticle, ...prev.blog.items] },
    }));
    setSelectedId(newId);
    onNotify?.('success', 'Article Created', 'New blog article added to your storefront.', 1800);
  };

  const handleDeleteArticle = (id: string) => {
    if (blog.items.length <= 1) return;
    updateConfig((prev) => ({
      ...prev,
      blog: { ...prev.blog, items: prev.blog.items.filter((a) => a.id !== id) },
    }));
    onNotify?.('success', 'Article Deleted', 'Removed article from your journal.', 1600);
  };

  return (
    <section className="space-y-3 border-t border-neutral-200 dark:border-neutral-800 pt-4">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <div className="flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
          <h3 className="text-xs font-semibold">Blog &amp; Editorial Articles (2 Designs)</h3>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={blog.enabled}
          onClick={() =>
            updateConfig((prev) => ({
              ...prev,
              blog: { ...prev.blog, enabled: !prev.blog.enabled },
            }))
          }
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            blog.enabled ? 'bg-[var(--theme-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              blog.enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* 2 Design Switcher */}
      <div className="grid grid-cols-2 gap-1.5">
        {(
          [
            {
              id: 'blog_magazine_featured',
              title: '01 Magazine Split',
              sub: 'Featured lead story + stacked editorial list',
            },
            {
              id: 'blog_editorial_grid',
              title: '02 Editorial Grid',
              sub: '3-column balanced luxury journal cards',
            },
          ] as { id: BlogTemplateId; title: string; sub: string }[]
        ).map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              updateConfig((prev) => ({
                ...prev,
                blog: { ...prev.blog, selectedTemplate: tpl.id },
              }));
              onNotify?.('success', 'Blog Design Switched', `Active: ${tpl.title}`, 1800);
            }}
            className={`rounded-md border p-2 text-start cursor-pointer ${
              blog.selectedTemplate === tpl.id
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <p className="text-[11px] font-semibold">{tpl.title}</p>
            <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
          </button>
        ))}
      </div>

      {/* Section Heading */}
      <div>
        <label className="block text-[10.5px] text-neutral-500 mb-1">
          Blog Section Heading ({editLang.toUpperCase()})
        </label>
        <input
          type="text"
          dir={editLang === 'ar' ? 'rtl' : 'ltr'}
          value={blog.heading[editLang]}
          onChange={(e) =>
            updateConfig((prev) => ({
              ...prev,
              blog: {
                ...prev.blog,
                heading: { ...prev.blog.heading, [editLang]: e.target.value },
              },
            }))
          }
          className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
        />
      </div>

      {/* Article List + Add */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold text-neutral-500">
            Articles ({blog.items.length})
          </span>
          <button
            type="button"
            onClick={handleAddArticle}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-800 px-2 py-1 text-[10.5px] font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Add Article</span>
          </button>
        </div>

        <div className="space-y-1 max-h-36 overflow-y-auto pe-0.5">
          {blog.items.map((article) => (
            <div
              key={article.id}
              className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 ${
                activeArticle?.id === article.id
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/5'
                  : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(article.id)}
                className="flex flex-1 items-center gap-2 min-w-0 text-start cursor-pointer"
              >
                <img
                  src={article.coverImage}
                  alt={article.title.en}
                  referrerPolicy="no-referrer"
                  className="h-7 w-9 rounded object-cover shrink-0"
                />
                <span className="text-[11px] font-medium truncate">{article.title[editLang]}</span>
              </button>
              <button
                type="button"
                disabled={blog.items.length <= 1}
                onClick={() => handleDeleteArticle(article.id)}
                aria-label="Delete article"
                className="p-1 text-neutral-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Active Article Editor */}
      {activeArticle && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold">Edit Article ({editLang.toUpperCase()})</span>
            <label className="inline-flex items-center gap-1 rounded border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-0.5 text-[10px] font-semibold cursor-pointer hover:border-[var(--theme-primary)]">
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>Cover Photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  onReadImageFile(e.target.files?.[0], (url) => {
                    updateArticle(activeArticle.id, { coverImage: url });
                    onNotify?.('success', 'Cover Image Updated', 'Article cover photo saved.', 1800);
                  })
                }
              />
            </label>
          </div>

          <input
            type="text"
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={activeArticle.title[editLang]}
            onChange={(e) =>
              updateArticle(activeArticle.id, {
                title: { ...activeArticle.title, [editLang]: e.target.value },
              })
            }
            placeholder="Article Title"
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px] font-medium"
          />

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              dir={editLang === 'ar' ? 'rtl' : 'ltr'}
              value={activeArticle.category[editLang]}
              onChange={(e) =>
                updateArticle(activeArticle.id, {
                  category: { ...activeArticle.category, [editLang]: e.target.value },
                })
              }
              placeholder="Category"
              className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[10.5px]"
            />
            <input
              type="text"
              value={activeArticle.publishedAt}
              onChange={(e) => updateArticle(activeArticle.id, { publishedAt: e.target.value })}
              placeholder="Nov 2026"
              className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[10.5px]"
            />
            <input
              type="number"
              min={1}
              max={30}
              value={activeArticle.readTimeMinutes}
              onChange={(e) =>
                updateArticle(activeArticle.id, {
                  readTimeMinutes: Math.max(1, Number(e.target.value) || 3),
                })
              }
              placeholder="Min"
              className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 font-theme-mono text-[10.5px]"
            />
          </div>

          <textarea
            rows={2}
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={activeArticle.excerpt[editLang]}
            onChange={(e) =>
              updateArticle(activeArticle.id, {
                excerpt: { ...activeArticle.excerpt, [editLang]: e.target.value },
              })
            }
            placeholder="Short summary / excerpt"
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px]"
          />

          <textarea
            rows={3}
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={activeArticle.content[editLang]}
            onChange={(e) =>
              updateArticle(activeArticle.id, {
                content: { ...activeArticle.content, [editLang]: e.target.value },
              })
            }
            placeholder="Full article body..."
            className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px]"
          />
        </div>
      )}
    </section>
  );
};
