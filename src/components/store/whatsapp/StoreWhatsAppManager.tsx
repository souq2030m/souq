import React, { useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Mail,
  Inbox,
  PenSquare,
  LayoutTemplate,
  Zap,
  Megaphone,
  ContactRound,
  Settings,
  Smartphone,
  MessagesSquare,
  Bell,
  Headphones,
  PhoneCall,
  MessageCircle,
  Bot,
  BadgeCheck,
  ShoppingCart,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useAdminInnerLayer } from '../../../hooks/useAdminInnerLayer';
import { PortalHubCard } from '../../common/PortalHubCard';
import { WhatsAppMessageCenter } from './WhatsAppMessageCenter';
import { WhatsAppPaidOrderMessaging } from './WhatsAppPaidOrderMessaging';
import { WhatsAppComposeTemplates } from './WhatsAppComposeTemplates';
import { WhatsAppContactsSegments } from './WhatsAppContactsSegments';
import { WhatsAppSettingsLogs } from './WhatsAppSettingsLogs';
import { WhatsAppAutomations } from './WhatsAppAutomations';
import { WhatsAppCampaigns } from './WhatsAppCampaigns';
import { WhatsAppAutoReply } from './WhatsAppAutoReply';
import { StoreAiSupportReply } from '../StoreAiSupportReply';
import { StoreAiVoiceCalling } from '../StoreAiVoiceCalling';
import { WhatsAppCenterShell } from './center/WhatsAppCenterShell';
import { SmsCenterShell } from '../sms/SmsCenterShell';
import { EmailCenterShell } from '../email-center/EmailCenterShell';
import type { WaCenterTab } from '../../../services/whatsappCenterService';
import '../../../styles/whatsapp-center.css';

type CommChannel =
  | 'email'
  | 'email-center'
  | 'sms'
  | 'whatsapp-free'
  | 'whatsapp-paid'
  | 'live-chat'
  | 'calling'
  | 'in-app';

/** Equal card grid — same columns for every hub section (no uneven rows). */
const HUB_GRID =
  'u-equal-sections grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 w-full';

export type WhatsAppSubView =
  | 'center'
  | 'orders'
  | 'compose'
  | 'templates'
  | 'automations'
  | 'auto-reply'
  | 'campaigns'
  | 'contacts'
  | 'settings';

const PAID_WA_VIEWS: WhatsAppSubView[] = [
  'center',
  'orders',
  'compose',
  'templates',
  'automations',
  'auto-reply',
  'campaigns',
  'contacts',
  'settings',
];

const FREE_CENTER_TABS: WaCenterTab[] = [
  'overview',
  'templates',
  'create',
  'orders',
  'customers',
  'followups',
  'products',
  'reports',
];

interface Props {
  initialSubView?: WhatsAppSubView | null;
  onNavigateTab?: (tab: string) => void;
}

export const StoreWhatsAppManager: React.FC<Props> = ({
  initialSubView = null,
  onNavigateTab,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  const [currentSubView, setCurrentSubView] = useState<WhatsAppSubView | null>(initialSubView);
  const [freeCenterTab, setFreeCenterTab] = useState<WaCenterTab>('overview');
  const [navContextData, setNavContextData] = useState<any>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [channel, setChannel] = useState<CommChannel | null>(
    initialSubView ? 'whatsapp-paid' : null,
  );
  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-whatsapp-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });

  const backToHub = useCallback(() => {
    if (currentSubView !== null) {
      setNavContextData(null);
      setCurrentSubView(null);
      setChannel('whatsapp-paid');
      return;
    }
    setNavContextData(null);
    setCurrentSubView(null);
    setSupportOpen(false);
    setChannel(null);
  }, [currentSubView]);

  const { requestClose: requestCloseWaInner } = useAdminInnerLayer(
    currentSubView !== null || supportOpen || channel !== null,
    backToHub,
  );

  useLayoutEffect(() => {
    const syncHost = () => {
      const host = document.querySelector('[data-whatsapp-header-actions="1"]');
      setHeaderActionsHost(host instanceof HTMLElement ? host : null);
    };
    syncHost();
    const wrap = document.querySelector('[data-store-tab-header-wrap="1"]') || document.body;
    const obs = new MutationObserver(syncHost);
    obs.observe(wrap, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const applyView = (view: string | null | undefined) => {
      if (view === 'hub' || view === 'home' || view === '') {
        setCurrentSubView(null);
        setSupportOpen(false);
        setChannel(null);
        return;
      }
      if (view === 'free' || view === 'whatsapp-free' || view === 'overview') {
        setCurrentSubView(null);
        setSupportOpen(false);
        setChannel('whatsapp-free');
        setFreeCenterTab('overview');
        return;
      }
      if (view && view.startsWith('free:')) {
        const sub = view.slice(5) as WaCenterTab;
        setCurrentSubView(null);
        setSupportOpen(false);
        setChannel('whatsapp-free');
        setFreeCenterTab(FREE_CENTER_TABS.includes(sub) ? sub : 'overview');
        return;
      }
      if (view && PAID_WA_VIEWS.includes(view as WhatsAppSubView)) {
        setSupportOpen(false);
        setChannel('whatsapp-paid');
        setCurrentSubView(view as WhatsAppSubView);
      }
    };
    const handleSubViewChange = (e: CustomEvent<string>) => {
      applyView(e.detail);
    };

    window.addEventListener('unityteck-whatsapp-view' as any, handleSubViewChange);
    try {
      const saved = sessionStorage.getItem('unityteck-whatsapp-view');
      if (saved) {
        applyView(saved);
        sessionStorage.removeItem('unityteck-whatsapp-view');
      }
    } catch {
      /* storage may be unavailable */
    }
    return () => {
      window.removeEventListener('unityteck-whatsapp-view' as any, handleSubViewChange);
    };
  }, []);

  const handleNavigate = (view: string, initialData?: any) => {
    setNavContextData(initialData || null);
    if (PAID_WA_VIEWS.includes(view as WhatsAppSubView)) {
      setSupportOpen(false);
      setChannel('whatsapp-paid');
      setCurrentSubView(view as WhatsAppSubView);
    }
  };

  const openSupportReply = () => {
    setNavContextData(null);
    setCurrentSubView(null);
    setChannel(null);
    setSupportOpen(true);
  };

  const openChannel = (next: CommChannel) => {
    setSupportOpen(false);
    setNavContextData(null);
    setCurrentSubView(null);
    if (next === 'email' && onNavigateTab) {
      setChannel(null);
      window.dispatchEvent(new Event('unityteck-email-open-hub'));
      onNavigateTab('email');
      return;
    }
    if (next === 'live-chat' && onNavigateTab) {
      setChannel(null);
      onNavigateTab('live-chat');
      return;
    }
    if (next === 'email-center' && onNavigateTab) {
      setChannel(null);
      onNavigateTab('email-center');
      return;
    }
    if (next === 'sms' && onNavigateTab) {
      setChannel(null);
      onNavigateTab('sms');
      return;
    }
    if (next === 'whatsapp-free') {
      setFreeCenterTab('overview');
    }
    setChannel(next);
  };

  const headerButton = (
    <button
      type="button"
      onClick={openSupportReply}
      className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
    >
      <Headphones className="w-4 h-4" />
      <span>{isAr ? 'مولد صياغة رد العملاء' : 'Customer reply composer'}</span>
    </button>
  );

  return (
    <div
      className="u-page w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto min-w-0"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {headerActionsHost
        ? createPortal(
            <div className="flex items-center w-full min-w-0 justify-end" dir={isAr ? 'rtl' : 'ltr'}>
              {headerButton}
            </div>,
            headerActionsHost,
          )
        : null}

      {supportOpen ? (
        <StoreAiSupportReply onBack={requestCloseWaInner} />
      ) : channel === 'calling' && currentSubView === null ? (
        <StoreAiVoiceCalling onBack={requestCloseWaInner} />
      ) : channel === 'whatsapp-free' && currentSubView === null ? (
        <WhatsAppCenterShell initialTab={freeCenterTab} onBack={requestCloseWaInner} />
      ) : channel === 'sms' && currentSubView === null ? (
        <SmsCenterShell onBack={requestCloseWaInner} />
      ) : channel === 'email-center' && currentSubView === null ? (
        <EmailCenterShell onBack={requestCloseWaInner} />
      ) : currentSubView !== null ? (
        <div className="wac-shell space-y-3">
          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => requestCloseWaInner()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs hover:border-teal-500/45"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
              {isAr ? 'أدوات واتساب الأعمال السحابي' : 'WhatsApp Cloud API tools'}
            </button>

            <div
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-extrabold"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <BadgeCheck className="w-4 h-4 text-teal-600" />
              <span>{isAr ? 'واتساب الأعمال السحابي الرسمي' : 'WhatsApp Cloud API'}</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold">
                {isAr ? 'مدفوع' : 'Paid'}
              </span>
            </div>
          </div>

          <div className="wac-card">
            <div className="wac-scroll-tabs" role="tablist">
              {(
                [
                  { id: 'center', icon: Inbox, label: isAr ? 'مركز الرسائل' : 'Message Center' },
                  { id: 'orders', icon: ShoppingCart, label: isAr ? 'رسائل الطلبات' : 'Order Messaging' },
                  { id: 'compose', icon: PenSquare, label: isAr ? 'إنشاء رسالة' : 'Compose' },
                  { id: 'templates', icon: LayoutTemplate, label: isAr ? 'القوالب' : 'Templates' },
                  { id: 'automations', icon: Zap, label: isAr ? 'الأتمتة' : 'Automations' },
                  { id: 'auto-reply', icon: Bot, label: isAr ? 'الرد التلقائي' : 'Auto Reply' },
                  { id: 'campaigns', icon: Megaphone, label: isAr ? 'الحملات' : 'Campaigns' },
                  { id: 'contacts', icon: ContactRound, label: isAr ? 'جهات الاتصال' : 'Contacts' },
                  { id: 'settings', icon: Settings, label: isAr ? 'الإعدادات' : 'Settings' },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = currentSubView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-active={active ? 'true' : 'false'}
                    onClick={() => handleNavigate(tab.id)}
                    className="wac-tab-btn"
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : channel === null ? (
        <div className={HUB_GRID}>
          <PortalHubCard
            icon={Mail}
            title={isAr ? 'مركز البريد الإلكتروني' : 'Email Center'}
            description={
              isAr
                ? 'رسائل الطلبات، رسائل العملاء، الحملات، القوالب، الأتمتة، التقارير، وتوثيق النطاق.'
                : 'Order emails, customer emails, campaigns, templates, automations, reports & DNS.'
            }
            onClick={() => openChannel('email-center')}
            isAr={isAr}
          />
          <PortalHubCard icon={Mail} title={isAr ? 'وكيل البريد والجدول' : 'Email Agent'} onClick={() => openChannel('email')} isAr={isAr} />
          <PortalHubCard
            icon={Smartphone}
            title={isAr ? 'مركز الرسائل النصية' : 'SMS Center'}
            description={
              isAr
                ? 'إشعارات الطلبات ورسائل العملاء والحملات والقوالب والمحفظة والتقارير.'
                : 'Order notifications, customer SMS, campaigns, templates, wallet & reports.'
            }
            onClick={() => openChannel('sms')}
            isAr={isAr}
          />
          <PortalHubCard
            icon={MessageCircle}
            title={isAr ? 'مركز واتساب المجاني' : 'WhatsApp Center (Free)'}
            badge={isAr ? 'مجاني' : 'Free'}
            description={
              isAr
                ? 'روابط واتساب الرسمية — تجهيز الرسائل، القوالب، رموز الاستجابة السريعة، والمتابعات.'
                : 'Official wa.me links — prepare messages, templates, QR codes & follow-ups.'
            }
            onClick={() => openChannel('whatsapp-free')}
            isAr={isAr}
          />
          <PortalHubCard
            icon={BadgeCheck}
            title={isAr ? 'واتساب الأعمال السحابي الرسمي' : 'WhatsApp Cloud API'}
            badge={isAr ? 'مدفوع' : 'Paid'}
            description={
              isAr
                ? 'الربط السحابي الرسمي لواتساب الأعمال — مركز الرسائل، الأتمتة، الحملات، والرد التلقائي.'
                : 'Official Meta Cloud API — inbox, automations, campaigns & auto-reply.'
            }
            onClick={() => openChannel('whatsapp-paid')}
            isAr={isAr}
          />
          <PortalHubCard icon={MessagesSquare} title={isAr ? 'المحادثة المباشرة' : 'Live chat'} onClick={() => openChannel('live-chat')} isAr={isAr} />
          <PortalHubCard icon={PhoneCall} title={isAr ? 'الاتصال بالذكاء الاصطناعي' : 'AI calling'} badge={isAr ? 'قريبًا' : 'Soon'} soon isAr={isAr} />
          <PortalHubCard icon={Bell} title={isAr ? 'إشعارات داخل التطبيق' : 'In-app notifications'} badge={isAr ? 'قريبًا' : 'Soon'} soon isAr={isAr} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => requestCloseWaInner()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
              {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
            </button>
            {channel === 'whatsapp-paid' ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-extrabold" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                <BadgeCheck className="w-4 h-4 text-teal-600" />
                <span>{isAr ? 'واتساب الأعمال السحابي الرسمي' : 'WhatsApp Cloud API'}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold">
                  {isAr ? 'مدفوع · ربط سحابي' : 'Paid · Cloud API'}
                </span>
              </div>
            ) : null}
          </div>
          <div className={HUB_GRID}>
            {channel === 'whatsapp-paid' ? (
              <>
                <PortalHubCard icon={Inbox} title={isAr ? 'مركز الرسائل' : 'Message Center'} description={isAr ? 'عرض المحادثات وحالة التسليم لهذا المتجر.' : 'Inbox, delivery status and conversations for this store.'} onClick={() => handleNavigate('center')} isAr={isAr} />
                <PortalHubCard icon={ShoppingCart} title={isAr ? 'رسائل الطلبات' : 'Order Messaging'} description={isAr ? 'إدارة الطلبات وإرسال رسائل واتساب جاهزة للعملاء.' : 'Manage orders and send ready WhatsApp messages to customers.'} onClick={() => handleNavigate('orders')} isAr={isAr} />
                <PortalHubCard icon={PenSquare} title={isAr ? 'إنشاء رسالة' : 'Compose Message'} description={isAr ? 'كتابة وإرسال رسالة واتساب للعملاء.' : 'Write and send a WhatsApp message to customers.'} onClick={() => handleNavigate('compose')} isAr={isAr} />
                <PortalHubCard icon={LayoutTemplate} title={isAr ? 'القوالب' : 'Templates'} description={isAr ? 'قوالب الرسائل المعتمدة لهذا المتجر.' : 'Approved message templates for this store.'} onClick={() => handleNavigate('templates')} isAr={isAr} />
                <PortalHubCard icon={Zap} title={isAr ? 'الأتمتة' : 'Automations'} description={isAr ? 'ردود وقواعد تلقائية حسب أحداث المتجر.' : 'Auto replies and rules tied to store events.'} onClick={() => handleNavigate('automations')} isAr={isAr} />
                <PortalHubCard icon={Bot} title={isAr ? 'الرد التلقائي على الأرقام' : 'Auto Reply & Real Numbers'} description={isAr ? 'الرد الآلي على الأرقام الحقيقية ومساعد الذكاء الاصطناعي.' : 'Real-time auto reply and Gemini AI smart customer care.'} onClick={() => handleNavigate('auto-reply')} isAr={isAr} />
                <PortalHubCard icon={Megaphone} title={isAr ? 'الحملات' : 'Campaigns'} description={isAr ? 'بث حملات واتساب وجدولة الإرسال.' : 'Broadcast WhatsApp campaigns and schedule sends.'} onClick={() => handleNavigate('campaigns')} isAr={isAr} />
                <PortalHubCard icon={ContactRound} title={isAr ? 'جهات الاتصال والشرائح' : 'Contacts & Segments'} description={isAr ? 'قوائم العملاء والشرائح لهذا المتجر.' : 'Customer lists and segments for this store.'} onClick={() => handleNavigate('contacts')} isAr={isAr} />
                <PortalHubCard icon={Settings} title={isAr ? 'الإعدادات' : 'Settings'} description={isAr ? 'ربط واتساب وسجلات الإرسال لهذا المتجر.' : 'WhatsApp connection and send logs for this store.'} onClick={() => handleNavigate('settings')} isAr={isAr} />
              </>
            ) : null}
            {channel === 'sms' && onNavigateTab ? (
              <PortalHubCard icon={Smartphone} title={isAr ? 'الرسائل النصية · قريباً' : 'Text messages · Soon'} description={isAr ? 'هذه القناة غير متاحة بعد لهذا المتجر.' : 'This channel is not available for this store yet.'} onClick={() => onNavigateTab('sms')} isAr={isAr} />
            ) : null}
            {channel === 'in-app' && onNavigateTab ? (
              <PortalHubCard icon={Bell} title={isAr ? 'إشعارات داخل التطبيق · قريباً' : 'In-app notifications · Soon'} description={isAr ? 'هذه القناة غير متاحة بعد لهذا المتجر.' : 'This channel is not available for this store yet.'} onClick={() => onNavigateTab('in-app-notifications')} isAr={isAr} />
            ) : null}
          </div>
        </div>
      )}

      {currentSubView === 'center' && (
        <WhatsAppMessageCenter onNavigateSubView={handleNavigate} />
      )}

      {currentSubView === 'orders' && (
        <WhatsAppPaidOrderMessaging onNavigateSubView={handleNavigate} />
      )}

      {(currentSubView === 'compose' || currentSubView === 'templates') && (
        <WhatsAppComposeTemplates
          initialTab={currentSubView === 'templates' ? 'templates' : 'compose'}
          initialData={navContextData}
          onNavigateSubView={handleNavigate}
        />
      )}

      {currentSubView === 'contacts' && (
        <WhatsAppContactsSegments onNavigateSubView={handleNavigate} />
      )}

      {currentSubView === 'settings' && (
        <WhatsAppSettingsLogs onNavigateSubView={handleNavigate} />
      )}

      {currentSubView === 'automations' && (
        <WhatsAppAutomations onNavigateSubView={handleNavigate} />
      )}

      {currentSubView === 'auto-reply' && (
        <WhatsAppAutoReply onNavigateSubView={handleNavigate} />
      )}

      {currentSubView === 'campaigns' && (
        <WhatsAppCampaigns onNavigateSubView={handleNavigate} />
      )}
    </div>
  );
};
