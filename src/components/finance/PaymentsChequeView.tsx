import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Landmark,
  PlusCircle,
  Printer,
  Search,
  Eye,
  Trash2,
  CheckCircle2,
  X,
  FileCheck2,
  BookOpen,
  IndianRupee,
  AlertTriangle,
  Ban,
  Edit3,
  Receipt,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../lib/utils';
import { printDocumentContent } from '../../lib/print';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';

export type PaymentChequeSection = 'payment' | 'cheques';

interface PaymentsChequeViewProps {
  section: PaymentChequeSection;
}

export interface ChequeBook {
  id: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  ifscCode: string;
  micrCode?: string;
  prefix?: string;
  startLeaf: number;
  endLeaf: number;
  issuedDate: string;
  isActive: boolean;
}

export type IssuedChequeStatus = 'issued' | 'cleared' | 'bounced' | 'cancelled';

export interface IssuedCheque {
  id: string;
  chequeBookId: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  ifscCode: string;
  micrCode?: string;
  chequeNumber: string;
  leafNumber: number;
  chequeDate: string; // DD-MM-YYYY
  payeeName: string;
  amount: number;
  isAcPayee: boolean;
  remarks?: string;
  linkedVoucherNumber?: string;
  status: IssuedChequeStatus;
  issuedBy: string;
  createdAt: string;
}

export interface PaymentVoucherAllocation {
  billId: string;
  billNumber: string;
  vendorInvoiceNo: string;
  amount: number;
}

export interface SupplierPaymentVoucher {
  id: string;
  voucherNumber: string;
  date: string; // DD-MM-YYYY
  vendorName: string;
  paymentMode: 'Bank Transfer / NEFT' | 'UPI' | 'Cash' | 'Cheque';
  bankAccountName?: string;
  referenceNo: string;
  chequeId?: string;
  chequeNumber?: string;
  totalAmount: number;
  adjustmentType: 'bill_wise' | 'on_account';
  allocations: PaymentVoucherAllocation[];
  narration: string;
  createdBy: string;
  createdAt: string;
}

const CHEQUE_BOOKS_KEY = 'hosperp_cheque_books_v1';
const ISSUED_CHEQUES_KEY = 'hosperp_issued_cheques_v1';
const PAYMENT_VOUCHERS_KEY = 'hosperp_payment_vouchers_v1';

const INITIAL_CHEQUE_BOOKS: ChequeBook[] = [
  {
    id: 'chqbk-hdfc-1',
    bankName: 'HDFC Bank',
    branchName: 'MG Road Main Branch, Bengaluru',
    accountNumber: '50200048192201',
    ifscCode: 'HDFC0000123',
    micrCode: '560240002',
    prefix: '',
    startLeaf: 100501,
    endLeaf: 100550,
    issuedDate: '01-04-2026',
    isActive: true,
  },
  {
    id: 'chqbk-sbi-1',
    bankName: 'State Bank of India',
    branchName: 'Indiranagar Commercial Branch',
    accountNumber: '39104488210012',
    ifscCode: 'SBIN0004192',
    micrCode: '560002045',
    prefix: '',
    startLeaf: 450201,
    endLeaf: 450225,
    issuedDate: '15-05-2026',
    isActive: true,
  },
];

const INITIAL_ISSUED_CHEQUES: IssuedCheque[] = [
  {
    id: 'chq-seed-1',
    chequeBookId: 'chqbk-hdfc-1',
    bankName: 'HDFC Bank',
    branchName: 'MG Road Main Branch, Bengaluru',
    accountNumber: '50200048192201',
    ifscCode: 'HDFC0000123',
    micrCode: '560240002',
    chequeNumber: '100501',
    leafNumber: 100501,
    chequeDate: '20-12-2026',
    payeeName: 'Cipla Healthcare & Lifesciences Ltd',
    amount: 45000,
    isAcPayee: true,
    remarks: 'Opening balance part settlement',
    linkedVoucherNumber: 'PV-2026-001',
    status: 'issued',
    issuedBy: 'Senior Accounts Officer',
    createdAt: '20-12-2026',
  },
];

const INITIAL_PAYMENT_VOUCHERS: SupplierPaymentVoucher[] = [
  {
    id: 'pv-seed-1',
    voucherNumber: 'PV-2026-001',
    date: '20-12-2026',
    vendorName: 'Cipla Healthcare & Lifesciences Ltd',
    paymentMode: 'Cheque',
    bankAccountName: 'HDFC Bank · 50200048192201',
    referenceNo: 'CHQ 100501',
    chequeId: 'chq-seed-1',
    chequeNumber: '100501',
    totalAmount: 45000,
    adjustmentType: 'on_account',
    allocations: [],
    narration: 'Payment towards opening balance via HDFC Cheque #100501',
    createdBy: 'Senior Accounts Officer',
    createdAt: '20-12-2026',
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

/** Convert numeric INR amount to authentic Indian words (Lakhs / Crores) */
function amountToIndianWords(num: number): string {
  const n = Math.round(num * 100);
  const rupees = Math.floor(n / 100);
  const paise = n % 100;

  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number) =>
    x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`;
  const threeDigits = (x: number) => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && r ? ' ' : ''}${r ? twoDigits(r) : ''}`;
  };

  let rem = rupees;
  const crore = Math.floor(rem / 10000000); rem %= 10000000;
  const lakh = Math.floor(rem / 100000); rem %= 100000;
  const thousand = Math.floor(rem / 1000); rem %= 1000;
  const rest = rem;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  let result = `${parts.join(' ')} Rupees`;
  if (paise > 0) result += ` and ${twoDigits(paise)} Paise`;
  return `${result} Only`;
}

function formatChequeDigits(dateStr: string): string[] {
  // Expects DD-MM-YYYY -> ['2','0','1','2','2','0','2','6']
  const digits = dateStr.replace(/\D/g, '');
  if (digits.length === 8) return digits.split('');
  return ['', '', '', '', '', '', '', ''];
}

export const PaymentsChequeView: React.FC<PaymentsChequeViewProps> = ({ section }) => {
  const { currentUser } = useAuth();
  const { vendors, purchaseBills, recordBillPayment, addTransaction, hospitalProfile } = useHospital();

  const [chequeBooks, setChequeBooks] = useState<ChequeBook[]>(() => loadStorage(CHEQUE_BOOKS_KEY, INITIAL_CHEQUE_BOOKS));
  const [issuedCheques, setIssuedCheques] = useState<IssuedCheque[]>(() => loadStorage(ISSUED_CHEQUES_KEY, INITIAL_ISSUED_CHEQUES));
  const [paymentVouchers, setPaymentVouchers] = useState<SupplierPaymentVoucher[]>(() => loadStorage(PAYMENT_VOUCHERS_KEY, INITIAL_PAYMENT_VOUCHERS));

  useEffect(() => {
    try { localStorage.setItem(CHEQUE_BOOKS_KEY, JSON.stringify(chequeBooks)); } catch (e) { console.error(e); }
  }, [chequeBooks]);
  useEffect(() => {
    try { localStorage.setItem(ISSUED_CHEQUES_KEY, JSON.stringify(issuedCheques)); } catch (e) { console.error(e); }
  }, [issuedCheques]);
  useEffect(() => {
    try { localStorage.setItem(PAYMENT_VOUCHERS_KEY, JSON.stringify(paymentVouchers)); } catch (e) { console.error(e); }
  }, [paymentVouchers]);

  const [toast, setToast] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [chequeSubTab, setChequeSubTab] = useState<'issued' | 'books'>('issued');
  const [chequeStatusFilter, setChequeStatusFilter] = useState<'all' | IssuedChequeStatus>('all');

  useEffect(() => {
    setSearchTerm('');
  }, [section, chequeSubTab]);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  const getNextAvailableLeaf = (bookId: string): number | null => {
    const book = chequeBooks.find((b) => b.id === bookId);
    if (!book) return null;
    const usedSet = new Set(issuedCheques.filter((c) => c.chequeBookId === bookId).map((c) => c.leafNumber));
    for (let n = book.startLeaf; n <= book.endLeaf; n++) {
      if (!usedSet.has(n)) return n;
    }
    return null;
  };

  // Print Cheque Modal
  const [printCheque, setPrintCheque] = useState<IssuedCheque | null>(null);
  // View Payment Voucher Modal
  const [viewVoucher, setViewVoucher] = useState<SupplierPaymentVoucher | null>(null);

  // =========================================================
  // PAYMENT VOUCHER (F5) STATE
  // =========================================================
  const [pvModalOpen, setPvModalOpen] = useState(false);
  const [pvDate, setPvDate] = useState(isoToday());
  const [pvVendor, setPvVendor] = useState('');
  const [pvMode, setPvMode] = useState<SupplierPaymentVoucher['paymentMode']>('Bank Transfer / NEFT');
  const [pvRef, setPvRef] = useState('');
  const [pvOnAccountAmount, setPvOnAccountAmount] = useState('');
  const [pvNarration, setPvNarration] = useState('');
  const [pvChequeBookId, setPvChequeBookId] = useState('');
  const [pvChequeLeaf, setPvChequeLeaf] = useState('');
  const [pvAcPayee, setPvAcPayee] = useState(true);
  const [pvBillAllocations, setPvBillAllocations] = useState<Record<string, { selected: boolean; amount: string }>>({});
  const [pvError, setPvError] = useState('');

  const openSupplierBills = useMemo(() => {
    if (!pvVendor) return [];
    return purchaseBills.filter((b) => b.vendorName === pvVendor && b.balanceDue > 0.01);
  }, [purchaseBills, pvVendor]);

  const totalBillAdjusted = useMemo(() => {
    return openSupplierBills.reduce((sum, b) => {
      const alloc = pvBillAllocations[b.id];
      if (!alloc?.selected) return sum;
      return sum + (Math.max(0, Number(alloc.amount) || 0));
    }, 0);
  }, [openSupplierBills, pvBillAllocations]);

  const effectivePvTotal = totalBillAdjusted > 0 ? totalBillAdjusted : Math.max(0, Number(pvOnAccountAmount) || 0);

  const openNewPaymentVoucher = () => {
    const firstBook = chequeBooks.find((b) => b.isActive);
    const nextLeaf = firstBook ? getNextAvailableLeaf(firstBook.id) : null;
    setPvDate(isoToday());
    setPvVendor(vendors[0]?.name || '');
    setPvMode('Bank Transfer / NEFT');
    setPvRef('');
    setPvOnAccountAmount('');
    setPvNarration('');
    setPvBillAllocations({});
    setPvChequeBookId(firstBook?.id || '');
    setPvChequeLeaf(nextLeaf ? `${firstBook?.prefix || ''}${nextLeaf}` : '');
    setPvAcPayee(true);
    setPvError('');
    setPvModalOpen(true);
  };

  const handleSelectPvVendor = (name: string) => {
    setPvVendor(name);
    setPvBillAllocations({});
    setPvError('');
  };

  const handleSelectPvChequeBook = (bookId: string) => {
    setPvChequeBookId(bookId);
    const book = chequeBooks.find((b) => b.id === bookId);
    const leaf = getNextAvailableLeaf(bookId);
    setPvChequeLeaf(leaf ? `${book?.prefix || ''}${leaf}` : '');
  };

  const handlePostPaymentVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pvVendor) {
      setPvError('Please select a supplier.');
      return;
    }
    if (effectivePvTotal <= 0) {
      setPvError('Select at least one supplier bill to adjust or enter an On-Account amount.');
      return;
    }

    const selectedAllocs: PaymentVoucherAllocation[] = [];
    for (const b of openSupplierBills) {
      const alloc = pvBillAllocations[b.id];
      if (!alloc?.selected) continue;
      const amt = Math.max(0, Number(alloc.amount) || 0);
      if (amt <= 0) continue;
      if (amt > b.balanceDue + 0.01) {
        setPvError(`Adjustment for ${b.billNumber} exceeds balance due (${formatCurrency(b.balanceDue)}).`);
        return;
      }
      selectedAllocs.push({
        billId: b.id,
        billNumber: b.billNumber,
        vendorInvoiceNo: b.vendorInvoiceNo,
        amount: amt,
      });
    }

    let createdCheque: IssuedCheque | undefined;
    let finalRef = pvRef.trim();
    let bankLabel = pvMode === 'Cash' ? 'Cash-in-Hand' : undefined;

    if (pvMode === 'Cheque') {
      const book = chequeBooks.find((b) => b.id === pvChequeBookId);
      if (!book) {
        setPvError('Please select an active Cheque Book.');
        return;
      }
      const numericLeaf = parseInt(pvChequeLeaf.replace(/\D/g, ''), 10);
      if (!numericLeaf || numericLeaf < book.startLeaf || numericLeaf > book.endLeaf) {
        setPvError(`Cheque leaf # must be between ${book.startLeaf} and ${book.endLeaf}.`);
        return;
      }
      const duplicate = issuedCheques.some((c) => c.chequeBookId === book.id && c.leafNumber === numericLeaf);
      if (duplicate) {
        setPvError(`Cheque #${pvChequeLeaf} has already been issued/used.`);
        return;
      }
      const vchNumberPreview = `PV-${new Date().getFullYear()}-${String(paymentVouchers.length + 1).padStart(3, '0')}`;
      createdCheque = {
        id: `chq-${Date.now()}`,
        chequeBookId: book.id,
        bankName: book.bankName,
        branchName: book.branchName,
        accountNumber: book.accountNumber,
        ifscCode: book.ifscCode,
        micrCode: book.micrCode,
        chequeNumber: pvChequeLeaf.trim(),
        leafNumber: numericLeaf,
        chequeDate: formatDate(pvDate),
        payeeName: pvVendor,
        amount: effectivePvTotal,
        isAcPayee: pvAcPayee,
        remarks: pvNarration.trim() || `Supplier Payment (${vchNumberPreview})`,
        linkedVoucherNumber: vchNumberPreview,
        status: 'issued',
        issuedBy: currentUser?.fullName || currentUser?.username || 'Accounts Officer',
        createdAt: formatDate(new Date().toISOString()),
      };
      setIssuedCheques((prev) => [createdCheque!, ...prev]);
      finalRef = `CHQ ${createdCheque.chequeNumber}`;
      bankLabel = `${book.bankName} · ${book.accountNumber}`;
    }

    const vchNumber = `PV-${new Date().getFullYear()}-${String(paymentVouchers.length + 1).padStart(3, '0')}`;
    const formattedDate = formatDate(pvDate);

    // Apply Bill-Wise adjustments directly to Purchase Bills
    const ctxMode: 'Bank Transfer (RTGS/NEFT)' | 'Cheque' | 'UPI' | 'Direct Debit' =
      pvMode === 'Cheque'
        ? 'Cheque'
        : pvMode === 'UPI'
        ? 'UPI'
        : pvMode === 'Cash'
        ? 'Direct Debit'
        : 'Bank Transfer (RTGS/NEFT)';

    selectedAllocs.forEach((alloc) => {
      recordBillPayment(alloc.billId, {
        amount: alloc.amount,
        paymentMode: ctxMode,
        referenceNo: finalRef || vchNumber,
        notes: `Adjusted via Payment Voucher ${vchNumber}`,
      });
    });

    const newVoucher: SupplierPaymentVoucher = {
      id: `pv-${Date.now()}`,
      voucherNumber: vchNumber,
      date: formattedDate,
      vendorName: pvVendor,
      paymentMode: pvMode,
      bankAccountName: bankLabel,
      referenceNo: finalRef || vchNumber,
      chequeId: createdCheque?.id,
      chequeNumber: createdCheque?.chequeNumber,
      totalAmount: effectivePvTotal,
      adjustmentType: selectedAllocs.length > 0 ? 'bill_wise' : 'on_account',
      allocations: selectedAllocs,
      narration:
        pvNarration.trim() ||
        (selectedAllocs.length > 0
          ? `Bill-wise payment (${selectedAllocs.map((a) => a.billNumber).join(', ')}) to ${pvVendor}`
          : `On-account / opening balance payment to ${pvVendor}`),
      createdBy: currentUser?.fullName || currentUser?.username || 'Accounts Officer',
      createdAt: formatDate(new Date().toISOString()),
    };

    setPaymentVouchers((prev) => [newVoucher, ...prev]);

    addTransaction({
      ref: newVoucher.voucherNumber,
      date: formattedDate,
      type: 'expense',
      category: 'Supplier Payment (F5)',
      amount: effectivePvTotal,
      description: newVoucher.narration,
      paymentChannel: bankLabel || pvMode,
    });

    setPvModalOpen(false);
    flashToast(
      `${newVoucher.voucherNumber} posted (${formatCurrency(effectivePvTotal)})${
        selectedAllocs.length ? ` · Adjusted ${selectedAllocs.length} bill(s)` : ''
      }${createdCheque ? ` · Cheque #${createdCheque.chequeNumber} ready to print` : ''}.`
    );

    if (createdCheque) {
      setPrintCheque(createdCheque);
    }
  };

  // =========================================================
  // CHEQUE BOOK & STANDALONE ISSUE STATE
  // =========================================================
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<ChequeBook | null>(null);
  const [bookForm, setBookForm] = useState<Omit<ChequeBook, 'id' | 'issuedDate'>>({
    bankName: 'HDFC Bank',
    branchName: '',
    accountNumber: '',
    ifscCode: '',
    micrCode: '',
    prefix: '',
    startLeaf: 100551,
    endLeaf: 100600,
    isActive: true,
  });

  const openAddBook = () => {
    setEditingBook(null);
    setBookForm({
      bankName: 'HDFC Bank',
      branchName: '',
      accountNumber: '',
      ifscCode: '',
      micrCode: '',
      prefix: '',
      startLeaf: 100551,
      endLeaf: 100600,
      isActive: true,
    });
    setBookModalOpen(true);
  };

  const openEditBook = (b: ChequeBook) => {
    setEditingBook(b);
    setBookForm({
      bankName: b.bankName,
      branchName: b.branchName,
      accountNumber: b.accountNumber,
      ifscCode: b.ifscCode,
      micrCode: b.micrCode || '',
      prefix: b.prefix || '',
      startLeaf: b.startLeaf,
      endLeaf: b.endLeaf,
      isActive: b.isActive,
    });
    setBookModalOpen(true);
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (bookForm.endLeaf < bookForm.startLeaf) return;
    if (editingBook) {
      setChequeBooks((prev) => prev.map((b) => (b.id === editingBook.id ? { ...b, ...bookForm } : b)));
      flashToast(`Cheque book (${bookForm.bankName} · ${bookForm.startLeaf}–${bookForm.endLeaf}) updated.`);
    } else {
      setChequeBooks((prev) => [
        {
          id: `chqbk-${Date.now()}`,
          ...bookForm,
          issuedDate: formatDate(new Date().toISOString()),
        },
        ...prev,
      ]);
      flashToast(`Cheque book registered (${bookForm.endLeaf - bookForm.startLeaf + 1} leaves).`);
    }
    setBookModalOpen(false);
  };

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueForm, setIssueForm] = useState({
    chequeBookId: '',
    chequeNumber: '',
    chequeDate: isoToday(),
    payeeName: '',
    amount: '',
    isAcPayee: true,
    remarks: '',
  });
  const [issueError, setIssueError] = useState('');

  const openIssueCheque = (defaultBookId?: string) => {
    const book =
      chequeBooks.find((b) => b.id === defaultBookId) ||
      chequeBooks.find((b) => b.isActive) ||
      chequeBooks[0];
    const nextLeaf = book ? getNextAvailableLeaf(book.id) : null;
    setIssueForm({
      chequeBookId: book?.id || '',
      chequeNumber: nextLeaf ? `${book?.prefix || ''}${nextLeaf}` : '',
      chequeDate: isoToday(),
      payeeName: '',
      amount: '',
      isAcPayee: true,
      remarks: '',
    });
    setIssueError('');
    setIssueModalOpen(true);
  };

  const handleIssueStandaloneCheque = (e: React.FormEvent) => {
    e.preventDefault();
    const book = chequeBooks.find((b) => b.id === issueForm.chequeBookId);
    if (!book) {
      setIssueError('Select a Cheque Book first.');
      return;
    }
    const amt = Number(issueForm.amount) || 0;
    if (amt <= 0) {
      setIssueError('Enter a valid amount greater than ₹0.');
      return;
    }
    const numericLeaf = parseInt(issueForm.chequeNumber.replace(/\D/g, ''), 10);
    if (!numericLeaf || numericLeaf < book.startLeaf || numericLeaf > book.endLeaf) {
      setIssueError(`Cheque number must be within ${book.startLeaf}–${book.endLeaf}.`);
      return;
    }
    if (issuedCheques.some((c) => c.chequeBookId === book.id && c.leafNumber === numericLeaf)) {
      setIssueError(`Cheque #${issueForm.chequeNumber} is already issued/used.`);
      return;
    }

    const newCheque: IssuedCheque = {
      id: `chq-${Date.now()}`,
      chequeBookId: book.id,
      bankName: book.bankName,
      branchName: book.branchName,
      accountNumber: book.accountNumber,
      ifscCode: book.ifscCode,
      micrCode: book.micrCode,
      chequeNumber: issueForm.chequeNumber.trim(),
      leafNumber: numericLeaf,
      chequeDate: formatDate(issueForm.chequeDate),
      payeeName: issueForm.payeeName.trim(),
      amount: amt,
      isAcPayee: issueForm.isAcPayee,
      remarks: issueForm.remarks.trim(),
      status: 'issued',
      issuedBy: currentUser?.fullName || currentUser?.username || 'Accounts Officer',
      createdAt: formatDate(new Date().toISOString()),
    };
    setIssuedCheques((prev) => [newCheque, ...prev]);
    setIssueModalOpen(false);
    flashToast(`Cheque #${newCheque.chequeNumber} issued to ${newCheque.payeeName}.`);
    setPrintCheque(newCheque);
  };

  const updateChequeStatus = (id: string, status: IssuedChequeStatus) => {
    setIssuedCheques((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
    flashToast(`Cheque status updated to "${status}".`);
  };

  // Shared Printable Cheque Leaf Modal
  const renderPrintChequeModal = () => {
    if (!printCheque) return null;
    const dateDigits = formatChequeDigits(printCheque.chequeDate);

    return (
      <Modal
        isOpen={!!printCheque}
        onClose={() => setPrintCheque(null)}
        title={`Print Cheque · #${printCheque.chequeNumber}`}
        subtitle={`${printCheque.bankName} · ${printCheque.payeeName} · ${formatCurrency(printCheque.amount)}`}
        maxWidth="3xl"
      >
        <div className="space-y-4 text-xs">
          <div className="overflow-x-auto pb-1">
            <div
              id="cheque-print-content"
              className="po-print-paper relative min-w-[640px] rounded-lg border-2 border-blue-200 dark:border-blue-900 bg-gradient-to-br from-sky-50 via-white to-blue-50/70 dark:from-zinc-900 dark:via-zinc-950 dark:to-blue-950/30 p-6 shadow-sm overflow-hidden"
            >
              {/* A/C Payee Diagonal Stamp */}
              {printCheque.isAcPayee && (
                <div className="absolute top-3 left-3 pointer-events-none select-none -rotate-12">
                  <div className="border-y-2 border-zinc-800 dark:border-zinc-200 px-3 py-0.5 text-[10px] font-bold tracking-[0.2em] uppercase text-zinc-900 dark:text-zinc-100">
                    A/C PAYEE ONLY
                  </div>
                </div>
              )}

              {/* Bank Header + Date Boxes */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-blue-200/70 dark:border-zinc-800">
                <div className="pl-20">
                  <p className="text-base font-bold text-blue-900 dark:text-blue-300 tracking-wide uppercase">
                    {printCheque.bankName}
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {printCheque.branchName || 'Main Branch'} · IFSC: <span className="font-mono font-semibold">{printCheque.ifscCode}</span>
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <div className="inline-flex border border-zinc-600 dark:border-zinc-400 divide-x divide-zinc-600 dark:divide-zinc-400 bg-white dark:bg-zinc-900">
                    {dateDigits.map((d, i) => (
                      <span key={i} className="w-6 h-7 flex items-center justify-center font-mono font-bold text-sm text-zinc-900 dark:text-white">
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="flex justify-between text-[9px] text-zinc-500 font-mono px-1 mt-0.5 tracking-widest">
                    <span>D</span><span>D</span><span>M</span><span>M</span><span>Y</span><span>Y</span><span>Y</span><span>Y</span>
                  </div>
                </div>
              </div>

              {/* Payee Line */}
              <div className="pt-5 flex items-end gap-3">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 shrink-0 pb-1">Pay</span>
                <div className="flex-1 border-b border-zinc-700 dark:border-zinc-400 pb-1 text-sm font-bold text-zinc-900 dark:text-white tracking-wide">
                  ** {printCheque.payeeName} **
                </div>
                <span
                  className={`text-[11px] shrink-0 pb-1 ${
                    printCheque.isAcPayee ? 'line-through text-zinc-400' : 'text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  Or Bearer
                </span>
              </div>

              {/* Amount in Words + Box */}
              <div className="pt-4 grid grid-cols-12 gap-4 items-center">
                <div className="col-span-8 space-y-2">
                  <div className="flex items-end gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 shrink-0 pb-1">Rupees</span>
                    <div className="flex-1 border-b border-zinc-700 dark:border-zinc-400 pb-1 text-xs font-semibold text-zinc-900 dark:text-white leading-snug">
                      {amountToIndianWords(printCheque.amount)}
                    </div>
                  </div>
                  <div className="border-b border-zinc-500/60 dark:border-zinc-600 h-2" />
                </div>
                <div className="col-span-4">
                  <div className="border-2 border-zinc-800 dark:border-zinc-300 bg-white dark:bg-zinc-900 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-base text-zinc-800 dark:text-zinc-200">₹</span>
                    <span className="font-mono font-bold text-base text-zinc-900 dark:text-white tabular-nums">
                      {printCheque.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/-
                    </span>
                  </div>
                </div>
              </div>

              {/* Account # + Signature */}
              <div className="pt-6 flex items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-block border border-zinc-400 dark:border-zinc-600 px-3 py-1 bg-white/80 dark:bg-zinc-900 font-mono text-xs font-bold tracking-wider">
                    A/c No. {printCheque.accountNumber}
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    For {hospitalProfile?.hospitalName || 'Easy Care Hospital'}
                  </p>
                </div>
                <div className="text-center w-52">
                  <div className="border-t border-zinc-700 dark:border-zinc-400 pt-1 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                    Authorized Signatory
                  </div>
                  <p className="text-[10px] text-zinc-500">Please sign above</p>
                </div>
              </div>

              {/* MICR Code Footer */}
              <div className="mt-5 pt-2.5 border-t border-dashed border-zinc-300 dark:border-zinc-700 text-center font-mono text-sm tracking-[0.28em] text-zinc-800 dark:text-zinc-200 select-none">
                ⑈{printCheque.chequeNumber}⑈&nbsp;&nbsp;{printCheque.micrCode || '560240002'}⑆&nbsp;&nbsp;{printCheque.accountNumber.slice(-6)}⑈&nbsp;29
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-[11px] text-zinc-500">
              Status: <strong className="uppercase">{printCheque.status}</strong>
              {printCheque.linkedVoucherNumber ? ` · Linked: ${printCheque.linkedVoucherNumber}` : ''}
            </span>
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => printDocumentContent('cheque-print-content', 'po-print-sheet', 'printing-po')}
                className="w-full sm:w-auto px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-md font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Print Cheque
              </button>
              <button
                type="button"
                onClick={() => setPrintCheque(null)}
                className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </Modal>
    );
  };

  // =========================================================
  // RENDER: PAYMENT VOUCHERS (F5)
  // =========================================================
  if (section === 'payment') {
    const q = searchTerm.trim().toLowerCase();
    const filteredVouchers = paymentVouchers.filter(
      (v) =>
        !q ||
        v.voucherNumber.toLowerCase().includes(q) ||
        v.vendorName.toLowerCase().includes(q) ||
        v.referenceNo.toLowerCase().includes(q) ||
        v.narration.toLowerCase().includes(q)
    );
    const totalPaid = paymentVouchers.reduce((s, v) => s + v.totalAmount, 0);
    const billWiseCount = paymentVouchers.filter((v) => v.adjustmentType === 'bill_wise').length;
    const chequePaidCount = paymentVouchers.filter((v) => v.paymentMode === 'Cheque').length;

    return (
      <div className="space-y-4 sm:space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                Payment Vouchers
              </h1>
              <Badge variant="info" size="sm">F5 Payment</Badge>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Supplier bill-wise adjustment, opening balance settlement, NEFT/UPI/Cash &amp; Cheque issue with printable cheque leaf.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewPaymentVoucher}
            className="w-full sm:w-auto shrink-0 px-4 py-2.5 sm:py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            New Payment (F5)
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

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Payment Vouchers" value={paymentVouchers.length} subtitle="Total posted entries" icon={Receipt} color="blue" />
          <StatCard title="Total Paid Out" value={formatCurrency(totalPaid)} subtitle="Synced to GL & Supplier" icon={IndianRupee} color="emerald" />
          <StatCard title="Bill-Wise Adjusted" value={billWiseCount} subtitle="Linked to payable bills" icon={FileCheck2} color="indigo" />
          <StatCard title="Cheque Payments" value={chequePaidCount} subtitle="Printable cheque issued" icon={BookOpen} color="amber" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search PV #, supplier, cheque/ref #..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
            />
          </div>
          <span className="text-[11px] sm:text-xs text-zinc-500">Adjusts supplier Payable Bills automatically when bill-wise mode is used.</span>
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredVouchers.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No payment vouchers recorded yet.</div>
            ) : (
              filteredVouchers.map((v, idx) => (
                <div key={v.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-zinc-400 tabular-nums">#{idx + 1}</span>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">{v.voucherNumber}</span>
                        <span className="text-[11px] text-zinc-500">{v.date}</span>
                      </div>
                      <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1 break-words">{v.vendorName}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <Badge variant={v.adjustmentType === 'bill_wise' ? 'success' : 'neutral'} size="sm">
                          {v.adjustmentType === 'bill_wise' ? `${v.allocations.length} Bill(s) Adjusted` : 'On Account'}
                        </Badge>
                        <Badge variant="info" size="sm">{v.paymentMode}</Badge>
                      </div>
                    </div>
                    <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      {formatCurrency(v.totalAmount)}
                    </p>
                  </div>
                  <p className="text-[11px] italic text-zinc-500 break-words">{v.narration}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewVoucher(v)}
                      className="px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-600" /> View Slip
                    </button>
                    {v.chequeId && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = issuedCheques.find((c) => c.id === v.chequeId);
                          if (found) setPrintCheque(found);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Cheque
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs min-w-[960px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-32">Voucher #</th>
                  <th className="py-3 px-3 w-28">Date</th>
                  <th className="py-3 px-4">Supplier / Adjusted Bills</th>
                  <th className="py-3 px-3">Mode</th>
                  <th className="py-3 px-3">Ref / Cheque #</th>
                  <th className="py-3 px-4 text-right w-32">Amount (₹)</th>
                  <th className="py-3 px-3 text-right w-36">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredVouchers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center text-zinc-500">No payment vouchers recorded yet.</td>
                  </tr>
                ) : (
                  filteredVouchers.map((v, idx) => (
                    <tr key={v.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 align-top">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{v.voucherNumber}</td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums text-zinc-700 dark:text-zinc-300">{v.date}</td>
                      <td className="py-3 px-4 space-y-1">
                        <p className="font-semibold text-zinc-900 dark:text-white">{v.vendorName}</p>
                        {v.allocations.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {v.allocations.map((a) => (
                              <span key={a.billId} className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 font-mono">
                                {a.billNumber}: {formatCurrency(a.amount)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[10px] text-zinc-500 italic">On Account / Opening Balance</span>
                        )}
                        <p className="text-[11px] italic text-zinc-500">{v.narration}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap"><Badge variant="info" size="sm">{v.paymentMode}</Badge></td>
                      <td className="py-3 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-300 whitespace-nowrap">{v.referenceNo}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatCurrency(v.totalAmount)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setViewVoucher(v)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-blue-600" title="View / Print Slip">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {v.chequeId && (
                            <button
                              type="button"
                              onClick={() => {
                                const found = issuedCheques.find((c) => c.id === v.chequeId);
                                if (found) setPrintCheque(found);
                              }}
                              className="px-2 py-1.5 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[11px] font-medium inline-flex items-center gap-1"
                              title="Print Cheque"
                            >
                              <Printer className="w-3.5 h-3.5" /> Cheque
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

        {/* New Payment Voucher (F5) Modal */}
        <Modal
          isOpen={pvModalOpen}
          onClose={() => setPvModalOpen(false)}
          title="New Supplier Payment Voucher (F5)"
          subtitle="Select supplier, adjust open bills bill-wise (or pay on account), and issue Cheque if required."
          maxWidth="2xl"
        >
          <form onSubmit={handlePostPaymentVoucher} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Supplier *</label>
                <SearchableSelect
                  value={pvVendor}
                  onChange={handleSelectPvVendor}
                  placeholder="Select supplier..."
                  searchPlaceholder="Search supplier..."
                  buttonClassName="py-2 text-xs"
                  options={vendors.map((v) => ({
                    value: v.name,
                    label: v.name,
                    sublabel: `OB: ₹${(Number(v.openingBalance) || 0).toLocaleString('en-IN')} ${v.openingBalanceType || 'Cr'} · ${v.paymentTerms}`,
                  }))}
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={pvDate}
                  onChange={(e) => setPvDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Payment Mode *</label>
                <select
                  value={pvMode}
                  onChange={(e) => setPvMode(e.target.value as SupplierPaymentVoucher['paymentMode'])}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-semibold"
                >
                  <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                  <option value="Cheque">Cheque (Auto Issue &amp; Print)</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              {pvMode !== 'Cheque' ? (
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Reference / UTR #</label>
                  <input
                    type="text"
                    value={pvRef}
                    onChange={(e) => setPvRef(e.target.value)}
                    placeholder="e.g. NEFT-882910 / UPI Ref"
                    className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Cheque Book *</label>
                  <select
                    value={pvChequeBookId}
                    onChange={(e) => handleSelectPvChequeBook(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                  >
                    <option value="">Select cheque book...</option>
                    {chequeBooks.filter((b) => b.isActive).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} ({b.startLeaf}–{b.endLeaf})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {pvMode === 'Cheque' && (
              <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-900 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-semibold text-blue-800 dark:text-blue-300 mb-1">Cheque Leaf # *</label>
                  <input
                    required
                    value={pvChequeLeaf}
                    onChange={(e) => setPvChequeLeaf(e.target.value)}
                    placeholder="Auto next unused leaf"
                    className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-blue-300 dark:border-blue-800 rounded-md font-mono font-bold"
                  />
                </div>
                <label className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200 pt-2 sm:pt-5">
                  <input
                    type="checkbox"
                    checked={pvAcPayee}
                    onChange={(e) => setPvAcPayee(e.target.checked)}
                    className="rounded border-blue-300 text-blue-600"
                  />
                  Mark as A/C PAYEE ONLY
                </label>
              </div>
            )}

            {/* Bill-Wise Adjustment Section */}
            <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
              <div className="px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 uppercase text-[11px] tracking-wide">
                  Bill-Wise Adjustment ({openSupplierBills.length} Open Bill{openSupplierBills.length === 1 ? '' : 's'})
                </span>
                {totalBillAdjusted > 0 && (
                  <Badge variant="success" size="sm">Adjusted: {formatCurrency(totalBillAdjusted)}</Badge>
                )}
              </div>

              {openSupplierBills.length === 0 ? (
                <div className="p-3.5 space-y-2.5">
                  <p className="text-[11px] text-zinc-500">
                    No open payable bills for this supplier. Enter an <strong>On-Account / Opening Balance</strong> payment amount below:
                  </p>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="On-account payment amount (₹)"
                    value={pvOnAccountAmount}
                    onChange={(e) => setPvOnAccountAmount(e.target.value)}
                    className="w-full sm:w-64 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-bold"
                  />
                </div>
              ) : (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-56 overflow-y-auto">
                  {openSupplierBills.map((b) => {
                    const alloc = pvBillAllocations[b.id] || { selected: false, amount: '' };
                    return (
                      <div key={b.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-blue-50/20">
                        <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={alloc.selected}
                            onChange={(e) =>
                              setPvBillAllocations((prev) => ({
                                ...prev,
                                [b.id]: {
                                  selected: e.target.checked,
                                  amount: e.target.checked ? String(b.balanceDue) : '',
                                },
                              }))
                            }
                            className="mt-0.5 rounded border-zinc-300 text-blue-600"
                          />
                          <div className="min-w-0">
                            <p className="font-mono font-semibold text-zinc-900 dark:text-white">
                              {b.billNumber} <span className="text-zinc-400 font-normal">({b.vendorInvoiceNo})</span>
                            </p>
                            <p className="text-[11px] text-zinc-500 tabular-nums">
                              Date: {b.billDate} · Total: {formatCurrency(b.netPayable)} · Due: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(b.balanceDue)}</strong>
                            </p>
                          </div>
                        </label>
                        {alloc.selected && (
                          <div className="flex items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                            <input
                              type="number"
                              min="0"
                              max={b.balanceDue}
                              step="0.01"
                              value={alloc.amount}
                              onChange={(e) =>
                                setPvBillAllocations((prev) => ({
                                  ...prev,
                                  [b.id]: { selected: true, amount: e.target.value },
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-blue-300 rounded-md text-right tabular-nums font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPvBillAllocations((prev) => ({
                                  ...prev,
                                  [b.id]: { selected: true, amount: String(b.balanceDue) },
                                }))
                              }
                              className="px-2 py-1.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-bold"
                            >
                              Full
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Single Total Summary */}
            <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">Total Payment Amount</span>
              <span className="text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatCurrency(effectivePvTotal)}
              </span>
            </div>

            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Narration</label>
              <textarea
                rows={2}
                value={pvNarration}
                onChange={(e) => setPvNarration(e.target.value)}
                placeholder="Payment notes / remark..."
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              />
            </div>

            {pvError && (
              <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{pvError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setPvModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
              <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">
                {pvMode === 'Cheque' ? 'Post Payment & Print Cheque' : 'Post Payment Voucher'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View / Print Payment Voucher Slip Modal */}
        {viewVoucher && (
          <Modal
            isOpen={!!viewVoucher}
            onClose={() => setViewVoucher(null)}
            title={`Payment Voucher · ${viewVoucher.voucherNumber}`}
            subtitle={`Date: ${viewVoucher.date} · ${viewVoucher.paymentMode}`}
            maxWidth="2xl"
          >
            <div className="space-y-4 text-xs">
              <div id="pv-print-content" className="po-print-paper space-y-4 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-blue-600">F5 Payment Voucher</p>
                    <h2 className="text-base font-bold text-zinc-900 dark:text-white mt-0.5">{hospitalProfile?.hospitalName || 'Easy Care Hospital'}</h2>
                  </div>
                  <div className="sm:text-right font-mono tabular-nums">
                    <p className="font-bold text-zinc-900 dark:text-white">{viewVoucher.voucherNumber}</p>
                    <p className="text-[11px] text-zinc-500">Date: {viewVoucher.date}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <p><strong>Paid To:</strong> {viewVoucher.vendorName}</p>
                  <p><strong>Mode / Ref:</strong> {viewVoucher.paymentMode} ({viewVoucher.referenceNo})</p>
                </div>
                {viewVoucher.allocations.length > 0 && (
                  <table className="w-full text-left border border-zinc-200 dark:border-zinc-800 border-collapse">
                    <thead className="bg-zinc-100 dark:bg-zinc-900 font-semibold uppercase text-[10px]">
                      <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                        <th className="py-2 px-3">Bill #</th>
                        <th className="py-2 px-3">Supplier Invoice #</th>
                        <th className="py-2 px-3 text-right">Adjusted Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {viewVoucher.allocations.map((a) => (
                        <tr key={a.billId} className="divide-x divide-zinc-200 dark:divide-zinc-800">
                          <td className="py-2 px-3 font-mono font-semibold">{a.billNumber}</td>
                          <td className="py-2 px-3 font-mono">{a.vendorInvoiceNo}</td>
                          <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatCurrency(a.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded border border-blue-200 dark:border-blue-900 flex justify-between items-center font-bold">
                  <span>Total Paid</span>
                  <span className="tabular-nums text-sm">{formatCurrency(viewVoucher.totalAmount)}</span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  <strong>Amount in Words:</strong> {amountToIndianWords(viewVoucher.totalAmount)}
                </p>
                <p className="text-[11px] text-zinc-500"><strong>Narration:</strong> {viewVoucher.narration}</p>
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:justify-between gap-2 text-[11px] text-zinc-500">
                  <span>Prepared By: <strong>{viewVoucher.createdBy}</strong></span>
                  <span>Receiver&apos;s Signature</span>
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button type="button" onClick={() => printDocumentContent('pv-print-content', 'po-print-sheet', 'printing-po')} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium inline-flex items-center justify-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-blue-600" /> Print Voucher
                </button>
                <button type="button" onClick={() => setViewVoucher(null)} className="w-full sm:w-auto px-4 py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md font-medium">Close</button>
              </div>
            </div>
          </Modal>
        )}

        {renderPrintChequeModal()}
      </div>
    );
  }

  // =========================================================
  // RENDER: CHEQUE BOOK REGISTER & ISSUE / PRINT CHEQUE
  // =========================================================
  const filteredCheques = issuedCheques
    .filter((c) => chequeStatusFilter === 'all' || c.status === chequeStatusFilter)
    .filter((c) => {
      const q = searchTerm.trim().toLowerCase();
      return (
        !q ||
        c.chequeNumber.toLowerCase().includes(q) ||
        c.payeeName.toLowerCase().includes(q) ||
        c.bankName.toLowerCase().includes(q) ||
        (c.linkedVoucherNumber || '').toLowerCase().includes(q)
      );
    });

  const totalLeaves = chequeBooks.reduce((s, b) => s + (b.endLeaf - b.startLeaf + 1), 0);
  const totalIssuedAmount = issuedCheques.filter((c) => c.status !== 'cancelled').reduce((s, c) => s + c.amount, 0);

  return (
    <div className="space-y-4 sm:space-y-5 font-sans">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Landmark className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            Cheque Book &amp; Print Cheque
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
            Manage bank cheque books, track leaf usage, issue cheques, and print authentic Indian cheque leaves.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={openAddBook}
            className="w-full sm:w-auto px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <BookOpen className="w-4 h-4 text-blue-600" />
            Add Cheque Book
          </button>
          <button
            type="button"
            onClick={() => openIssueCheque()}
            className="w-full sm:w-auto px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Issue Cheque
          </button>
        </div>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard title="Cheque Books" value={chequeBooks.length} subtitle={`${totalLeaves} total leaves`} icon={BookOpen} color="blue" />
        <StatCard title="Issued Cheques" value={issuedCheques.length} subtitle={`${Math.max(0, totalLeaves - issuedCheques.length)} remaining`} icon={FileCheck2} color="indigo" />
        <StatCard title="Total Cheque Value" value={formatCurrency(totalIssuedAmount)} subtitle="Active issued amount" icon={IndianRupee} color="emerald" />
        <StatCard title="Cancelled / Bounced" value={issuedCheques.filter((c) => c.status === 'cancelled' || c.status === 'bounced').length} subtitle="Voided leaves" icon={Ban} color="rose" />
      </div>

      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setChequeSubTab('issued')}
            className={`px-3.5 py-1.5 rounded-md font-medium ${chequeSubTab === 'issued' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'}`}
          >
            Issued Cheques ({issuedCheques.length})
          </button>
          <button
            type="button"
            onClick={() => setChequeSubTab('books')}
            className={`px-3.5 py-1.5 rounded-md font-medium ${chequeSubTab === 'books' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'}`}
          >
            Cheque Books ({chequeBooks.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
          {chequeSubTab === 'issued' && (
            <select
              value={chequeStatusFilter}
              onChange={(e) => setChequeStatusFilter(e.target.value as 'all' | IssuedChequeStatus)}
              className="px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
            >
              <option value="all">All Status</option>
              <option value="issued">Issued</option>
              <option value="cleared">Cleared</option>
              <option value="bounced">Bounced</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={chequeSubTab === 'issued' ? 'Search cheque #, payee...' : 'Search bank...'}
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
            />
          </div>
        </div>
      </div>

      {chequeSubTab === 'books' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chequeBooks.map((b) => {
            const total = b.endLeaf - b.startLeaf + 1;
            const used = issuedCheques.filter((c) => c.chequeBookId === b.id).length;
            const remaining = Math.max(0, total - used);
            const pct = Math.min(100, Math.round((used / total) * 100));
            return (
              <div key={b.id} className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-zinc-900 dark:text-white">{b.bankName}</p>
                    <p className="text-[11px] text-zinc-500">{b.branchName || 'Main Branch'}</p>
                    <p className="font-mono text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                      A/c: {b.accountNumber} · IFSC: {b.ifscCode}
                    </p>
                  </div>
                  <Badge variant={remaining > 0 && b.isActive ? 'success' : 'neutral'} size="sm">
                    {remaining > 0 && b.isActive ? 'Active' : 'Exhausted'}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-center">
                  <div className="rounded bg-zinc-50 dark:bg-zinc-900 py-1.5">
                    <p className="text-[10px] text-zinc-400 uppercase">Range</p>
                    <p className="font-mono font-semibold">{b.startLeaf}–{b.endLeaf}</p>
                  </div>
                  <div className="rounded bg-blue-50/60 dark:bg-blue-950/30 py-1.5">
                    <p className="text-[10px] text-blue-500 uppercase">Used</p>
                    <p className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">{used} / {total}</p>
                  </div>
                  <div className="rounded bg-emerald-50/60 dark:bg-emerald-950/30 py-1.5">
                    <p className="text-[10px] text-emerald-500 uppercase">Left</p>
                    <p className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{remaining}</p>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={remaining === 0}
                    onClick={() => openIssueCheque(b.id)}
                    className="px-3 py-1.5 rounded-md bg-blue-600 disabled:opacity-40 text-white font-medium text-[11px] inline-flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Issue Leaf
                  </button>
                  <div className="inline-flex items-center gap-1">
                    <button type="button" onClick={() => openEditBook(b)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600" title="Edit Book"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => { setChequeBooks((prev) => prev.filter((item) => item.id !== b.id)); flashToast('Cheque book deleted.'); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500" title="Delete Book"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredCheques.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No issued cheques found.</div>
            ) : (
              filteredCheques.map((c) => (
                <div key={c.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-400">#{c.chequeNumber}</span>
                        <Badge variant={c.status === 'cleared' ? 'success' : c.status === 'issued' ? 'info' : 'danger'} size="sm">{c.status}</Badge>
                      </div>
                      <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1 break-words">{c.payeeName}</p>
                      <p className="text-[11px] text-zinc-500">{c.bankName} · {c.chequeDate}</p>
                    </div>
                    <p className="font-bold text-sm tabular-nums shrink-0">{formatCurrency(c.amount)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button type="button" onClick={() => setPrintCheque(c)} className="px-2.5 py-1.5 rounded-md bg-blue-600 text-white font-medium inline-flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5" /> Print Cheque
                    </button>
                    {c.status === 'issued' && (
                      <>
                        <button type="button" onClick={() => updateChequeStatus(c.id, 'cleared')} className="px-2.5 py-1.5 rounded-md border border-emerald-300 text-emerald-700 text-[11px] font-medium">Mark Cleared</button>
                        <button type="button" onClick={() => updateChequeStatus(c.id, 'cancelled')} className="px-2.5 py-1.5 rounded-md border border-rose-300 text-rose-600 text-[11px] font-medium">Cancel</button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs min-w-[920px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-28">Cheque #</th>
                  <th className="py-3 px-3 w-28">Date</th>
                  <th className="py-3 px-4">Payee Name</th>
                  <th className="py-3 px-3">Bank / A/c</th>
                  <th className="py-3 px-4 text-right w-32">Amount (₹)</th>
                  <th className="py-3 px-3 text-center w-28">Status</th>
                  <th className="py-3 px-3 text-right w-48">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredCheques.length === 0 ? (
                  <tr><td colSpan={8} className="py-12 text-center text-zinc-500">No issued cheques found.</td></tr>
                ) : (
                  filteredCheques.map((c, idx) => (
                    <tr key={c.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700 dark:text-blue-400">#{c.chequeNumber}</td>
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">{c.chequeDate}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900 dark:text-white">{c.payeeName}</p>
                        <p className="text-[11px] text-zinc-500">{c.isAcPayee ? 'A/C Payee Only' : 'Bearer'}{c.linkedVoucherNumber ? ` · ${c.linkedVoucherNumber}` : ''}</p>
                      </td>
                      <td className="py-3 px-3 text-[11px]">{c.bankName}<br /><span className="font-mono text-zinc-400">{c.accountNumber}</span></td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap">{formatCurrency(c.amount)}</td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={c.status === 'cleared' ? 'success' : c.status === 'issued' ? 'info' : 'danger'} size="sm">{c.status}</Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setPrintCheque(c)} className="px-2.5 py-1.5 rounded bg-blue-600 text-white text-[11px] font-medium inline-flex items-center gap-1">
                            <Printer className="w-3.5 h-3.5" /> Print
                          </button>
                          <select
                            aria-label="Update cheque status"
                            value={c.status}
                            onChange={(e) => updateChequeStatus(c.id, e.target.value as IssuedChequeStatus)}
                            className="px-1.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                          >
                            <option value="issued">Issued</option>
                            <option value="cleared">Cleared</option>
                            <option value="bounced">Bounced</option>
                            <option value="cancelled">Cancel</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Cheque Book Modal */}
      <Modal
        isOpen={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={editingBook ? `Update Cheque Book · ${editingBook.bankName}` : 'Add New Cheque Book'}
        subtitle="Configure bank details and sequential cheque leaf numbers."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveBook} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Bank Name *</label>
              <input required value={bookForm.bankName} onChange={(e) => setBookForm({ ...bookForm, bankName: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Branch Name</label>
              <input value={bookForm.branchName} onChange={(e) => setBookForm({ ...bookForm, branchName: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Account Number *</label>
              <input required value={bookForm.accountNumber} onChange={(e) => setBookForm({ ...bookForm, accountNumber: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono" />
            </div>
            <div>
              <label className="block font-semibold mb-1">IFSC Code *</label>
              <input required value={bookForm.ifscCode} onChange={(e) => setBookForm({ ...bookForm, ifscCode: e.target.value.toUpperCase() })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono uppercase" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Start Leaf # *</label>
              <input type="number" required value={bookForm.startLeaf} onChange={(e) => setBookForm({ ...bookForm, startLeaf: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono" />
            </div>
            <div>
              <label className="block font-semibold mb-1">End Leaf # *</label>
              <input type="number" required value={bookForm.endLeaf} onChange={(e) => setBookForm({ ...bookForm, endLeaf: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">MICR Code (9 digits)</label>
              <input maxLength={9} value={bookForm.micrCode} onChange={(e) => setBookForm({ ...bookForm, micrCode: e.target.value })} placeholder="e.g. 560240002" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono" />
            </div>
          </div>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={bookForm.isActive} onChange={(e) => setBookForm({ ...bookForm, isActive: e.target.checked })} className="rounded border-zinc-300 text-blue-600" />
            Active Cheque Book
          </label>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setBookModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
            <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">{editingBook ? 'Update Book' : 'Save Cheque Book'}</button>
          </div>
        </form>
      </Modal>

      {/* Issue Standalone Cheque Modal */}
      <Modal
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title="Issue New Cheque Leaf"
        subtitle="Select cheque book, enter payee & amount, then preview/print the cheque."
        maxWidth="lg"
      >
        <form onSubmit={handleIssueStandaloneCheque} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Cheque Book *</label>
              <select
                required
                value={issueForm.chequeBookId}
                onChange={(e) => {
                  const id = e.target.value;
                  const leaf = getNextAvailableLeaf(id);
                  setIssueForm({ ...issueForm, chequeBookId: id, chequeNumber: leaf ? String(leaf) : '' });
                }}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              >
                {chequeBooks.map((b) => (
                  <option key={b.id} value={b.id}>{b.bankName} ({b.startLeaf}–{b.endLeaf})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Cheque Leaf # *</label>
              <input required value={issueForm.chequeNumber} onChange={(e) => setIssueForm({ ...issueForm, chequeNumber: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono font-bold" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Cheque Date *</label>
              <input type="date" required value={issueForm.chequeDate} onChange={(e) => setIssueForm({ ...issueForm, chequeDate: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Amount (₹) *</label>
              <input type="number" min="0.01" step="0.01" required value={issueForm.amount} onChange={(e) => setIssueForm({ ...issueForm, amount: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-bold" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Payee Name *</label>
              <input required list="supplier-payee-list" value={issueForm.payeeName} onChange={(e) => setIssueForm({ ...issueForm, payeeName: e.target.value })} placeholder="Select or type payee / supplier name" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              <datalist id="supplier-payee-list">
                {vendors.map((v) => <option key={v.id} value={v.name} />)}
              </datalist>
            </div>
          </div>
          {Number(issueForm.amount) > 0 && (
            <p className="text-[11px] bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 px-3 py-2 rounded text-blue-800 dark:text-blue-200">
              <strong>In Words:</strong> {amountToIndianWords(Number(issueForm.amount))}
            </p>
          )}
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={issueForm.isAcPayee} onChange={(e) => setIssueForm({ ...issueForm, isAcPayee: e.target.checked })} className="rounded border-zinc-300 text-blue-600" />
            A/C PAYEE ONLY (Crossed Cheque)
          </label>
          <div>
            <label className="block font-semibold mb-1">Remarks</label>
            <input value={issueForm.remarks} onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value })} placeholder="Purpose / invoice reference" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
          </div>
          {issueError && (
            <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{issueError}</span>
            </div>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setIssueModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
            <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">Issue &amp; Print Cheque</button>
          </div>
        </form>
      </Modal>

      {renderPrintChequeModal()}
    </div>
  );
};
