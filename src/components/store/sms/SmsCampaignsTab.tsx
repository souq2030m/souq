import React, { useState } from 'react';
import {
  Megaphone,
  Play,
  Plus,
  ShoppingBag,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  createSmsCampaign,
  deleteSmsCampaign,
  launchSmsCampaign,
  measureSmsSegments,
  type SmsCampaign,
  type SmsRecipientsSummary,
} from '../../../services/smsCenterService';

interface Props {
  storeId: string;
  campaigns: SmsCampaign[];
  recipients: SmsRecipientsSummary | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const SmsCampaignsTab: React.FC<Props> = ({
  storeId,
  campaigns,
  recipients,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [campaignType, setCampaignType] = useState<SmsCampaign['campaign_type']>('promotion');
  const [audienceType, setAudienceType] = useState<SmsCampaign['audience_type']>('marketing_consented');
  const [language, setLanguage] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [couponCode, setCouponCode] = useState('');
  const [productId, setProductId] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  const counts = recipients?.counts ?? {
    total_customers: 0,
    valid_phone_customers: 0,
    vip_customers: 0,
    repeat_buyers: 0,
    marketing_consented: 0,
    opted_out: 0,
  };
  const coupons = recipients?.coupons ?? [];
  const products = recipients?.products ?? [];
  const seg = measureSmsSegments(messageBody);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !messageBody.trim()) {
      onToast(
        isAr ? 'يرجى إدخال اسم الحملة ونص الرسالة.' : 'Campaign name and message body are required.',
        'error',
      );
      return;
    }
    setSubmitting(true);
    try {
      const selectedCoupon = coupons.find((c) => c.code === couponCode);
      await createSmsCampaign(storeId, {
        name: name.trim(),
        description: description.trim() || undefined,
        campaign_type: campaignType,
        language,
        message_body: messageBody.trim(),
        coupon_id: selectedCoupon?.id || null,
        coupon_code: couponCode || null,
        product_id: productId || null,
        audience_type: audienceType,
      });
      await onRefresh();
      setCreating(false);
      setName('');
      setDescription('');
      setMessageBody('');
      setCouponCode('');
      setProductId('');
      onToast(isAr ? 'تم إنشاء الحملة بنجاح.' : 'Marketing campaign created.', 'success');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إنشاء الحملة.' : 'Failed to create campaign.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLaunch = async (camp: SmsCampaign) => {
    setLaunchingId(camp.id);
    try {
      const res = await launchSmsCampaign(storeId, camp.id);
      await onRefresh();
      const c = res.data;
      if (c.total_sent > 0) {
        onToast(
          isAr
            ? `تم إطلاق الحملة: ${c.total_sent} مرسلة، ${c.total_skipped_consent} بدون موافقة تسويقية، ${c.total_skipped_optout} مستبعدين.`
            : `Campaign launched: ${c.total_sent} sent, ${c.total_skipped_consent} skipped (no consent), ${c.total_skipped_optout} opted out.`,
          'success',
        );
      } else {
        onToast(
          isAr
            ? `لم تُرسل أي رسالة (مؤهلون: ${c.total_eligible}، بدون موافقة: ${c.total_skipped_consent}). تأكد من موافقة العملاء وربط مزود SMS ورصيد المحفظة.`
            : `0 SMS sent (eligible: ${c.total_eligible}, skipped consent: ${c.total_skipped_consent}). Verify customer consent, SMS provider, and wallet balance.`,
          'info',
        );
      }
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إطلاق الحملة.' : 'Failed to launch campaign.'), 'error');
    } finally {
      setLaunchingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSmsCampaign(storeId, id);
      await onRefresh();
      onToast(isAr ? 'تم حذف الحملة.' : 'Campaign deleted.', 'success');
    } catch {
      onToast(isAr ? 'فشل حذف الحملة.' : 'Failed to delete campaign.', 'error');
    }
  };

  const statusBadge = (st: SmsCampaign['status']) => {
    const map: Record<string, { cls: string; en: string; ar: string }> = {
      draft: { cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300', en: 'Draft', ar: 'مسودة' },
      scheduled: { cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', en: 'Scheduled', ar: 'مجدولة' },
      completed: { cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', en: 'Completed', ar: 'مكتملة' },
      partial: { cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400', en: 'Partial', ar: 'جزئية' },
      failed: { cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400', en: 'Failed', ar: 'فشلت' },
      cancelled: { cls: 'bg-slate-500/15 text-slate-500', en: 'Cancelled', ar: 'ملغاة' },
    };
    const item = map[st] || map.draft;
    return <span className={`smsc-status-pill ${item.cls}`}>{isAr ? item.ar : item.en}</span>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black">
            {isAr ? 'الحملات التسويقية عبر SMS' : 'SMS Marketing Campaigns'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
            {isAr
              ? 'أنشئ حملات العروض وكوبونات الخصم وترويج المنتجات مع احترام موافقة العملاء وقائمة الإلغاء تلقائياً.'
              : 'Create promotions, discount coupon blasts, and product announcements with automatic consent & opt-out compliance.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="smsc-btn-gold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
        >
          {creating ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{creating ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'حملة جديدة' : 'New Campaign'}</span>
        </button>
      </div>

      {/* Audience Compliance Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="smsc-card p-3.5">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الحملات' : 'Total Campaigns'}
          </p>
          <p className="text-xl font-black mt-1">{campaigns.length}</p>
        </div>
        <div className="smsc-card p-3.5">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'الموافقون على التسويق' : 'Marketing Consented'}
          </p>
          <p className="text-xl font-black mt-1 text-emerald-500">{counts.marketing_consented}</p>
        </div>
        <div className="smsc-card p-3.5">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'عملاء VIP' : 'VIP Segment'}
          </p>
          <p className="text-xl font-black mt-1">{counts.vip_customers}</p>
        </div>
        <div className="smsc-card p-3.5">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'قائمة عدم الإرسال' : 'Opted-Out List'}
          </p>
          <p className="text-xl font-black mt-1 text-amber-500">{counts.opted_out}</p>
        </div>
      </div>

      {/* Create Campaign Form */}
      {creating ? (
        <form onSubmit={handleCreate} className="smsc-card p-5 space-y-4">
          <h3 className="text-sm font-black">
            {isAr ? 'إنشاء حملة تسويقية جديدة' : 'Create Marketing Campaign'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'اسم الحملة' : 'Campaign Name'}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isAr ? 'مثال: عروض نهاية الأسبوع 20%' : 'e.g., Weekend 20% Flash Sale'}
                className="smsc-input text-xs"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'نوع الحملة' : 'Campaign Type'}</label>
              <select
                value={campaignType}
                onChange={(e) => setCampaignType(e.target.value as SmsCampaign['campaign_type'])}
                className="smsc-input text-xs font-bold"
              >
                <option value="promotion">{isAr ? 'عرض ترويجي' : 'Promotion / Sale'}</option>
                <option value="coupon">{isAr ? 'كوبون خصم' : 'Discount Coupon'}</option>
                <option value="product_launch">{isAr ? 'إطلاق منتج جديد' : 'Product Launch'}</option>
                <option value="vip_offer">{isAr ? 'عرض حصري لـ VIP' : 'VIP Exclusive Offer'}</option>
                <option value="back_in_stock">{isAr ? 'توفر منتج مجدداً' : 'Back in Stock'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'الفئة المستهدفة' : 'Target Audience'}</label>
              <select
                value={audienceType}
                onChange={(e) => setAudienceType(e.target.value as SmsCampaign['audience_type'])}
                className="smsc-input text-xs font-bold"
              >
                <option value="marketing_consented">
                  {isAr ? `الموافقون على التسويق (${counts.marketing_consented})` : `Marketing Consented (${counts.marketing_consented})`}
                </option>
                <option value="all_customers">
                  {isAr ? `جميع العملاء (${counts.valid_phone_customers})` : `All Customers (${counts.valid_phone_customers})`}
                </option>
                <option value="vip">
                  {isAr ? `عملاء VIP (${counts.vip_customers})` : `VIP Customers (${counts.vip_customers})`}
                </option>
                <option value="repeat_buyers">
                  {isAr ? `المشترون المتكررون (${counts.repeat_buyers})` : `Repeat Buyers (${counts.repeat_buyers})`}
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">
                <Ticket className="w-3.5 h-3.5 inline me-1" />
                {isAr ? 'ربط كوبون خصم من المتجر' : 'Link Store Coupon'}
              </label>
              <select
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className="smsc-input text-xs"
              >
                <option value="">{isAr ? 'بدون كوبون' : 'None'}</option>
                {coupons.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} ({c.value}
                    {c.type === 'percentage' ? '%' : ' SAR'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                <ShoppingBag className="w-3.5 h-3.5 inline me-1" />
                {isAr ? 'ربط منتج من المتجر' : 'Link Store Product'}
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="smsc-input text-xs"
              >
                <option value="">{isAr ? 'بدون منتج محدد' : 'None'}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isAr ? p.name_ar || p.name : p.name} ({p.price} SAR)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'اللغة' : 'Language'}</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ar' | 'en')}
                className="smsc-input text-xs font-bold"
              >
                <option value="ar">{isAr ? 'العربية' : 'Arabic'}</option>
                <option value="en">{isAr ? 'الإنجليزية' : 'English'}</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold">{isAr ? 'نص رسالة الحملة' : 'Campaign Message Body'}</label>
              <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                {seg.characters} / {seg.limitForCurrent} · {Math.max(1, seg.segments)} SMS ({seg.encoding})
              </span>
            </div>
            <textarea
              rows={3}
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder={
                language === 'ar'
                  ? 'مرحباً {Customer Name}، استخدم كود الخصم {Coupon Code} في {Store Name}!'
                  : 'Hi {Customer Name}, use coupon {Coupon Code} at {Store Name} today!'
              }
              className="smsc-input text-xs"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['{Customer Name}', '{Store Name}', '{Coupon Code}', '{Product Link}'].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMessageBody((p) => `${p}${p ? ' ' : ''}${v}`)}
                  className="smsc-var-chip"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--smsc-border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="smsc-btn-gold px-5 py-2 rounded-xl text-xs"
            >
              {submitting ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الحملة' : 'Save Campaign'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Campaigns List */}
      {campaigns.length === 0 ? (
        <div className="smsc-card p-10 text-center">
          <Megaphone className="w-8 h-8 mx-auto opacity-40 mb-2" />
          <p className="text-sm font-bold">
            {isAr ? 'لا توجد حملات تسويقية بعد' : 'No SMS marketing campaigns yet'}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--smsc-muted)' }}>
            {isAr
              ? 'أنشئ أول حملة عروض أو كوبون خصم لزيادة مبيعات متجرك.'
              : 'Create your first promotional or coupon SMS campaign to boost store sales.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <div key={camp.id} className="smsc-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black">{camp.name}</h4>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      {statusBadge(camp.status)}
                      {camp.coupon_code ? (
                        <span className="smsc-status-pill bg-purple-500/15 text-purple-600 dark:text-purple-400">
                          <Ticket className="w-3 h-3" /> {camp.coupon_code}
                        </span>
                      ) : null}
                      <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                        <Users className="w-3 h-3 inline me-1" />
                        {camp.audience_type}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(camp.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    title={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p
                  className="text-xs p-2.5 rounded-xl line-clamp-3"
                  style={{ background: 'var(--smsc-surface-2)' }}
                >
                  {camp.message_body}
                </p>

                <div className="grid grid-cols-4 gap-2 text-center text-[11px] pt-1">
                  <div className="p-2 rounded-lg" style={{ background: 'var(--smsc-surface-2)' }}>
                    <p style={{ color: 'var(--smsc-muted)' }}>{isAr ? 'مستهدف' : 'Targeted'}</p>
                    <p className="font-black">{camp.total_targeted}</p>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: 'var(--smsc-surface-2)' }}>
                    <p style={{ color: 'var(--smsc-muted)' }}>{isAr ? 'مرسلة' : 'Sent'}</p>
                    <p className="font-black text-sky-500">{camp.total_sent}</p>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: 'var(--smsc-surface-2)' }}>
                    <p style={{ color: 'var(--smsc-muted)' }}>{isAr ? 'مُسلَّمة' : 'Delivered'}</p>
                    <p className="font-black text-emerald-500">{camp.total_delivered}</p>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: 'var(--smsc-surface-2)' }}>
                    <p style={{ color: 'var(--smsc-muted)' }}>{isAr ? 'التكلفة' : 'Cost'}</p>
                    <p className="font-black">{Number(camp.actual_cost_sar || 0).toFixed(2)}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--smsc-border)' }}>
                <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                  {camp.created_at?.slice(0, 16).replace('T', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => handleLaunch(camp)}
                  disabled={launchingId === camp.id}
                  className="smsc-btn-primary px-3.5 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {launchingId === camp.id
                      ? isAr
                        ? 'جاري الإطلاق...'
                        : 'Launching...'
                      : isAr
                        ? 'إطلاق الحملة الآن'
                        : 'Launch Campaign'}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
