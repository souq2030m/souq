import { apiFetch } from '../api/client';

export type EmployeeStatus = 'active' | 'pending' | 'suspended';

export type RolePermissionCell = {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
};

export type StoreEmployee = {
  id: string;
  store_id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  role_label: string;
  role_label_ar: string;
  status: EmployeeStatus;
  locked?: boolean;
  permissions?: Record<string, RolePermissionCell>;
  approved_at?: string | null;
  last_login_at: string | null;
  joined_at: string | null;
  updated_at: string | null;
};

export type EmployeeStats = {
  total: number;
  active: number;
  pending: number;
  suspended: number;
};

export type StoreTeamRole = {
  slug: string;
  label: string;
  label_ar: string;
  description: string;
  description_ar: string;
  user_count: number;
  permissions: Record<string, RolePermissionCell>;
  system: boolean;
  locked?: boolean;
};

export type TeamModule = {
  id: string;
  label: string;
  label_ar: string;
  group?: string;
};

export type TeamActivityRow = {
  id: string;
  email: string | null;
  name: string | null;
  event: string;
  ip: string | null;
  device: string | null;
  location: string | null;
  created_at: string | null;
};

export type MasterPendingEmployee = {
  id: string;
  store_id: string;
  store_name?: string | null;
  name?: string | null;
  email?: string | null;
  role: string;
  status: string;
  joined_at?: string | null;
};

type TeamListResponse = {
  data?: StoreEmployee[];
  meta?: Partial<EmployeeStats>;
  store_id?: string;
};

type RolesResponse = {
  data?: StoreTeamRole[];
  modules?: TeamModule[];
  store_id?: string;
};

/** DEV: force Vite `/api` (local MySQL middleware) — live Hostinger still 404 until deploy:api. */
function teamFetchOpts(storeId: string) {
  return {
    storeId,
    portal: 'store' as const,
    ...(import.meta.env.DEV ? { baseUrl: '/api' } : {}),
  };
}

export async function fetchStoreTeam(
  storeId: string,
  opts?: { q?: string; role?: string; status?: string },
): Promise<{ employees: StoreEmployee[]; stats: EmployeeStats }> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.role) params.set('role', opts.role);
  if (opts?.status) params.set('status', opts.status);
  const qs = params.toString();
  const path = qs ? `/store/team?${qs}` : '/store/team';
  const res = await apiFetch<TeamListResponse>(path, teamFetchOpts(storeId));
  const employees = Array.isArray(res?.data) ? res.data : [];
  const stats: EmployeeStats = {
    total: Number(res?.meta?.total ?? employees.length) || 0,
    active: Number(res?.meta?.active ?? 0) || 0,
    pending: Number(res?.meta?.pending ?? 0) || 0,
    suspended: Number(res?.meta?.suspended ?? 0) || 0,
  };
  return { employees, stats };
}

export async function createStoreEmployee(
  storeId: string,
  body: { name: string; email: string; role: string; permissions?: Record<string, RolePermissionCell> },
): Promise<StoreEmployee> {
  const res = await apiFetch<{ data?: StoreEmployee }>('/store/team', {
    method: 'POST',
    ...teamFetchOpts(storeId),
    body,
  });
  if (!res?.data?.id) {
    throw new Error('Could not add employee');
  }
  return res.data;
}

export async function updateStoreEmployee(
  storeId: string,
  id: string,
  body: Partial<{ name: string; role: string; status: EmployeeStatus; permissions: Record<string, RolePermissionCell> }>,
): Promise<StoreEmployee> {
  const res = await apiFetch<{ data?: StoreEmployee }>(`/store/team/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    ...teamFetchOpts(storeId),
    body,
  });
  if (!res?.data?.id) {
    throw new Error('Could not update employee');
  }
  return res.data;
}

export async function deleteStoreEmployee(storeId: string, id: string): Promise<void> {
  await apiFetch(`/store/team/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ...teamFetchOpts(storeId),
  });
}

/** System roles a store owner can assign — same slugs as the team API catalog. */
export const STORE_ASSIGNABLE_ROLES: StoreTeamRole[] = [
  { slug: 'manager', label: 'Manager', label_ar: 'مدير', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'developer', label: 'Developer', label_ar: 'مطوّر', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'seo', label: 'SEO', label_ar: 'تحسين محركات البحث', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'marketing', label: 'Marketing', label_ar: 'التسويق', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'content', label: 'Content', label_ar: 'المحتوى', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'sales', label: 'Sales', label_ar: 'المبيعات', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
  { slug: 'support', label: 'Support', label_ar: 'الدعم', description: '', description_ar: '', user_count: 0, permissions: {}, system: true },
];

export async function fetchStoreTeamRoles(
  storeId: string,
): Promise<{ roles: StoreTeamRole[]; modules: TeamModule[] }> {
  const res = await apiFetch<RolesResponse & { roles?: StoreTeamRole[] }>('/store/team/roles', teamFetchOpts(storeId));
  const roles = Array.isArray(res?.data) ? res.data : Array.isArray(res?.roles) ? res.roles : [];
  return {
    roles: roles.length > 0 ? roles : STORE_ASSIGNABLE_ROLES,
    modules: Array.isArray(res?.modules) ? res.modules : [],
  };
}

export async function saveStoreTeamRolePermissions(
  storeId: string,
  role: string,
  permissions: Record<string, RolePermissionCell>,
): Promise<void> {
  await apiFetch(`/store/team/roles/${encodeURIComponent(role)}`, {
    method: 'PUT',
    ...teamFetchOpts(storeId),
    body: { permissions },
  });
}

export async function fetchStoreTeamActivity(storeId: string): Promise<TeamActivityRow[]> {
  const res = await apiFetch<{ data?: TeamActivityRow[] }>('/store/team/activity', teamFetchOpts(storeId));
  return Array.isArray(res?.data) ? res.data : [];
}

export async function fetchMasterPendingEmployees(): Promise<MasterPendingEmployee[]> {
  const res = await apiFetch<{ data?: MasterPendingEmployee[] }>('/master/team/pending', {
    portal: 'master',
  });
  return Array.isArray(res?.data) ? res.data : [];
}

export async function approveMasterEmployee(id: string): Promise<void> {
  await apiFetch(`/master/team/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    portal: 'master',
  });
}

export async function rejectMasterEmployee(id: string): Promise<void> {
  await apiFetch(`/master/team/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    portal: 'master',
  });
}
