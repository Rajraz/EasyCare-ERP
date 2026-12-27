import React from 'react';
import {
  Users,
  BedDouble,
  Receipt,
  UserCheck2,
  AlertTriangle,
  HeartPulse,
  Plus,
  AlertCircle,
  Ambulance,
  Pill,
  ArrowRight,
  Clock,
  ShieldCheck,
  ClipboardList,
  PackageCheck,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ActiveModule } from '../layout/Sidebar';

interface DashboardViewProps {
  onNavigate: (module: ActiveModule) => void;
  onNewPatientInward?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onNewPatientInward }) => {
  const { currentUser, currentRole } = useAuth();
  const isAdmin = currentRole === 'super_admin';
  const {
    patients,
    beds,
    staff,
    attendance,
    pharmacyItems,
    labOrders,
    invoices,
    ambulances,
    otSchedules,
    purchaseOrders,
    purchaseBills,
    leaves,
    permissions,
  } = useHospital();
  const [approvalFilter, setApprovalFilter] = React.useState<'all' | 'po' | 'clearance' | 'inventory' | 'leave' | 'permission'>('all');

  // Pending Inventory Update Requests (persisted by PharmacyView)
  const pendingInventoryRequests = React.useMemo(() => {
    try {
      const raw = localStorage.getItem('hosperp_inventory_update_requests_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Array<{
        id: string;
        requestNumber: string;
        medicineName: string;
        requestedDelta: number;
        quantity: number;
        reason: string;
        requestedBy: string;
        requestedAt: string;
        status: string;
      }>;
      return Array.isArray(parsed) ? parsed.filter((r) => r.status === 'pending') : [];
    } catch {
      return [];
    }
  }, []);

  const pendingPoList = purchaseOrders.filter((po) => po.status === 'pending_approval');
  const pendingClearanceList = purchaseBills.filter((bill) => bill.clearanceStatus === 'pending_clearance');
  const pendingLeaveList = leaves.filter((l) => l.status === 'pending');
  const pendingPermList = permissions.filter((p) => p.status === 'pending');

  const openStockRequestsTab = () => {
    try {
      sessionStorage.setItem('hosperp_pharmacy_initial_tab', 'stock_requests');
    } catch {
      // ignore storage errors
    }
    onNavigate('pharmacy');
  };

  type ApprovalItem = {
    id: string;
    category: 'po' | 'clearance' | 'inventory' | 'leave' | 'permission';
    categoryLabel: string;
    ref: string;
    title: string;
    subtitle: string;
    meta: string;
    onOpen: () => void;
  };

  const allPendingApprovals: ApprovalItem[] = [
    ...pendingPoList.map((po) => ({
      id: `po-${po.id}`,
      category: 'po' as const,
      categoryLabel: 'Purchase Order',
      ref: po.poNumber,
      title: po.vendorName,
      subtitle: `${po.items.length} item${po.items.length === 1 ? '' : 's'} · ${po.department || 'Pharmacy'}`,
      meta: formatCurrency(po.grandTotal),
      onOpen: () => onNavigate('pharmacy_po'),
    })),
    ...pendingClearanceList.map((bill) => ({
      id: `clr-${bill.id}`,
      category: 'clearance' as const,
      categoryLabel: 'Purchase Clearance',
      ref: bill.billNumber,
      title: bill.vendorName,
      subtitle: `Invoice: ${bill.vendorInvoiceNo || '—'} · ${bill.department || 'Pharmacy'}`,
      meta: formatCurrency(bill.netPayable),
      onOpen: () => onNavigate('pharmacy_clearance'),
    })),
    ...pendingInventoryRequests.map((req) => ({
      id: `inv-${req.id}`,
      category: 'inventory' as const,
      categoryLabel: 'Inventory Update',
      ref: req.requestNumber,
      title: `${req.medicineName} (${req.requestedDelta > 0 ? `+${req.quantity}` : `-${req.quantity}`})`,
      subtitle: `${req.reason} · By ${req.requestedBy}`,
      meta: req.requestedAt,
      onOpen: openStockRequestsTab,
    })),
    ...pendingLeaveList.map((lv) => ({
      id: `lv-${lv.id}`,
      category: 'leave' as const,
      categoryLabel: 'Leave Request',
      ref: `${lv.leaveType} Leave`,
      title: lv.staffName,
      subtitle: `${lv.startDate} to ${lv.endDate} · ${lv.reason || 'No remark'}`,
      meta: `${lv.totalDays} day${lv.totalDays === 1 ? '' : 's'}`,
      onOpen: () => onNavigate('hrm_leave_permission'),
    })),
    ...pendingPermList.map((pm) => ({
      id: `pm-${pm.id}`,
      category: 'permission' as const,
      categoryLabel: 'Permission Request',
      ref: pm.permissionType,
      title: pm.staffName,
      subtitle: `${pm.date} · ${pm.fromTime} – ${pm.toTime}`,
      meta: `${pm.durationHours} hr${pm.durationHours === 1 ? '' : 's'}`,
      onOpen: () => onNavigate('hrm_leave_permission'),
    })),
  ];

  const filteredApprovals =
    approvalFilter === 'all'
      ? allPendingApprovals
      : allPendingApprovals.filter((a) => a.category === approvalFilter);

  // Calculated Metrics
  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === 'occupied').length;
  const bedOccupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const activeStaffOnDuty = attendance.filter((a) => a.clockIn && !a.clockOut).length;

  const totalRevenueToday = invoices
    .filter((inv) => inv.status === 'paid' || inv.status === 'partially_paid')
    .reduce((sum, inv) => sum + inv.paidAmount, 0);

  const lowStockDrugs = pharmacyItems.filter((i) => i.stockQuantity <= i.reorderLevel);
  const expiredProducts = pharmacyItems.filter((i) => getExpiryInfo(i.expiryDate).isExpired);
  const expiringSoonProducts = pharmacyItems.filter((i) => getExpiryInfo(i.expiryDate).isExpiringSoon);
  const abnormalLabOrders = labOrders.filter((o) => o.isAbnormal);

  // Admission trends chart data
  const admissionTrendData = [
    { day: 'Mon', admissions: 14, discharges: 11, emergency: 6 },
    { day: 'Tue', admissions: 19, discharges: 15, emergency: 9 },
    { day: 'Wed', admissions: 22, discharges: 18, emergency: 7 },
    { day: 'Thu', admissions: 16, discharges: 14, emergency: 12 },
    { day: 'Fri', admissions: 25, discharges: 20, emergency: 14 },
    { day: 'Sat', admissions: 18, discharges: 12, emergency: 8 },
    { day: 'Sun (Today)', admissions: 12, discharges: 9, emergency: 5 },
  ];

  // Department revenue data in Indian Rupees
  const departmentRevenueData = [
    { name: 'Cardiology & CTVS', value: 420000, color: '#3b82f6' },
    { name: 'ICU & Critical Care', value: 380000, color: '#10b981' },
    { name: 'Casualty & Trauma', value: 290000, color: '#f59e0b' },
    { name: 'Central Pharmacy', value: 245000, color: '#8b5cf6' },
    { name: 'Pathology & Lab', value: 168000, color: '#f43f5e' },
  ];

  return (
    <div className="space-y-8">
      {/* Clean Minimalist Greeting & Actions Header (Reference Dashboard.jsx) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
              Welcome back, {currentUser?.firstName || 'Admin'}
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
              NABH Live
            </span>
          </div>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-1">
            Here&apos;s what&apos;s happening across hospital departments today · {formatDate(new Date().toISOString())}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('wards')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <BedDouble className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            Bed Allocator
          </button>

          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <Receipt className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            Patient Bill
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pharmacy')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <Pill className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            Medicine Billing
          </button>

          <button
            type="button"
            onClick={() => (onNewPatientInward ? onNewPatientInward() : onNavigate('patients'))}
            className="flex items-center gap-1.5 px-4 py-2 text-sm rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity font-medium"
          >
            <Plus className="w-4 h-4" />
            New Patient Inward
          </button>
        </div>
      </div>

      {/* Expired & Expiring Soon Products Alert Banner */}
      {(expiredProducts.length > 0 || expiringSoonProducts.length > 0) && (
        <div
          className={`rounded-lg border px-4 py-3.5 sm:px-5 flex flex-col gap-3 ${
            expiredProducts.length > 0
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-1.5 rounded-md ${
                  expiredProducts.length > 0
                    ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400'
                    : 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3
                  className={`text-sm font-semibold ${
                    expiredProducts.length > 0
                      ? 'text-rose-900 dark:text-rose-200'
                      : 'text-amber-900 dark:text-amber-200'
                  }`}
                >
                  {expiredProducts.length > 0
                    ? `${expiredProducts.length} Expired Product${expiredProducts.length === 1 ? '' : 's'} in Inventory`
                    : `${expiringSoonProducts.length} Product${expiringSoonProducts.length === 1 ? '' : 's'} Expiring Soon`}
                </h3>
                <p
                  className={`text-xs ${
                    expiredProducts.length > 0
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {expiredProducts.length > 0 && expiringSoonProducts.length > 0
                    ? `Also ${expiringSoonProducts.length} item${expiringSoonProducts.length === 1 ? '' : 's'} expiring within 90 days.`
                    : expiredProducts.length > 0
                    ? 'Quarantine expired batches immediately before dispensing.'
                    : 'Review upcoming batch expiries within the next 90 days.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pharmacy')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                expiredProducts.length > 0
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              View Pharmacy Inventory
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {[...expiredProducts, ...expiringSoonProducts].slice(0, 6).map((prod) => {
              const info = getExpiryInfo(prod.expiryDate);
              return (
                <div
                  key={prod.id}
                  onClick={() => onNavigate('pharmacy')}
                  className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:border-rose-300 dark:hover:border-rose-800 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{prod.name}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                      Batch: {prod.batchNumber} · Stock: {prod.stockQuantity}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={info.isExpired ? 'danger' : 'warning'} size="sm">
                      {info.badgeLabel}
                    </Badge>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                      Exp: {formatDate(prod.expiryDate)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary KPI Stats Grid (Reference StatsGrid.jsx) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Bed Occupancy"
          value={`${bedOccupancyRate}%`}
          subtitle={`${occupiedBeds} of ${totalBeds} beds occupied`}
          icon={BedDouble}
          color="blue"
          trend={{ value: '+4.2%', isPositive: true }}
          onClick={() => onNavigate('wards')}
        />
        <StatCard
          title="Registered Patients"
          value={patients.length}
          subtitle="4 active admissions today"
          icon={Users}
          color="emerald"
          trend={{ value: '+12%', isPositive: true }}
          onClick={() => onNavigate('patients')}
        />
        <StatCard
          title="Staff On Duty"
          value={`${activeStaffOnDuty} / ${staff.length}`}
          subtitle="across 7 clinical departments"
          icon={UserCheck2}
          color="purple"
          onClick={() => onNavigate('hrm')}
        />
        <StatCard
          title="Daily Collections"
          value={formatCurrency(totalRevenueToday)}
          subtitle="direct cashier, UPI & PMJAY"
          icon={Receipt}
          color="amber"
          trend={{ value: '+8.6%', isPositive: true }}
          onClick={() => onNavigate('billing')}
        />
      </div>

      {/* Admin-Only: Unified Approval Requests Center */}
      {isAdmin && (
        <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-4 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  All Pending Approval Requests
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded tabular-nums ${
                      allPendingApprovals.length > 0
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                    }`}
                  >
                    {allPendingApprovals.length > 0
                      ? `${allPendingApprovals.length} Pending`
                      : 'All Clear'}
                  </span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Admin console aggregating Purchase Orders, Clearance Bills, Inventory Adjustments, Leaves &amp; Permissions.
                </p>
              </div>
            </div>
          </div>

          {/* Summary Category Cards */}
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 border-b border-zinc-200 dark:border-zinc-800">
            {([
              { id: 'po' as const, label: 'Purchase Orders', count: pendingPoList.length, Icon: ClipboardList, tone: 'blue' },
              { id: 'clearance' as const, label: 'Purchase Clearance', count: pendingClearanceList.length, Icon: PackageCheck, tone: 'indigo' },
              { id: 'inventory' as const, label: 'Inventory Updates', count: pendingInventoryRequests.length, Icon: ArrowLeftRight, tone: 'purple' },
              { id: 'leave' as const, label: 'Leave Requests', count: pendingLeaveList.length, Icon: CalendarDays, tone: 'amber' },
              { id: 'permission' as const, label: 'Permissions', count: pendingPermList.length, Icon: Clock, tone: 'emerald' },
            ]).map(({ id, label, count, Icon }) => {
              const selected = approvalFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setApprovalFilter((prev) => (prev === id ? 'all' : id))}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`w-4 h-4 ${count > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400'}`} />
                    <span
                      className={`text-lg font-bold tabular-nums leading-none ${
                        count > 0 ? 'text-zinc-900 dark:text-white' : 'text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mt-1.5 truncate">
                    {label}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Filter Pills */}
          {allPendingApprovals.length > 0 && (
            <div className="px-4 py-2.5 bg-zinc-50/50 dark:bg-zinc-900/40 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 text-[11px]">
                {([
                  { id: 'all' as const, label: `All (${allPendingApprovals.length})` },
                  { id: 'po' as const, label: `PO (${pendingPoList.length})` },
                  { id: 'clearance' as const, label: `Clearance (${pendingClearanceList.length})` },
                  { id: 'inventory' as const, label: `Inventory (${pendingInventoryRequests.length})` },
                  { id: 'leave' as const, label: `Leave (${pendingLeaveList.length})` },
                  { id: 'permission' as const, label: `Permission (${pendingPermList.length})` },
                ]).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setApprovalFilter(pill.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      approvalFilter === pill.id
                        ? 'bg-blue-600 text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              {approvalFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setApprovalFilter('all')}
                  className="text-[11px] text-blue-600 dark:text-blue-400 font-medium hover:underline"
                >
                  Show All
                </button>
              )}
            </div>
          )}

          {/* Unified Queue List */}
          {filteredApprovals.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                {allPendingApprovals.length === 0
                  ? 'No pending approval requests right now'
                  : 'No pending requests in this category'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                All submitted POs, clearance bills, stock updates, leaves, and permissions will appear here for Admin action.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-[340px] overflow-y-auto">
              {filteredApprovals.map((item) => {
                const badgeVariant =
                  item.category === 'po'
                    ? 'info'
                    : item.category === 'clearance'
                    ? 'purple'
                    : item.category === 'inventory'
                    ? 'warning'
                    : item.category === 'leave'
                    ? 'danger'
                    : 'success';
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={badgeVariant} size="sm">
                          {item.categoryLabel}
                        </Badge>
                        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                          {item.ref}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                        {item.meta}
                      </span>
                      <button
                        type="button"
                        onClick={item.onOpen}
                        className="px-3 py-1.5 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        Review
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Compact Inline Alerts (Only shown when active) */}
      {(abnormalLabOrders.length > 0 || lowStockDrugs.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {abnormalLabOrders.length > 0 && (
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-md bg-rose-500/10 text-rose-500 shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-white">
                    Critical Diagnostic Alert
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {abnormalLabOrders[0].patientName} · {abnormalLabOrders[0].testName}:{' '}
                    <span className="font-medium text-rose-600 dark:text-rose-400">
                      {abnormalLabOrders[0].resultValue} {abnormalLabOrders[0].unit}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('laboratory')}
                className="px-3 py-1.5 text-xs font-medium rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                Review LIS
              </button>
            </div>
          )}

          {lowStockDrugs.length > 0 && (
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-md bg-amber-500/10 text-amber-500 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-white">
                    Formulary Low Stock Alert
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {lowStockDrugs[0].name} · {lowStockDrugs[0].stockQuantity} units left (min{' '}
                    {lowStockDrugs[0].reorderLevel})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pharmacy')}
                className="px-3 py-1.5 text-xs font-medium rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                Restock
              </button>
            </div>
          )}
        </div>
      )}

      {/* Asymmetric 2 + 1 Column Layout (Reference Dashboard.jsx) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Main Area (lg:col-span-2) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Weekly Patient Flow Analytics Card */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-zinc-800 dark:text-zinc-200">
                  Weekly Patient Flow & Emergency Triage
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Admissions vs discharges vs casualty 108 walk-ins
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                Last 7 Days
              </span>
            </div>

            <div className="p-5">
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={admissionTrendData}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <XAxis dataKey="day" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        border: '1px solid #27272a',
                        borderRadius: '6px',
                        color: '#f4f4f5',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      iconType="circle"
                      wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                    />
                    <Bar dataKey="admissions" name="Admissions" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="discharges" name="Discharges" fill="#10b981" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="emergency" name="Casualty / Trauma" fill="#f43f5e" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ICU & Critical Care Beds Overview (Reference ProjectOverview.jsx style) */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-medium text-zinc-800 dark:text-zinc-200">
                  ICU & Critical Care Beds
                </h2>
                <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {occupiedBeds}/{totalBeds}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('wards')}
                className="text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Occupancy Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500 dark:text-zinc-400">Hospital Occupancy</span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
                    {bedOccupancyRate}%
                  </span>
                </div>
                <div className="w-full bg-zinc-200 dark:bg-zinc-800 rounded h-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded transition-all ${
                      bedOccupancyRate > 85
                        ? 'bg-rose-500'
                        : bedOccupancyRate > 70
                        ? 'bg-amber-500'
                        : 'bg-blue-500'
                    }`}
                    style={{ width: `${bedOccupancyRate}%` }}
                  />
                </div>
              </div>

              {/* Clean Bed Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {beds.slice(0, 6).map((bed) => {
                  const statusBadge = {
                    available: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400',
                    occupied: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-400',
                    cleaning: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-400',
                    maintenance: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
                  }[bed.status];

                  return (
                    <div
                      key={bed.id}
                      onClick={() => onNavigate('wards')}
                      className="p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-semibold text-xs text-zinc-900 dark:text-white">
                          {bed.bedNumber}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded capitalize font-medium ${statusBadge}`}>
                          {bed.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200 truncate">
                        {bed.currentPatientName || 'Vacant / Ready'}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-500 mt-0.5 truncate">
                        {bed.wardName}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Surgery (OT) Schedule Feed (Reference RecentActivity.jsx style) */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-zinc-800 dark:text-zinc-200">
                Active Surgery (OT) Schedule
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('operations')}
                className="text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center gap-1 transition-colors"
              >
                Operations <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {otSchedules.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center">
                  <Clock className="w-6 h-6 text-zinc-500 dark:text-zinc-400" />
                </div>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">No active surgeries scheduled</p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {otSchedules.map((ot) => (
                  <div
                    key={ot.id}
                    className="p-4 sm:px-5 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg shrink-0">
                        <HeartPulse
                          className={`w-4 h-4 ${
                            ot.status === 'in_progress'
                              ? 'text-rose-500'
                              : 'text-blue-500'
                          }`}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {ot.surgeryName}
                          </h4>
                          <Badge
                            variant={ot.status === 'in_progress' ? 'danger' : 'info'}
                            size="sm"
                          >
                            {ot.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="font-medium text-zinc-600 dark:text-zinc-300">
                            {ot.room}
                          </span>
                          <span>Patient: {ot.patientName}</span>
                          <span>Surgeon: {ot.leadSurgeon}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Summary Rail (Reference TasksSummary.jsx style) */}
        <div className="space-y-6">
          {/* Departmental Revenue Card */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-md">
                  <Receipt className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                </div>
                <h3 className="text-sm font-medium text-zinc-800 dark:text-white">
                  Department Revenue (₹)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
              >
                ERP Ledger
              </button>
            </div>

            <div className="p-4">
              <div className="h-44 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={departmentRevenueData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={66}
                      innerRadius={46}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {departmentRevenueData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: number) => formatCurrency(val)}
                      contentStyle={{
                        backgroundColor: '#18181b',
                        border: '1px solid #27272a',
                        borderRadius: '6px',
                        color: '#f4f4f5',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                {departmentRevenueData.slice(0, 5).map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="text-zinc-600 dark:text-zinc-400 truncate">{d.name}</span>
                    </div>
                    <span className="font-medium text-zinc-800 dark:text-zinc-200 tabular-nums shrink-0 ml-2">
                      {formatCurrency(d.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Central Pharmacy Status Card */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-md">
                  <Pill className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                </div>
                <h3 className="text-sm font-medium text-zinc-800 dark:text-white">
                  Central Pharmacy
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400 tabular-nums">
                {pharmacyItems.length}
              </span>
            </div>

            <div className="p-4 space-y-2.5">
              {pharmacyItems.slice(0, 4).map((med) => {
                const exp = getExpiryInfo(med.expiryDate);
                return (
                <div
                  key={med.id}
                  onClick={() => onNavigate('pharmacy')}
                  className={`p-3 rounded-md transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    exp.isExpired
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50'
                      : 'bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-medium text-zinc-800 dark:text-white truncate">
                        {med.name}
                      </h4>
                      {exp.isExpired && (
                        <Badge variant="danger" size="sm">Expired</Badge>
                      )}
                      {exp.isExpiringSoon && (
                        <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {med.genericName} · <span className={`tabular-nums ${exp.isExpired ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}`}>Exp: {formatDate(med.expiryDate)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        med.stockQuantity <= med.reorderLevel
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {med.stockQuantity} left
                    </span>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-500 tabular-nums">
                      {formatCurrency(med.unitPrice)}
                    </p>
                  </div>
                </div>
                );
              })}

              <button
                type="button"
                onClick={() => onNavigate('pharmacy')}
                className="w-full mt-2 py-2 px-3 rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5"
              >
                <Pill className="w-3.5 h-3.5" />
                Open Medicine Billing (GST)
              </button>
            </div>
          </div>

          {/* 108 Rapid Response Ambulance Fleet Card */}
          <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg transition-all overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-md">
                  <Ambulance className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                </div>
                <h3 className="text-sm font-medium text-zinc-800 dark:text-white">
                  108 Ambulance Fleet
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-400 tabular-nums">
                {ambulances.filter((a) => a.status === 'available').length}/{ambulances.length} Ready
              </span>
            </div>

            <div className="p-4 space-y-2">
              {ambulances.slice(0, 3).map((amb) => (
                <div
                  key={amb.id}
                  onClick={() => onNavigate('operations')}
                  className="p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {amb.vehicleNumber}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {amb.driverName || 'Standby crew'}
                    </p>
                  </div>
                  <Badge
                    variant={amb.status === 'available' ? 'success' : 'warning'}
                    size="sm"
                  >
                    {amb.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
              <button
                type="button"
                onClick={() => onNavigate('operations')}
                className="flex items-center justify-center w-full text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-white pt-2 transition-colors"
              >
                Manage Fleet <ArrowRight className="w-3 h-3 ml-1.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
