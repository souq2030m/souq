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
  Loader2,
  X,
  ArrowRight,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { PortalSelect } from '../../common/PortalSelect';
import { WindowedPagination } from '../../common/WindowedPagination';
import { FloatingPopover } from '../../common/FloatingPopover';
import {
  createStoreEmployee,
  deleteStoreEmployee,
  fetchStoreTeam,
  fetchStoreTeamRoles,
  updateStoreEmployee,
  type EmployeeStatus,
  type StoreEmployee,
  type StoreTeamRole,
} from '../../../services/storeTeamApi';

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

export const StoreEmployees: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<StoreEmployee[]>([]);
  const [stats, setStats] = useState({ total: 0, active: 0, pending: 0, suspended: 0 });
  const [roles, setRoles] = useState<StoreTeamRole[]>([]);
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

  const load = useCallback(async () => {
    if (!storeId) {
      setEmployees([]);
      setStats({ total: 0, active: 0, pending: 0, suspended: 0 });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [team, rolePack] = await Promise.all([
        fetchStoreTeam(storeId, {
          q: q.trim() || undefined,
          role: roleFilter !== 'all' ? roleFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
        }),
        fetchStoreTeamRoles(storeId).catch(() => ({ roles: [] as StoreTeamRole[], modules: [] })),
      ]);
      setEmployees(team.employees);
      setStats(team.stats);
      setRoles(rolePack.roles);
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

  const openAdd = () => {
    setEditing(null);
    setFormName('');
    setFormEmail('');
    // Design: Role dropdown starts as placeholder "Role"
    setFormRole('');
    setMenuFor(null);
    setFormOpen(true);
  };

  const openEdit = (row: StoreEmployee) => {
    setEditing(row);
    setFormName(row.name);
    setFormEmail(row.email);
    setFormRole(row.role);
    setMenuFor(null);
    setFormOpen(true);
  };

  const saveEmployee = async () => {
    if (!storeId || saving) return;
    const name = formName.trim();
    const email = formEmail.trim();
    if (!name || !email) {
      toast(isAr ? 'الاسم والبريد مطلوبان' : 'Name and email are required', 'error');
      return;
    }
    if (!editing && !formRole.trim()) {
      toast(isAr ? 'يرجى اختيار الدور' : 'Please select a role', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateStoreEmployee(storeId, editing.id, { name, role: formRole });
        toast(isAr ? 'تم تحديث الموظف' : 'Employee updated', 'success');
      } else {
        await createStoreEmployee(storeId, { name, email, role: formRole });
        toast(isAr ? 'تمت إضافة الموظف' : 'Employee added', 'success');
      }
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : isAr ? 'تعذر الحفظ' : 'Could not save',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (row: StoreEmployee, status: EmployeeStatus) => {
    if (!storeId) return;
    setMenuFor(null);
    try {
      await updateStoreEmployee(storeId, row.id, { status });
      toast(isAr ? 'تم تحديث الحالة' : 'Status updated', 'success');
      await load();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : isAr ? 'تعذر التحديث' : 'Could not update',
        'error',
      );
    }
  };

  const removeEmployee = async (row: StoreEmployee) => {
    if (!storeId) return;
    setMenuFor(null);
    try {
      await deleteStoreEmployee(storeId, row.id);
      toast(isAr ? 'تمت إزالة الموظف' : 'Employee removed', 'success');
      await load();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Could not remove',
        'error',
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

  const roleOptions = [
    { value: 'all', label: isAr ? 'كل الأدوار' : 'All Roles' },
    ...roles.map((r) => ({ value: r.slug, label: isAr ? r.label_ar : r.label })),
  ];

  const statusOptions = [
    { value: 'all', label: isAr ? 'كل الحالات' : 'All Statuses' },
    { value: 'active', label: isAr ? 'نشط' : 'Active' },
    { value: 'pending', label: isAr ? 'قيد الانتظار' : 'Pending' },
    { value: 'suspended', label: isAr ? 'موقوف' : 'Suspended' },
  ];

  return (
    <div
      className="u-page u-emp-page p-4 sm:p-6 max-w-[1400px] mx-auto min-w-0 w-full flex flex-col"
      style={{ color: 'var(--text)' }}
    >
      {formOpen ? (
        <div className="u-emp-form-card" role="region" aria-label={editing ? (isAr ? 'تعديل موظف' : 'Edit Employee') : isAr ? 'إضافة موظف' : 'Add Employee'}>
          <div className="u-emp-form-card__head flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                disabled={saving}
                onClick={closeForm}
                className="p-1.5 rounded-lg cursor-pointer hover:bg-white/15 text-white shrink-0"
                aria-label={isAr ? 'رجوع' : 'Back'}
              >
                <ArrowRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
              </button>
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
              <span className="u-emp-field__label">{isAr ? 'الدور' : 'Role'}</span>
              <PortalSelect
                value={formRole}
                onChange={setFormRole}
                options={roles.map((r) => ({ value: r.slug, label: isAr ? r.label_ar : r.label }))}
                placeholder={isAr ? 'الدور' : 'Role'}
              />
            </label>
            <div className="u-emp-form-card__foot">
              <button type="button" disabled={saving} onClick={closeForm} className="u-emp-ghost rounded-xl px-4 py-2.5 text-sm">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveEmployee()}
                className="u-emp-cta rounded-xl px-5 py-2.5 text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {isAr ? 'حفظ' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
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
                    <div className="u-emp-kpi__label truncate">{card.label}</div>
                    <div className="u-emp-kpi__value">{loading ? '—' : card.value}</div>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={openAdd} className="u-emp-cta u-emp-cta--lg shrink-0">
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              {isAr ? 'إضافة موظف' : 'Add Employee'}
            </button>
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
            <div className="w-[160px] shrink-0">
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
            <div className="w-[160px] shrink-0">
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
            <div className="overflow-x-auto">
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
                              {row.status === 'active'
                                ? isAr
                                  ? 'نشط'
                                  : 'Active'
                                : row.status === 'pending'
                                  ? isAr
                                    ? 'قيد الانتظار'
                                    : 'Pending'
                                  : isAr
                                    ? 'موقوف'
                                    : 'Suspended'}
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
                              <button
                                type="button"
                                onClick={() => openEdit(row)}
                                className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                                style={{ color: 'var(--muted)' }}
                                aria-label={isAr ? 'تعديل' : 'Edit'}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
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
                  {row.status !== 'active' ? (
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
                  <button
                    type="button"
                    className="w-full text-start px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    onClick={() => void removeEmployee(row)}
                  >
                    {isAr ? 'إزالة' : 'Remove'}
                  </button>
                </div>
              );
            })()}
          </FloatingPopover>
        </>
      )}
    </div>
  );
};

export default StoreEmployees;
