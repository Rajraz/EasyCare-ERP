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
  const { currentUser } = useAuth();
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
  } = useHospital();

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
