import React, { useMemo, useState } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createAppTheme } from './theme/muiTheme';
import { NotificationProvider } from './context/NotificationContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { ThemeModeProvider, useThemeMode } from './context/ThemeContext';
import { LoginPage } from './components/login/LoginPage';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, ActiveModule } from './components/layout/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { PatientsView } from './components/patients/PatientsView';
import { OpdTokensView } from './components/tokens/OpdTokensView';
import { WardsView } from './components/wards/WardsView';
import { HrmView, HrmSection } from './components/hrm/HrmView';
import { DoctorView } from './components/doctor/DoctorView';
import { DoctorRosterView, DoctorRosterSection } from './components/doctor/DoctorRosterView';
import { PharmacyView } from './components/pharmacy/PharmacyView';
import { PharmacyProcurementView } from './components/pharmacy/PharmacyProcurementView';
import { LaboratoryView } from './components/laboratory/LaboratoryView';
import { BillingView } from './components/billing/BillingView';
import { FinanceView } from './components/finance/FinanceView';
import { AccountingVouchersView, AccountingSection } from './components/finance/AccountingVouchersView';
import { PaymentsChequeView, PaymentChequeSection } from './components/finance/PaymentsChequeView';
import { FinancialReportsView, FinancialReportSection } from './components/finance/FinancialReportsView';
import { ReportsView, ReportSection } from './components/reports/ReportsView';
import { OperationsView } from './components/operations/OperationsView';
import { MastersView, MasterSection } from './components/masters/MastersView';
import {
  ShieldAlert,
  Sparkles,
  LayoutDashboard,
  Users,
  Ticket,
  Stethoscope,
  Menu,
} from 'lucide-react';

const AppContent: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [openInwardSignal, setOpenInwardSignal] = useState(0);
  const [patientsListSignal, setPatientsListSignal] = useState(0);
  const [returnToTokenAfterCreate, setReturnToTokenAfterCreate] = useState(false);
  const [pendingTokenPatientId, setPendingTokenPatientId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuthenticated, hasAccess, currentRole, switchRole } = useAuth();

  // If not authenticated, render Login Page
  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const handleSelectModule = (module: ActiveModule) => {
    if (module === 'patients') {
      setOpenInwardSignal(0);
      setReturnToTokenAfterCreate(false);
      setPatientsListSignal((s) => s + 1);
    }
    setActiveModule(module);
  };

  const handleOpenNewPatientInward = () => {
    setReturnToTokenAfterCreate(false);
    setOpenInwardSignal(Date.now());
    setActiveModule('patients');
  };

  const handleOpenNewPatientForToken = () => {
    setReturnToTokenAfterCreate(true);
    setOpenInwardSignal(Date.now());
    setActiveModule('patients');
  };

  const handlePatientCreated = (patientId: string) => {
    if (returnToTokenAfterCreate) {
      setReturnToTokenAfterCreate(false);
      setOpenInwardSignal(0);
      setPendingTokenPatientId(patientId);
      setActiveModule('opd_tokens');
    }
  };

  const procurementSection = activeModule === 'pharmacy_po' ? 'po' : activeModule === 'pharmacy_grn' ? 'grn' : activeModule === 'pharmacy_clearance' ? 'clearance' : null;
  const financeSection:
    | 'process'
    | 'po'
    | 'grn'
    | 'debit_notes'
    | 'payables'
    | 'ledger'
    | 'brs'
    | 'pnl'
    | 'balance_sheet'
    | null =
    activeModule === 'finance'
      ? 'process'
      : activeModule === 'finance_po'
      ? 'po'
      : activeModule === 'finance_grn'
      ? 'grn'
      : activeModule === 'finance_debit_notes'
      ? 'debit_notes'
      : activeModule === 'finance_payables'
      ? 'payables'
      : activeModule === 'finance_ledger'
      ? 'ledger'
      : activeModule === 'finance_bank'
      ? 'brs'
      : activeModule === 'finance_pnl'
      ? 'pnl'
      : activeModule === 'finance_balance_sheet'
      ? 'balance_sheet'
      : null;
  const accountingSection: AccountingSection | null =
    activeModule === 'finance_coa'
      ? 'coa'
      : activeModule === 'finance_journal'
      ? 'journal'
      : activeModule === 'finance_contra'
      ? 'contra'
      : activeModule === 'finance_receipt'
      ? 'receipt'
      : null;
  const paymentChequeSection: PaymentChequeSection | null =
    activeModule === 'finance_payment'
      ? 'payment'
      : activeModule === 'finance_cheques'
      ? 'cheques'
      : null;
  const finReportSection: FinancialReportSection | null =
    activeModule === 'finance_trial_balance'
      ? 'trial_balance'
      : activeModule === 'finance_day_book'
      ? 'day_book'
      : activeModule === 'finance_gst_summary'
      ? 'gst_summary'
      : null;
  const reportSection: ReportSection | null =
    activeModule === 'reports_stock'
      ? 'stock'
      : activeModule === 'reports_sales'
      ? 'sales'
      : activeModule === 'reports_supplier'
      ? 'supplier'
      : null;
  const hrmSection: HrmSection | null =
    activeModule === 'hrm_my_attendance'
      ? 'my_attendance'
      : activeModule === 'hrm_my_leave_permission'
      ? 'my_leave_permission'
      : activeModule === 'hrm_my_payslips'
      ? 'my_payslips'
      : activeModule === 'hrm' || activeModule === 'hrm_master'
      ? 'staff'
      : activeModule === 'hrm_attendance'
      ? 'attendance'
      : activeModule === 'hrm_late'
      ? 'late'
      : activeModule === 'hrm_monthly'
      ? 'monthly'
      : activeModule === 'hrm_leave_permission'
      ? 'leave_permission'
      : activeModule === 'hrm_payroll'
      ? 'payroll'
      : null;
  const doctorRosterSection: DoctorRosterSection | null =
    activeModule === 'doctor_duty'
      ? 'duty'
      : activeModule === 'doctor_rounds'
      ? 'rounds'
      : activeModule === 'doctor_salary'
      ? 'salary'
      : null;
  const masterSection: MasterSection | null =
    activeModule === 'masters' || activeModule === 'masters_users'
      ? 'users'
      : activeModule === 'masters_roles'
      ? 'roles'
      : activeModule === 'masters_staff'
      ? 'staff'
      : activeModule === 'masters_departments'
      ? 'departments'
      : activeModule === 'masters_wards'
      ? 'wards'
      : activeModule === 'masters_pharmacy'
      ? 'pharmacy'
      : activeModule === 'masters_laboratory'
      ? 'laboratory'
      : activeModule === 'masters_suppliers'
      ? 'suppliers'
      : activeModule === 'masters_uoms'
      ? 'uoms'
      : activeModule === 'masters_categories'
      ? 'categories'
      : activeModule === 'masters_locations'
      ? 'locations'
      : activeModule === 'masters_profile'
      ? 'hospital_profile'
      : null;
  const isAllowed =
    doctorRosterSection === 'duty'
      ? currentRole === 'super_admin'
      : hasAccess(
          procurementSection
            ? 'pharmacy'
            : financeSection || accountingSection || paymentChequeSection || finReportSection
            ? 'finance'
            : reportSection
            ? 'reports'
            : hrmSection === 'my_attendance' || hrmSection === 'my_leave_permission' || hrmSection === 'my_payslips'
            ? 'my_hrm'
            : hrmSection || doctorRosterSection === 'salary'
            ? 'hrm'
            : masterSection
            ? 'masters'
            : doctorRosterSection
            ? 'doctor'
            : activeModule
        );

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans">
      {/* Full-Height Left Navigation Sidebar (Desktop Persistent + Mobile Slide-out Drawer) */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Right Column: Slim Navbar + Scrollable Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Navbar
          onNavigateEmergency={() => handleSelectModule('operations')}
          onNavigateMasters={() => handleSelectModule('masters')}
          onSelectModule={handleSelectModule}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          isMobileMenuOpen={isMobileMenuOpen}
        />

        {/* Content View Container */}
        <main className="flex-1 overflow-y-auto bg-white dark:bg-zinc-950 p-4 sm:p-6 lg:p-8 xl:px-10 pb-24 lg:pb-10">
          <div className="max-w-[1440px] w-full mx-auto">
            {isAllowed ? (
              <>
                {activeModule === 'dashboard' && (
                  <DashboardView
                    onNavigate={handleSelectModule}
                    onNewPatientInward={handleOpenNewPatientInward}
                  />
                )}
                {activeModule === 'patients' && (
                  <PatientsView
                    openInwardSignal={openInwardSignal}
                    patientsListSignal={patientsListSignal}
                    onPatientCreated={handlePatientCreated}
                  />
                )}
                {activeModule === 'opd_tokens' && (
                  <OpdTokensView
                    onAddPatient={handleOpenNewPatientForToken}
                    preselectedPatientId={pendingTokenPatientId}
                    onClearPreselectedPatient={() => setPendingTokenPatientId(null)}
                  />
                )}
                {activeModule === 'wards' && <WardsView />}
                {hrmSection && <HrmView key={hrmSection} initialSection={hrmSection} standalone />}
                {activeModule === 'doctor' && <DoctorView />}
                {doctorRosterSection && <DoctorRosterView key={doctorRosterSection} section={doctorRosterSection} />}
                {activeModule === 'pharmacy' && <PharmacyView />}
                {procurementSection && <PharmacyProcurementView key={procurementSection} section={procurementSection} />}
                {activeModule === 'laboratory' && <LaboratoryView />}
                {activeModule === 'billing' && <BillingView />}
                {financeSection && (
                  <FinanceView
                    key={financeSection}
                    initialTab={financeSection}
                    standalone={financeSection !== 'process'}
                  />
                )}
                {accountingSection && (
                  <AccountingVouchersView key={accountingSection} section={accountingSection} />
                )}
                {paymentChequeSection && (
                  <PaymentsChequeView key={paymentChequeSection} section={paymentChequeSection} />
                )}
                {finReportSection && (
                  <FinancialReportsView key={finReportSection} section={finReportSection} />
                )}
                {reportSection && <ReportsView key={reportSection} section={reportSection} />}
                {activeModule === 'operations' && <OperationsView />}
                {masterSection && <MastersView key={masterSection} section={masterSection} />}
              </>
            ) : (
              /* RBAC Access Restricted Guard */
              <div className="bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 rounded-lg border border-zinc-200 dark:border-zinc-800 p-8 sm:p-12 text-center max-w-lg mx-auto mt-10 space-y-4">
                <div className="w-14 h-14 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-medium text-zinc-900 dark:text-white">
                  Module Access Restricted by RBAC
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Your currently active role (
                  <strong className="capitalize text-zinc-800 dark:text-zinc-200">
                    {currentRole.replace('_', ' ')}
                  </strong>
                  ) does not have authorization to view the{' '}
                  <strong className="capitalize text-zinc-800 dark:text-zinc-200">
                    {activeModule}
                  </strong>{' '}
                  module.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => switchRole('super_admin')}
                    className="px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-sm rounded transition-opacity inline-flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-blue-100" />
                    Switch to Super Admin to View Module
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Quick-Access Action Bar (< lg screens) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-2 py-1.5 flex items-center justify-around"
      >
        {[
          { id: 'dashboard' as const, label: 'Dashboard', Icon: LayoutDashboard },
          { id: 'patients' as const, label: 'Patients', Icon: Users },
          { id: 'opd_tokens' as const, label: 'Tokens', Icon: Ticket },
          { id: 'doctor' as const, label: 'Doctor', Icon: Stethoscope },
        ].map(({ id, label, Icon }) => {
          const isActive = activeModule === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectModule(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'text-zinc-900 dark:text-white font-medium'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <div
                className={`p-1.5 rounded-md transition-colors ${
                  isActive ? 'bg-zinc-100 dark:bg-zinc-800 text-blue-600 dark:text-blue-400' : ''
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight">{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center py-1 px-2.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <div className="p-1.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
            <Menu className="w-4 h-4" />
          </div>
          <span className="text-[10px] mt-0.5 font-medium tracking-tight">More</span>
        </button>
      </nav>
    </div>
  );
};

const ThemedApp: React.FC = () => {
  const { theme } = useThemeMode();
  const activeMuiTheme = useMemo(() => createAppTheme(theme), [theme]);

  return (
    <ThemeProvider theme={activeMuiTheme}>
      <CssBaseline />
      <NotificationProvider>
        <HospitalProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </HospitalProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeModeProvider>
      <ThemedApp />
    </ThemeModeProvider>
  );
};

export default App;
