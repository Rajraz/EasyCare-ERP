import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { UserRole, Staff, MasterUser } from '../types/hospital';
import { useHospital } from './HospitalContext';

export interface AuthSession {
  userId: string;
  token: string;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthContextType {
  isAuthenticated: boolean;
  currentUser: Staff & Partial<MasterUser>;
  currentMasterUser: MasterUser | null;
  currentRole: UserRole;
  sessionToken: string | null;
  sessionExpiresAt: number | null;
  sessionRemainingSeconds: number;
  extendSession: () => void;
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

const AUTH_STORAGE_KEY = 'hosperp_auth_session_user_id'; // legacy key (migrated/cleared)
const AUTH_SESSION_KEY = 'hosperp_auth_session_v1';
const ROLE_PERMS_STORAGE_KEY = 'hosperp_role_permissions_v1';
const SESSION_TTL_MS = 60 * 60 * 1000; // 60 minutes

const generateSessionToken = (): string => {
  try {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `tok_${hex}`;
  } catch {
    return `tok_${Date.now().toString(16)}_${Math.random().toString(16).slice(2, 14)}`;
  }
};

const readStoredSession = (): { session: AuthSession | null; expired: boolean } => {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return { session: null, expired: false };
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      !parsed.userId ||
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      typeof parsed.expiresAt !== 'number'
    ) {
      localStorage.removeItem(AUTH_SESSION_KEY);
      return { session: null, expired: false };
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(AUTH_SESSION_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { session: null, expired: true };
    }
    return {
      session: {
        userId: parsed.userId,
        token: parsed.token,
        issuedAt: typeof parsed.issuedAt === 'number' ? parsed.issuedAt : Date.now(),
        expiresAt: parsed.expiresAt,
      },
      expired: false,
    };
  } catch {
    return { session: null, expired: false };
  }
};

const writeStoredSession = (session: AuthSession | null) => {
  try {
    if (session) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
      localStorage.setItem(AUTH_STORAGE_KEY, session.userId);
    } else {
      localStorage.removeItem(AUTH_SESSION_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch (e) {
    console.error(e);
  }
};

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

  const [initialRead] = useState(() => readStoredSession());
  const [session, setSession] = useState<AuthSession | null>(initialRead.session);
  const [sessionError, setSessionError] = useState<string | null>(
    initialRead.expired
      ? 'Session Expired: Your session token has expired. Please sign in again to continue.'
      : null
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [rolePermissions, setRolePermissions] = useState<Record<UserRole, string[]>>(loadRolePermissions);

  const sessionUserId = session?.userId || null;

  const invalidateSession = useCallback((message?: string) => {
    setSession(null);
    writeStoredSession(null);
    if (message) setSessionError(message);
  }, []);

  // Re-validate active token against localStorage (shared across all browser tabs)
  const validateActiveToken = useCallback(() => {
    const { session: latest, expired } = readStoredSession();
    if (expired) {
      invalidateSession('Session Expired: Your session token has expired. Please sign in again to continue.');
      return;
    }
    if (!latest) {
      setSession((prev) => {
        if (prev) return null;
        return prev;
      });
      return;
    }
    setSession((prev) => {
      if (!prev || prev.token !== latest.token || prev.userId !== latest.userId || prev.expiresAt !== latest.expiresAt) {
        setSessionError(null);
        return latest;
      }
      return prev;
    });
  }, [invalidateSession]);

  // Cross-tab synchronization via storage event + focus/visibility validation
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === AUTH_SESSION_KEY || e.key === AUTH_STORAGE_KEY || e.key === null) {
        validateActiveToken();
      } else if (e.key === ROLE_PERMS_STORAGE_KEY && e.newValue) {
        setRolePermissions(loadRolePermissions());
      }
    };
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        validateActiveToken();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [validateActiveToken]);

  // Live countdown ticker & exact auto-logout when session token expires
  useEffect(() => {
    if (!session) return;
    const msLeft = session.expiresAt - Date.now();
    if (msLeft <= 0) {
      invalidateSession('Session Expired: Your session token has expired. Please sign in again to continue.');
      return;
    }
    const expiryTimer = window.setTimeout(() => {
      invalidateSession('Session Expired: Your session token has expired. Please sign in again to continue.');
    }, msLeft);
    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= session.expiresAt) {
        invalidateSession('Session Expired: Your session token has expired. Please sign in again to continue.');
      } else {
        // Also ensure token still matches localStorage across tabs
        validateActiveToken();
      }
    }, 1000);
    return () => {
      window.clearTimeout(expiryTimer);
      window.clearInterval(interval);
    };
  }, [session, invalidateSession, validateActiveToken]);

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
        invalidateSession(`Session Ended: Your account (${currentMasterUser.username}) has been marked INACTIVE by administrator. Login is disabled.`);
      } else if (!currentMasterUser.allowWebAccess) {
        invalidateSession(`Session Ended: Web Access has been revoked for account (${currentMasterUser.username}). Only Mobile App access is permitted.`);
      } else {
        // Keep role in sync with master user unless user switches it explicitly
        setCurrentRole(currentMasterUser.role);
      }
    } else if (sessionUserId && !currentMasterUser) {
      // User was deleted
      invalidateSession('Session Ended: Your user account no longer exists.');
    }
  }, [sessionUserId, currentMasterUser, invalidateSession]);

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

    // Login successful — issue shared session token valid across all open browser tabs
    const now = Date.now();
    const newSession: AuthSession = {
      userId: foundUser.id,
      token: generateSessionToken(),
      issuedAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    setSession(newSession);
    setNowTick(now);
    setCurrentRole(foundUser.role);
    writeStoredSession(newSession);

    // Update lastLogin timestamp
    const nowTimeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    updateMasterUser(foundUser.id, { lastLogin: `Today, ${nowTimeStr}` });

    return { success: true };
  };

  const logout = () => {
    invalidateSession();
    setSessionError(null);
  };

  // Renew expiry on the SAME active token (broadcasts automatically to all open tabs via storage event)
  const extendSession = () => {
    if (!session) return;
    const now = Date.now();
    if (now >= session.expiresAt) {
      invalidateSession('Session Expired: Your session token has expired. Please sign in again to continue.');
      return;
    }
    const renewed: AuthSession = {
      ...session,
      expiresAt: now + SESSION_TTL_MS,
    };
    setSession(renewed);
    setNowTick(now);
    writeStoredSession(renewed);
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

  const sessionRemainingSeconds = session
    ? Math.max(0, Math.floor((session.expiresAt - nowTick) / 1000))
    : 0;

  const isAuthenticated = Boolean(
    session &&
      session.token &&
      Date.now() < session.expiresAt &&
      currentMasterUser &&
      currentMasterUser.status === 'active' &&
      currentMasterUser.allowWebAccess
  );

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        currentUser,
        currentMasterUser,
        currentRole,
        sessionToken: session?.token || null,
        sessionExpiresAt: session?.expiresAt || null,
        sessionRemainingSeconds,
        extendSession,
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
