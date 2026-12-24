import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Check,
  RotateCcw,
  Save,
  Users,
  Lock,
  LayoutGrid,
  Table2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ALL_PERMISSION_MODULES,
  DEFAULT_ROLE_PERMISSIONS,
  useAuth,
} from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { UserRole } from '../../types/hospital';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';

const ROLE_META: Array<{ id: UserRole; label: string; description: string }> = [
  { id: 'super_admin', label: 'Super Admin', description: 'Full hospital administration & system settings' },
  { id: 'doctor', label: 'Doctor', description: 'OPD consultations, prescriptions & clinical EHR' },
  { id: 'nurse', label: 'Nurse', description: 'Wards, vitals, patient care & lab coordination' },
  { id: 'hr_manager', label: 'HR Manager', description: 'Staff master, attendance, leaves & payroll' },
  { id: 'receptionist', label: 'Receptionist', description: 'Patient inward, OPD tokens & billing desk' },
  { id: 'pharmacist', label: 'Pharmacist', description: 'Pharmacy POS, PO, GRN & formulary stock' },
  { id: 'lab_technician', label: 'Lab Technician', description: 'Diagnostics, sample tracking & reports' },
  { id: 'accountant', label: 'Accountant', description: 'Finance, payables, ledger, BRS & statements' },
];

export const RolesPermissionsTab: React.FC = () => {
  const { rolePermissions, setAllRolePermissions, resetRolePermissions, currentRole } = useAuth();
  const { masterUsers } = useHospital();

  const [draft, setDraft] = useState<Record<UserRole, string[]>>(() => {
    const copy = {} as Record<UserRole, string[]>;
    ROLE_META.forEach((r) => {
      copy[r.id] = [...(rolePermissions[r.id] || [])];
    });
    return copy;
  });
  const [selectedRole, setSelectedRole] = useState<UserRole>('doctor');
  const [viewMode, setViewMode] = useState<'role' | 'matrix'>('role');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const copy = {} as Record<UserRole, string[]>;
    ROLE_META.forEach((r) => {
      copy[r.id] = [...(rolePermissions[r.id] || [])];
    });
    setDraft(copy);
  }, [rolePermissions]);

  const userCountByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    (masterUsers || []).forEach((u) => {
      counts[u.role] = (counts[u.role] || 0) + 1;
    });
    return counts;
  }, [masterUsers]);

  const hasChanges = useMemo(() => {
    return ROLE_META.some((r) => {
      const a = [...(draft[r.id] || [])].sort().join(',');
      const b = [...(rolePermissions[r.id] || [])].sort().join(',');
      return a !== b;
    });
  }, [draft, rolePermissions]);

  const totalGrants = useMemo(
    () => ROLE_META.reduce((sum, r) => sum + (draft[r.id]?.length || 0), 0),
    [draft]
  );

  const togglePermission = (role: UserRole, moduleId: string) => {
    if (role === 'super_admin' && moduleId === 'masters') return; // Lock out protection
    setDraft((prev) => {
      const current = prev[role] || [];
      const exists = current.includes(moduleId);
      const next = exists ? current.filter((m) => m !== moduleId) : [...current, moduleId];
      return { ...prev, [role]: next };
    });
  };

  const setRoleAll = (role: UserRole, enableAll: boolean) => {
    setDraft((prev) => {
      if (enableAll) {
        return { ...prev, [role]: ALL_PERMISSION_MODULES.map((m) => m.id) };
      }
      return { ...prev, [role]: role === 'super_admin' ? ['masters'] : ['my_hrm'] };
    });
  };

  const handleSave = () => {
    setAllRolePermissions(draft);
    setToast('Roles & permissions saved! Access controls updated immediately across the app.');
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleReset = () => {
    resetRolePermissions();
    const copy = {} as Record<UserRole, string[]>;
    ROLE_META.forEach((r) => {
      copy[r.id] = [...(DEFAULT_ROLE_PERMISSIONS[r.id] || [])];
    });
    setDraft(copy);
    setToast('Roles & permissions reset to default hospital configuration.');
    window.setTimeout(() => setToast(null), 4000);
  };

  const groupedModules = useMemo(() => {
    const groups: Array<'Core' | 'Clinical' | 'Operations' | 'Administration'> = [
      'Core',
      'Clinical',
      'Operations',
      'Administration',
    ];
    return groups.map((g) => ({
      name: g,
      modules: ALL_PERMISSION_MODULES.filter((m) => m.group === g),
    }));
  }, []);

  const activeRoleMeta = ROLE_META.find((r) => r.id === selectedRole) || ROLE_META[0];
  const activeRolePerms = draft[selectedRole] || [];

  return (
    <div className="space-y-5 font-sans">
      {/* Header & Save Bar */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Roles &amp; Permissions Management
            </h2>
            {hasChanges && (
              <Badge variant="warning" size="sm">Unsaved Changes</Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Configure module access permissions for each hospital role. Changes apply live to sidebar navigation and route guards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('role')}
              className={`px-3 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'role'
                  ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              By Role
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`px-3 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Matrix View
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!hasChanges}
            className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save Permissions
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {toast && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="System Roles" value={ROLE_META.length} subtitle="Configurable RBAC roles" icon={Users} color="blue" />
        <StatCard title="Permission Modules" value={ALL_PERMISSION_MODULES.length} subtitle="Core, Clinical, ERP & HRM" icon={LayoutGrid} color="indigo" />
        <StatCard title="Active Grants" value={totalGrants} subtitle={`Across ${ROLE_META.length} roles`} icon={ShieldCheck} color="emerald" />
        <StatCard
          title="Your Active Role"
          value={ROLE_META.find((r) => r.id === currentRole)?.label || currentRole}
          subtitle={`${draft[currentRole]?.length || 0} modules enabled`}
          icon={Lock}
          color="amber"
        />
      </div>

      {/* Mode 1: Edit By Role */}
      {viewMode === 'role' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Role Picker List */}
          <div className="lg:col-span-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden h-fit">
            <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Select Role to Configure
              </h3>
            </div>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {ROLE_META.map((role) => {
                const active = selectedRole === role.id;
                const permCount = draft[role.id]?.length || 0;
                const users = userCountByRole[role.id] || 0;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRole(role.id)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-l-[3px] border-l-blue-600'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50 border-l-[3px] border-l-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${active ? 'text-blue-700 dark:text-blue-300' : 'text-zinc-900 dark:text-white'}`}>
                        {role.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                        {role.description}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span className="block text-[11px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                        {permCount}/{ALL_PERMISSION_MODULES.length}
                      </span>
                      <span className="block text-[10px] text-zinc-400 tabular-nums">
                        {users} user{users === 1 ? '' : 's'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Role Permission Checkboxes */}
          <div className="lg:col-span-8 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {activeRoleMeta.label} — Module Access
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {activeRoleMeta.description}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setRoleAll(selectedRole, true)}
                  className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium"
                >
                  Allow All
                </button>
                <button
                  type="button"
                  onClick={() => setRoleAll(selectedRole, false)}
                  className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium"
                >
                  Minimal
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {selectedRole === 'super_admin' && (
                <div className="px-3.5 py-2.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Masters &amp; Settings</strong> stays locked on Super Admin to prevent accidental admin lockout.
                  </span>
                </div>
              )}

              {groupedModules.map((group) => (
                <div key={group.name} className="space-y-2.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {group.name}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {group.modules.map((mod) => {
                      const checked = activeRolePerms.includes(mod.id);
                      const locked = selectedRole === 'super_admin' && mod.id === 'masters';
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          disabled={locked}
                          onClick={() => togglePermission(selectedRole, mod.id)}
                          className={`text-left p-3 rounded-lg border transition-all flex items-start justify-between gap-3 ${
                            checked
                              ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-400 dark:border-blue-800'
                              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                          } ${locked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                              {mod.label}
                              {locked && <Lock className="w-3 h-3 text-amber-600" />}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {mod.description}
                            </p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5 border transition-colors ${
                              checked
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-white dark:bg-zinc-950 border-zinc-300 dark:border-zinc-600'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Full Cross-Role Permission Matrix */}
      {viewMode === 'matrix' && (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left text-xs min-w-[960px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[10px] tracking-wide">
                <tr>
                  <th className="py-3 px-4 min-w-[220px] sticky left-0 bg-zinc-50 dark:bg-zinc-900 z-20">
                    Module / Permission
                  </th>
                  {ROLE_META.map((role) => (
                    <th key={role.id} className="py-3 px-2 text-center whitespace-nowrap">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {ALL_PERMISSION_MODULES.map((mod) => (
                  <tr key={mod.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="py-2.5 px-4 sticky left-0 bg-white dark:bg-zinc-950 z-10 border-r border-zinc-200 dark:border-zinc-800">
                      <p className="font-medium text-zinc-900 dark:text-white">{mod.label}</p>
                      <p className="text-[10px] text-zinc-500">{mod.group}</p>
                    </td>
                    {ROLE_META.map((role) => {
                      const checked = (draft[role.id] || []).includes(mod.id);
                      const locked = role.id === 'super_admin' && mod.id === 'masters';
                      return (
                        <td key={role.id} className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            aria-label={`${role.label} - ${mod.label}`}
                            onClick={() => togglePermission(role.id, mod.id)}
                            className={`w-6 h-6 rounded inline-flex items-center justify-center border transition-colors ${
                              checked
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 hover:border-blue-400'
                            } ${locked ? 'opacity-70 cursor-not-allowed' : ''}`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
