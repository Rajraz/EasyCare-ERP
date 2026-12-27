import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  BedDouble,
  UserCheck2,
  Stethoscope,
  Pill,
  FlaskConical,
  Receipt,
  Landmark,
  Ambulance as AmbulanceIcon,
  Layers,
  LogOut,
  Ticket,
  X,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Lock,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  ClipboardList,
  PackageCheck,
  ShieldCheck,
  BookOpen,
  CornerDownLeft,
  TrendingUp,
  Scale,
  BarChart3,
  Boxes,
  ShoppingCart,
  Building2,
  Clock,
  AlertTriangle,
  CalendarDays,
  CalendarCheck2,
  IndianRupee,
  ArrowLeftRight,
  Banknote,
  FileSpreadsheet,
  UserCheck,
  Truck,
  Ruler,
  MapPin,
  Tags,
  SlidersHorizontal,
} from 'lucide-react';
import Drawer from '@mui/material/Drawer';
import Tooltip from '@mui/material/Tooltip';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { cn } from '../../lib/utils';

export type ActiveModule =
  | 'dashboard'
  | 'patients'
  | 'opd_tokens'
  | 'wards'
  | 'hrm'
  | 'doctor'
  | 'doctor_duty'
  | 'doctor_rounds'
  | 'doctor_salary'
  | 'pharmacy'
  | 'pharmacy_po'
  | 'pharmacy_grn'
  | 'pharmacy_clearance'
  | 'laboratory'
  | 'billing'
  | 'finance'
  | 'finance_po'
  | 'finance_grn'
  | 'finance_debit_notes'
  | 'finance_payables'
  | 'finance_ledger'
  | 'finance_bank'
  | 'finance_pnl'
  | 'finance_balance_sheet'
  | 'finance_coa'
  | 'finance_journal'
  | 'finance_contra'
  | 'finance_receipt'
  | 'finance_payment'
  | 'finance_cheques'
  | 'finance_trial_balance'
  | 'finance_day_book'
  | 'finance_gst_summary'
  | 'reports_stock'
  | 'reports_sales'
  | 'reports_supplier'
  | 'hrm_my_attendance'
  | 'hrm_my_leave_permission'
  | 'hrm_my_payslips'
  | 'hrm_master'
  | 'hrm_attendance'
  | 'hrm_late'
  | 'hrm_monthly'
  | 'hrm_leave_permission'
  | 'hrm_payroll'
  | 'operations'
  | 'masters'
  | 'masters_users'
  | 'masters_roles'
  | 'masters_staff'
  | 'masters_departments'
  | 'masters_wards'
  | 'masters_pharmacy'
  | 'masters_laboratory'
  | 'masters_suppliers'
  | 'masters_uoms'
  | 'masters_categories'
  | 'masters_locations'
  | 'masters_profile';

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: ActiveModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: 'rose' | 'amber' | 'sky' | 'emerald' | 'slate';
  desc: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  isOpenMobile,
  onCloseMobile,
}) => {
  const { hasAccess, logout, currentUser, currentRole } = useAuth();
  const { patients, beds, pharmacyItems, labOrders, leaves, permissions, attendance, staff, hospitalProfile, opdTokens, purchaseBills, purchaseOrders, goodsReceiptNotes, debitNotes, masterUsers, departments, wards, labTests, vendors } =
    useHospital();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLiveQueue, setShowLiveQueue] = useState(true);
  const [doctorExpanded, setDoctorExpanded] = useState(
    () => activeModule === 'doctor' || activeModule === 'doctor_rounds'
  );
  const [pharmacyExpanded, setPharmacyExpanded] = useState(
    () => activeModule === 'pharmacy' || activeModule === 'pharmacy_po' || activeModule === 'pharmacy_grn' || activeModule === 'pharmacy_clearance'
  );
  const [financeExpanded, setFinanceExpanded] = useState(
    () =>
      activeModule === 'finance' ||
      activeModule === 'finance_po' ||
      activeModule === 'finance_grn' ||
      activeModule === 'finance_debit_notes' ||
      activeModule === 'finance_payables' ||
      activeModule === 'finance_ledger' ||
      activeModule === 'finance_bank' ||
      activeModule === 'finance_pnl' ||
      activeModule === 'finance_balance_sheet' ||
      activeModule === 'finance_coa' ||
      activeModule === 'finance_journal' ||
      activeModule === 'finance_contra' ||
      activeModule === 'finance_receipt' ||
      activeModule === 'finance_payment' ||
      activeModule === 'finance_cheques' ||
      activeModule === 'finance_trial_balance' ||
      activeModule === 'finance_day_book' ||
      activeModule === 'finance_gst_summary'
  );
  const [reportsExpanded, setReportsExpanded] = useState(
    () =>
      activeModule === 'reports_stock' ||
      activeModule === 'reports_sales' ||
      activeModule === 'reports_supplier'
  );
  const [hrmExpanded, setHrmExpanded] = useState(
    () =>
      activeModule === 'hrm' ||
      activeModule === 'hrm_my_attendance' ||
      activeModule === 'hrm_my_leave_permission' ||
      activeModule === 'hrm_my_payslips' ||
      activeModule === 'hrm_master' ||
      activeModule === 'hrm_attendance' ||
      activeModule === 'hrm_late' ||
      activeModule === 'hrm_monthly' ||
      activeModule === 'hrm_leave_permission' ||
      activeModule === 'hrm_payroll' ||
      activeModule === 'doctor_salary' ||
      activeModule === 'doctor_duty'
  );
  const [mastersExpanded, setMastersExpanded] = useState(
    () => activeModule === 'masters' || activeModule.startsWith('masters_')
  );
  const navRef = useRef<HTMLElement | null>(null);

  // Auto-expand the parent menu of the active route and scroll it smoothly into focus
  useEffect(() => {
    if (activeModule === 'doctor' || activeModule === 'doctor_rounds') {
      setDoctorExpanded(true);
    } else if (
      activeModule === 'pharmacy' ||
      activeModule === 'pharmacy_po' ||
      activeModule === 'pharmacy_grn' ||
      activeModule === 'pharmacy_clearance'
    ) {
      setPharmacyExpanded(true);
    } else if (
      activeModule === 'finance' ||
      activeModule === 'finance_po' ||
      activeModule === 'finance_grn' ||
      activeModule === 'finance_debit_notes' ||
      activeModule === 'finance_payables' ||
      activeModule === 'finance_ledger' ||
      activeModule === 'finance_bank' ||
      activeModule === 'finance_pnl' ||
      activeModule === 'finance_balance_sheet' ||
      activeModule === 'finance_coa' ||
      activeModule === 'finance_journal' ||
      activeModule === 'finance_contra' ||
      activeModule === 'finance_receipt' ||
      activeModule === 'finance_payment' ||
      activeModule === 'finance_cheques' ||
      activeModule === 'finance_trial_balance' ||
      activeModule === 'finance_day_book' ||
      activeModule === 'finance_gst_summary'
    ) {
      setFinanceExpanded(true);
    } else if (
      activeModule === 'reports_stock' ||
      activeModule === 'reports_sales' ||
      activeModule === 'reports_supplier'
    ) {
      setReportsExpanded(true);
    } else if (
      activeModule === 'hrm' ||
      activeModule === 'hrm_my_attendance' ||
      activeModule === 'hrm_my_leave_permission' ||
      activeModule === 'hrm_my_payslips' ||
      activeModule === 'hrm_master' ||
      activeModule === 'hrm_attendance' ||
      activeModule === 'hrm_late' ||
      activeModule === 'hrm_monthly' ||
      activeModule === 'hrm_leave_permission' ||
      activeModule === 'hrm_payroll' ||
      activeModule === 'doctor_salary' ||
      activeModule === 'doctor_duty'
    ) {
      setHrmExpanded(true);
    } else if (activeModule === 'masters' || activeModule.startsWith('masters_')) {
      setMastersExpanded(true);
    }

    const timer = window.setTimeout(() => {
      const activeEl = navRef.current?.querySelector('[data-sidebar-active="true"]');
      if (activeEl instanceof HTMLElement) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeModule]);

  const occupiedBedsCount = beds.filter((b) => b.status === 'occupied').length;
  const lowStockMedsCount = pharmacyItems.filter((m) => m.stockQuantity <= m.reorderLevel).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === 'pending').length;
  const pendingPermissionsCount = permissions.filter((p) => p.status === 'pending').length;
  const lateAttendanceCount = attendance.filter((a) => a.status === 'late').length;
  const pendingLabCount = labOrders.filter(
    (o) => o.status === 'pending_sample' || o.status === 'processing'
  ).length;
  const waitingTokensCount = opdTokens.filter(
    (t) => t.status === 'waiting' || t.status === 'in_consultation'
  ).length;
  const pendingClearanceCount = purchaseBills.filter(
    (b) =>
      b.clearanceStatus === 'pending_clearance' &&
      (b.requiresLedgerPosting || b.department?.toLowerCase().includes('pharmacy'))
  ).length;

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: 'Workspace',
        items: [
          {
            id: 'dashboard',
            label: 'Dashboard',
            icon: LayoutDashboard,
            desc: 'Hospital KPIs & Overview',
          },
          {
            id: 'patients',
            label: 'Patients & EMR',
            icon: Users,
            badge: patients.length.toString(),
            badgeColor: 'slate',
            desc: 'Records, Vitals & History',
          },
          {
            id: 'opd_tokens',
            label: 'OPD Tokens',
            icon: Ticket,
            badge: waitingTokensCount > 0 ? `${waitingTokensCount}` : undefined,
            badgeColor: 'sky',
            desc: 'Daily Token & Inward Queue',
          },
          {
            id: 'doctor',
            label: 'Doctor Desk',
            icon: Stethoscope,
            desc: 'Queue & Consultations',
          },
          {
            id: 'wards',
            label: 'Wards & Beds',
            icon: BedDouble,
            badge: `${occupiedBedsCount}/${beds.length}`,
            badgeColor: 'amber',
            desc: 'ICU & Floor Bed Status',
          },
        ],
      },
      {
        title: 'Departments',
        items: [
          {
            id: 'pharmacy',
            label: 'Pharmacy',
            icon: Pill,
            badge: lowStockMedsCount > 0 ? `${lowStockMedsCount}` : undefined,
            badgeColor: 'rose',
            desc: 'POS, Purchase Orders, GRN & Clearance',
          },
          {
            id: 'laboratory',
            label: 'Laboratory (LIS)',
            icon: FlaskConical,
            badge: pendingLabCount > 0 ? `${pendingLabCount}` : undefined,
            badgeColor: 'sky',
            desc: 'Tests, Samples & Reports',
          },
          {
            id: 'billing',
            label: 'Billing & Claims',
            icon: Receipt,
            desc: 'Invoices, Claims & Cashier',
          },
          {
            id: 'finance',
            label: 'Finance & ERP',
            icon: Landmark,
            desc: 'PO, GRN, BRS, P&L & Balance Sheet',
          },
          {
            id: 'reports_stock',
            label: 'Reports',
            icon: BarChart3,
            desc: 'Stock, Sales & Supplier Reports',
          },
          {
            id: 'hrm',
            label: 'HRM & Staff',
            icon: UserCheck2,
            badge: pendingLeavesCount > 0 ? `${pendingLeavesCount}` : undefined,
            badgeColor: 'rose',
            desc: 'Staff, Shifts & Payroll',
          },
          {
            id: 'operations',
            label: 'Operations & OT',
            icon: AmbulanceIcon,
            desc: 'Ambulance, OT & Facilities',
          },
          {
            id: 'masters',
            label: 'Masters & Settings',
            icon: Layers,
            desc: 'Staff, Wards, Formulary & Tests',
          },
        ],
      },
    ],
    [
      patients.length,
      waitingTokensCount,
      occupiedBedsCount,
      beds.length,
      lowStockMedsCount,
      pendingLabCount,
      pendingLeavesCount,
    ]
  );

  // Live queue quick items styled like GreatStack MyTasksSidebar
  const liveQueueItems = useMemo(
    () => [
      {
        id: 'opd_tokens' as ActiveModule,
        title: 'OPD Waiting Queue',
        subtitle: `${waitingTokensCount} active token${waitingTokensCount === 1 ? '' : 's'}`,
        dot: waitingTokensCount > 0 ? 'bg-blue-500' : 'bg-zinc-400',
      },
      {
        id: 'wards' as ActiveModule,
        title: 'Occupied Ward Beds',
        subtitle: `${occupiedBedsCount} of ${beds.length} occupied`,
        dot: occupiedBedsCount > 0 ? 'bg-amber-500' : 'bg-emerald-500',
      },
      {
        id: 'pharmacy' as ActiveModule,
        title: 'Low Stock Medicines',
        subtitle: `${lowStockMedsCount} item${lowStockMedsCount === 1 ? '' : 's'} below reorder`,
        dot: lowStockMedsCount > 0 ? 'bg-rose-500' : 'bg-emerald-500',
      },
      {
        id: 'laboratory' as ActiveModule,
        title: 'Pending Lab Orders',
        subtitle: `${pendingLabCount} awaiting report`,
        dot: pendingLabCount > 0 ? 'bg-emerald-500' : 'bg-zinc-400',
      },
    ],
    [waitingTokensCount, occupiedBedsCount, beds.length, lowStockMedsCount, pendingLabCount]
  );

  const handleItemClick = (id: ActiveModule) => {
    onSelectModule(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const renderNavContent = (isMobile: boolean) => {
    const compact = !isMobile && isCollapsed;

    return (
      <div className="flex flex-col h-full bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 select-none">
        {/* Top Workspace Header — seamless full-row deep slate header with subtle green shadow */}
        <div
          className={cn(
            'relative z-30 px-4 h-16 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900 border-b border-emerald-500/35 shadow-[0_6px_20px_-6px_rgba(16,185,129,0.35)] flex items-center justify-between gap-2 shrink-0',
            compact && 'justify-center px-2'
          )}
        >
          {!compact && (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm overflow-hidden">
                {hospitalProfile.logoUrl ? (
                  <img
                    src={hospitalProfile.logoUrl}
                    alt={hospitalProfile.appName || 'Logo'}
                    className="w-full h-full object-contain bg-white p-0.5"
                  />
                ) : (
                  <Activity className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm truncate leading-tight">
                  {hospitalProfile.appName || 'Easy Care'}
                </p>
                <p className="text-xs text-slate-400 truncate leading-tight mt-0.5">
                  12 hospital modules
                </p>
              </div>
            </div>
          )}

          {isMobile ? (
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close Mobile Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <Tooltip title={compact ? 'Expand Sidebar' : 'Collapse Sidebar'} placement="right">
              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={compact ? 'Expand Sidebar' : 'Collapse Sidebar'}
              >
                {compact ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </Tooltip>
          )}
        </div>

        {/* Sidebar Body & Footer Wrapper (border-r starts below the unified header) */}
        <div className={cn('flex-1 min-h-0 flex flex-col', !isMobile && 'border-r border-zinc-200 dark:border-zinc-800')}>
        {/* Scrollable Navigation Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
          {/* Primary Navigation Groups */}
          <nav ref={navRef} className="p-3 space-y-5">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-0.5">
                {!compact ? (
                  <div className="px-3 pb-1.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                      {group.title}
                    </span>
                  </div>
                ) : (
                  <div className="mx-2 my-2 border-t border-zinc-200 dark:border-zinc-800 first:hidden" />
                )}

                {group.items.map((item) => {
                  const isReportsGroup = item.id === 'reports_stock';
                  const isHrmGroup = item.id === 'hrm';
                  const isMastersGroup = item.id === 'masters';
                  const isDoctorGroup = item.id === 'doctor';
                  const isAllowed = isHrmGroup
                    ? hasAccess('my_hrm') || hasAccess('hrm')
                    : hasAccess(isReportsGroup ? 'reports' : item.id);
                  const pharmacySection = activeModule === 'pharmacy_po' || activeModule === 'pharmacy_grn' || activeModule === 'pharmacy_clearance';
                  const financeSection =
                    activeModule === 'finance_po' ||
                    activeModule === 'finance_grn' ||
                    activeModule === 'finance_debit_notes' ||
                    activeModule === 'finance_payables' ||
                    activeModule === 'finance_ledger' ||
                    activeModule === 'finance_bank' ||
                    activeModule === 'finance_pnl' ||
                    activeModule === 'finance_balance_sheet' ||
                    activeModule === 'finance_coa' ||
                    activeModule === 'finance_journal' ||
                    activeModule === 'finance_contra' ||
                    activeModule === 'finance_receipt' ||
                    activeModule === 'finance_payment' ||
                    activeModule === 'finance_cheques' ||
                    activeModule === 'finance_trial_balance' ||
                    activeModule === 'finance_day_book' ||
                    activeModule === 'finance_gst_summary';
                  const reportsSection =
                    activeModule === 'reports_stock' ||
                    activeModule === 'reports_sales' ||
                    activeModule === 'reports_supplier';
                  const hrmSection =
                    activeModule === 'hrm_my_attendance' ||
                    activeModule === 'hrm_my_leave_permission' ||
                    activeModule === 'hrm_master' ||
                    activeModule === 'hrm_attendance' ||
                    activeModule === 'hrm_late' ||
                    activeModule === 'hrm_monthly' ||
                    activeModule === 'hrm_leave_permission' ||
                    activeModule === 'hrm_payroll' ||
                    activeModule === 'doctor_salary' ||
                    activeModule === 'doctor_duty';
                  const mastersSection = activeModule.startsWith('masters_');
                  const doctorSection = activeModule === 'doctor_rounds';
                  const isActive =
                    activeModule === item.id ||
                    (isDoctorGroup && doctorSection) ||
                    (item.id === 'pharmacy' && pharmacySection) ||
                    (item.id === 'finance' && financeSection) ||
                    (isReportsGroup && reportsSection) ||
                    (isHrmGroup && hrmSection) ||
                    (isMastersGroup && mastersSection);
                  const Icon = item.icon;

                  const button = (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (isDoctorGroup) {
                          if (compact) {
                            setIsCollapsed(false);
                            setDoctorExpanded(true);
                          } else {
                            setDoctorExpanded((v) => !v);
                          }
                        } else if (item.id === 'pharmacy') {
                          if (compact) {
                            setIsCollapsed(false);
                            setPharmacyExpanded(true);
                          } else {
                            setPharmacyExpanded((v) => !v);
                          }
                        } else if (item.id === 'finance') {
                          if (compact) {
                            setIsCollapsed(false);
                            setFinanceExpanded(true);
                          } else {
                            setFinanceExpanded((v) => !v);
                          }
                        } else if (isReportsGroup) {
                          if (compact) {
                            setIsCollapsed(false);
                            setReportsExpanded(true);
                          } else {
                            setReportsExpanded((v) => !v);
                          }
                        } else if (isHrmGroup) {
                          if (compact) {
                            setIsCollapsed(false);
                            setHrmExpanded(true);
                          } else {
                            setHrmExpanded((v) => !v);
                          }
                        } else if (isMastersGroup) {
                          if (compact) {
                            setIsCollapsed(false);
                            setMastersExpanded(true);
                          } else {
                            setMastersExpanded((v) => !v);
                          }
                        } else handleItemClick(item.id);
                      }}
                      aria-expanded={
                        isDoctorGroup
                          ? doctorExpanded
                          : item.id === 'pharmacy'
                          ? pharmacyExpanded
                          : item.id === 'finance'
                          ? financeExpanded
                          : isReportsGroup
                          ? reportsExpanded
                          : isHrmGroup
                          ? hrmExpanded
                          : isMastersGroup
                          ? mastersExpanded
                          : undefined
                      }
                      aria-current={isActive ? 'page' : undefined}
                      data-sidebar-active={
                        isActive &&
                        !(
                          (isDoctorGroup && doctorSection) ||
                          (item.id === 'pharmacy' && pharmacySection) ||
                          (item.id === 'finance' && financeSection) ||
                          (isReportsGroup && reportsSection) ||
                          (isHrmGroup && hrmSection) ||
                          (isMastersGroup && mastersSection)
                        )
                          ? 'true'
                          : undefined
                      }
                      title={!compact ? item.desc : undefined}
                      className={cn(
                        'relative w-full flex items-center justify-between rounded-md text-left transition-all',
                        compact ? 'px-0 py-2 justify-center' : 'py-2 px-3',
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold border-l-[3px] border-l-blue-600 ring-1 ring-blue-200/80 dark:ring-blue-900/60 shadow-xs'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white border-l-[3px] border-l-transparent',
                        !isAllowed && 'opacity-50 hover:opacity-75'
                      )}
                    >
                      <div className={cn('flex items-center min-w-0', compact ? '' : 'gap-3')}>
                        <Icon
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isActive
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-zinc-500 dark:text-zinc-400'
                          )}
                        />
                        {!compact && <span className="text-sm truncate">{item.label}</span>}
                      </div>

                      {!compact && (
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {!isAllowed && (
                            <Lock
                              className="w-3 h-3 text-zinc-400 dark:text-zinc-500"
                              aria-label="Restricted by RBAC"
                            />
                          )}
                          {item.badge && (
                            <span
                              className={cn(
                                'text-[11px] px-1.5 py-0.5 rounded font-medium leading-none tabular-nums',
                                isActive
                                  ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-100'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isDoctorGroup &&
                            (doctorExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                          {item.id === 'pharmacy' &&
                            (pharmacyExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                          {item.id === 'finance' &&
                            (financeExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                          {isReportsGroup &&
                            (reportsExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                          {isHrmGroup &&
                            (hrmExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                          {isMastersGroup &&
                            (mastersExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 transition-transform" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform" />
                            ))}
                        </div>
                      )}
                    </button>
                  );

                  if (compact) {
                    return (
                      <Tooltip
                        key={item.id}
                        title={`${item.label}${item.badge ? ` (${item.badge})` : ''}${!isAllowed ? ' — Restricted' : ''}`}
                        placement="right"
                      >
                        {button}
                      </Tooltip>
                    );
                  }

                  if (isDoctorGroup) {
                    const doctorSubItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = [
                      { id: 'doctor', label: 'OPD Consultations', SubIcon: Stethoscope },
                      { id: 'doctor_rounds', label: 'Admitted Room Visits', SubIcon: BedDouble, count: occupiedBedsCount },
                    ];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {doctorExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            {doctorSubItems.map(({ id, label, SubIcon, count }) => {
                              const subActive = activeModule === id;
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon className={cn('w-3.5 h-3.5 shrink-0', subActive ? 'text-white' : 'text-zinc-400 dark:text-zinc-500')} />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0', subActive ? 'bg-white/25 text-white' : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300')}>
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (item.id === 'pharmacy') {
                    const subItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                      accent?: 'amber' | 'neutral';
                    }[] = [
                      { id: 'pharmacy', label: 'Pharmacy & POS', SubIcon: Pill },
                      { id: 'pharmacy_po', label: 'Purchase Orders', SubIcon: ClipboardList },
                      { id: 'pharmacy_grn', label: 'Goods Receipt (GRN)', SubIcon: PackageCheck },
                      {
                        id: 'pharmacy_clearance',
                        label: 'Purchase Clearance',
                        SubIcon: ShieldCheck,
                        count: pendingClearanceCount,
                        accent: 'amber',
                      },
                    ];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {pharmacyExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            {subItems.map(({ id, label, SubIcon, count, accent }) => {
                              const subActive = activeModule === id;
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon
                                      className={cn(
                                        'w-3.5 h-3.5 shrink-0',
                                        subActive
                                          ? 'text-white'
                                          : 'text-zinc-400 dark:text-zinc-500'
                                      )}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span
                                      className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                        subActive
                                          ? 'bg-white/25 text-white'
                                          : accent === 'amber'
                                          ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                                          : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                                      )}
                                    >
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (item.id === 'finance') {
                    const financeSubItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = [
                      { id: 'finance', label: 'Overview', SubIcon: LayoutDashboard },
                      {
                        id: 'finance_po',
                        label: 'Purchase Orders',
                        SubIcon: ClipboardList,
                        count: purchaseOrders.length,
                      },
                      {
                        id: 'finance_grn',
                        label: 'All GRN',
                        SubIcon: PackageCheck,
                        count: goodsReceiptNotes.length,
                      },
                      {
                        id: 'finance_debit_notes',
                        label: 'Debit Notes',
                        SubIcon: CornerDownLeft,
                        count: debitNotes.length,
                      },
                      {
                        id: 'finance_payables',
                        label: 'Payable Bills',
                        SubIcon: Receipt,
                        count: purchaseBills.length,
                      },
                      { id: 'finance_ledger', label: 'Supplier Ledger', SubIcon: BookOpen },
                      { id: 'finance_bank', label: 'Bank Statement', SubIcon: Landmark },
                      { id: 'finance_pnl', label: 'P&L Statement', SubIcon: TrendingUp },
                      { id: 'finance_balance_sheet', label: 'Balance Sheet', SubIcon: Scale },
                      { id: 'finance_coa', label: 'Chart of Accounts', SubIcon: BookOpen },
                      { id: 'finance_journal', label: 'Journal (F7)', SubIcon: FileSpreadsheet },
                      { id: 'finance_contra', label: 'Contra (F4)', SubIcon: ArrowLeftRight },
                      { id: 'finance_receipt', label: 'Receipt (F6)', SubIcon: Banknote },
                      { id: 'finance_payment', label: 'Payment (F5)', SubIcon: Receipt },
                      { id: 'finance_cheques', label: 'Cheque Book & Print', SubIcon: BookOpen },
                      { id: 'finance_day_book', label: 'Day Book', SubIcon: BookOpen },
                      { id: 'finance_trial_balance', label: 'Trial Balance', SubIcon: Scale },
                      { id: 'finance_gst_summary', label: 'GST Summary', SubIcon: BarChart3 },
                    ];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {financeExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            {financeSubItems.map(({ id, label, SubIcon, count }) => {
                              const subActive = activeModule === id;
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon
                                      className={cn(
                                        'w-3.5 h-3.5 shrink-0',
                                        subActive
                                          ? 'text-white'
                                          : 'text-zinc-400 dark:text-zinc-500'
                                      )}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span
                                      className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                        subActive
                                          ? 'bg-white/25 text-white'
                                          : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                      )}
                                    >
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (isReportsGroup) {
                    const reportSubItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = [
                      {
                        id: 'reports_stock',
                        label: 'Product-Wise Stock',
                        SubIcon: Boxes,
                        count: pharmacyItems.length,
                      },
                      {
                        id: 'reports_sales',
                        label: 'Sales Report',
                        SubIcon: ShoppingCart,
                      },
                      {
                        id: 'reports_supplier',
                        label: 'Supplier-Wise Report',
                        SubIcon: Building2,
                      },
                    ];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {reportsExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            {reportSubItems.map(({ id, label, SubIcon, count }) => {
                              const subActive = activeModule === id;
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon
                                      className={cn(
                                        'w-3.5 h-3.5 shrink-0',
                                        subActive
                                          ? 'text-white'
                                          : 'text-zinc-400 dark:text-zinc-500'
                                      )}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span
                                      className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                        subActive
                                          ? 'bg-white/25 text-white'
                                          : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                      )}
                                    >
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (isHrmGroup) {
                    const myPendingLeaves = leaves.filter(
                      (l) => l.status === 'pending' && l.staffId === currentUser?.id
                    ).length;
                    const myPendingPerms = permissions.filter(
                      (p) => p.status === 'pending' && p.staffId === currentUser?.id
                    ).length;
                    const selfServiceItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = [
                      {
                        id: 'hrm_my_attendance',
                        label: 'My Attendance',
                        SubIcon: UserCheck2,
                      },
                      {
                        id: 'hrm_my_leave_permission',
                        label: 'My Leave & Permission',
                        SubIcon: CalendarCheck2,
                        count: myPendingLeaves + myPendingPerms,
                      },
                      {
                        id: 'hrm_my_payslips',
                        label: 'My Payslips',
                        SubIcon: IndianRupee,
                      },
                    ];
                    const hrmAdminItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = hasAccess('hrm')
                      ? [
                          {
                            id: 'hrm_master',
                            label: 'Master',
                            SubIcon: Users,
                            count: staff.length,
                          },
                          {
                            id: 'hrm_attendance',
                            label: 'Daily Attendance',
                            SubIcon: Clock,
                            count: attendance.length,
                          },
                          {
                            id: 'hrm_late',
                            label: 'Daily Late',
                            SubIcon: AlertTriangle,
                            count: lateAttendanceCount,
                          },
                          {
                            id: 'hrm_monthly',
                            label: 'Monthly Attendance',
                            SubIcon: CalendarDays,
                          },
                          {
                            id: 'hrm_leave_permission',
                            label: 'Leave & Permission',
                            SubIcon: CalendarCheck2,
                            count: pendingLeavesCount + pendingPermissionsCount,
                          },
                          {
                            id: 'hrm_payroll',
                            label: 'Payroll',
                            SubIcon: IndianRupee,
                          },
                          {
                            id: 'doctor_salary',
                            label: 'Doctor Salary',
                            SubIcon: Stethoscope,
                          },
                          ...(currentRole === 'super_admin'
                            ? [
                                {
                                  id: 'doctor_duty' as ActiveModule,
                                  label: 'Duty Roster (Doc & Nurse)',
                                  SubIcon: CalendarDays,
                                },
                              ]
                            : []),
                        ]
                      : [];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {hrmExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            <p className="px-2 pt-0.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                              My Self-Service
                            </p>
                            {selfServiceItems.map(({ id, label, SubIcon, count }) => {
                              const subActive = activeModule === id;
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon
                                      className={cn(
                                        'w-3.5 h-3.5 shrink-0',
                                        subActive ? 'text-white' : 'text-zinc-400 dark:text-zinc-500'
                                      )}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span
                                      className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                        subActive
                                          ? 'bg-white/25 text-white'
                                          : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                      )}
                                    >
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                            {hrmAdminItems.length > 0 && (
                              <>
                                <p className="px-2 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                                  HR Administration
                                </p>
                                {hrmAdminItems.map(({ id, label, SubIcon, count }) => {
                                  const subActive =
                                    activeModule === id || (id === 'hrm_master' && activeModule === 'hrm');
                                  return (
                                    <button
                                      type="button"
                                      key={id}
                                      data-sidebar-active={subActive ? 'true' : undefined}
                                      aria-current={subActive ? 'page' : undefined}
                                      onClick={() => handleItemClick(id)}
                                      className={cn(
                                        'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                        subActive
                                          ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                      )}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <SubIcon
                                          className={cn(
                                            'w-3.5 h-3.5 shrink-0',
                                            subActive ? 'text-white' : 'text-zinc-400 dark:text-zinc-500'
                                          )}
                                        />
                                        <span className="truncate">{label}</span>
                                      </span>
                                      {typeof count === 'number' && count > 0 && (
                                        <span
                                          className={cn(
                                            'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                            subActive
                                              ? 'bg-white/25 text-white'
                                              : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                          )}
                                        >
                                          {count}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (isMastersGroup) {
                    const mastersSubItems: {
                      id: ActiveModule;
                      label: string;
                      SubIcon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }[] = [
                      { id: 'masters_users', label: 'Master Users & Access', SubIcon: UserCheck, count: masterUsers?.length || 0 },
                      { id: 'masters_roles', label: 'Roles & Permissions', SubIcon: ShieldCheck },
                      { id: 'masters_staff', label: 'Staff Directory', SubIcon: Users, count: staff.length },
                      { id: 'masters_departments', label: 'Department Master', SubIcon: Building2, count: departments.length },
                      { id: 'masters_wards', label: 'Wards & Beds Master', SubIcon: BedDouble, count: wards.length },
                      { id: 'masters_pharmacy', label: 'Medicine Master / Formulary', SubIcon: Pill, count: pharmacyItems.length },
                      { id: 'masters_laboratory', label: 'Diagnostic Test Master', SubIcon: FlaskConical, count: labTests.length },
                      { id: 'masters_suppliers', label: 'Supplier Master', SubIcon: Truck, count: vendors.length },
                      { id: 'masters_uoms', label: 'UOM Master', SubIcon: Ruler },
                      { id: 'masters_categories', label: 'Categories & GST', SubIcon: Tags },
                      { id: 'masters_locations', label: 'Location Master (GPS)', SubIcon: MapPin },
                      { id: 'masters_profile', label: 'Hospital Name & Logo', SubIcon: SlidersHorizontal },
                    ];
                    return (
                      <div key={item.id} className="space-y-1">
                        {button}
                        {mastersExpanded && (
                          <div className="ml-4 pl-2.5 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-0.5 py-1">
                            {mastersSubItems.map(({ id, label, SubIcon, count }) => {
                              const subActive =
                                activeModule === id || (id === 'masters_users' && activeModule === 'masters');
                              return (
                                <button
                                  type="button"
                                  key={id}
                                  data-sidebar-active={subActive ? 'true' : undefined}
                                  aria-current={subActive ? 'page' : undefined}
                                  onClick={() => handleItemClick(id)}
                                  className={cn(
                                    'relative w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-all',
                                    subActive
                                      ? 'bg-blue-600 text-white font-semibold shadow-sm border border-blue-600 before:absolute before:-left-[12px] before:top-1 before:bottom-1 before:w-[3px] before:rounded-full before:bg-blue-600'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                                  )}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon
                                      className={cn(
                                        'w-3.5 h-3.5 shrink-0',
                                        subActive ? 'text-white' : 'text-zinc-400 dark:text-zinc-500'
                                      )}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {typeof count === 'number' && count > 0 && (
                                    <span
                                      className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none tabular-nums shrink-0',
                                        subActive
                                          ? 'bg-white/25 text-white'
                                          : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                      )}
                                    >
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return button;
                })}
              </div>
            ))}
          </nav>

          {/* Collapsible Live Queue Section (Reference MyTasksSidebar style) */}
          {!compact && (
            <div className="mt-1 px-3 pb-4">
              <hr className="border-zinc-200 dark:border-zinc-800 mb-3" />
              <div
                onClick={() => setShowLiveQueue((prev) => !prev)}
                className="flex items-center justify-between px-3 py-2 rounded-md cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                  <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Live Alerts
                  </h3>
                  <span className="bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs px-1.5 py-0.5 rounded tabular-nums leading-none">
                    {liveQueueItems.length}
                  </span>
                </div>
                {showLiveQueue ? (
                  <ChevronDown className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                )}
              </div>

              {showLiveQueue && (
                <div className="mt-1.5 pl-2 space-y-0.5">
                  {liveQueueItems.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleItemClick(q.id)}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <span className={cn('w-2 h-2 rounded-full shrink-0', q.dot)} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate leading-tight">{q.title}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-500 truncate mt-0.5">
                          {q.subtitle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Footer User Bar */}
        <div
          className={cn(
            'border-t border-zinc-200 dark:border-zinc-800 p-3 shrink-0',
            compact && 'flex justify-center'
          )}
        >
          <div
            className={cn(
              'flex items-center',
              compact ? 'justify-center' : 'justify-between gap-2 px-1'
            )}
          >
            {!compact && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center font-medium text-[11px] shrink-0">
                  {currentUser.firstName[0]}
                  {currentUser.lastName[0]}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-100 truncate leading-tight">
                    {currentUser.firstName} {currentUser.lastName}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize truncate leading-tight">
                    {currentUser.role.replace('_', ' ')}
                  </p>
                </div>
              </div>
            )}

            <Tooltip title="Sign Out of Workstation" placement={compact ? 'right' : 'top'}>
              <button
                onClick={() => {
                  if (onCloseMobile) onCloseMobile();
                  logout();
                }}
                aria-label="Sign Out of Workstation"
                className="p-1.5 rounded text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Full-Height Persistent Sidebar (lg+) */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 h-screen bg-white dark:bg-zinc-900 transition-[width] duration-200 ease-out',
          isCollapsed ? 'w-[70px]' : 'w-[260px]'
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile / Tablet Responsive Drawer (< lg screens) */}
      <Drawer
        anchor="left"
        open={isOpenMobile || false}
        onClose={onCloseMobile}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': {
            width: 268,
            maxWidth: '85vw',
            backgroundImage: 'none',
            borderRight: '1px solid',
            borderColor: 'divider',
          },
        }}
      >
        <div className="h-full">{renderNavContent(true)}</div>
      </Drawer>
    </>
  );
};
