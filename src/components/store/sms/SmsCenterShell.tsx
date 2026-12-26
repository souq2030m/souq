import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  FileText,
  LayoutDashboard,
  Mail,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Settings,
  Wallet,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import {
  fetchSmsCampaigns,
  fetchSmsMessages,
  fetchSmsOptOuts,
  fetchSmsOrderRules,
  fetchSmsOverview,
  fetchSmsRecipientsSummary,
  fetchSmsReports,
  fetchSmsSettings,
  fetchSmsTemplates,
  fetchSmsWallet,
  type SmsCampaign,
  type SmsCenterTab,
  type SmsMessageRecord,
  type SmsOptOutItem,
  type SmsOrderRule,
  type SmsOverviewResponse,
  type SmsPackage,
  type SmsPublicSettings,
  type SmsRecipientsSummary,
  type SmsReportsResponse,
  type SmsTemplate,
  type SmsWalletSummary,
  type SmsWalletTransaction,
} from '../../../services/smsCenterService';
import { SmsOverviewTab } from './SmsOverviewTab';
import { SmsOrderNotificationsTab } from './SmsOrderNotificationsTab';
import { SmsCustomerMessagesTab, type SmsComposerSeed } from './SmsCustomerMessagesTab';
import { SmsCampaignsTab } from './SmsCampaignsTab';
import { SmsTemplatesTab } from './SmsTemplatesTab';
import { SmsWalletTab } from './SmsWalletTab';
import { SmsReportsTab } from './SmsReportsTab';
import { SmsSettingsTab } from './SmsSettingsTab';
import '../../../styles/sms-center.css';

interface Props {
  initialTab?: SmsCenterTab;
  onBack?: () => void;
}

export const SmsCenterShell: React.FC<Props> = ({ initialTab = 'overview', onBack }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const storeId = activeStore?.id || '';
  const storeName =
    (isAr ? activeStore?.nameAr || activeStore?.name : activeStore?.name || activeStore?.nameAr) ||
    'Souq Point';

  const [activeTab, setActiveTab] = useState<SmsCenterTab>(initialTab);
  const [days, setDays] = useState<7 | 14 | 30 | 90>(30);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<SmsOverviewResponse | null>(null);
  const [orderRules, setOrderRules] = useState<SmsOrderRule[]>([]);
  const [recipients, setRecipients] = useState<SmsRecipientsSummary | null>(null);
  const [messages, setMessages] = useState<SmsMessageRecord[]>([]);
  const [campaigns, setCampaigns] = useState<SmsCampaign[]>([]);
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [wallet, setWallet] = useState<SmsWalletSummary>({
    balance_sms: 0,
    total_purchased_sms: 0,
    total_used_sms: 0,
    currency: 'SAR',
    updated_at: null,
  });
  const [packages, setPackages] = useState<SmsPackage[]>([]);
  const [transactions, setTransactions] = useState<SmsWalletTransaction[]>([]);
  const [lowBalanceThreshold, setLowBalanceThreshold] = useState(100);
  const [reports, setReports] = useState<SmsReportsResponse | null>(null);
  const [settings, setSettings] = useState<SmsPublicSettings | null>(null);
  const [optOuts, setOptOuts] = useState<SmsOptOutItem[]>([]);
  const [composerSeed, setComposerSeed] = useState<SmsComposerSeed | null>(null);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
      toast(msg, type);
    },
    [toast],
  );

  // Listen for deep-link compose events from Orders / Customers modules
  useEffect(() => {
    const applySeed = (detail: SmsComposerSeed | null) => {
      if (!detail) return;
      setComposerSeed(detail);
      setActiveTab('customer-messages');
    };
    const onSeedEvent = (e: Event) => {
      applySeed((e as CustomEvent<SmsComposerSeed>).detail);
    };
    window.addEventListener('unityteck-sms-compose', onSeedEvent);
    try {
      const saved = sessionStorage.getItem('unityteck-sms-compose');
      if (saved) {
        sessionStorage.removeItem('unityteck-sms-compose');
        applySeed(JSON.parse(saved) as SmsComposerSeed);
      }
    } catch {
      /* ignore */
    }
    return () => {
      window.removeEventListener('unityteck-sms-compose', onSeedEvent);
    };
  }, []);

  const loadAll = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [ov, rulesRes, recRes, msgRes, campRes, tplRes, walRes, repRes, setRes, optRes] =
        await Promise.all([
          fetchSmsOverview(storeId, days),
          fetchSmsOrderRules(storeId),
          fetchSmsRecipientsSummary(storeId),
          fetchSmsMessages(storeId, { limit: 100 }),
          fetchSmsCampaigns(storeId),
          fetchSmsTemplates(storeId),
          fetchSmsWallet(storeId),
          fetchSmsReports(storeId, days),
          fetchSmsSettings(storeId),
          fetchSmsOptOuts(storeId),
        ]);
      setOverview(ov);
      setOrderRules(rulesRes);
      setRecipients(recRes);
      setMessages(msgRes);
      setCampaigns(campRes);
      setTemplates(tplRes);
      setWallet(walRes.wallet);
      setPackages(walRes.packages);
      setTransactions(walRes.transactions);
      setLowBalanceThreshold(walRes.low_balance_threshold);
      setReports(repRes);
      setSettings(setRes);
      setOptOuts(optRes);
    } catch (err: any) {
      notify(
        err?.message ||
          (isAr ? 'تعذّر تحميل بيانات مركز الرسائل النصية.' : 'Failed to load SMS Center data.'),
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, days, isAr, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUseTemplate = (tpl: SmsTemplate) => {
    const lang: 'ar' | 'en' = isAr ? 'ar' : 'en';
    setComposerSeed({
      body: lang === 'ar' ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar,
      language: lang,
      messageType: tpl.category === 'marketing' || tpl.category === 'coupon' ? 'marketing' : 'customer',
    });
    setActiveTab('customer-messages');
  };

  const navItems: Array<{ id: SmsCenterTab; icon: React.ElementType; en: string; ar: string }> = [
    { id: 'overview', icon: LayoutDashboard, en: 'Overview', ar: 'نظرة عامة' },
    { id: 'order-notifications', icon: BellRing, en: 'Order Notifications', ar: 'إشعارات الطلبات' },
    { id: 'customer-messages', icon: MessageSquare, en: 'Customer Messages', ar: 'رسائل العملاء' },
    { id: 'campaigns', icon: Megaphone, en: 'Marketing Campaigns', ar: 'الحملات التسويقية' },
    { id: 'templates', icon: FileText, en: 'Message Templates', ar: 'قوالب الرسائل' },
    { id: 'wallet', icon: Wallet, en: 'SMS Wallet', ar: 'محفظة SMS' },
    { id: 'reports', icon: BarChart3, en: 'Reports & Analytics', ar: 'التقارير والتحليلات' },
    { id: 'settings', icon: Settings, en: 'SMS Settings', ar: 'إعدادات SMS' },
  ];

  return (
    <div className="smsc-shell w-full space-y-5 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header matching SMS Center design */}
      <div className="smsc-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--smsc-border)', background: 'var(--smsc-surface-2)' }}
              aria-label={isAr ? 'رجوع' : 'Back'}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          ) : null}
          <div className="w-11 h-11 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black truncate">
              {isAr ? 'مركز الرسائل النصية' : 'SMS Center'}
            </h1>
            <p className="text-xs truncate" style={{ color: 'var(--smsc-muted)' }}>
              {isAr
                ? 'أرسل تحديثات الطلبات والإشعارات والعروض الترويجية عبر الرسائل النصية'
                : 'Send order updates, notifications, and promotions via SMS'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="px-3 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5"
            style={{ background: 'var(--smsc-teal-soft)', color: 'var(--smsc-brand)' }}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>
              {wallet.balance_sms.toLocaleString(isAr ? 'ar-SA' : 'en-US')}{' '}
              {isAr ? 'رسالة' : 'SMS'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--smsc-border)', background: 'var(--smsc-surface-2)' }}
            title={isAr ? 'تحديث' : 'Refresh'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 8-Module Navigation Strip */}
      <div className="smsc-card p-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-active={activeTab === item.id}
                onClick={() => setActiveTab(item.id)}
                className="smsc-tab-btn"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Screen */}
      {activeTab === 'overview' ? (
        <SmsOverviewTab
          overview={overview}
          days={days}
          onChangeDays={setDays}
          onNavigateTab={setActiveTab}
          isAr={isAr}
        />
      ) : activeTab === 'order-notifications' ? (
        <SmsOrderNotificationsTab
          storeId={storeId}
          storeName={storeName}
          rules={orderRules}
          providerReady={Boolean(settings?.provider_ready)}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'customer-messages' ? (
        <SmsCustomerMessagesTab
          storeId={storeId}
          storeName={storeName}
          templates={templates}
          recipients={recipients}
          messages={messages}
          seed={composerSeed}
          onClearSeed={() => setComposerSeed(null)}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'campaigns' ? (
        <SmsCampaignsTab
          storeId={storeId}
          campaigns={campaigns}
          recipients={recipients}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'templates' ? (
        <SmsTemplatesTab
          storeId={storeId}
          templates={templates}
          onUseTemplate={handleUseTemplate}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'wallet' ? (
        <SmsWalletTab
          storeId={storeId}
          wallet={wallet}
          packages={packages}
          transactions={transactions}
          lowBalanceThreshold={lowBalanceThreshold}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'reports' ? (
        <SmsReportsTab
          reports={reports}
          days={days}
          onChangeDays={setDays}
          isAr={isAr}
        />
      ) : (
        <SmsSettingsTab
          storeId={storeId}
          settings={settings}
          optOuts={optOuts}
          customers={recipients?.customers ?? []}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      )}
    </div>
  );
};
