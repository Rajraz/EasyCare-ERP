import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCheck2,
  Users,
  Clock,
  Calendar,
  IndianRupee,
  PlusCircle,
  CheckCircle,
  XCircle,
  Printer,
  Search,
  KeyRound,
  FileCheck,
  Building2,
  MapPin,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  Download,
  Check,
  Edit3,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { Staff, LeaveRequest, StaffPermission, PayrollRecord, UserRole, PermissionType, AttendancePrivilege } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { DatePicker } from '../common/DatePicker';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { formatCurrency, formatDate } from '../../lib/utils';
import { printDocumentContent } from '../../lib/print';

export type HrmSection = 'staff' | 'attendance' | 'late' | 'monthly' | 'leave_permission' | 'payroll';

interface HrmViewProps {
  initialSection?: HrmSection;
  standalone?: boolean;
}

const parseDateToIso = (raw?: string): string => {
  const s = (raw || '').trim().split(' ')[0];
  const parts = s.split('-');
  if (parts.length !== 3) return '';
  if (parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
  if (parts[2].length === 4) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  return '';
};

const parseTimeToMinutes = (raw?: string | null): number | null => {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hh = Number(match[1]);
  const mm = Number(match[2]);
  const ap = match[3]?.toUpperCase();
  if (ap === 'PM' && hh < 12) hh += 12;
  if (ap === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
};

export const HrmView: React.FC<HrmViewProps> = ({ initialSection = 'staff', standalone = false }) => {
  const {
    staff,
    addStaff,
    updateStaff,
    attendance,
    clockInStaff,
    clockOutStaff,
    leaves,
    submitLeave,
    updateLeaveStatus,
    permissions,
    applyPermission,
    updatePermissionStatus,
    payroll,
    markPayrollPaid,
    departments,
  } = useHospital();

  const [activeTab, setActiveTab] = useState<'staff' | 'attendance' | 'late' | 'monthly' | 'leaves' | 'permissions' | 'payroll'>(
    initialSection === 'leave_permission' ? 'leaves' : initialSection
  );
  const [leavePermSubTab, setLeavePermSubTab] = useState<'leaves' | 'permissions'>('leaves');
  const [deptFilter, setDeptFilter] = useState('all');
  const [lateDateFilter, setLateDateFilter] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const firstIso = parseDateToIso(attendance[0]?.date);
    return firstIso ? firstIso.slice(0, 7) : new Date().toISOString().slice(0, 7);
  });

  // Payroll Month & Year filters
  const [payrollMonth, setPayrollMonth] = useState<string>(() => {
    const firstParts = (payroll[0]?.monthYear || '').trim().split(/\s+/);
    return firstParts[0] || 'October';
  });
  const [payrollYear, setPayrollYear] = useState<string>(() => {
    const firstParts = (payroll[0]?.monthYear || '').trim().split(/\s+/);
    return firstParts[1] || '2026';
  });
  const [payrollStatusFilter, setPayrollStatusFilter] = useState<'all' | 'paid' | 'unpaid' | 'processing'>('all');

  const PAYROLL_MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const payrollYearOptions = useMemo(() => {
    const yrs = new Set<string>(['2024', '2025', '2026', '2027']);
    payroll.forEach((p) => {
      const parts = (p.monthYear || '').trim().split(/\s+/);
      if (parts[1]) yrs.add(parts[1]);
    });
    return Array.from(yrs).sort();
  }, [payroll]);

  const availablePayrollCycles = useMemo(() => {
    return Array.from(new Set(payroll.map((p) => (p.monthYear || '').trim()).filter(Boolean)));
  }, [payroll]);

  useEffect(() => {
    if (initialSection === 'leave_permission') {
      setActiveTab(leavePermSubTab);
    } else {
      setActiveTab(initialSection);
    }
  }, [initialSection, leavePermSubTab]);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPayroll = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return payroll.filter((pay) => {
      const parts = (pay.monthYear || '').trim().split(/\s+/);
      const recMonth = (parts[0] || '').toLowerCase();
      const recYear = parts[1] || '';
      const matchMonth = payrollMonth === 'all' || recMonth === payrollMonth.toLowerCase();
      const matchYear = payrollYear === 'all' || recYear === payrollYear;
      const matchStatus = payrollStatusFilter === 'all' || pay.status === payrollStatusFilter;
      const matchQuery =
        !q ||
        (pay.staffName || '').toLowerCase().includes(q) ||
        (pay.employeeId || '').toLowerCase().includes(q) ||
        (pay.designation || '').toLowerCase().includes(q) ||
        (pay.department || '').toLowerCase().includes(q);
      return matchMonth && matchYear && matchStatus && matchQuery;
    });
  }, [payroll, payrollMonth, payrollYear, payrollStatusFilter, searchTerm]);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);
  const [selectedGatePass, setSelectedGatePass] = useState<StaffPermission | null>(null);

  // New Staff Form State
  const [staffForm, setStaffForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: 'nurse' as UserRole,
    departmentId: departments[0]?.id || '',
    designation: '',
    licenseNumber: '',
    specialization: '',
    joiningDate: formatDate(new Date().toISOString()),
    basicSalary: 65000,
    shiftTiming: '08:00 AM - 04:30 PM',
  });

  // Leave Request Form State
  const [leaveForm, setLeaveForm] = useState({
    staffId: staff[0]?.id || '',
    leaveType: 'Casual' as 'Casual' | 'Sick' | 'Privilege' | 'Emergency',
    startDate: formatDate(new Date().toISOString()),
    endDate: formatDate(new Date().toISOString()),
    totalDays: 2,
    reason: '',
  });

  // Permission Request Form State
  const [permForm, setPermForm] = useState({
    staffId: staff[0]?.id || '',
    permissionType: 'Mid-Day Short Absence' as PermissionType,
    date: formatDate(new Date().toISOString()),
    fromTime: '11:00 AM',
    toTime: '01:00 PM',
    durationHours: 2,
    reason: '',
  });

  // Edit Staff Attendance Privilege State
  const [editingPrivilegeStaff, setEditingPrivilegeStaff] = useState<Staff | null>(null);
  const [selectedPrivilege, setSelectedPrivilege] = useState<AttendancePrivilege>('inside_only');

  // Terminal Simulator State for testing attendance privilege checks
  const [simStaffId, setSimStaffId] = useState<string>(staff[0]?.id || '');
  const [simMode, setSimMode] = useState<'inside' | 'outside'>('inside');
  const [simLocation, setSimLocation] = useState<string>('');
  const [simResult, setSimResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleSimulatePunch = () => {
    if (!simStaffId) return;
    const res = clockInStaff(simStaffId, simMode, simLocation || undefined);
    setSimResult(res);
  };

  const handleSavePrivilege = () => {
    if (!editingPrivilegeStaff) return;
    updateStaff(editingPrivilegeStaff.id, { attendancePrivilege: selectedPrivilege });
    setEditingPrivilegeStaff(null);
  };

  const handleAddStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dept = departments.find((d) => d.id === staffForm.departmentId);
    const empId = `EMP-${String(staff.length + 1).padStart(3, '0')}`;

    addStaff({
      ...staffForm,
      employeeId: empId,
      departmentName: dept?.name || 'General',
      isActive: true,
    });

    setIsAddStaffModalOpen(false);
    setStaffForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      role: 'nurse',
      departmentId: departments[0]?.id || '',
      designation: '',
      licenseNumber: '',
      specialization: '',
      joiningDate: formatDate(new Date().toISOString()),
      basicSalary: 65000,
      shiftTiming: '08:00 AM - 04:30 PM',
    });
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member = staff.find((s) => s.id === leaveForm.staffId);
    if (!member) return;

    submitLeave({
      staffId: member.id,
      staffName: `${member.firstName} ${member.lastName}`,
      employeeId: member.employeeId,
      department: member.departmentName || 'Clinical',
      leaveType: leaveForm.leaveType,
      startDate: leaveForm.startDate,
      endDate: leaveForm.endDate,
      totalDays: Number(leaveForm.totalDays),
      reason: leaveForm.reason,
    });

    setIsLeaveModalOpen(false);
    setLeaveForm({ ...leaveForm, reason: '' });
  };

  const handlePermissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member = staff.find((s) => s.id === permForm.staffId);
    if (!member) return;

    const newPerm = applyPermission({
      staffId: member.id,
      staffName: `${member.firstName} ${member.lastName}`,
      employeeId: member.employeeId,
      department: member.departmentName || 'Clinical',
      permissionType: permForm.permissionType,
      date: permForm.date,
      fromTime: permForm.fromTime,
      toTime: permForm.toTime,
      durationHours: Number(permForm.durationHours),
      reason: permForm.reason,
    });

    setIsPermissionModalOpen(false);
    setPermForm({ ...permForm, reason: '' });
    setSelectedGatePass(newPerm);
  };

  const filteredStaff = staff.filter(
    (s) =>
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.designation.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const deptOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...staff.map((s) => s.departmentName || '').filter(Boolean),
          ...attendance.map((a) => a.department || '').filter(Boolean),
        ])
      ).sort(),
    [staff, attendance]
  );

  const dailyLateRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return attendance
      .map((rec) => {
        const member = staff.find((s) => s.id === rec.staffId);
        const shiftStartRaw = member?.shiftTiming?.split('-')[0]?.trim() || '08:00 AM';
        const shiftMin = parseTimeToMinutes(shiftStartRaw);
        const inMin = parseTimeToMinutes(rec.clockIn);
        const lateByMins = shiftMin !== null && inMin !== null && inMin > shiftMin ? inMin - shiftMin : 0;
        const isLate = rec.status === 'late' || lateByMins > 0;
        return { ...rec, shiftStartRaw, lateByMins, isLate };
      })
      .filter((r) => {
        if (!r.isLate) return false;
        if (deptFilter !== 'all' && r.department !== deptFilter) return false;
        if (lateDateFilter && parseDateToIso(r.date) !== lateDateFilter) return false;
        if (
          q &&
          !(r.staffName || '').toLowerCase().includes(q) &&
          !(r.employeeId || '').toLowerCase().includes(q) &&
          !(r.department || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [attendance, staff, deptFilter, lateDateFilter, searchTerm]);

  const monthlySummaryRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staff
      .filter((s) => {
        const dName = s.departmentName || 'General';
        if (deptFilter !== 'all' && dName !== deptFilter) return false;
        if (
          q &&
          !`${s.firstName} ${s.lastName}`.toLowerCase().includes(q) &&
          !(s.employeeId || '').toLowerCase().includes(q) &&
          !dName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((s) => {
        const records = attendance.filter((a) => {
          if (a.staffId !== s.id) return false;
          if (!selectedMonth) return true;
          return parseDateToIso(a.date).startsWith(selectedMonth);
        });
        const present = records.filter((r) => r.status === 'present').length;
        const late = records.filter((r) => r.status === 'late').length;
        const halfDay = records.filter((r) => r.status === 'half_day').length;
        const onLeave = records.filter((r) => r.status === 'on_leave').length;
        const absent = records.filter((r) => r.status === 'absent').length;
        const hours = records.reduce((sum, r) => sum + (r.hoursWorked || 0), 0);
        const overtime = records.reduce((sum, r) => sum + (r.overtimeHours || 0), 0);
        const trackedDays = present + late + halfDay + onLeave + absent;
        const attendancePct =
          trackedDays > 0 ? Math.round(((present + late + halfDay * 0.5) / trackedDays) * 100) : 0;
        return {
          staff: s,
          present,
          late,
          halfDay,
          onLeave,
          absent,
          trackedDays,
          hours,
          overtime,
          attendancePct,
        };
      });
  }, [staff, attendance, selectedMonth, deptFilter, searchTerm]);

  const handleExportMonthlyCsv = () => {
    const header = [
      'S.No',
      'Employee ID',
      'Staff Name',
      'Department',
      'Present',
      'Late',
      'Half Day',
      'On Leave',
      'Absent',
      'Total Hours',
      'Overtime',
      'Attendance %',
    ];
    const rows = monthlySummaryRows.map((r, idx) => [
      idx + 1,
      r.staff.employeeId,
      `${r.staff.firstName} ${r.staff.lastName}`,
      r.staff.departmentName || 'General',
      r.present,
      r.late,
      r.halfDay,
      r.onLeave,
      r.absent,
      r.hours.toFixed(1),
      r.overtime.toFixed(1),
      `${r.attendancePct}%`,
    ]);
    const csv = [header.join(','), ...rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-attendance-${selectedMonth || 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sectionHeaderMeta: Record<HrmSection, { title: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }> = {
    staff: {
      title: 'Staff Master & Licensing',
      subtitle: 'Manage staff directory, designations, shift schedules, and biometric premises privileges.',
      Icon: Users,
    },
    attendance: {
      title: 'Daily Attendance',
      subtitle: 'Live shift clock-in/out logs, biometric verification, and premises punch simulator.',
      Icon: Clock,
    },
    late: {
      title: 'Daily Late Arrivals',
      subtitle: 'Monitor late clock-ins compared against assigned shift start times.',
      Icon: AlertTriangle,
    },
    monthly: {
      title: 'Monthly Attendance',
      subtitle: 'Month-wise employee attendance summary with present, late, leave, absent, hours, and overtime.',
      Icon: CalendarDays,
    },
    leave_permission: {
      title: 'Leave & Permission',
      subtitle: 'Approve employee leave requests and issue mid-day duty permissions / gate passes.',
      Icon: Calendar,
    },
    payroll: {
      title: 'Payroll Management',
      subtitle: 'Monthly hospital compensation cycle, salary disbursement, and printable payslips.',
      Icon: IndianRupee,
    },
  };

  const ActiveHeaderIcon = sectionHeaderMeta[initialSection].Icon;

  return (
    <div className="space-y-5 font-sans">
      {/* Module Title Bar */}
      <div className="bg-white dark:bg-zinc-950 px-5 py-4 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <ActiveHeaderIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            {sectionHeaderMeta[initialSection].title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {sectionHeaderMeta[initialSection].subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(initialSection === 'leave_permission' || !standalone) && (
            <>
              <button
                type="button"
                onClick={() => setIsPermissionModalOpen(true)}
                className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium text-xs transition-colors inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                Apply Permission
              </button>
              <button
                type="button"
                onClick={() => setIsLeaveModalOpen(true)}
                className="px-3.5 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-xs transition-opacity inline-flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                Apply Leave
              </button>
            </>
          )}
          {(initialSection === 'staff' || !standalone) && (
            <button
              type="button"
              onClick={() => setIsAddStaffModalOpen(true)}
              className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-xs sm:text-sm transition-opacity inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              Add Staff Member
            </button>
          )}
          {initialSection === 'monthly' && (
            <>
              <button
                type="button"
                onClick={handleExportMonthlyCsv}
                className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium text-xs inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => printDocumentContent('hrm-monthly-print', 'po-print-sheet', 'printing-po')}
                className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-xs inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </>
          )}
        </div>
      </div>

      {/* Combined Leave & Permission Segmented Switch */}
      {initialSection === 'leave_permission' && (
        <div className="bg-white dark:bg-zinc-950 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setLeavePermSubTab('leaves')}
            className={`px-4 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
              leavePermSubTab === 'leaves'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Leave Applications
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 tabular-nums">
              {leaves.filter((l) => l.status === 'pending').length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setLeavePermSubTab('permissions')}
            className={`px-4 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
              leavePermSubTab === 'permissions'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Permissions &amp; Gate Pass
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 tabular-nums">
              {permissions.filter((p) => p.status === 'pending').length}
            </span>
          </button>
        </div>
      )}

      {/* HRM Navigation Tabs (shown only when not standalone submenu mode) */}
      {!standalone && (
      <div className="flex border-b border-slate-200 bg-white px-4 rounded-xl shadow-xs overflow-x-auto">
        {[
          { id: 'staff', label: 'Staff Roster & Licensing', icon: Users, count: staff.length },
          { id: 'attendance', label: 'Daily Attendance', icon: Clock, count: attendance.length },
          {
            id: 'late',
            label: 'Daily Late',
            icon: AlertTriangle,
            count: dailyLateRecords.length,
            badgeColor: 'amber',
          },
          { id: 'monthly', label: 'Monthly Attendance', icon: CalendarDays },
          {
            id: 'leaves',
            label: 'Leave Applications',
            icon: Calendar,
            count: leaves.filter((l) => l.status === 'pending').length,
            badgeColor: 'rose',
          },
          {
            id: 'permissions',
            label: 'Staff Permissions & Gate Pass',
            icon: KeyRound,
            count: permissions.filter((p) => p.status === 'pending').length,
            badgeColor: 'amber',
          },
          { id: 'payroll', label: 'Monthly Payroll (INR)', icon: IndianRupee, count: payroll.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3.5 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
                isActive
                  ? 'border-sky-600 text-sky-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    tab.badgeColor === 'rose'
                      ? 'bg-rose-100 text-rose-700'
                      : tab.badgeColor === 'amber'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      )}

      {/* Daily Late Arrivals Tab */}
      {activeTab === 'late' && (() => {
        const affectedDepts = new Set(dailyLateRecords.map((r) => r.department)).size;
        const onTimeRate = attendance.length
          ? Math.round(((attendance.length - attendance.filter((a) => a.status === 'late').length) / attendance.length) * 100)
          : 100;
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Late Arrivals" value={dailyLateRecords.length} subtitle="Filtered late records" icon={AlertTriangle} color="amber" />
              <StatCard title="Total Staff" value={staff.length} subtitle="Active employees" icon={Users} color="blue" />
              <StatCard title="Depts Affected" value={affectedDepts} subtitle="With late punches" icon={Building2} color="rose" />
              <StatCard title="On-Time Rate" value={`${onTimeRate}%`} subtitle="Across logged punches" icon={CheckCircle} color="emerald" />
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search employee name, ID or dept..."
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <SearchableSelect
                value={deptFilter}
                onChange={setDeptFilter}
                placeholder="All Departments"
                searchPlaceholder="Search department..."
                buttonClassName="py-2 px-3 text-xs"
                options={[
                  { value: 'all', label: 'All Departments' },
                  ...deptOptions.map((d) => ({ value: d, label: d })),
                ]}
              />
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={lateDateFilter}
                  onChange={(e) => setLateDateFilter(e.target.value)}
                  aria-label="Filter late date"
                  className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                {(lateDateFilter || deptFilter !== 'all' || searchTerm) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLateDateFilter('');
                      setDeptFilter('all');
                      setSearchTerm('');
                    }}
                    className="px-3 py-2 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="overflow-x-auto max-h-[540px]">
                <table className="w-full text-left text-xs min-w-[880px]">
                  <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-3 w-12 text-center">S.No</th>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Shift Start</th>
                      <th className="py-3 px-3">Clock In</th>
                      <th className="py-3 px-3 text-center">Late By</th>
                      <th className="py-3 px-4">Location / Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {dailyLateRecords.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 px-4 text-center text-zinc-500">
                          No late arrivals found for the selected filter.
                        </td>
                      </tr>
                    ) : (
                      dailyLateRecords.map((rec, idx) => (
                        <tr key={rec.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                          <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-zinc-900 dark:text-white">{rec.staffName}</p>
                            <p className="text-[10px] font-mono text-zinc-500">{rec.employeeId}</p>
                          </td>
                          <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">{rec.department}</td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-zinc-600 dark:text-zinc-400">{rec.date}</td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-zinc-600 dark:text-zinc-400">{rec.shiftStartRaw}</td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums font-semibold text-amber-700 dark:text-amber-400">{rec.clockIn || '—'}</td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <Badge variant="warning" size="sm">
                              {rec.lateByMins > 0 ? `+${rec.lateByMins} min` : 'Late'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                            <div>{rec.punchLocationName || (rec.punchLocationMode === 'outside' ? 'Outside Premises' : 'Hospital Biometric')}</div>
                            {rec.punchRemarks && <div className="text-[10px] text-zinc-500">{rec.punchRemarks}</div>}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Monthly Attendance Tab */}
      {activeTab === 'monthly' && (() => {
        const totals = monthlySummaryRows.reduce(
          (acc, r) => {
            acc.present += r.present;
            acc.late += r.late;
            acc.leaveAbsent += r.onLeave + r.absent;
            acc.hours += r.hours;
            return acc;
          },
          { present: 0, late: 0, leaveAbsent: 0, hours: 0 }
        );
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Employees Shown" value={monthlySummaryRows.length} subtitle={`Cycle: ${selectedMonth || 'All'}`} icon={Users} color="blue" />
              <StatCard title="Present Days" value={totals.present} subtitle="On-time punches" icon={CheckCircle} color="emerald" />
              <StatCard title="Late Days" value={totals.late} subtitle="Late arrivals recorded" icon={AlertTriangle} color="amber" />
              <StatCard title="Leave / Absent" value={totals.leaveAbsent} subtitle={`${totals.hours.toFixed(1)} total hours`} icon={Calendar} color="rose" />
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search employee name, ID or dept..."
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <SearchableSelect
                value={deptFilter}
                onChange={setDeptFilter}
                placeholder="All Departments"
                searchPlaceholder="Search department..."
                buttonClassName="py-2 px-3 text-xs"
                options={[
                  { value: 'all', label: 'All Departments' },
                  ...deptOptions.map((d) => ({ value: d, label: d })),
                ]}
              />
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Select month"
                  className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                {selectedMonth && (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth('')}
                    className="px-3 py-2 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    All
                  </button>
                )}
              </div>
            </div>

            <div
              id="hrm-monthly-print"
              className="po-print-paper bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden"
            >
              <div className="overflow-x-auto max-h-[540px]">
                <table className="po-print-table w-full text-left text-xs min-w-[960px]">
                  <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-3 w-12 text-center">S.No</th>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-3 text-center">Present</th>
                      <th className="py-3 px-3 text-center">Late</th>
                      <th className="py-3 px-3 text-center">Half Day</th>
                      <th className="py-3 px-3 text-center">On Leave</th>
                      <th className="py-3 px-3 text-center">Absent</th>
                      <th className="py-3 px-3 text-right">Hours</th>
                      <th className="py-3 px-3 text-right">OT</th>
                      <th className="py-3 px-4 text-center">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {monthlySummaryRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 px-4 text-center text-zinc-500">No data found</td>
                      </tr>
                    ) : (
                      monthlySummaryRows.map((row, idx) => (
                        <tr key={row.staff.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                          <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-zinc-900 dark:text-white">
                              {row.staff.firstName} {row.staff.lastName}
                            </p>
                            <p className="text-[10px] font-mono text-zinc-500">{row.staff.employeeId}</p>
                          </td>
                          <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">{row.staff.departmentName || 'General'}</td>
                          <td className="py-3 px-3 text-center font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{row.present}</td>
                          <td className="py-3 px-3 text-center font-semibold text-amber-600 dark:text-amber-400 tabular-nums">{row.late}</td>
                          <td className="py-3 px-3 text-center tabular-nums text-zinc-600 dark:text-zinc-400">{row.halfDay}</td>
                          <td className="py-3 px-3 text-center tabular-nums text-blue-700 dark:text-blue-400">{row.onLeave}</td>
                          <td className="py-3 px-3 text-center font-semibold text-rose-600 dark:text-rose-400 tabular-nums">{row.absent}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-zinc-800 dark:text-zinc-200">{row.hours.toFixed(1)}h</td>
                          <td className="py-3 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400">{row.overtime.toFixed(1)}h</td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {row.trackedDays === 0 ? (
                              <span className="text-zinc-400">—</span>
                            ) : (
                              <Badge
                                variant={row.attendancePct >= 90 ? 'success' : row.attendancePct >= 75 ? 'warning' : 'danger'}
                                size="sm"
                              >
                                {row.attendancePct}%
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Tab 1: Staff Directory */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div className="relative w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff by name, role, registration or EMP ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <span className="text-xs text-slate-400 font-medium">
              Showing {filteredStaff.length} healthcare professionals
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Employee</th>
                  <th className="py-3.5 px-4">Role / Department</th>
                  <th className="py-3.5 px-4">Registration / MCI/KMC #</th>
                  <th className="py-3.5 px-4">Shift Schedule</th>
                  <th className="py-3.5 px-4">Monthly Basic (₹)</th>
                  <th className="py-3.5 px-4">Attendance Privilege</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((member) => {
                  const todayStr = formatDate(new Date().toISOString());
                  const userAtt = attendance.find(
                    (a) => a.staffId === member.id && a.date === todayStr
                  );
                  const isClockedIn = Boolean(userAtt?.clockIn && !userAtt?.clockOut);
                  const priv = member.attendancePrivilege || 'inside_only';

                  return (
                    <tr key={member.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                            {member.firstName[0]}
                            {member.lastName[0]}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">
                              {member.firstName} {member.lastName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500 font-semibold">
                              {member.employeeId} • {member.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800">{member.designation}</p>
                        <p className="text-[10px] text-slate-500">{member.departmentName}</p>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-100">
                          {member.licenseNumber}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-0.5">{member.specialization}</p>
                      </td>

                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {member.shiftTiming}
                      </td>

                      <td className="py-3 px-4 font-bold text-slate-800">
                        {formatCurrency(member.basicSalary)}
                      </td>

                      <td className="py-3 px-4">
                        {priv === 'both' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-600" />
                            Inside & Outside
                          </span>
                        ) : priv === 'outside_only' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                            <MapPin className="w-3 h-3 text-purple-600" />
                            Outside Only
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <Building2 className="w-3 h-3 text-emerald-600" />
                            Inside Only
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <Badge variant="success" size="sm">
                          Active Full-Time
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditingPrivilegeStaff(member);
                              setSelectedPrivilege(member.attendancePrivilege || 'inside_only');
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors inline-flex items-center gap-1"
                            title="Update attendance premises privileges"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                            Privileges
                          </button>

                          <button
                            onClick={() => {
                              if (isClockedIn) {
                                clockOutStaff(member.id);
                              } else {
                                clockInStaff(member.id);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                              isClockedIn
                                ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                            }`}
                          >
                            {isClockedIn ? 'Clock Out' : 'Clock In'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Attendance & Biometrics */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          {/* Geolocation & Premises Access Testing Terminal */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  Attendance Punch Simulator & Premises Access Verification
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                HR Master Protocol
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Test staff attendance punches to verify the enforcement of <strong>Inside Hospital Premises Only</strong> vs <strong>Outside Premises Allowed</strong> privileges.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Select Staff Member *</label>
                <select
                  value={simStaffId}
                  onChange={(e) => {
                    setSimStaffId(e.target.value);
                    setSimResult(null);
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold"
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.attendancePrivilege === 'both' ? 'Both' : s.attendancePrivilege === 'outside_only' ? 'Outside' : 'Inside Only'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Punch Mode *</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSimMode('inside');
                      setSimResult(null);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 transition-all ${
                      simMode === 'inside'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" /> Inside
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimMode('outside');
                      setSimResult(null);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 transition-all ${
                      simMode === 'outside'
                        ? 'bg-sky-50 text-sky-800 border-sky-400 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" /> Outside
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Location Tag (Optional)</label>
                <input
                  type="text"
                  placeholder={simMode === 'outside' ? 'e.g. Field Emergency Bay' : 'Hospital Gate 1'}
                  value={simLocation}
                  onChange={(e) => setSimLocation(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleSimulatePunch}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  Punch Attendance
                </button>
              </div>
            </div>

            {/* Simulator Result Output */}
            {simResult && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 mt-2 ${
                  simResult.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-bold'
                    : 'bg-rose-50 border-rose-200 text-rose-800 font-bold'
                }`}
              >
                {simResult.success ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{simResult.message}</span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm">Today's Biometric & Location Attendance Log</h3>
              <span className="text-xs text-slate-500">Date: {formatDate(new Date().toISOString())}</span>
            </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Staff Name & ID</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Premises Mode</th>
                <th className="py-3 px-4">Clock-In Time</th>
                <th className="py-3 px-4">Clock-Out Time</th>
                <th className="py-3 px-4">Hours Logged</th>
                <th className="py-3 px-4">Duty Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendance.map((att) => (
                <tr key={att.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {att.staffName}
                    <span className="text-[10px] text-slate-400 font-mono block font-normal">
                      {att.employeeId}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{att.department}</td>
                  <td className="py-3 px-4">
                    {att.punchLocationMode === 'outside' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                        <MapPin className="w-3 h-3 text-purple-600" /> Outside Premises
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <Building2 className="w-3 h-3 text-emerald-600" /> Inside Hospital
                      </span>
                    )}
                    <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                      {att.punchLocationName || 'Biometric Gate 1'}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-emerald-700">
                    {att.clockIn || '--:--'}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-600">
                    {att.clockOut || 'On Duty'}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">
                    {att.hoursWorked > 0 ? `${att.hoursWorked} hrs` : '--'}
                  </td>

                  <td className="py-3 px-4">
                    <Badge
                      variant={
                        att.status === 'present'
                          ? 'success'
                          : att.status === 'late'
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {att.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}

      {/* Tab 3: Leaves Management */}
      {activeTab === 'leaves' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-sm">Staff Leave Applications & Approval Workflow</h3>
            <button
              onClick={() => setIsLeaveModalOpen(true)}
              className="px-3 py-1.5 bg-sky-600 text-white rounded-lg text-xs font-semibold hover:bg-sky-500"
            >
              + Submit Leave
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">Leave Type</th>
                <th className="py-3 px-4">Period & Duration (DD-MM-YYYY)</th>
                <th className="py-3 px-4">Stated Reason</th>
                <th className="py-3 px-4">Approval Status</th>
                <th className="py-3 px-4 text-right">HR Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.map((leave) => (
                <tr key={leave.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {leave.staffName}
                    <span className="text-[10px] text-slate-400 font-mono block font-normal">
                      {leave.employeeId} • {leave.department}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{leave.leaveType} Leave</td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-800">
                      {formatDate(leave.startDate)} to {formatDate(leave.endDate)}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-semibold">
                      ({leave.totalDays} Days)
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{leave.reason}</td>
                  <td className="py-3 px-4">
                    <Badge
                      variant={
                        leave.status === 'approved'
                          ? 'success'
                          : leave.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {leave.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {leave.status === 'pending' ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => updateLeaveStatus(leave.id, 'approved')}
                          className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 text-xs flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => updateLeaveStatus(leave.id, 'rejected')}
                          className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 text-xs flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Action Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Tab 4: Staff Permissions & Gate Pass (NEW!) */}
      {activeTab === 'permissions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" />
                Staff Permission Requests & Hospital Security Gate Pass
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Apply for Short Absence, Late Arrival, Early Leaving, or Official On-Duty (OD) movement.
              </p>
            </div>
            <button
              onClick={() => setIsPermissionModalOpen(true)}
              className="px-3.5 py-2 bg-amber-600 text-white rounded-xl text-xs font-semibold hover:bg-amber-500 shadow-xs flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" /> Apply Permission / Gate Pass
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Gate Pass #</th>
                <th className="py-3 px-4">Staff Name & ID</th>
                <th className="py-3 px-4">Permission Type</th>
                <th className="py-3 px-4">Date & Time Slot (DD-MM-YYYY)</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Approval Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.map((perm) => (
                <tr key={perm.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-bold text-sky-700">
                    {perm.gatePassNo}
                    <span className="text-[10px] text-slate-400 font-sans block font-normal">
                      Applied: {formatDate(perm.appliedOn)}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {perm.staffName}
                    <span className="text-[10px] text-slate-400 font-mono block font-normal">
                      {perm.employeeId} • {perm.department}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-slate-800">{perm.permissionType}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-800">{formatDate(perm.date)}</span>
                    <span className="text-[10px] text-slate-500 block">
                      {perm.fromTime} to {perm.toTime}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{perm.durationHours} hrs</td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{perm.reason}</td>
                  <td className="py-3 px-4">
                    <Badge
                      variant={
                        perm.status === 'approved'
                          ? 'success'
                          : perm.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {perm.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {perm.status === 'pending' ? (
                        <>
                          <button
                            onClick={() => updatePermissionStatus(perm.id, 'approved')}
                            className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 text-xs flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => updatePermissionStatus(perm.id, 'rejected')}
                            className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 text-xs flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setSelectedGatePass(perm)}
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print Gate Pass
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Tab 5: Payroll & Payslips */}
      {activeTab === 'payroll' && (() => {
        const cycleLabel =
          payrollMonth === 'all' && payrollYear === 'all'
            ? 'All Months & Years'
            : `${payrollMonth === 'all' ? 'All Months' : payrollMonth} ${payrollYear === 'all' ? '(All Years)' : payrollYear}`;
        const totalNet = filteredPayroll.reduce((s, p) => s + (p.netSalary || 0), 0);
        const totalPaid = filteredPayroll
          .filter((p) => p.status === 'paid')
          .reduce((s, p) => s + (p.netSalary || 0), 0);
        const totalPending = filteredPayroll
          .filter((p) => p.status !== 'paid')
          .reduce((s, p) => s + (p.netSalary || 0), 0);
        const totalDeductions = filteredPayroll.reduce(
          (s, p) => s + (p.deductions || 0) + (p.taxDeduction || 0),
          0
        );

        return (
        <div className="space-y-4">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Employees in Cycle"
              value={filteredPayroll.length}
              subtitle={`Cycle: ${cycleLabel}`}
              icon={Users}
              color="blue"
            />
            <StatCard
              title="Total Net Payroll"
              value={formatCurrency(totalNet)}
              subtitle={`Deductions: ${formatCurrency(totalDeductions)}`}
              icon={IndianRupee}
              color="indigo"
            />
            <StatCard
              title="Disbursed / Paid"
              value={formatCurrency(totalPaid)}
              subtitle={`${filteredPayroll.filter((p) => p.status === 'paid').length} paid`}
              icon={CheckCircle}
              color="emerald"
            />
            <StatCard
              title="Pending Disbursement"
              value={formatCurrency(totalPending)}
              subtitle={`${filteredPayroll.filter((p) => p.status !== 'paid').length} pending`}
              icon={Clock}
              color="amber"
            />
          </div>

          {/* Month & Year Filter Bar */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
              <div className="xl:col-span-4">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Search Employee
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Name, EMP ID, designation or dept..."
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="xl:col-span-3">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Month
                </label>
                <SearchableSelect
                  value={payrollMonth}
                  onChange={setPayrollMonth}
                  placeholder="Select month..."
                  searchPlaceholder="Search month..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Months' },
                    ...PAYROLL_MONTHS.map((m) => ({ value: m, label: m })),
                  ]}
                />
              </div>

              <div className="xl:col-span-2">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Year
                </label>
                <SearchableSelect
                  value={payrollYear}
                  onChange={setPayrollYear}
                  placeholder="Select year..."
                  searchPlaceholder="Search year..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Years' },
                    ...payrollYearOptions.map((y) => ({ value: y, label: y })),
                  ]}
                />
              </div>

              <div className="xl:col-span-3 flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                {(['all', 'paid', 'unpaid'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPayrollStatusFilter(status)}
                    className={`flex-1 px-2.5 py-1.5 rounded-md capitalize font-medium transition-colors ${
                      payrollStatusFilter === status
                        ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Payroll Table */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white text-sm">
                  Monthly Compensation &amp; Hospital Payroll
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Cycle: {cycleLabel} Disbursement · Indian Rupee (₹)
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 tabular-nums font-medium">
                {filteredPayroll.length} record{filteredPayroll.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="overflow-x-auto max-h-[540px]">
              <table className="w-full text-left text-xs min-w-[920px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Month / Year</th>
                    <th className="py-3 px-4">Designation</th>
                    <th className="py-3 px-4 text-right">Basic Pay (₹)</th>
                    <th className="py-3 px-4 text-right">Allowances</th>
                    <th className="py-3 px-4 text-right">PF / PT / TDS</th>
                    <th className="py-3 px-4 text-right">Net Take-Home</th>
                    <th className="py-3 px-4">Disbursement</th>
                    <th className="py-3 px-4 text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredPayroll.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 px-4 text-center space-y-2">
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          No payroll data found for {cycleLabel}.
                        </p>
                        {availablePayrollCycles.length > 0 && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                            <span className="text-xs text-zinc-500">Available cycles:</span>
                            {availablePayrollCycles.map((cycle) => {
                              const [m, y] = cycle.split(/\s+/);
                              return (
                                <button
                                  key={cycle}
                                  type="button"
                                  onClick={() => {
                                    setPayrollMonth(m || 'all');
                                    setPayrollYear(y || 'all');
                                  }}
                                  className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
                                >
                                  {cycle}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredPayroll.map((pay, idx) => (
                      <tr key={pay.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                        <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-zinc-900 dark:text-white">{pay.staffName}</p>
                          <span className="text-[10px] text-zinc-500 font-mono block">
                            {pay.employeeId}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-zinc-700 dark:text-zinc-300 tabular-nums">
                          {pay.monthYear}
                        </td>
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{pay.designation}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatCurrency(pay.basicSalary)}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                          +{formatCurrency(pay.allowances)}
                        </td>
                        <td className="py-3 px-4 text-right text-rose-700 dark:text-rose-400 font-medium tabular-nums">
                          -{formatCurrency(pay.deductions + pay.taxDeduction)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-zinc-900 dark:text-white tabular-nums">
                          {formatCurrency(pay.netSalary)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {pay.status === 'paid' ? (
                            <Badge variant="success" size="sm">
                              Paid ({formatDate(pay.paymentDate || '')})
                            </Badge>
                          ) : (
                            <button
                              type="button"
                              onClick={() => markPayrollPaid(pay.id)}
                              className="px-2.5 py-1 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white rounded-md font-medium text-[11px]"
                            >
                              Process NEFT
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPayslip(pay)}
                            className="px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium text-[11px] inline-flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            View Slip
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Add Staff Modal */}
      <Modal
        isOpen={isAddStaffModalOpen}
        onClose={() => setIsAddStaffModalOpen(false)}
        title="Register Hospital Staff Member / Healthcare Specialist"
        subtitle="Registers staff in HRM master with Indian medical council license and Indian payroll."
        maxWidth="2xl"
      >
        <form onSubmit={handleAddStaffSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={staffForm.firstName}
                onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={staffForm.lastName}
                onChange={(e) => setStaffForm({ ...staffForm, lastName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number (+91) *</label>
              <input
                type="tel"
                required
                placeholder="+91 98450 00000"
                value={staffForm.phone}
                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">System Role *</label>
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as any })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              >
                <option value="doctor">Consultant Doctor / Specialist</option>
                <option value="nurse">Nursing Staff / Sister</option>
                <option value="hr_manager">HR Manager</option>
                <option value="receptionist">Receptionist / Triage</option>
                <option value="pharmacist">Chief Pharmacist</option>
                <option value="lab_technician">Head Pathologist</option>
                <option value="accountant">Accounts & Billing Officer</option>
                <option value="super_admin">Medical Superintendent</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={staffForm.departmentId}
                onChange={(e) => setStaffForm({ ...staffForm, departmentId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Resident, Consultant"
                value={staffForm.designation}
                onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">State / National Council Registration #</label>
              <input
                type="text"
                placeholder="e.g. MCI-2015-88120 or KMC-9912"
                value={staffForm.licenseNumber}
                onChange={(e) => setStaffForm({ ...staffForm, licenseNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Basic Monthly Pay (₹) *</label>
              <input
                type="number"
                required
                value={staffForm.basicSalary}
                onChange={(e) => setStaffForm({ ...staffForm, basicSalary: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Shift Timing *</label>
              <input
                type="text"
                value={staffForm.shiftTiming}
                onChange={(e) => setStaffForm({ ...staffForm, shiftTiming: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddStaffModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg shadow-sm"
            >
              Register Staff Member
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply Leave Modal */}
      <Modal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        title="Submit Staff Leave Application"
        subtitle="Route to HR manager for review, roster balancing, and approval."
        maxWidth="md"
      >
        <form onSubmit={handleLeaveSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Staff Member *</label>
            <select
              value={leaveForm.staffId}
              onChange={(e) => setLeaveForm({ ...leaveForm, staffId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.designation})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Leave Category *</label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value as any })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              >
                <option value="Casual">Casual Leave (CL)</option>
                <option value="Sick">Sick Leave (SL)</option>
                <option value="Privilege">Privilege / Annual (PL)</option>
                <option value="Emergency">Emergency Leave</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Total Days *</label>
              <input
                type="number"
                min="1"
                required
                value={leaveForm.totalDays}
                onChange={(e) => setLeaveForm({ ...leaveForm, totalDays: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <DatePicker
                label="Start Date (DD-MM-YYYY)"
                required
                value={leaveForm.startDate}
                onChange={(val) => setLeaveForm({ ...leaveForm, startDate: val })}
              />
            </div>
            <div>
              <DatePicker
                label="End Date (DD-MM-YYYY)"
                required
                value={leaveForm.endDate}
                onChange={(val) => setLeaveForm({ ...leaveForm, endDate: val })}
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason for Leave *</label>
            <textarea
              required
              rows={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="Provide reason for absence..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg shadow-sm"
            >
              Submit Application
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply Permission / Gate Pass Modal (NEW!) */}
      <Modal
        isOpen={isPermissionModalOpen}
        onClose={() => setIsPermissionModalOpen(false)}
        title="Apply Staff Duty Permission & Gate Pass"
        subtitle="For Short Leave, Late Arrival, Early Exit, or On-Duty (OD) hospital movement."
        maxWidth="md"
      >
        <form onSubmit={handlePermissionSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Staff Member *</label>
            <select
              value={permForm.staffId}
              onChange={(e) => setPermForm({ ...permForm, staffId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 font-medium"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.designation} - {s.departmentName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Permission Category *</label>
            <select
              value={permForm.permissionType}
              onChange={(e) => setPermForm({ ...permForm, permissionType: e.target.value as any })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 font-medium"
            >
              <option value="Mid-Day Short Absence">Mid-Day Short Absence (Max 2-3 hrs)</option>
              <option value="Late Coming">Late Arrival Permission</option>
              <option value="Early Departure">Early Departure Permission</option>
              <option value="Official On-Duty (OD)">Official On-Duty (OD) Visit</option>
              <option value="Personal Emergency">Personal Emergency Duty Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <DatePicker
                label="Date (DD-MM-YYYY)"
                required
                value={permForm.date}
                onChange={(val) => setPermForm({ ...permForm, date: val })}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">From Time *</label>
              <input
                type="text"
                placeholder="10:30 AM"
                required
                value={permForm.fromTime}
                onChange={(e) => setPermForm({ ...permForm, fromTime: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">To Time *</label>
              <input
                type="text"
                placeholder="12:30 PM"
                required
                value={permForm.toTime}
                onChange={(e) => setPermForm({ ...permForm, toTime: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Total Duration (Hours) *</label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              required
              value={permForm.durationHours}
              onChange={(e) => setPermForm({ ...permForm, durationHours: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 font-bold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Detailed Reason for Permission *</label>
            <textarea
              required
              rows={3}
              value={permForm.reason}
              onChange={(e) => setPermForm({ ...permForm, reason: e.target.value })}
              placeholder="State reason (e.g. Bank official visit, IMA meeting, urgent family duty)..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsPermissionModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg shadow-sm"
            >
              Generate Permission & Gate Pass
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Hospital Gate Pass / Permission Slip */}
      {selectedGatePass && (
        <Modal
          isOpen={Boolean(selectedGatePass)}
          onClose={() => setSelectedGatePass(null)}
          title="Hospital Security Gate Pass / Permission Slip"
          subtitle={`Pass ID: ${selectedGatePass.gatePassNo} | Date: ${formatDate(selectedGatePass.date)}`}
          maxWidth="md"
        >
          <div className="p-4 bg-white border border-slate-300 rounded-xl space-y-4 text-xs font-sans">
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight">
                  EASY CARE SUPER-SPECIALITY HOSPITAL
                </h2>
                <p className="text-[10px] text-slate-500">Security Checkpoint & Staff Movement Gate Pass</p>
                <p className="text-[10px] text-slate-400">NABH Accredited • Security Desk Ext: 104</p>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-xs bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
                  {selectedGatePass.gatePassNo}
                </span>
                <p className="text-[10px] text-slate-500 mt-1">{formatDate(selectedGatePass.date)}</p>
              </div>
            </div>

            {/* Employee Details Grid */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Staff Name</span>
                <p className="font-bold text-slate-900">{selectedGatePass.staffName}</p>
                <p className="text-[10px] font-mono text-slate-500">{selectedGatePass.employeeId}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Department</span>
                <p className="font-bold text-slate-900">{selectedGatePass.department}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Permission Type</span>
                <p className="font-bold text-amber-800">{selectedGatePass.permissionType}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Permitted Window</span>
                <p className="font-bold text-slate-900">
                  {selectedGatePass.fromTime} - {selectedGatePass.toTime} ({selectedGatePass.durationHours} hrs)
                </p>
              </div>
            </div>

            {/* Purpose */}
            <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Approved Reason:</span>
              <p className="text-slate-800 mt-0.5">{selectedGatePass.reason}</p>
            </div>

            {/* Security Verification & Signatures */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <div className="border border-dashed border-slate-300 p-2 rounded text-center">
                <p className="text-[10px] text-slate-400">Security Gate Sign & Time</p>
                <div className="h-8 flex items-center justify-center font-mono text-[11px] text-slate-600">
                  [ Out: _____ / In: _____ ]
                </div>
              </div>
              <div className="border border-dashed border-slate-300 p-2 rounded text-center">
                <p className="text-[10px] text-slate-400">Approving Authority (HOD / HR)</p>
                <div className="h-8 flex items-center justify-center font-bold text-emerald-700 text-xs">
                  ✓ {selectedGatePass.approvedBy || 'Approved by HR'}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print Official Gate Pass
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Printable Indian Payslip Modal */}
      {selectedPayslip && (
        <Modal
          isOpen={Boolean(selectedPayslip)}
          onClose={() => setSelectedPayslip(null)}
          title="Official Hospital Salary Payslip (Indian Format)"
          subtitle={`Pay Period: ${selectedPayslip.monthYear} | Easy Care Hospital`}
          maxWidth="2xl"
        >
          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-5 text-xs font-sans">
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  EASY CARE SUPER-SPECIALITY HOSPITAL
                </h2>
                <p className="text-slate-600 text-[11px]">
                  Healthcare Administration & Human Resources Division
                </p>
                <p className="text-slate-400 text-[10px]">
                  PAN: AABCA1234D • TAN: BLRA99102 • PF Establishment: KA/BLR/00912
                </p>
              </div>
              <div className="text-right">
                <Badge variant="success">NEFT Transfer Confirmed</Badge>
                <p className="text-slate-500 text-[11px] mt-1">
                  Credit Date: {formatDate(selectedPayslip.paymentDate || '')}
                </p>
              </div>
            </div>

            {/* Employee Meta */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold">Employee</span>
                <p className="font-bold text-slate-900">{selectedPayslip.staffName}</p>
                <p className="text-[10px] text-slate-500 font-mono">{selectedPayslip.employeeId}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold">Designation</span>
                <p className="font-bold text-slate-900">{selectedPayslip.designation}</p>
                <p className="text-[10px] text-slate-500">{selectedPayslip.department}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold">Pay Period</span>
                <p className="font-bold text-slate-900">{selectedPayslip.monthYear}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold">Payment Channel</span>
                <p className="font-bold text-slate-900">{selectedPayslip.paymentMethod}</p>
              </div>
            </div>

            {/* Earnings & Deductions Breakdown (Indian Structure: Basic, HRA, DA, PF, PT, TDS) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <p className="font-bold text-emerald-800 border-b border-slate-100 pb-1">
                  Earnings (Gross Inflow)
                </p>
                <div className="flex justify-between">
                  <span className="text-slate-600">Basic Salary:</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.basicSalary)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">House Rent Allowance (HRA):</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.allowances * 0.6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Dearness Allowance (DA) & Medical:</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.allowances * 0.4)}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-emerald-700">
                  <span>Gross Earnings:</span>
                  <span>{formatCurrency(selectedPayslip.basicSalary + selectedPayslip.allowances)}</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <p className="font-bold text-rose-800 border-b border-slate-100 pb-1">
                  Deductions (Statutory Indian)
                </p>
                <div className="flex justify-between">
                  <span className="text-slate-600">Provident Fund (EPF 12%):</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.deductions * 0.8)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Professional Tax (PT Karnataka):</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.deductions * 0.2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Income Tax (TDS u/s 192):</span>
                  <span className="font-semibold">{formatCurrency(selectedPayslip.taxDeduction)}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-rose-700">
                  <span>Total Deductions:</span>
                  <span>{formatCurrency(selectedPayslip.deductions + selectedPayslip.taxDeduction)}</span>
                </div>
              </div>
            </div>

            {/* Net Take-Home Salary Bar */}
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-bold text-emerald-900 text-sm">NET TAKE-HOME SALARY:</span>
                <p className="text-[10px] text-emerald-700">Transferred via Corporate NEFT to Salary Bank Account</p>
              </div>
              <span className="text-xl font-extrabold text-emerald-800">
                {formatCurrency(selectedPayslip.netSalary)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-[10px] text-slate-400">
                Authorized Signature: General Manager (HR & Finance)
              </span>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Indian Payslip
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Staff Attendance Privilege Modal */}
      {editingPrivilegeStaff && (
        <Modal
          isOpen={Boolean(editingPrivilegeStaff)}
          onClose={() => setEditingPrivilegeStaff(null)}
          title={`Update Attendance Privilege: ${editingPrivilegeStaff.firstName} ${editingPrivilegeStaff.lastName}`}
          subtitle={`Employee: ${editingPrivilegeStaff.employeeId} | ${editingPrivilegeStaff.designation} (${editingPrivilegeStaff.departmentName})`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Configure geolocation and premises punch authorization for this staff member. Changes take effect immediately across all biometric and mobile terminals.
            </p>

            <div className="space-y-2.5">
              {/* Option 1: Inside Premises Only */}
              <div
                onClick={() => setSelectedPrivilege('inside_only')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedPrivilege === 'inside_only'
                    ? 'border-emerald-500 bg-emerald-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    Inside Hospital Premises Only (Biometric Gate)
                  </span>
                  {selectedPrivilege === 'inside_only' && (
                    <Check className="w-4 h-4 text-emerald-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Staff can only punch attendance when connected to hospital campus WiFi or biometric gate. Cannot punch from outside premises.
                </p>
                <span className="mt-1.5 inline-block text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded">
                  Recommended for Nurses, Ward Boys & Lab Techs
                </span>
              </div>

              {/* Option 2: Outside Premises Allowed */}
              <div
                onClick={() => setSelectedPrivilege('outside_only')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedPrivilege === 'outside_only'
                    ? 'border-purple-500 bg-purple-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-purple-600" />
                    Outside Premises Only (Field & Mobile Staff)
                  </span>
                  {selectedPrivilege === 'outside_only' && (
                    <Check className="w-4 h-4 text-purple-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Designated mobile field health workers, outreach nurses, and emergency ambulance teams.
                </p>
                <span className="mt-1.5 inline-block text-[10px] font-bold text-purple-700 bg-purple-100/70 px-2 py-0.5 rounded">
                  Field / Mobile Duty
                </span>
              </div>

              {/* Option 3: Both Inside & Outside */}
              <div
                onClick={() => setSelectedPrivilege('both')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedPrivilege === 'both'
                    ? 'border-sky-500 bg-sky-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-600" />
                    Both (Inside & Outside Premises Authorized)
                  </span>
                  {selectedPrivilege === 'both' && (
                    <Check className="w-4 h-4 text-sky-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Full dual access. Staff can mark attendance on campus or while on emergency calls, remote consults, or visiting consultant rounds.
                </p>
                <span className="mt-1.5 inline-block text-[10px] font-bold text-sky-700 bg-sky-100/70 px-2 py-0.5 rounded">
                  Superintendent, Visiting Doctors & CMOs
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPrivilegeStaff(null)}
                className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePrivilege}
                className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg shadow-sm"
              >
                Save Attendance Privilege
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
