import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  UserCheck,
  Clock3,
  Ban,
  Search,
  Plus,
  Pencil,
  MoreHorizontal,
  Check,
  CheckCircle2,
  Loader2,
  X,
  UserPlus,
  Shield,
  ShoppingCart,
  Package,
  Megaphone,
  Headset,
  Settings,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { PortalSelect } from '../../common/PortalSelect';
import { WindowedPagination } from '../../common/WindowedPagination';
import { FloatingPopover } from '../../common/FloatingPopover';
import { GlobalModal } from '../../common/GlobalModal';
import {
  createStoreEmployee,
  deleteStoreEmployee,
  fetchStoreTeam,
  fetchStoreTeamActivity,
  fetchStoreTeamRoles,
  STORE_ASSIGNABLE_ROLES,
  updateStoreEmployee,
  type EmployeeStatus,
  type RolePermissionCell,
  type StoreEmployee,
  type StoreTeamRole,
  type TeamActivityRow,
  type TeamModule,
} from '../../../services/storeTeamApi';
import { emailGuardMessage, guardStorefrontEmail } from '../../../utils/emailGuard';
import { readAuthSession } from '../../../auth/session';
import { TeamPermissionMatrix } from './TeamPermissionMatrix';
import { EmployeeActivityMobile, EmployeeMobileCards } from './EmployeeMobileCards';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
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

function statusLabel(status: EmployeeStatus, isAr: boolean): string {
  if (status === 'active') return isAr ? 'نشط' : 'Active';
  if (status === 'pending') return isAr ? 'قيد الانتظار' : 'Pending';
  return isAr ? 'موقوف' : 'Suspended';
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

const ROLE_ICONS: Record<string, typeof Users> = {
  manager: Shield,
  sales: ShoppingCart,
  content: Package,
  marketing: Megaphone,
  support: Headset,
  developer: Settings,
  seo: BarChart3,
};

function RoleGlyph({ slug }: { slug: string }) {
  const Icon = ROLE_ICONS[slug] || Users;
  return <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />;
}

export const StoreEmployees: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast, confirm } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<StoreEmployee[]>([]);
  const [stats, setStats] = useState({ total: 0, active: 0, pending: 0, suspended: 0 });
  const [roles, setRoles] = useState<StoreTeamRole[]>([]);
  const [modules, setModules] = useState<TeamModule[]>([]);
  const [permDraft, setPermDraft] = useState<Record<string, RolePermissionCell>>({});
  const [activity, setActivity] = useState<TeamActivityRow[]>([]);
  const sessionRole = String(readAuthSession()?.user?.role || '');
  const isOwner = sessionRole === 'admin' || sessionRole === 'store_owner' || sessionRole === 'super_admin';
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /** Inline add/edit form on page — no modal popup */
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StoreEmployee | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState('support');
  const [saving, setSaving] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const menuAnchorRef = useRef<HTMLElement | null>(null);
  const [alertBox, setAlertBox] = useState<{ title: string; message: string } | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!storeId) {
      setEmployees([]);
      setStats({ total: 0, active: 0, pending: 0, suspended: 0 });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [team, rolePack, logs] = await Promise.all([
        fetchStoreTeam(storeId, {
          q: q.trim() || undefined,
          role: roleFilter !== 'all' ? roleFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
        }),
        fetchStoreTeamRoles(storeId).catch(() => ({
          roles: STORE_ASSIGNABLE_ROLES,
          modules: [] as TeamModule[],
        })),
        fetchStoreTeamActivity(storeId).catch(() => [] as TeamActivityRow[]),
      ]);
      setEmployees(team.employees);
      setStats(team.stats);
      setRoles(rolePack.roles.length > 0 ? rolePack.roles : STORE_ASSIGNABLE_ROLES);
      setModules(rolePack.modules);
      setActivity(logs);
    } catch (err) {
      setEmployees([]);
      setStats({ total: 0, active: 0, pending: 0, suspended: 0 });
      toast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تحميل الموظفين'
            : 'Could not load employees',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, q, roleFilter, statusFilter, isAr, toast]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 200);
    return () => window.clearTimeout(t);
  }, [load]);

  const pageRows = useMemo(() => {
    const start = (page - 1) * perPage;
    return employees.slice(start, start + perPage);
  }, [employees, page, perPage]);

  const totalPages = Math.max(1, Math.ceil(employees.length / perPage) || 1);

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormName('');
    setFormEmail('');
    setFormRole('');
  };

  const showAlert = (title: string, message: string) => {
    setAlertBox({ title, message });
  };

  const openAdd = () => {
    setEditing(null);
    setFormName('');
    setFormEmail('');
    // Design: Role dropdown starts as placeholder "Role"
    setFormRole('');
    setPermDraft({});
    setMenuFor(null);
    setFormOpen(true);
  };

  const openEdit = (row: StoreEmployee) => {
    setEditing(row);
    setFormName(row.name);
    setFormEmail(row.email);
    setFormRole(row.role);
    setPermDraft(row.permissions || {});
    setMenuFor(null);
    setFormOpen(true);
  };

  const saveEmployee = async () => {
    if (!storeId || saving) return;
    const name = formName.trim();
    const email = formEmail.trim();
    if (!name || !email) {
      showAlert(
        isAr ? 'بيانات ناقصة' : 'Missing details',
        isAr ? 'الاسم والبريد الإلكتروني مطلوبان.' : 'Name and email are required.',
      );
      return;
    }
    const guarded = guardStorefrontEmail(email);
    if (!editing && !guarded.ok) {
      showAlert(isAr ? 'بريد غير صالح' : 'Invalid email', emailGuardMessage(guarded.code, isAr));
      return;
    }
    if (!formRole.trim()) {
      showAlert(
        isAr ? 'الدور مطلوب' : 'Role required',
        isAr ? 'يرجى اختيار دور الموظف قبل الحفظ.' : 'Please select an employee role before saving.',
      );
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateStoreEmployee(storeId, editing.id, { name, role: formRole, permissions: permDraft });
        setSaveSuccess(isAr ? 'تم تحديث الموظف بنجاح' : 'Employee updated successfully');
      } else {
        await createStoreEmployee(storeId, {
          name,
          email: guarded.ok ? guarded.email : email,
          role: formRole,
          permissions: permDraft,
        });
        setSaveSuccess(
          isAr
            ? 'تمت الإضافة — الدخول بعد موافقة المشرف لمرة واحدة'
            : 'Employee added — login waits for one-time Master approval',
        );
      }
      setFormOpen(false);
      setEditing(null);
      await load();
      window.setTimeout(() => setSaveSuccess(null), 1800);
    } catch (err) {
      showAlert(
        isAr ? 'تعذر الحفظ' : 'Could not save',
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ الموظف' : 'Could not save employee',
      );
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (row: StoreEmployee, status: EmployeeStatus) => {
    if (!storeId) return;
    setMenuFor(null);
    const ok = await confirm({
      title: status === 'suspended' ? (isAr ? 'إيقاف الموظف' : 'Suspend employee') : isAr ? 'تفعيل الموظف' : 'Activate employee',
      message:
        status === 'suspended'
          ? isAr
            ? `هل تريد إيقاف ${row.name || row.email}؟`
            : `Suspend ${row.name || row.email}?`
          : isAr
            ? `هل تريد تفعيل ${row.name || row.email}؟`
            : `Activate ${row.name || row.email}?`,
      confirmLabel: status === 'suspended' ? (isAr ? 'إيقاف' : 'Suspend') : isAr ? 'تفعيل' : 'Activate',
      danger: status === 'suspended',
    });
    if (!ok) return;
    try {
      await updateStoreEmployee(storeId, row.id, { status });
      setSaveSuccess(isAr ? 'تم تحديث الحالة' : 'Status updated');
      await load();
      window.setTimeout(() => setSaveSuccess(null), 1600);
    } catch (err) {
      showAlert(
        isAr ? 'تعذر التحديث' : 'Could not update',
        err instanceof Error ? err.message : isAr ? 'تعذر تحديث الحالة' : 'Could not update status',
      );
    }
  };

  const removeEmployee = async (row: StoreEmployee) => {
    if (!storeId) return;
    setMenuFor(null);
    const ok = await confirm({
      title: isAr ? 'إزالة الموظف' : 'Remove employee',
      message: isAr
        ? `هل تريد إزالة ${row.name || row.email} من هذا المتجر؟`
        : `Remove ${row.name || row.email} from this store?`,
      confirmLabel: isAr ? 'إزالة' : 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteStoreEmployee(storeId, row.id);
      setSaveSuccess(isAr ? 'تمت إزالة الموظف' : 'Employee removed');
      await load();
      window.setTimeout(() => setSaveSuccess(null), 1600);
    } catch (err) {
      showAlert(
        isAr ? 'تعذر الحذف' : 'Could not remove',
        err instanceof Error ? err.message : isAr ? 'تعذر إزالة الموظف' : 'Could not remove employee',
      );
    }
  };

  const allOnPageSelected =
    pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  const toggleAllPage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pageRows.forEach((r) => next.delete(r.id));
      } else {
        pageRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  const kpi = [
    {
      key: 'total',
      label: isAr ? 'إجمالي الموظفين' : 'Total Employees',
      value: stats.total,
      Icon: Users,
      tint: 'var(--accent)',
    },
    {
      key: 'active',
      label: isAr ? 'نشط' : 'Active',
      value: stats.active,
      Icon: UserCheck,
      tint: '#10b981',
    },
    {
      key: 'pending',
      label: isAr ? 'قيد الانتظار' : 'Pending',
      value: stats.pending,
      Icon: Clock3,
      tint: '#f59e0b',
    },
    {
      key: 'suspended',
      label: isAr ? 'موقوف' : 'Suspended',
      value: stats.suspended,
      Icon: Ban,
      tint: '#f43f5e',
    },
  ] as const;

  const assignableRoles = (roles.length > 0 ? roles : STORE_ASSIGNABLE_ROLES).filter((r) => r.slug !== 'admin');

  const roleOptions = [
    { value: 'all', label: isAr ? 'كل الأدوار' : 'All Roles' },
    ...assignableRoles.map((r) => ({
      value: r.slug,
      label: isAr ? r.label_ar : r.label,
      icon: <RoleGlyph slug={r.slug} />,
    })),
  ];

  const formRoleOptions = assignableRoles.map((r) => ({
    value: r.slug,
    label: isAr ? r.label_ar || r.label : r.label,
    icon: <RoleGlyph slug={r.slug} />,
  }));

  const statusOptions = [
    { value: 'all', label: isAr ? 'كل الحالات' : 'All Statuses' },
    { value: 'active', label: isAr ? 'نشط' : 'Active' },
    { value: 'pending', label: isAr ? 'قيد الانتظار' : 'Pending' },
    { value: 'suspended', label: isAr ? 'موقوف' : 'Suspended' },
  ];

  return (
    <div
      className="u-page u-emp-page u-emp-list p-4 sm:p-6 max-w-[1400px] mx-auto min-w-0 w-full flex flex-col"
      style={{ color: 'var(--text)' }}
    >
      <GlobalModal
        isOpen={formOpen}
        onClose={closeForm}
        dir={isAr ? 'rtl' : 'ltr'}
        aria-label={editing ? (isAr ? 'تعديل موظف' : 'Edit Employee') : isAr ? 'إضافة موظف' : 'Add Employee'}
        contentClassName="u-emp-modal w-full max-w-[640px] rounded-2xl overflow-hidden"
        closeOnBackdrop={!saving}
        closeOnEscape={!saving}
      >
        <div className="u-emp-form-card u-emp-form-card--modal">
          <div className="unity-modal-header u-emp-form-card__head flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="unity-modal-icon w-8 h-8 rounded-lg flex items-center justify-center bg-white/15 shrink-0">
                {editing ? <Pencil className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              </span>
              <h3 className="text-base font-black text-white m-0 truncate">
                {editing ? (isAr ? 'تعديل موظف' : 'Edit Employee') : isAr ? 'إضافة موظف' : 'Add Employee'}
              </h3>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={closeForm}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-white/15 text-white shrink-0"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="u-emp-form-card__body">
            <label className="u-emp-field">
              <span className="u-emp-field__label">
                {isAr ? 'الاسم' : 'Name'} <span className="u-emp-req">*</span>
              </span>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                autoComplete="name"
                autoFocus
              />
            </label>
            <label className="u-emp-field">
              <span className="u-emp-field__label">
                {isAr ? 'البريد الإلكتروني' : 'Email'} <span className="u-emp-req">*</span>
              </span>
              <input
                type="email"
                value={formEmail}
                disabled={Boolean(editing)}
                onChange={(e) => setFormEmail(e.target.value)}
                autoComplete="email"
                className={editing ? 'opacity-60' : undefined}
              />
            </label>
            <label className="u-emp-field">
              <span className="u-emp-field__label">
                {isAr ? 'الدور' : 'Role'} <span className="u-emp-req">*</span>
              </span>
              <PortalSelect
                value={formRole}
                onChange={(slug) => {
                  setFormRole(slug);
                  const picked = assignableRoles.find((r) => r.slug === slug);
                  setPermDraft(picked?.permissions || {});
                }}
                options={formRoleOptions}
                placeholder={isAr ? 'اختر الدور' : 'Select role'}
              />
            </label>
            {modules.length > 0 ? (
              <div>
                <div className="u-emp-field__label">
                  {isAr ? 'صلاحيات الصفحات والوظائف' : 'Page and function permissions'}
                </div>
                <TeamPermissionMatrix
                  modules={modules}
                  draft={permDraft}
                  isAr={isAr}
                  hideDelete={formRole === 'manager'}
                  onCell={(modId, key, value) => {
                    setPermDraft((prev) => ({
                      ...prev,
                      [modId]: { view: false, create: false, edit: false, delete: false, ...prev[modId], [key]: value },
                    }));
                  }}
                />
              </div>
            ) : null}
          </div>
          <div className="u-emp-form-card__foot px-5 pb-4">
            <button type="button" disabled={saving} onClick={closeForm} className="u-emp-ghost rounded-xl px-4 py-2.5 text-sm">
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveEmployee()}
              className="u-emp-cta rounded-xl px-5 py-2.5 text-sm disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(alertBox)}
        onClose={() => setAlertBox(null)}
        dir={isAr ? 'rtl' : 'ltr'}
        role="alertdialog"
        aria-label={alertBox?.title || (isAr ? 'تنبيه' : 'Alert')}
        zIndexClassName="z-[120000]"
        contentClassName="w-full max-w-sm"
      >
        <div
          className="rounded-2xl border p-6 shadow-2xl space-y-4"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <div className="flex items-start gap-3">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'color-mix(in srgb, #f43f5e 14%, transparent)' }}
            >
              <AlertTriangle className="w-5 h-5 text-rose-500" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold m-0">{alertBox?.title}</h3>
              <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                {alertBox?.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAlertBox(null)}
            className="u-emp-cta w-full rounded-xl px-4 py-2.5 text-sm"
          >
            {isAr ? 'حسناً' : 'OK'}
          </button>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(saveSuccess)}
        onClose={() => setSaveSuccess(null)}
        closeOnBackdrop={false}
        closeOnEscape={false}
        zIndexClassName="z-[120000]"
        contentClassName="w-full max-w-sm"
        aria-label={saveSuccess || (isAr ? 'تم الحفظ' : 'Saved')}
        role="alertdialog"
      >
        <div
          className="product-save-success-card rounded-3xl border p-7 sm:p-8 text-center space-y-4 shadow-2xl"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <div className="product-save-success-icon-wrap mx-auto relative flex h-20 w-20 items-center justify-center">
            <span className="product-save-success-ring absolute inset-0 rounded-full" aria-hidden />
            <span
              className="product-save-success-icon relative flex h-16 w-16 items-center justify-center rounded-full text-white"
              style={{ background: 'var(--portal-cta, var(--accent))' }}
            >
              <CheckCircle2 className="h-9 w-9" strokeWidth={2.25} />
            </span>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold tracking-tight">{isAr ? 'تم بنجاح' : 'Success'}</h3>
            <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--muted)' }}>
              {saveSuccess}
            </p>
          </div>
        </div>
      </GlobalModal>

          <div className="u-emp-kpi-row">
            <div className="u-emp-kpi-grid">
              {kpi.map((card) => (
                <div key={card.key} className="u-emp-kpi">
                  <span
                    className="u-emp-kpi__icon"
                    style={{ background: `color-mix(in srgb, ${card.tint} 16%, transparent)`, color: card.tint }}
                  >
                    <card.Icon className="w-5 h-5" strokeWidth={2.25} />
                  </span>
                  <div className="min-w-0">
                    <div className="u-emp-kpi__label">{card.label}</div>
                    <div className="u-emp-kpi__value">{loading ? '—' : card.value}</div>
                  </div>
                </div>
              ))}
            </div>
            {isOwner ? (
            <button type="button" onClick={openAdd} className="u-emp-cta u-emp-cta--lg shrink-0">
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              {isAr ? 'إضافة موظف' : 'Add Employee'}
            </button>
            ) : null}
          </div>

          <div className="u-emp-toolbar">
            <div className="u-emp-search">
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isAr ? 'البحث بالاسم أو البريد...' : 'Search by name or email...'}
              />
            </div>
            <div className="u-emp-filter">
              <PortalSelect
                value={roleFilter}
                onChange={(v) => {
                  setRoleFilter(v);
                  setPage(1);
                }}
                options={roleOptions}
                placeholder={isAr ? 'كل الأدوار' : 'All Roles'}
              />
            </div>
            <div className="u-emp-filter">
              <PortalSelect
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                options={statusOptions}
                placeholder={isAr ? 'كل الحالات' : 'All Statuses'}
              />
            </div>
          </div>

          <div className="u-emp-table-card">
            <EmployeeMobileCards
              loading={loading}
              rows={pageRows}
              selected={selected}
              isOwner={isOwner}
              isAr={isAr}
              locale={locale}
              menuFor={menuFor}
              onToggle={(id) => {
                setSelected((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                });
              }}
              onEdit={openEdit}
              onMenu={(row, anchor) => {
                if (menuFor === row.id) {
                  setMenuFor(null);
                  menuAnchorRef.current = null;
                  return;
                }
                menuAnchorRef.current = anchor;
                setMenuFor(row.id);
              }}
            />
            <div className="u-emp-table-scroll">
              <table className="w-full text-sm min-w-[860px]">
                <thead>
                  <tr>
                    <th className="text-start w-10">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleAllPage}
                        aria-label={isAr ? 'تحديد الكل' : 'Select all'}
                        className="rounded accent-[var(--accent)]"
                      />
                    </th>
                    <th className="text-start">{isAr ? 'الموظف' : 'Employee'}</th>
                    <th className="text-start">{isAr ? 'البريد الإلكتروني' : 'Email'}</th>
                    <th className="text-start">{isAr ? 'الدور' : 'Role'}</th>
                    <th className="text-start">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="text-start">{isAr ? 'آخر دخول' : 'Last Login'}</th>
                    <th className="text-start">{isAr ? 'تاريخ الانضمام' : 'Joined'}</th>
                    <th className="text-start w-24">{isAr ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="p-12 text-center" style={{ color: 'var(--muted)' }}>
                        <Loader2 className="w-5 h-5 animate-spin inline-block me-2" />
                        {isAr ? 'جاري التحميل...' : 'Loading...'}
                      </td>
                    </tr>
                  ) : pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-14 text-center font-semibold" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'لا توجد سجلات' : 'No records found'}
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row) => {
                      const pill = ROLE_PILL[row.role] || ROLE_PILL.manager;
                      const st = STATUS_STYLE[row.status] || STATUS_STYLE.active;
                      const StatusIcon = st.Icon;
                      const roleLabel = isAr ? row.role_label_ar || row.role_label : row.role_label;
                      return (
                        <tr key={row.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selected.has(row.id)}
                              onChange={() => {
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(row.id)) next.delete(row.id);
                                  else next.add(row.id);
                                  return next;
                                });
                              }}
                              aria-label={row.name}
                              className="rounded accent-[var(--accent)]"
                            />
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black shrink-0"
                                style={{
                                  background: 'color-mix(in srgb, var(--muted) 16%, transparent)',
                                  color: 'var(--text)',
                                }}
                              >
                                {initials(row.name || row.email)}
                              </span>
                              <span className="font-bold truncate">{row.name || '—'}</span>
                            </div>
                          </td>
                          <td style={{ color: 'var(--muted)' }}>{row.email || '—'}</td>
                          <td>
                            <span
                              className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold"
                              style={{ background: pill.bg, color: pill.fg }}
                            >
                              {roleLabel}
                            </span>
                          </td>
                          <td>
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
                              style={{ background: st.bg, color: st.fg }}
                            >
                              <StatusIcon className="w-3 h-3" />
                              {statusLabel(row.status, isAr)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                            {formatWhen(row.last_login_at, locale)}
                          </td>
                          <td className="whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                            {formatDateOnly(row.joined_at, locale)}
                          </td>
                          <td>
                            <div className="flex items-center gap-0.5">
                              {isOwner && !row.locked && row.role !== 'admin' ? (
                              <button
                                type="button"
                                onClick={() => openEdit(row)}
                                className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                                style={{ color: 'var(--muted)' }}
                                aria-label={isAr ? 'تعديل' : 'Edit'}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (menuFor === row.id) {
                                    setMenuFor(null);
                                    menuAnchorRef.current = null;
                                    return;
                                  }
                                  menuAnchorRef.current = e.currentTarget;
                                  setMenuFor(row.id);
                                }}
                                className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                                style={{ color: 'var(--muted)' }}
                                aria-label={isAr ? 'المزيد' : 'More'}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <WindowedPagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={employees.length}
              pageSize={perPage}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPerPage(size);
                setPage(1);
              }}
              isAr={isAr}
              itemLabel={isAr ? 'موظفين' : 'employees'}
              pageSizeOptions={[10, 25, 50]}
            />
          </div>

          <FloatingPopover
            open={Boolean(menuFor)}
            anchorRef={menuAnchorRef}
            onClose={() => {
              setMenuFor(null);
              menuAnchorRef.current = null;
            }}
            width={168}
            align="end"
            estimatedHeight={140}
            className="rounded-xl border shadow-xl py-1"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {(() => {
              const row = employees.find((e) => e.id === menuFor);
              if (!row) return null;
              return (
                <div role="menu">
                  {isOwner && row.status === 'pending' ? (
                    <div className="px-3 py-2 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'بانتظار موافقة المشرف لمرة واحدة' : 'Waiting for one-time Master approval'}
                    </div>
                  ) : null}
                  {isOwner && row.status === 'suspended' && row.approved_at ? (
                    <button
                      type="button"
                      className="w-full text-start px-3 py-2 text-xs font-semibold hover:bg-black/5 cursor-pointer"
                      onClick={() => void setStatus(row, 'active')}
                    >
                      {isAr ? 'تفعيل' : 'Activate'}
                    </button>
                  ) : null}
                  {row.status !== 'suspended' ? (
                    <button
                      type="button"
                      className="w-full text-start px-3 py-2 text-xs font-semibold hover:bg-black/5 cursor-pointer"
                      onClick={() => void setStatus(row, 'suspended')}
                    >
                      {isAr ? 'إيقاف' : 'Suspend'}
                    </button>
                  ) : null}
                  {isOwner && row.role !== 'admin' ? (
                  <button
                    type="button"
                    className="w-full text-start px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    onClick={() => void removeEmployee(row)}
                  >
                    {isAr ? 'إزالة' : 'Remove'}
                  </button>
                  ) : null}
                </div>
              );
            })()}
          </FloatingPopover>

          <div className="u-emp-table-card mt-4">
            <div className="px-4 py-3 font-black text-sm" style={{ borderBottom: '1px solid var(--border)' }}>
              {isAr ? 'سجل النشاط — الدخول والجهاز والموقع' : 'Activity log — login, device, location'}
            </div>
            {activity.length === 0 ? (
              <div className="p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'لا توجد سجلات' : 'No records found'}
              </div>
            ) : (
              <>
              <EmployeeActivityMobile rows={activity} locale={locale} />
              <div className="u-emp-activity-scroll overflow-x-auto">
                <table className="w-full text-sm min-w-[720px]">
                  <thead>
                    <tr>
                      <th className="text-start">{isAr ? 'المستخدم' : 'User'}</th>
                      <th className="text-start">{isAr ? 'الحدث' : 'Event'}</th>
                      <th className="text-start">{isAr ? 'الجهاز' : 'Device'}</th>
                      <th className="text-start">{isAr ? 'الموقع' : 'Location'}</th>
                      <th className="text-start">{isAr ? 'الوقت' : 'Time'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className="font-bold">{row.name || '—'}</div>
                          <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{row.email || '—'}</div>
                        </td>
                        <td>{row.event}</td>
                        <td>{row.device || '—'}</td>
                        <td>{row.location || row.ip || '—'}</td>
                        <td className="whitespace-nowrap">{formatWhen(row.created_at, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
    </div>
  );
};

export default StoreEmployees;
