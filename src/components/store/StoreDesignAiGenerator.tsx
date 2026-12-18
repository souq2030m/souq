import React, { lazy, Suspense, useCallback, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { isStoreControlEnabled } from '../../services/storeControlService';
import { StoreAiMediaGenerator } from './StoreAiMediaGenerator';
import type { AiPaymentPackage, AiTrialStatus, BankTransferDetails } from '../../services/storeAiSuiteApi';

const StoreAiPaymentModal = lazy(() =>
  import('./StoreAiPaymentModal').then((m) => ({ default: m.StoreAiPaymentModal })),
);

type Props = {
  kind: 'image' | 'video';
};

/** Design Studio copy of Media Library AI generators — same real APIs, store_id isolated. */
export const StoreDesignAiGenerator: React.FC<Props> = ({ kind }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';
  const aiToolsEnabled = isStoreControlEnabled(storeId, 'ai-media');

  const [aiPayOpen, setAiPayOpen] = useState(false);
  const [aiPayPackages, setAiPayPackages] = useState<AiPaymentPackage[]>([]);
  const [aiPayBank, setAiPayBank] = useState<BankTransferDetails | null>(null);
  const [aiPayOnline, setAiPayOnline] = useState<{
    ready?: boolean;
    gateway?: string;
    methods?: string[];
    status?: string;
  } | null>(null);
  const [aiPayTrial, setAiPayTrial] = useState<AiTrialStatus | null>(null);

  const openAiPaymentModal = useCallback(async () => {
    setAiPayOpen(true);
    try {
      const { fetchAiSuiteStatus } = await import('../../services/storeAiSuiteApi');
      const status = await fetchAiSuiteStatus(storeId);
      setAiPayPackages(status.payment_packages || []);
      setAiPayBank(status.bank_transfer_details || null);
      setAiPayOnline(status.online_payment || null);
      setAiPayTrial(status.trial || null);
    } catch {
      /* modal still opens with empty packages → fallback inside modal */
    }
  }, [storeId]);

  if (!aiToolsEnabled) {
    return (
      <div className="u-page p-4 sm:p-6 max-w-[1600px] mx-auto" dir={isAr ? 'rtl' : 'ltr'}>
        <p className="text-sm font-bold" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'أدوات الذكاء الاصطناعي غير متاحة لهذا المتجر'
            : 'AI tools are not available for this store'}
        </p>
      </div>
    );
  }

  return (
    <div className="u-page p-4 sm:p-6 space-y-4 max-w-[1600px] mx-auto min-w-0 w-full" dir={isAr ? 'rtl' : 'ltr'}>
      <StoreAiMediaGenerator
        key={kind}
        initialKind={kind}
        onPaymentRequired={() => {
          void openAiPaymentModal();
        }}
      />
      {aiPayOpen ? (
        <Suspense fallback={null}>
          <StoreAiPaymentModal
            isOpen={aiPayOpen}
            onClose={() => setAiPayOpen(false)}
            isAr={isAr}
            storeId={storeId}
            packages={aiPayPackages}
            bankDetails={aiPayBank}
            onlinePayment={aiPayOnline}
            trial={aiPayTrial}
            onPaymentSuccess={() => {
              setAiPayOpen(false);
              toast(
                isAr ? 'تم إرسال طلب الدفع — بانتظار المراجعة' : 'Payment submitted — awaiting review',
                'success',
              );
            }}
          />
        </Suspense>
      ) : null}
    </div>
  );
};

export default StoreDesignAiGenerator;
