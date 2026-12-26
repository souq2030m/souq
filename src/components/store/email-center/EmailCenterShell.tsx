import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bot,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  Mail,
  Megaphone,
  RefreshCw,
  Settings,
  ShoppingCart,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import {
  fetchEmailAutomations,
  fetchEmailCampaigns,
  fetchEmailMessages,
  fetchEmailOrderRules,
  fetchEmailOverview,
  fetchEmailRecipientsSummary,
  fetchEmailReports,
  fetchEmailSettings,
  fetchEmailSuppressions,
  fetchEmailTemplates,
  type EmailAutomationsResponse,
  type EmailCampaignsResponse,
  type EmailCenterTab,
  type EmailMessageRecord,
  type EmailOrderRulesResponse,
  type EmailOverviewResponse,
  type EmailPublicSettings,
  type EmailRecipientsSummary,
  type EmailReportsResponse,
  type EmailSuppressionItem,
  type EmailTemplate,
} from '../../../services/emailCenterService';
import { EmailOverviewTab } from './EmailOverviewTab';
import { EmailOrderEmailsTab } from './EmailOrderEmailsTab';
import { EmailCustomerEmailsTab, type EmailComposerSeed } from './EmailCustomerEmailsTab';
import { EmailCampaignsTab } from './EmailCampaignsTab';
import { EmailTemplatesTab } from './EmailTemplatesTab';
import { EmailAutomationsTab } from './EmailAutomationsTab';
import { EmailReportsTab } from './EmailReportsTab';
import { EmailSettingsTab } from './EmailSettingsTab';
import '../../../styles/email-center.css';

interface Props {
  initialTab?: EmailCenterTab;
  onBack?: () => void;
}

const TAB_TITLES: Record<EmailCenterTab, { en: string; ar: string; subEn: string; subAr: string }> = {
  overview: {
    en: 'Overview',
    ar: 'نظرة عامة',
    subEn: 'Manage your email communication, campaigns, and automations in one place.',
    subAr: 'أدِر جميع رسائل البريد الإلكتروني والحملات والأتمتة لمتجرك من مكان واحد.',
  },
  'order-emails': {
    en: 'Order Emails',
    ar: 'رسائل الطلبات',
    subEn: 'Manage automatic emails for order events and keep your customers updated.',
    subAr: 'أدِر الرسائل التلقائية لأحداث الطلبات وأبقِ عملاءك على اطلاع دائم.',
  },
  'customer-emails': {
    en: 'Customer Emails',
    ar: 'رسائل العملاء',
    subEn: 'Send individual or bulk emails to your customers to share updates, offers, and news.',
    subAr: 'أرسل رسائل فردية أو جماعية لعملائك لمشاركة التحديثات والعروض والأخبار المهمة.',
  },
  campaigns: {
    en: 'Email Campaigns',
    ar: 'حملات البريد',
    subEn: 'Create and manage email campaigns to promote your products, offers, and store updates.',
    subAr: 'أنشئ وأدِر حملات البريد التسويقية للترويج لمنتجاتك وعروضك وتحديثات متجرك.',
  },
  templates: {
    en: 'Email Templates',
    ar: 'قوالب البريد',
    subEn: 'Customize ready-to-use branded templates with dynamic store variables.',
    subAr: 'خصّص قوالب البريد الجاهزة بهوية متجرك والمتغيرات الديناميكية.',
  },
  automations: {
    en: 'Email Automation',
    ar: 'أتمتة البريد',
    subEn: 'Automate welcome emails, abandoned cart reminders, review requests, and restock alerts.',
    subAr: 'أتمتة رسائل الترحيب وتذكير السلات المتروكة وطلب التقييمات وإشعارات توفر المنتجات.',
  },
  reports: {
    en: 'Reports & Analytics',
    ar: 'التقارير والتحليلات',
    subEn: 'Track real delivery, open, click, bounce rates, conversions, and exportable logs.',
    subAr: 'تابع معدلات التسليم والفتح والنقر والارتداد والتحويلات وصدّر التقارير.',
  },
  settings: {
    en: 'Settings',
    ar: 'الإعدادات',
    subEn: 'Connect your email provider, authenticate SPF/DKIM/DMARC, webhooks, and limits.',
    subAr: 'اربط مزود البريد الإلكتروني ووثّق النطاق SPF/DKIM/DMARC والتنبيهات وحدود الإرسال.',
  },
};

export const EmailCenterShell: React.FC<Props> = ({ initialTab = 'overview', onBack }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const storeId = activeStore?.id || '';
  const storeName =
    (isAr ? activeStore?.nameAr || activeStore?.name : activeStore?.name || activeStore?.nameAr) ||
    'Souq Point';

  const [activeTab, setActiveTab] = useState<EmailCenterTab>(initialTab);
  const [days, setDays] = useState<7 | 14 | 30 | 90>(30);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<EmailOverviewResponse | null>(null);
  const [orderRulesData, setOrderRulesData] = useState<EmailOrderRulesResponse | null>(null);
  const [recipients, setRecipients] = useState<EmailRecipientsSummary | null>(null);
  const [messages, setMessages] = useState<EmailMessageRecord[]>([]);
  const [campaignsData, setCampaignsData] = useState<EmailCampaignsResponse | null>(null);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [automationsData, setAutomationsData] = useState<EmailAutomationsResponse | null>(null);
  const [reports, setReports] = useState<EmailReportsResponse | null>(null);
  const [settings, setSettings] = useState<EmailPublicSettings | null>(null);
  const [suppressions, setSuppressions] = useState<EmailSuppressionItem[]>([]);
  const [composerSeed, setComposerSeed] = useState<EmailComposerSeed | null>(null);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
      toast(msg, type);
    },
    [toast],
  );

  // Listen for deep-link compose events from Orders / Customers / Products
  useEffect(() => {
    const applySeed = (detail: EmailComposerSeed | null) => {
      if (!detail) return;
      setComposerSeed(detail);
      setActiveTab('customer-emails');
    };
    const onSeedEvent = (e: Event) => {
      applySeed((e as CustomEvent<EmailComposerSeed>).detail);
    };
    window.addEventListener('unityteck-email-center-compose', onSeedEvent);
    try {
      const saved = sessionStorage.getItem('unityteck-email-center-compose');
      if (saved) {
        sessionStorage.removeItem('unityteck-email-center-compose');
        applySeed(JSON.parse(saved) as EmailComposerSeed);
      }
    } catch {
      /* ignore */
    }
    return () => {
      window.removeEventListener('unityteck-email-center-compose', onSeedEvent);
    };
  }, []);

  const loadAll = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [ov, ordRes, recRes, msgRes, campRes, tplRes, autoRes, repRes, setRes, supRes] =
        await Promise.all([
          fetchEmailOverview(storeId, days),
          fetchEmailOrderRules(storeId),
          fetchEmailRecipientsSummary(storeId),
          fetchEmailMessages(storeId, { limit: 120 }),
          fetchEmailCampaigns(storeId),
          fetchEmailTemplates(storeId),
          fetchEmailAutomations(storeId),
          fetchEmailReports(storeId, days),
          fetchEmailSettings(storeId),
          fetchEmailSuppressions(storeId),
        ]);
      setOverview(ov);
      setOrderRulesData(ordRes);
      setRecipients(recRes);
      setMessages(msgRes);
      setCampaignsData(campRes);
      setTemplates(tplRes);
      setAutomationsData(autoRes);
      setReports(repRes);
      setSettings(setRes);
      setSuppressions(supRes);
    } catch (err: any) {
      notify(
        err?.message ||
          (isAr ? 'تعذّر تحميل بيانات مركز البريد الإلكتروني.' : 'Failed to load Email Center data.'),
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, days, isAr, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUseTemplate = (tpl: EmailTemplate) => {
    const lang: 'ar' | 'en' = isAr ? 'ar' : 'en';
    setComposerSeed({
      subject: lang === 'ar' ? tpl.subject_ar || tpl.subject_en : tpl.subject_en || tpl.subject_ar,
      body: lang === 'ar' ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar,
      language: lang,
      emailType: tpl.category === 'marketing' ? 'marketing' : 'customer',
    });
    setActiveTab('customer-emails');
  };

  const navItems: Array<{ id: EmailCenterTab; icon: React.ElementType; en: string; ar: string }> = [
    { id: 'overview', icon: LayoutDashboard, en: 'Overview', ar: 'نظرة عامة' },
    { id: 'order-emails', icon: ShoppingCart, en: 'Order Emails', ar: 'رسائل الطلبات' },
    { id: 'customer-emails', icon: Users, en: 'Customer Emails', ar: 'رسائل العملاء' },
    { id: 'campaigns', icon: Megaphone, en: 'Email Campaigns', ar: 'حملات البريد' },
    { id: 'templates', icon: FileText, en: 'Email Templates', ar: 'قوالب البريد' },
    { id: 'automations', icon: Bot, en: 'Email Automation', ar: 'أتمتة البريد' },
    { id: 'reports', icon: BarChart3, en: 'Reports', ar: 'التقارير' },
    { id: 'settings', icon: Settings, en: 'Settings', ar: 'الإعدادات' },
  ];

  const meta = TAB_TITLES[activeTab];

  return (
    <div className="emc-shell w-full space-y-5 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header matching Email Center design (Email Center > Active Section) */}
      <div className="emc-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--emc-border)', background: 'var(--emc-surface-2)' }}
              aria-label={isAr ? 'رجوع' : 'Back'}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          ) : null}
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-lg sm:text-xl font-black">
              <span>{isAr ? 'مركز البريد الإلكتروني' : 'Email Center'}</span>
              <span style={{ color: 'var(--emc-muted)' }}>&gt;</span>
              <span className="text-amber-400">{isAr ? meta.ar : meta.en}</span>
            </div>
            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? meta.subAr : meta.subEn}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {settings?.provider_ready ? (
            <span className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500/15 text-emerald-500 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="uppercase">{settings.provider}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500/15 text-amber-500 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{isAr ? 'غير متصل' : 'Not Connected'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--emc-border)', background: 'var(--emc-surface-2)' }}
            title={isAr ? 'تحديث' : 'Refresh'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 8-Module Navigation Strip */}
      <div className="emc-card p-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-active={activeTab === item.id}
                onClick={() => setActiveTab(item.id)}
                className="emc-tab-btn"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Module Screen */}
      {activeTab === 'overview' ? (
        <EmailOverviewTab
          overview={overview}
          days={days}
          onChangeDays={setDays}
          onNavigateTab={setActiveTab}
          isAr={isAr}
        />
      ) : activeTab === 'order-emails' ? (
        <EmailOrderEmailsTab
          storeId={storeId}
          storeName={storeName}
          orderRulesData={orderRulesData}
          settings={settings}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'customer-emails' ? (
        <EmailCustomerEmailsTab
          storeId={storeId}
          storeName={storeName}
          recipients={recipients}
          messages={messages}
          templates={templates}
          settings={settings}
          seed={composerSeed}
          onClearSeed={() => setComposerSeed(null)}
          onNavigateTab={setActiveTab}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'campaigns' ? (
        <EmailCampaignsTab
          storeId={storeId}
          storeName={storeName}
          campaignsData={campaignsData}
          templates={templates}
          recipients={recipients}
          settings={settings}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'templates' ? (
        <EmailTemplatesTab
          storeId={storeId}
          storeName={storeName}
          templates={templates}
          settings={settings}
          onUseTemplate={handleUseTemplate}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'automations' ? (
        <EmailAutomationsTab
          storeId={storeId}
          storeName={storeName}
          automationsData={automationsData}
          settings={settings}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      ) : activeTab === 'reports' ? (
        <EmailReportsTab
          reports={reports}
          messages={messages}
          days={days}
          onChangeDays={setDays}
          isAr={isAr}
        />
      ) : (
        <EmailSettingsTab
          storeId={storeId}
          settings={settings}
          suppressions={suppressions}
          customers={recipients?.customers ?? []}
          onRefresh={loadAll}
          onToast={notify}
          isAr={isAr}
        />
      )}
    </div>
  );
};
