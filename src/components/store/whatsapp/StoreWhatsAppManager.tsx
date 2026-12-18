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
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useAdminInnerLayer } from '../../../hooks/useAdminInnerLayer';
import { PortalHubCard } from '../../common/PortalHubCard';
import { WhatsAppMessageCenter } from './WhatsAppMessageCenter';
import { WhatsAppComposeTemplates } from './WhatsAppComposeTemplates';
import { WhatsAppContactsSegments } from './WhatsAppContactsSegments';
import { WhatsAppSettingsLogs } from './WhatsAppSettingsLogs';
import { WhatsAppAutomations } from './WhatsAppAutomations';
import { WhatsAppCampaigns } from './WhatsAppCampaigns';
import { WhatsAppAutoReply } from './WhatsAppAutoReply';
import { Bot } from 'lucide-react';
import { StoreAiSupportReply } from '../StoreAiSupportReply';
import { StoreAiVoiceCalling } from '../StoreAiVoiceCalling';

type CommChannel = 'email' | 'sms' | 'whatsapp' | 'live-chat' | 'calling' | 'in-app';

/** Equal card grid — same columns for every hub section (no uneven rows). */
const HUB_GRID =
  'u-equal-sections grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 w-full';

export type WhatsAppSubView =
  | 'center'
  | 'compose'
  | 'templates'
  | 'automations'
  | 'auto-reply'
  | 'campaigns'
  | 'contacts'
  | 'settings';

const WA_VIEWS: WhatsAppSubView[] = [
  'center',
  'compose',
  'templates',
  'automations',
  'auto-reply',
  'campaigns',
  'contacts',
  'settings',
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

  // null = hub cards only (same pattern as Social Publishing)
  const [currentSubView, setCurrentSubView] = useState<WhatsAppSubView | null>(initialSubView);
  const [navContextData, setNavContextData] = useState<any>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [channel, setChannel] = useState<CommChannel | null>(initialSubView ? 'whatsapp' : null);
  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-whatsapp-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });

  const backToHub = useCallback(() => {
    if (currentSubView !== null) {
      setNavContextData(null);
      setCurrentSubView(null);
      setChannel('whatsapp');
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
      if (view && WA_VIEWS.includes(view as WhatsAppSubView)) {
        setSupportOpen(false);
        setChannel('whatsapp');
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
    if (WA_VIEWS.includes(view as WhatsAppSubView)) {
      setSupportOpen(false);
      setChannel('whatsapp');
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
      ) : currentSubView !== null ? (
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => requestCloseWaInner()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
            {isAr ? 'أدوات واتساب' : 'WhatsApp tools'}
          </button>
        </div>
      ) : channel === null ? (
        <div className={HUB_GRID}>
          <PortalHubCard icon={Mail} title={isAr ? 'البريد الإلكتروني' : 'Email'} onClick={() => openChannel('email')} isAr={isAr} />
          <PortalHubCard icon={Smartphone} title={isAr ? 'الرسائل النصية' : 'Text messages'} badge={isAr ? 'قريبًا' : 'Soon'} soon isAr={isAr} />
          <PortalHubCard icon={MessageCircle} title={isAr ? 'واتساب' : 'WhatsApp'} onClick={() => openChannel('whatsapp')} isAr={isAr} />
          <PortalHubCard icon={MessagesSquare} title={isAr ? 'المحادثة المباشرة' : 'Live chat'} onClick={() => openChannel('live-chat')} isAr={isAr} />
          <PortalHubCard icon={PhoneCall} title={isAr ? 'الاتصال بالذكاء الاصطناعي' : 'AI calling'} badge={isAr ? 'قريبًا' : 'Soon'} soon isAr={isAr} />
          <PortalHubCard icon={Bell} title={isAr ? 'إشعارات داخل التطبيق' : 'In-app notifications'} badge={isAr ? 'قريبًا' : 'Soon'} soon isAr={isAr} />
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => requestCloseWaInner()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
            {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
          </button>
          <div className={HUB_GRID}>
            {channel === 'whatsapp' ? (
              <>
                <PortalHubCard icon={Inbox} title={isAr ? 'مركز الرسائل' : 'Message Center'} description={isAr ? 'عرض المحادثات وحالة التسليم لهذا المتجر.' : 'Inbox, delivery status and conversations for this store.'} onClick={() => handleNavigate('center')} isAr={isAr} />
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
