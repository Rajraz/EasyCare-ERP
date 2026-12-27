import React, { useMemo, useState } from 'react';
import {
  Clock,
  ChevronDown,
  PhoneCall,
  Calendar,
  Building2,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Check,
  LogOut,
  Globe,
  Smartphone,
  UserCheck,
  PanelLeft,
  Search,
  Moon,
  Sun,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useThemeMode } from '../../context/ThemeContext';
import { formatDate } from '../../lib/utils';
import { Modal } from '../common/Modal';
import { ActiveModule } from './Sidebar';

interface NavbarProps {
  onNavigateEmergency?: () => void;
  onNavigateMasters?: () => void;
  onSelectModule?: (module: ActiveModule) => void;
  onToggleMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
}

const QUICK_JUMP_MODULES: { id: ActiveModule; label: string; category: string }[] = [
  { id: 'dashboard', label: 'Dashboard', category: 'Overview' },
  { id: 'patients', label: 'Patients & EMR', category: 'Clinical' },
  { id: 'opd_tokens', label: 'OPD Tokens', category: 'Clinical' },
  { id: 'doctor', label: 'Doctor Desk', category: 'Clinical' },
  { id: 'wards', label: 'Wards & Beds', category: 'Clinical' },
  { id: 'pharmacy', label: 'Pharmacy & POS', category: 'Departments' },
  { id: 'laboratory', label: 'Laboratory (LIS)', category: 'Departments' },
  { id: 'billing', label: 'Billing & Claims', category: 'Enterprise' },
  { id: 'finance', label: 'Finance & ERP', category: 'Enterprise' },
  { id: 'hrm', label: 'HRM & Staff', category: 'Enterprise' },
  { id: 'operations', label: 'Operations & OT', category: 'Enterprise' },
  { id: 'masters', label: 'Masters & Settings', category: 'Admin' },
];

export const Navbar: React.FC<NavbarProps> = ({
  onNavigateEmergency,
  onNavigateMasters,
  onSelectModule,
  onToggleMobileMenu,
}) => {
  const { currentUser, logout, sessionToken, sessionRemainingSeconds, extendSession } = useAuth();
  const formatSessionTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };
  const { staff, attendance, clockInStaff, clockOutStaff } = useHospital();
  const { theme, toggleTheme } = useThemeMode();
  const [userProfileMenuOpen, setUserProfileMenuOpen] = useState(false);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Attendance Punch State
  const [punchMode, setPunchMode] = useState<'inside' | 'outside'>('inside');
  const [punchLocationName, setPunchLocationName] = useState('');
  const [punchRemarks, setPunchRemarks] = useState('');
  const [punchResult, setPunchResult] = useState<{ success: boolean; message: string } | null>(null);

  const activeStaffMember = staff.find((s) => s.id === currentUser.id) || currentUser;
  const privilege = activeStaffMember.attendancePrivilege || 'inside_only';
  const isAttendanceRequired = activeStaffMember.isAttendanceRequired !== false;

  const todayStr = formatDate(new Date().toISOString());
  const userAttendance = attendance.find(
    (a) => a.staffId === activeStaffMember.id && a.date === todayStr
  );
  const isClockedIn = Boolean(userAttendance?.clockIn && !userAttendance?.clockOut);

  const isModeAllowed =
    isAttendanceRequired &&
    (privilege === 'both' ||
      (punchMode === 'inside' && privilege === 'inside_only') ||
      (punchMode === 'outside' && privilege === 'outside_only'));

  const filteredModules = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return QUICK_JUMP_MODULES;
    return QUICK_JUMP_MODULES.filter(
      (m) => m.label.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
    );
  }, [quickSearch]);

  const handlePunchClockIn = () => {
    setPunchResult(null);
    const res = clockInStaff(activeStaffMember.id, punchMode, punchLocationName, punchRemarks);
    setPunchResult(res);
    if (res.success) {
      setTimeout(() => {
        setAttendanceModalOpen(false);
        setPunchResult(null);
      }, 1500);
    }
  };

  const handleClockOut = () => {
    clockOutStaff(activeStaffMember.id);
    setAttendanceModalOpen(false);
  };

  return (
    <header className="relative w-full h-16 bg-gradient-to-r from-slate-800 via-slate-800 to-slate-900 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-950 border-b border-emerald-500/35 shadow-[0_6px_20px_-6px_rgba(16,185,129,0.35)] px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left section: Sidebar Trigger + Clean Quick Search */}
      <div className="flex items-center gap-3 min-w-0 flex-1 max-w-md">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg transition-colors text-slate-200 hover:text-white hover:bg-white/10"
          aria-label="Toggle Mobile Navigation Drawer"
        >
          <PanelLeft className="w-5 h-5" />
        </button>

        {/* Reference Minimal Search Input with Working Module Quick-Jump */}
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 w-3.5 h-3.5 pointer-events-none" />
          <input
            type="text"
            value={quickSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Search modules, departments..."
            aria-label="Quick jump to module"
            className="pl-8 pr-4 py-1.5 w-full bg-white dark:bg-zinc-900 border border-white/80 dark:border-zinc-700 rounded-md text-sm !text-zinc-900 dark:!text-white placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400/70 focus:border-blue-400 transition"
          />

          {searchFocused && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-md shadow-lg py-1 z-50 max-h-64 overflow-y-auto">
              {filteredModules.length === 0 ? (
                <p className="px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400">
                  No matching modules
                </p>
              ) : (
                filteredModules.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={() => {
                      onSelectModule?.(m.id);
                      setQuickSearch('');
                      setSearchFocused(false);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <span className="text-sm text-zinc-800 dark:text-zinc-100">{m.label}</span>
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500">{m.category}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right section: Date, Emergency, Attendance, Theme Toggle & Avatar */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Compact Date */}
        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 border border-white/80 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 shadow-sm">
          <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="tabular-nums">{todayStr}</span>
        </div>

        {/* Emergency Hotkey */}
        <button
          type="button"
          onClick={() => onNavigateEmergency?.()}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-rose-50 dark:bg-zinc-900 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs font-medium shadow-sm transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
          <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="hidden xl:inline">Emergency: Ext 911</span>
          <span className="xl:hidden">911</span>
        </button>

        {/* Attendance Punch Button */}
        <button
          type="button"
          onClick={() => {
            setPunchResult(null);
            setAttendanceModalOpen(true);
          }}
          title={isClockedIn ? 'Click to Review Duty & Clock Out' : 'Click to Mark Attendance Clock In'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border shadow-sm transition-colors ${
            isClockedIn
              ? 'bg-white hover:bg-emerald-50 dark:bg-zinc-900 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
              : 'bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-white/80 dark:border-zinc-700'
          }`}
        >
          <Clock
            className={`w-3.5 h-3.5 shrink-0 ${
              isClockedIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'
            }`}
          />
          {isClockedIn ? (
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">On Duty</span>
            </span>
          ) : (
            <span className="hidden sm:inline">Attendance</span>
          )}
        </button>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          className="size-8 flex items-center justify-center bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-white/80 dark:border-zinc-700 rounded-lg shadow-sm transition active:scale-95"
        >
          {theme === 'light' ? (
            <Moon className="size-4 text-zinc-700" />
          ) : (
            <Sun className="size-4 text-yellow-400" />
          )}
        </button>

        {/* User Avatar & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setUserProfileMenuOpen(!userProfileMenuOpen)}
            className="flex items-center gap-1.5 p-0.5 pr-1.5 rounded-full bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-white/80 dark:border-zinc-700 shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <div className="size-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-semibold text-xs shrink-0">
              {currentUser.firstName[0]}
              {currentUser.lastName[0]}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-300 hidden sm:block" />
          </button>

          {userProfileMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setUserProfileMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-72 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg z-50 p-3 text-xs">
                <div className="p-2.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-md border border-zinc-200/80 dark:border-zinc-700/80 mb-2">
                  <p className="font-semibold text-zinc-900 dark:text-white text-sm">
                    {currentUser.firstName} {currentUser.lastName}
                  </p>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                    @{currentUser.username || 'user'}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {currentUser.email}
                  </p>
                  <div className="mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-700 flex items-center gap-2">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Active
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-400 flex items-center gap-1">
                      <Globe className="w-3 h-3" />
                      Web ERP
                    </span>
                  </div>
                  {sessionToken && (
                    <div className="mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-700 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-mono text-zinc-500 dark:text-zinc-400 truncate" title={sessionToken}>
                          Token: {sessionToken.slice(0, 8)}…{sessionToken.slice(-4)}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            sessionRemainingSeconds <= 60
                              ? 'text-rose-600 dark:text-rose-400'
                              : sessionRemainingSeconds <= 300
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {formatSessionTimer(sessionRemainingSeconds)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => extendSession()}
                          className="flex-1 px-2 py-1 rounded bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          Extend Session
                        </button>
                        <button
                          type="button"
                          onClick={() => window.open(window.location.href, '_blank')}
                          className="flex-1 px-2 py-1 rounded bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          New Tab
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-2 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-zinc-400" />
                      Web ERP Access:
                    </span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      Enabled
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-zinc-400" />
                      Mobile App Access:
                    </span>
                    <span
                      className={`font-medium ${
                        currentUser.allowMobileAccess !== false
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {currentUser.allowMobileAccess !== false ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 mt-2 space-y-1">
                  {onNavigateMasters && (
                    <button
                      onClick={() => {
                        setUserProfileMenuOpen(false);
                        onNavigateMasters();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium transition-colors text-left"
                    >
                      <UserCheck className="w-4 h-4 text-blue-500" />
                      <span>Manage Master Users & Access</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setUserProfileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-medium transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out Workstation</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Attendance Punch & Premises Privilege Modal */}
      {attendanceModalOpen && (
        <Modal
          isOpen={attendanceModalOpen}
          onClose={() => setAttendanceModalOpen(false)}
          title="Hospital Staff Attendance Punch Terminal"
          subtitle={`Staff: ${activeStaffMember.firstName} ${activeStaffMember.lastName} (${activeStaffMember.employeeId}) | Shift: ${activeStaffMember.shiftTiming}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            {/* Active Privilege & Attendance Required Badge Banner */}
            <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-medium text-zinc-400 dark:text-zinc-500">
                    Staff Master Attendance Policy & Privilege
                  </span>
                  <p className="font-medium text-zinc-800 dark:text-zinc-100 text-sm mt-0.5">
                    {privilege === 'both' ? (
                      <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                        Inside Hospital & Outside Premises Authorized
                      </span>
                    ) : privilege === 'outside_only' ? (
                      <span className="text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        Outside Premises Only (Field Staff)
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5" />
                        Inside Hospital Premises Only (Biometric Gate)
                      </span>
                    )}
                  </p>
                </div>

                <span className="text-[10px] font-mono font-medium px-2 py-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 shrink-0">
                  {activeStaffMember.departmentName}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-[11px]">
                <span className="text-zinc-500 dark:text-zinc-400">Duty Punch Policy:</span>
                {isAttendanceRequired ? (
                  <span className="font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Attendance Required (Punch Allowed)
                  </span>
                ) : (
                  <span className="font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 rounded flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    Attendance Exempt / Not Required
                  </span>
                )}
              </div>
            </div>

            {isClockedIn ? (
              <div className="space-y-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-md p-4 text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="font-semibold text-sm">Duty Status: Currently Clocked In</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Punch Time: <strong className="font-semibold">{userAttendance?.clockIn}</strong> (
                      {userAttendance?.punchLocationName || 'Hospital Biometric'})
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900 flex items-center justify-between">
                  <span className="text-xs text-emerald-700 dark:text-emerald-400">
                    Ready to conclude duty for date {todayStr}?
                  </span>
                  <button
                    onClick={handleClockOut}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded text-xs transition-colors"
                  >
                    Confirm Clock Out of Duty
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block font-medium text-zinc-700 dark:text-zinc-300 text-sm">
                  Select Duty Attendance Punch Location *
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      setPunchMode('inside');
                      setPunchResult(null);
                    }}
                    className={`p-3 rounded-md border cursor-pointer transition-all ${
                      punchMode === 'inside'
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-xs text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-emerald-500" />
                        Inside Premises
                      </span>
                      {punchMode === 'inside' && <Check className="w-4 h-4 text-blue-500" />}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                      Hospital Campus Biometric Terminal, IP WiFi network & On-Site wards.
                    </p>
                  </div>

                  <div
                    onClick={() => {
                      setPunchMode('outside');
                      setPunchResult(null);
                    }}
                    className={`p-3 rounded-md border cursor-pointer transition-all ${
                      punchMode === 'outside'
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-xs text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-500" />
                        Outside Premises
                      </span>
                      {punchMode === 'outside' && <Check className="w-4 h-4 text-blue-500" />}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                      Field Emergency trauma call, Tele-consultation, Ambulance, or Home-care OD.
                    </p>
                  </div>
                </div>

                {!isModeAllowed && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">
                        {!isAttendanceRequired
                          ? 'Duty Punch Not Required / Not Allowed'
                          : 'Attendance Permission Denied'}
                      </p>
                      <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                        {!isAttendanceRequired
                          ? 'Your staff profile is set to Attendance Required = NO. Duty punch is not required or allowed for this account. If you need to punch attendance, ask your Administrator or HR to enable Attendance Required in Master Users.'
                          : punchMode === 'outside'
                          ? 'Your staff profile is restricted to Inside Premises attendance only. You are not authorized to mark attendance from outside premises. Please ask HR or Administrator to update premises privileges in Master Users.'
                          : 'Your staff profile is configured for Outside Premises / Field attendance only.'}
                      </p>
                    </div>
                  </div>
                )}

                {punchMode === 'outside' && isModeAllowed && (
                  <div>
                    <label className="block text-sm mb-1 text-zinc-700 dark:text-zinc-300">
                      Remote Location / Incident Site *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Indiranagar Trauma Incident / Off-Campus Clinic"
                      value={punchLocationName}
                      onChange={(e) => setPunchLocationName(e.target.value)}
                      className="w-full px-3 py-2 rounded dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-200 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm mb-1 text-zinc-700 dark:text-zinc-300">
                    Punch Duty Remarks / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Regular morning clinical shift / Emergency standby"
                    value={punchRemarks}
                    onChange={(e) => setPunchRemarks(e.target.value)}
                    className="w-full px-3 py-2 rounded dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-200 text-sm"
                  />
                </div>

                {punchResult && (
                  <div
                    className={`p-3 rounded-md border text-xs flex items-center gap-2 ${
                      punchResult.success
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 font-medium'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 font-medium'
                    }`}
                  >
                    {punchResult.success ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{punchResult.message}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() => setAttendanceModalOpen(false)}
                    className="px-4 py-2 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={!isModeAllowed}
                    onClick={handlePunchClockIn}
                    className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded flex items-center gap-1.5 transition-opacity"
                  >
                    <Clock className="w-4 h-4" />
                    Confirm Attendance Punch
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </header>
  );
};
