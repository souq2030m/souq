import { apiFetch } from '../api/client';

export type EmployeeStatus = 'active' | 'pending' | 'suspended';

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

export type RolePermissionCell = {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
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
};

export type TeamModule = {
  id: string;
  label: string;
  label_ar: string;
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
  body: { name: string; email: string; role: string },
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
  body: Partial<{ name: string; role: string; status: EmployeeStatus }>,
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

export async function fetchStoreTeamRoles(
  storeId: string,
): Promise<{ roles: StoreTeamRole[]; modules: TeamModule[] }> {
  const res = await apiFetch<RolesResponse>('/store/team/roles', teamFetchOpts(storeId));
  return {
    roles: Array.isArray(res?.data) ? res.data : [],
    modules: Array.isArray(res?.modules) ? res.modules : [],
  };
}
