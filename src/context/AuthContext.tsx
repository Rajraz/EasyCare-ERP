import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { UserRole, Staff, MasterUser } from '../types/hospital';
import { useHospital } from './HospitalContext';

export interface AuthContextType {
  isAuthenticated: boolean;
  currentUser: Staff & Partial<MasterUser>;
  currentMasterUser: MasterUser | null;
  currentRole: UserRole;
  login: (usernameOrEmail: string, password: string) => { success: boolean; message?: string };
  logout: () => void;
  switchRole: (role: UserRole) => void;
  allStaff: Staff[];
  hasAccess: (module: string) => boolean;
  rolePermissions: Record<UserRole, string[]>;
  updateRolePermissions: (role: UserRole, modules: string[]) => void;
  setAllRolePermissions: (next: Record<UserRole, string[]>) => void;
  resetRolePermissions: () => void;
  sessionError: string | null;
  clearSessionError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const ALL_PERMISSION_MODULES: Array<{
  id: string;
  label: string;
  description: string;
  group: 'Core' | 'Clinical' | 'Operations' | 'Administration';
}> = [
  { id: 'dashboard', label: 'Dashboard', description: 'Hospital KPIs, occupancy & alerts', group: 'Core' },
  { id: 'patients', label: 'Patients & EMR', description: 'Patient registration & medical records', group: 'Clinical' },
  { id: 'opd_tokens', label: 'OPD Tokens', description: 'Daily token queue & inward board', group: 'Clinical' },
  { id: 'doctor', label: 'Doctor Desk', description: 'Consultations, prescriptions & hold for lab', group: 'Clinical' },
  { id: 'wards', label: 'Wards & Beds', description: 'IPD beds, admission & discharge', group: 'Clinical' },
  { id: 'laboratory', label: 'Laboratory (LIS)', description: 'Lab orders, samples & reports', group: 'Clinical' },
  { id: 'pharmacy', label: 'Pharmacy', description: 'POS billing, PO, GRN & clearance', group: 'Operations' },
  { id: 'billing', label: 'Billing & Claims', description: 'Patient invoices & cashier desk', group: 'Operations' },
  { id: 'finance', label: 'Finance & ERP', description: 'PO, GRN, Debit Notes, BRS, P&L & Balance Sheet', group: 'Operations' },
  { id: 'reports', label: 'Reports', description: 'Product stock, sales & supplier reports', group: 'Operations' },
  { id: 'operations', label: 'Operations & OT', description: 'Ambulance fleet & OT schedules', group: 'Operations' },
  { id: 'my_hrm', label: 'My HRM (Self-Service)', description: 'My Attendance, My Leave & Permission', group: 'Administration' },
  { id: 'hrm', label: 'HRM Administration', description: 'Staff master, attendance, late, leave & payroll', group: 'Administration' },
  { id: 'masters', label: 'Masters & Settings', description: 'Users, roles, wards, formulary & profile', group: 'Administration' },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  super_admin: ['dashboard', 'patients', 'opd_tokens', 'wards', 'hrm', 'my_hrm', 'doctor', 'pharmacy', 'laboratory', 'billing', 'finance', 'reports', 'operations', 'masters'],
  doctor: ['dashboard', 'patients', 'opd_tokens', 'wards', 'my_hrm', 'doctor', 'laboratory', 'pharmacy', 'masters'],
  nurse: ['dashboard', 'patients', 'opd_tokens', 'wards', 'my_hrm', 'doctor', 'laboratory'],
  hr_manager: ['dashboard', 'hrm', 'my_hrm', 'masters'],
  receptionist: ['dashboard', 'patients', 'opd_tokens', 'wards', 'my_hrm', 'billing'],
  pharmacist: ['dashboard', 'pharmacy', 'billing', 'reports', 'my_hrm', 'masters'],
  lab_technician: ['dashboard', 'laboratory', 'my_hrm', 'masters'],
  accountant: ['dashboard', 'billing', 'finance', 'reports', 'hrm', 'my_hrm', 'masters'],
};

const AUTH_STORAGE_KEY = 'hosperp_auth_session_user_id';
const ROLE_PERMS_STORAGE_KEY = 'hosperp_role_permissions_v1';

const loadRolePermissions = (): Record<UserRole, string[]> => {
  try {
    const raw = localStorage.getItem(ROLE_PERMS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ROLE_PERMISSIONS };
    const parsed = JSON.parse(raw) as Partial<Record<UserRole, string[]>>;
    const merged: Record<UserRole, string[]> = { ...DEFAULT_ROLE_PERMISSIONS };
    (Object.keys(DEFAULT_ROLE_PERMISSIONS) as UserRole[]).forEach((role) => {
      if (Array.isArray(parsed[role])) {
        merged[role] = Array.from(new Set(parsed[role]));
      }
    });
    // Safety: keep Masters access on super_admin so admin cannot lock out RBAC
    if (!merged.super_admin.includes('masters')) {
      merged.super_admin = [...merged.super_admin, 'masters'];
    }
    return merged;
  } catch {
    return { ...DEFAULT_ROLE_PERMISSIONS };
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { masterUsers, staff, updateMasterUser } = useHospital();

  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [sessionError, setSessionError] = useState<string | null>(null);
  const [rolePermissions, setRolePermissions] = useState<Record<UserRole, string[]>>(loadRolePermissions);

  useEffect(() => {
    try {
      localStorage.setItem(ROLE_PERMS_STORAGE_KEY, JSON.stringify(rolePermissions));
    } catch (e) {
      console.error(e);
    }
  }, [rolePermissions]);

  // Find active MasterUser from live HospitalContext masterUsers
  const currentMasterUser = useMemo(() => {
    if (!sessionUserId) return null;
    return masterUsers.find((u) => u.id === sessionUserId) || null;
  }, [sessionUserId, masterUsers]);

  const [currentRole, setCurrentRole] = useState<UserRole>('super_admin');

  // Verify and enforce live active status and web access
  useEffect(() => {
    if (sessionUserId && currentMasterUser) {
      if (currentMasterUser.status === 'inactive') {
        setSessionError(`Session Ended: Your account (${currentMasterUser.username}) has been marked INACTIVE by administrator. Login is disabled.`);
        setSessionUserId(null);
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } catch (e) {
          console.error(e);
        }
      } else if (!currentMasterUser.allowWebAccess) {
        setSessionError(`Session Ended: Web Access has been revoked for account (${currentMasterUser.username}). Only Mobile App access is permitted.`);
        setSessionUserId(null);
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } catch (e) {
          console.error(e);
        }
      } else {
        // Keep role in sync with master user unless user switches it explicitly
        setCurrentRole(currentMasterUser.role);
      }
    } else if (sessionUserId && !currentMasterUser) {
      // User was deleted
      setSessionUserId(null);
      try {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch (e) {
        console.error(e);
      }
    }
  }, [sessionUserId, currentMasterUser]);

  // Construct staff-compatible currentUser
  const currentUser: Staff & Partial<MasterUser> = useMemo(() => {
    if (currentMasterUser) {
      const linkedStaff = staff.find(
        (s) => s.id === currentMasterUser.staffId || s.employeeId === currentMasterUser.employeeId
      );

      return {
        id: linkedStaff?.id || currentMasterUser.id,
        employeeId: linkedStaff?.employeeId || currentMasterUser.employeeId || 'USR-001',
        firstName: currentMasterUser.firstName,
        lastName: currentMasterUser.lastName,
        email: currentMasterUser.email,
        phone: currentMasterUser.phone,
        role: currentRole,
        departmentId: currentMasterUser.departmentId || linkedStaff?.departmentId || 'dept-7',
        departmentName: currentMasterUser.department || linkedStaff?.departmentName || 'Administration',
        designation: currentMasterUser.designation,
        licenseNumber: linkedStaff?.licenseNumber || 'SYS-AUTH',
        specialization: currentMasterUser.specialization || linkedStaff?.specialization || 'Clinical Operations',
        joiningDate: linkedStaff?.joiningDate || currentMasterUser.createdAt,
        basicSalary: linkedStaff?.basicSalary || 85000,
        shiftTiming: linkedStaff?.shiftTiming || '09:00 AM - 05:00 PM',
        isActive: currentMasterUser.status === 'active',
        isAttendanceRequired: currentMasterUser.isAttendanceRequired !== false,
        attendancePrivilege: currentMasterUser.attendancePrivilege || linkedStaff?.attendancePrivilege || 'both',
        username: currentMasterUser.username,
        allowWebAccess: currentMasterUser.allowWebAccess,
        allowMobileAccess: currentMasterUser.allowMobileAccess,
        status: currentMasterUser.status,
      };
    }

    // Fallback when not logged in
    const firstStaff = staff[0] || {
      id: 'staff-fallback',
      employeeId: 'EMP-001',
      firstName: 'Dr. Arvind',
      lastName: 'Swaminathan',
      email: 'admin@hosperp.in',
      phone: '+91 98450 11001',
      role: 'super_admin' as UserRole,
      departmentId: 'dept-7',
      departmentName: 'Administration',
      designation: 'Medical Superintendent',
      licenseNumber: 'MCI-1998',
      specialization: 'Administration',
      joiningDate: '01-01-2020',
      basicSalary: 280000,
      shiftTiming: '09:00 AM - 05:00 PM',
      isActive: true,
      attendancePrivilege: 'both',
    };

    return {
      ...firstStaff,
      role: currentRole,
      username: 'admin',
      allowWebAccess: true,
      allowMobileAccess: true,
      status: 'active',
    };
  }, [currentMasterUser, staff, currentRole]);

  const login = (usernameOrEmail: string, password: string): { success: boolean; message?: string } => {
    setSessionError(null);
    const trimmedInput = usernameOrEmail.trim().toLowerCase();

    // Find master user by username or email (case-insensitive)
    const foundUser = masterUsers.find(
      (u) =>
        u.username.toLowerCase() === trimmedInput ||
        u.email.toLowerCase() === trimmedInput
    );

    if (!foundUser) {
      return {
        success: false,
        message: 'Invalid username/email or password. Please verify your credentials.',
      };
    }

    if (foundUser.password !== password) {
      return {
        success: false,
        message: 'Incorrect password entered. Please verify or reset your password.',
      };
    }

    // 1. Enforce User Status validation ("user status update to login also")
    if (foundUser.status === 'inactive') {
      return {
        success: false,
        message: `Login Denied: Account status is INACTIVE / SUSPENDED for user '${foundUser.username}'. Please contact the Hospital IT Administrator or HR Department to activate your account.`,
      };
    }

    // 2. Enforce Web Access validation ("allow acces for web and mobile")
    if (!foundUser.allowWebAccess) {
      return {
        success: false,
        message: `Login Denied: Web Portal Access is not enabled for '${foundUser.username}'. This user account is currently restricted to Mobile Application access only.`,
      };
    }

    // Login successful
    setSessionUserId(foundUser.id);
    setCurrentRole(foundUser.role);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, foundUser.id);
    } catch (e) {
      console.error(e);
    }

    // Update lastLogin timestamp
    const nowTimeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    updateMasterUser(foundUser.id, { lastLogin: `Today, ${nowTimeStr}` });

    return { success: true };
  };

  const logout = () => {
    setSessionUserId(null);
    setSessionError(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.error(e);
    }
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
  };

  const hasAccess = (module: string): boolean => {
    const allowed = rolePermissions[currentRole] || [];
    return allowed.includes(module);
  };

  const updateRolePermissions = (role: UserRole, modules: string[]) => {
    const sanitized = Array.from(new Set(modules));
    if (role === 'super_admin' && !sanitized.includes('masters')) {
      sanitized.push('masters');
    }
    setRolePermissions((prev) => ({
      ...prev,
      [role]: sanitized,
    }));
  };

  const setAllRolePermissions = (next: Record<UserRole, string[]>) => {
    const copy: Record<UserRole, string[]> = { ...DEFAULT_ROLE_PERMISSIONS };
    (Object.keys(DEFAULT_ROLE_PERMISSIONS) as UserRole[]).forEach((role) => {
      const list = Array.from(new Set(next[role] || []));
      if (role === 'super_admin' && !list.includes('masters')) {
        list.push('masters');
      }
      copy[role] = list;
    });
    setRolePermissions(copy);
  };

  const resetRolePermissions = () => {
    const fresh: Record<UserRole, string[]> = { ...DEFAULT_ROLE_PERMISSIONS };
    (Object.keys(DEFAULT_ROLE_PERMISSIONS) as UserRole[]).forEach((role) => {
      fresh[role] = [...DEFAULT_ROLE_PERMISSIONS[role]];
    });
    setRolePermissions(fresh);
  };

  const clearSessionError = () => {
    setSessionError(null);
  };

  const isAuthenticated = Boolean(sessionUserId && currentMasterUser && currentMasterUser.status === 'active' && currentMasterUser.allowWebAccess);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        currentUser,
        currentMasterUser,
        currentRole,
        login,
        logout,
        switchRole,
        allStaff: staff,
        hasAccess,
        rolePermissions,
        updateRolePermissions,
        setAllRolePermissions,
        resetRolePermissions,
        sessionError,
        clearSessionError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
