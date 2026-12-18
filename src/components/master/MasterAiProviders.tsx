import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  RefreshCw,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Zap,
  Bot,
  Sparkles,
  Cloud,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { AdminPageShell, AdminPageHeader } from '../common/AdminPageHeader';
import { MasterLuxePanel } from './MasterUiKit';
import {
  fetchAiProvidersOverview,
  saveStubProviderKey,
  type MasterAiProviderRow,
} from '../../services/masterAiProvidersApi';
import {
  updateGeminiApiKey,
  deleteGeminiApiKey,
  testGeminiConnection,
} from '../../services/masterGeminiApi';
import {
  updateOpenAiApiKey,
  deleteOpenAiApiKey,
  testOpenAiConnection,
} from '../../services/masterOpenAiApi';

type KeyModalState = {
  providerId: 'gemini' | 'openai' | 'grok' | 'cursor_cloud';
  mode: 'add' | 'remove';
};

export const MasterAiProviders: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({
  onNavigateTab,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState<MasterAiProviderRow[]>([]);
  const [freeActive, setFreeActive] = useState(true);
  const [policy, setPolicy] = useState('');
  const [keyModal, setKeyModal] = useState<KeyModalState | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [resultPopup, setResultPopup] = useState<{
    ok: boolean;
    title: string;
    message: string;
  } | null>(null);

  const t = useMemo(
    () => ({
      title: isAr ? 'مزودو الذكاء الاصطناعي (خزنة الماستر)' : 'AI Providers (Master Vault)',
      sub: isAr
        ? 'مفاتيح المنصة مركزية. المتاجر تدفع الباقات؛ الماستر يفعل الميزات والحدود لكل store_id.'
        : 'Platform keys stay central. Stores buy packages; Master enables features + limits per store_id.',
      add: isAr ? 'إضافة / تحديث المفتاح' : 'Add / Update Key',
      remove: isAr ? 'إزالة' : 'Remove',
      test: isAr ? 'اختبار الاتصال' : 'Test Connection',
      refresh: isAr ? 'تحديث' : 'Refresh',
      free: isAr ? 'مجاني' : 'Free',
      paid: isAr ? 'مدفوع' : 'Paid',
      soon: isAr ? 'قريباً' : 'Coming Soon',
      configured: isAr ? 'مُعدّ' : 'Configured',
      missing: isAr ? 'غير مُعدّ' : 'Missing',
    }),
    [isAr],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAiProvidersOverview();
      setProviders(res.providers || []);
      setFreeActive(!!res.free_gemini_active);
      setPolicy(isAr ? res.policy_ar : res.policy_en);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAr, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const iconFor = (id: string) => {
    if (id === 'gemini') return <Sparkles className="w-5 h-5" style={{ color: 'var(--accent)' }} />;
    if (id === 'openai') return <Bot className="w-5 h-5" style={{ color: 'var(--accent)' }} />;
    if (id === 'grok') return <Zap className="w-5 h-5" style={{ color: 'var(--muted)' }} />;
    return <Cloud className="w-5 h-5" style={{ color: 'var(--muted)' }} />;
  };

  const statusLabel = (row: MasterAiProviderRow) => {
    if (!row.wired) return t.soon;
    if (row.api_key?.has_key) return t.configured;
    return t.missing;
  };

  const handleTest = async (id: 'gemini' | 'openai') => {
    setBusy(true);
    try {
      const res = id === 'gemini' ? await testGeminiConnection() : await testOpenAiConnection();
      setResultPopup({
        ok: !!res.ok,
        title: res.ok
          ? isAr
            ? 'نجح الاتصال'
            : 'Connection Success'
          : isAr
            ? 'فشل الاتصال'
            : 'Connection Failed',
        message: res.message + (res.latency_ms != null ? ` (${res.latency_ms}ms)` : ''),
      });
      toast(res.ok ? (isAr ? 'تم التحقق' : 'Verified') : res.message, res.ok ? 'success' : 'error');
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setResultPopup({ ok: false, title: isAr ? 'فشل الاتصال' : 'Connection Failed', message: msg });
      toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveKey = async () => {
    if (!keyModal || !keyInput.trim()) return;
    setBusy(true);
    try {
      const id = keyModal.providerId;
      if (id === 'gemini') {
        const res = await updateGeminiApiKey(keyInput.trim());
        const testOk = !!res.connection_test?.ok;
        setResultPopup({
          ok: testOk,
          title: testOk
            ? isAr
              ? 'تم الحفظ — الاتصال ناجح'
              : 'Saved — Connection OK'
            : isAr
              ? 'تم الحفظ — فشل الاختبار'
              : 'Saved — Test Failed',
          message: res.connection_test?.message || res.message,
        });
      } else if (id === 'openai') {
        const res = await updateOpenAiApiKey(keyInput.trim());
        const testOk = !!res.connection_test?.ok;
        setResultPopup({
          ok: testOk,
          title: testOk
            ? isAr
              ? 'تم الحفظ — الاتصال ناجح'
              : 'Saved — Connection OK'
            : isAr
              ? 'تم الحفظ — فشل الاختبار'
              : 'Saved — Test Failed',
          message: res.connection_test?.message || res.message,
        });
      } else {
        const res = await saveStubProviderKey(id, keyInput.trim());
        setResultPopup({
          ok: true,
          title: isAr ? 'تم حفظ المفتاح (قريباً)' : 'Key Saved (Coming Soon)',
          message: res.message,
        });
      }
      setKeyModal(null);
      setKeyInput('');
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setResultPopup({ ok: false, title: isAr ? 'فشل الحفظ' : 'Save Failed', message: msg });
      toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveKey = async () => {
    if (!keyModal) return;
    setBusy(true);
    try {
      if (keyModal.providerId === 'gemini') {
        await deleteGeminiApiKey();
      } else if (keyModal.providerId === 'openai') {
        await deleteOpenAiApiKey();
      } else {
        throw new Error(isAr ? 'إزالة المزود القادم غير متاحة بعد' : 'Remove for coming-soon providers not available yet');
      }
      setResultPopup({
        ok: true,
        title: isAr ? 'تمت إزالة المفتاح' : 'API Key Removed',
        message: isAr ? 'تم مسح المفتاح من السيرفر.' : 'Key cleared on the server.',
      });
      setKeyModal(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setResultPopup({ ok: false, title: isAr ? 'فشل الإزالة' : 'Remove Failed', message: msg });
      toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPageShell>
      <AdminPageHeader
        title={t.title}
        subtitle={t.sub}
        actions={
          <button
            type="button"
            className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.refresh}
          </button>
        }
      />

      <MasterLuxePanel>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          {policy}
        </p>
        <p className="text-xs mt-2 font-semibold" style={{ color: freeActive ? 'var(--accent)' : 'var(--muted)' }}>
          {isAr
            ? freeActive
              ? 'Gemini المجاني: نشط حتى ينتهي العرض'
              : 'Gemini المجاني: متوقف من الماستر'
            : freeActive
              ? 'Free Gemini: active until free window ends'
              : 'Free Gemini: disabled by Master'}
        </p>
      </MasterLuxePanel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        {loading && providers.length === 0 ? (
          <MasterLuxePanel>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {isAr ? 'جاري التحميل…' : 'Loading…'}
            </p>
          </MasterLuxePanel>
        ) : (
          providers.map((row) => {
            const name = isAr ? row.name_ar : row.name_en;
            const note = isAr ? row.note_ar : row.note_en;
            const canWire = row.wired;
            const hasKey = !!row.api_key?.has_key;
            return (
              <MasterLuxePanel key={row.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {iconFor(row.id)}
                    <div className="min-w-0">
                      <div className="font-semibold" style={{ color: 'var(--text)' }}>
                        {name}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-bold border"
                          style={{
                            borderColor: 'var(--border)',
                            color: row.tier === 'free_eligible' ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {row.tier === 'free_eligible' ? t.free : t.paid}
                        </span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-bold border"
                          style={{
                            borderColor: 'var(--border)',
                            color: hasKey && canWire ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {statusLabel(row)}
                        </span>
                      </div>
                      <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--muted)' }}>
                        {note}
                      </p>
                      <p className="text-xs font-mono mt-1 truncate" style={{ color: 'var(--text)' }}>
                        {hasKey ? row.api_key.masked || row.api_key.preview : '—'}
                      </p>
                      <p className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
                        {(row.features || []).join(' · ')}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                    disabled={busy}
                    onClick={() => {
                      setKeyInput('');
                      setKeyModal({
                        providerId: row.id as KeyModalState['providerId'],
                        mode: 'add',
                      });
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.add}
                  </button>
                  {canWire && (
                    <>
                      <button
                        type="button"
                        className="px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 disabled:opacity-50"
                        style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                        disabled={busy || !hasKey}
                        onClick={() => void handleTest(row.id as 'gemini' | 'openai')}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                        {t.test}
                      </button>
                      <button
                        type="button"
                        className="px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 disabled:opacity-50"
                        style={{ borderColor: 'var(--border)', color: '#be123c' }}
                        disabled={busy || !hasKey}
                        onClick={() =>
                          setKeyModal({
                            providerId: row.id as KeyModalState['providerId'],
                            mode: 'remove',
                          })
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t.remove}
                      </button>
                    </>
                  )}
                  {row.settings_tab && onNavigateTab && (
                    <button
                      type="button"
                      className="px-3 py-2 rounded-xl text-xs font-semibold border"
                      style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                      onClick={() => onNavigateTab(row.settings_tab!)}
                    >
                      {isAr ? 'إعدادات متقدمة' : 'Advanced settings'}
                    </button>
                  )}
                </div>
              </MasterLuxePanel>
            );
          })
        )}
      </div>

      <GlobalModal
        isOpen={!!keyModal && keyModal.mode === 'add'}
        onClose={() => !busy && setKeyModal(null)}
        aria-label={t.add}
        contentClassName="w-full max-w-lg"
      >
        <div
          className="rounded-xl overflow-hidden border"
          style={{ background: 'var(--surface)', color: 'var(--text)', borderColor: 'var(--border)' }}
        >
          <div className="px-5 py-4 flex items-center gap-2" style={{ background: 'var(--portal-cta)', color: '#fff' }}>
            <KeyRound className="w-5 h-5" />
            <h3 className="font-semibold text-lg">{t.add}</h3>
          </div>
          <div className="p-5 space-y-4">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={keyModal?.providerId === 'gemini' ? 'AIzaSy...' : 'sk-...'}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono focus:outline-none"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border)' }}
                disabled={busy}
                onClick={() => setKeyModal(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="unity-btn-primary px-5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                disabled={busy || !keyInput.trim()}
                onClick={() => void handleSaveKey()}
              >
                {busy ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ واختبار' : 'Save & Test'}
              </button>
            </div>
          </div>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={!!keyModal && keyModal.mode === 'remove'}
        onClose={() => !busy && setKeyModal(null)}
        aria-label={t.remove}
        contentClassName="w-full max-w-md"
        role="alertdialog"
      >
        <div
          className="rounded-xl overflow-hidden border"
          style={{ background: 'var(--surface)', color: 'var(--text)', borderColor: 'var(--border)' }}
        >
          <div className="px-5 py-4" style={{ background: '#be123c', color: '#fff' }}>
            <h3 className="font-semibold text-lg">{isAr ? 'إزالة المفتاح؟' : 'Remove API key?'}</h3>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'سيتوقف هذا المزود لكل المتاجر حتى تضيف مفتاحاً جديداً.'
                : 'This provider will stop for all stores until you add a new key.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border)' }}
                disabled={busy}
                onClick={() => setKeyModal(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold disabled:opacity-50"
                disabled={busy}
                onClick={() => void handleRemoveKey()}
              >
                {busy ? (isAr ? 'جاري الإزالة…' : 'Removing…') : isAr ? 'نعم، إزالة' : 'Yes, remove'}
              </button>
            </div>
          </div>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={!!resultPopup}
        onClose={() => setResultPopup(null)}
        aria-label={resultPopup?.title || 'Result'}
        contentClassName="w-full max-w-md"
        role="alertdialog"
      >
        {resultPopup && (
          <div
            className="rounded-xl overflow-hidden border"
            style={{ background: 'var(--surface)', color: 'var(--text)', borderColor: 'var(--border)' }}
          >
            <div
              className="px-5 py-4 flex items-center gap-2"
              style={{ background: resultPopup.ok ? 'var(--portal-cta)' : '#be123c', color: '#fff' }}
            >
              {resultPopup.ok ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              <h3 className="font-semibold text-lg">{resultPopup.title}</h3>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm">{resultPopup.message}</p>
              <div className="flex justify-end">
                <button type="button" className="unity-btn-primary px-5 py-2 rounded-xl text-xs font-semibold" onClick={() => setResultPopup(null)}>
                  {isAr ? 'حسناً' : 'OK'}
                </button>
              </div>
            </div>
          </div>
        )}
      </GlobalModal>
    </AdminPageShell>
  );
};

export default MasterAiProviders;
