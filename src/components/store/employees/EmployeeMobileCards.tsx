import React from 'react';
import { Check, Clock3, Ban, Loader2, MoreHorizontal, Pencil } from 'lucide-react';
import type { EmployeeStatus, StoreEmployee, TeamActivityRow } from '../../../services/storeTeamApi';

const ROLE_PILL: Record<string, { bg: string; fg: string }> = {
  admin: { bg: 'rgba(59,130,246,0.12)', fg: '#1d4ed8' },
  manager: { bg: 'rgba(59,130,246,0.12)', fg: '#1d4ed8' },
  sales: { bg: 'rgba(139,92,246,0.12)', fg: '#6d28d9' },
  content: { bg: 'rgba(20,184,166,0.14)', fg: '#0f766e' },
  marketing: { bg: 'rgba(245,158,11,0.14)', fg: '#b45309' },
  support: { bg: 'rgba(236,72,153,0.12)', fg: '#be185d' },
  developer: { bg: 'rgba(100,116,139,0.14)', fg: '#334155' },
  seo: { bg: 'rgba(14,165,233,0.14)', fg: '#0369a1' },
};

const STATUS_STYLE: Record<EmployeeStatus, { bg: string; fg: string; Icon: typeof Check }> = {
  active: { bg: 'rgba(16,185,129,0.12)', fg: '#047857', Icon: Check },
  pending: { bg: 'rgba(245,158,11,0.14)', fg: '#b45309', Icon: Clock3 },
  suspended: { bg: 'rgba(244,63,94,0.12)', fg: '#be123c', Icon: Ban },
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function statusLabel(status: EmployeeStatus, isAr: boolean): string {
  if (status === 'active') return isAr ? 'نشط' : 'Active';
  if (status === 'pending') return isAr ? 'قيد الانتظار' : 'Pending';
  return isAr ? 'موقوف' : 'Suspended';
}

function formatWhen(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

function formatDateOnly(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

type ListProps = {
  loading: boolean;
  rows: StoreEmployee[];
  selected: Set<string>;
  isOwner: boolean;
  isAr: boolean;
  locale: string;
  menuFor: string | null;
  onToggle: (id: string) => void;
  onEdit: (row: StoreEmployee) => void;
  onMenu: (row: StoreEmployee, anchor: HTMLElement) => void;
};

export const EmployeeMobileCards: React.FC<ListProps> = ({
  loading,
  rows,
  selected,
  isOwner,
  isAr,
  locale,
  menuFor,
  onToggle,
  onEdit,
  onMenu,
}) => (
  <div className="u-emp-mobile-list">
    {loading ? (
      <div className="u-emp-empty">
        <Loader2 className="w-5 h-5 animate-spin inline-block me-2" />
        {isAr ? 'جاري التحميل...' : 'Loading...'}
      </div>
    ) : rows.length === 0 ? (
      <div className="u-emp-empty">{isAr ? 'لا توجد سجلات' : 'No records found'}</div>
    ) : (
      rows.map((row) => {
        const pill = ROLE_PILL[row.role] || ROLE_PILL.manager;
        const st = STATUS_STYLE[row.status] || STATUS_STYLE.active;
        const StatusIcon = st.Icon;
        const roleLabel = isAr ? row.role_label_ar || row.role_label : row.role_label;
        return (
          <article key={row.id} className="u-emp-mcard">
            <div className="u-emp-mcard__top">
              <input
                type="checkbox"
                checked={selected.has(row.id)}
                onChange={() => onToggle(row.id)}
                aria-label={row.name}
                className="rounded accent-[var(--accent)] mt-2"
              />
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black shrink-0"
                style={{
                  background: 'color-mix(in srgb, var(--muted) 16%, transparent)',
                  color: 'var(--text)',
                }}
              >
                {initials(row.name || row.email)}
              </span>
              <div className="u-emp-mcard__who">
                <div className="u-emp-mcard__name">{row.name || '—'}</div>
                <div className="u-emp-mcard__email">{row.email || '—'}</div>
              </div>
              <div className="u-emp-mcard__actions">
                {isOwner && !row.locked && row.role !== 'admin' ? (
                  <button
                    type="button"
                    onClick={() => onEdit(row)}
                    className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--muted)' }}
                    aria-label={isAr ? 'تعديل' : 'Edit'}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={(e) => onMenu(row, e.currentTarget)}
                  className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--muted)' }}
                  aria-label={isAr ? 'المزيد' : 'More'}
                  aria-expanded={menuFor === row.id}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="u-emp-mcard__pills">
              <span
                className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold"
                style={{ background: pill.bg, color: pill.fg }}
              >
                {roleLabel}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
                style={{ background: st.bg, color: st.fg }}
              >
                <StatusIcon className="w-3 h-3" />
                {statusLabel(row.status, isAr)}
              </span>
            </div>
            <div className="u-emp-mcard__dates">
              <span>
                {isAr ? 'آخر دخول' : 'Last login'}: {formatWhen(row.last_login_at, locale)}
              </span>
              <span>
                {isAr ? 'تاريخ الانضمام' : 'Joined'}: {formatDateOnly(row.joined_at, locale)}
              </span>
            </div>
          </article>
        );
      })
    )}
  </div>
);

export const EmployeeActivityMobile: React.FC<{ rows: TeamActivityRow[]; locale: string }> = ({
  rows,
  locale,
}) => (
  <div className="u-emp-activity-mobile">
    {rows.map((row) => (
      <article key={row.id} className="u-emp-acard">
        <div className="u-emp-acard__top">
          <div className="u-emp-acard__who">
            <div className="u-emp-acard__name">{row.name || '—'}</div>
            <div className="u-emp-acard__email">{row.email || '—'}</div>
          </div>
        </div>
        <div className="u-emp-acard__meta">
          <div>{row.event}</div>
          <div>{row.device || '—'}</div>
          <div>{row.location || row.ip || '—'}</div>
          <div>{formatWhen(row.created_at, locale)}</div>
        </div>
      </article>
    ))}
  </div>
);
