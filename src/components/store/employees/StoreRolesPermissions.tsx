import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Package,
  ShoppingCart,
  CreditCard,
  Headset,
  LayoutDashboard,
  Boxes,
  Megaphone,
  RotateCcw,
  BarChart3,
  Settings,
  MoreHorizontal,
  Copy,
  Trash2,
  Check,
  Loader2,
  Plus,
  Pencil,
  X,
  ArrowRight,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { PortalSelect } from '../../common/PortalSelect';
import {
  createStoreEmployee,
  fetchStoreTeam,
  fetchStoreTeamRoles,
  saveStoreTeamRolePermissions,
  STORE_ASSIGNABLE_ROLES,
  updateStoreEmployee,
  type RolePermissionCell,
  type StoreEmployee,
  type StoreTeamRole,
  type TeamModule,
} from '../../../services/storeTeamApi';
import { emailGuardMessage, guardStorefrontEmail } from '../../../utils/emailGuard';

type Props = {
  onNavigateEmployees?: () => void;
};

type PermKey = keyof RolePermissionCell;

const ROLE_ICONS: Record<string, React.ElementType> = {
  admin: Users,
  manager: Users,
  content: Package,
  sales: ShoppingCart,
  marketing: Megaphone,
  support: Headset,
  developer: Settings,
  seo: BarChart3,
};

const MODULE_ICONS: Record<string, React.ElementType> = {
  dashboard: LayoutDashboard,
  products: Package,
  inventory: Boxes,
  orders: ShoppingCart,
  customers: Users,
  marketing: Megaphone,
  payments: CreditCard,
  refunds: RotateCcw,
  reports: BarChart3,
  settings: Settings,
};

function emptyPerm(): RolePermissionCell {
  return { view: false, create: false, edit: false, delete: false };
}

function clonePerms(
  src: Record<string, RolePermissionCell>,
): Record<string, RolePermissionCell> {
  const out: Record<string, RolePermissionCell> = {};
  for (const [k, v] of Object.entries(src || {})) {
    out[k] = { ...emptyPerm(), ...v };
  }
  return out;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export const StoreRolesPermissions: React.FC<Props> = ({ onNavigateEmployees }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<StoreTeamRole[]>([]);
  const [modules, setModules] = useState<TeamModule[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [draft, setDraft] = useState<Record<string, RolePermissionCell>>({});
  const [baseline, setBaseline] = useState<Record<string, RolePermissionCell>>({});
  const [tab, setTab] = useState<'permissions' | 'users' | 'details'>('permissions');
  const [dirty, setDirty] = useState(false);
  const [roleUsers, setRoleUsers] = useState<StoreEmployee[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  /** Inline add/edit on Users tab — same Roles card, no popup modal */
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StoreEmployee | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  const load = useCallback(async () => {
    if (!storeId) {
      setRoles([]);
      setModules([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const pack = await fetchStoreTeamRoles(storeId);
      setRoles(pack.roles.length > 0 ? pack.roles : STORE_ASSIGNABLE_ROLES);
      setModules(pack.modules);
      const prefer =
        pack.roles.find((r) => r.slug === 'manager')?.slug || pack.roles[0]?.slug || '';
      setSelectedSlug((prev) => prev || prefer);
    } catch (err) {
      setRoles(STORE_ASSIGNABLE_ROLES);
      setModules([]);
      toast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تحميل الأدوار'
            : 'Could not load roles',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, isAr, toast]);

  const loadRoleUsers = useCallback(
    async (roleSlug: string) => {
      if (!storeId || !roleSlug) {
        setRoleUsers([]);
        return;
      }
      setUsersLoading(true);
      try {
        const team = await fetchStoreTeam(storeId, { role: roleSlug });
        setRoleUsers(team.employees);
      } catch {
        setRoleUsers([]);
      } finally {
        setUsersLoading(false);
      }
    },
    [storeId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => roles.find((r) => r.slug === selectedSlug) || roles[0] || null,
    [roles, selectedSlug],
  );

  useEffect(() => {
    if (!selected) {
      setDraft({});
      setBaseline({});
      setDirty(false);
      return;
    }
    const next = clonePerms(selected.permissions);
    setDraft(next);
    setBaseline(clonePerms(selected.permissions));
    setDirty(false);
    setTab('permissions');
    setUserFormOpen(false);
    setEditingUser(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset draft only when role slug changes
  }, [selectedSlug]);

  useEffect(() => {
    if (tab === 'users' && selectedSlug) {
      void loadRoleUsers(selectedSlug);
    }
  }, [tab, selectedSlug, loadRoleUsers]);

  const closeUserForm = () => {
    if (savingUser) return;
    setUserFormOpen(false);
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole(selectedSlug || '');
  };

  const openAddUser = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole(selectedSlug || '');
    setUserFormOpen(true);
  };

  const openEditUser = (row: StoreEmployee) => {
    setEditingUser(row);
    setFormName(row.name);
    setFormEmail(row.email);
    setFormRole(row.role);
    setUserFormOpen(true);
  };

  const saveUser = async () => {
    if (!storeId || savingUser) return;
    const name = formName.trim();
    const email = formEmail.trim();
    const role = formRole.trim() || selectedSlug;
    if (!name || !email) {
      toast(isAr ? 'الاسم والبريد مطلوبان' : 'Name and email are required', 'error');
      return;
    }
    const guarded = guardStorefrontEmail(email);
    if (!editingUser && !guarded.ok) {
      toast(emailGuardMessage(guarded.code, isAr), 'error');
      return;
    }
    if (!role) {
      toast(isAr ? 'يرجى اختيار الدور' : 'Please select a role', 'error');
      return;
    }
    setSavingUser(true);
    try {
      if (editingUser) {
        await updateStoreEmployee(storeId, editingUser.id, { name, role });
        toast(isAr ? 'تم تحديث الموظف' : 'Employee updated', 'success');
      } else {
        await createStoreEmployee(storeId, { name, email: guarded.ok ? guarded.email : email, role });
        toast(isAr ? 'تمت إضافة الموظف' : 'Employee added', 'success');
      }
      setUserFormOpen(false);
      setEditingUser(null);
      await Promise.all([load(), loadRoleUsers(selectedSlug)]);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : isAr ? 'تعذر الحفظ' : 'Could not save',
        'error',
      );
    } finally {
      setSavingUser(false);
    }
  };

  const setCell = (modId: string, key: PermKey, value: boolean) => {
    setDraft((prev) => {
      const row = { ...(prev[modId] || emptyPerm()), [key]: value };
      return { ...prev, [modId]: row };
    });
    setDirty(true);
  };

  const setColumnAll = (key: PermKey, value: boolean) => {
    setDraft((prev) => {
      const next = { ...prev };
      for (const mod of modules) {
        next[mod.id] = { ...(next[mod.id] || emptyPerm()), [key]: value };
      }
      return next;
    });
    setDirty(true);
  };

  const columnAllChecked = (key: PermKey): boolean => {
    if (modules.length === 0) return false;
    return modules.every((m) => Boolean(draft[m.id]?.[key]));
  };

  const discard = () => {
    setDraft(clonePerms(baseline));
    setDirty(false);
  };

  const saveLocal = async () => {
    if (!storeId || !selected) return;
    if (selected.slug === 'admin' || selected.locked) {
      toast(isAr ? 'دور مالك المتجر مقفل ولا يمكن تغييره' : 'The store owner role is locked and cannot be changed', 'error');
      return;
    }
    try {
      await saveStoreTeamRolePermissions(storeId, selected.slug, draft);
      setRoles((prev) =>
        prev.map((r) =>
          r.slug === selected.slug ? { ...r, permissions: clonePerms(draft) } : r,
        ),
      );
      setBaseline(clonePerms(draft));
      setDirty(false);
      toast(isAr ? 'تم حفظ الصلاحيات' : 'Permissions saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر الحفظ' : 'Could not save', 'error');
    }
  };

  const RoleIcon = selected ? ROLE_ICONS[selected.slug] || Users : Users;

  return (
    <div
      className="u-page u-emp-page p-4 sm:p-6 max-w-[1400px] mx-auto min-w-0 w-full flex flex-col"
      style={{ color: 'var(--text)' }}
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20" style={{ color: 'var(--muted)' }}>
          <Loader2 className="w-5 h-5 animate-spin" />
          {isAr ? 'جاري التحميل...' : 'Loading...'}
        </div>
      ) : roles.length === 0 ? (
        <div className="u-roles-card p-12 text-center font-semibold" style={{ color: 'var(--muted)' }}>
          {isAr ? 'لا توجد سجلات' : 'No records found'}
        </div>
      ) : (
        <div className="u-roles-layout">
          <div className="u-roles-card">
            <div
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <h3 className="text-sm font-black">
                {isAr ? `الأدوار (${roles.length})` : `Roles (${roles.length})`}
              </h3>
              <button
                type="button"
                disabled
                title={isAr ? 'قريباً — أدوار مخصصة' : 'Coming soon — custom roles'}
                className="u-emp-cta text-[11px] py-1.5 px-3 opacity-70 cursor-not-allowed"
              >
                + {isAr ? 'إضافة دور' : 'Add Role'}
              </button>
            </div>
            <div className="p-2.5 space-y-1.5 max-h-[70vh] overflow-y-auto">
              {roles.map((role) => {
                const Icon = ROLE_ICONS[role.slug] || Users;
                const active = selected?.slug === role.slug;
                return (
                  <button
                    key={role.slug}
                    type="button"
                    onClick={() => setSelectedSlug(role.slug)}
                    className={`u-roles-item ${active ? 'is-active' : ''}`}
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>
                          {isAr ? role.label_ar : role.label}
                        </span>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            background: 'color-mix(in srgb, var(--muted) 14%, transparent)',
                            color: 'var(--muted)',
                          }}
                        >
                          {role.user_count}{' '}
                          {isAr ? 'مستخدم' : role.user_count === 1 ? 'User' : 'Users'}
                        </span>
                      </span>
                      <span className="block text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--muted)' }}>
                        {isAr ? role.description_ar : role.description}
                      </span>
                    </span>
                    <MoreHorizontal className="w-4 h-4 shrink-0 opacity-35 mt-1" style={{ color: 'var(--muted)' }} />
                  </button>
                );
              })}
            </div>
          </div>

          {selected ? (
            <div className="u-roles-card min-w-0">
              <div className="px-4 sm:px-5 py-4 border-b flex flex-col sm:flex-row sm:items-start justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <RoleIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-black truncate">
                      {isAr ? selected.label_ar : selected.label}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                      {isAr ? selected.description_ar : selected.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button type="button" disabled className="u-emp-ghost text-xs opacity-50 cursor-not-allowed">
                    <Copy className="w-3.5 h-3.5" />
                    {isAr ? 'نسخ الدور' : 'Duplicate Role'}
                  </button>
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold opacity-50 cursor-not-allowed"
                    style={{ background: 'rgba(244,63,94,0.1)', color: '#be123c' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {isAr ? 'حذف الدور' : 'Delete Role'}
                  </button>
                </div>
              </div>

              <div className="px-4 sm:px-5 pt-3.5 flex gap-2 flex-wrap">
                {(
                  [
                    { id: 'permissions' as const, label: isAr ? 'الصلاحيات' : 'Permissions' },
                    {
                      id: 'users' as const,
                      label: isAr ? `المستخدمون (${selected.user_count})` : `Users (${selected.user_count})`,
                    },
                    { id: 'details' as const, label: isAr ? 'تفاصيل الدور' : 'Role Details' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`u-roles-tab ${tab === t.id ? 'is-active' : ''}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {tab === 'permissions' ? (
                <>
                  <div className="overflow-x-auto px-2 sm:px-4 py-3">
                    <table className="w-full text-sm min-w-[560px]">
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                          <th className="text-start p-3 text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
                            {isAr ? 'القسم' : 'Module'}
                          </th>
                          {(['view', 'create', 'edit', 'delete'] as PermKey[]).map((key) => (
                            <th key={key} className="p-3 text-center text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
                              <div className="flex flex-col items-center gap-1.5">
                                <span>
                                  {key === 'view'
                                    ? isAr
                                      ? 'عرض'
                                      : 'View'
                                    : key === 'create'
                                      ? isAr
                                        ? 'إنشاء'
                                        : 'Create'
                                      : key === 'edit'
                                        ? isAr
                                          ? 'تعديل'
                                          : 'Edit'
                                        : isAr
                                          ? 'حذف'
                                          : 'Delete'}
                                </span>
                                {key !== 'delete' ? (
                                  <input
                                    type="checkbox"
                                    checked={columnAllChecked(key)}
                                    onChange={(e) => setColumnAll(key, e.target.checked)}
                                    className="rounded accent-[var(--accent)]"
                                    aria-label={key}
                                  />
                                ) : null}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {modules.map((mod) => {
                          const Icon = MODULE_ICONS[mod.id] || Package;
                          const cell = draft[mod.id] || emptyPerm();
                          return (
                            <tr key={mod.id} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td className="p-3">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                                    style={{
                                      background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                                      color: 'var(--accent)',
                                    }}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <span className="font-bold text-sm">
                                    {isAr ? mod.label_ar : mod.label}
                                  </span>
                                </div>
                              </td>
                              {(['view', 'create', 'edit', 'delete'] as PermKey[]).map((key) => (
                                <td key={key} className="p-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(cell[key])}
                                    disabled={selected.slug === 'admin' || selected.locked || (selected.slug === 'manager' && key === 'delete')}
                                    onChange={(e) => setCell(mod.id, key, e.target.checked)}
                                    className="rounded accent-[var(--accent)] w-4 h-4 cursor-pointer"
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div
                    className="flex items-center justify-end gap-2 px-4 py-3 border-t"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      disabled={!dirty}
                      onClick={discard}
                      className="u-emp-ghost text-xs disabled:opacity-40"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isAr ? 'تجاهل التغييرات' : 'Discard Changes'}
                    </button>
                    <button
                      type="button"
                      disabled={!dirty}
                      onClick={() => void saveLocal()}
                      className="unity-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {isAr ? 'حفظ التغييرات' : 'Save Changes'}
                    </button>
                  </div>
                </>
              ) : tab === 'users' ? (
                userFormOpen ? (
                  <div className="u-roles-user-form">
                    <div className="u-roles-user-form__head flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          disabled={savingUser}
                          onClick={closeUserForm}
                          className="p-1.5 rounded-lg cursor-pointer hover:bg-white/15 text-white shrink-0"
                          aria-label={isAr ? 'رجوع' : 'Back'}
                        >
                          <ArrowRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
                        </button>
                        <h4 className="text-sm font-black text-white m-0 truncate">
                          {editingUser
                            ? isAr
                              ? 'تعديل موظف'
                              : 'Edit Employee'
                            : isAr
                              ? 'إضافة موظف'
                              : 'Add Employee'}
                        </h4>
                      </div>
                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={closeUserForm}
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
                          disabled={Boolean(editingUser)}
                          onChange={(e) => setFormEmail(e.target.value)}
                          autoComplete="email"
                          className={editingUser ? 'opacity-60' : undefined}
                        />
                      </label>
                      <label className="u-emp-field">
                        <span className="u-emp-field__label">{isAr ? 'الدور' : 'Role'}</span>
                        <PortalSelect
                          value={formRole}
                          onChange={setFormRole}
                          options={(roles.length > 0 ? roles : STORE_ASSIGNABLE_ROLES)
                            .filter((r) => r.slug !== 'admin')
                            .map((r) => {
                              const Icon = ROLE_ICONS[r.slug] || Users;
                              return {
                                value: r.slug,
                                label: isAr ? r.label_ar : r.label,
                                icon: <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />,
                              };
                            })}
                          placeholder={isAr ? 'اختر الدور' : 'Select role'}
                        />
                      </label>
                      <div className="u-emp-form-card__foot">
                        <button
                          type="button"
                          disabled={savingUser}
                          onClick={closeUserForm}
                          className="u-emp-ghost rounded-xl px-4 py-2.5 text-sm"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={savingUser}
                          onClick={() => void saveUser()}
                          className="u-emp-cta rounded-xl px-5 py-2.5 text-sm disabled:opacity-50"
                        >
                          {savingUser ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                          {isAr ? 'حفظ' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold m-0" style={{ color: 'var(--muted)' }}>
                        {isAr
                          ? `المستخدمون في دور «${selected.label_ar}»`
                          : `Users with role “${selected.label}”`}
                      </p>
                      <button type="button" onClick={openAddUser} className="u-emp-cta text-[11px] py-1.5 px-3">
                        <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                        {isAr ? 'إضافة موظف' : 'Add Employee'}
                      </button>
                    </div>
                    {usersLoading ? (
                      <div className="flex items-center justify-center gap-2 py-10" style={{ color: 'var(--muted)' }}>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {isAr ? 'جاري التحميل...' : 'Loading...'}
                      </div>
                    ) : roleUsers.length === 0 ? (
                      <div className="py-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'لا يوجد موظفون بهذا الدور' : 'No employees with this role'}
                        {onNavigateEmployees ? (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={onNavigateEmployees}
                              className="text-xs font-bold underline cursor-pointer"
                              style={{ color: 'var(--accent)' }}
                            >
                              {isAr ? 'فتح الموظفين' : 'Open Employees'}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <ul className="m-0 p-0 list-none space-y-2">
                        {roleUsers.map((row) => (
                          <li
                            key={row.id}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 border"
                            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                          >
                            <span
                              className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black shrink-0"
                              style={{
                                background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                                color: 'var(--accent)',
                              }}
                            >
                              {initials(row.name || row.email)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold truncate">{row.name || '—'}</span>
                              <span className="block text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                {row.email || '—'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditUser(row)}
                              className="p-2 rounded-lg cursor-pointer hover:opacity-80"
                              style={{ color: 'var(--muted)' }}
                              aria-label={isAr ? 'تعديل' : 'Edit'}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              ) : (
                <div className="p-5 space-y-3 text-sm">
                  <div>
                    <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'المعرّف' : 'Slug'}
                    </div>
                    <div className="font-bold">{selected.slug}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'النوع' : 'Type'}
                    </div>
                    <div className="font-bold">
                      {selected.system
                        ? isAr
                          ? 'دور نظام'
                          : 'System role'
                        : isAr
                          ? 'مخصص'
                          : 'Custom'}
                    </div>
                  </div>
                  <p style={{ color: 'var(--muted)' }}>
                    {isAr ? selected.description_ar : selected.description}
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default StoreRolesPermissions;
