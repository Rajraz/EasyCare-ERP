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
  Navigation,
} from 'lucide-react';
import { getDistanceMeters, formatDistance } from '../../lib/geo';
import { AttendanceGeofenceMap } from './AttendanceGeofenceMap';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { Staff, LeaveRequest, StaffPermission, PayrollRecord, UserRole, PermissionType, AttendancePrivilege } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { DatePicker } from '../common/DatePicker';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { StaffIdCardModal } from '../common/StaffIdCardModal';
import { formatCurrency, formatDate } from '../../lib/utils';
import { printDocumentContent } from '../../lib/print';

export type HrmSection =
  | 'my_attendance'
  | 'my_leave_permission'
  | 'my_payslips'
  | 'staff'
  | 'attendance'
  | 'late'
  | 'monthly'
  | 'leave_permission'
  | 'payroll';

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
  const s = raw.trim();
  // 24-hour HH:mm from <input type="time">
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const hh = Number(m24[1]);
    const mm = Number(m24[2]);
    if (hh > 23 || mm > 59) return null;
    return hh * 60 + mm;
  }
  const match = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hh = Number(match[1]);
  const mm = Number(match[2]);
  const ap = match[3].toUpperCase();
  if (ap === 'PM' && hh < 12) hh += 12;
  if (ap === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
};

const formatMinutes12h = (totalMins: number): string => {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  let hh = Math.floor(norm / 60);
  const mm = norm % 60;
  const ap = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12 || 12;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ap}`;
};

const formatMinutes24h = (totalMins: number): string => {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  const hh = Math.floor(norm / 60);
  const mm = norm % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const formatLateDuration = (totalMins: number): string => {
  if (totalMins < 60) return `+${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const hrLabel = hrs === 1 ? '1 hr' : `${hrs} hrs`;
  return mins > 0 ? `+${hrLabel} ${mins} min` : `+${hrLabel}`;
};

const validatePermissionShiftTime = (
  shiftTiming: string | undefined,
  fromRaw: string,
  toRaw: string
): {
  valid: boolean;
  error: string | null;
  durationHours: number | null;
  shiftLabel: string;
} => {
  const fallbackShift = '08:00 AM - 04:30 PM';
  const rawShift = (shiftTiming || fallbackShift).trim();
  const [startPart, endPart] = rawShift.split(/\s*[-–]\s*/);
  const sStart = parseTimeToMinutes(startPart) ?? 480;
  const sEnd = parseTimeToMinutes(endPart) ?? 990;
  const shiftLabel = `${formatMinutes12h(sStart)} – ${formatMinutes12h(sEnd)}`;

  const fMin = parseTimeToMinutes(fromRaw);
  const tMin = parseTimeToMinutes(toRaw);
  if (fMin === null || tMin === null) {
    return {
      valid: false,
      error: 'Please select valid From and To times.',
      durationHours: null,
      shiftLabel,
    };
  }

  const isOvernight = sEnd <= sStart;
  const shiftDuration = isOvernight ? 1440 - sStart + sEnd : sEnd - sStart;
  const offset = (mins: number) => (isOvernight && mins < sStart ? mins + 1440 - sStart : mins - sStart);

  const fOff = offset(fMin);
  const tOff = offset(tMin);

  if (fOff < 0 || fOff > shiftDuration || tOff < 0 || tOff > shiftDuration) {
    return {
      valid: false,
      error: `Permission time must be within your assigned shift (${shiftLabel}).`,
      durationHours: null,
      shiftLabel,
    };
  }
  if (tOff <= fOff) {
    return {
      valid: false,
      error: 'To Time must be after From Time.',
      durationHours: null,
      shiftLabel,
    };
  }

  const durationHours = Math.round(((tOff - fOff) / 60) * 2) / 2;
  return {
    valid: true,
    error: null,
    durationHours: Math.max(0.5, durationHours),
    shiftLabel,
  };
};

export const HrmView: React.FC<HrmViewProps> = ({ initialSection = 'staff', standalone = false }) => {
  const { currentUser } = useAuth();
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
    generatePayrollForPeriod,
    departments,
    locations,
    hospitalProfile,
  } = useHospital();

  const [activeTab, setActiveTab] = useState<
    'my_attendance' | 'my_leave_permission' | 'my_payslips' | 'staff' | 'attendance' | 'late' | 'monthly' | 'leaves' | 'permissions' | 'payroll'
  >(
    initialSection === 'leave_permission' ? 'leaves' : initialSection
  );
  const [payrollNotice, setPayrollNotice] = useState<string | null>(null);
  const [myPunchMode, setMyPunchMode] = useState<'inside' | 'outside'>('inside');
  const [myPunchLocation, setMyPunchLocation] = useState('');
  const [myPunchRemarks, setMyPunchRemarks] = useState('');
  const [myPunchFeedback, setMyPunchFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [myMonthFilter, setMyMonthFilter] = useState('');
  const [myLpSubTab, setMyLpSubTab] = useState<'leaves' | 'permissions'>('leaves');
  const [myLpStatusTab, setMyLpStatusTab] = useState<'pending' | 'completed'>('pending');
  const [leavePermSubTab, setLeavePermSubTab] = useState<'leaves' | 'permissions'>('leaves');
  const [leaveStatusTab, setLeaveStatusTab] = useState<'pending' | 'completed'>('pending');
  const [permStatusTab, setPermStatusTab] = useState<'pending' | 'completed'>('pending');
  const [permTypeFilter, setPermTypeFilter] = useState<string>('all');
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
  const [isGeneratePayslipModalOpen, setIsGeneratePayslipModalOpen] = useState(false);
  const [genPayMonth, setGenPayMonth] = useState<string>(() => PAYROLL_MONTHS[new Date().getMonth()]);
  const [genPayYear, setGenPayYear] = useState<string>(() => String(new Date().getFullYear()));
  const [genPaySearch, setGenPaySearch] = useState('');
  const [genSelectedStaffIds, setGenSelectedStaffIds] = useState<string[]>([]);
  const [genModalMessage, setGenModalMessage] = useState<string | null>(null);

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
    durationType: 'full_day' as 'full_day' | 'half_day',
    halfDaySession: 'Morning (First Half)' as 'Morning (First Half)' | 'Afternoon (Second Half)',
    startDate: formatDate(new Date().toISOString()),
    endDate: formatDate(new Date().toISOString()),
    totalDays: 1,
    reason: '',
  });

  // Permission Request Form State
  const [permForm, setPermForm] = useState({
    staffId: staff[0]?.id || '',
    permissionType: 'Mid-Day Short Absence' as PermissionType,
    date: formatDate(new Date().toISOString()),
    fromTime: '11:00',
    toTime: '13:00',
    durationHours: 2,
    reason: '',
  });
  const [permShiftError, setPermShiftError] = useState<string | null>(null);

  // Edit Staff Attendance Privilege State
  const [editingPrivilegeStaff, setEditingPrivilegeStaff] = useState<Staff | null>(null);
  const [printIdStaff, setPrintIdStaff] = useState<Staff | null>(null);
  const [selectedPrivilege, setSelectedPrivilege] = useState<AttendancePrivilege>('inside_only');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [myGpsCoords, setMyGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [myGpsLoading, setMyGpsLoading] = useState(false);
  const [myGpsError, setMyGpsError] = useState<string | null>(null);
  const [isAttendanceMapOpen, setIsAttendanceMapOpen] = useState(false);

  const fetchMyGps = (onDone?: (coords: { latitude: number; longitude: number }) => void) => {
    if (!navigator.geolocation) {
      setMyGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setMyGpsLoading(true);
    setMyGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const captured = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setMyGpsCoords(captured);
        setMyGpsLoading(false);
        onDone?.(captured);
      },
      (err) => {
        setMyGpsError(err.message || 'Unable to fetch current GPS location.');
        setMyGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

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
    const loc = locations.find((l) => l.id === selectedLocationId);
    updateStaff(editingPrivilegeStaff.id, {
      attendancePrivilege: selectedPrivilege,
      assignedLocationId: loc ? loc.id : undefined,
      assignedLocationName: loc ? loc.name : undefined,
    });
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

    const isHalf = leaveForm.durationType === 'half_day';
    submitLeave({
      staffId: member.id,
      staffName: `${member.firstName} ${member.lastName}`,
      employeeId: member.employeeId,
      department: member.departmentName || 'Clinical',
      leaveType: leaveForm.leaveType,
      durationType: leaveForm.durationType,
      halfDaySession: isHalf ? leaveForm.halfDaySession : undefined,
      startDate: leaveForm.startDate,
      endDate: isHalf ? leaveForm.startDate : leaveForm.endDate,
      totalDays: isHalf ? 0.5 : Math.max(1, Number(leaveForm.totalDays)),
      reason: leaveForm.reason,
    });

    setIsLeaveModalOpen(false);
    setLeaveForm((prev) => ({ ...prev, reason: '' }));
  };

  const handlePermissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member = staff.find((s) => s.id === permForm.staffId);
    if (!member) return;

    const check = validatePermissionShiftTime(member.shiftTiming, permForm.fromTime, permForm.toTime);
    if (!check.valid) {
      setPermShiftError(check.error);
      return;
    }
    setPermShiftError(null);

    const fromMin = parseTimeToMinutes(permForm.fromTime);
    const toMin = parseTimeToMinutes(permForm.toTime);

    const newPerm = applyPermission({
      staffId: member.id,
      staffName: `${member.firstName} ${member.lastName}`,
      employeeId: member.employeeId,
      department: member.departmentName || 'Clinical',
      permissionType: permForm.permissionType,
      date: permForm.date,
      fromTime: fromMin !== null ? formatMinutes12h(fromMin) : permForm.fromTime,
      toTime: toMin !== null ? formatMinutes12h(toMin) : permForm.toTime,
      durationHours: check.durationHours ?? Number(permForm.durationHours),
      reason: permForm.reason,
    });

    setIsPermissionModalOpen(false);
    setPermForm((prev) => ({ ...prev, reason: '' }));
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
    my_attendance: {
      title: 'My Attendance',
      subtitle: 'Clock in/out for your shift and review your personal attendance history.',
      Icon: UserCheck2,
    },
    my_leave_permission: {
      title: 'My Leave & Permission',
      subtitle: 'Apply for leave or gate pass permission and track your approval status.',
      Icon: Calendar,
    },
    my_payslips: {
      title: 'My Payslips',
      subtitle: 'View and print your personal monthly salary statements and payment status.',
      Icon: IndianRupee,
    },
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
          {(initialSection === 'my_leave_permission' || initialSection === 'leave_permission' || !standalone) && (
            <>
              <button
                type="button"
                onClick={() => {
                  const me =
                    staff.find(
                      (s) =>
                        s.id === currentUser?.id ||
                        (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
                    ) || staff[0];
                  if (initialSection === 'my_leave_permission' && me) {
                    setPermForm((prev) => ({ ...prev, staffId: me.id }));
                  }
                  setIsPermissionModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium text-xs transition-colors inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                Apply Permission
              </button>
              <button
                type="button"
                onClick={() => {
                  const me =
                    staff.find(
                      (s) =>
                        s.id === currentUser?.id ||
                        (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
                    ) || staff[0];
                  if (initialSection === 'my_leave_permission' && me) {
                    setLeaveForm((prev) => ({ ...prev, staffId: me.id }));
                  }
                  setIsLeaveModalOpen(true);
                }}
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

      {/* Employee Self-Service: MY ATTENDANCE */}
      {activeTab === 'my_attendance' && (() => {
        const me =
          staff.find(
            (s) =>
              s.id === currentUser?.id ||
              (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
          ) || staff[0];
        const todayStr = formatDate(new Date().toISOString());
        const myRecords = attendance.filter((a) => {
          if (!me) return false;
          const isMine = a.staffId === me.id || (me.employeeId && a.employeeId === me.employeeId);
          if (!isMine) return false;
          if (myMonthFilter && !parseDateToIso(a.date).startsWith(myMonthFilter)) return false;
          return true;
        });
        const todayRecord = me
          ? attendance.find(
              (a) =>
                (a.staffId === me.id || (me.employeeId && a.employeeId === me.employeeId)) &&
                a.date === todayStr
            )
          : undefined;
        const presentDays = myRecords.filter((r) => r.status === 'present').length;
        const lateDays = myRecords.filter((r) => r.status === 'late').length;
        const leaveAbsentDays = myRecords.filter(
          (r) => r.status === 'on_leave' || r.status === 'absent'
        ).length;
        const totalHours = myRecords.reduce((sum, r) => sum + (r.hoursWorked || 0), 0);

        return (
          <div className="space-y-5">
            {/* Employee Quick Clock-In / Clock-Out Card */}
            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                      {me ? `${me.firstName} ${me.lastName}` : currentUser?.fullName || 'Employee'}
                    </h2>
                    <Badge
                      variant={
                        todayRecord?.clockIn && !todayRecord?.clockOut
                          ? 'success'
                          : todayRecord?.clockOut
                          ? 'info'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {todayRecord?.clockIn && !todayRecord?.clockOut
                        ? 'Clocked In'
                        : todayRecord?.clockOut
                        ? 'Shift Completed'
                        : 'Not Clocked In'}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    <span className="font-mono">{me?.employeeId || '—'}</span> · {me?.designation || 'Staff'} · Shift:{' '}
                    {me?.shiftTiming || '08:00 AM - 04:30 PM'} · Policy:{' '}
                    <span className="font-medium capitalize">
                      {(me?.attendancePrivilege || 'inside_only').replace(/_/g, ' ')}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!todayRecord?.clockIn ? (
                    <button
                      type="button"
                      disabled={myGpsLoading}
                      onClick={() => {
                        if (!me) return;
                        const taggedLoc = me.assignedLocationId
                          ? locations.find((l) => l.id === me.assignedLocationId && l.isActive)
                          : undefined;
                        if (myPunchMode === 'inside' && taggedLoc) {
                          setIsAttendanceMapOpen(true);
                          fetchMyGps();
                          return;
                        }
                        const res = clockInStaff(
                          me.id,
                          myPunchMode,
                          myPunchLocation || undefined,
                          myPunchRemarks || undefined,
                          myGpsCoords || undefined
                        );
                        setMyPunchFeedback(res);
                        if (res.success) {
                          setMyPunchLocation('');
                          setMyPunchRemarks('');
                        }
                      }}
                      className="px-4 py-2 rounded-md bg-gradient-to-br from-emerald-500 to-emerald-600 hover:opacity-90 disabled:opacity-50 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                    >
                      <MapPin className="w-4 h-4" />
                      {myGpsLoading ? 'Checking GPS...' : 'Clock In Now'}
                    </button>
                  ) : !todayRecord?.clockOut ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!me) return;
                        clockOutStaff(me.id);
                        setMyPunchFeedback({
                          success: true,
                          message: 'Successfully clocked out for today.',
                        });
                      }}
                      className="px-4 py-2 rounded-md bg-gradient-to-br from-rose-500 to-rose-600 hover:opacity-90 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                    >
                      <Clock className="w-4 h-4" />
                      Clock Out
                    </button>
                  ) : (
                    <Badge variant="success">
                      Completed ({todayRecord.clockIn} – {todayRecord.clockOut})
                    </Badge>
                  )}
                </div>
              </div>

              {!todayRecord?.clockIn && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Punch Location Mode
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['inside', 'outside'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setMyPunchMode(mode)}
                          className={`px-3 py-1.5 rounded-md border font-medium capitalize transition-colors ${
                            myPunchMode === mode
                              ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-blue-300'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {mode === 'inside' ? 'Inside Hospital' : 'Outside / OD'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Location Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={myPunchLocation}
                      onChange={(e) => setMyPunchLocation(e.target.value)}
                      placeholder={myPunchMode === 'inside' ? 'e.g. Main Reception Biometric' : 'e.g. Camp / Branch Visit'}
                      className="w-full px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Remarks (Optional)
                    </label>
                    <input
                      type="text"
                      value={myPunchRemarks}
                      onChange={(e) => setMyPunchRemarks(e.target.value)}
                      placeholder="Shift handover note..."
                      className="w-full px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              )}

              {/* Geofence Tagged Location Live Status (Inside Premises) */}
              {!todayRecord?.clockIn && myPunchMode === 'inside' && me?.assignedLocationId && (() => {
                const taggedLoc = locations.find((l) => l.id === me.assignedLocationId && l.isActive);
                if (!taggedLoc) return null;
                const liveDistance = myGpsCoords
                  ? getDistanceMeters(
                      myGpsCoords.latitude,
                      myGpsCoords.longitude,
                      taggedLoc.latitude,
                      taggedLoc.longitude
                    )
                  : null;
                const inRange = liveDistance !== null && liveDistance <= taggedLoc.radiusMeters;
                return (
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        Tagged Location: {taggedLoc.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                        Center: {taggedLoc.latitude.toFixed(5)}, {taggedLoc.longitude.toFixed(5)} · Allowed Radius: {taggedLoc.radiusMeters} m
                      </p>
                      {myGpsError && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">{myGpsError}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {liveDistance !== null && (
                        <Badge variant={inRange ? 'success' : 'danger'} size="sm">
                          {formatDistance(liveDistance)} away · {inRange ? 'Within Range' : 'Outside Radius'}
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttendanceMapOpen(true);
                          if (!myGpsCoords) fetchMyGps();
                        }}
                        className="px-3 py-1.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-medium inline-flex items-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        View Map
                      </button>
                      <button
                        type="button"
                        disabled={myGpsLoading}
                        onClick={() => fetchMyGps()}
                        className="px-3 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        {myGpsLoading ? 'Locating...' : myGpsCoords ? 'Refresh GPS' : 'Check My GPS'}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {myPunchFeedback && (
                <div
                  className={`p-3 rounded-md border text-xs flex items-center justify-between gap-2 ${
                    myPunchFeedback.success
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <span>{myPunchFeedback.message}</span>
                  <button
                    type="button"
                    onClick={() => setMyPunchFeedback(null)}
                    className="text-[11px] font-semibold underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            {/* Personal Attendance KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="My Present Days" value={presentDays} subtitle="On-time punches" icon={CheckCircle} color="emerald" />
              <StatCard title="My Late Days" value={lateDays} subtitle="Late arrivals" icon={AlertTriangle} color="amber" />
              <StatCard title="Leave / Absent" value={leaveAbsentDays} subtitle="Off-duty days" icon={Calendar} color="rose" />
              <StatCard title="Hours Worked" value={`${totalHours.toFixed(1)}h`} subtitle={`${myRecords.length} logged days`} icon={Clock} color="blue" />
            </div>

            {/* Personal Attendance History Table */}
            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-4 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-sm text-zinc-900 dark:text-white">
                  My Attendance History
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    value={myMonthFilter}
                    onChange={(e) => setMyMonthFilter(e.target.value)}
                    aria-label="Filter my attendance by month"
                    className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200"
                  />
                  {myMonthFilter && (
                    <button
                      type="button"
                      onClick={() => setMyMonthFilter('')}
                      className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300"
                    >
                      All
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto max-h-[480px]">
                <table className="w-full text-left text-xs min-w-[760px]">
                  <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-3 w-12 text-center">S.No</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Clock In</th>
                      <th className="py-3 px-3">Clock Out</th>
                      <th className="py-3 px-3 text-right">Hours</th>
                      <th className="py-3 px-3 text-right">OT</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {myRecords.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 px-4 text-center text-zinc-500">
                          No attendance records found for your profile.
                        </td>
                      </tr>
                    ) : (
                      myRecords.map((rec, idx) => (
                        <tr key={rec.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                          <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white whitespace-nowrap tabular-nums">
                            {rec.date}
                          </td>
                          <td className="py-3 px-3 tabular-nums font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {rec.clockIn || '—'}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {rec.clockOut || '—'}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">{(rec.hoursWorked || 0).toFixed(1)}h</td>
                          <td className="py-3 px-3 text-right tabular-nums text-zinc-500">
                            {(rec.overtimeHours || 0).toFixed(1)}h
                          </td>
                          <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                            {rec.punchLocationName || (rec.punchLocationMode === 'outside' ? 'Outside / OD' : 'Hospital Biometric')}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <Badge
                              variant={
                                rec.status === 'present'
                                  ? 'success'
                                  : rec.status === 'late' || rec.status === 'half_day'
                                  ? 'warning'
                                  : 'danger'
                              }
                              size="sm"
                            >
                              <span className="capitalize">{rec.status.replace(/_/g, ' ')}</span>
                            </Badge>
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

      {/* Employee Self-Service: MY PAYSLIPS */}
      {activeTab === 'my_payslips' && (() => {
        const me =
          staff.find(
            (s) =>
              s.id === currentUser?.id ||
              (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
          ) || staff[0];
        const mySlips = me
          ? payroll.filter(
              (p) => p.staffId === me.id || (me.employeeId && p.employeeId === me.employeeId)
            )
          : [];
        const myPaidTotal = mySlips
          .filter((p) => p.status === 'paid')
          .reduce((s, p) => s + (p.netSalary || 0), 0);
        const myPendingTotal = mySlips
          .filter((p) => p.status !== 'paid')
          .reduce((s, p) => s + (p.netSalary || 0), 0);

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard title="My Payslips" value={mySlips.length} subtitle={me ? `${me.firstName} ${me.lastName}` : 'Employee'} icon={FileCheck} color="blue" />
              <StatCard title="Total Credited" value={formatCurrency(myPaidTotal)} subtitle="Paid salary records" icon={CheckCircle} color="emerald" />
              <StatCard title="Pending Credit" value={formatCurrency(myPendingTotal)} subtitle="Awaiting disbursement" icon={Clock} color="amber" />
            </div>

            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase text-zinc-500">
                    <tr>
                      <th className="py-3 px-3 w-12 text-center">S.No</th>
                      <th className="py-3 px-4">Month / Year</th>
                      <th className="py-3 px-3 text-right">Basic</th>
                      <th className="py-3 px-3 text-right">Allowances</th>
                      <th className="py-3 px-3 text-right">Deductions + Tax</th>
                      <th className="py-3 px-3 text-right">Net Salary</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {mySlips.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-zinc-500">
                          No payslips generated yet for your profile.
                        </td>
                      </tr>
                    ) : (
                      mySlips.map((pay, idx) => (
                        <tr key={pay.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                          <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{pay.monthYear}</td>
                          <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(pay.basicSalary)}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-emerald-700">{formatCurrency(pay.allowances)}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-rose-600">-{formatCurrency(pay.deductions + pay.taxDeduction)}</td>
                          <td className="py-3 px-3 text-right tabular-nums font-bold text-zinc-900 dark:text-white">{formatCurrency(pay.netSalary)}</td>
                          <td className="py-3 px-3 text-center">
                            <Badge variant={pay.status === 'paid' ? 'success' : 'warning'} size="sm">{pay.status}</Badge>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedPayslip(pay)}
                              className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 text-xs font-medium inline-flex items-center gap-1"
                            >
                              <Printer className="w-3.5 h-3.5 text-blue-600" /> View / Print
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

      {/* Employee Self-Service: MY LEAVE & PERMISSION */}
      {activeTab === 'my_leave_permission' && (() => {
        const me =
          staff.find(
            (s) =>
              s.id === currentUser?.id ||
              (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
          ) || staff[0];
        const myLeaves = me
          ? leaves.filter((l) => l.staffId === me.id || (me.employeeId && l.employeeId === me.employeeId))
          : [];
        const myPerms = me
          ? permissions.filter((p) => p.staffId === me.id || (me.employeeId && p.employeeId === me.employeeId))
          : [];
        const myLeavesPending = myLeaves.filter((l) => l.status === 'pending');
        const myLeavesCompleted = myLeaves.filter((l) => l.status !== 'pending');
        const myPermsPending = myPerms.filter((p) => p.status === 'pending');
        const myPermsCompleted = myPerms.filter((p) => p.status !== 'pending');

        const shownLeaves = myLpStatusTab === 'pending' ? myLeavesPending : myLeavesCompleted;
        const shownPerms = myLpStatusTab === 'pending' ? myPermsPending : myPermsCompleted;

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="My Leaves Pending" value={myLeavesPending.length} subtitle="Awaiting approval" icon={Calendar} color="amber" onClick={() => { setMyLpSubTab('leaves'); setMyLpStatusTab('pending'); }} />
              <StatCard title="My Leaves Approved" value={myLeaves.filter((l) => l.status === 'approved').length} subtitle={`${myLeavesCompleted.length} completed total`} icon={CheckCircle} color="emerald" onClick={() => { setMyLpSubTab('leaves'); setMyLpStatusTab('completed'); }} />
              <StatCard title="My Permissions Pending" value={myPermsPending.length} subtitle="Gate pass requests" icon={KeyRound} color="blue" onClick={() => { setMyLpSubTab('permissions'); setMyLpStatusTab('pending'); }} />
              <StatCard title="My Permissions Approved" value={myPerms.filter((p) => p.status === 'approved').length} subtitle={`${myPermsCompleted.length} completed total`} icon={FileCheck} color="indigo" onClick={() => { setMyLpSubTab('permissions'); setMyLpStatusTab('completed'); }} />
            </div>

            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="p-4 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 bg-zinc-200/70 dark:bg-zinc-800 p-1 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setMyLpSubTab('leaves')}
                    className={`px-3.5 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      myLpSubTab === 'leaves'
                        ? 'bg-white dark:bg-zinc-950 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    My Leaves ({myLeaves.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMyLpSubTab('permissions')}
                    className={`px-3.5 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      myLpSubTab === 'permissions'
                        ? 'bg-white dark:bg-zinc-950 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    My Permissions ({myPerms.length})
                  </button>
                </div>

                <div className="inline-flex items-center gap-1 bg-zinc-200/70 dark:bg-zinc-800 p-1 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setMyLpStatusTab('pending')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      myLpStatusTab === 'pending'
                        ? 'bg-white dark:bg-zinc-950 text-amber-700 dark:text-amber-400 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Pending
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 tabular-nums leading-none">
                      {myLpSubTab === 'leaves' ? myLeavesPending.length : myPermsPending.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMyLpStatusTab('completed')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      myLpStatusTab === 'completed'
                        ? 'bg-white dark:bg-zinc-950 text-emerald-700 dark:text-emerald-400 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Completed
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 tabular-nums leading-none">
                      {myLpSubTab === 'leaves' ? myLeavesCompleted.length : myPermsCompleted.length}
                    </span>
                  </button>
                </div>
              </div>

              {myLpSubTab === 'leaves' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">S.No</th>
                        <th className="py-3 px-4">Leave Type</th>
                        <th className="py-3 px-4">Period &amp; Days</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {shownLeaves.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 px-4 text-center text-zinc-500">
                            No {myLpStatusTab} leave requests found.
                          </td>
                        </tr>
                      ) : (
                        shownLeaves.map((leave, idx) => (
                          <tr key={leave.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                            <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                            <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{leave.leaveType} Leave</td>
                            <td className="py-3 px-4 tabular-nums">
                              <div>
                                {formatDate(leave.startDate)}
                                {leave.durationType === 'half_day' ? '' : ` – ${formatDate(leave.endDate)}`}{' '}
                                <span className="text-zinc-500">
                                  ({leave.totalDays} {leave.totalDays === 0.5 || leave.totalDays === 1 ? 'day' : 'days'})
                                </span>
                              </div>
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded ${
                                  leave.durationType === 'half_day'
                                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                                }`}
                              >
                                {leave.durationType === 'half_day'
                                  ? `Half Day${leave.halfDaySession ? ` · ${leave.halfDaySession}` : ''}`
                                  : 'Full Day'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{leave.reason}</td>
                            <td className="py-3 px-4 text-center">
                              <Badge
                                variant={leave.status === 'approved' ? 'success' : leave.status === 'rejected' ? 'danger' : 'warning'}
                                size="sm"
                              >
                                <span className="capitalize">{leave.status}</span>
                              </Badge>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">S.No</th>
                        <th className="py-3 px-4">Gate Pass #</th>
                        <th className="py-3 px-4">Type &amp; Reason</th>
                        <th className="py-3 px-4">Date &amp; Time Slot</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Pass</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {shownPerms.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 px-4 text-center text-zinc-500">
                            No {myLpStatusTab} permission requests found.
                          </td>
                        </tr>
                      ) : (
                        shownPerms.map((perm, idx) => (
                          <tr key={perm.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                            <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                            <td className="py-3 px-4 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              {perm.gatePassNo}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900 dark:text-white">{perm.permissionType}</p>
                              <p className="text-[11px] text-zinc-500">{perm.reason}</p>
                            </td>
                            <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                              {formatDate(perm.date)} · {perm.fromTime} – {perm.toTime} ({perm.durationHours}h)
                            </td>
                            <td className="py-3 px-3 text-center">
                              <Badge
                                variant={perm.status === 'approved' ? 'success' : perm.status === 'rejected' ? 'danger' : 'warning'}
                                size="sm"
                              >
                                <span className="capitalize">{perm.status}</span>
                              </Badge>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {perm.status !== 'pending' ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedGatePass(perm)}
                                  className="px-2.5 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 text-xs font-medium inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3.5 h-3.5 text-blue-600" /> Gate Pass
                                </button>
                              ) : (
                                <span className="text-[11px] text-zinc-400">Pending</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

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
                              {rec.lateByMins > 0 ? formatLateDuration(rec.lateByMins) : 'Late'}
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
                            type="button"
                            onClick={() => setPrintIdStaff(member)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors inline-flex items-center gap-1"
                            title="Print Staff ID Card"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print ID
                          </button>
                          <button
                            onClick={() => {
                              setEditingPrivilegeStaff(member);
                              setSelectedPrivilege(member.attendancePrivilege || 'inside_only');
                              setSelectedLocationId(member.assignedLocationId || '');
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
      {activeTab === 'leaves' && (() => {
        const pendingLeaves = leaves.filter((l) => l.status === 'pending');
        const completedLeaves = leaves.filter((l) => l.status !== 'pending');
        const displayedLeaves = leaveStatusTab === 'pending' ? pendingLeaves : completedLeaves;

        return (
        <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="p-4 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-semibold text-zinc-900 dark:text-white text-sm">
                Staff Leave Applications
              </h3>
              <div className="inline-flex items-center gap-1 bg-zinc-200/70 dark:bg-zinc-800 p-1 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setLeaveStatusTab('pending')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                    leaveStatusTab === 'pending'
                      ? 'bg-white dark:bg-zinc-950 text-amber-700 dark:text-amber-400 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Pending
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 tabular-nums leading-none">
                    {pendingLeaves.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeaveStatusTab('completed')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                    leaveStatusTab === 'completed'
                      ? 'bg-white dark:bg-zinc-950 text-emerald-700 dark:text-emerald-400 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Completed
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 tabular-nums leading-none">
                    {completedLeaves.length}
                  </span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(true)}
              className="px-3.5 py-1.5 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white rounded-md text-xs font-medium inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Submit Leave
            </button>
          </div>

          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-3 w-12 text-center">S.No</th>
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">Leave Type</th>
                <th className="py-3 px-4">Period &amp; Duration</th>
                <th className="py-3 px-4">Stated Reason</th>
                <th className="py-3 px-4">Approval Status</th>
                <th className="py-3 px-4 text-right">HR Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {displayedLeaves.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-zinc-500">
                    No {leaveStatusTab} leave applications found.
                  </td>
                </tr>
              ) : (
                displayedLeaves.map((leave, idx) => (
                  <tr key={leave.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                    <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">
                      {leave.staffName}
                      <span className="text-[10px] text-zinc-500 font-mono block font-normal">
                        {leave.employeeId} • {leave.department}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-zinc-700 dark:text-zinc-300">{leave.leaveType} Leave</td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {formatDate(leave.startDate)}
                        {leave.durationType === 'half_day' ? '' : ` to ${formatDate(leave.endDate)}`}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-zinc-500 font-semibold">
                          ({leave.totalDays} {leave.totalDays === 0.5 || leave.totalDays === 1 ? 'Day' : 'Days'})
                        </span>
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            leave.durationType === 'half_day'
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {leave.durationType === 'half_day'
                            ? `Half Day${leave.halfDaySession ? ` · ${leave.halfDaySession}` : ''}`
                            : 'Full Day'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 max-w-xs">{leave.reason}</td>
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
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {leave.status === 'pending' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(leave.id, 'approved')}
                            className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 text-xs inline-flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(leave.id, 'rejected')}
                            className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 text-xs inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-zinc-400 italic">Completed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
        );
      })()}

      {/* Tab 4: Staff Permissions & Gate Pass */}
      {activeTab === 'permissions' && (() => {
        const pendingPerms = permissions.filter((p) => p.status === 'pending');
        const approvedPerms = permissions.filter((p) => p.status === 'approved');
        const rejectedPerms = permissions.filter((p) => p.status === 'rejected');
        const completedPerms = permissions.filter((p) => p.status !== 'pending');
        const permTypes = Array.from(new Set(permissions.map((p) => p.permissionType).filter(Boolean))).sort();

        const q = searchTerm.trim().toLowerCase();
        const basePerms = permStatusTab === 'pending' ? pendingPerms : completedPerms;
        const displayedPerms = basePerms.filter((p) => {
          const matchType = permTypeFilter === 'all' || p.permissionType === permTypeFilter;
          const matchQ =
            !q ||
            (p.staffName || '').toLowerCase().includes(q) ||
            (p.employeeId || '').toLowerCase().includes(q) ||
            (p.department || '').toLowerCase().includes(q) ||
            (p.gatePassNo || '').toLowerCase().includes(q) ||
            (p.reason || '').toLowerCase().includes(q);
          return matchType && matchQ;
        });

        const getInitials = (name: string) =>
          (name || 'S')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() || '')
            .join('');

        return (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Permissions"
              value={permissions.length}
              subtitle="All gate pass requests"
              icon={KeyRound}
              color="blue"
            />
            <StatCard
              title="Pending Approval"
              value={pendingPerms.length}
              subtitle="Awaiting HR decision"
              icon={Clock}
              color="amber"
              onClick={() => setPermStatusTab('pending')}
            />
            <StatCard
              title="Approved"
              value={approvedPerms.length}
              subtitle="Gate pass ready to print"
              icon={CheckCircle}
              color="emerald"
              onClick={() => setPermStatusTab('completed')}
            />
            <StatCard
              title="Rejected"
              value={rejectedPerms.length}
              subtitle="Declined requests"
              icon={XCircle}
              color="rose"
              onClick={() => setPermStatusTab('completed')}
            />
          </div>

          {/* Filter & Tabs Toolbar */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setPermStatusTab('pending')}
                  className={`px-3.5 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                    permStatusTab === 'pending'
                      ? 'bg-white dark:bg-zinc-800 text-amber-700 dark:text-amber-400 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Pending
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 tabular-nums leading-none">
                    {pendingPerms.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPermStatusTab('completed')}
                  className={`px-3.5 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                    permStatusTab === 'completed'
                      ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  Completed
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 tabular-nums leading-none">
                    {completedPerms.length}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsPermissionModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white rounded-md text-xs font-medium inline-flex items-center gap-1.5"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Apply Permission / Gate Pass
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="relative sm:col-span-6">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search staff name, EMP ID, gate pass # or reason..."
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="sm:col-span-4">
                <SearchableSelect
                  value={permTypeFilter}
                  onChange={setPermTypeFilter}
                  placeholder="All Permission Types"
                  searchPlaceholder="Search type..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Permission Types' },
                    ...permTypes.map((t) => ({ value: t, label: t })),
                  ]}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                {(permTypeFilter !== 'all' || searchTerm.trim()) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPermTypeFilter('all');
                      setSearchTerm('');
                    }}
                    className="w-full sm:w-auto px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Reset
                  </button>
                ) : (
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {displayedPerms.length} shown
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Permissions List Table */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[540px]">
              <table className="w-full text-left text-xs min-w-[920px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">Gate Pass</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Type &amp; Reason</th>
                    <th className="py-3 px-4">Date &amp; Time Slot</th>
                    <th className="py-3 px-3 text-center">Duration</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {displayedPerms.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 px-4 text-center">
                        <KeyRound className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          No {permStatusTab} permission requests found
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Try clearing filters or apply a new permission / gate pass.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    displayedPerms.map((perm, idx) => (
                      <tr key={perm.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                        <td className="py-3.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 font-mono font-semibold text-blue-700 dark:text-blue-300 text-[11px]">
                            <KeyRound className="w-3 h-3" />
                            {perm.gatePassNo}
                          </span>
                          <span className="block text-[10px] text-zinc-500 mt-1 tabular-nums">
                            Applied {formatDate(perm.appliedOn)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 shrink-0">
                              {getInitials(perm.staffName)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-zinc-900 dark:text-white truncate">{perm.staffName}</p>
                              <p className="text-[10px] text-zinc-500 truncate">
                                <span className="font-mono">{perm.employeeId}</span> · {perm.department}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[260px]">
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">{perm.permissionType}</p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5" title={perm.reason}>
                            {perm.reason}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                          <p className="font-medium text-zinc-800 dark:text-zinc-200">{formatDate(perm.date)}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-zinc-400" />
                            {perm.fromTime} – {perm.toTime}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums text-[11px]">
                            {perm.durationHours} hrs
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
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
                            <span className="capitalize">{perm.status}</span>
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {perm.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updatePermissionStatus(perm.id, 'approved')}
                                  className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] inline-flex items-center gap-1 transition-colors"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updatePermissionStatus(perm.id, 'rejected')}
                                  className="px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-medium text-[11px] inline-flex items-center gap-1 transition-colors"
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedGatePass(perm)}
                                className="px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium text-[11px] inline-flex items-center gap-1.5 transition-colors"
                              >
                                <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                Gate Pass
                              </button>
                            )}
                          </div>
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
          {payrollNotice && (
            <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2"><CheckCircle className="w-4 h-4 shrink-0" />{payrollNotice}</span>
              <button type="button" onClick={() => setPayrollNotice(null)} className="text-emerald-700">×</button>
            </div>
          )}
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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nowDate = new Date();
                    const targetMonth = payrollMonth === 'all' ? PAYROLL_MONTHS[nowDate.getMonth()] : payrollMonth;
                    const targetYear = payrollYear === 'all' ? String(nowDate.getFullYear()) : payrollYear;
                    setGenPayMonth(targetMonth);
                    setGenPayYear(targetYear);
                    setGenPaySearch('');
                    setGenSelectedStaffIds([]);
                    setGenModalMessage(null);
                    setIsGeneratePayslipModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  Generate Payslip
                </button>
                <span className="text-xs px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 tabular-nums font-medium">
                  {filteredPayroll.length} record{filteredPayroll.length === 1 ? '' : 's'}
                </span>
              </div>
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
        subtitle="Select Full Day or Half Day leave and route to HR for approval."
        maxWidth="md"
      >
        <form onSubmit={handleLeaveSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Staff Member *</label>
            <select
              value={leaveForm.staffId}
              onChange={(e) => setLeaveForm({ ...leaveForm, staffId: e.target.value })}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.designation})
                </option>
              ))}
            </select>
          </div>

          {/* Full Day vs Half Day Toggle */}
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Leave Duration Type *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'full_day', label: 'Full Day', sub: '1 or more days' },
                { id: 'half_day', label: 'Half Day', sub: '0.5 day (session)' },
              ] as const).map((opt) => {
                const active = leaveForm.durationType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setLeaveForm((prev) => ({
                        ...prev,
                        durationType: opt.id,
                        totalDays: opt.id === 'half_day' ? 0.5 : prev.totalDays < 1 ? 1 : prev.totalDays,
                        endDate: opt.id === 'half_day' ? prev.startDate : prev.endDate,
                      }))
                    }
                    className={`p-2.5 rounded-md border text-left transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <p className="font-semibold text-xs">{opt.label}</p>
                    <p className="text-[10px] opacity-75">{opt.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Leave Category *</label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value as any })}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="Casual">Casual Leave (CL)</option>
                <option value="Sick">Sick Leave (SL)</option>
                <option value="Privilege">Privilege / Annual (PL)</option>
                <option value="Emergency">Emergency Leave</option>
              </select>
            </div>
            {leaveForm.durationType === 'half_day' ? (
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Half Day Session *</label>
                <select
                  value={leaveForm.halfDaySession}
                  onChange={(e) =>
                    setLeaveForm({
                      ...leaveForm,
                      halfDaySession: e.target.value as 'Morning (First Half)' | 'Afternoon (Second Half)',
                    })
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                >
                  <option value="Morning (First Half)">Morning (First Half)</option>
                  <option value="Afternoon (Second Half)">Afternoon (Second Half)</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Total Days *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={leaveForm.totalDays}
                  onChange={(e) => setLeaveForm({ ...leaveForm, totalDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          <div className={leaveForm.durationType === 'half_day' ? '' : 'grid grid-cols-2 gap-3'}>
            <div>
              <DatePicker
                label={leaveForm.durationType === 'half_day' ? 'Leave Date (DD-MM-YYYY)' : 'Start Date (DD-MM-YYYY)'}
                required
                value={leaveForm.startDate}
                onChange={(val) =>
                  setLeaveForm((prev) => ({
                    ...prev,
                    startDate: val,
                    endDate: prev.durationType === 'half_day' ? val : prev.endDate,
                  }))
                }
              />
            </div>
            {leaveForm.durationType !== 'half_day' && (
              <div>
                <DatePicker
                  label="End Date (DD-MM-YYYY)"
                  required
                  value={leaveForm.endDate}
                  onChange={(val) => setLeaveForm({ ...leaveForm, endDate: val })}
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Reason for Leave *</label>
            <textarea
              required
              rows={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="Provide reason for absence..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(false)}
              className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium rounded-md"
            >
              Submit {leaveForm.durationType === 'half_day' ? 'Half Day (0.5d)' : 'Leave'} Application
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply Permission / Gate Pass Modal (12-hour AM/PM picker & responsive layout) */}
      <Modal
        isOpen={isPermissionModalOpen}
        onClose={() => {
          setIsPermissionModalOpen(false);
          setPermShiftError(null);
        }}
        title="Apply Staff Duty Permission & Gate Pass"
        subtitle="Permission times must fall inside the employee's assigned shift schedule."
        maxWidth="lg"
      >
        {(() => {
          const selectedEmp = staff.find((s) => s.id === permForm.staffId);
          const shiftCheck = validatePermissionShiftTime(
            selectedEmp?.shiftTiming,
            permForm.fromTime,
            permForm.toTime
          );

          const split24h = (hhmm: string) => {
            const total = parseTimeToMinutes(hhmm) ?? 540;
            const h24 = Math.floor(total / 60) % 24;
            const min = total % 60;
            const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
            const h12 = h24 % 12 || 12;
            return { h12, min, period };
          };

          const build24h = (h12: number, min: number, period: 'AM' | 'PM') => {
            let h24 = h12 % 12;
            if (period === 'PM') h24 += 12;
            return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
          };

          const updateTimeField = (field: 'fromTime' | 'toTime', h12: number, min: number, period: 'AM' | 'PM') => {
            const nextVal = build24h(h12, min, period);
            const nextFrom = field === 'fromTime' ? nextVal : permForm.fromTime;
            const nextTo = field === 'toTime' ? nextVal : permForm.toTime;
            const c = validatePermissionShiftTime(selectedEmp?.shiftTiming, nextFrom, nextTo);
            setPermForm((prev) => ({
              ...prev,
              [field]: nextVal,
              durationHours: c.durationHours ?? prev.durationHours,
            }));
            setPermShiftError(c.error);
          };

          const fromParts = split24h(permForm.fromTime);
          const toParts = split24h(permForm.toTime);
          const fromDisplay = formatMinutes12h(parseTimeToMinutes(permForm.fromTime) ?? 660);
          const toDisplay = formatMinutes12h(parseTimeToMinutes(permForm.toTime) ?? 780);
          const minuteChoices = [0, 15, 30, 45];
          const fromMinutes = minuteChoices.includes(fromParts.min) ? minuteChoices : [...minuteChoices, fromParts.min].sort((a, b) => a - b);
          const toMinutes = minuteChoices.includes(toParts.min) ? minuteChoices : [...minuteChoices, toParts.min].sort((a, b) => a - b);

          return (
        <form onSubmit={handlePermissionSubmit} className="space-y-4 text-xs">
          {/* Staff Member + Assigned Shift Window */}
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Staff Member *</label>
            <select
              value={permForm.staffId}
              onChange={(e) => {
                const nextStaff = staff.find((s) => s.id === e.target.value);
                const nextShift = nextStaff?.shiftTiming || '08:00 AM - 04:30 PM';
                const [sp] = nextShift.split(/\s*[-–]\s*/);
                const startM = parseTimeToMinutes(sp) ?? 480;
                const defaultFrom = formatMinutes24h(startM + 120);
                const defaultTo = formatMinutes24h(startM + 240);
                setPermForm((prev) => ({
                  ...prev,
                  staffId: e.target.value,
                  fromTime: defaultFrom,
                  toTime: defaultTo,
                  durationHours: 2,
                }));
                setPermShiftError(null);
              }}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-medium"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.designation} - {s.departmentName})
                </option>
              ))}
            </select>

            <div className="mt-2 px-3 py-2 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                Assigned Shift Window:
              </span>
              <strong className="tabular-nums">{shiftCheck.shiftLabel}</strong>
            </div>
          </div>

          {/* Responsive Category + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Permission Category *</label>
              <select
                value={permForm.permissionType}
                onChange={(e) => setPermForm({ ...permForm, permissionType: e.target.value as any })}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-medium"
              >
                <option value="Mid-Day Short Absence">Mid-Day Short Absence (Max 2-3 hrs)</option>
                <option value="Late Coming">Late Arrival Permission</option>
                <option value="Early Departure">Early Departure Permission</option>
                <option value="Official On-Duty (OD)">Official On-Duty (OD) Visit</option>
                <option value="Personal Emergency">Personal Emergency Duty Leave</option>
              </select>
            </div>
            <div>
              <DatePicker
                label="Date (DD-MM-YYYY)"
                required
                value={permForm.date}
                onChange={(val) => setPermForm({ ...permForm, date: val })}
              />
            </div>
          </div>

          {/* Responsive 12-Hour AM / PM Time Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* From Time */}
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                !shiftCheck.valid
                  ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900'
                  : 'bg-zinc-50/80 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <label className="font-semibold text-zinc-700 dark:text-zinc-300">From Time *</label>
                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {fromDisplay}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="From hour"
                  value={fromParts.h12}
                  onChange={(e) => updateTimeField('fromTime', Number(e.target.value), fromParts.min, fromParts.period)}
                  className="flex-1 min-w-0 px-2 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-medium tabular-nums focus:outline-none focus:border-blue-500"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                    <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
                  ))}
                </select>
                <span className="font-bold text-zinc-400">:</span>
                <select
                  aria-label="From minute"
                  value={fromParts.min}
                  onChange={(e) => updateTimeField('fromTime', fromParts.h12, Number(e.target.value), fromParts.period)}
                  className="flex-1 min-w-0 px-2 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-medium tabular-nums focus:outline-none focus:border-blue-500"
                >
                  {fromMinutes.map((m) => (
                    <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                  ))}
                </select>
                <div className="inline-flex rounded-md border border-zinc-300 dark:border-zinc-700 overflow-hidden shrink-0">
                  {(['AM', 'PM'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateTimeField('fromTime', fromParts.h12, fromParts.min, p)}
                      className={`px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                        fromParts.period === p
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* To Time */}
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                !shiftCheck.valid
                  ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900'
                  : 'bg-zinc-50/80 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <label className="font-semibold text-zinc-700 dark:text-zinc-300">To Time *</label>
                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {toDisplay}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="To hour"
                  value={toParts.h12}
                  onChange={(e) => updateTimeField('toTime', Number(e.target.value), toParts.min, toParts.period)}
                  className="flex-1 min-w-0 px-2 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-medium tabular-nums focus:outline-none focus:border-blue-500"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                    <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
                  ))}
                </select>
                <span className="font-bold text-zinc-400">:</span>
                <select
                  aria-label="To minute"
                  value={toParts.min}
                  onChange={(e) => updateTimeField('toTime', toParts.h12, Number(e.target.value), toParts.period)}
                  className="flex-1 min-w-0 px-2 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-medium tabular-nums focus:outline-none focus:border-blue-500"
                >
                  {toMinutes.map((m) => (
                    <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                  ))}
                </select>
                <div className="inline-flex rounded-md border border-zinc-300 dark:border-zinc-700 overflow-hidden shrink-0">
                  {(['AM', 'PM'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateTimeField('toTime', toParts.h12, toParts.min, p)}
                      className={`px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                        toParts.period === p
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live Selected Range & Duration Summary Bar */}
          {shiftCheck.valid ? (
            <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-800 dark:text-emerald-300 font-medium tabular-nums">
                Selected Slot: <strong>{fromDisplay} – {toDisplay}</strong>
              </span>
              <Badge variant="success" size="sm">
                Duration: {shiftCheck.durationHours ?? permForm.durationHours} hrs
              </Badge>
            </div>
          ) : (
            <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{permShiftError || shiftCheck.error}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Detailed Reason for Permission *</label>
            <textarea
              required
              rows={3}
              value={permForm.reason}
              onChange={(e) => setPermForm({ ...permForm, reason: e.target.value })}
              placeholder="State reason (e.g. Bank official visit, IMA meeting, urgent family duty)..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPermissionModalOpen(false);
                setPermShiftError(null);
              }}
              className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!shiftCheck.valid}
              className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-md"
            >
              Generate Permission &amp; Gate Pass
            </button>
          </div>
        </form>
          );
        })()}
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

      {/* Generate Payslip Modal — Select Employee(s) & View Generated List */}
      {isGeneratePayslipModalOpen && (() => {
        const targetPeriod = `${genPayMonth} ${genPayYear}`;
        const generatedForPeriod = payroll.filter(
          (p) => (p.monthYear || '').trim().toLowerCase() === targetPeriod.toLowerCase()
        );
        const generatedByStaffId = new Map(generatedForPeriod.map((p) => [p.staffId, p]));
        const q = genPaySearch.trim().toLowerCase();
        const activeStaffList = staff.filter((s) => s.isActive);
        const filteredActiveStaff = activeStaffList.filter((s) => {
          if (!q) return true;
          return (
            `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
            (s.employeeId || '').toLowerCase().includes(q) ||
            (s.departmentName || '').toLowerCase().includes(q) ||
            (s.designation || '').toLowerCase().includes(q)
          );
        });
        const pendingFilteredIds = filteredActiveStaff
          .filter((s) => !generatedByStaffId.has(s.id))
          .map((s) => s.id);
        const pendingCount = activeStaffList.filter((s) => !generatedByStaffId.has(s.id)).length;
        const allPendingSelected =
          pendingFilteredIds.length > 0 &&
          pendingFilteredIds.every((id) => genSelectedStaffIds.includes(id));

        const toggleStaffSelection = (id: string) => {
          setGenSelectedStaffIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          );
        };

        const handleToggleAllPending = () => {
          if (allPendingSelected) {
            setGenSelectedStaffIds((prev) => prev.filter((id) => !pendingFilteredIds.includes(id)));
          } else {
            setGenSelectedStaffIds((prev) => Array.from(new Set([...prev, ...pendingFilteredIds])));
          }
        };

        const handleGenerateSelected = () => {
          if (genSelectedStaffIds.length === 0) return;
          const added = generatePayrollForPeriod(targetPeriod, genSelectedStaffIds);
          setPayrollMonth(genPayMonth);
          setPayrollYear(genPayYear);
          setGenSelectedStaffIds([]);
          if (added > 0) {
            const msg = `Generated ${added} payslip${added === 1 ? '' : 's'} for ${targetPeriod}.`;
            setGenModalMessage(msg);
            setPayrollNotice(msg);
            window.setTimeout(() => setPayrollNotice(null), 4500);
          } else {
            setGenModalMessage(`Selected employee(s) already have payslips for ${targetPeriod}.`);
          }
        };

        const generatedTotalNet = generatedForPeriod.reduce((sum, p) => sum + (p.netSalary || 0), 0);

        return (
          <Modal
            isOpen={isGeneratePayslipModalOpen}
            onClose={() => setIsGeneratePayslipModalOpen(false)}
            title="Generate Employee Payslip"
            subtitle="Select one or more employees to generate payslips and review all generated records for the selected cycle."
            maxWidth="3xl"
          >
            <div className="space-y-4 text-xs">
              {/* Cycle Selection Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Pay Month
                  </label>
                  <SearchableSelect
                    value={genPayMonth}
                    onChange={(val) => {
                      setGenPayMonth(val);
                      setGenSelectedStaffIds([]);
                      setGenModalMessage(null);
                    }}
                    placeholder="Select month..."
                    searchPlaceholder="Search month..."
                    buttonClassName="py-2 px-3 text-xs"
                    options={PAYROLL_MONTHS.map((m) => ({ value: m, label: m }))}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Pay Year
                  </label>
                  <SearchableSelect
                    value={genPayYear}
                    onChange={(val) => {
                      setGenPayYear(val);
                      setGenSelectedStaffIds([]);
                      setGenModalMessage(null);
                    }}
                    placeholder="Select year..."
                    searchPlaceholder="Search year..."
                    buttonClassName="py-2 px-3 text-xs"
                    options={payrollYearOptions.map((y) => ({ value: y, label: y }))}
                  />
                </div>
                <div className="sm:col-span-5 flex flex-wrap items-center sm:justify-end gap-2">
                  <Badge variant="warning" size="sm">
                    {pendingCount} Pending
                  </Badge>
                  <Badge variant="success" size="sm">
                    {generatedForPeriod.length} Generated
                  </Badge>
                </div>
              </div>

              {genModalMessage && (
                <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 font-medium flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    {genModalMessage}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGenModalMessage(null)}
                    className="text-emerald-700 dark:text-emerald-300 hover:opacity-80"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Section 1: Select Employees */}
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-900/70 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="font-semibold text-zinc-900 dark:text-white">
                      Select Employee(s) — {targetPeriod}
                    </span>
                    {genSelectedStaffIds.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold tabular-nums">
                        {genSelectedStaffIds.length} selected
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pendingFilteredIds.length === 0}
                      onClick={handleToggleAllPending}
                      className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 text-[11px] font-medium"
                    >
                      {allPendingSelected ? 'Deselect Pending' : 'Select All Pending'}
                    </button>
                    {genSelectedStaffIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setGenSelectedStaffIds([])}
                        className="px-2.5 py-1 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-[11px] font-medium"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={genPaySearch}
                      onChange={(e) => setGenPaySearch(e.target.value)}
                      placeholder="Search employee name, ID, department or designation..."
                      className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="overflow-auto max-h-56">
                  <table className="w-full text-left text-xs min-w-[600px]">
                    <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[10px] uppercase font-semibold text-zinc-500 dark:text-zinc-400">
                      <tr>
                        <th className="py-2 px-3 w-10 text-center">
                          <input
                            type="checkbox"
                            aria-label="Select all pending employees"
                            checked={allPendingSelected}
                            disabled={pendingFilteredIds.length === 0}
                            onChange={handleToggleAllPending}
                            className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500 disabled:opacity-40"
                          />
                        </th>
                        <th className="py-2 px-3">Employee</th>
                        <th className="py-2 px-3">Department / Role</th>
                        <th className="py-2 px-3 text-right">Basic Pay</th>
                        <th className="py-2 px-3 text-right">Est. Net</th>
                        <th className="py-2 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {filteredActiveStaff.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-zinc-500">
                            No active employees match your search.
                          </td>
                        </tr>
                      ) : (
                        filteredActiveStaff.map((emp) => {
                          const existing = generatedByStaffId.get(emp.id);
                          const isSelected = genSelectedStaffIds.includes(emp.id);
                          const basic = Math.max(0, Number(emp.basicSalary) || 0);
                          const allowances = Math.round(basic * 0.2);
                          const deductions = Math.round(basic * 0.08);
                          const tds = Math.round((basic + allowances) * 0.05);
                          const estNet = Math.max(0, basic + allowances - deductions - tds);

                          return (
                            <tr
                              key={emp.id}
                              onClick={() => {
                                if (!existing) toggleStaffSelection(emp.id);
                              }}
                              className={`transition-colors ${
                                existing
                                  ? 'bg-emerald-50/30 dark:bg-emerald-950/10'
                                  : isSelected
                                  ? 'bg-blue-50/60 dark:bg-blue-950/30 cursor-pointer'
                                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer'
                              }`}
                            >
                              <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${emp.firstName} ${emp.lastName}`}
                                  checked={Boolean(existing) || isSelected}
                                  disabled={Boolean(existing)}
                                  onChange={() => toggleStaffSelection(emp.id)}
                                  className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <p className="font-medium text-zinc-900 dark:text-white">
                                  {emp.firstName} {emp.lastName}
                                </p>
                                <p className="text-[10px] font-mono text-zinc-500">{emp.employeeId}</p>
                              </td>
                              <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400">
                                <p className="text-zinc-800 dark:text-zinc-200">{emp.departmentName || 'General'}</p>
                                <p className="text-[10px] text-zinc-500">{emp.designation}</p>
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                                {formatCurrency(basic)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums font-semibold text-zinc-900 dark:text-white">
                                {formatCurrency(existing ? existing.netSalary : estNet)}
                              </td>
                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                {existing ? (
                                  <Badge variant="success" size="sm">
                                    Generated
                                  </Badge>
                                ) : (
                                  <Badge variant="warning" size="sm">
                                    Pending
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="px-3.5 py-2.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Formula: Basic + 20% Allowances − 8% PF/ESI − 5% TDS
                  </p>
                  <button
                    type="button"
                    disabled={genSelectedStaffIds.length === 0}
                    onClick={handleGenerateSelected}
                    className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-xs inline-flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Generate Selected ({genSelectedStaffIds.length})
                  </button>
                </div>
              </div>

              {/* Section 2: Generated Payslips List */}
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-900/70 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-semibold text-zinc-900 dark:text-white">
                      Generated Payslips List — {targetPeriod}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 tabular-nums font-medium">
                      {generatedForPeriod.length} record{generatedForPeriod.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {generatedForPeriod.length > 0 && (
                    <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                      Total Net: {formatCurrency(generatedTotalNet)}
                    </span>
                  )}
                </div>

                <div className="overflow-auto max-h-48">
                  <table className="w-full text-left text-xs min-w-[600px]">
                    <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[10px] uppercase font-semibold text-zinc-500 dark:text-zinc-400">
                      <tr>
                        <th className="py-2 px-3 w-12 text-center">S.No</th>
                        <th className="py-2 px-3">Employee</th>
                        <th className="py-2 px-3">Department / Role</th>
                        <th className="py-2 px-3 text-right">Net Salary</th>
                        <th className="py-2 px-3 text-center">Payment Status</th>
                        <th className="py-2 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {generatedForPeriod.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-zinc-500">
                            No payslips generated yet for {targetPeriod}. Select employees above and click Generate Selected.
                          </td>
                        </tr>
                      ) : (
                        generatedForPeriod.map((pay, idx) => (
                          <tr key={pay.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                            <td className="py-2 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                            <td className="py-2 px-3">
                              <p className="font-medium text-zinc-900 dark:text-white">{pay.staffName}</p>
                              <p className="text-[10px] font-mono text-zinc-500">{pay.employeeId}</p>
                            </td>
                            <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400">
                              <p className="text-zinc-800 dark:text-zinc-200">{pay.department}</p>
                              <p className="text-[10px] text-zinc-500">{pay.designation}</p>
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-zinc-900 dark:text-white tabular-nums">
                              {formatCurrency(pay.netSalary)}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap">
                              <Badge variant={pay.status === 'paid' ? 'success' : 'warning'} size="sm">
                                {pay.status === 'paid' ? 'Paid' : 'Unpaid'}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsGeneratePayslipModalOpen(false);
                                  setSelectedPayslip(pay);
                                }}
                                className="px-2.5 py-1 rounded-md bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium text-[11px] inline-flex items-center gap-1"
                              >
                                <Printer className="w-3 h-3 text-blue-600 dark:text-blue-400" />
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

              <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsGeneratePayslipModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}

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

              <div className="pt-2 border-t border-slate-200">
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-sky-600" />
                  Tagged Location (Inside-Premises GPS Geofence)
                </label>
                <select
                  value={selectedLocationId}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-xs text-slate-900"
                >
                  <option value="">— No GPS Location Tagged —</option>
                  {locations.filter((l) => l.isActive).map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} · {loc.radiusMeters}m radius
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Restricts inside-premises clock-in to within this location&apos;s radius in meters.
                </p>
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

      {/* Attendance Geofence Map Modal (Google Maps Tiles + Radius Circle + Current GPS Marker) */}
      {isAttendanceMapOpen && (() => {
        const me =
          staff.find(
            (s) =>
              s.id === currentUser?.id ||
              (currentUser?.employeeId && s.employeeId === currentUser.employeeId)
          ) || staff[0];
        const taggedLoc = me?.assignedLocationId
          ? locations.find((l) => l.id === me.assignedLocationId && l.isActive)
          : undefined;
        if (!me || !taggedLoc) return null;
        const liveDistance = myGpsCoords
          ? getDistanceMeters(
              myGpsCoords.latitude,
              myGpsCoords.longitude,
              taggedLoc.latitude,
              taggedLoc.longitude
            )
          : null;
        const inRange = liveDistance !== null && liveDistance <= taggedLoc.radiusMeters;
        return (
          <Modal
            isOpen={isAttendanceMapOpen}
            onClose={() => setIsAttendanceMapOpen(false)}
            title={`Geofence Attendance · ${taggedLoc.name}`}
            subtitle={`Verify your live GPS marker is inside the ${taggedLoc.radiusMeters}m campus radius circle before punching in.`}
            maxWidth="2xl"
          >
            <div className="space-y-4 text-xs">
              {/* Status Strip */}
              <div
                className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                  myGpsLoading
                    ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300'
                    : liveDistance === null
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                    : inRange
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2 font-medium">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>
                    {myGpsLoading
                      ? 'Fetching your current GPS location...'
                      : liveDistance === null
                      ? myGpsError || 'Click "Refresh GPS" to mark your current location on the map.'
                      : inRange
                      ? `Within Allowed Radius — ${formatDistance(liveDistance)} away (allowed: ${taggedLoc.radiusMeters}m). Ready to Clock In.`
                      : `Outside Allowed Radius — ${formatDistance(liveDistance)} away (allowed: ${taggedLoc.radiusMeters}m). Move inside the circle to punch in.`}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={myGpsLoading}
                  onClick={() => fetchMyGps()}
                  className="px-3 py-1 rounded-md bg-white dark:bg-zinc-900 border border-current/20 font-semibold text-[11px] inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Navigation className="w-3 h-3" />
                  {myGpsLoading ? 'Locating...' : 'Refresh GPS'}
                </button>
              </div>

              {/* Interactive Google Maps View with Radius Circle & Current Marker */}
              <AttendanceGeofenceMap
                centerLat={taggedLoc.latitude}
                centerLng={taggedLoc.longitude}
                locationName={taggedLoc.name}
                radiusMeters={taggedLoc.radiusMeters}
                userCoords={myGpsCoords}
                distanceMeters={liveDistance}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
                  {myGpsCoords
                    ? `GPS: ${myGpsCoords.latitude.toFixed(6)}, ${myGpsCoords.longitude.toFixed(6)}`
                    : 'GPS not captured yet'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAttendanceMapOpen(false)}
                    className="px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={!myGpsCoords || !inRange || myGpsLoading}
                    onClick={() => {
                      const res = clockInStaff(
                        me.id,
                        'inside',
                        myPunchLocation || undefined,
                        myPunchRemarks || undefined,
                        myGpsCoords || undefined
                      );
                      setMyPunchFeedback(res);
                      if (res.success) {
                        setMyPunchLocation('');
                        setMyPunchRemarks('');
                        setIsAttendanceMapOpen(false);
                      }
                    }}
                    className="px-5 py-2 rounded-md bg-gradient-to-br from-emerald-500 to-emerald-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Confirm Clock In
                  </button>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Printable Staff ID Card Modal */}
      <StaffIdCardModal
        staff={printIdStaff}
        hospitalProfile={hospitalProfile}
        onClose={() => setPrintIdStaff(null)}
      />
    </div>
  );
};
