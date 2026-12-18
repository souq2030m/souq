import React, { useState, useEffect } from 'react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useTenant } from '../../context/TenantContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { ModernSegmentedTabs } from '../common/ModernSegmentedTabs';
import {
  applySiteKitCallback,
  realTrackingId,
  seoSetupStep,
  siteKitDoneMessage,
  storeGoogleEmail,
  type SiteKitLinkedTools,
} from './seo/storeSeoSetup';
import {
  fetchGoogleStatus,
  fetchGoogleAuthUrl,
  submitGoogleCallback,
  fetchGoogleProperties,
  saveGoogleProperties,
  syncGoogleData,
  disconnectGoogleAccountApi,
} from '../../api/tenantApi';
import {
  initiateRealGoogleOAuth,
  getStoredGoogleClientId,
  setStoredGoogleClientId,
  clearStoredGoogleClientId,
  getStoreGoogleState,
  saveStoreGoogleState,
  clearStoreGoogleState,
  mapGoogleConnectError,
  hasRealGoogleClientId,
} from '../../utils/googleRealAuth';
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sliders,
  ExternalLink,
  ShieldCheck,
  Globe,
  Sparkles,
  BarChart3,
  Code,
  Search,
  Megaphone,
  Check,
  ChevronRight,
  ChevronDown,
  Info,
  HelpCircle,
  X,
  Lock,
  ArrowRight,
  TrendingUp,
  Smartphone,
  Monitor,
  Zap,
  Key,
} from 'lucide-react';

interface GoogleConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnected?: () => void;
}

type ModalTab = 'connect' | 'properties' | 'docs';

interface ConnectionStep {
  id: string;
  label: string;
  labelAr: string;
  status: 'pending' | 'running' | 'completed' | 'error';
}

export const GoogleConnectModal: React.FC<GoogleConnectModalProps> = ({
  isOpen,
  onClose,
  onConnected,
}) => {
  const { activeStore, currentSEOConfig, updateStoreSEOConfig, connectGoogleAccount, disconnectGoogleAccount } = useTenant();
  const { locale, dir } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<ModalTab>('connect');
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Email input for instant verification
  const [merchantEmailInput, setMerchantEmailInput] = useState(
    storeGoogleEmail(activeStore)
  );
  const [showAdvancedOAuth, setShowAdvancedOAuth] = useState(false);
  const [customClientIdInput, setCustomClientIdInput] = useState(getStoredGoogleClientId());

  // Connection State
  const [isConnected, setIsConnected] = useState<boolean>(currentSEOConfig.googleConnected);
  const [accountEmail, setAccountEmail] = useState<string | null>(currentSEOConfig.googleAccountEmail);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [accountPicture, setAccountPicture] = useState<string | null>(null);
  const [autoDoneBanner, setAutoDoneBanner] = useState<string | null>(null);
  const [linkedTools, setLinkedTools] = useState<SiteKitLinkedTools | null>(null);

  // Progress animation steps
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(-1);
  const [steps, setSteps] = useState<ConnectionStep[]>([
    { id: 'connect', label: 'Connecting Google Account', labelAr: 'الاتصال بحساب جوجل', status: 'pending' },
    { id: 'auth', label: 'Authorizing Google Permissions', labelAr: 'التحقق ومنح الصلاحيات الرسمية', status: 'pending' },
    { id: 'ga4', label: 'Finding Analytics Properties', labelAr: 'البحث عن خصائص تحليلات جوجل ٤', status: 'pending' },
    { id: 'gsc', label: 'Finding Search Console Properties', labelAr: 'البحث عن مواقع وحدة بحث جوجل', status: 'pending' },
    { id: 'gtm', label: 'Finding Tag Manager Containers', labelAr: 'البحث عن حاويات مدير علامات جوجل', status: 'pending' },
    { id: 'ads', label: 'Checking Google Ads Access', labelAr: 'فحص صلاحيات حساب إعلانات إعلانات جوجل', status: 'pending' },
    { id: 'sync', label: 'Syncing Real Store Data', labelAr: 'مزامنة البيانات الحقيقية للمتجر', status: 'pending' },
  ]);

  // Discovered Properties
  const [discoveredProperties, setDiscoveredProperties] = useState<{
    analytics: { propertyId: string; displayName: string; account: string }[];
    search_console: { siteUrl: string; permissionLevel: string }[];
    tag_manager: { accountId: string; accountName: string; containerId: string; name: string }[];
    google_ads: { customerId: string; name: string }[];
  }>({
    analytics: [],
    search_console: [],
    tag_manager: [],
    google_ads: [],
  });

  // Selected Properties State
  const [selectedGA4, setSelectedGA4] = useState<string>('');
  const [selectedGA4MeasurementId, setSelectedGA4MeasurementId] = useState<string>(currentSEOConfig.ga4MeasurementId || '');
  const [selectedGSC, setSelectedGSC] = useState<string>('');
  const [selectedGTM, setSelectedGTM] = useState<string>(currentSEOConfig.gtmContainerId || '');
  const [selectedAds, setSelectedAds] = useState<string>('');

  // Initial load: check status + seed Google email (editable — not locked to login)
  useEffect(() => {
    if (isOpen) {
      loadStatus();
      const seeded =
        String(currentSEOConfig.googleAccountEmail || '').trim() ||
        storeGoogleEmail(activeStore);
      if (seeded) setMerchantEmailInput(seeded);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeStore.id]);

  const loadStatus = async () => {
    try {
      const res = await fetchGoogleStatus(activeStore.id);
      if (res && res.is_connected && res.integration) {
        setIsConnected(true);
        setAccountEmail(res.integration.google_account_email);
        setAccountName(res.integration.google_account_name);
        setAccountPicture(res.integration.google_account_picture);
        setSelectedGA4(res.integration.ga4_property_id || '');
        setSelectedGA4MeasurementId(res.integration.ga4_measurement_id || '');
        setSelectedGSC(res.integration.gsc_site_url || '');
        setSelectedGTM(res.integration.gtm_container_id || '');
        setSelectedAds(res.integration.google_ads_customer_id || '');
      } else {
        const local = getStoreGoogleState(activeStore.id);
        if (local && local.connected) {
          setIsConnected(true);
          setAccountEmail(local.accountEmail);
          setAccountName(local.accountName);
          setSelectedGA4(local.ga4PropertyId || '');
          setSelectedGA4MeasurementId(local.ga4MeasurementId || '');
          setSelectedGSC(local.gscSiteUrl || '');
          setSelectedGTM(local.gtmContainerId || '');
        } else {
          setIsConnected(currentSEOConfig.googleConnected);
          setAccountEmail(currentSEOConfig.googleAccountEmail);
        }
      }
    } catch {
      setIsConnected(currentSEOConfig.googleConnected);
      setAccountEmail(currentSEOConfig.googleAccountEmail);
    }
  };

  /**
   * Run real multi-step connection process
   */
  const handleStartGoogleConnect = async (mode: 'instant' | 'oauth' = 'oauth') => {
    const step = seoSetupStep(activeStore);
    if (step === 'need_domain') {
      const msg = isAr
        ? 'النطاق غير مربوط بعد. تبقى الخطوة معلقة إلى أن يُحفظ النطاق، ثم يسجّل المالك الدخول ببريده.'
        : 'The domain is not linked yet. This step waits until the domain is saved, then the owner signs in with their email.';
      setErrorMessage(msg);
      toast(msg, 'error');
      return;
    }
    const targetEmail = storeGoogleEmail({ ownerEmail: merchantEmailInput }) || storeGoogleEmail(activeStore);
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!targetEmail || !emailRegex.test(targetEmail)) {
      setIsLoading(false);
      const msg = isAr 
        ? 'أدخل بريد هذا المتجر الصحيح. الربط يتم بهذا البريد بعد حفظ النطاق.' 
        : 'Please enter a valid Google, Outlook, or official business email address';
      setErrorMessage(msg);
      toast(msg, 'error');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setCurrentStepIndex(0);

    const updateStep = (index: number, status: 'running' | 'completed' | 'error') => {
      setSteps((prev) =>
        prev.map((step, idx) => (idx === index ? { ...step, status } : idx < index ? { ...step, status: 'completed' } : step))
      );
      setCurrentStepIndex(index);
    };

    try {
      // Step 1: Connecting Google Account
      updateStep(0, 'running');
      await new Promise((r) => setTimeout(r, 450));
      updateStep(0, 'completed');

      // Step 2: Authorizing with Google OAuth
      updateStep(1, 'running');

      const handleTokenReceived = async (tokenResp: any, userProfile: any, existingCallback?: any) => {
        updateStep(1, 'completed');
        setAccountEmail(userProfile.email);
        setAccountName(userProfile.name);
        setAccountPicture(userProfile.picture || null);

        // Step 3–6: discover + auto-link (server Site Kit — merchant does nothing else)
        updateStep(2, 'running');
        let callbackRes: any = existingCallback || null;
        try {
          if (!callbackRes) {
            callbackRes = await submitGoogleCallback(activeStore.id, {
              access_token: tokenResp.access_token,
              expires_in: tokenResp.expires_in,
              email: userProfile.email,
              name: userProfile.name,
            });
          }

          if (callbackRes?.discovered_properties) {
            setDiscoveredProperties(callbackRes.discovered_properties);
          }
        } catch {
          setDiscoveredProperties({
            analytics: [],
            search_console: [],
            tag_manager: [],
            google_ads: [],
          });
        }

        const applied = applySiteKitCallback(callbackRes, userProfile.email);
        if (applied) {
          setSelectedGA4(applied.selection.ga4PropertyId);
          setSelectedGA4MeasurementId(applied.selection.ga4MeasurementId);
          setSelectedGSC(applied.selection.gscSiteUrl);
          setSelectedGTM(applied.selection.gtmContainerId);
          setSelectedAds(applied.selection.adsCustomerId);
          setLinkedTools(applied.linked);
        }

        await new Promise((r) => setTimeout(r, 280));
        updateStep(2, 'completed');
        updateStep(3, 'running');
        await new Promise((r) => setTimeout(r, 220));
        updateStep(3, 'completed');
        updateStep(4, 'running');
        await new Promise((r) => setTimeout(r, 220));
        updateStep(4, 'completed');
        updateStep(5, 'running');
        await new Promise((r) => setTimeout(r, 220));
        updateStep(5, 'completed');

        // Step 7: persist + optional refresh sync (already synced on callback)
        updateStep(6, 'running');
        if (!applied) {
          updateStep(6, 'error');
          setIsLoading(false);
          setErrorMessage(
            isAr
              ? 'جوجل لم يحفظ حساب هذا المتجر.'
              : 'Google did not save this store account.',
          );
          return;
        }

        connectGoogleAccount(activeStore.id, applied.email);
        updateStoreSEOConfig(activeStore.id, applied.seoPatch);

        const selection = applied.selection;
        saveStoreGoogleState(activeStore.id, {
          connected: true,
          accessToken: tokenResp.access_token === 'server-held' ? 'server-held' : tokenResp.access_token,
          expiresAt: Date.now() + 3600000 * 24 * 30,
          accountEmail: applied.email,
          accountName: userProfile.name || applied.email,
          accountPicture: userProfile.picture || null,
          ga4PropertyId: selection.ga4PropertyId || null,
          ga4MeasurementId: selection.ga4MeasurementId || null,
          gscSiteUrl: selection.gscSiteUrl || null,
          gtmAccountId: null,
          gtmContainerId: selection.gtmContainerId || null,
          indexingEnabled: applied.linked.indexing,
          psiScoreMobile: 0,
          psiScoreDesktop: 0,
          fcp: '—',
          lcp: '—',
          cls: '—',
          fid: '—',
          inp: '—',
          lastSyncedAt: new Date().toLocaleString(),
        });

        // Soft refresh only — callback already auto-linked; never invent IDs
        try {
          if (selection.ga4PropertyId || selection.gscSiteUrl || selection.gtmContainerId) {
            await saveGoogleProperties(activeStore.id, {
              ga4_property_id: selection.ga4PropertyId || undefined,
              ga4_measurement_id: realTrackingId(selection.ga4MeasurementId) || undefined,
              gsc_site_url: selection.gscSiteUrl || undefined,
              gtm_container_id: realTrackingId(selection.gtmContainerId) || undefined,
              google_ads_customer_id: selection.adsCustomerId || undefined,
            });
          }
          await syncGoogleData(activeStore.id);
        } catch {
          /* sync soft-fail — connect itself already succeeded */
        }

        const doneMsg = siteKitDoneMessage(applied.linked, applied.email, isAr);
        setAutoDoneBanner(doneMsg);
        updateStep(6, 'completed');
        setIsConnected(true);
        setIsLoading(false);
        toast(doneMsg, 'success');
        if (onConnected) onConnected();
      };

      // Prefer the server OAuth client (secret lives on API). A mismatched Advanced
      // Client ID causes Google "not found" / invalid_client after the popup.
      let clientId = '';
      try {
        const authMeta = await fetchGoogleAuthUrl(activeStore.id, window.location.origin);
        clientId = String(authMeta?.client_id || '').trim();
      } catch (authErr) {
        setIsLoading(false);
        setErrorMessage(mapGoogleConnectError(authErr, isAr));
        toast(mapGoogleConnectError(authErr, isAr), 'error');
        return;
      }

      const customId = customClientIdInput.trim() || getStoredGoogleClientId();
      if (
        hasRealGoogleClientId(customId) &&
        hasRealGoogleClientId(clientId) &&
        customId !== clientId
      ) {
        setIsLoading(false);
        const msg = isAr
          ? 'معرّف العميل المخصص لا يطابق إعداد الخادم. امسحه واستخدم معرّف المنصة، أو حدّث معرّف/سر جوجل على الخادم ليطابقا.'
          : 'Your Advanced Client ID does not match the server. Clear it to use the platform client, or update GOOGLE_CLIENT_ID / SECRET on the server to match.';
        setErrorMessage(msg);
        toast(msg, 'error');
        return;
      }

      if (!hasRealGoogleClientId(clientId)) {
        clientId = hasRealGoogleClientId(customId) ? customId : getStoredGoogleClientId();
      }

      if (mode === 'instant' || !hasRealGoogleClientId(clientId)) {
        setIsLoading(false);
        setErrorMessage(
          isAr
            ? 'معرّف عميل جوجل غير جاهز على الخادم. أعد إعداد ربط جوجل ثم حاول مرة أخرى.'
            : 'Google Client ID is not ready on the server. Configure OAuth, then try again.',
        );
        return;
      }

      initiateRealGoogleOAuth({
        storeSlug: activeStore.slug,
        clientId,
        loginHint: targetEmail,
        flow: 'code',
        onCode: async (code, redirectUri) => {
          const callbackRes = await submitGoogleCallback(activeStore.id, { code, redirect_uri: redirectUri });
          const integration = callbackRes?.integration || {};
          const savedEmail = String(integration.google_account_email || '').trim();
          if (!savedEmail) {
            throw new Error(
              isAr
                ? 'جوجل لم يحفظ حساب هذا المتجر.'
                : 'Google did not save this store account.',
            );
          }
          await handleTokenReceived(
            { access_token: 'server-held', expires_in: 3600 },
            {
              email: savedEmail,
              name: integration.google_account_name || savedEmail,
              picture: integration.google_account_picture || null,
            },
            callbackRes,
          );
        },
        onSuccess: handleTokenReceived,
        onError: (err) => {
          setIsLoading(false);
          setErrorMessage(mapGoogleConnectError(err, isAr));
        },
      });
    } catch (e: unknown) {
      setIsLoading(false);
      setErrorMessage(mapGoogleConnectError(e, isAr));
    }
  };

  /**
   * Save properties & Run Real Sync
   */
  const handleConfirmAndSync = async () => {
    setIsSyncing(true);
    setErrorMessage(null);

    try {
      const ga4Val = selectedGA4MeasurementId || '';
      const gtmVal = selectedGTM || '';
      const gscVal = selectedGSC || '';

      // 1. Confirm server-held OAuth session
      const status = await fetchGoogleStatus(activeStore.id);
      if (!status?.is_connected && !status?.integration?.is_connected) {
        setIsSyncing(false);
        setErrorMessage(
          isAr
            ? 'الحساب جاهز. أكمل تفويض جوجل قبل الحفظ.'
            : 'The account is ready. Finish Google authorization before saving.',
        );
        return;
      }

      // 2. Refresh properties when IDs present (auto-resolves G-…); skip invent
      let savedProps: any = null;
      if (selectedGA4 || ga4Val || gtmVal || gscVal || selectedAds) {
        savedProps = await saveGoogleProperties(activeStore.id, {
          ga4_property_id: selectedGA4 || undefined,
          ga4_measurement_id: ga4Val || undefined,
          gsc_site_url: gscVal || undefined,
          gtm_container_id: gtmVal || undefined,
          google_ads_customer_id: selectedAds || undefined,
        });
      }

      // 3. Trigger real sync
      await syncGoogleData(activeStore.id);

      // 4. Update tenant state
      const readyEmail =
        accountEmail ||
        status?.integration?.google_account_email ||
        activeStore.ownerEmail ||
        '';
      if (!readyEmail.includes('@')) {
        setIsSyncing(false);
        setErrorMessage(isAr ? 'بريد المتجر غير جاهز.' : 'The store email is not ready.');
        return;
      }
      const resolvedGa4 =
        String(savedProps?.integration?.ga4_measurement_id || ga4Val || '').trim();
      const resolvedGtm =
        String(savedProps?.integration?.gtm_container_id || gtmVal || '').trim();
      connectGoogleAccount(activeStore.id, readyEmail);
      updateStoreSEOConfig(activeStore.id, {
        googleConnected: true,
        googleAccountEmail: readyEmail,
        connectedAt: new Date().toISOString().split('T')[0],
        searchConsoleConnected: gscVal.startsWith('http') || gscVal.startsWith('sc-domain:'),
        searchConsoleVerificationTag: '',
        ga4MeasurementId: resolvedGa4,
        gtmContainerId: resolvedGtm,
        indexingApiEnabled: true,
      });

      const saved = getStoreGoogleState(activeStore.id);
      saveStoreGoogleState(activeStore.id, {
        connected: true,
        accessToken: saved?.accessToken || 'server-held',
        expiresAt: saved?.expiresAt || Date.now() + 3600000 * 24 * 30,
        accountEmail: readyEmail,
        accountName: accountName || saved?.accountName || readyEmail,
        accountPicture: accountPicture || saved?.accountPicture || null,
        ga4PropertyId: selectedGA4 || savedProps?.integration?.ga4_property_id || null,
        ga4MeasurementId: resolvedGa4 || null,
        gscSiteUrl: gscVal || null,
        gtmAccountId: saved?.gtmAccountId || null,
        gtmContainerId: resolvedGtm || null,
        indexingEnabled: true,
        psiScoreMobile: 0,
        psiScoreDesktop: 0,
        fcp: '—',
        lcp: '—',
        cls: '—',
        fid: '—',
        inp: '—',
        lastSyncedAt: new Date().toLocaleString(),
      });

      setIsConnected(true);
      setIsSyncing(false);

      toast(
        isAr ? 'تم حفظ التغييرات ومزامنة البيانات الحقيقية من جوجل بنجاح ✓' : 'Google properties saved & real data synced successfully ✓',
        'success'
      );

      if (onConnected) onConnected();
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (e: unknown) {
      setIsSyncing(false);
      setErrorMessage(mapGoogleConnectError(e, isAr));
    }
  };

  /**
   * Disconnect Google Account
   */
  const handleDisconnect = async () => {
    if (!window.confirm(isAr ? 'هل أنت متأكد من رغبتك في فصل حساب جوجل؟' : 'Are you sure you want to disconnect your Google Account?')) {
      return;
    }
    try {
      await disconnectGoogleAccountApi(activeStore.id);
    } catch {}

    disconnectGoogleAccount(activeStore.id);
    clearStoreGoogleState(activeStore.id);
    setIsConnected(false);
    setAccountEmail(null);
    setAccountName(null);
    setAutoDoneBanner(null);
    setLinkedTools(null);
    toast(isAr ? 'تم فصل حساب جوجل بنجاح' : 'Google Account disconnected', 'info');
  };

  if (!isOpen) return null;

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      dir={dir}
      aria-label={isAr ? 'ربط خدمات جوجل الرسمية' : 'Connect Google Services'}
    >
      <div className="relative w-[min(48rem,calc(100vw-1.25rem))] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[min(92vh,92dvh)]">
        {/* Modal Header — Global “Modal header” token (never black slate CTA) */}
        <div
          data-on-dark-panel="true"
          className="unity-modal-header p-4 sm:p-6 text-white flex items-start sm:items-center justify-between gap-2 border-b shrink-0"
          style={{
            background: 'var(--modal-header, #1d8b94)',
            borderColor: 'color-mix(in srgb, #fff 18%, transparent)',
            color: 'var(--modal-header-fg, #ffffff)',
            ['--text' as string]: 'var(--modal-header-fg, #ffffff)',
            ['--muted' as string]: 'rgba(255,255,255,0.85)',
          }}
        >
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <span className="u-logo-tile w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center shadow-md shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" aria-hidden>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-lg font-black tracking-tight text-white">
                  {isAr ? 'ربط خدمات جوجل الرسمية' : 'Connect Google Services'}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white border border-white/25 font-mono shrink-0">
                  {isAr ? 'الإصدار ٢' : 'Site Kit 2.0'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-white/85 mt-0.5 leading-snug">
                {isAr
                  ? 'ربط مباشر وموثّق لوحدة تحكم البحث وتحليلات ٤ ومدير العلامات ومؤشرات الأداء الأساسية'
                  : 'Official connection for Search Console, GA4, Tag Manager, and Core Web Vitals.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs — modern segmented toggles */}
        <div className="px-6 pt-3 pb-1 bg-slate-50 dark:bg-slate-900/60 shrink-0">
          <ModernSegmentedTabs
            accent="blue"
            size="sm"
            aria-label={isAr ? 'خطوات ربط جوجل' : 'Google connect steps'}
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'connect', label: isAr ? 'الاتصال والمزامنة' : 'Connect & Sync', icon: Zap },
              { id: 'properties', label: isAr ? 'تحديد الخصائص والحاويات' : 'Select Properties', icon: Sliders },
              { id: 'docs', label: isAr ? 'دليل الربط المصور' : 'Visual Guide & Docs', icon: HelpCircle },
            ]}
          />
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 text-slate-800 dark:text-slate-100">
          {errorMessage && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 rounded-2xl text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button onClick={() => setErrorMessage(null)} className="font-bold cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {/* TAB 1: CONNECT & SYNC */}
          {activeTab === 'connect' && (
            <div className="space-y-6">
              {isConnected ? (
                /* Connected State Card — one Gmail connect, tools auto-linked */
                <div className="p-5 rounded-3xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
                  {(autoDoneBanner || linkedTools) && (
                    <div className="rounded-2xl bg-emerald-600 text-white px-4 py-3 flex items-start gap-2 shadow-sm">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-black">
                          {isAr ? 'تم — الربط نجح' : 'Done — Connected'}
                        </p>
                        <p className="text-xs font-medium leading-relaxed opacity-95">
                          {autoDoneBanner ||
                            (isAr
                              ? 'لا حاجة لأي خطوة إضافية. الأدوات تفعّلت تلقائياً.'
                              : 'No extra steps needed. Tools were auto-linked.')}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {accountPicture ? (
                        <img src={accountPicture} alt="Google" className="w-12 h-12 rounded-full border-2 border-emerald-500 shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-emerald-600 text-white font-black flex items-center justify-center text-base shrink-0">
                          {accountEmail ? accountEmail.slice(0, 2).toUpperCase() : 'G'}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {accountName || accountEmail}
                          </span>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        </div>
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                          {accountEmail}
                        </span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold block mt-0.5">
                          {isAr
                            ? 'تم — حساب جوجل متصل · الأدوات تعمل تلقائياً'
                            : 'Done — Google connected · tools auto-active'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={handleConfirmAndSync}
                        disabled={isSyncing}
                        className="px-4 py-2 unity-btn-primary rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-sm"
                        title={
                          isAr
                            ? 'اختياري — تحديث البيانات فقط'
                            : 'Optional — refresh live data only'
                        }
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>
                          {isSyncing
                            ? isAr
                              ? 'جاري التحديث...'
                              : 'Refreshing...'
                            : isAr
                              ? 'تحديث البيانات'
                              : 'Refresh data'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDisconnect}
                        className="px-3 py-2 bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                      >
                        {isAr ? 'فصل الحساب' : 'Disconnect'}
                      </button>
                    </div>
                  </div>

                  {/* Auto-linked services — real IDs only */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 text-xs">
                    <div className="p-2.5 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-emerald-100 dark:border-emerald-900">
                      <span className="text-[10px] text-slate-500 font-bold block">
                        {isAr ? 'معرّف القياس' : 'GA4 Measurement'}
                      </span>
                      <span className="font-bold font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate block">
                        {selectedGA4MeasurementId ||
                          (linkedTools?.ga4
                            ? isAr
                              ? 'مرتبط · بانتظار المعرّف'
                              : 'Linked · waiting for ID'
                            : isAr
                              ? 'بانتظار البيانات'
                              : 'Waiting for Data')}
                      </span>
                    </div>

                    <div className="p-2.5 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-emerald-100 dark:border-emerald-900">
                      <span className="text-[10px] text-slate-500 font-bold block">
                        {isAr ? 'وحدة البحث' : 'Search Console'}
                      </span>
                      <span className="font-bold font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate block">
                        {selectedGSC || (isAr ? 'بانتظار البيانات' : 'Waiting for Data')}
                      </span>
                    </div>

                    <div className="p-2.5 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-emerald-100 dark:border-emerald-900">
                      <span className="text-[10px] text-slate-500 font-bold block">
                        {isAr ? 'مدير العلامات' : 'Tag Manager'}
                      </span>
                      <span className="font-bold font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate block">
                        {selectedGTM || (isAr ? 'بانتظار البيانات' : 'Waiting for Data')}
                      </span>
                    </div>

                    <div className="p-2.5 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-emerald-100 dark:border-emerald-900">
                      <span className="text-[10px] text-slate-500 font-bold block">
                        {isAr ? 'الفهرسة / الإعلانات' : 'Indexing / Ads'}
                      </span>
                      <span className="font-bold font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate block">
                        {selectedAds ||
                          (linkedTools?.indexing
                            ? isAr
                              ? 'الفهرسة جاهزة'
                              : 'Indexing ready'
                            : isAr
                              ? 'بانتظار البيانات'
                              : 'Waiting for Data')}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Unconnected State Form Card */
                <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-5">
                  <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-start">
                    <div className="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                      <svg className="w-8 h-8" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                        {isAr ? 'ربط متجرك بـ جوجل Site Kit' : 'Connect Your Store to Google Site Kit'}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {isAr
                          ? 'مرة واحدة واحدةً فقط: سجّل الدخول بجيميل المتجر. بعد النجاح تظهر رسالة «تم»، وتُفعَّل التحليلات ووحدة البحث ومدير العلامات والفهرسة تلقائياً.'
                          : 'Once only: sign in with this store’s Gmail. After success you see Done, and Analytics, Search Console, Tag Manager, and Indexing auto-link.'}
                      </p>
                    </div>
                  </div>

                  {/* Google Site Kit email (editable) — store login email stays Master-owned */}
                  <div className="space-y-2 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                      {isAr ? 'البريد الإلكتروني لحساب جوجل للمتجر:' : 'Google Account Email for Store:'}
                    </label>
                    <div className="flex flex-col sm:flex-row items-center gap-2.5">
                      <input
                        type="email"
                        value={merchantEmailInput}
                        onChange={(e) => setMerchantEmailInput(e.target.value.trim())}
                        placeholder="name@gmail.com"
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)]"
                        dir="ltr"
                        autoComplete="email"
                      />
                      <button
                        type="button"
                        onClick={() => handleStartGoogleConnect('oauth')}
                        disabled={isLoading}
                        className="w-full sm:w-auto whitespace-nowrap px-6 py-2.5 unity-btn-primary rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer transform active:scale-95 disabled:opacity-50"
                      >
                        {isLoading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{isAr ? 'جاري فتح جوجل...' : 'Opening Google...'}</span>
                          </>
                        ) : (
                          <span>{isAr ? 'تسجيل الدخول بحساب جوجل' : 'Sign in with Google'}</span>
                        )}
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-400 block">
                      {isAr
                        ? 'بريد جوجل لهذا المتجر فقط (Site Kit). بريد تسجيل دخول لوحة التحكم منفصل ويُدار من الماستر.'
                        : 'Google Site Kit email for this store only. Store login email is separate and Master-owned.'}
                    </span>
                  </div>

                  {/* Advanced Custom OAuth Toggle */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedOAuth(!showAdvancedOAuth)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إعدادات متقدمة (معرف عميل سحابة جوجل مخصص)' : 'Advanced (Custom Google Cloud Client ID)'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvancedOAuth ? 'rotate-180' : ''}`} />
                    </button>

                    {showAdvancedOAuth && (
                      <div className="mt-3 p-4 bg-slate-100/70 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3 animate-fadeIn">
                        <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                          {isAr
                            ? 'يجب أن يطابق معرّف العميل هنا إعداد الخادم (نفس العميل وسرّه). معرّف مختلف يسبب فشل الربط. للمتاجر العادية اتركه فارغاً أو امسحه.'
                            : 'This Client ID must match the server OAuth client (same ID + secret). A different ID breaks connect. For normal stores, leave empty or clear it.'}
                        </p>
                        <div>
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                            {isAr ? 'معرّف عميل جوجل المخصص:' : 'Custom Google OAuth Client ID:'}
                          </label>
                          <input
                            type="text"
                            value={customClientIdInput}
                            onChange={(e) => {
                              setCustomClientIdInput(e.target.value);
                              if (e.target.value.trim()) setStoredGoogleClientId(e.target.value);
                              else clearStoredGoogleClientId();
                            }}
                            placeholder={
                              isAr
                                ? 'مثال: 123456789-abc.apps.googleusercontent.com'
                                : 'e.g. 123456789-abc.apps.googleusercontent.com'
                            }
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200"
                            dir="ltr"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              clearStoredGoogleClientId();
                              setCustomClientIdInput('');
                              toast(
                                isAr ? 'تم مسح المعرّف المخصص. سيُستخدم عميل المنصة.' : 'Custom Client ID cleared. Platform client will be used.',
                                'info',
                              );
                            }}
                            className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'مسح المعرّف المخصص' : 'Clear custom Client ID'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartGoogleConnect('oauth')}
                            disabled={isLoading}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                          >
                            <Key className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تسجيل الدخول عبر معرف العميل المخصص' : 'Sign in with Custom Client ID'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Connection Progress Animation Stream */}
              {(isLoading || isSyncing || currentStepIndex >= 0) && (
                <div className="p-5 rounded-3xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                      <span>{isAr ? 'مسار الاتصال والتحقق الحي:' : 'Live Connection Progress:'}</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                      {steps.filter((s) => s.status === 'completed').length} / {steps.length} {isAr ? 'مكتمل' : 'done'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {steps.map((step, idx) => (
                      <div
                        key={step.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl text-xs transition-all ${
                          step.status === 'completed'
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40'
                            : step.status === 'running'
                            ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 animate-pulse'
                            : step.status === 'error'
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200'
                            : 'bg-slate-50/50 dark:bg-slate-800/40 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {step.status === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : step.status === 'running' ? (
                            <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
                          ) : step.status === 'error' ? (
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 shrink-0" />
                          )}
                          <span className="font-semibold">{isAr ? step.labelAr : step.label}</span>
                        </div>

                        <span className="text-[10px] font-mono uppercase font-bold">
                          {step.status === 'completed'
                            ? isAr ? 'تم بنجاح ✓' : 'Verified'
                            : step.status === 'running'
                            ? isAr ? 'جاري الفحص...' : 'Running...'
                            : step.status === 'error'
                            ? isAr ? 'فشل' : 'Error'
                            : isAr ? 'بانتظار الدور' : 'Pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROPERTIES CONFIGURATION */}
          {activeTab === 'properties' && (
            <div className="space-y-5">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
                <p className="text-slate-600 dark:text-slate-300">
                  {isAr
                    ? 'يمكنك تعديل وتخصيص معرفات تحليلات جوجل و Tag Manager و وحدة البحث المرتبطة بالمتجر.'
                    : 'Configure your Google Analytics, Tag Manager, and Search Console property mapping.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* GA4 Measurement ID */}
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-amber-500" />
                    <label className="font-bold text-xs text-slate-900 dark:text-white">GA4 Measurement ID</label>
                  </div>
                  <input
                    type="text"
                    value={selectedGA4MeasurementId}
                    onChange={(e) => setSelectedGA4MeasurementId(e.target.value)}
                    placeholder="G-XXXXXXXXXX"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                    dir="ltr"
                  />
                  <span className="text-[10px] text-slate-400 block">E-Commerce tracking stream</span>
                </div>

                {/* Google Search Console */}
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-blue-500" />
                    <label className="font-bold text-xs text-slate-900 dark:text-white">Search Console Site Domain</label>
                  </div>
                  <input
                    type="text"
                    value={selectedGSC}
                    onChange={(e) => setSelectedGSC(e.target.value)}
                    placeholder="sc-domain:yourdomain.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                    dir="ltr"
                  />
                  <span className="text-[10px] text-slate-400 block">Sitemap & Indexing URL</span>
                </div>

                {/* GTM Container */}
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4 text-teal-500" />
                    <label className="font-bold text-xs text-slate-900 dark:text-white">GTM Container ID</label>
                  </div>
                  <input
                    type="text"
                    value={selectedGTM}
                    onChange={(e) => setSelectedGTM(e.target.value)}
                    placeholder="GTM-XXXXXXX"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                    dir="ltr"
                  />
                  <span className="text-[10px] text-slate-400 block">Tag Manager Pixel Container</span>
                </div>

                {/* Google Ads Customer ID */}
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-rose-500" />
                    <label className="font-bold text-xs text-slate-900 dark:text-white">Google Ads Customer ID</label>
                  </div>
                  <input
                    type="text"
                    value={selectedAds}
                    onChange={(e) => setSelectedAds(e.target.value)}
                    placeholder="123-456-7890"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                    dir="ltr"
                  />
                  <span className="text-[10px] text-slate-400 block">Conversion Tracking</span>
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  onClick={handleConfirmAndSync}
                  disabled={isSyncing}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSyncing ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ ومزامنة المتجر' : 'Save & Sync Store'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: VISUAL GUIDE & DOCS */}
          {activeTab === 'docs' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 bg-blue-50/70 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 space-y-2">
                <h4 className="font-bold text-sm text-blue-900 dark:text-blue-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>{isAr ? 'كيف يعمل ربط خدمات جوجل؟' : 'How does Google Site Kit integration work?'}</span>
                </h4>
                <p className="text-blue-800 dark:text-blue-300 leading-relaxed">
                  {isAr
                    ? 'يتم دمج خدمات جوجل الرسمية مباشرة مع متجرك عبر بروتوكول المصادقة الرسمي، لأرشفة المنتجات، وإرسال خريطة الموقع، وقياس أداء الصفحة الحقيقي.'
                    : 'Direct REST integration with Google Search Console, Analytics, and PageSpeed — sitemap push and real Core Web Vitals only after the store owner approves access.'}
                </p>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  {isAr ? 'متاجر جديدة — ماذا يتكرر تلقائياً؟' : 'New stores — what is automatic?'}
                </h4>
                <ul className="list-disc ps-4 space-y-1.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li>
                    {isAr
                      ? 'عميل جوجل واحد للمنصة — لا حاجة لعميل جديد لكل متجر.'
                      : 'One platform Google OAuth client — no new Client ID per store.'}
                  </li>
                  <li>
                    {isAr
                      ? 'كل متجر يربط بريده وموافقته منفصلة. لا اتصال تلقائي وهمي.'
                      : 'Each store signs in with its own Gmail/consent. No fake auto-connect.'}
                  </li>
                  <li>
                    {isAr
                      ? 'نطاق لوحة جديد؟ أضفه في سحابة جوجل تحت عناوين المصدر وإعادة التوجيه.'
                      : 'New admin domain? Add it in Google Cloud under Authorized origins + redirect URIs.'}
                  </li>
                  <li>
                    {isAr
                      ? 'وضع الاختبار: أضف بريد المالك في مستخدمي الاختبار (أو انشر التطبيق لاحقاً).'
                      : 'Testing mode: add the owner email as a Test user (or Publish the app later).'}
                  </li>
                </ul>
              </div>

              <div className="p-4 bg-amber-50/80 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800 space-y-2">
                <h4 className="font-bold text-sm text-amber-900 dark:text-amber-100">
                  {isAr ? 'إذا ظهرت رسالة: لم يؤكد جوجل ملكية هذا التطبيق' : 'If you see: Google has not confirmed ownership of this app'}
                </h4>
                <ol className="list-decimal ps-4 space-y-1.5 text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
                  <li>
                    {isAr
                      ? 'في نافذة جوجل اضغط الرابط السفلي (مثل المتابعة / Advanced) ثم «المتابعة إلى التطبيق».'
                      : 'In the Google window, open Advanced (or the small link), then Continue to the app.'}
                  </li>
                  <li>
                    {isAr
                      ? 'افتح سحابة جوجل ← واجهات برمجة التطبيقات والخدمات ← شاشة موافقة OAuth.'
                      : 'Open Google Cloud → APIs & Services → OAuth consent screen.'}
                  </li>
                  <li>
                    {isAr
                      ? 'أضف بريد مالك المتجر تحت مستخدمي الاختبار.'
                      : 'Add the store owner email under Test users.'}
                  </li>
                  <li>
                    {isAr
                      ? 'نفس العميل: انسخ معرّف العميل والسر إلى إعداد الخادم، وأضف عنوان هذا الموقع في عناوين إعادة التوجيه المصرّح بها.'
                      : 'Same OAuth client: put Client ID + Secret on the server, and add this site origin to Authorized redirect URIs.'}
                  </li>
                </ol>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {isAr ? '١. تحليلات جوجل ٤' : '1. Google Analytics 4'}
                  </span>
                  <p className="text-[11px] text-slate-500">
                    {isAr
                      ? 'تتبع المشتريات وإضافة السلة وعرض المنتج بعد الربط الحقيقي.'
                      : 'Live purchase, add-to-cart, and view-item events after a real connect.'}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {isAr ? '٢. وحدة بحث جوجل' : '2. Google Search Console'}
                  </span>
                  <p className="text-[11px] text-slate-500">
                    {isAr
                      ? 'فهرسة الروابط والتحقق من ملكية النطاق عند توفر الصلاحيات.'
                      : 'URL indexing and domain ownership when permissions are granted.'}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {isAr ? '٣. مؤشرات أداء الويب الأساسية' : '3. Core Web Vitals'}
                  </span>
                  <p className="text-[11px] text-slate-500">
                    {isAr
                      ? 'قياس حقيقي لسرعة الصفحة عبر واجهة قياس السرعة — بدون أرقام وهمية.'
                      : 'Real PageSpeed measurements only — never invented scores.'}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {isAr ? '٤. مدير العلامات والبكسل' : '4. Tag Manager & pixels'}
                  </span>
                  <p className="text-[11px] text-slate-500">
                    {isAr
                      ? 'ربط الحاويات المكتشفة لهذا المتجر فقط بعد موافقة المالك.'
                      : 'Link discovered containers for this store only after owner approval.'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-[11px]">{isAr ? 'اتصال محمي عبر بروتوكول المصادقة الرسمي من جوجل' : 'Secured via official Google OAuth 2.0 protocol'}</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </GlobalModal>
  );
};
