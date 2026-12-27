import React, { useMemo, useState } from 'react';
import {
  Scale,
  BookOpen,
  Percent,
  Search,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { AccountGroupType, AccountingVoucher, ChartAccount } from '../../types/hospital';
import { formatCurrency, formatDate } from '../../lib/utils';
import { printDocumentContent } from '../../lib/print';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';

export type FinancialReportSection = 'trial_balance' | 'day_book' | 'gst_summary';

interface FinancialReportsViewProps {
  section: FinancialReportSection;
}

const COA_STORAGE_KEY = 'medpulse_coa_v1';
const VOUCHERS_STORAGE_KEY = 'medpulse_vouchers_v1';
const PAYMENT_VOUCHERS_KEY = 'hosperp_payment_vouchers_v1';

interface StoredPaymentVoucher {
  id: string;
  voucherNumber: string;
  date: string;
  vendorName: string;
  paymentMode: string;
  referenceNo: string;
  totalAmount: number;
  narration: string;
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toIsoDate(d: string): string {
  if (!d) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const parts = d.split(/[-/]/);
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  return d;
}

function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const GROUP_OPTIONS: Array<'all' | AccountGroupType> = ['all', 'Assets', 'Liabilities', 'Equity', 'Income', 'Expenses'];

export const FinancialReportsView: React.FC<FinancialReportsViewProps> = ({ section }) => {
  const { transactions, pharmacyBills, purchaseBills, debitNotes, hospitalProfile } = useHospital();

  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | AccountGroupType>('all');
  const [dayBookType, setDayBookType] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const inDateRange = (dateStr: string) => {
    const iso = toIsoDate(dateStr);
    if (!iso) return true;
    if (dateFrom && iso < dateFrom) return false;
    if (dateTo && iso > dateTo) return false;
    return true;
  };

  // =========================================================
  // 1. TRIAL BALANCE (COA + Journal / Contra / Receipt Vouchers)
  // =========================================================
  const coaAccounts = useMemo(() => loadLocal<ChartAccount[]>(COA_STORAGE_KEY, []), [section]);
  const vouchers = useMemo(() => loadLocal<AccountingVoucher[]>(VOUCHERS_STORAGE_KEY, []), [section]);

  const trialBalanceRows = useMemo(() => {
    return coaAccounts
      .map((acc) => {
        const openingDr = acc.openingType === 'Dr' ? acc.openingBalance : 0;
        const openingCr = acc.openingType === 'Cr' ? acc.openingBalance : 0;
        let periodDr = 0;
        let periodCr = 0;

        vouchers.forEach((v) => {
          if (!inDateRange(v.date)) return;
          v.lines.forEach((l) => {
            if (l.accountId === acc.id) {
              if (l.entryType === 'Dr') periodDr += l.amount;
              else periodCr += l.amount;
            }
          });
        });

        const netSigned = openingDr - openingCr + (periodDr - periodCr);
        const closingDr = netSigned >= 0 ? netSigned : 0;
        const closingCr = netSigned < 0 ? Math.abs(netSigned) : 0;
        return {
          ...acc,
          openingDr,
          openingCr,
          periodDr,
          periodCr,
          closingDr,
          closingCr,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [coaAccounts, vouchers, dateFrom, dateTo]);

  if (section === 'trial_balance') {
    const q = searchTerm.trim().toLowerCase();
    const filtered = trialBalanceRows
      .filter((r) => groupFilter === 'all' || r.group === groupFilter)
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.subGroup.toLowerCase().includes(q)
      );

    const totals = trialBalanceRows.reduce(
      (acc, r) => ({
        openingDr: acc.openingDr + r.openingDr,
        openingCr: acc.openingCr + r.openingCr,
        periodDr: acc.periodDr + r.periodDr,
        periodCr: acc.periodCr + r.periodCr,
        closingDr: acc.closingDr + r.closingDr,
        closingCr: acc.closingCr + r.closingCr,
      }),
      { openingDr: 0, openingCr: 0, periodDr: 0, periodCr: 0, closingDr: 0, closingCr: 0 }
    );
    const diff = Math.abs(totals.closingDr - totals.closingCr);
    const isBalanced = diff < 0.01;

    return (
      <div className="space-y-4 sm:space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                Trial Balance
              </h1>
              <Badge variant={isBalanced ? 'success' : 'warning'} size="sm">
                {isBalanced ? 'Balanced (Dr = Cr)' : `Diff: ${formatCurrency(diff)}`}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Tally-style ledger summary combining Chart of Accounts opening balances with all posted Journal, Contra, and Receipt vouchers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  'trial-balance.csv',
                  ['Code', 'Ledger Name', 'Group', 'Sub-Group', 'Opening Dr', 'Opening Cr', 'Period Dr', 'Period Cr', 'Closing Dr', 'Closing Cr'],
                  filtered.map((r) => [r.code, r.name, r.group, r.subGroup, r.openingDr, r.openingCr, r.periodDr, r.periodCr, r.closingDr, r.closingCr])
                )
              }
              className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => printDocumentContent('tb-print-content', 'po-print-sheet', 'printing-po')}
              className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Trial Balance
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Closing Debit (Dr)" value={formatCurrency(totals.closingDr)} subtitle="Assets & Expenses side" icon={ArrowUpRight} color="blue" />
          <StatCard title="Closing Credit (Cr)" value={formatCurrency(totals.closingCr)} subtitle="Liab, Equity & Income" icon={ArrowDownRight} color="emerald" />
          <StatCard title="Period Movement (Dr)" value={formatCurrency(totals.periodDr)} subtitle={`${vouchers.length} posted voucher(s)`} icon={FileSpreadsheet} color="indigo" />
          <StatCard
            title="Difference"
            value={formatCurrency(diff)}
            subtitle={isBalanced ? 'Books verified balanced' : 'Check opening balances'}
            icon={isBalanced ? CheckCircle2 : AlertTriangle}
            color={isBalanced ? 'emerald' : 'amber'}
          />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-xs">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ledger code or name..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs bg-white dark:bg-zinc-900" title="From Date" />
            <span className="text-xs text-zinc-400">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs bg-white dark:bg-zinc-900" title="To Date" />
          </div>
          <div className="w-full lg:w-auto overflow-x-auto no-scrollbar">
            <div className="inline-flex gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs whitespace-nowrap">
              {GROUP_OPTIONS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-3 py-1 rounded-md font-medium capitalize shrink-0 ${
                    groupFilter === g ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div id="tb-print-content" className="po-print-paper bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="hidden print:block p-4 border-b border-zinc-300">
            <h2 className="text-base font-bold">{hospitalProfile?.hospitalName || 'Easy Care Hospital'} — Trial Balance</h2>
            <p className="text-xs text-zinc-500">Generated: {formatDate(new Date().toISOString())}</p>
          </div>
          {coaAccounts.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-zinc-500">
              Open <strong>Finance &amp; ERP → Chart of Accounts</strong> once to initialize ledgers, then return here to view your live Trial Balance.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[580px]">
              <table className="w-full text-left text-xs min-w-[920px] border-collapse">
                <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                  <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-3 w-20">Code</th>
                    <th className="py-3 px-4">Ledger Account</th>
                    <th className="py-3 px-3">Group</th>
                    <th className="py-3 px-3 text-right">Opening Dr</th>
                    <th className="py-3 px-3 text-right">Opening Cr</th>
                    <th className="py-3 px-3 text-right">Period Dr</th>
                    <th className="py-3 px-3 text-right">Period Cr</th>
                    <th className="py-3 px-3 text-right">Closing Dr (₹)</th>
                    <th className="py-3 px-3 text-right">Closing Cr (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filtered.map((r, idx) => (
                    <tr key={r.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30">
                      <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400">{r.code}</td>
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-zinc-900 dark:text-white">{r.name}</p>
                        <p className="text-[10px] text-zinc-500">{r.subGroup}</p>
                      </td>
                      <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">{r.group}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600">{r.openingDr > 0 ? formatCurrency(r.openingDr) : '—'}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600">{r.openingCr > 0 ? formatCurrency(r.openingCr) : '—'}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-blue-600">{r.periodDr > 0 ? formatCurrency(r.periodDr) : '—'}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600">{r.periodCr > 0 ? formatCurrency(r.periodCr) : '—'}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-blue-700 dark:text-blue-400 tabular-nums">{r.closingDr > 0 ? formatCurrency(r.closingDr) : '—'}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{r.closingCr > 0 ? formatCurrency(r.closingCr) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-blue-50/70 dark:bg-blue-950/30 border-t-2 border-zinc-400 font-bold text-xs">
                  <tr className="divide-x divide-zinc-300 dark:divide-zinc-700">
                    <td colSpan={4} className="py-3 px-4 text-right uppercase tracking-wide">Grand Totals</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(totals.openingDr)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(totals.openingCr)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-blue-700">{formatCurrency(totals.periodDr)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-emerald-700">{formatCurrency(totals.periodCr)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-blue-800 dark:text-blue-300">{formatCurrency(totals.closingDr)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-emerald-800 dark:text-emerald-300">{formatCurrency(totals.closingCr)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // 2. DAY BOOK (UNIFIED VOUCHERS & GL TRANSACTIONS)
  // =========================================================
  if (section === 'day_book') {
    const paymentVouchers = loadLocal<StoredPaymentVoucher[]>(PAYMENT_VOUCHERS_KEY, []);
    type DayEntry = {
      id: string;
      date: string;
      ref: string;
      voucherType: string;
      particulars: string;
      channel: string;
      inflow: number;
      outflow: number;
    };

    const entries: DayEntry[] = [
      ...transactions.map((t) => ({
        id: `tx-${t.id}`,
        date: t.date,
        ref: t.ref,
        voucherType: t.type === 'income' ? 'Income / Receipt' : 'Expense / Payment',
        particulars: t.description || t.category,
        channel: t.paymentChannel || 'General Ledger',
        inflow: t.type === 'income' ? t.amount : 0,
        outflow: t.type === 'expense' ? t.amount : 0,
      })),
      ...vouchers.map((v) => ({
        id: `vch-${v.id}`,
        date: v.date,
        ref: v.voucherNumber,
        voucherType:
          v.voucherType === 'journal'
            ? 'Journal (F7)'
            : v.voucherType === 'contra'
            ? 'Contra (F4)'
            : 'Receipt (F6)',
        particulars: v.narration,
        channel: v.lines.map((l) => `${l.entryType}: ${l.accountName}`).join(' · '),
        inflow: v.voucherType === 'receipt' ? v.totalDebit : 0,
        outflow: 0,
      })),
      ...paymentVouchers
        .filter((pv) => !transactions.some((t) => t.ref === pv.voucherNumber))
        .map((pv) => ({
          id: `pv-${pv.id}`,
          date: pv.date,
          ref: pv.voucherNumber,
          voucherType: 'Payment (F5)',
          particulars: `${pv.vendorName} — ${pv.narration}`,
          channel: `${pv.paymentMode} (${pv.referenceNo})`,
          inflow: 0,
          outflow: pv.totalAmount,
        })),
    ]
      .filter((e) => inDateRange(e.date))
      .sort((a, b) => toIsoDate(b.date).localeCompare(toIsoDate(a.date)));

    const q = searchTerm.trim().toLowerCase();
    const filtered = entries
      .filter((e) => dayBookType === 'all' || e.voucherType === dayBookType)
      .filter(
        (e) =>
          !q ||
          e.ref.toLowerCase().includes(q) ||
          e.particulars.toLowerCase().includes(q) ||
          e.channel.toLowerCase().includes(q) ||
          e.voucherType.toLowerCase().includes(q)
      );

    const totalInflow = filtered.reduce((s, e) => s + e.inflow, 0);
    const totalOutflow = filtered.reduce((s, e) => s + e.outflow, 0);
    const voucherTypes = Array.from(new Set(entries.map((e) => e.voucherType)));

    return (
      <div className="space-y-4 sm:space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              Day Book (All Vouchers)
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Unified chronological register of Income, Expenses, Journal (F7), Contra (F4), Receipt (F6), and Payment (F5) entries.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  'day-book.csv',
                  ['Date', 'Voucher / Ref #', 'Type', 'Particulars', 'Channel', 'Inflow / Dr', 'Outflow / Cr'],
                  filtered.map((e) => [e.date, e.ref, e.voucherType, e.particulars, e.channel, e.inflow, e.outflow])
                )
              }
              className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => printDocumentContent('db-print-content', 'po-print-sheet', 'printing-po')}
              className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Day Book
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Total Entries" value={filtered.length} subtitle="Filtered daily records" icon={BookOpen} color="blue" />
          <StatCard title="Total Inflow" value={formatCurrency(totalInflow)} subtitle="Receipts & revenue" icon={TrendingUp} color="emerald" />
          <StatCard title="Total Outflow" value={formatCurrency(totalOutflow)} subtitle="Payments & expenses" icon={TrendingDown} color="rose" />
          <StatCard title="Net Movement" value={formatCurrency(totalInflow - totalOutflow)} subtitle="Inflow minus outflow" icon={IndianRupee} color="indigo" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-xs">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search ref #, particulars..." className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={dayBookType} onChange={(e) => setDayBookType(e.target.value)} className="px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs bg-white dark:bg-zinc-900">
              <option value="all">All Voucher Types</option>
              {voucherTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs bg-white dark:bg-zinc-900" />
            <span className="text-xs text-zinc-400">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs bg-white dark:bg-zinc-900" />
          </div>
        </div>

        <div id="db-print-content" className="po-print-paper bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[580px]">
            <table className="w-full text-left text-xs min-w-[880px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-28">Date</th>
                  <th className="py-3 px-3 w-36">Ref / Voucher #</th>
                  <th className="py-3 px-3 w-36">Type</th>
                  <th className="py-3 px-4">Particulars &amp; Channel</th>
                  <th className="py-3 px-3 text-right w-32">Inflow (₹)</th>
                  <th className="py-3 px-3 text-right w-32">Outflow (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="py-12 text-center text-zinc-500">No entries match the selected filters.</td></tr>
                ) : (
                  filtered.map((e, idx) => (
                    <tr key={e.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30">
                      <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">{e.date}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{e.ref}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap"><Badge variant={e.inflow > 0 ? 'success' : e.outflow > 0 ? 'danger' : 'info'} size="sm">{e.voucherType}</Badge></td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{e.particulars}</p>
                        <p className="text-[10px] text-zinc-500 mt-0.5">{e.channel}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">{e.inflow > 0 ? formatCurrency(e.inflow) : '—'}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">{e.outflow > 0 ? formatCurrency(e.outflow) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // 3. GST SUMMARY (OUTPUT TAX vs INPUT ITC)
  // =========================================================
  const gstSales = pharmacyBills.filter((b) => (b.billType || 'GST Tax Invoice') === 'GST Tax Invoice' && inDateRange(b.date));
  const gstPurchases = purchaseBills.filter((b) => inDateRange(b.billDate));
  const gstDebitNotes = debitNotes.filter((d) => inDateRange(d.issueDate));

  const outputTaxable = gstSales.reduce((s, b) => s + (b.subtotal || 0), 0);
  const outputGst = gstSales.reduce((s, b) => s + (b.totalGstAmount || 0), 0);
  const inputTaxable = gstPurchases.reduce((s, b) => s + (b.subtotal || 0), 0);
  const grossInputGst = gstPurchases.reduce((s, b) => s + (b.taxAmount || 0), 0);
  const dnGstReversal = gstDebitNotes.reduce((s, d) => s + (d.taxAmount || 0), 0);
  const netInputGst = Math.max(0, grossInputGst - dnGstReversal);
  const netGstPayable = outputGst - netInputGst;

  return (
    <div className="space-y-4 sm:space-y-5 font-sans">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Percent className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            GST Summary (Input vs Output Tax)
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            GSTR-style tax liability summary combining Pharmacy GST Tax Invoices (Output GST) and Purchase Bills less Debit Notes (Input Tax Credit).
          </p>
        </div>
        <button
          type="button"
          onClick={() => printDocumentContent('gst-print-content', 'po-print-sheet', 'printing-po')}
          className="w-full sm:w-auto px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
        >
          <Printer className="w-4 h-4" /> Print GST Summary
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-zinc-600 dark:text-zinc-400 mr-1">Filter Period:</span>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md bg-white dark:bg-zinc-900" />
        <span className="text-zinc-400">to</span>
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md bg-white dark:bg-zinc-900" />
      </div>

      <div id="gst-print-content" className="po-print-paper space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Output GST (Sales)" value={formatCurrency(outputGst)} subtitle={`CGST ${formatCurrency(outputGst / 2)} · SGST ${formatCurrency(outputGst / 2)}`} icon={ArrowUpRight} color="blue" />
          <StatCard title="Gross Input GST (Purchases)" value={formatCurrency(grossInputGst)} subtitle={`${gstPurchases.length} inward bill(s)`} icon={ArrowDownRight} color="indigo" />
          <StatCard title="DN GST Reversal" value={formatCurrency(dnGstReversal)} subtitle={`${gstDebitNotes.length} debit note(s)`} icon={TrendingDown} color="amber" />
          <StatCard
            title={netGstPayable >= 0 ? 'Net GST Payable' : 'Excess ITC Credit'}
            value={formatCurrency(Math.abs(netGstPayable))}
            subtitle={netGstPayable >= 0 ? 'Due to government' : 'Carry forward to next month'}
            icon={IndianRupee}
            color={netGstPayable >= 0 ? 'rose' : 'emerald'}
          />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-semibold text-sm">
            Consolidated Tax Computation (CGST / SGST Split)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[640px] border-collapse">
              <thead className="bg-zinc-100/70 dark:bg-zinc-900 text-[11px] uppercase text-zinc-600 border-b border-zinc-200 dark:border-zinc-800">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-2.5 px-4">Particulars</th>
                  <th className="py-2.5 px-3 text-right">Taxable Value (₹)</th>
                  <th className="py-2.5 px-3 text-right">CGST (₹)</th>
                  <th className="py-2.5 px-3 text-right">SGST (₹)</th>
                  <th className="py-2.5 px-4 text-right">Total GST (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <td className="py-3 px-4 font-semibold">Output GST — Pharmacy GST Tax Invoices ({gstSales.length})</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(outputTaxable)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(outputGst / 2)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(outputGst / 2)}</td>
                  <td className="py-3 px-4 text-right font-bold text-blue-700 tabular-nums">{formatCurrency(outputGst)}</td>
                </tr>
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <td className="py-3 px-4 font-semibold">Less: Input Tax Credit — Purchase Bills ({gstPurchases.length})</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(inputTaxable)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(grossInputGst / 2)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(grossInputGst / 2)}</td>
                  <td className="py-3 px-4 text-right font-bold text-emerald-700 tabular-nums">-{formatCurrency(grossInputGst)}</td>
                </tr>
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <td className="py-3 px-4 font-semibold">Add Back: Debit Note GST Reversals ({gstDebitNotes.length})</td>
                  <td className="py-3 px-3 text-right tabular-nums">—</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(dnGstReversal / 2)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(dnGstReversal / 2)}</td>
                  <td className="py-3 px-4 text-right font-bold text-amber-700 tabular-nums">+{formatCurrency(dnGstReversal)}</td>
                </tr>
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800 bg-blue-50/60 dark:bg-blue-950/30 font-bold">
                  <td className="py-3 px-4">{netGstPayable >= 0 ? 'Net GST Payable' : 'Net ITC Credit Carry-Forward'}</td>
                  <td className="py-3 px-3 text-right tabular-nums">—</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(Math.abs(netGstPayable) / 2)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(Math.abs(netGstPayable) / 2)}</td>
                  <td className={`py-3 px-4 text-right tabular-nums text-sm ${netGstPayable >= 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {formatCurrency(Math.abs(netGstPayable))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
