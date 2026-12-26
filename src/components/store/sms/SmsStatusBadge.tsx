import React from 'react';
import { CheckCircle2, Clock, Send, ShieldAlert, XCircle, AlertTriangle } from 'lucide-react';
import type { SmsMessageRecord } from '../../../services/smsCenterService';

interface StatusProps {
  status: SmsMessageRecord['status'] | string;
  isAr: boolean;
}

export const SmsStatusBadge: React.FC<StatusProps> = ({ status, isAr }) => {
  switch (status) {
    case 'delivered':
      return (
        <span className="smsc-status-pill bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {isAr ? 'تم التسليم' : 'Delivered'}
        </span>
      );
    case 'sent':
      return (
        <span className="smsc-status-pill bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <Send className="w-3.5 h-3.5" />
          {isAr ? 'مرسلة للمزود' : 'Sent'}
        </span>
      );
    case 'scheduled':
    case 'queued':
      return (
        <span className="smsc-status-pill bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Clock className="w-3.5 h-3.5" />
          {status === 'scheduled'
            ? isAr
              ? 'مجدولة'
              : 'Scheduled'
            : isAr
              ? 'في الانتظار'
              : 'Queued'}
        </span>
      );
    case 'not_configured':
      return (
        <span className="smsc-status-pill bg-slate-500/15 text-slate-600 dark:text-slate-300">
          <AlertTriangle className="w-3.5 h-3.5" />
          {isAr ? 'المزود غير متصل' : 'Not Configured'}
        </span>
      );
    case 'blocked':
      return (
        <span className="smsc-status-pill bg-orange-500/15 text-orange-600 dark:text-orange-400">
          <ShieldAlert className="w-3.5 h-3.5" />
          {isAr ? 'محجوبة' : 'Blocked'}
        </span>
      );
    default:
      return (
        <span className="smsc-status-pill bg-rose-500/15 text-rose-600 dark:text-rose-400">
          <XCircle className="w-3.5 h-3.5" />
          {isAr ? 'فشل الإرسال' : 'Failed'}
        </span>
      );
  }
};

export const SmsTypePill: React.FC<{ type: string; isAr: boolean }> = ({ type, isAr }) => {
  const map: Record<string, { cls: string; en: string; ar: string }> = {
    order: { cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400', en: 'Order', ar: 'طلب' },
    marketing: { cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-400', en: 'Marketing', ar: 'تسويق' },
    campaign: { cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400', en: 'Campaign', ar: 'حملة' },
    customer: { cls: 'bg-teal-500/15 text-teal-600 dark:text-teal-400', en: 'Customer', ar: 'عميل' },
    test: { cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300', en: 'Test', ar: 'اختبار' },
  };
  const item = map[type] || map.customer;
  return <span className={`smsc-status-pill ${item.cls}`}>{isAr ? item.ar : item.en}</span>;
};
