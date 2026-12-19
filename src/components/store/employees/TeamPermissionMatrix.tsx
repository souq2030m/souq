import React from 'react';
import type { RolePermissionCell, TeamModule } from '../../../services/storeTeamApi';

type PermKey = keyof RolePermissionCell;

type Props = {
  modules: TeamModule[];
  draft: Record<string, RolePermissionCell>;
  isAr: boolean;
  locked?: boolean;
  hideDelete?: boolean;
  onCell: (modId: string, key: PermKey, value: boolean) => void;
};

function emptyPerm(): RolePermissionCell {
  return { view: false, create: false, edit: false, delete: false };
}

export const TeamPermissionMatrix: React.FC<Props> = ({
  modules,
  draft,
  isAr,
  locked,
  hideDelete,
  onCell,
}) => {
  const keys: PermKey[] = hideDelete ? ['view', 'create', 'edit'] : ['view', 'create', 'edit', 'delete'];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[560px]">
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border)' }}>
            <th className="text-start p-2 text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
              {isAr ? 'الصفحة' : 'Page'}
            </th>
            {keys.map((key) => (
              <th key={key} className="p-2 text-center text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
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
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((mod) => {
            const cell = draft[mod.id] || emptyPerm();
            return (
              <tr key={mod.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td className="p-2 font-bold text-sm">{isAr ? mod.label_ar : mod.label}</td>
                {keys.map((key) => (
                  <td key={key} className="p-2 text-center">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={Boolean(cell[key])}
                      onChange={(e) => onCell(mod.id, key, e.target.checked)}
                      className="rounded accent-[var(--accent)] w-4 h-4 cursor-pointer disabled:opacity-40"
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
