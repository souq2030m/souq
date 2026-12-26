import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, RefreshCw, Settings, WifiOff } from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import {
  fetchWaCenterOrders,
  fetchWaCenterTemplates,
  type WaCenterOrder,
  type WaCenterPreparePayload,
  type WaCenterTemplate,
} from '../../../services/whatsappCenterService';
import {
  fetchWhatsAppProtectionStatus,
  fetchWhatsAppSettings,
  sendWhatsAppMessageApi,
} from '../../../services/whatsappManagerService';
import type { WhatsAppStoreProtectionStatus } from '../../../types/whatsapp';
import { WaCenterOrdersTab } from './center/WaCenterOrdersTab';
import { WhatsAppSuspensionNotice } from './WhatsAppSuspensionNotice';
import { WhatsAppUsageMeterBanner } from './WhatsAppUsageMeterBanner';
import { WhatsAppQuickOrderTestCard } from './WhatsAppQuickOrderTestCard';
import '../../../styles/whatsapp-center.css';

interface Props {
  onNavigateSubView: (view: string, initialData?: any) => void;
}

export const WhatsAppPaidOrderMessaging: React.FC<Props> = ({ onNavigateSubView }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const storeId = activeStore?.id || '';
  const storeName =
    (isAr ? activeStore?.nameAr || activeStore?.name : activeStore?.name || activeStore?.nameAr) ||
    'Souq Point';

  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<WaCenterOrder[]>([]);
  const [templates, setTemplates] = useState<WaCenterTemplate[]>([]);
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [protection, setProtection] = useState<WhatsAppStoreProtectionStatus | null>(null);

  const loadProtection = useCallback(async () => {
    if (!storeId) return;
    try {
      const st = await fetchWhatsAppProtectionStatus(storeId);
      setProtection(st);
    } catch {
      /* non-fatal */
    }
  }, [storeId]);

  const loadData = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      let ords: WaCenterOrder[] = [];
      let tpls: WaCenterTemplate[] = [];
      let settingsRes: Awaited<ReturnType<typeof fetchWhatsAppSettings>> | null = null;
      if (import.meta.env.DEV) {
        ords = await fetchWaCenterOrders(storeId).catch(() => [] as WaCenterOrder[]);
        tpls = await fetchWaCenterTemplates(storeId).catch(() => [] as WaCenterTemplate[]);
        settingsRes = await fetchWhatsAppSettings(storeId).catch(() => null);
      } else {
        [ords, tpls, settingsRes] = await Promise.all([
          fetchWaCenterOrders(storeId).catch(() => [] as WaCenterOrder[]),
          fetchWaCenterTemplates(storeId).catch(() => [] as WaCenterTemplate[]),
          fetchWhatsAppSettings(storeId).catch(() => null),
        ]);
      }
      setOrders(ords);
      setTemplates(tpls);
      setIsCloudConnected(Boolean(settingsRes?.is_connected));
    } catch {
      toast(
        isAr ? 'تعذر تحميل طلبات رسائل واتساب.' : 'Could not load orders for WhatsApp messaging.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, isAr, toast]);

  useEffect(() => {
    void loadData();
    void loadProtection();
  }, [loadData, loadProtection]);

  const handleSendPaidOrderMessage = useCallback(
    async (payload: WaCenterPreparePayload) => {
      if (!storeId) return;
      if (protection?.is_suspended) {
        toast(
          isAr
            ? 'خدمة واتساب معلّقة مؤقتاً لهذا المتجر.'
            : 'WhatsApp Service is temporarily suspended for this store.',
          'error',
        );
        return;
      }

      const phone = (payload.phone || '').trim();
      if (!phone) {
        toast(isAr ? 'رقم الجوال غير متوفر لهذا الطلب.' : 'Phone number is missing for this order.', 'error');
        return;
      }

      try {
        if (!isCloudConnected) {
          toast(
            isAr
              ? 'واتساب الأعمال السحابي غير متصل. اربط Cloud API من الإعدادات، أو استخدم مركز واتساب المجاني لروابط wa.me.'
              : 'WhatsApp Cloud API is not connected. Connect Cloud API in Settings, or use Free WhatsApp Center for wa.me links.',
            'error',
          );
          return;
        }
        await sendWhatsAppMessageApi(storeId, {
          phone_number: phone,
          customer_name: payload.customer_name,
          order_id: payload.order_id || undefined,
          message_type: 'order',
          message_content: payload.message,
          send_mode: 'api',
        });
        toast(
          isAr
            ? 'تم إرسال رسالة الطلب عبر واتساب الأعمال السحابي بنجاح.'
            : 'Order message sent via WhatsApp Cloud API successfully.',
          'success',
        );
        await loadProtection();
      } catch (err: any) {
        await loadProtection();
        toast(
          err?.message ||
            (isAr ? 'تعذر إرسال رسالة واتساب للطلب.' : 'Could not send WhatsApp order message.'),
          'error',
        );
      }
    },
    [storeId, protection?.is_suspended, isCloudConnected, isAr, toast, loadProtection],
  );

  return (
    <div className="wac-shell space-y-4" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Cloud API Status Banner */}
      <div className="wac-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          {isCloudConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <BadgeCheck className="w-4 h-4" />
              <span>
                {isAr ? 'واتساب الأعمال السحابي متصل · إرسال مباشر' : 'WhatsApp Cloud API Connected · Direct Send'}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-300">
              <WifiOff className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? 'السحابي غير متصل بعد · الإرسال متوقف حتى ربط Cloud API'
                  : 'Cloud API Not Connected Yet · Sending stays off until Cloud API is connected'}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isCloudConnected ? (
            <button
              type="button"
              onClick={() => onNavigateSubView('settings')}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500/50"
              style={{ borderColor: 'var(--border)' }}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{isAr ? 'ربط Cloud API' : 'Connect Cloud API'}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500/50"
            style={{ borderColor: 'var(--border)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Protection Status Banner */}
      {protection?.is_suspended ? (
        <WhatsAppSuspensionNotice
          protection={protection}
          storeName={storeName}
          onRefreshStatus={() => void loadProtection()}
          onSupportSubmitted={(ticket) =>
            setProtection((prev) => (prev ? { ...prev, latest_support_request: ticket } : prev))
          }
        />
      ) : protection ? (
        <WhatsAppUsageMeterBanner protection={protection} />
      ) : null}

      {/* Full Reference UI Order Messaging Workspace */}
      <WaCenterOrdersTab
        isAr={isAr}
        storeName={storeName}
        orders={orders}
        templates={templates}
        isSuspended={Boolean(protection?.is_suspended)}
        onPrepareOrderMessage={(ord) =>
          onNavigateSubView('compose', {
            phone: ord.phone_formatted || ord.customer_phone,
            customerName: ord.customer_name,
            orderId: ord.id,
            orderNumber: ord.order_number,
          })
        }
        onSendOrderWhatsApp={handleSendPaidOrderMessage}
        quickTestSlot={
          !protection?.is_suspended ? (
            <WhatsAppQuickOrderTestCard
              onProtectionUpdated={(st) => setProtection(st)}
              onBlockedOrSuspended={() => void loadProtection()}
            />
          ) : null
        }
      />
    </div>
  );
};
