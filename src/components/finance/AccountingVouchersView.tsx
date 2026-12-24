import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  FileSpreadsheet,
  IndianRupee,
  PlusCircle,
  Printer,
  Search,
  Trash2,
  AlertTriangle,
  Scale,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  AccountGroupType,
  AccountingVoucher,
  AccountingVoucherLine,
  ChartAccount,
  VoucherType,
} from '../../types/hospital';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { formatCurrency, formatDate } from '../../lib/utils';
import { printDocumentContent } from '../../lib/print';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { SearchableSelect } from '../common/SearchableSelect';
import { Modal } from '../common/Modal';

export type AccountingSection = 'coa' | 'journal' | 'contra' | 'receipt';

interface AccountingVouchersViewProps {
  section: AccountingSection;
}

const COA_STORAGE_KEY = 'medpulse_coa_v1';
const VOUCHERS_STORAGE_KEY = 'medpulse_vouchers_v1';

const GROUP_OPTIONS: AccountGroupType[] = ['Assets', 'Liabilities', 'Income', 'Expenses', 'Equity'];

const SUBGROUPS_BY_GROUP: Record<AccountGroupType, string[]> = {
  Assets: ['Cash-in-Hand', 'Bank Accounts', 'Sundry Debtors', 'Inventory / Stock', 'Fixed Assets', 'Current Assets'],
  Liabilities: ['Sundry Creditors', 'Duties & Taxes (GST)', 'Provisions / Payroll', 'Secured Loans', 'Current Liabilities'],
  Income: ['Direct Income', 'Hospital Services', 'Pharmacy Sales', 'Lab Revenue', 'Indirect Income'],
  Expenses: ['Direct Expenses', 'Purchase Accounts', 'Salaries & Wages', 'Admin & Utilities', 'Indirect Expenses'],
  Equity: ['Capital Account', 'Reserves & Surplus', 'Retained Earnings'],
};

const INITIAL_COA: ChartAccount[] = [
  { id: 'coa-cash', code: '1001', name: 'Cash-in-Hand (Main Cashier)', group: 'Assets', subGroup: 'Cash-in-Hand', openingBalance: 125000, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-hdfc', code: '1002', name: 'HDFC Bank Operational A/c', group: 'Assets', subGroup: 'Bank Accounts', openingBalance: 4892450, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-sbi', code: '1003', name: 'SBI Payroll & Reserve A/c', group: 'Assets', subGroup: 'Bank Accounts', openingBalance: 1850000, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-ar', code: '1101', name: 'Insurance & TPA Receivables', group: 'Assets', subGroup: 'Sundry Debtors', openingBalance: 640000, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-inv', code: '1201', name: 'Pharmacy & Medical Stock', group: 'Assets', subGroup: 'Inventory / Stock', openingBalance: 980000, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-equip', code: '1501', name: 'Biomedical & ICU Equipment', group: 'Assets', subGroup: 'Fixed Assets', openingBalance: 8500000, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-ap', code: '2001', name: 'Sundry Creditors (Suppliers)', group: 'Liabilities', subGroup: 'Sundry Creditors', openingBalance: 275840, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-gst', code: '2101', name: 'Output GST Payable', group: 'Liabilities', subGroup: 'Duties & Taxes (GST)', openingBalance: 68400, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-salpay', code: '2201', name: 'Staff Salary Payable', group: 'Liabilities', subGroup: 'Provisions / Payroll', openingBalance: 420000, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-cap', code: '3001', name: 'Hospital Trust Capital A/c', group: 'Equity', subGroup: 'Capital Account', openingBalance: 16223210, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-opd', code: '4001', name: 'OPD Consultation Revenue', group: 'Income', subGroup: 'Hospital Services', openingBalance: 0, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-ipd', code: '4002', name: 'IPD & Ward Revenue', group: 'Income', subGroup: 'Hospital Services', openingBalance: 0, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-pharma', code: '4003', name: 'Pharmacy Sales Revenue', group: 'Income', subGroup: 'Pharmacy Sales', openingBalance: 0, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-lab', code: '4004', name: 'Laboratory Diagnostics Income', group: 'Income', subGroup: 'Lab Revenue', openingBalance: 0, openingType: 'Cr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-purch', code: '5001', name: 'Medicine & Consumables Purchase', group: 'Expenses', subGroup: 'Purchase Accounts', openingBalance: 0, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-sal', code: '5101', name: 'Staff Salaries & Wages', group: 'Expenses', subGroup: 'Salaries & Wages', openingBalance: 0, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-util', code: '5201', name: 'Electricity & Hospital Utilities', group: 'Expenses', subGroup: 'Admin & Utilities', openingBalance: 0, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
  { id: 'coa-dep', code: '5301', name: 'Depreciation & Adjustments', group: 'Expenses', subGroup: 'Indirect Expenses', openingBalance: 0, openingType: 'Dr', isActive: true, createdAt: '01-04-2026' },
];

const INITIAL_VOUCHERS: AccountingVoucher[] = [
  {
    id: 'vch-cv-1',
    voucherNumber: 'CV-2026-001',
    voucherType: 'contra',
    date: '29-10-2026',
    referenceNo: 'DEP-88210',
    narration: 'Cash counter daily collection deposited into HDFC Operational Account',
    lines: [
      { id: 'l1', accountId: 'coa-hdfc', accountName: 'HDFC Bank Operational A/c', accountCode: '1002', entryType: 'Dr', amount: 50000 },
      { id: 'l2', accountId: 'coa-cash', accountName: 'Cash-in-Hand (Main Cashier)', accountCode: '1001', entryType: 'Cr', amount: 50000 },
    ],
    totalDebit: 50000,
    totalCredit: 50000,
    createdBy: 'Senior Accounts Officer',
    createdAt: '29-10-2026',
  },
  {
    id: 'vch-rv-1',
    voucherNumber: 'RV-2026-001',
    voucherType: 'receipt',
    date: '30-10-2026',
    referenceNo: 'NEFT-STAR-77192',
    narration: 'OPD & TPA insurance reimbursement received via NEFT into HDFC Bank',
    lines: [
      { id: 'l3', accountId: 'coa-hdfc', accountName: 'HDFC Bank Operational A/c', accountCode: '1002', entryType: 'Dr', amount: 185000 },
      { id: 'l4', accountId: 'coa-ar', accountName: 'Insurance & TPA Receivables', accountCode: '1101', entryType: 'Cr', amount: 185000 },
    ],
    totalDebit: 185000,
    totalCredit: 185000,
    createdBy: 'Senior Accounts Officer',
    createdAt: '30-10-2026',
  },
  {
    id: 'vch-jv-1',
    voucherNumber: 'JV-2026-001',
    voucherType: 'journal',
    date: '31-10-2026',
    referenceNo: 'ACCR-OCT26',
    narration: 'Monthly salary expense accrual adjustment for October 2026 cycle',
    lines: [
      { id: 'l5', accountId: 'coa-sal', accountName: 'Staff Salaries & Wages', accountCode: '5101', entryType: 'Dr', amount: 420000 },
      { id: 'l6', accountId: 'coa-salpay', accountName: 'Staff Salary Payable', accountCode: '2201', entryType: 'Cr', amount: 420000 },
    ],
    totalDebit: 420000,
    totalCredit: 420000,
    createdBy: 'Senior Accounts Officer',
    createdAt: '31-10-2026',
  },
];

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const isoToday = () => new Date().toISOString().slice(0, 10);

const voucherMeta: Record<
  VoucherType,
  {
    title: string;
    shortKey: string;
    prefix: string;
    subtitle: string;
    Icon: LucideIcon;
    hint: string;
  }
> = {
  journal: {
    title: 'Journal Vouchers',
    shortKey: 'F7 Journal',
    prefix: 'JV',
    subtitle: 'Tally-style non-cash adjustments, accruals, depreciation, and ledger transfers (Dr = Cr).',
    Icon: FileSpreadsheet,
    hint: 'Use Journal for accrual entries, adjustments, bad debts, or depreciation.',
  },
  contra: {
    title: 'Contra Vouchers',
    shortKey: 'F4 Contra',
    prefix: 'CV',
    subtitle: 'Internal Cash ↔ Bank and Bank ↔ Bank transfers without impacting Income or Expenses.',
    Icon: ArrowLeftRight,
    hint: 'Contra entries transfer funds between Cash-in-Hand and Bank Accounts.',
  },
  receipt: {
    title: 'Receipt Vouchers',
    shortKey: 'F6 Receipt',
    prefix: 'RV',
    subtitle: 'Record Cash or Bank inward receipts from patients, TPAs, donors, or other income.',
    Icon: Banknote,
    hint: 'Debit Cash / Bank Account (receiving funds) and Credit Income / Receivable ledger.',
  },
};

export const AccountingVouchersView: React.FC<AccountingVouchersViewProps> = ({ section }) => {
  const { currentUser } = useAuth();
  const { hospitalProfile, addTransaction } = useHospital();

  const [accounts, setAccounts] = useState<ChartAccount[]>(() => loadStorage(COA_STORAGE_KEY, INITIAL_COA));
  const [vouchers, setVouchers] = useState<AccountingVoucher[]>(() =>
    loadStorage(VOUCHERS_STORAGE_KEY, INITIAL_VOUCHERS)
  );

  useEffect(() => {
    try {
      localStorage.setItem(COA_STORAGE_KEY, JSON.stringify(accounts));
    } catch (e) {
      console.error(e);
    }
  }, [accounts]);

  useEffect(() => {
    try {
      localStorage.setItem(VOUCHERS_STORAGE_KEY, JSON.stringify(vouchers));
    } catch (e) {
      console.error(e);
    }
  }, [vouchers]);

  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | AccountGroupType>('all');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setSearchTerm('');
  }, [section]);

  // Add / Edit Chart of Account Modal
  const [coaModalOpen, setCoaModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<ChartAccount | null>(null);
  const [coaForm, setCoaForm] = useState({
    code: '',
    name: '',
    group: 'Assets' as AccountGroupType,
    subGroup: 'Current Assets',
    openingBalance: 0,
    openingType: 'Dr' as 'Dr' | 'Cr',
    isActive: true,
    notes: '',
  });

  // Voucher Entry Form State
  const isVoucherSection = section !== 'coa';
  const currentVoucherType: VoucherType = isVoucherSection ? section : 'journal';
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [viewVoucher, setViewVoucher] = useState<AccountingVoucher | null>(null);
  const [vchDate, setVchDate] = useState(isoToday());
  const [vchAmount, setVchAmount] = useState('');
  const [vchRef, setVchRef] = useState('');
  const [vchNarration, setVchNarration] = useState('');
  const [vchLines, setVchLines] = useState<Array<{ accountId: string; entryType: 'Dr' | 'Cr'; amount: string }>>([]);
  const [vchError, setVchError] = useState('');

  const handleSingleAmountChange = (value: string) => {
    setVchAmount(value);
    setVchError('');
    setVchLines((prev) => prev.map((row) => ({ ...row, amount: value })));
  };

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  // Compute live closing balances for every account (signed Dr positive, Cr negative)
  const accountBalances = useMemo(() => {
    const balMap = new Map<string, number>();
    accounts.forEach((acc) => {
      const signedOpen = acc.openingType === 'Dr' ? acc.openingBalance : -acc.openingBalance;
      balMap.set(acc.id, signedOpen);
    });
    vouchers.forEach((v) => {
      v.lines.forEach((line) => {
        const cur = balMap.get(line.accountId) || 0;
        balMap.set(line.accountId, line.entryType === 'Dr' ? cur + line.amount : cur - line.amount);
      });
    });
    return balMap;
  }, [accounts, vouchers]);

  const openAddAccount = () => {
    setEditingAccount(null);
    setCoaForm({
      code: String(1000 + accounts.length + 101),
      name: '',
      group: 'Assets',
      subGroup: SUBGROUPS_BY_GROUP.Assets[0],
      openingBalance: 0,
      openingType: 'Dr',
      isActive: true,
      notes: '',
    });
    setCoaModalOpen(true);
  };

  const openEditAccount = (acc: ChartAccount) => {
    setEditingAccount(acc);
    setCoaForm({
      code: acc.code,
      name: acc.name,
      group: acc.group,
      subGroup: acc.subGroup,
      openingBalance: acc.openingBalance,
      openingType: acc.openingType,
      isActive: acc.isActive,
      notes: acc.notes || '',
    });
    setCoaModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coaForm.name.trim()) return;

    if (editingAccount) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === editingAccount.id
            ? {
                ...a,
                code: coaForm.code.trim() || a.code,
                name: coaForm.name.trim(),
                group: coaForm.group,
                subGroup: coaForm.subGroup,
                openingBalance: Math.max(0, Number(coaForm.openingBalance) || 0),
                openingType: coaForm.openingType,
                isActive: coaForm.isActive,
                notes: coaForm.notes.trim(),
              }
            : a
        )
      );
      flashToast(`Account "${coaForm.name.trim()}" updated successfully.`);
    } else {
      const newAcc: ChartAccount = {
        id: `coa-${Date.now()}`,
        code: coaForm.code.trim() || String(1000 + accounts.length + 1),
        name: coaForm.name.trim(),
        group: coaForm.group,
        subGroup: coaForm.subGroup,
        openingBalance: Math.max(0, Number(coaForm.openingBalance) || 0),
        openingType: coaForm.openingType,
        isActive: coaForm.isActive,
        notes: coaForm.notes.trim(),
        createdAt: formatDate(new Date().toISOString()),
      };
      setAccounts((prev) => [...prev, newAcc]);
      flashToast(`Account "${newAcc.name}" added to Chart of Accounts.`);
    }
    setCoaModalOpen(false);
  };

  const openNewVoucher = () => {
    const activeAccounts = accounts.filter((a) => a.isActive);
    const cashBank = activeAccounts.filter(
      (a) => a.subGroup === 'Cash-in-Hand' || a.subGroup === 'Bank Accounts'
    );
    const incomeOrAr = activeAccounts.filter(
      (a) => a.group === 'Income' || a.subGroup === 'Sundry Debtors'
    );

    setVchDate(isoToday());
    setVchAmount('');
    setVchRef('');
    setVchNarration('');
    setVchError('');

    if (currentVoucherType === 'contra') {
      setVchLines([
        { accountId: cashBank[1]?.id || cashBank[0]?.id || '', entryType: 'Dr', amount: '' },
        { accountId: cashBank[0]?.id || '', entryType: 'Cr', amount: '' },
      ]);
    } else if (currentVoucherType === 'receipt') {
      setVchLines([
        { accountId: cashBank[0]?.id || '', entryType: 'Dr', amount: '' },
        { accountId: incomeOrAr[0]?.id || '', entryType: 'Cr', amount: '' },
      ]);
    } else {
      setVchLines([
        { accountId: '', entryType: 'Dr', amount: '' },
        { accountId: '', entryType: 'Cr', amount: '' },
      ]);
    }
    setVoucherModalOpen(true);
  };

  const draftDebit = vchLines
    .filter((l) => l.entryType === 'Dr')
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const draftCredit = vchLines
    .filter((l) => l.entryType === 'Cr')
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const draftDiff = Math.abs(draftDebit - draftCredit);
  const isDraftBalanced = draftDebit > 0 && draftDiff < 0.01;

  const handlePostVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = vchLines.filter((l) => l.accountId && Number(l.amount) > 0);
    if (validLines.length < 2) {
      setVchError('Add at least one Debit (Dr) and one Credit (Cr) ledger line.');
      return;
    }
    if (!isDraftBalanced) {
      setVchError('Total Debit (Dr) must equal Total Credit (Cr) before posting.');
      return;
    }
    if (currentVoucherType === 'contra') {
      const ids = new Set(validLines.map((l) => l.accountId));
      if (ids.size < 2) {
        setVchError('Contra transfer must be between two different Cash / Bank accounts.');
        return;
      }
    }

    const prefix = voucherMeta[currentVoucherType].prefix;
    const count = vouchers.filter((v) => v.voucherType === currentVoucherType).length + 1;
    const vchNumber = `${prefix}-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
    const builtLines: AccountingVoucherLine[] = validLines.map((l, idx) => {
      const acc = accounts.find((a) => a.id === l.accountId)!;
      return {
        id: `vl-${Date.now()}-${idx}`,
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.code,
        entryType: l.entryType,
        amount: Number(l.amount),
      };
    });

    const newVoucher: AccountingVoucher = {
      id: `vch-${Date.now()}`,
      voucherNumber: vchNumber,
      voucherType: currentVoucherType,
      date: formatDate(vchDate),
      referenceNo: vchRef.trim() || undefined,
      narration: vchNarration.trim() || `${voucherMeta[currentVoucherType].title} entry posted`,
      lines: builtLines,
      totalDebit: draftDebit,
      totalCredit: draftCredit,
      createdBy: currentUser?.fullName || currentUser?.username || 'Accounts Officer',
      createdAt: formatDate(new Date().toISOString()),
    };

    setVouchers((prev) => [newVoucher, ...prev]);

    if (currentVoucherType === 'receipt') {
      addTransaction({
        ref: newVoucher.voucherNumber,
        date: newVoucher.date,
        type: 'income',
        category: 'Receipt Voucher (F6)',
        amount: newVoucher.totalDebit,
        description: newVoucher.narration,
        paymentChannel: builtLines.find((l) => l.entryType === 'Dr')?.accountName || 'Cash / Bank',
      });
    }

    setVoucherModalOpen(false);
    flashToast(`${newVoucher.voucherNumber} posted (${formatCurrency(newVoucher.totalDebit)}). Ledger balances updated.`);
  };

  const handleDeleteVoucher = (id: string) => {
    setVouchers((prev) => prev.filter((v) => v.id !== id));
    flashToast('Voucher removed and ledger balances recalculated.');
  };

  // Filtered views
  const filteredAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accounts
      .filter((a) => groupFilter === 'all' || a.group === groupFilter)
      .filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q) ||
          a.subGroup.toLowerCase().includes(q)
      )
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [accounts, groupFilter, searchTerm]);

  const sectionVouchers = useMemo(() => {
    if (!isVoucherSection) return [];
    const q = searchTerm.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (v.voucherType !== currentVoucherType) return false;
      if (!q) return true;
      return (
        v.voucherNumber.toLowerCase().includes(q) ||
        (v.referenceNo || '').toLowerCase().includes(q) ||
        v.narration.toLowerCase().includes(q) ||
        v.lines.some((l) => l.accountName.toLowerCase().includes(q))
      );
    });
  }, [vouchers, isVoucherSection, currentVoucherType, searchTerm]);

  const coaSummary = useMemo(() => {
    let assets = 0;
    let liabilitiesEquity = 0;
    let income = 0;
    let expenses = 0;
    accounts.forEach((a) => {
      const signed = accountBalances.get(a.id) || 0;
      if (a.group === 'Assets') assets += signed;
      if (a.group === 'Liabilities' || a.group === 'Equity') liabilitiesEquity += -signed;
      if (a.group === 'Income') income += -signed;
      if (a.group === 'Expenses') expenses += signed;
    });
    return { assets, liabilitiesEquity, income, expenses };
  }, [accounts, accountBalances]);

  const selectableAccountsForVoucher = useMemo(() => {
    const active = accounts.filter((a) => a.isActive);
    if (currentVoucherType === 'contra') {
      const cashBank = active.filter((a) => a.subGroup === 'Cash-in-Hand' || a.subGroup === 'Bank Accounts');
      return cashBank.length >= 2 ? cashBank : active;
    }
    return active;
  }, [accounts, currentVoucherType]);

  // =========================================================
  // RENDER: CHART OF ACCOUNTS (COA)
  // =========================================================
  if (section === 'coa') {
    return (
      <div className="space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Chart of Accounts (COA)</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Tally-style ledger master with live opening &amp; closing Dr/Cr balances across Journal, Contra, and Receipt vouchers.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddAccount}
            className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            Add Account Ledger
          </button>
        </div>

        {toast && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-start sm:items-center justify-between gap-2">
            <span className="inline-flex items-start sm:items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
              <span className="break-words">{toast}</span>
            </span>
            <button type="button" onClick={() => setToast(null)} className="text-emerald-700 shrink-0"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Total Ledgers" value={accounts.length} subtitle={`${accounts.filter((a) => a.isActive).length} active`} icon={BookOpen} color="blue" />
          <StatCard title="Total Assets (Dr)" value={formatCurrency(Math.abs(coaSummary.assets))} subtitle="Cash, Bank, Stock & Fixed" icon={IndianRupee} color="emerald" />
          <StatCard title="Liabilities & Equity" value={formatCurrency(Math.abs(coaSummary.liabilitiesEquity))} subtitle="Payables, Tax & Capital" icon={Scale} color="indigo" />
          <StatCard title="Vouchers Posted" value={vouchers.length} subtitle="Journal, Contra & Receipt" icon={FileSpreadsheet} color="amber" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ledger name, code or sub-group..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="w-full lg:w-auto overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs whitespace-nowrap">
              {(['all', ...GROUP_OPTIONS] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors shrink-0 ${
                    groupFilter === g
                      ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredAccounts.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No account ledgers found.</div>
            ) : (
              filteredAccounts.map((acc, idx) => {
                const signed = accountBalances.get(acc.id) || 0;
                const closingType: 'Dr' | 'Cr' = signed >= 0 ? 'Dr' : 'Cr';
                return (
                  <div key={acc.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-zinc-400 tabular-nums">#{idx + 1}</span>
                          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">{acc.code}</span>
                          <Badge
                            variant={
                              acc.group === 'Assets'
                                ? 'info'
                                : acc.group === 'Income'
                                ? 'success'
                                : acc.group === 'Expenses'
                                ? 'warning'
                                : acc.group === 'Liabilities'
                                ? 'danger'
                                : 'neutral'
                            }
                            size="sm"
                          >
                            {acc.group}
                          </Badge>
                        </div>
                        <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1 break-words">{acc.name}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{acc.subGroup}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-medium inline-flex items-center gap-1 shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        Edit
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-zinc-400">Opening Balance</p>
                        <p className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums mt-0.5">
                          {formatCurrency(acc.openingBalance)} <span className="text-[10px] text-zinc-400">{acc.openingType}</span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wide text-zinc-400">Closing Balance</p>
                        <p className="font-bold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                          {formatCurrency(Math.abs(signed))}{' '}
                          <span className={`text-[10px] font-semibold ${closingType === 'Dr' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            {closingType}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs min-w-[920px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-20">Code</th>
                  <th className="py-3 px-4">Ledger Account Name</th>
                  <th className="py-3 px-3">Primary Group</th>
                  <th className="py-3 px-3">Under (Sub-Group)</th>
                  <th className="py-3 px-4 text-right">Opening Balance</th>
                  <th className="py-3 px-4 text-right">Closing Balance</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-zinc-500">No account ledgers found.</td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc, idx) => {
                    const signed = accountBalances.get(acc.id) || 0;
                    const closingType: 'Dr' | 'Cr' = signed >= 0 ? 'Dr' : 'Cr';
                    return (
                      <tr key={acc.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                        <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400">{acc.code}</td>
                        <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{acc.name}</td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              acc.group === 'Assets'
                                ? 'info'
                                : acc.group === 'Income'
                                ? 'success'
                                : acc.group === 'Expenses'
                                ? 'warning'
                                : acc.group === 'Liabilities'
                                ? 'danger'
                                : 'neutral'
                            }
                            size="sm"
                          >
                            {acc.group}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">{acc.subGroup}</td>
                        <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                          {formatCurrency(acc.openingBalance)}{' '}
                          <span className="text-[10px] font-semibold text-zinc-400">{acc.openingType}</span>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap font-bold text-zinc-900 dark:text-white">
                          {formatCurrency(Math.abs(signed))}{' '}
                          <span className={`text-[10px] font-semibold ${closingType === 'Dr' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            {closingType}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge variant={acc.isActive ? 'success' : 'neutral'} size="sm">
                            {acc.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditAccount(acc)}
                            className="px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add / Update Chart of Account Modal */}
        <Modal
          isOpen={coaModalOpen}
          onClose={() => setCoaModalOpen(false)}
          title={editingAccount ? `Update Ledger: ${editingAccount.name}` : 'Create New Account Ledger'}
          subtitle="Tally-style Chart of Accounts configuration with opening Dr/Cr balance."
          maxWidth="lg"
        >
          <form onSubmit={handleSaveAccount} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Account Code *</label>
                <input
                  required
                  value={coaForm.code}
                  onChange={(e) => setCoaForm({ ...coaForm, code: e.target.value })}
                  placeholder="e.g. 1004"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Ledger Account Name *</label>
                <input
                  required
                  value={coaForm.name}
                  onChange={(e) => setCoaForm({ ...coaForm, name: e.target.value })}
                  placeholder="e.g. Axis Bank Current A/c"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Primary Group *</label>
                <select
                  value={coaForm.group}
                  onChange={(e) => {
                    const g = e.target.value as AccountGroupType;
                    setCoaForm({
                      ...coaForm,
                      group: g,
                      subGroup: SUBGROUPS_BY_GROUP[g][0],
                      openingType: g === 'Assets' || g === 'Expenses' ? 'Dr' : 'Cr',
                    });
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                >
                  {GROUP_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Under (Sub-Group) *</label>
                <select
                  value={coaForm.subGroup}
                  onChange={(e) => setCoaForm({ ...coaForm, subGroup: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                >
                  {SUBGROUPS_BY_GROUP[coaForm.group].map((sg) => (
                    <option key={sg} value={sg}>{sg}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Opening Balance (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={coaForm.openingBalance}
                  onChange={(e) => setCoaForm({ ...coaForm, openingBalance: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Balance Type</label>
                <div className="grid grid-cols-2 rounded-md border border-zinc-300 dark:border-zinc-700 overflow-hidden">
                  {(['Dr', 'Cr'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCoaForm({ ...coaForm, openingType: t })}
                      className={`py-2 font-semibold transition-colors ${
                        coaForm.openingType === t
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                id="coa-active-toggle"
                type="checkbox"
                checked={coaForm.isActive}
                onChange={(e) => setCoaForm({ ...coaForm, isActive: e.target.checked })}
                className="rounded border-zinc-300 text-blue-600"
              />
              <label htmlFor="coa-active-toggle" className="text-zinc-700 dark:text-zinc-300 font-medium">
                Account Active (available in Journal / Contra / Receipt vouchers)
              </label>
            </div>

            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Notes (Optional)</label>
              <textarea
                rows={2}
                value={coaForm.notes}
                onChange={(e) => setCoaForm({ ...coaForm, notes: e.target.value })}
                placeholder="Account description or bank IFSC notes..."
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCoaModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-700 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md"
              >
                {editingAccount ? 'Update Ledger' : 'Save Ledger'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================
  // RENDER: TALLY-STYLE VOUCHER REGISTER (JOURNAL / CONTRA / RECEIPT)
  // =========================================================
  const meta = voucherMeta[currentVoucherType];
  const MetaIcon = meta.Icon;
  const totalVoucherAmount = sectionVouchers.reduce((s, v) => s + v.totalDebit, 0);

  return (
    <div className="space-y-4 sm:space-y-5 font-sans">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <MetaIcon className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{meta.title}</span>
            </h1>
            <Badge variant="info" size="sm">{meta.shortKey}</Badge>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openNewVoucher}
          className="w-full sm:w-auto shrink-0 px-4 py-2.5 sm:py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          New {meta.prefix} Voucher
        </button>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-start sm:items-center justify-between gap-2">
          <span className="inline-flex items-start sm:items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <span className="break-words">{toast}</span>
          </span>
          <button type="button" onClick={() => setToast(null)} className="shrink-0"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        <div className="sm:col-span-2 xl:col-span-1">
          <StatCard title={`${meta.title} Count`} value={sectionVouchers.length} subtitle={`Tally ${meta.shortKey} register`} icon={MetaIcon} color="blue" />
        </div>
        <StatCard title="Total Debit Posted" value={formatCurrency(totalVoucherAmount)} subtitle="Balanced double-entry" icon={IndianRupee} color="emerald" />
        <StatCard title="Total Credit Posted" value={formatCurrency(totalVoucherAmount)} subtitle="Dr = Cr verified" icon={Scale} color="indigo" />
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search voucher #, ledger, ref or narration..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
          />
        </div>
        <span className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{meta.hint}</span>
      </div>

      {/* Tally-Style Voucher Register (Mobile Cards + Desktop Table) */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
        {/* Mobile & Tablet Card List */}
        <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
          {sectionVouchers.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-zinc-500">
              No {meta.title.toLowerCase()} posted yet. Tap <strong>New {meta.prefix} Voucher</strong> to record one.
            </div>
          ) : (
            sectionVouchers.map((v, idx) => (
              <div key={v.id} className="p-4 space-y-3 text-xs">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[11px] text-zinc-400 tabular-nums">#{idx + 1}</span>
                      <span className="font-mono font-semibold text-sm text-blue-700 dark:text-blue-400">
                        {v.voucherNumber}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {v.date}
                      </span>
                    </div>
                    {v.referenceNo && (
                      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 break-all">
                        Ref: {v.referenceNo}
                      </p>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewVoucher(v)}
                      className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-blue-600 dark:text-blue-400"
                      title="View / Print Voucher"
                      aria-label="View / Print Voucher"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v.id)}
                      className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500"
                      title="Delete Voucher"
                      aria-label="Delete Voucher"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Particulars */}
                <div className="bg-zinc-50/70 dark:bg-zinc-900/40 border border-zinc-200/80 dark:border-zinc-800 rounded-md p-2.5 space-y-1.5">
                  {v.lines.map((line) => (
                    <div key={line.id} className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-start gap-1.5">
                        <span
                          className={`inline-block w-5 shrink-0 text-[10px] font-bold uppercase mt-0.5 ${
                            line.entryType === 'Dr' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {line.entryType === 'Dr' ? 'By' : 'To'}
                        </span>
                        <span className="font-medium text-zinc-900 dark:text-white break-words">
                          {line.accountName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0 whitespace-nowrap">
                        {formatCurrency(line.amount)} {line.entryType}
                      </span>
                    </div>
                  ))}
                  <p className="text-[11px] italic text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-200/70 dark:border-zinc-800 break-words">
                    {v.narration}
                  </p>
                </div>

                {/* Debit / Credit Totals Strip */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div className="rounded-md bg-blue-50/60 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/40 px-2.5 py-1.5">
                    <p className="text-[10px] uppercase tracking-wide text-blue-600 dark:text-blue-400 font-medium">Debit (Dr)</p>
                    <p className="font-bold text-blue-700 dark:text-blue-300 tabular-nums text-xs sm:text-sm">
                      {formatCurrency(v.totalDebit)}
                    </p>
                  </div>
                  <div className="rounded-md bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/40 px-2.5 py-1.5 text-right">
                    <p className="text-[10px] uppercase tracking-wide text-emerald-600 dark:text-emerald-400 font-medium">Credit (Cr)</p>
                    <p className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums text-xs sm:text-sm">
                      {formatCurrency(v.totalCredit)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Tally-Style Register Table */}
        <div className="hidden lg:block overflow-x-auto max-h-[560px]">
          <table className="w-full text-left text-xs min-w-[920px] border-collapse">
            <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
              <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                <th className="py-3 px-3 w-12 text-center">S.No</th>
                <th className="py-3 px-3 w-32">Voucher #</th>
                <th className="py-3 px-3 w-28">Date</th>
                <th className="py-3 px-4">Particulars (By Dr / To Cr)</th>
                <th className="py-3 px-3 w-32">Ref #</th>
                <th className="py-3 px-4 w-32 text-right">Debit (₹)</th>
                <th className="py-3 px-4 w-32 text-right">Credit (₹)</th>
                <th className="py-3 px-3 w-28 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {sectionVouchers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-zinc-500">
                    No {meta.title.toLowerCase()} posted yet. Click <strong>New {meta.prefix} Voucher</strong> to record one.
                  </td>
                </tr>
              ) : (
                sectionVouchers.map((v, idx) => (
                  <tr key={v.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 align-top">
                    <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {v.voucherNumber}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums text-zinc-700 dark:text-zinc-300">
                      {v.date}
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      {v.lines.map((line) => (
                        <div key={line.id} className="flex items-start justify-between gap-2 text-xs">
                          <span className="min-w-0">
                            <span
                              className={`inline-block w-6 text-[10px] font-bold uppercase ${
                                line.entryType === 'Dr' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {line.entryType === 'Dr' ? 'By' : 'To'}
                            </span>
                            <span className="font-medium text-zinc-900 dark:text-white">{line.accountName}</span>
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0 whitespace-nowrap">
                            {formatCurrency(line.amount)} {line.entryType}
                          </span>
                        </div>
                      ))}
                      <p className="text-[11px] italic text-zinc-500 dark:text-zinc-400 pt-0.5 pl-6">
                        {v.narration}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                      {v.referenceNo || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-blue-700 dark:text-blue-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(v.totalDebit)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(v.totalCredit)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewVoucher(v)}
                          className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 text-blue-600"
                          title="View / Print Voucher"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVoucher(v.id)}
                          className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-rose-50 text-rose-500"
                          title="Delete Voucher"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tally-Style Voucher Entry Modal */}
      <Modal
        isOpen={voucherModalOpen}
        onClose={() => setVoucherModalOpen(false)}
        title={`New ${meta.title.slice(0, -1)} (${meta.shortKey})`}
        subtitle={meta.hint}
        maxWidth="2xl"
      >
        <form onSubmit={handlePostVoucher} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Voucher Date *</label>
              <input
                type="date"
                required
                value={vchDate}
                onChange={(e) => setVchDate(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Amount (₹) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="Enter amount ₹"
                value={vchAmount}
                onChange={(e) => handleSingleAmountChange(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Reference / Cheque / UTR #</label>
              <input
                type="text"
                value={vchRef}
                onChange={(e) => setVchRef(e.target.value)}
                placeholder="e.g. CHQ-409211 / NEFT-8821"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono"
              />
            </div>
          </div>

          <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 space-y-2.5 bg-zinc-50/60 dark:bg-zinc-900/40">
            <span className="block font-semibold text-zinc-800 dark:text-zinc-200 uppercase text-[11px] tracking-wide">
              By (Dr) / To (Cr) Accounts
            </span>

            <div className="space-y-2.5">
              {vchLines.slice(0, 2).map((line, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-zinc-950 md:bg-transparent md:dark:bg-transparent border border-zinc-200 dark:border-zinc-800 md:border-0 rounded-md p-2.5 md:p-0 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                >
                  <div className="md:col-span-3">
                    <div
                      className={`w-full px-3 py-2 rounded-md border font-bold text-center md:text-left ${
                        line.entryType === 'Dr'
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {line.entryType === 'Dr' ? 'By (Dr)' : 'To (Cr)'}
                    </div>
                  </div>
                  <div className="md:col-span-9 min-w-0">
                    <SearchableSelect
                      value={line.accountId}
                      onChange={(id) =>
                        setVchLines((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, accountId: id } : row))
                        )
                      }
                      placeholder={line.entryType === 'Dr' ? 'Select Debit (Dr) account...' : 'Select Credit (Cr) account...'}
                      searchPlaceholder="Search ledger name or code..."
                      buttonClassName="py-2 text-xs"
                      options={selectableAccountsForVoucher.map((acc) => ({
                        value: acc.id,
                        label: `${acc.code} · ${acc.name}`,
                        sublabel: `${acc.group} · ${acc.subGroup}`,
                      }))}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Dr / Cr Balance Strip */}
          <div
            className={`px-3.5 sm:px-4 py-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 tabular-nums ${
              isDraftBalanced
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
            }`}
          >
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-4 font-semibold">
              <span>Debit (Dr): {formatCurrency(draftDebit)}</span>
              <span>Credit (Cr): {formatCurrency(draftCredit)}</span>
            </div>
            <div className="self-start sm:self-auto shrink-0">
              <Badge variant={isDraftBalanced ? 'success' : 'warning'} size="sm">
                {isDraftBalanced ? 'Balanced ✓' : `Difference: ${formatCurrency(draftDiff)}`}
              </Badge>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Narration *</label>
            <textarea
              required
              rows={2}
              value={vchNarration}
              onChange={(e) => setVchNarration(e.target.value)}
              placeholder="Being amount transferred / adjusted / received..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
            />
          </div>

          {vchError && (
            <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
              <span>{vchError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setVoucherModalOpen(false)}
              className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-700 dark:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isDraftBalanced}
              className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-md"
            >
              Post {meta.prefix} Voucher
            </button>
          </div>
        </form>
      </Modal>

      {/* Tally Voucher Print Preview Modal */}
      {viewVoucher && (
        <Modal
          isOpen={!!viewVoucher}
          onClose={() => setViewVoucher(null)}
          title={`${voucherMeta[viewVoucher.voucherType].title.slice(0, -1)} · ${viewVoucher.voucherNumber}`}
          subtitle={`Date: ${viewVoucher.date}${viewVoucher.referenceNo ? ` · Ref: ${viewVoucher.referenceNo}` : ''}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs">
            <div id="voucher-print-content" className="po-print-paper space-y-4 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600">
                    {voucherMeta[viewVoucher.voucherType].shortKey} Voucher
                  </p>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-white mt-0.5 break-words">
                    {hospitalProfile?.hospitalName || 'Easy Care Hospital'}
                  </h2>
                </div>
                <div className="sm:text-right tabular-nums shrink-0">
                  <p className="font-mono font-bold text-zinc-900 dark:text-white">{viewVoucher.voucherNumber}</p>
                  <p className="text-[11px] text-zinc-500">Date: {viewVoucher.date}</p>
                </div>
              </div>

              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full text-left text-xs border border-zinc-200 dark:border-zinc-800 border-collapse min-w-[420px]">
                  <thead className="bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-300 dark:border-zinc-700 font-semibold uppercase text-[11px]">
                    <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                      <th className="py-2 px-2.5 sm:px-3">Particulars</th>
                      <th className="py-2 px-2.5 sm:px-3 text-right w-24 sm:w-32">Debit (₹)</th>
                      <th className="py-2 px-2.5 sm:px-3 text-right w-24 sm:w-32">Credit (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {viewVoucher.lines.map((line) => (
                      <tr key={line.id} className="divide-x divide-zinc-200 dark:divide-zinc-800">
                        <td className="py-2.5 px-2.5 sm:px-3">
                          <span className="font-bold mr-1.5 text-zinc-500">{line.entryType === 'Dr' ? 'By' : 'To'}</span>
                          <span className="font-medium text-zinc-900 dark:text-white">{line.accountName}</span>
                          <span className="ml-2 text-[10px] font-mono text-zinc-400">({line.accountCode})</span>
                        </td>
                        <td className="py-2.5 px-2.5 sm:px-3 text-right tabular-nums font-semibold whitespace-nowrap">
                          {line.entryType === 'Dr' ? formatCurrency(line.amount) : ''}
                        </td>
                        <td className="py-2.5 px-2.5 sm:px-3 text-right tabular-nums font-semibold whitespace-nowrap">
                          {line.entryType === 'Cr' ? formatCurrency(line.amount) : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-blue-50/60 dark:bg-blue-950/30 border-t-2 border-zinc-300 font-bold">
                    <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                      <td className="py-2.5 px-2.5 sm:px-3 text-right uppercase text-[11px]">Total</td>
                      <td className="py-2.5 px-2.5 sm:px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(viewVoucher.totalDebit)}</td>
                      <td className="py-2.5 px-2.5 sm:px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(viewVoucher.totalCredit)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 break-words">
                <strong className="text-zinc-800 dark:text-zinc-200">Narration: </strong>
                {viewVoucher.narration}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:justify-between gap-2 text-[11px] text-zinc-500">
                <span>Prepared By: <strong className="text-zinc-800 dark:text-zinc-200">{viewVoucher.createdBy}</strong></span>
                <span>Authorized Signatory</span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => printDocumentContent('voucher-print-content', 'po-print-sheet', 'printing-po')}
                className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600" />
                Print Voucher
              </button>
              <button
                type="button"
                onClick={() => setViewVoucher(null)}
                className="w-full sm:w-auto px-4 py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
