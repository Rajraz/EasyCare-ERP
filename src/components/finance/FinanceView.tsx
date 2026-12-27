import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Landmark,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  PlusCircle,
  FileSpreadsheet,
  Calendar,
  Filter,
  Search,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  FileText,
  PackageCheck,
  CornerDownLeft,
  UploadCloud,
  RefreshCw,
  Scale,
  Receipt,
  Building2,
  Download,
  Check,
  Sparkles,
  ChevronRight,
  Clock,
  Printer,
  ShieldCheck,
  CreditCard,
  Banknote,
  History,
  FileEdit,
  CheckCircle,
  Eye,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import {
  FinancialTransaction,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  GoodsReceiptNote,
  GrnItem,
  DebitNote,
  DebitNoteItem,
  BankStatementTransaction,
  PurchaseBill,
  PurchaseBillPayment,
  PurchaseBillStatus,
  BillClearanceStatus,
} from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { SearchableSelect } from '../common/SearchableSelect';
import { StatCard } from '../common/StatCard';
import { PurchaseOrderDocument } from '../pharmacy/PurchaseOrderDocument';
import { formatApprovalTimestamp, formatCurrency, formatDate } from '../../lib/utils';
import { DEFAULT_PAYMENT_TERM, PAYMENT_TERMS_OPTIONS } from '../../lib/paymentTerms';
import { printDocumentContent } from '../../lib/print';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';

type FinanceTab =
  | 'process'
  | 'po'
  | 'grn'
  | 'debit_notes'
  | 'payables'
  | 'brs'
  | 'pnl'
  | 'balance_sheet'
  | 'ledger';

interface FinanceViewProps {
  initialTab?: FinanceTab;
  standalone?: boolean;
}

export const FinanceView: React.FC<FinanceViewProps> = ({ initialTab = 'process', standalone = false }) => {
  const {
    transactions,
    addTransaction,
    vendors,
    pharmacyItems,
    purchaseOrders,
    addPurchaseOrder,
    updatePurchaseOrderStatus,
    goodsReceiptNotes,
    addGoodsReceiptNote,
    debitNotes,
    addDebitNote,
    updateDebitNoteStatus,
    purchaseBills,
    addPurchaseBill,
    createPurchaseBillFromGrn,
    recordBillPayment,
    updatePurchaseBill,
    clearPurchaseBill,
    bankAccounts,
    bankStatements,
    uploadBankStatement,
    loadDemoBankStatement,
    reconcileBankTransaction,
    unreconcileBankTransaction,
    runSmartAutoReconciliation,
    getProfitAndLossStatement,
    getBalanceSheetStatement,
    hospitalProfile,
  } = useHospital();

  const { currentUser, currentRole } = useAuth();
  const isAdmin =
    currentRole === 'super_admin' ||
    (currentUser?.username || '').toLowerCase() === 'admin' ||
    (currentUser?.designation || '').toLowerCase().includes('director') ||
    (currentUser?.designation || '').toLowerCase().includes('admin');

  const handleApproveFinancePo = (po: PurchaseOrder) => {
    const approver = currentUser?.fullName || currentUser?.username || 'Admin';
    const approvedAt = formatApprovalTimestamp();
    updatePurchaseOrderStatus(po.id, 'approved', approver, approvedAt);
    if (selectedPoForView?.id === po.id) {
      setSelectedPoForView({ ...po, status: 'approved', approvedBy: approver, approvedAt });
    }
    setAutoReconcileFeedback(`Purchase Order ${po.poNumber} approved by ${approver} at ${approvedAt}.`);
    setTimeout(() => setAutoReconcileFeedback(null), 5000);
  };

  const [activeTab, setActiveTab] = useState<FinanceTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [poStatusFilter, setPoStatusFilter] = useState<string>('all');
  const [poDeptFilter, setPoDeptFilter] = useState<string>('all');
  const [poSupplierFilter, setPoSupplierFilter] = useState<string>('all');
  const [poDateFrom, setPoDateFrom] = useState<string>('');
  const [poDateTo, setPoDateTo] = useState<string>('');
  const [grnQcFilter, setGrnQcFilter] = useState<'all' | 'passed' | 'partial_pass' | 'failed'>('all');
  const [grnSupplierFilter, setGrnSupplierFilter] = useState<string>('all');
  const [grnDateFrom, setGrnDateFrom] = useState<string>('');
  const [grnDateTo, setGrnDateTo] = useState<string>('');
  const [ledgerSubTab, setLedgerSubTab] = useState<'supplier' | 'general'>('supplier');
  const [selectedSupplierLedger, setSelectedSupplierLedger] = useState<string>('all');
  const [brsFilter, setBrsFilter] = useState<'all' | 'reconciled' | 'unmatched'>('all');
  const [payablesFilter, setPayablesFilter] = useState<
    'all' | 'unpaid' | 'partially_paid' | 'paid' | 'pending_clearance' | 'cleared'
  >('all');

  // Modals
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [isNewPoModalOpen, setIsNewPoModalOpen] = useState(false);
  const [isNewGrnModalOpen, setIsNewGrnModalOpen] = useState(false);
  const [isNewDebitNoteModalOpen, setIsNewDebitNoteModalOpen] = useState(false);
  const [isUploadStatementModalOpen, setIsUploadStatementModalOpen] = useState(false);
  const [selectedPoForView, setSelectedPoForView] = useState<PurchaseOrder | null>(null);
  const [selectedGrnForView, setSelectedGrnForView] = useState<GoodsReceiptNote | null>(null);
  const [selectedDebitNoteForView, setSelectedDebitNoteForView] = useState<DebitNote | null>(null);

  // Payables & Payment Modals State
  const [selectedBillForPayment, setSelectedBillForPayment] = useState<PurchaseBill | null>(null);
  const [selectedBillForView, setSelectedBillForView] = useState<PurchaseBill | null>(null);
  const [selectedBillForEdit, setSelectedBillForEdit] = useState<PurchaseBill | null>(null);
  const [billEditForm, setBillEditForm] = useState({
    vendorInvoiceNo: '',
    billDate: '',
    dueDate: '',
    department: 'Central Hospital Pharmacy',
    subtotal: 0,
    taxAmount: 0,
    freightOrAdjustments: 0,
    debitNoteDeduction: 0,
    clearanceStatus: 'cleared' as BillClearanceStatus,
    clearedBy: 'Store In-Charge & Clearance Desk',
    clearanceNotes: '',
    notes: '',
  });
  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    paymentMode: 'Bank Transfer (RTGS/NEFT)' as PurchaseBillPayment['paymentMode'],
    bankAccountId: bankAccounts[0]?.id || '',
    referenceNo: '',
    notes: '',
  });

  // File Upload State for BRS
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [autoReconcileFeedback, setAutoReconcileFeedback] = useState<string | null>(null);

  // 1. Transaction Form State
  const [txForm, setTxForm] = useState({
    type: 'expense' as 'income' | 'expense',
    category: 'Medical Supplies',
    amount: 15000,
    description: '',
    paymentChannel: 'Bank Transfer',
  });

  // 2. Purchase Order Form State
  const [poForm, setPoForm] = useState({
    vendorName: vendors[0]?.name || 'Cipla Healthcare & Lifesciences Ltd',
    vendorContact: vendors[0]?.phone || '+91 98201 44550',
    department: 'Central Hospital Pharmacy',
    expectedDeliveryDate: '05-11-2026',
    paymentTerms: DEFAULT_PAYMENT_TERM,
    notes: '',
  });

  const [poItems, setPoItems] = useState<
    Array<{
      itemName: string;
      category: PurchaseOrderItem['category'];
      quantity: number;
      unit: string;
      unitPrice: number;
      taxRatePercent: number;
    }>
  >([]);

  // Live purchase-order totals shown in the create form
  const poDraftSubtotal = poItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const poDraftTaxTotal = poItems.reduce(
    (acc, item) => acc + (item.quantity * item.unitPrice * item.taxRatePercent) / 100,
    0
  );
  const poDraftNetAmount = poDraftSubtotal + poDraftTaxTotal;

  // 3. GRN Form State
  const [grnForm, setGrnForm] = useState({
    poId: '',
    vendorName: vendors[0]?.name || 'Cipla Healthcare & Lifesciences Ltd',
    invoiceOrChallanNo: 'CH-2026-' + Math.floor(1000 + Math.random() * 9000),
    receiptDate: formatDate(new Date().toISOString()),
    receivedBy: 'Chief Pharmacist Vikram Patel',
    inspectedBy: 'Quality Assurance Pharmacist',
    qcStatus: 'passed' as 'passed' | 'partial_pass' | 'failed',
    stockUpdated: true,
    autoDebitNote: true,
    autoInwardBill: true,
    notes: 'Inward verification completed at Receiving Bay.',
  });

  const [grnItems, setGrnItems] = useState<
    Array<{
      itemName: string;
      orderedQty: number;
      receivedQty: number;
      acceptedQty: number;
      rejectedQty: number;
      rejectionReason: string;
      unit: string;
      unitPrice: number;
      batchNumber: string;
      expiryDate: string;
    }>
  >([
    {
      itemName: 'Meropenem 1g IV Injection Vials',
      orderedQty: 100,
      receivedQty: 100,
      acceptedQty: 90,
      rejectedQty: 10,
      rejectionReason: 'Damaged packaging seal in vial box',
      unit: 'Vials',
      unitPrice: 850,
      batchNumber: 'MER-BATCH-26',
      expiryDate: '12-2028',
    },
  ]);

  // 4. Debit Note Form State
  const [dnForm, setDnForm] = useState({
    vendorName: vendors[0]?.name || 'Cipla Healthcare & Lifesciences Ltd',
    billId: '',
    grnNumber: '',
    vendorInvoiceRef: '',
    issueDate: formatDate(new Date().toISOString()),
    reason: 'Defective / Damaged units returned to supplier',
    itemName: pharmacyItems[0]?.name || 'Meropenem 1g IV Injection Vials',
    rejectedQty: 1,
    unitPrice: pharmacyItems[0]?.unitPrice || 850,
    taxPercent: 12,
    notes: 'Debit Note adjustment against pending vendor balance.',
  });

  // Calculate live Financial Statements
  const pnlData = useMemo(() => getProfitAndLossStatement(), [
    getProfitAndLossStatement,
    transactions,
    goodsReceiptNotes,
    debitNotes,
    purchaseBills,
  ]);

  const balanceSheetData = useMemo(() => getBalanceSheetStatement(), [
    getBalanceSheetStatement,
    transactions,
    goodsReceiptNotes,
    debitNotes,
    purchaseBills,
    bankAccounts,
  ]);

  // Bank Reconciliation stats
  const activeBank = bankAccounts[0];
  const matchedBankTransactionsCount = bankStatements.filter((s) => s.isMatched).length;
  const unmatchedBankTransactionsCount = bankStatements.filter((s) => !s.isMatched).length;
  const brsReconciledPercentage = bankStatements.length
    ? Math.round((matchedBankTransactionsCount / bankStatements.length) * 100)
    : 100;

  // Payables stats
  const totalAccountsPayableDue = purchaseBills.reduce((acc, b) => acc + b.balanceDue, 0);
  const totalVendorPaid = purchaseBills.reduce((acc, b) => acc + b.paidAmount, 0);
  const totalDebitNotesDeducted = purchaseBills.reduce((acc, b) => acc + b.debitNoteDeduction, 0);
  const pendingBillsCount = purchaseBills.filter((b) => b.balanceDue > 0).length;

  // --- Handlers ---
  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const refCode = `TX-${txForm.type === 'income' ? 'REV' : 'EXP'}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    addTransaction({
      ref: refCode,
      date: formatDate(new Date().toISOString()),
      type: txForm.type,
      category: txForm.category,
      amount: Number(txForm.amount),
      description: txForm.description || 'Hospital Operational Transaction',
      paymentChannel: txForm.paymentChannel,
    });

    setIsNewTxModalOpen(false);
    setTxForm({
      type: 'expense',
      category: 'Medical Supplies',
      amount: 15000,
      description: '',
      paymentChannel: 'Bank Transfer',
    });
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (poItems.length === 0 || poItems.some((item) => !item.itemName.trim())) {
      alert('Please add and select at least one order line item.');
      return;
    }
    const generatedPoNumber = `PO-2026-${Math.floor(100 + Math.random() * 900)}`;

    const formattedItems: PurchaseOrderItem[] = poItems.map((item, idx) => {
      const lineSubtotal = item.quantity * item.unitPrice;
      const taxAmount = (lineSubtotal * item.taxRatePercent) / 100;
      return {
        id: `poi-${Date.now()}-${idx}`,
        itemName: item.itemName,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        taxRatePercent: item.taxRatePercent,
        taxAmount,
        totalPrice: lineSubtotal + taxAmount,
      };
    });

    const subtotal = formattedItems.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
    const taxTotal = formattedItems.reduce((acc, i) => acc + i.taxAmount, 0);
    const grandTotal = subtotal + taxTotal;

    addPurchaseOrder({
      poNumber: generatedPoNumber,
      vendorName: poForm.vendorName,
      vendorContact: poForm.vendorContact,
      orderDate: formatDate(new Date().toISOString()),
      expectedDeliveryDate: poForm.expectedDeliveryDate,
      department: poForm.department,
      items: formattedItems,
      subtotal,
      taxTotal,
      discountTotal: 0,
      grandTotal,
      paymentTerms: poForm.paymentTerms,
      notes: poForm.notes,
      status: 'approved',
      createdBy: 'Store In-Charge & Procurement Officer',
      approvedBy: 'Medical Superintendent',
    });

    setPoItems([]);
    setIsNewPoModalOpen(false);
    setActiveTab('po');
  };

  const handleCreateGrn = (e: React.FormEvent) => {
    e.preventDefault();
    const generatedGrnNumber = `GRN-2026-${Math.floor(100 + Math.random() * 900)}`;

    const formattedGrnItems: GrnItem[] = grnItems.map((item, idx) => {
      const acceptedAmount = item.acceptedQty * item.unitPrice;
      const rejectedAmount = item.rejectedQty * item.unitPrice;
      return {
        id: `grni-${Date.now()}-${idx}`,
        itemName: item.itemName,
        orderedQty: Number(item.orderedQty),
        receivedQty: Number(item.receivedQty),
        acceptedQty: Number(item.acceptedQty),
        rejectedQty: Number(item.rejectedQty),
        rejectionReason: item.rejectionReason,
        unit: item.unit,
        unitPrice: Number(item.unitPrice),
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        acceptedAmount,
        rejectedAmount,
      };
    });

    const totalAcceptedAmount = formattedGrnItems.reduce((acc, i) => acc + i.acceptedAmount, 0);
    const totalRejectedAmount = formattedGrnItems.reduce((acc, i) => acc + i.rejectedAmount, 0);

    const grnStatus =
      totalRejectedAmount > 0
        ? totalAcceptedAmount > 0
          ? 'partial_rejection'
          : 'rejected'
        : 'inspected_accepted';

    const res = addGoodsReceiptNote(
      {
        grnNumber: generatedGrnNumber,
        poId: grnForm.poId || undefined,
        poNumber: grnForm.poId
          ? purchaseOrders.find((p) => p.id === grnForm.poId)?.poNumber
          : undefined,
        vendorName: grnForm.vendorName,
        invoiceOrChallanNo: grnForm.invoiceOrChallanNo,
        receiptDate: grnForm.receiptDate,
        receivedBy: grnForm.receivedBy,
        inspectedBy: grnForm.inspectedBy,
        qcStatus: grnForm.qcStatus,
        items: formattedGrnItems,
        totalAcceptedAmount,
        totalRejectedAmount,
        status: grnStatus,
        hasDebitNoteGenerated: false,
        stockUpdated: grnForm.stockUpdated,
        notes: grnForm.notes,
      },
      {
        autoDebitNote: grnForm.autoDebitNote,
        autoInwardBill: grnForm.autoInwardBill,
      }
    );

    setIsNewGrnModalOpen(false);
    setActiveTab(grnForm.autoInwardBill ? 'payables' : 'grn');

    setAutoReconcileFeedback(
      `GRN ${generatedGrnNumber} successfully inwarded! Pharmacy stock updated.${
        res.debitNote ? ` Debit Note ${res.debitNote.debitNoteNumber} generated.` : ''
      }${
        res.purchaseBill ? ` Inward Bill ${res.purchaseBill.billNumber} created & cleared for payment.` : ''
      }`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 6000);
  };

  const handleOpenEditBillModal = (bill: PurchaseBill) => {
    setSelectedBillForEdit(bill);
    setBillEditForm({
      vendorInvoiceNo: bill.vendorInvoiceNo,
      billDate: bill.billDate,
      dueDate: bill.dueDate,
      department: bill.department || 'Central Hospital Pharmacy',
      subtotal: bill.subtotal,
      taxAmount: bill.taxAmount,
      freightOrAdjustments: bill.freightOrAdjustments || 0,
      debitNoteDeduction: bill.debitNoteDeduction || 0,
      clearanceStatus: bill.clearanceStatus || 'cleared',
      clearedBy: bill.clearedBy || 'Store In-Charge & Clearance Desk',
      clearanceNotes:
        bill.clearanceNotes ||
        'Verified 3-way match: PO rates vs GRN accepted count and vendor invoice.',
      notes: bill.notes || '',
    });
  };

  const handleInwardBillFromGrn = (grn: GoodsReceiptNote) => {
    try {
      const newBill = createPurchaseBillFromGrn(grn.id);
      setAutoReconcileFeedback(
        `Inward Purchase Bill ${newBill.billNumber} created from GRN ${grn.grnNumber}! Opening Clearance & Update inspector.`
      );
      setTimeout(() => setAutoReconcileFeedback(null), 5000);
      setActiveTab('payables');
      handleOpenEditBillModal(newBill);
    } catch (err: any) {
      alert(err?.message || 'Could not inward purchase bill');
    }
  };

  const handleSaveBillEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillForEdit) return;

    const subtotal = Math.max(0, Number(billEditForm.subtotal) || 0);
    const taxAmount = Math.max(0, Number(billEditForm.taxAmount) || 0);
    const grossAmount = subtotal + taxAmount;
    const freightOrAdjustments = Number(billEditForm.freightOrAdjustments) || 0;
    const debitNoteDeduction = Math.max(0, Number(billEditForm.debitNoteDeduction) || 0);
    const netPayable = Math.max(0, grossAmount + freightOrAdjustments - debitNoteDeduction);
    const balanceDue = Math.max(0, netPayable - selectedBillForEdit.paidAmount);

    const updated = updatePurchaseBill(selectedBillForEdit.id, {
      vendorInvoiceNo: billEditForm.vendorInvoiceNo,
      billDate: billEditForm.billDate,
      dueDate: billEditForm.dueDate,
      department: billEditForm.department,
      subtotal,
      taxAmount,
      grossAmount,
      freightOrAdjustments,
      debitNoteDeduction,
      netPayable,
      balanceDue,
      clearanceStatus: billEditForm.clearanceStatus,
      clearedBy: billEditForm.clearedBy,
      clearedAt:
        billEditForm.clearanceStatus === 'cleared'
          ? selectedBillForEdit.clearedAt || formatDate(new Date().toISOString())
          : undefined,
      clearanceNotes: billEditForm.clearanceNotes,
      notes: billEditForm.notes,
    });

    setSelectedBillForEdit(null);
    setAutoReconcileFeedback(
      `Purchase Bill ${updated.billNumber} successfully updated! Clearance Status: ${updated.clearanceStatus.replace('_', ' ').toUpperCase()}.`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 5000);
  };

  const handleQuickClearBill = (bill: PurchaseBill) => {
    const cleared = clearPurchaseBill(
      bill.id,
      'Store In-Charge & Clearance Desk',
      'Quick 3-way match clearance approved for payment disbursement'
    );
    setAutoReconcileFeedback(
      `Purchase Bill ${cleared.billNumber} cleared & verified for payment disbursement!`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 5000);
  };

  const handleOpenPaymentModal = (bill: PurchaseBill) => {
    setSelectedBillForPayment(bill);
    setPaymentForm({
      amount: bill.balanceDue,
      paymentMode: 'Bank Transfer (RTGS/NEFT)',
      bankAccountId: bankAccounts[0]?.id || '',
      referenceNo: `RTGS-${Math.floor(100000 + Math.random() * 900000)}`,
      notes: `Settlement payment for bill ${bill.billNumber}`,
    });
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillForPayment) return;

    if (paymentForm.amount <= 0 || paymentForm.amount > selectedBillForPayment.balanceDue) {
      alert(`Payment amount must be between ₹1 and ₹${selectedBillForPayment.balanceDue.toLocaleString()}`);
      return;
    }

    const { updatedBill, payment } = recordBillPayment(selectedBillForPayment.id, {
      amount: paymentForm.amount,
      paymentMode: paymentForm.paymentMode,
      bankAccountId: paymentForm.bankAccountId,
      referenceNo: paymentForm.referenceNo || `UTR-${Date.now()}`,
      notes: paymentForm.notes,
    });

    setSelectedBillForPayment(null);
    setAutoReconcileFeedback(
      `Payment of ₹${payment.amount.toLocaleString()} successfully recorded against Bill ${updatedBill.billNumber}! UTR: ${payment.referenceNo}. Treasury bank balance updated & matched in BRS.`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 6000);
  };

  const handleCreateDebitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const generatedDnNumber = `DN-2026-${Math.floor(100 + Math.random() * 900)}`;
    const lineSubtotal = dnForm.rejectedQty * dnForm.unitPrice;
    const taxAmount = (lineSubtotal * dnForm.taxPercent) / 100;
    const totalAmount = lineSubtotal + taxAmount;

    const items: DebitNoteItem[] = [
      {
        id: `dni-${Date.now()}`,
        itemName: dnForm.itemName,
        rejectedQty: Number(dnForm.rejectedQty),
        unitPrice: Number(dnForm.unitPrice),
        reason: dnForm.reason,
        taxPercent: Number(dnForm.taxPercent),
        totalAmount,
      },
    ];

    const createdDn = addDebitNote(
      {
        debitNoteNumber: generatedDnNumber,
        vendorName: dnForm.vendorName,
        grnNumber: dnForm.grnNumber || undefined,
        vendorInvoiceRef: dnForm.vendorInvoiceRef || undefined,
        issueDate: dnForm.issueDate,
        reason: dnForm.reason,
        items,
        subtotal: lineSubtotal,
        taxAmount,
        totalAmount,
        status: 'adjusted',
        createdBy: 'Finance & Accounts Officer',
        notes: dnForm.notes,
      },
      {
        reverseInventory: true,
        adjustBill: true,
        billId: dnForm.billId || undefined,
      }
    );

    const matchedInv = pharmacyItems.find(
      (p) =>
        (p.name || '').toLowerCase().trim() === (dnForm.itemName || '').toLowerCase().trim()
    );
    const invMsg = matchedInv
      ? ` Inventory reversed: ${dnForm.itemName} (-${dnForm.rejectedQty} units).`
      : '';
    const billMsg =
      createdDn.status === 'adjusted' && createdDn.adjustedAgainstBill
        ? ` Linked bill ${createdDn.adjustedAgainstBill} adjusted.`
        : ' Vendor ledger credited (no matching open bill found).';

    setAutoReconcileFeedback(
      `Debit Note ${createdDn.debitNoteNumber} (${formatCurrency(totalAmount)}) issued!${billMsg}${invMsg}`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 7000);

    setIsNewDebitNoteModalOpen(false);
    setActiveTab('debit_notes');
  };

  const handleFileUploadSimulate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    setIsUploading(true);

    setTimeout(() => {
      uploadBankStatement([
        {
          date: formatDate(new Date().toISOString()),
          description: `Direct RTGS Inward - TPA Health Insurance Reimbursement (${file.name})`,
          referenceNo: `STMT-UPLOAD-${Math.floor(1000 + Math.random() * 9000)}`,
          withdrawal: 0,
          deposit: 225000,
          balance: (activeBank?.currentStatementBalance || 4800000) + 225000,
          isMatched: false,
          reconciliationStatus: 'unmatched',
        },
        {
          date: formatDate(new Date().toISOString()),
          description: `Medical Equipment AMC Maintenance Cheque Clearance - GE Healthcare`,
          referenceNo: `CHQ-CLR-${Math.floor(1000 + Math.random() * 9000)}`,
          withdrawal: 45000,
          deposit: 0,
          balance: (activeBank?.currentStatementBalance || 4800000) + 180000,
          isMatched: false,
          reconciliationStatus: 'unmatched',
        },
      ]);
      setIsUploading(false);
      setIsUploadStatementModalOpen(false);
      setAutoReconcileFeedback(`Successfully processed statement: "${file.name}". 2 new entries ingested.`);
      setTimeout(() => setAutoReconcileFeedback(null), 5000);
    }, 800);
  };

  const handleAutoReconcileClick = () => {
    const res = runSmartAutoReconciliation();
    setAutoReconcileFeedback(
      `Smart Reconciliation Complete: ${res.matchedCount} transactions matched and reconciled with general ledger!`
    );
    setTimeout(() => setAutoReconcileFeedback(null), 5000);
  };

  // General Ledger Calculations
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const financialTrend = [
    { month: 'May', income: 720000, expense: 640000 },
    { month: 'Jun', income: 780000, expense: 690000 },
    { month: 'Jul', income: 820000, expense: 710000 },
    { month: 'Aug', income: 790000, expense: 730000 },
    { month: 'Sep', income: 860000, expense: 760000 },
    { month: 'Oct (Current)', income: totalIncome, expense: totalExpenses },
  ];

  const filteredTransactions = transactions.filter((t) => {
    const matchesType = typeFilter === 'all' || t.type === typeFilter;
    const matchesSearch =
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.ref.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesSearch;
  });

  const poDepartments = useMemo(
    () => Array.from(new Set(purchaseOrders.map((p) => p.department).filter(Boolean))).sort(),
    [purchaseOrders]
  );
  const poSuppliers = useMemo(
    () => Array.from(new Set(purchaseOrders.map((p) => p.vendorName).filter(Boolean))).sort(),
    [purchaseOrders]
  );
  const grnSuppliers = useMemo(
    () => Array.from(new Set(goodsReceiptNotes.map((g) => g.vendorName).filter(Boolean))).sort(),
    [goodsReceiptNotes]
  );

  const toComparableIsoDate = (raw?: string): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    const datePart = trimmed.split(' ')[0];
    const parts = datePart.split('-');
    if (parts.length !== 3) return '';
    if (parts[0].length === 4) {
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    if (parts[2].length === 4) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return '';
  };

  const matchesDateRange = (rawDate: string | undefined, fromDate: string, toDate: string): boolean => {
    if (!fromDate && !toDate) return true;
    const iso = toComparableIsoDate(rawDate);
    if (!iso) return false;
    if (fromDate && iso < fromDate) return false;
    if (toDate && iso > toDate) return false;
    return true;
  };

  const filteredPurchaseOrders = purchaseOrders.filter((po) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesStatus = poStatusFilter === 'all' || po.status === poStatusFilter;
    const matchesDept = poDeptFilter === 'all' || po.department === poDeptFilter;
    const matchesSupplier = poSupplierFilter === 'all' || po.vendorName === poSupplierFilter;
    const matchesDate = matchesDateRange(po.orderDate, poDateFrom, poDateTo);
    const matchesSearch =
      !q ||
      (po.poNumber || '').toLowerCase().includes(q) ||
      (po.vendorName || '').toLowerCase().includes(q) ||
      (po.department || '').toLowerCase().includes(q);
    return matchesStatus && matchesDept && matchesSupplier && matchesDate && matchesSearch;
  });

  const filteredGoodsReceiptNotes = goodsReceiptNotes.filter((grn) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesQc = grnQcFilter === 'all' || grn.qcStatus === grnQcFilter;
    const matchesSupplier = grnSupplierFilter === 'all' || grn.vendorName === grnSupplierFilter;
    const matchesDate = matchesDateRange(grn.receiptDate, grnDateFrom, grnDateTo);
    const matchesSearch =
      !q ||
      (grn.grnNumber || '').toLowerCase().includes(q) ||
      (grn.poNumber || '').toLowerCase().includes(q) ||
      (grn.vendorName || '').toLowerCase().includes(q) ||
      (grn.invoiceOrChallanNo || '').toLowerCase().includes(q);
    return matchesQc && matchesSupplier && matchesDate && matchesSearch;
  });

  const supplierLedgerSummary = useMemo(() => {
    const map = new Map<
      string,
      { vendorName: string; billCount: number; totalBilled: number; totalPaid: number; balanceDue: number; lastDate: string }
    >();
    purchaseBills.forEach((b) => {
      const existing = map.get(b.vendorName);
      if (existing) {
        existing.billCount += 1;
        existing.totalBilled += b.netPayable || 0;
        existing.totalPaid += b.paidAmount || 0;
        existing.balanceDue += b.balanceDue || 0;
        existing.lastDate = b.billDate || existing.lastDate;
      } else {
        map.set(b.vendorName, {
          vendorName: b.vendorName,
          billCount: 1,
          totalBilled: b.netPayable || 0,
          totalPaid: b.paidAmount || 0,
          balanceDue: b.balanceDue || 0,
          lastDate: b.billDate || '',
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.balanceDue - a.balanceDue);
  }, [purchaseBills]);

  const filteredSupplierLedgerBills = purchaseBills.filter((b) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSupplier =
      selectedSupplierLedger === 'all' || b.vendorName === selectedSupplierLedger;
    const matchesSearch =
      !q ||
      (b.vendorName || '').toLowerCase().includes(q) ||
      (b.billNumber || '').toLowerCase().includes(q) ||
      (b.vendorInvoiceNo || '').toLowerCase().includes(q) ||
      (b.poNumber || '').toLowerCase().includes(q) ||
      (b.grnNumber || '').toLowerCase().includes(q);
    return matchesSupplier && matchesSearch;
  });

  const filteredPurchaseBills = purchaseBills.filter((bill) => {
    const matchesStatus =
      payablesFilter === 'all' ||
      (payablesFilter === 'cleared' && bill.clearanceStatus === 'cleared') ||
      (payablesFilter === 'pending_clearance' && bill.clearanceStatus === 'pending_clearance') ||
      bill.status === payablesFilter;
    const matchesSearch =
      bill.billNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bill.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bill.vendorInvoiceNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (bill.grnNumber && bill.grnNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (bill.poNumber && bill.poNumber.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  // Single Supplier Accounting Statement (Opening Bal, Debit, Credit, Closing Bal)
  const singleSupplierStatement = useMemo(() => {
    if (selectedSupplierLedger === 'all') {
      return {
        openingBalance: 0,
        totalDebit: 0,
        totalCredit: 0,
        closingBalance: 0,
        entries: [] as Array<{
          id: string;
          date: string;
          sortOrder: number;
          particulars: string;
          refSubtext: string;
          type: 'Purchase Bill' | 'Debit Note' | 'Payment' | 'DN Adjustment';
          debit: number;
          credit: number;
          closingBal: number;
        }>,
      };
    }

    const vendorBills = purchaseBills.filter((b) => b.vendorName === selectedSupplierLedger);
    const vendorDebitNotes = debitNotes.filter((dn) => dn.vendorName === selectedSupplierLedger);

    type RawEntry = {
      id: string;
      date: string;
      sortOrder: number;
      particulars: string;
      refSubtext: string;
      type: 'Purchase Bill' | 'Debit Note' | 'Payment' | 'DN Adjustment';
      debit: number;
      credit: number;
    };

    const rawEntries: RawEntry[] = [];

    // 1. Purchase Bills -> Credit (increases payable balance)
    vendorBills.forEach((b) => {
      const creditAmount = (b.grossAmount || 0) + (b.freightOrAdjustments || 0);
      rawEntries.push({
        id: `bill-${b.id}`,
        date: b.billDate,
        sortOrder: 1,
        particulars: `Bill ${b.billNumber}`,
        refSubtext: [b.vendorInvoiceNo && `Inv: ${b.vendorInvoiceNo}`, b.poNumber, b.grnNumber]
          .filter(Boolean)
          .join(' · '),
        type: 'Purchase Bill',
        debit: 0,
        credit: creditAmount,
      });

      // 3. Bill Payments -> Debit (reduces payable balance)
      (b.payments || []).forEach((pay) => {
        rawEntries.push({
          id: `pay-${b.id}-${pay.id}`,
          date: pay.paymentDate,
          sortOrder: 3,
          particulars: `Payment ${pay.paymentNumber}`,
          refSubtext: `${pay.paymentMode} · ${pay.referenceNo} (${b.billNumber})`,
          type: 'Payment',
          debit: pay.amount || 0,
          credit: 0,
        });
      });
    });

    // 2. Debit Notes -> Debit (reduces payable balance)
    vendorDebitNotes.forEach((dn) => {
      rawEntries.push({
        id: `dn-${dn.id}`,
        date: dn.issueDate,
        sortOrder: 2,
        particulars: `Debit Note ${dn.debitNoteNumber}`,
        refSubtext: [
          dn.adjustedAgainstBill && `Against: ${dn.adjustedAgainstBill}`,
          dn.grnNumber,
          dn.reason,
        ]
          .filter(Boolean)
          .join(' · '),
        type: 'Debit Note',
        debit: dn.totalAmount || 0,
        credit: 0,
      });
    });

    // Reconcile any manual bill debitNoteDeduction not already represented by a DebitNote record
    const coveredByDnRecords = vendorDebitNotes.reduce((sum, dn) => sum + (dn.totalAmount || 0), 0);
    const totalBillDeductions = vendorBills.reduce((sum, b) => sum + (b.debitNoteDeduction || 0), 0);
    const uncoveredDeduction = totalBillDeductions - coveredByDnRecords;
    if (uncoveredDeduction > 0.5) {
      rawEntries.push({
        id: `dn-adj-manual`,
        date: vendorBills[0]?.billDate || formatDate(new Date().toISOString()),
        sortOrder: 2,
        particulars: 'Debit Note / Manual Bill Adjustment',
        refSubtext: 'Additional bill deduction applied to payable ledger',
        type: 'DN Adjustment',
        debit: uncoveredDeduction,
        credit: 0,
      });
    }

    // Sort chronologically ascending (Bill -> Debit Note -> Payment on same day)
    rawEntries.sort((a, b) => {
      const da = toComparableIsoDate(a.date);
      const db = toComparableIsoDate(b.date);
      if (da !== db) return da.localeCompare(db);
      return a.sortOrder - b.sortOrder;
    });

    const vendorObj = vendors.find((v) => v.name === selectedSupplierLedger);
    const openingRaw = Math.max(0, Number(vendorObj?.openingBalance) || 0);
    const openingBalance = vendorObj?.openingBalanceType === 'Dr' ? -openingRaw : openingRaw;
    let running = openingBalance;
    let totalDebit = 0;
    let totalCredit = 0;

    const entries = rawEntries.map((entry) => {
      totalDebit += entry.debit;
      totalCredit += entry.credit;
      running = running + entry.credit - entry.debit;
      return {
        ...entry,
        closingBal: running,
      };
    });

    return {
      openingBalance,
      totalDebit,
      totalCredit,
      closingBalance: running,
      entries,
    };
  }, [selectedSupplierLedger, purchaseBills, debitNotes, vendors]);

  const filteredSingleSupplierEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return singleSupplierStatement.entries;
    return singleSupplierStatement.entries.filter(
      (e) =>
        e.particulars.toLowerCase().includes(q) ||
        e.refSubtext.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q) ||
        e.date.toLowerCase().includes(q)
    );
  }, [singleSupplierStatement.entries, searchTerm]);

  // Bank Statement Accounting Ledger (Opening Bal, Debit, Credit, Closing Bal)
  const bankStatementLedger = useMemo(() => {
    const indexed = bankStatements.map((stmt, idx) => ({ stmt, idx }));
    // Sort chronologically ascending (oldest first). For same date, reverse seed index (newest-first source).
    indexed.sort((a, b) => {
      const da = toComparableIsoDate(a.stmt.date);
      const db = toComparableIsoDate(b.stmt.date);
      if (da !== db) return da.localeCompare(db);
      return b.idx - a.idx;
    });

    const allTotalDebit = indexed.reduce((sum, x) => sum + (x.stmt.withdrawal || 0), 0);
    const allTotalCredit = indexed.reduce((sum, x) => sum + (x.stmt.deposit || 0), 0);
    const statementClosingBalance = activeBank?.currentStatementBalance ?? 4892450;
    const openingBalance = statementClosingBalance - (allTotalCredit - allTotalDebit);

    let running = openingBalance;
    const allWithBalance = indexed.map(({ stmt }) => {
      running = running + (stmt.deposit || 0) - (stmt.withdrawal || 0);
      return {
        ...stmt,
        closingBal: running,
      };
    });

    const q = searchTerm.trim().toLowerCase();
    const rows = allWithBalance.filter((stmt) => {
      const matchesStatus =
        brsFilter === 'all' ||
        (brsFilter === 'reconciled' && stmt.isMatched) ||
        (brsFilter === 'unmatched' && !stmt.isMatched);
      const matchesSearch =
        !q ||
        stmt.description.toLowerCase().includes(q) ||
        stmt.referenceNo.toLowerCase().includes(q) ||
        (stmt.matchedLedgerRef || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

    const filteredTotalDebit = rows.reduce((sum, r) => sum + (r.withdrawal || 0), 0);
    const filteredTotalCredit = rows.reduce((sum, r) => sum + (r.deposit || 0), 0);

    return {
      openingBalance,
      totalDebit: filteredTotalDebit,
      totalCredit: filteredTotalCredit,
      allTotalDebit,
      allTotalCredit,
      closingBalance: statementClosingBalance,
      rows,
      isFiltered: brsFilter !== 'all' || q.length > 0,
    };
  }, [bankStatements, activeBank, brsFilter, searchTerm]);

  // Dedicated full page: Create New Purchase Order
  if (isNewPoModalOpen) {
    return (
      <div className="space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setIsNewPoModalOpen(false)}
              aria-label="Back to Purchase Orders"
              className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                New Purchase Order
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                Issue a purchase order for hospital pharmacy, surgical kits, or diagnostic reagents.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsNewPoModalOpen(false)}
            className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Back to Purchase Orders
          </button>
        </div>

        <form onSubmit={handleCreatePo} className="space-y-6">
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                Supplier &amp; Order Details
              </h2>
            </div>
            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Vendor / Supplier <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  value={poForm.vendorName}
                  onChange={(name) => {
                    const ven = vendors.find((v) => v.name === name);
                    setPoForm((prev) => ({
                      ...prev,
                      vendorName: name,
                      vendorContact: ven?.phone || '',
                    }));
                  }}
                  placeholder="Select vendor..."
                  searchPlaceholder="Search vendor..."
                  options={vendors.map((v) => ({
                    value: v.name,
                    label: v.name,
                    sublabel: v.category,
                  }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Target Department <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  value={poForm.department}
                  onChange={(dept) => setPoForm((prev) => ({ ...prev, department: dept }))}
                  placeholder="Select department..."
                  searchPlaceholder="Search department..."
                  options={[
                    'Central Hospital Pharmacy',
                    'OT & Surgical Consumables Store',
                    'Pathology & Diagnostic Laboratory',
                    'ICU & Emergency Drug Store',
                  ].map((d) => ({ value: d, label: d }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Expected Delivery Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={poForm.expectedDeliveryDate}
                  onChange={(e) => setPoForm((prev) => ({ ...prev, expectedDeliveryDate: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label htmlFor="finance-po-page-payment-terms" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Payment Terms <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  id="finance-po-page-payment-terms"
                  value={poForm.paymentTerms}
                  onChange={(term) => setPoForm((prev) => ({ ...prev, paymentTerms: term }))}
                  placeholder="Select payment terms..."
                  searchPlaceholder="Search terms..."
                  options={PAYMENT_TERMS_OPTIONS.map((term) => ({ value: term, label: term }))}
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                Order Line Items ({poItems.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setPoItems((prev) => [
                    ...prev,
                    {
                      itemName: '',
                      category: 'Pharmaceuticals',
                      quantity: 1,
                      unit: 'Units',
                      unitPrice: 0,
                      taxRatePercent: 5,
                    },
                  ])
                }
                className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200"
              >
                <PlusCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Add Item
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-3">
              {poItems.length === 0 ? (
                <div className="py-10 text-center rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/30">
                  <PackageCheck className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Click <strong>Add Item</strong> to select order line items.
                  </p>
                </div>
              ) : (
                poItems.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Select Item #{index + 1} <span className="text-rose-500">*</span>
                    </label>
                    <SearchableSelect
                      value={item.itemName}
                      onChange={(selectedName) => {
                        const med = pharmacyItems.find((m) => m.name === selectedName);
                        const updated = [...poItems];
                        updated[index] = {
                          ...updated[index],
                          itemName: selectedName,
                          unitPrice: med ? med.unitPrice : updated[index].unitPrice,
                        };
                        setPoItems(updated);
                      }}
                      placeholder="Select item..."
                      searchPlaceholder="Search item or medicine..."
                      buttonClassName="py-2 text-xs"
                      options={pharmacyItems.map((m) => ({
                        value: m.name,
                        label: `${m.name}${m.dose ? ` (${m.dose})` : m.dosageForm ? ` (${m.dosageForm})` : ''}`,
                        sublabel: [
                          m.genericName,
                          m.dose ? `Dose: ${m.dose}` : '',
                          m.dosageForm || '',
                          m.hsnCode ? `HSN: ${m.hsnCode}` : '',
                          `Stock: ${m.stockQuantity}`,
                          formatCurrency(m.unitPrice),
                        ].filter(Boolean).join(' · '),
                      }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Qty
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={item.quantity}
                      onChange={(e) => {
                        const updated = [...poItems];
                        updated[index].quantity = Number(e.target.value);
                        setPoItems(updated);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Rate (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={item.unitPrice}
                      onChange={(e) => {
                        const updated = [...poItems];
                        updated[index].unitPrice = Number(e.target.value);
                        setPoItems(updated);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2 text-right">
                    <span className="block text-[11px] text-zinc-500 mb-1">Total</span>
                    <span className="inline-block py-2 text-xs font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {formatCurrency(item.quantity * item.unitPrice * (1 + item.taxRatePercent / 100))}
                    </span>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setPoItems(poItems.filter((_, i) => i !== index))}
                      className="px-2 py-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded font-bold"
                      aria-label="Remove item"
                    >
                      &times;
                    </button>
                  </div>
                </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:w-80 space-y-2 text-xs">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Subtotal (Taxable Value)</span>
                <span className="font-medium text-zinc-900 dark:text-white tabular-nums">{formatCurrency(poDraftSubtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Total GST</span>
                <span className="font-medium text-zinc-900 dark:text-white tabular-nums">{formatCurrency(poDraftTaxTotal)}</span>
              </div>
              <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between font-semibold">
                <span className="text-blue-900 dark:text-blue-200 uppercase tracking-wide">Total Net Amount</span>
                <span className="text-blue-700 dark:text-blue-300 tabular-nums text-base">{formatCurrency(poDraftNetAmount)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsNewPoModalOpen(false)}
                className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={poItems.length === 0 || poItems.some((item) => !item.itemName.trim())}
                className="px-5 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-opacity inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Authorize &amp; Issue PO
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // Dedicated full page: Inward New GRN
  if (isNewGrnModalOpen) {
    return (
      <div className="space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setIsNewGrnModalOpen(false)}
              aria-label="Back to All GRN"
              className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                Inward Goods Receipt Note (GRN)
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                Verify delivery against PO, inspect ordered vs accepted/rejected quantities, and sync inventory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsNewGrnModalOpen(false)}
            className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Back to All GRN
          </button>
        </div>

        <form onSubmit={handleCreateGrn} className="space-y-6">
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                Supplier &amp; Receipt Details
              </h2>
            </div>
            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Supplier <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  value={grnForm.vendorName}
                  onChange={(name) => setGrnForm((prev) => ({ ...prev, vendorName: name }))}
                  placeholder="Select supplier..."
                  searchPlaceholder="Search supplier..."
                  options={vendors.map((v) => ({ value: v.name, label: v.name }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Challan / Invoice No <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={grnForm.invoiceOrChallanNo}
                  onChange={(e) => setGrnForm((prev) => ({ ...prev, invoiceOrChallanNo: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Receipt Date
                </label>
                <input
                  type="text"
                  value={grnForm.receiptDate}
                  onChange={(e) => setGrnForm((prev) => ({ ...prev, receiptDate: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                Inward Items Quality Inspection ({grnItems.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 uppercase text-[11px] font-medium">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3">Batch &amp; Expiry</th>
                    <th className="py-2.5 px-3 text-center">Ordered Qty</th>
                    <th className="py-2.5 px-3 text-center">Recv Qty</th>
                    <th className="py-2.5 px-3 text-center">Accepted</th>
                    <th className="py-2.5 px-3 text-center">Rejected</th>
                    <th className="py-2.5 px-3">Rejection Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {grnItems.map((item, index) => (
                    <tr key={index}>
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{index + 1}</td>
                      <td className="py-3 px-3 font-medium text-zinc-900 dark:text-white">{item.itemName}</td>
                      <td className="py-3 px-3">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Batch"
                            value={item.batchNumber}
                            onChange={(e) => {
                              const updated = [...grnItems];
                              updated[index].batchNumber = e.target.value;
                              setGrnItems(updated);
                            }}
                            className="w-24 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-[11px] font-mono"
                          />
                          <input
                            type="text"
                            placeholder="Exp"
                            value={item.expiryDate}
                            onChange={(e) => {
                              const updated = [...grnItems];
                              updated[index].expiryDate = e.target.value;
                              setGrnItems(updated);
                            }}
                            className="w-20 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-[11px] font-mono"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                        {item.orderedQty}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                        {item.receivedQty}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={item.receivedQty}
                          value={item.acceptedQty}
                          onChange={(e) => {
                            const updated = [...grnItems];
                            const val = Number(e.target.value);
                            updated[index].acceptedQty = val;
                            updated[index].rejectedQty = Math.max(0, updated[index].receivedQty - val);
                            setGrnItems(updated);
                          }}
                          className="w-16 px-1.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded text-center font-semibold text-emerald-800 dark:text-emerald-300 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          value={item.rejectedQty}
                          onChange={(e) => {
                            const updated = [...grnItems];
                            const val = Number(e.target.value);
                            updated[index].rejectedQty = val;
                            updated[index].acceptedQty = Math.max(0, updated[index].receivedQty - val);
                            setGrnItems(updated);
                          }}
                          className="w-16 px-1.5 py-1 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded text-center font-semibold text-rose-800 dark:text-rose-300 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          placeholder="Reason if rejected..."
                          value={item.rejectionReason}
                          onChange={(e) => {
                            const updated = [...grnItems];
                            updated[index].rejectionReason = e.target.value;
                            setGrnItems(updated);
                          }}
                          className="w-full px-2.5 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 space-y-3 text-xs">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={grnForm.stockUpdated}
                onChange={(e) => setGrnForm((prev) => ({ ...prev, stockUpdated: e.target.checked }))}
              />
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Increment accepted quantities directly into Pharmacy &amp; Surgical Store Inventory
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={grnForm.autoDebitNote}
                onChange={(e) => setGrnForm((prev) => ({ ...prev, autoDebitNote: e.target.checked }))}
              />
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Auto-generate and issue Debit Note for rejected items to deduct vendor bill payable
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={grnForm.autoInwardBill}
                onChange={(e) => setGrnForm((prev) => ({ ...prev, autoInwardBill: e.target.checked }))}
              />
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Auto-generate &amp; clear Inward Purchase Bill for immediate accounts payable disbursement
              </span>
            </label>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setIsNewGrnModalOpen(false)}
                className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white transition-opacity inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve GRN Inward
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-800 font-sans">
      {/* Clean Page Header (Add Patient UI style — hidden in focused submenu views) */}
      {!standalone && (
      <div className="bg-white dark:bg-zinc-950 px-5 py-4 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Landmark className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Finance &amp; ERP Overview
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Purchase Orders, GRN, Debit Notes, Payable Bills, Supplier Ledger, Bank Statement, P&amp;L, and Balance Sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setIsNewPoModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium rounded transition-opacity inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            New Purchase Order
          </button>
          <button
            type="button"
            onClick={() => setIsNewGrnModalOpen(true)}
            className="px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded transition-colors inline-flex items-center gap-1.5"
          >
            <PackageCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Inward GRN
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payables')}
            className="px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded transition-colors inline-flex items-center gap-1.5"
          >
            <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Payables ({pendingBillsCount})
          </button>
          <button
            type="button"
            onClick={() => setIsUploadStatementModalOpen(true)}
            className="px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded transition-colors inline-flex items-center gap-1.5"
          >
            <UploadCloud className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            Upload Bank Stmt
          </button>
        </div>
      </div>
      )}

      {/* Clean Segmented Tab Bar (hidden in focused submenu views) */}
      {!standalone && (
      <div className="bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'process', label: 'Overview', icon: Sparkles },
          { id: 'po', label: 'Purchase Orders', icon: FileText, count: purchaseOrders.length },
          { id: 'grn', label: 'All GRN', icon: PackageCheck, count: goodsReceiptNotes.length },
          { id: 'debit_notes', label: 'Debit Notes', icon: CornerDownLeft, count: debitNotes.length },
          { id: 'payables', label: 'Payable Bills', icon: Banknote, count: purchaseBills.length },
          { id: 'brs', label: 'Bank Statement', icon: Landmark, badge: `${brsReconciledPercentage}%` },
          { id: 'pnl', label: 'P&L Statement', icon: TrendingUp },
          { id: 'balance_sheet', label: 'Balance Sheet', icon: Scale },
          { id: 'ledger', label: 'Supplier Ledger', icon: FileSpreadsheet },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as FinanceTab);
                setSearchTerm('');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 ${
                  isActive ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 tabular-nums leading-none">
                  {tab.count}
                </span>
              )}
              {tab.badge && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 tabular-nums leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      )}

      {/* Auto Reconcile / Action Feedback Banner */}
      {autoReconcileFeedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{autoReconcileFeedback}</span>
          </div>
          <button
            onClick={() => setAutoReconcileFeedback(null)}
            className="text-xs text-emerald-700 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 1: COMPLETE PROCESS HUB & VISUAL ERP PIPELINE             */}
      {/* ============================================================ */}
      {activeTab === 'process' && (
        <div className="space-y-6">
          {/* KPI Snapshot Cards (Add Patient / GreatStack StatCard style) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Accounts Payable Due"
              value={formatCurrency(totalAccountsPayableDue)}
              subtitle={`${pendingBillsCount} vendor bill${pendingBillsCount === 1 ? '' : 's'} pending`}
              icon={Banknote}
              color="rose"
              onClick={() => setActiveTab('payables')}
            />
            <StatCard
              title="Settled to Vendors"
              value={formatCurrency(totalVendorPaid)}
              subtitle="paid via RTGS / NEFT"
              icon={CheckCircle2}
              color="emerald"
              onClick={() => setActiveTab('ledger')}
            />
            <StatCard
              title="Debit Note Deductions"
              value={formatCurrency(totalDebitNotesDeducted)}
              subtitle={`${debitNotes.length} note${debitNotes.length === 1 ? '' : 's'} issued`}
              icon={CornerDownLeft}
              color="amber"
              onClick={() => setActiveTab('debit_notes')}
            />
            <StatCard
              title="Treasury Bank Balance"
              value={formatCurrency(activeBank?.currentStatementBalance || 4892450)}
              subtitle={`${brsReconciledPercentage}% reconciled`}
              icon={Landmark}
              color="blue"
              onClick={() => setActiveTab('brs')}
            />
          </div>

          {/* Clean Flat Workflow Cards Grid (8 Steps) */}
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-medium text-zinc-900 dark:text-white">
                  Procurement &amp; Accounting Workflow
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Click any step below to jump straight to that Finance &amp; ERP register.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-zinc-600 dark:text-zinc-300">AP Due:</span>
                <span className="font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {formatCurrency(totalAccountsPayableDue)}
                </span>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  step: '01',
                  title: 'Purchase Orders',
                  desc: 'Create vendor quotations, filter & track approvals.',
                  actionTab: 'po' as FinanceTab,
                  icon: FileText,
                  stat: `${purchaseOrders.length} POs`,
                  iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
                },
                {
                  step: '02',
                  title: 'All GRN',
                  desc: 'Physical receipt, QC inspection & ordered qty.',
                  actionTab: 'grn' as FinanceTab,
                  icon: PackageCheck,
                  stat: `${goodsReceiptNotes.length} Received`,
                  iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                },
                {
                  step: '03',
                  title: 'Debit Notes',
                  desc: 'Adjust deductions for damaged or rejected items.',
                  actionTab: 'debit_notes' as FinanceTab,
                  icon: CornerDownLeft,
                  stat: `${debitNotes.length} Issued`,
                  iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                },
                {
                  step: '04',
                  title: 'Payable Bills',
                  desc: 'Inward purchase bills & clearance tracking.',
                  actionTab: 'payables' as FinanceTab,
                  icon: Receipt,
                  stat: `${purchaseBills.length} Bills`,
                  iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
                },
                {
                  step: '05',
                  title: 'Supplier Ledger',
                  desc: 'Ledger-wise supplier billed, paid & balance due.',
                  actionTab: 'ledger' as FinanceTab,
                  icon: FileSpreadsheet,
                  stat: formatCurrency(totalVendorPaid),
                  iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
                },
                {
                  step: '06',
                  title: 'Bank Statement (BRS)',
                  desc: 'Upload statements & auto-reconcile entries.',
                  actionTab: 'brs' as FinanceTab,
                  icon: Landmark,
                  stat: `${brsReconciledPercentage}% Matched`,
                  iconBg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
                },
                {
                  step: '07',
                  title: 'Profit & Loss (P&L)',
                  desc: 'Hospital revenues vs expenses & net profit.',
                  actionTab: 'pnl' as FinanceTab,
                  icon: TrendingUp,
                  stat: formatCurrency(pnlData.netProfit),
                  iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                },
                {
                  step: '08',
                  title: 'Balance Sheet',
                  desc: 'Assets, liabilities & equity verification.',
                  actionTab: 'balance_sheet' as FinanceTab,
                  icon: Scale,
                  stat: 'Balanced',
                  iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
                },
              ].map((step) => {
                const StepIcon = step.icon;
                return (
                  <button
                    key={step.step}
                    type="button"
                    onClick={() => setActiveTab(step.actionTab)}
                    className="text-left p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-blue-400 dark:hover:border-blue-700 transition-colors flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                          Step {step.step}
                        </span>
                        <div className={`p-2 rounded-md ${step.iconBg}`}>
                          <StepIcon className="w-4 h-4" />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-sm font-medium text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {step.title}
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                          {step.desc}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums truncate">
                        {step.stat}
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: PURCHASE ORDERS (PO)                                   */}
      {/* ============================================================ */}
      {activeTab === 'po' && (() => {
        const totalPoValue = filteredPurchaseOrders.reduce((sum, p) => sum + (p.grandTotal || 0), 0);
        const pendingPoCount = purchaseOrders.filter((p) => p.status === 'pending_approval').length;
        const openPoCount = purchaseOrders.filter(
          (p) => p.status === 'approved' || p.status === 'partially_received'
        ).length;
        const completedPoCount = purchaseOrders.filter((p) => p.status === 'completed').length;
        const statusCount = (s: string) =>
          s === 'all' ? purchaseOrders.length : purchaseOrders.filter((p) => p.status === s).length;

        return (
        <div className="space-y-5 font-sans">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Purchase Orders"
              value={purchaseOrders.length}
              subtitle={`${completedPoCount} completed`}
              icon={FileText}
              color="blue"
            />
            <StatCard
              title="Pending Approval"
              value={pendingPoCount}
              subtitle="Awaiting admin sign-off"
              icon={Clock}
              color="amber"
            />
            <StatCard
              title="Approved / Open"
              value={openPoCount}
              subtitle="Ready for GRN inward"
              icon={PackageCheck}
              color="emerald"
            />
            <StatCard
              title="Filtered PO Value"
              value={formatCurrency(totalPoValue)}
              subtitle={`${filteredPurchaseOrders.length} shown`}
              icon={IndianRupee}
              color="indigo"
            />
          </div>

          {/* Filter & Action Card */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5">
            {/* Row 1: Title + Create PO Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  All Purchase Orders
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 tabular-nums">
                    {filteredPurchaseOrders.length}
                  </span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Track, approve, view, print, and inward GRNs against hospital purchase orders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewPoModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-xs sm:text-sm rounded-md transition-opacity inline-flex items-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                Create PO
              </button>
            </div>

            {/* Row 2: Search + Department + Supplier + Date Range */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
              <div className="relative xl:col-span-4">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search PO number, vendor or dept..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="xl:col-span-2">
                <SearchableSelect
                  value={poDeptFilter}
                  onChange={setPoDeptFilter}
                  placeholder="All Departments"
                  searchPlaceholder="Search department..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Departments' },
                    ...poDepartments.map((d) => ({ value: d, label: d })),
                  ]}
                />
              </div>

              <div className="xl:col-span-2">
                <SearchableSelect
                  value={poSupplierFilter}
                  onChange={setPoSupplierFilter}
                  placeholder="All Suppliers"
                  searchPlaceholder="Search supplier..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Suppliers' },
                    ...poSuppliers.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </div>

              <div className="xl:col-span-4 flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Purchase order from date"
                  title="From Date"
                  value={poDateFrom}
                  onChange={(e) => setPoDateFrom(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                <span className="text-[11px] text-zinc-400 shrink-0">to</span>
                <input
                  type="date"
                  aria-label="Purchase order to date"
                  title="To Date"
                  value={poDateTo}
                  onChange={(e) => setPoDateTo(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Row 3: Status Filter Pills with Counts + Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                {['all', 'pending_approval', 'approved', 'partially_received', 'completed'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPoStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-md capitalize font-medium transition-colors inline-flex items-center gap-1.5 ${
                      poStatusFilter === status
                        ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{status.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-700/70 text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {statusCount(status)}
                    </span>
                  </button>
                ))}
              </div>

              {(poStatusFilter !== 'all' || poDeptFilter !== 'all' || poSupplierFilter !== 'all' || poDateFrom || poDateTo || searchTerm.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setPoStatusFilter('all');
                    setPoDeptFilter('all');
                    setPoSupplierFilter('all');
                    setPoDateFrom('');
                    setPoDateTo('');
                    setSearchTerm('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Purchase Orders Data Table */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[560px]">
              <table className="w-full text-left text-xs min-w-[1040px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">PO Number</th>
                    <th className="py-3 px-4">Supplier &amp; Department</th>
                    <th className="py-3 px-4">Order / Delivery</th>
                    <th className="py-3 px-4">Items / Qty</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Approval</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredPurchaseOrders.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-14 px-4 text-center">
                        <FileText className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          No purchase orders match the selected filters.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredPurchaseOrders.map((po, idx) => (
                      <tr
                        key={po.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors"
                      >
                        <td className="py-3.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPoForView(po)}
                            className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span>{po.poNumber}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-zinc-900 dark:text-white">{po.vendorName}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{po.department}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                          <div className="text-zinc-800 dark:text-zinc-200">{po.orderDate}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Due: {po.expectedDeliveryDate || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                          <span className="font-medium text-zinc-900 dark:text-white">
                            {po.items.length} Line{po.items.length === 1 ? '' : 's'}
                          </span>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {po.items.reduce((acc, i) => acc + i.quantity, 0)} Units
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                          {formatCurrency(po.grandTotal)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge
                            variant={
                              po.status === 'completed'
                                ? 'success'
                                : po.status === 'approved'
                                ? 'info'
                                : po.status === 'partially_received' || po.status === 'pending_approval'
                                ? 'warning'
                                : po.status === 'cancelled'
                                ? 'danger'
                                : 'neutral'
                            }
                            size="sm"
                          >
                            <span className="capitalize">{po.status.replace(/_/g, ' ')}</span>
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {po.approvedBy ? (
                            <div>
                              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                {po.approvedBy}
                              </p>
                              {po.approvedAt && (
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                  {po.approvedAt}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedPoForView(po)}
                              className="px-2.5 py-1.5 text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium transition-colors inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              View
                            </button>
                            {isAdmin && po.status === 'pending_approval' && (
                              <button
                                type="button"
                                onClick={() => handleApproveFinancePo(po)}
                                className="px-2.5 py-1.5 text-white bg-gradient-to-br from-emerald-500 to-emerald-600 hover:opacity-90 rounded-md font-medium transition-opacity inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {po.status !== 'completed' && po.status !== 'pending_approval' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGrnForm((prev) => ({
                                    ...prev,
                                    poId: po.id,
                                    vendorName: po.vendorName,
                                  }));
                                  setGrnItems(
                                    po.items.map((i) => ({
                                      itemName: i.itemName,
                                      orderedQty: i.quantity,
                                      receivedQty: i.quantity,
                                      acceptedQty: i.quantity,
                                      rejectedQty: 0,
                                      rejectionReason: '',
                                      unit: i.unit,
                                      unitPrice: i.unitPrice,
                                      batchNumber: `BATCH-${Math.floor(100 + Math.random() * 900)}`,
                                      expiryDate: '12-2028',
                                    }))
                                  );
                                  setIsNewGrnModalOpen(true);
                                }}
                                className="px-2.5 py-1.5 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-md font-medium transition-colors inline-flex items-center gap-1"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                GRN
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

      {/* ============================================================ */}
      {/* TAB 3: GOODS RECEIPT NOTE (GRN)                              */}
      {/* ============================================================ */}
      {activeTab === 'grn' && (() => {
        const filteredAcceptedValue = filteredGoodsReceiptNotes.reduce(
          (sum, g) => sum + (g.totalAcceptedAmount || 0),
          0
        );
        const passedCount = goodsReceiptNotes.filter((g) => g.qcStatus === 'passed').length;
        const partialOrFailedCount = goodsReceiptNotes.filter(
          (g) => g.qcStatus === 'partial_pass' || g.qcStatus === 'failed'
        ).length;
        const qcCount = (status: string) =>
          status === 'all'
            ? goodsReceiptNotes.length
            : goodsReceiptNotes.filter((g) => g.qcStatus === status).length;

        return (
        <div className="space-y-5 font-sans">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total GRNs"
              value={goodsReceiptNotes.length}
              subtitle={`${passedCount} QC passed`}
              icon={PackageCheck}
              color="blue"
            />
            <StatCard
              title="QC Passed"
              value={passedCount}
              subtitle="Verified & stocked"
              icon={CheckCircle2}
              color="emerald"
            />
            <StatCard
              title="Partial / Rejected"
              value={partialOrFailedCount}
              subtitle="Review or debit note"
              icon={AlertCircle}
              color="amber"
            />
            <StatCard
              title="Accepted Value"
              value={formatCurrency(filteredAcceptedValue)}
              subtitle={`${filteredGoodsReceiptNotes.length} shown`}
              icon={IndianRupee}
              color="indigo"
            />
          </div>

          {/* Filter & Action Card */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5">
            {/* Row 1: Title + Inward New GRN Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <PackageCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  All GRN
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 tabular-nums">
                    {filteredGoodsReceiptNotes.length}
                  </span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Review inward goods receipts, ordered vs received quantities, QC status, and linked purchase bills.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewGrnModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-xs sm:text-sm rounded-md transition-opacity inline-flex items-center gap-1.5"
              >
                <PackageCheck className="w-4 h-4" />
                Inward New GRN
              </button>
            </div>

            {/* Row 2: Search + Supplier + Date Range */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
              <div className="relative xl:col-span-5">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search GRN number, PO, challan or supplier..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="xl:col-span-3">
                <SearchableSelect
                  value={grnSupplierFilter}
                  onChange={setGrnSupplierFilter}
                  placeholder="All Suppliers"
                  searchPlaceholder="Search supplier..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Suppliers' },
                    ...grnSuppliers.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </div>

              <div className="xl:col-span-4 flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="GRN from date"
                  title="From Date"
                  value={grnDateFrom}
                  onChange={(e) => setGrnDateFrom(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                <span className="text-[11px] text-zinc-400 shrink-0">to</span>
                <input
                  type="date"
                  aria-label="GRN to date"
                  title="To Date"
                  value={grnDateTo}
                  onChange={(e) => setGrnDateTo(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Row 3: QC Status Pills with Counts + Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                {([
                  ['all', 'All'],
                  ['passed', 'Passed'],
                  ['partial_pass', 'Partial'],
                  ['failed', 'Failed'],
                ] as const).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setGrnQcFilter(val)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      grnQcFilter === val
                        ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-700/70 text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {qcCount(val)}
                    </span>
                  </button>
                ))}
              </div>

              {(grnQcFilter !== 'all' || grnSupplierFilter !== 'all' || grnDateFrom || grnDateTo || searchTerm.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setGrnQcFilter('all');
                    setGrnSupplierFilter('all');
                    setGrnDateFrom('');
                    setGrnDateTo('');
                    setSearchTerm('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* GRN Data Table */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[560px]">
              <table className="w-full text-left text-xs min-w-[1060px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">GRN Number</th>
                    <th className="py-3 px-4">Supplier &amp; Challan</th>
                    <th className="py-3 px-4 text-center">Ord / Recv / Acc</th>
                    <th className="py-3 px-4">Receipt Date</th>
                    <th className="py-3 px-4 text-right">Accepted Value</th>
                    <th className="py-3 px-4">QC Status</th>
                    <th className="py-3 px-4">Debit Note</th>
                    <th className="py-3 px-4 text-right">Bill &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredGoodsReceiptNotes.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-14 px-4 text-center">
                        <PackageCheck className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          No GRN records match the selected filters.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredGoodsReceiptNotes.map((grn, idx) => {
                      const orderedTotal = grn.items.reduce((s, i) => s + (i.orderedQty || 0), 0);
                      const receivedTotal = grn.items.reduce((s, i) => s + (i.receivedQty || 0), 0);
                      const acceptedTotal = grn.items.reduce((s, i) => s + (i.acceptedQty || 0), 0);
                      return (
                        <tr
                          key={grn.id}
                          className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors"
                        >
                          <td className="py-3.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedGrnForView(grn)}
                              className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
                            >
                              <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>{grn.grnNumber}</span>
                            </button>
                            {grn.poNumber && (
                              <span className="block text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                                PO: {grn.poNumber}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-zinc-900 dark:text-white">{grn.vendorName}</div>
                            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                              Challan: {grn.invoiceOrChallanNo}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap tabular-nums">
                            <span className="text-zinc-600 dark:text-zinc-400">{orderedTotal}</span>
                            <span className="text-zinc-400"> / </span>
                            <span className="font-medium text-blue-700 dark:text-blue-400">{receivedTotal}</span>
                            <span className="text-zinc-400"> / </span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">{acceptedTotal}</span>
                          </td>
                          <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300 whitespace-nowrap tabular-nums">
                            {grn.receiptDate}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatCurrency(grn.totalAcceptedAmount)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge
                              variant={
                                grn.qcStatus === 'passed'
                                  ? 'success'
                                  : grn.qcStatus === 'partial_pass'
                                  ? 'warning'
                                  : 'danger'
                              }
                              size="sm"
                            >
                              {grn.qcStatus === 'passed'
                                ? 'QC Passed'
                                : grn.qcStatus === 'partial_pass'
                                ? 'Partial Pass'
                                : 'QC Rejected'}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {grn.hasDebitNoteGenerated ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-900">
                                <CornerDownLeft className="w-3 h-3" />
                                {grn.debitNoteNumber}
                              </span>
                            ) : (
                              <span className="text-zinc-400 text-[11px]">None</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {grn.hasBillGenerated ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const b = purchaseBills.find(
                                        (bill) => bill.grnId === grn.id || bill.id === grn.purchaseBillId
                                      );
                                      if (b) setSelectedBillForView(b);
                                    }}
                                    className="px-2.5 py-1.5 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 rounded-md font-medium text-[11px] inline-flex items-center gap-1 transition-colors"
                                    title="View Inward Purchase Bill"
                                  >
                                    <Receipt className="w-3.5 h-3.5" />
                                    {grn.purchaseBillNumber || 'Bill'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const b = purchaseBills.find(
                                        (bill) => bill.grnId === grn.id || bill.id === grn.purchaseBillId
                                      );
                                      if (b) handleOpenEditBillModal(b);
                                    }}
                                    className="px-2.5 py-1.5 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-md font-medium text-[11px] inline-flex items-center gap-1 transition-colors"
                                    title="Clearance verification & update bill"
                                  >
                                    <FileEdit className="w-3.5 h-3.5" />
                                    Clear
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleInwardBillFromGrn(grn)}
                                  className="px-2.5 py-1.5 text-white bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 rounded-md font-medium text-[11px] inline-flex items-center gap-1 transition-opacity"
                                  title="Convert completed GRN to Inward Purchase Bill"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  Inward Bill
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedGrnForView(grn)}
                                className="px-2.5 py-1.5 text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium text-[11px] inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                View
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ============================================================ */}
      {/* TAB 4: DEBIT NOTES                                            */}
      {/* ============================================================ */}
      {activeTab === 'debit_notes' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search debit note, supplier or reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 font-medium"
              />
            </div>

            <button
              onClick={() => setIsNewDebitNoteModalOpen(true)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <CornerDownLeft className="w-4 h-4" />
              Issue Debit Note
            </button>
          </div>

          <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[920px]">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">Debit Note #</th>
                    <th className="py-3 px-4">Vendor Name</th>
                    <th className="py-3 px-4">GRN / Invoice Ref</th>
                    <th className="py-3 px-4">Issue Date</th>
                    <th className="py-3 px-4">Reason for Return</th>
                    <th className="py-3 px-4 text-right">Amount Debited</th>
                    <th className="py-3 px-4">Status / Bill Adj.</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 font-medium">
                  {debitNotes.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 px-4 text-center text-slate-500">
                        No data found
                      </td>
                    </tr>
                  ) : (
                    debitNotes.map((dn, idx) => (
                      <tr key={dn.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                        <td className="py-3.5 px-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <CornerDownLeft className="w-4 h-4 text-amber-600" />
                            <span>{dn.debitNoteNumber}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-200">{dn.vendorName}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-400">
                          {dn.grnNumber || dn.vendorInvoiceRef || 'Direct Adjustment'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-400 whitespace-nowrap tabular-nums">{dn.issueDate}</td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-300 max-w-xs truncate" title={dn.reason}>
                          {dn.reason}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-rose-600 tabular-nums whitespace-nowrap">
                          -{formatCurrency(dn.totalAmount)}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant={dn.status === 'adjusted' ? 'success' : 'warning'} size="sm">
                            {dn.status === 'adjusted' ? 'Adjusted in Bill' : dn.status.replace(/_/g, ' ')}
                          </Badge>
                          {dn.adjustedAgainstBill && (
                            <span className="block text-[10px] text-slate-500 mt-0.5 truncate max-w-[170px]" title={dn.adjustedAgainstBill}>
                              {dn.adjustedAgainstBill}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedDebitNoteForView(dn)}
                            className="px-2.5 py-1 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold transition-colors"
                          >
                            View Details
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
      )}

      {/* ============================================================ */}
      {/* TAB 5: INWARD PURCHASE BILLS & ACCOUNTS PAYABLE               */}
      {/* ============================================================ */}
      {activeTab === 'payables' && (
        <div className="space-y-6">
          {/* Payables KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Accounts Payable Due</span>
              <p className="text-2xl font-extrabold text-rose-600 mt-2">
                {formatCurrency(totalAccountsPayableDue)}
              </p>
              <p className="text-xs text-slate-500 mt-1">{pendingBillsCount} Bills awaiting payment</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Paid / Settled Amount</span>
              <p className="text-2xl font-extrabold text-emerald-600 mt-2">
                {formatCurrency(totalVendorPaid)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Disbursed via RTGS / NEFT / Cheque</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Debit Note Deductions</span>
              <p className="text-2xl font-extrabold text-amber-600 mt-2">
                {formatCurrency(totalDebitNotesDeducted)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Credits deducted from supplier invoices</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Inward Purchase Bills</span>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {purchaseBills.length} Bills
              </p>
              <p className="text-xs text-slate-500 mt-1">Inwarded against approved GRNs</p>
            </div>
          </div>

          {/* Action Header & Search Filter */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search bill number, vendor, or GRN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs overflow-x-auto">
              {(['all', 'pending_clearance', 'cleared', 'unpaid', 'partially_paid', 'paid'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setPayablesFilter(status)}
                  className={`px-3 py-1 rounded-lg capitalize font-semibold transition-all whitespace-nowrap ${
                    payablesFilter === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'pending_clearance'
                    ? 'Pending Clearance'
                    : status === 'cleared'
                    ? 'Cleared Bills'
                    : status.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Inward Purchase Bills Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Bill # / Vendor Inv</th>
                  <th className="py-3 px-4">Supplier & Reference</th>
                  <th className="py-3 px-4">Bill & Due Date</th>
                  <th className="py-3 px-4 text-right">Gross Amount</th>
                  <th className="py-3 px-4 text-right">Debit Note</th>
                  <th className="py-3 px-4 text-right">Net Payable</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                  <th className="py-3 px-4 text-center">Clearance</th>
                  <th className="py-3 px-4 text-center">Payment</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredPurchaseBills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-indigo-600" />
                        <div>
                          <span>{bill.billNumber}</span>
                          <span className="block text-[10px] text-slate-400 font-normal">
                            Inv: {bill.vendorInvoiceNo}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{bill.vendorName}</div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                        {bill.grnNumber && <span className="bg-teal-50 text-teal-700 px-1.5 py-0.2 rounded font-semibold">{bill.grnNumber}</span>}
                        {bill.poNumber && <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded font-semibold">{bill.poNumber}</span>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-slate-600">{bill.billDate}</span>
                      <span className="block text-[10px] text-slate-400">Due: {bill.dueDate}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-700">
                      {formatCurrency(bill.grossAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {bill.debitNoteDeduction > 0 ? (
                        <div>
                          <span className="font-bold text-amber-700">-{formatCurrency(bill.debitNoteDeduction)}</span>
                          {bill.linkedDebitNoteNo && (
                            <span className="block text-[10px] text-amber-600">{bill.linkedDebitNoteNo}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {formatCurrency(bill.netPayable)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-rose-600">
                      {formatCurrency(bill.balanceDue)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {bill.clearanceStatus === 'cleared' ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                          title={`Cleared by ${bill.clearedBy || 'Accounts'}${bill.clearedAt ? ` on ${bill.clearedAt}` : ''}`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Cleared
                        </span>
                      ) : bill.clearanceStatus === 'on_hold' ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
                          title="Bill is on hold / under query"
                        >
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          On Hold
                        </span>
                      ) : (
                        <button
                          onClick={() => handleQuickClearBill(bill)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 hover:bg-emerald-50 hover:text-emerald-700 border border-amber-200 hover:border-emerald-200 transition-colors"
                          title="Click to clear for payment"
                        >
                          <Clock className="w-3 h-3 text-amber-600" />
                          Pending &bull; Clear
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={
                          bill.status === 'paid'
                            ? 'success'
                            : bill.status === 'partially_paid'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {bill.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEditBillModal(bill)}
                          className="px-2 py-1 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors"
                          title="Update bill amounts, invoice details or clearance status"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          Clear / Update
                        </button>

                        {bill.balanceDue > 0 && (
                          <button
                            onClick={() => handleOpenPaymentModal(bill)}
                            className="px-2.5 py-1 text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition-colors"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Pay Bill
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedBillForView(bill)}
                          className="px-2 py-1 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold transition-colors flex items-center gap-1"
                        >
                          <History className="w-3.5 h-3.5" />
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 6: BANK RECONCILIATION (BRS)                              */}
      {/* ============================================================ */}
      {activeTab === 'brs' && (
        <div className="space-y-5 font-sans">
          {/* Tally-Style Bank Account Header & Actions */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white">
                    {activeBank?.bankName || 'HDFC Bank'} — Bank Book
                  </h2>
                  <Badge variant={brsReconciledPercentage === 100 ? 'success' : 'warning'} size="sm">
                    {brsReconciledPercentage}% Reconciled
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                  A/c No: <span className="font-mono font-medium text-zinc-700 dark:text-zinc-300">{activeBank?.accountNumber || '—'}</span>
                  {activeBank?.ifscCode ? ` · IFSC: ${activeBank.ifscCode}` : ''}
                  {' · '}Ledger Statement (Tally Format)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleAutoReconcileClick}
                className="px-3.5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium rounded-md transition-opacity inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto-Reconcile
              </button>
              <button
                type="button"
                onClick={() => setIsUploadStatementModalOpen(true)}
                className="px-3 py-2 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium rounded-md transition-colors inline-flex items-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => printDocumentContent('bank-book-print-content', 'po-print-sheet', 'printing-po')}
                className="px-3 py-2 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium rounded-md transition-colors inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-zinc-500" />
                Print
              </button>
              <button
                type="button"
                onClick={loadDemoBankStatement}
                className="px-3 py-2 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 font-medium rounded-md transition-colors inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                Reset Demo
              </button>
            </div>
          </div>

          {/* Single Unified 4-Card Summary Strip: Opening, Debit, Credit, Closing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Opening Balance"
              value={formatCurrency(bankStatementLedger.openingBalance)}
              subtitle="Brought forward (b/f)"
              icon={Landmark}
              color="blue"
            />
            <StatCard
              title="Total Debit (Out)"
              value={formatCurrency(bankStatementLedger.totalDebit)}
              subtitle="Payments & withdrawals"
              icon={TrendingDown}
              color="rose"
            />
            <StatCard
              title="Total Credit (In)"
              value={formatCurrency(bankStatementLedger.totalCredit)}
              subtitle="Receipts & deposits"
              icon={TrendingUp}
              color="emerald"
            />
            <StatCard
              title="Closing Balance"
              value={formatCurrency(bankStatementLedger.closingBalance)}
              subtitle={`ERP Book: ${formatCurrency(activeBank?.erpBookBalance || 4946450)}`}
              icon={Scale}
              color="indigo"
            />
          </div>

          {/* Tally-Style Bank Book Ledger Table */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            {/* Search & Reconciliation Filter Bar */}
            <div className="px-4 py-3 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search particulars, ref or cheque no..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs">
                {([
                  ['all', 'All', bankStatements.length],
                  ['reconciled', 'Reconciled', matchedBankTransactionsCount],
                  ['unmatched', 'Unmatched', unmatchedBankTransactionsCount],
                ] as const).map(([filter, label, count]) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setBrsFilter(filter)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      brsFilter === filter
                        ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-700/70 text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Ledger Book Grid (with subtle Tally vertical column guides) */}
            <div id="bank-book-print-content" className="overflow-x-auto max-h-[580px]">
              <table className="w-full text-left text-xs min-w-[1080px] border-collapse">
                <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px] tracking-wide">
                  <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                    <th className="py-2.5 px-2.5 w-11 text-center">S.No</th>
                    <th className="py-2.5 px-3 w-24">Date</th>
                    <th className="py-2.5 px-3">Particulars</th>
                    <th className="py-2.5 px-2.5 w-24 text-center">Vch Type</th>
                    <th className="py-2.5 px-3 w-36">Ref / Chq No</th>
                    <th className="py-2.5 px-3 w-32 text-right">Debit (₹)</th>
                    <th className="py-2.5 px-3 w-32 text-right">Credit (₹)</th>
                    <th className="py-2.5 px-3 w-36 text-right">Balance (₹)</th>
                    <th className="py-2.5 px-3 w-32 text-center" data-print-hide="true">BRS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {/* Tally Opening Balance Row */}
                  <tr className="bg-blue-50/40 dark:bg-blue-950/20 font-semibold divide-x divide-zinc-200/80 dark:divide-zinc-800">
                    <td className="py-2.5 px-2.5 text-center text-zinc-400">—</td>
                    <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap tabular-nums">Opening</td>
                    <td className="py-2.5 px-3 text-zinc-900 dark:text-white italic">
                      <span className="not-italic text-[10px] font-semibold uppercase text-blue-600 dark:text-blue-400 mr-1.5">To</span>
                      Opening Balance b/f
                    </td>
                    <td className="py-2.5 px-2.5 text-center text-[10px] uppercase text-zinc-500">Opening</td>
                    <td className="py-2.5 px-3 text-zinc-400">—</td>
                    <td className="py-2.5 px-3 text-right text-zinc-400 tabular-nums">—</td>
                    <td className="py-2.5 px-3 text-right text-zinc-400 tabular-nums">—</td>
                    <td className="py-2.5 px-3 text-right font-bold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(bankStatementLedger.openingBalance)}
                      <span className="ml-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400">Dr</span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-zinc-400" data-print-hide="true">—</td>
                  </tr>

                  {bankStatementLedger.rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-14 px-4 text-center">
                        <Landmark className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          No bank statement entries match your filter.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    bankStatementLedger.rows.map((stmt, idx) => {
                      const isReceipt = stmt.deposit > 0;
                      return (
                        <tr
                          key={stmt.id}
                          className={`divide-x divide-zinc-200/70 dark:divide-zinc-800/70 transition-colors ${
                            idx % 2 === 1
                              ? 'bg-zinc-50/40 dark:bg-zinc-900/25'
                              : 'bg-white dark:bg-zinc-950'
                          } hover:bg-blue-50/40 dark:hover:bg-blue-950/20`}
                        >
                          <td className="py-3 px-2.5 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300 whitespace-nowrap tabular-nums">
                            {stmt.date}
                          </td>
                          <td className="py-3 px-3">
                            <p className="text-zinc-900 dark:text-zinc-100 leading-snug">
                              <span
                                className={`inline-block w-5 text-[10px] font-bold uppercase ${
                                  isReceipt
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {isReceipt ? 'To' : 'By'}
                              </span>
                              <span className="font-medium">{stmt.description}</span>
                            </p>
                            {stmt.matchedLedgerRef && (
                              <span className="block pl-5 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                                Reconciled Ref: {stmt.matchedLedgerRef}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
                                isReceipt
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                              }`}
                            >
                              {isReceipt ? 'Receipt' : 'Payment'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                            {stmt.referenceNo}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                            {stmt.withdrawal > 0 ? formatCurrency(stmt.withdrawal) : ''}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                            {stmt.deposit > 0 ? formatCurrency(stmt.deposit) : ''}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatCurrency(stmt.closingBal)}
                            <span className="ml-1 text-[10px] font-semibold text-zinc-400">
                              {stmt.closingBal >= 0 ? 'Dr' : 'Cr'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap" data-print-hide="true">
                            {stmt.isMatched ? (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  Matched
                                </span>
                                <button
                                  type="button"
                                  onClick={() => unreconcileBankTransaction(stmt.id)}
                                  className="px-2 py-0.5 text-[10px] font-medium text-zinc-500 hover:text-rose-600 bg-zinc-100 dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded border border-zinc-200 dark:border-zinc-700 transition-colors"
                                >
                                  Undo
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => reconcileBankTransaction(stmt.id)}
                                className="px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded transition-colors"
                              >
                                Match
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {/* Tally Double-Line Closing Totals Footer */}
                <tfoot className="border-t-2 border-zinc-400 dark:border-zinc-600 text-xs">
                  <tr className="bg-zinc-50 dark:bg-zinc-900 divide-x divide-zinc-200 dark:divide-zinc-800 font-semibold">
                    <td colSpan={5} className="py-2.5 px-3 text-right text-zinc-600 dark:text-zinc-400 uppercase text-[10px] tracking-wider">
                      Current Period Totals{bankStatementLedger.isFiltered ? ' (Filtered)' : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(bankStatementLedger.totalDebit)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(bankStatementLedger.totalCredit)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">—</td>
                    <td className="py-2.5 px-3" data-print-hide="true" />
                  </tr>
                  <tr className="bg-blue-50/70 dark:bg-blue-950/30 border-t border-b-2 border-zinc-300 dark:border-zinc-700 divide-x divide-zinc-200 dark:divide-zinc-800 font-bold">
                    <td colSpan={5} className="py-3 px-3 text-right text-blue-900 dark:text-blue-200 uppercase text-[11px] tracking-wide">
                      By Closing Balance c/d
                    </td>
                    <td className="py-3 px-3 text-right text-zinc-400 tabular-nums">—</td>
                    <td className="py-3 px-3 text-right text-zinc-400 tabular-nums">—</td>
                    <td className="py-3 px-3 text-right text-blue-700 dark:text-blue-300 text-sm tabular-nums whitespace-nowrap">
                      {formatCurrency(bankStatementLedger.closingBalance)}
                      <span className="ml-1 text-[10px] font-semibold">Dr</span>
                    </td>
                    <td className="py-3 px-3 text-center text-[10px] text-blue-700 dark:text-blue-400 font-medium" data-print-hide="true">
                      As per Bank
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Side-by-Side Tally Reconciliation Summary (BRS) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white dark:bg-zinc-950 p-5 rounded-lg border border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                <h3 className="font-semibold text-zinc-900 dark:text-white text-sm flex items-center gap-2">
                  <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Bank Reconciliation Summary (BRS)
                </h3>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  As on {activeBank?.lastReconciledDate || '31-10-2026'}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-700 dark:text-zinc-300">Balance as per Bank Statement</span>
                  <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                    {formatCurrency(activeBank?.currentStatementBalance || 4892450)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800 text-emerald-700 dark:text-emerald-400">
                  <span>Add: Deposits / Cheques pending clearance (in transit)</span>
                  <span className="font-semibold tabular-nums">+₹1,85,000.00</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100 dark:border-zinc-800 text-rose-700 dark:text-rose-400">
                  <span>Less: Cheques issued but not yet presented for payment</span>
                  <span className="font-semibold tabular-nums">-₹1,31,000.00</span>
                </div>
                <div className="flex justify-between items-center py-2.5 px-3.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 mt-2">
                  <span className="font-semibold text-blue-900 dark:text-blue-200">
                    Adjusted Balance as per Company Books (ERP)
                  </span>
                  <span className="text-sm font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                    {formatCurrency(activeBank?.erpBookBalance || 4946450)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-950 p-5 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
              <h3 className="font-semibold text-zinc-900 dark:text-white text-sm pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                Reconciliation Status
              </h3>
              <div className="flex justify-between">
                <span className="text-zinc-500">Total Entries</span>
                <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{bankStatements.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Reconciled (Matched)</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{matchedBankTransactionsCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Unmatched (Pending)</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">{unmatchedBankTransactionsCount}</span>
              </div>
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex justify-between">
                <span className="text-zinc-500">Timing Difference</span>
                <span className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatCurrency(activeBank?.unreconciledDifference || 54000)}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mt-1">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${brsReconciledPercentage}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 7: PROFIT & LOSS (P&L) STATEMENT                          */}
      {/* ============================================================ */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase text-emerald-600 tracking-wider">
                Comprehensive Healthcare Operating Statement
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Profit & Loss (P&L) Account &bull; {pnlData.period}
              </h2>
              <p className="text-xs text-slate-500">
                Live automated rollup of Clinical Inpatient/OPD revenues, Procurement COGS (net of Debit Notes), and overhead expenses.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                Net Margin: {pnlData.netMarginPercent}%
              </span>
              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Print P&L
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="divide-y divide-slate-200 text-xs font-medium">
              {/* Section 1: Revenue */}
              <div className="p-5">
                <div className="flex items-center justify-between font-bold text-sm text-slate-900 mb-3">
                  <span className="flex items-center gap-2 text-emerald-700">
                    <TrendingUp className="w-4 h-4" />
                    I. REVENUE FROM HEALTHCARE OPERATIONS
                  </span>
                  <span className="text-emerald-700">{formatCurrency(pnlData.revenues.totalRevenue)}</span>
                </div>
                <div className="space-y-2 pl-4 text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Inpatient (IPD) Bed Charges, Nursing & Surgeries:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.revenues.ipdBedAndNursing)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Central Pharmacy Retail & Dispensing Collections:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.revenues.pharmacySales)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Outpatient (OPD) Consultations & Registration:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.revenues.opdConsultation)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Diagnostic Pathology & Radiology Test Fees:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.revenues.labDiagnostics)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Operation Theatre (OT) & Minor Procedure Facility:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.revenues.otProcedures)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2: Cost of Goods Sold (COGS) */}
              <div className="p-5 bg-slate-50/50">
                <div className="flex items-center justify-between font-bold text-sm text-slate-900 mb-3">
                  <span className="flex items-center gap-2 text-amber-700">
                    <PackageCheck className="w-4 h-4" />
                    II. COST OF GOODS SOLD (COGS / MEDICAL CONSUMPTION)
                  </span>
                  <span className="text-amber-700">-{formatCurrency(pnlData.cogs.totalCogs)}</span>
                </div>
                <div className="space-y-2 pl-4 text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span>Inward Pharmaceuticals & Surgical Consumables (GRN Receipts):</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.cogs.grnInwardReceipts)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span>Direct Emergency Medicine & Oxygen Cylinder Purchases:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.cogs.directPurchases)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-emerald-700 font-semibold">
                    <span>Less: Supplier Rejections & Return Credits (Debit Notes Issued):</span>
                    <span>-{formatCurrency(pnlData.cogs.debitNoteDeductions)}</span>
                  </div>
                </div>
              </div>

              {/* Gross Margin Row */}
              <div className="p-4 bg-emerald-50/70 flex justify-between font-extrabold text-sm text-emerald-900">
                <span>GROSS OPERATING PROFIT MARGIN ({pnlData.grossMarginPercent}%)</span>
                <span>{formatCurrency(pnlData.grossProfit)}</span>
              </div>

              {/* Section 3: Operating Overhead Expenses */}
              <div className="p-5">
                <div className="flex items-center justify-between font-bold text-sm text-slate-900 mb-3">
                  <span className="flex items-center gap-2 text-rose-700">
                    <TrendingDown className="w-4 h-4" />
                    III. OPERATING OVERHEAD EXPENSES (OPEX)
                  </span>
                  <span className="text-rose-700">-{formatCurrency(pnlData.expenses.totalExpenses)}</span>
                </div>
                <div className="space-y-2 pl-4 text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Clinical, Specialist & Nursing Staff Payroll (HRM):</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.expenses.staffPayroll)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Hospital Electricity Grid, Generator Fuel & Water Utilities:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.expenses.hospitalUtilities)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Biomedical Imaging Equipment AMC & Calibration (MRI/Cath Lab):</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.expenses.medicalEquipmentMaintenance)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>NABH Administrative, Housekeeping & Waste Disposal Overheads:</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pnlData.expenses.adminAndFacilityOverhead)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 4: Operating Income & Taxes */}
              <div className="p-5 bg-slate-50/50">
                <div className="space-y-2 pl-4 text-slate-700">
                  <div className="flex justify-between py-1 font-bold text-slate-900">
                    <span>Operating Profit Before Depreciation & Tax (EBITDA):</span>
                    <span>{formatCurrency(pnlData.operatingIncome)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600 border-b border-slate-200">
                    <span>Less: Biomedical Equipment & Building Depreciation:</span>
                    <span>-{formatCurrency(pnlData.depreciation)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span>Less: Provision for Healthcare Institutional Income Tax:</span>
                    <span>-{formatCurrency(pnlData.taxProvision)}</span>
                  </div>
                </div>
              </div>

              {/* Final Net Profit */}
              <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex justify-between font-extrabold text-base rounded-b-2xl">
                <span>NET HOSPITAL SURPLUS (PROFIT FOR THE PERIOD)</span>
                <span>{formatCurrency(pnlData.netProfit)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 8: BALANCE SHEET                                         */}
      {/* ============================================================ */}
      {activeTab === 'balance_sheet' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase text-emerald-600 tracking-wider">
                Double-Entry Statement of Financial Position
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Balance Sheet &bull; As at {balanceSheetData.asOfDate}
              </h2>
              <p className="text-xs text-slate-500">
                Verification of Total Assets against Total Liabilities & Hospital Trust Capital Fund.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-700" />
                Double-Entry Status: Balanced (₹0.00 Diff)
              </span>
              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Print Balance Sheet
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* ASSETS COLUMN */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-sky-600" />
                  Assets
                </h3>
                <span className="font-extrabold text-slate-900 text-sm">
                  {formatCurrency(balanceSheetData.assets.totalAssets)}
                </span>
              </div>

              {/* Current Assets */}
              <div>
                <h4 className="font-bold text-xs text-sky-700 uppercase mb-2">1. Current Assets</h4>
                <div className="space-y-2 text-xs font-medium pl-3 border-l-2 border-sky-100">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Cash & Reconciled Bank Treasury Balances:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.currentAssets.cashAndBank)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Accounts Receivable (Patient Billing Dues):</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.currentAssets.accountsReceivable)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Pharmaceuticals & Surgical Stock (Inventory):</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.currentAssets.inventoryValuation)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-700">Other Prepaid Expenses & Deposits:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.currentAssets.otherCurrentAssets)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-sky-900 text-[11px]">
                    <span>Total Current Assets:</span>
                    <span>{formatCurrency(balanceSheetData.assets.currentAssets.totalCurrentAssets)}</span>
                  </div>
                </div>
              </div>

              {/* Non-Current / Fixed Assets */}
              <div>
                <h4 className="font-bold text-xs text-sky-700 uppercase mb-2">2. Non-Current / Fixed Assets</h4>
                <div className="space-y-2 text-xs font-medium pl-3 border-l-2 border-sky-100">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Biomedical Diagnostic Equipment (MRI, CT, Cath Lab):</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.nonCurrentAssets.biomedicalEquipment)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Hospital Real Estate & Inpatient Infrastructure:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.nonCurrentAssets.hospitalInfrastructure)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Furniture, OT Fixtures & Ambulances:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.assets.nonCurrentAssets.furnitureAndFixtures)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-rose-600 font-semibold">
                    <span>Less: Accumulated Machinery Depreciation:</span>
                    <span>
                      -{formatCurrency(balanceSheetData.assets.nonCurrentAssets.lessAccumulatedDepreciation)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-sky-900 text-[11px]">
                    <span>Total Non-Current Assets:</span>
                    <span>{formatCurrency(balanceSheetData.assets.nonCurrentAssets.totalNonCurrentAssets)}</span>
                  </div>
                </div>
              </div>

              {/* Assets Total Row */}
              <div className="pt-3 border-t-2 border-slate-300 flex justify-between font-extrabold text-sm text-slate-900 bg-slate-50 p-3 rounded-xl">
                <span>TOTAL HOSPITAL ASSETS</span>
                <span className="text-sky-700">
                  {formatCurrency(balanceSheetData.assets.totalAssets)}
                </span>
              </div>
            </div>

            {/* LIABILITIES & CAPITAL COLUMN */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Scale className="w-4 h-4 text-emerald-600" />
                  Liabilities & Equity
                </h3>
                <span className="font-extrabold text-slate-900 text-sm">
                  {formatCurrency(balanceSheetData.totalLiabilitiesAndEquity)}
                </span>
              </div>

              {/* Current Liabilities */}
              <div>
                <h4 className="font-bold text-xs text-amber-700 uppercase mb-2">1. Current Liabilities</h4>
                <div className="space-y-2 text-xs font-medium pl-3 border-l-2 border-amber-100">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700 font-semibold">Accounts Payable (Vendor Bills Due):</span>
                    <span className="font-bold text-rose-600">
                      {formatCurrency(balanceSheetData.liabilities.currentLiabilities.accountsPayable)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Accrued Staff Payroll & Employee Benefits:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.liabilities.currentLiabilities.accruedStaffPayroll)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-700">Statutory Tax & GST Payable:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.liabilities.currentLiabilities.statutoryTaxPayable)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-amber-900 text-[11px]">
                    <span>Total Current Liabilities:</span>
                    <span>
                      {formatCurrency(balanceSheetData.liabilities.currentLiabilities.totalCurrentLiabilities)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Long Term Debt */}
              <div>
                <h4 className="font-bold text-xs text-amber-700 uppercase mb-2">2. Long-Term Liabilities</h4>
                <div className="space-y-2 text-xs font-medium pl-3 border-l-2 border-amber-100">
                  <div className="flex justify-between py-1">
                    <span className="text-slate-700">Healthcare Infrastructure Expansion Term Loans:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.liabilities.longTermLiabilities.healthcareTermLoans)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-amber-900 text-[11px]">
                    <span>Total Long-Term Liabilities:</span>
                    <span>
                      {formatCurrency(balanceSheetData.liabilities.longTermLiabilities.totalLongTermLiabilities)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Equity & Reserves */}
              <div>
                <h4 className="font-bold text-xs text-emerald-700 uppercase mb-2">3. Hospital Equity & Capital</h4>
                <div className="space-y-2 text-xs font-medium pl-3 border-l-2 border-emerald-100">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Hospital Trust Capital Fund / Equity:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.equity.hospitalTrustCapital)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">Retained Earnings / General Reserves:</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(balanceSheetData.equity.retainedEarnings)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-emerald-700 font-bold">
                    <span>Current Period Net Surplus (Transferred from P&L):</span>
                    <span>{formatCurrency(balanceSheetData.equity.currentPeriodSurplus)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-emerald-900 text-[11px]">
                    <span>Total Hospital Equity:</span>
                    <span>{formatCurrency(balanceSheetData.equity.totalEquity)}</span>
                  </div>
                </div>
              </div>

              {/* Liabilities & Equity Total Row */}
              <div className="pt-3 border-t-2 border-slate-300 flex justify-between font-extrabold text-sm text-slate-900 bg-slate-50 p-3 rounded-xl">
                <span>TOTAL LIABILITIES & EQUITY</span>
                <span className="text-emerald-700">
                  {formatCurrency(balanceSheetData.totalLiabilitiesAndEquity)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 9: GENERAL LEDGER & CASH FLOW                            */}
      {/* ============================================================ */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          {/* Segmented Switch: Supplier-Wise Ledger vs General Ledger */}
          <div className="bg-white dark:bg-zinc-950 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 gap-1">
              <button
                type="button"
                onClick={() => setLedgerSubTab('supplier')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  ledgerSubTab === 'supplier'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Supplier-Wise Ledger ({supplierLedgerSummary.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerSubTab('general')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  ledgerSubTab === 'general'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                General Ledger ({transactions.length})
              </button>
            </div>

            {ledgerSubTab === 'supplier' && (
              <div className="flex flex-wrap items-center gap-2">
                <SearchableSelect
                  value={selectedSupplierLedger}
                  onChange={setSelectedSupplierLedger}
                  placeholder="All Suppliers"
                  searchPlaceholder="Search supplier..."
                  className="w-52"
                  buttonClassName="py-1.5 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Suppliers' },
                    ...supplierLedgerSummary.map((s) => ({
                      value: s.vendorName,
                      label: s.vendorName,
                      sublabel: `Due: ${formatCurrency(s.balanceDue)}`,
                    })),
                  ]}
                />
                {selectedSupplierLedger !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSupplierLedger('all')}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    All Suppliers
                  </button>
                )}
              </div>
            )}
          </div>

          {ledgerSubTab === 'supplier' && selectedSupplierLedger !== 'all' && (
            <div className="space-y-4">
              {/* Single Supplier Statement Header Banner */}
              <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedSupplierLedger('all')}
                    aria-label="Back to All Suppliers"
                    className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedSupplierLedger}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Supplier Account Statement · Opening Bal, Debit, Credit &amp; Closing Bal
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={singleSupplierStatement.closingBalance > 0 ? 'warning' : 'success'}>
                    {singleSupplierStatement.closingBalance > 0 ? 'Payable Due' : 'Account Settled'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Statement
                  </button>
                </div>
              </div>

              {/* Single Supplier Summary Strip: Opening Bal, Debit, Credit, Closing Bal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Opening Balance</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {formatCurrency(singleSupplierStatement.openingBalance)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Brought forward payable</p>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Debit</p>
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {formatCurrency(singleSupplierStatement.totalDebit)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Payments &amp; Debit Notes</p>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Credit</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
                    {formatCurrency(singleSupplierStatement.totalCredit)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Gross Purchase Bills</p>
                </div>
                <div className="bg-blue-50/40 dark:bg-blue-950/20 p-4 rounded-xl border border-blue-200 dark:border-blue-900/50">
                  <p className="text-[11px] font-semibold uppercase text-blue-700 dark:text-blue-400">Closing Balance</p>
                  <p className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
                    {formatCurrency(singleSupplierStatement.closingBalance)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Opening + Credit − Debit</p>
                </div>
              </div>

              {/* Chronological Statement Table */}
              <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                <div className="p-4 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ledger Statement — {selectedSupplierLedger}
                    </h4>
                    <p className="text-xs text-slate-500">
                      Purchase Bills (Credit), Debit Notes &amp; Payments (Debit) with running Closing Balance
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filter bill, payment, debit note..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-700 rounded-lg text-xs"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto max-h-[540px]">
                  <table className="w-full text-left text-xs min-w-[920px]">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 font-bold uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">S.No</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Particulars / Ref #</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Debit (₹)</th>
                        <th className="py-3 px-4 text-right">Credit (₹)</th>
                        <th className="py-3 px-4 text-right">Closing Bal (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 font-medium">
                      {/* Opening Balance Row */}
                      <tr className="bg-slate-50/80 dark:bg-zinc-900/60 font-semibold">
                        <td className="py-3 px-3 text-center text-slate-400">—</td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">Opening</td>
                        <td className="py-3 px-4 text-slate-800 dark:text-zinc-200">
                          Opening Balance Brought Forward
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="neutral" size="sm">Opening</Badge>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-400 tabular-nums">—</td>
                        <td className="py-3 px-4 text-right text-slate-400 tabular-nums">—</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          {formatCurrency(singleSupplierStatement.openingBalance)}
                        </td>
                      </tr>

                      {filteredSingleSupplierEntries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 px-4 text-center text-slate-500">
                            No data found
                          </td>
                        </tr>
                      ) : (
                        filteredSingleSupplierEntries.map((entry, idx) => (
                          <tr key={entry.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50">
                            <td className="py-3 px-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                            <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-zinc-400 tabular-nums">
                              {entry.date}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900 dark:text-white">{entry.particulars}</p>
                              {entry.refSubtext && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{entry.refSubtext}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <Badge
                                variant={
                                  entry.type === 'Purchase Bill'
                                    ? 'info'
                                    : entry.type === 'Payment'
                                    ? 'success'
                                    : 'warning'
                                }
                                size="sm"
                              >
                                {entry.type}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {entry.debit > 0 ? formatCurrency(entry.debit) : '—'}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-bold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              {entry.credit > 0 ? formatCurrency(entry.credit) : '—'}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {formatCurrency(entry.closingBal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot className="bg-blue-50/70 dark:bg-blue-950/30 border-t-2 border-slate-200 dark:border-zinc-700 font-bold text-xs">
                      <tr>
                        <td colSpan={4} className="py-3.5 px-4 text-right text-slate-800 dark:text-zinc-200 uppercase text-[11px] tracking-wide">
                          Closing Balance Totals
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatCurrency(singleSupplierStatement.totalDebit)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-blue-700 dark:text-blue-400 tabular-nums whitespace-nowrap">
                          {formatCurrency(singleSupplierStatement.totalCredit)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                          {formatCurrency(singleSupplierStatement.closingBalance)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {ledgerSubTab === 'supplier' && selectedSupplierLedger === 'all' && (
            <div className="space-y-4">
              {/* Supplier Account Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Suppliers</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
                    {supplierLedgerSummary.length}
                  </p>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Billed</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {formatCurrency(supplierLedgerSummary.reduce((s, v) => s + v.totalBilled, 0))}
                  </p>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Paid</p>
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {formatCurrency(supplierLedgerSummary.reduce((s, v) => s + v.totalPaid, 0))}
                  </p>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Balance Due</p>
                  <p className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
                    {formatCurrency(supplierLedgerSummary.reduce((s, v) => s + v.balanceDue, 0))}
                  </p>
                </div>
              </div>

              {/* Clickable Supplier Cards */}
              {supplierLedgerSummary.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {supplierLedgerSummary.map((sup) => {
                    const active = selectedSupplierLedger === sup.vendorName;
                    return (
                      <button
                        key={sup.vendorName}
                        type="button"
                        onClick={() =>
                          setSelectedSupplierLedger(active ? 'all' : sup.vendorName)
                        }
                        className={`text-left p-4 rounded-xl border transition-all ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500'
                            : 'bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                              {sup.vendorName}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {sup.billCount} bill{sup.billCount === 1 ? '' : 's'} · Last: {sup.lastDate || '—'}
                            </p>
                          </div>
                          <Badge variant={sup.balanceDue > 0 ? 'warning' : 'success'} size="sm">
                            {sup.balanceDue > 0 ? 'Due' : 'Settled'}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-200 dark:border-zinc-800 text-[11px] tabular-nums">
                          <div>
                            <span className="text-slate-400 block">Billed</span>
                            <span className="font-semibold text-slate-800 dark:text-zinc-200">
                              {formatCurrency(sup.totalBilled)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Paid</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(sup.totalPaid)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Balance</span>
                            <span className="font-semibold text-rose-700 dark:text-rose-400">
                              {formatCurrency(sup.balanceDue)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Supplier-Wise Ledger Detail Table */}
              <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                <div className="p-4 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedSupplierLedger === 'all'
                        ? 'All Suppliers — Ledger Statements'
                        : `Ledger Statement — ${selectedSupplierLedger}`}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Billed credits, payments settled, and outstanding supplier payables
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search supplier, bill, PO or GRN..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg text-xs"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[920px]">
                    <thead className="bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 font-bold uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">S.No</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Bill / Invoice</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4">PO / GRN</th>
                        <th className="py-3 px-4 text-right">Billed (₹)</th>
                        <th className="py-3 px-4 text-right">Paid (₹)</th>
                        <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 font-medium">
                      {filteredSupplierLedgerBills.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 px-4 text-center text-slate-500">
                            No supplier ledger entries found.
                          </td>
                        </tr>
                      ) : (
                        filteredSupplierLedgerBills.map((b, idx) => (
                          <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50">
                            <td className="py-3 px-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                            <td className="py-3 px-4 whitespace-nowrap text-slate-600 tabular-nums">{b.billDate}</td>
                            <td className="py-3 px-4">
                              <p className="font-mono font-bold text-blue-700 dark:text-blue-400">{b.billNumber}</p>
                              <p className="text-[11px] font-mono text-slate-500">{b.vendorInvoiceNo}</p>
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{b.vendorName}</td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                              <div>{b.poNumber || '—'}</div>
                              <div>{b.grnNumber || '—'}</div>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-slate-900 dark:text-white">
                              {formatCurrency(b.netPayable)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(b.paidAmount)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-bold text-rose-700 dark:text-rose-400">
                              {formatCurrency(b.balanceDue)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <Badge
                                variant={
                                  b.status === 'paid'
                                    ? 'success'
                                    : b.status === 'partially_paid'
                                    ? 'warning'
                                    : 'danger'
                                }
                                size="sm"
                              >
                                {b.status.replace(/_/g, ' ')}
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
          )}

          {ledgerSubTab === 'general' && (
          <>
          {/* Chart: Cash Flow Trends */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-800">
                  Hospital Operating Cash Flow & Ledger Inflows
                </h2>
                <p className="text-xs text-slate-500">Gross Clinical Revenue vs Operating Overhead Expenses</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                FY 2026 Monthly Trend
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={financialTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e11d48" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={(val) => `₹${(val / 100000).toFixed(1)}L`}
                  />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(val)}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '11px',
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Clinical Revenue"
                    stroke="#059669"
                    fillOpacity={1}
                    fill="url(#incomeGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Hospital Expenses"
                    stroke="#e11d48"
                    fillOpacity={1}
                    fill="url(#expenseGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* General Ledger Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter general ledger records..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(['all', 'income', 'expense'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTypeFilter(filter)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      typeFilter === filter
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Ref Code</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{tx.ref}</td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">{tx.date}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold text-slate-700 text-[11px]">
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-800">{tx.description}</td>
                    <td className="py-3.5 px-4 text-slate-500">{tx.paymentChannel}</td>
                    <td
                      className={`py-3.5 px-4 text-right font-bold ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* MODALS                                                       */}
      {/* ============================================================ */}

      {/* Modal: Record Payment Against Bill */}
      {selectedBillForPayment && (
        <Modal
          isOpen={!!selectedBillForPayment}
          onClose={() => setSelectedBillForPayment(null)}
          title={`Record Payment Against Bill: ${selectedBillForPayment.billNumber}`}
          subtitle={`Payee: ${selectedBillForPayment.vendorName} &bull; Inv: ${selectedBillForPayment.vendorInvoiceNo}`}
          maxWidth="lg"
        >
          <form onSubmit={handleRecordPayment} className="space-y-4 text-xs font-medium">
            {/* Bill Summary Alert */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Gross Billed</span>
                <p className="font-bold text-slate-800">{formatCurrency(selectedBillForPayment.grossAmount)}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Debit Note Deducted</span>
                <p className="font-bold text-amber-700">
                  {selectedBillForPayment.debitNoteDeduction > 0
                    ? `-${formatCurrency(selectedBillForPayment.debitNoteDeduction)}`
                    : '₹0.00'}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Already Paid</span>
                <p className="font-bold text-emerald-700">{formatCurrency(selectedBillForPayment.paidAmount)}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Balance Due Now</span>
                <p className="font-extrabold text-rose-600 text-sm">
                  {formatCurrency(selectedBillForPayment.balanceDue)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Payment Amount to Disburse (₹)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={selectedBillForPayment.balanceDue}
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, amount: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Payment Mode</label>
                <select
                  value={paymentForm.paymentMode}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({
                      ...prev,
                      paymentMode: e.target.value as PurchaseBillPayment['paymentMode'],
                    }))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Bank Transfer (RTGS/NEFT)">Bank Transfer (RTGS/NEFT)</option>
                  <option value="Cheque">Corporate Cheque</option>
                  <option value="UPI">Direct Corporate UPI</option>
                  <option value="Direct Debit">Direct Debit / Standing Instruction</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Treasury Bank Account</label>
                <select
                  value={paymentForm.bankAccountId}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, bankAccountId: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                >
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName} - {b.accountName} ({formatCurrency(b.currentStatementBalance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">UTR / Cheque / Ref Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RTGS-HDFC-991201"
                  value={paymentForm.referenceNo}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, referenceNo: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Payment Notes / Remarks</label>
              <input
                type="text"
                placeholder="Optional payment advice note..."
                value={paymentForm.notes}
                onChange={(e) =>
                  setPaymentForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="p-3 bg-emerald-50 rounded-xl text-emerald-800 text-[11px] leading-relaxed border border-emerald-200">
              <span className="font-bold block mb-0.5">Automated Multi-Module Synchronization:</span>
              Recording this payment will immediately reduce bill balance due, debit the bank account balance, record an outward cash transaction in the general ledger, and add a verified withdrawal in the Bank Reconciliation (BRS) module.
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedBillForPayment(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Confirm & Disburse Payment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: View Bill & Payment History */}
      {selectedBillForView && (
        <Modal
          isOpen={!!selectedBillForView}
          onClose={() => setSelectedBillForView(null)}
          title={`Purchase Bill: ${selectedBillForView.billNumber}`}
          subtitle={`Vendor: ${selectedBillForView.vendorName} &bull; Inv: ${selectedBillForView.vendorInvoiceNo}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs font-medium">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">GRN Reference</span>
                <p className="font-bold text-slate-800">{selectedBillForView.grnNumber || 'Direct'}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Bill Date</span>
                <p className="font-bold text-slate-800">{selectedBillForView.billDate}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Due Date</span>
                <p className="font-bold text-slate-800">{selectedBillForView.dueDate}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Payment Status</span>
                <p>
                  <Badge variant={selectedBillForView.status === 'paid' ? 'success' : 'warning'}>
                    {selectedBillForView.status.replace('_', ' ')}
                  </Badge>
                </p>
              </div>
            </div>

            {/* Clearance Audit Banner */}
            <div className={`p-3 rounded-xl border flex items-start gap-3 ${
              selectedBillForView.clearanceStatus === 'cleared'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : selectedBillForView.clearanceStatus === 'on_hold'
                ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                : 'bg-amber-50/80 border-amber-200 text-amber-900'
            }`}>
              {selectedBillForView.clearanceStatus === 'cleared' ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : selectedBillForView.clearanceStatus === 'on_hold' ? (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs uppercase tracking-wide">
                    Clearance Status: {selectedBillForView.clearanceStatus.replace('_', ' ')}
                  </span>
                  {selectedBillForView.clearedAt && (
                    <span className="text-[10px] opacity-75">Date: {selectedBillForView.clearedAt}</span>
                  )}
                </div>
                <p className="text-[11px] mt-0.5">
                  Verified by: <span className="font-semibold">{selectedBillForView.clearedBy || 'Accounts & Store Desk'}</span>
                </p>
                {selectedBillForView.clearanceNotes && (
                  <p className="text-[11px] italic mt-1 opacity-90">
                    &ldquo;{selectedBillForView.clearanceNotes}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Gross Billed Subtotal (with GST):</span>
                <span className="font-bold text-slate-800">{formatCurrency(selectedBillForView.grossAmount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 text-amber-700">
                <span>Less: Debit Note Deduction ({selectedBillForView.linkedDebitNoteNo || 'None'}):</span>
                <span className="font-bold">
                  {selectedBillForView.debitNoteDeduction > 0
                    ? `-${formatCurrency(selectedBillForView.debitNoteDeduction)}`
                    : '₹0.00'}
                </span>
              </div>
              <div className="flex justify-between py-1 font-bold text-slate-900 border-b border-slate-100">
                <span>Net Payable Amount:</span>
                <span>{formatCurrency(selectedBillForView.netPayable)}</span>
              </div>
              <div className="flex justify-between py-1 text-emerald-700">
                <span>Total Amount Disbursed (Paid):</span>
                <span className="font-bold">{formatCurrency(selectedBillForView.paidAmount)}</span>
              </div>
              <div className="flex justify-between py-1 text-rose-600 font-extrabold text-sm pt-1">
                <span>Outstanding Balance Due:</span>
                <span>{formatCurrency(selectedBillForView.balanceDue)}</span>
              </div>
            </div>

            {/* Payment History Audit Trail */}
            <div>
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-indigo-600" />
                Payment Audit Trail ({selectedBillForView.payments.length} Settlements)
              </h4>

              {selectedBillForView.payments.length === 0 ? (
                <div className="p-4 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  No payments recorded yet. Click "Pay Against Bill" to disburse funds.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 font-bold text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Payment #</th>
                        <th className="py-2 px-3">Mode & UTR Ref</th>
                        <th className="py-2 px-3">Bank Source</th>
                        <th className="py-2 px-3 text-right">Amount Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedBillForView.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 text-slate-600">{p.paymentDate}</td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">{p.paymentNumber}</td>
                          <td className="py-2 px-3">
                            <span className="font-semibold text-slate-800">{p.paymentMode}</span>
                            <span className="block text-[10px] text-slate-400 font-mono">{p.referenceNo}</span>
                          </td>
                          <td className="py-2 px-3 text-slate-600">{p.bankAccountName}</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-700">
                            {formatCurrency(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const b = selectedBillForView;
                    setSelectedBillForView(null);
                    handleOpenEditBillModal(b);
                  }}
                  className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl font-bold flex items-center gap-1.5 transition-colors"
                >
                  <FileEdit className="w-4 h-4" />
                  Update / Clear Bill
                </button>

                {selectedBillForView.balanceDue > 0 && (
                  <button
                    onClick={() => {
                      const b = selectedBillForView;
                      setSelectedBillForView(null);
                      handleOpenPaymentModal(b);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-xs"
                  >
                    <CreditCard className="w-4 h-4" />
                    Pay Remaining {formatCurrency(selectedBillForView.balanceDue)}
                  </button>
                )}
              </div>

              <button
                onClick={() => setSelectedBillForView(null)}
                className="px-4 py-2 bg-slate-800 text-white rounded-xl font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Update & Clear Inward Purchase Bill */}
      {selectedBillForEdit && (
        <Modal
          isOpen={!!selectedBillForEdit}
          onClose={() => setSelectedBillForEdit(null)}
          title={`Update & Clear Purchase Bill: ${selectedBillForEdit.billNumber}`}
          subtitle={`Supplier: ${selectedBillForEdit.vendorName} &bull; Linked GRN: ${selectedBillForEdit.grnNumber || 'Direct'}`}
          maxWidth="2xl"
        >
          <form onSubmit={handleSaveBillEdit} className="space-y-4 text-xs font-medium">
            {/* Row 1: Vendor, Invoice Number, Department */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Vendor / Supplier</label>
                <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-800 font-bold truncate">
                  {selectedBillForEdit.vendorName}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Vendor Invoice #</label>
                <input
                  type="text"
                  required
                  value={billEditForm.vendorInvoiceNo}
                  onChange={(e) => setBillEditForm((prev) => ({ ...prev, vendorInvoiceNo: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Cost Center / Dept</label>
                <input
                  type="text"
                  value={billEditForm.department}
                  onChange={(e) => setBillEditForm((prev) => ({ ...prev, department: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Row 2: Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Bill Date (DD-MM-YYYY)</label>
                <input
                  type="text"
                  required
                  value={billEditForm.billDate}
                  onChange={(e) => setBillEditForm((prev) => ({ ...prev, billDate: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Payment Due Date (DD-MM-YYYY)</label>
                <input
                  type="text"
                  required
                  value={billEditForm.dueDate}
                  onChange={(e) => setBillEditForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Row 3: Financial Numbers */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block mb-2">
                Inward Purchase Bill Financials & Tax Adjustments
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Subtotal (Taxable ₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={billEditForm.subtotal}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, subtotal: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">GST / Tax Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={billEditForm.taxAmount}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, taxAmount: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">Freight / Adjustments (₹)</label>
                  <input
                    type="number"
                    value={billEditForm.freightOrAdjustments}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, freightOrAdjustments: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-amber-700 font-medium mb-1">Debit Note Deduction (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={billEditForm.debitNoteDeduction}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, debitNoteDeduction: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-bold text-amber-800 focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Live Computation Preview */}
              <div className="mt-3 pt-3 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block text-[10px]">Gross Billed:</span>
                  <span className="font-bold text-slate-800">
                    {formatCurrency(Number(billEditForm.subtotal) + Number(billEditForm.taxAmount))}
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block text-[10px]">Net Payable:</span>
                  <span className="font-bold text-indigo-700">
                    {formatCurrency(
                      Math.max(
                        0,
                        Number(billEditForm.subtotal) +
                          Number(billEditForm.taxAmount) +
                          Number(billEditForm.freightOrAdjustments) -
                          Number(billEditForm.debitNoteDeduction)
                      )
                    )}
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block text-[10px]">Paid Amount:</span>
                  <span className="font-bold text-emerald-600">
                    {formatCurrency(selectedBillForEdit.paidAmount)}
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block text-[10px]">Balance Due:</span>
                  <span className="font-extrabold text-rose-600">
                    {formatCurrency(
                      Math.max(
                        0,
                        Number(billEditForm.subtotal) +
                          Number(billEditForm.taxAmount) +
                          Number(billEditForm.freightOrAdjustments) -
                          Number(billEditForm.debitNoteDeduction) -
                          selectedBillForEdit.paidAmount
                      )
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Clearance Verification Box */}
            <div className="bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-100 space-y-3">
              <div>
                <label className="block text-slate-800 font-bold mb-1.5 text-xs uppercase tracking-wider">
                  3-Way Match & Clearance Verification Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setBillEditForm((prev) => ({ ...prev, clearanceStatus: 'cleared' }))}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      billEditForm.clearanceStatus === 'cleared'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Cleared & Verified
                  </button>

                  <button
                    type="button"
                    onClick={() => setBillEditForm((prev) => ({ ...prev, clearanceStatus: 'pending_clearance' }))}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      billEditForm.clearanceStatus === 'pending_clearance'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-700'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    Pending Clearance
                  </button>

                  <button
                    type="button"
                    onClick={() => setBillEditForm((prev) => ({ ...prev, clearanceStatus: 'on_hold' }))}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      billEditForm.clearanceStatus === 'on_hold'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4" />
                    On Hold / Disputed
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cleared / Verified By</label>
                  <input
                    type="text"
                    value={billEditForm.clearedBy}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, clearedBy: e.target.value }))}
                    placeholder="e.g. Chief Pharmacist Vikram Patel"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Clearance Audit Notes</label>
                  <input
                    type="text"
                    value={billEditForm.clearanceNotes}
                    onChange={(e) => setBillEditForm((prev) => ({ ...prev, clearanceNotes: e.target.value }))}
                    placeholder="e.g. PO price verified with accepted batch"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">General Notes / Remarks</label>
              <input
                type="text"
                value={billEditForm.notes}
                onChange={(e) => setBillEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Optional notes..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedBillForEdit(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Update Bill & Save Clearance
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal 3: Issue Debit Note */}
      <Modal
        isOpen={isNewDebitNoteModalOpen}
        onClose={() => setIsNewDebitNoteModalOpen(false)}
        title="Issue Debit Note to Supplier"
        subtitle="Automatically adjusts the linked Purchase Bill and reverses returned stock from Pharmacy Inventory"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateDebitNote} className="space-y-4 text-xs font-medium">
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-blue-800 dark:text-blue-300 text-[11px]">
            Raising a Debit Note will automatically <strong>adjust the linked Purchase Bill payable</strong> and <strong>reverse the returned quantity from Pharmacy Inventory</strong>.
          </div>

          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">Vendor / Supplier *</label>
            <SearchableSelect
              value={dnForm.vendorName}
              onChange={(val) =>
                setDnForm((prev) => ({
                  ...prev,
                  vendorName: val,
                  billId: '',
                  grnNumber: '',
                  vendorInvoiceRef: '',
                }))
              }
              placeholder="Select supplier..."
              searchPlaceholder="Search supplier..."
              options={vendors.map((v) => ({
                value: v.name,
                label: v.name,
                sublabel: v.gstin ? `GSTIN: ${v.gstin}` : undefined,
              }))}
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
              Link Purchase Bill to Adjust (Optional)
            </label>
            <SearchableSelect
              value={dnForm.billId}
              onChange={(val) => {
                const bill = purchaseBills.find((b) => b.id === val);
                setDnForm((prev) => ({
                  ...prev,
                  billId: val,
                  grnNumber: bill?.grnNumber || prev.grnNumber,
                  vendorInvoiceRef: bill?.vendorInvoiceNo || prev.vendorInvoiceRef,
                  vendorName: bill?.vendorName || prev.vendorName,
                }));
              }}
              placeholder="Auto-match open bill or select specific bill..."
              searchPlaceholder="Search bill no, invoice or GRN..."
              options={[
                { value: '', label: 'Auto-match open bill for supplier' },
                ...purchaseBills
                  .filter((b) => !dnForm.vendorName || b.vendorName === dnForm.vendorName)
                  .map((b) => ({
                    value: b.id,
                    label: `${b.billNumber} (${b.vendorInvoiceNo})`,
                    sublabel: `Due: ${formatCurrency(b.balanceDue)} · ${b.grnNumber || 'No GRN'}`,
                  })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">GRN Reference (Optional)</label>
              <input
                type="text"
                placeholder="e.g. GRN-2026-101"
                value={dnForm.grnNumber}
                onChange={(e) => setDnForm((prev) => ({ ...prev, grnNumber: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">Vendor Invoice Ref</label>
              <input
                type="text"
                placeholder="e.g. INV-CIP-88412"
                value={dnForm.vendorInvoiceRef}
                onChange={(e) => setDnForm((prev) => ({ ...prev, vendorInvoiceRef: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
              Returned Item (Reverses Inventory Stock)
            </label>
            <SearchableSelect
              value={dnForm.itemName}
              onChange={(val) => {
                const inv = pharmacyItems.find((p) => p.name === val);
                setDnForm((prev) => ({
                  ...prev,
                  itemName: val,
                  unitPrice: inv ? inv.unitPrice : prev.unitPrice,
                }));
              }}
              placeholder="Select inventory item..."
              searchPlaceholder="Search medicine or item..."
              options={pharmacyItems.map((p) => ({
                value: p.name,
                label: p.name,
                sublabel: `In stock: ${p.stockQuantity} · ₹${p.unitPrice}`,
              }))}
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">Reason for Debit Note *</label>
            <input
              type="text"
              required
              value={dnForm.reason}
              onChange={(e) => setDnForm((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="e.g. Broken cold-chain vials / damaged outer blister"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">Returned Qty</label>
              <input
                type="number"
                min={1}
                required
                value={dnForm.rejectedQty}
                onChange={(e) => setDnForm((prev) => ({ ...prev, rejectedQty: Number(e.target.value) }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">Unit Rate ₹</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={dnForm.unitPrice}
                onChange={(e) => setDnForm((prev) => ({ ...prev, unitPrice: Number(e.target.value) }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">GST %</label>
              <input
                type="number"
                min={0}
                value={dnForm.taxPercent}
                onChange={(e) => setDnForm((prev) => ({ ...prev, taxPercent: Number(e.target.value) }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/50 flex justify-between font-bold text-amber-900 dark:text-amber-300">
            <span>Total Deduction Amount:</span>
            <span className="tabular-nums">
              {formatCurrency(dnForm.rejectedQty * dnForm.unitPrice * (1 + dnForm.taxPercent / 100))}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsNewDebitNoteModalOpen(false)}
              className="px-4 py-2 border border-slate-200 dark:border-zinc-700 rounded-xl text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs"
            >
              Issue Debit Note
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Upload Bank Statement */}
      <Modal
        isOpen={isUploadStatementModalOpen}
        onClose={() => setIsUploadStatementModalOpen(false)}
        title="Upload Bank Statement to Reconcile (BRS)"
        subtitle="Ingest e-statement from HDFC, SBI, ICICI or Axis Bank to auto-match with hospital ledger"
        maxWidth="md"
      >
        <div className="space-y-4 text-xs font-medium">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUploadSimulate}
            accept=".csv,.xlsx,.xls,.txt"
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-sky-300 hover:border-sky-500 bg-sky-50/50 hover:bg-sky-50 rounded-2xl p-8 text-center cursor-pointer transition-all"
          >
            <UploadCloud className="w-10 h-10 text-sky-600 mx-auto mb-2 animate-bounce" />
            <p className="font-bold text-slate-900 text-sm">
              Click to select bank statement file
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Supports CSV, Excel (.xlsx, .xls), or standard banking text statements
            </p>
          </div>

          {isUploading && (
            <div className="p-4 bg-slate-50 rounded-xl text-center space-y-2">
              <div className="w-5 h-5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="font-bold text-slate-800">Parsing and matching entries...</p>
            </div>
          )}

          <div className="p-3 bg-slate-100 rounded-xl text-slate-600 text-[11px] leading-relaxed">
            <span className="font-bold text-slate-800 block mb-0.5">Automated BRS Engine:</span>
            Matches withdrawals against vendor bills and payroll; matches deposits against daily OPD cash, POS swipe settlements, and TPA claims.
          </div>
        </div>
      </Modal>

      {/* Modal 5: Record Transaction (General Ledger) */}
      <Modal
        isOpen={isNewTxModalOpen}
        onClose={() => setIsNewTxModalOpen(false)}
        title="Record General Ledger Entry"
        subtitle="Post direct hospital revenue or operational overhead transaction"
        maxWidth="md"
      >
        <form onSubmit={handleAddTx} className="space-y-4 text-xs font-medium">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Transaction Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTxForm({ ...txForm, type: 'income' })}
                className={`py-2 rounded-xl border font-bold transition-all ${
                  txForm.type === 'income'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                + Income (Revenue)
              </button>
              <button
                type="button"
                onClick={() => setTxForm({ ...txForm, type: 'expense' })}
                className={`py-2 rounded-xl border font-bold transition-all ${
                  txForm.type === 'expense'
                    ? 'bg-rose-50 border-rose-500 text-rose-700'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                - Expense (Overhead)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Category</label>
            <select
              value={txForm.category}
              onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              <option value="Medical Supplies">Medical Supplies & Consumables</option>
              <option value="Patient Billing">Patient Billing (Discharges)</option>
              <option value="Pharmacy Sales">Pharmacy Sales Counter</option>
              <option value="Staff Payroll">Staff Salary & Payroll</option>
              <option value="Hospital Utilities">Hospital Utilities (Power/Oxygen)</option>
              <option value="Equipment Maintenance">Biomedical AMC Maintenance</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Amount (INR ₹)</label>
            <input
              type="number"
              required
              min={1}
              value={txForm.amount}
              onChange={(e) => setTxForm({ ...txForm, amount: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Description</label>
            <input
              type="text"
              required
              placeholder="e.g. Generator diesel supply / TPA cashless settlement"
              value={txForm.description}
              onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Payment Channel</label>
            <select
              value={txForm.paymentChannel}
              onChange={(e) => setTxForm({ ...txForm, paymentChannel: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              <option value="HDFC Bank Current A/c">HDFC Bank Current A/c</option>
              <option value="SBI Corporate Account">SBI Corporate Account</option>
              <option value="UPI / QR POS Counter">UPI / QR POS Counter</option>
              <option value="Petty Cash Safe">Petty Cash Safe</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsNewTxModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-slate-900 hover:bg-black text-white font-bold rounded-xl shadow-xs"
            >
              Post to Ledger
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 6: View PO Details (Shared modern PurchaseOrderDocument UI) */}
      {selectedPoForView && (
        <Modal
          isOpen={!!selectedPoForView}
          onClose={() => setSelectedPoForView(null)}
          title={`Purchase Order ${selectedPoForView.poNumber}`}
          subtitle={`${selectedPoForView.vendorName} · ${selectedPoForView.department} · Expected ${selectedPoForView.expectedDeliveryDate}`}
          maxWidth="3xl"
        >
          <div className="space-y-4 text-xs">
            <PurchaseOrderDocument
              po={selectedPoForView}
              hospitalProfile={hospitalProfile}
              contentId="po-print-content"
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              {isAdmin && selectedPoForView.status === 'pending_approval' && (
                <button
                  type="button"
                  onClick={() => handleApproveFinancePo(selectedPoForView)}
                  className="px-4 py-2 bg-gradient-to-br from-emerald-500 to-emerald-600 hover:opacity-90 text-white rounded-md font-medium inline-flex items-center gap-1.5 transition-opacity"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve PO
                </button>
              )}
              <button
                type="button"
                onClick={() => printDocumentContent('po-print-content', 'po-print-sheet', 'printing-po')}
                className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Print PO
              </button>
              <button
                type="button"
                onClick={() => setSelectedPoForView(null)}
                className="px-4 py-2 bg-zinc-900 dark:bg-zinc-100 hover:opacity-90 text-white dark:text-zinc-900 rounded-md font-medium transition-opacity"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal 7: View GRN Details (Modern print-ready UI) */}
      {selectedGrnForView && (
        <Modal
          isOpen={!!selectedGrnForView}
          onClose={() => setSelectedGrnForView(null)}
          title={`GRN Details · ${selectedGrnForView.grnNumber}`}
          subtitle={`${selectedGrnForView.vendorName}${selectedGrnForView.poNumber ? ` · PO: ${selectedGrnForView.poNumber}` : ''} · Challan: ${selectedGrnForView.invoiceOrChallanNo}`}
          maxWidth="3xl"
        >
          <div className="space-y-4 text-xs">
            <div id="grn-print-content" className="po-print-paper space-y-4">
              {/* Document Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                    Goods Receipt Note (GRN)
                  </p>
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-white mt-0.5">
                    {hospitalProfile?.hospitalName || 'Easy Care Hospital'}
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {hospitalProfile?.address || 'Central Receiving & Quality Inspection Desk'}
                  </p>
                  {hospitalProfile?.gstin && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      GSTIN: {hospitalProfile.gstin}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    GRN Number
                  </span>
                  <p className="font-mono font-semibold text-zinc-900 dark:text-white mt-0.5">
                    {selectedGrnForView.grnNumber}
                  </p>
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Supplier</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{selectedGrnForView.vendorName}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Challan / Invoice</span>
                  <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">
                    {selectedGrnForView.invoiceOrChallanNo}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">PO Reference</span>
                  <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">
                    {selectedGrnForView.poNumber || 'Direct Receipt'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Receipt Date</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedGrnForView.receiptDate}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Received By</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{selectedGrnForView.receivedBy}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">QC Inspected By</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{selectedGrnForView.inspectedBy}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">QC Status</span>
                  <div className="mt-0.5">
                    <Badge
                      variant={
                        selectedGrnForView.qcStatus === 'passed'
                          ? 'success'
                          : selectedGrnForView.qcStatus === 'partial_pass'
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {selectedGrnForView.qcStatus === 'passed'
                        ? 'QC Passed'
                        : selectedGrnForView.qcStatus === 'partial_pass'
                        ? 'Partial Pass'
                        : 'QC Rejected'}
                    </Badge>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Stock Updated</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">
                    {selectedGrnForView.stockUpdated ? 'Yes — Inwarded' : 'Pending'}
                  </p>
                </div>
              </div>

              {/* Received Items Table */}
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-x-auto">
                <table className="po-print-table w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-zinc-50 dark:bg-zinc-900 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                      <th className="py-2.5 px-3">Item &amp; Batch / Expiry</th>
                      <th className="py-2.5 px-3 text-center">Ordered</th>
                      <th className="py-2.5 px-3 text-center">Received</th>
                      <th className="py-2.5 px-3 text-center">Accepted</th>
                      <th className="py-2.5 px-3 text-center">Rejected</th>
                      <th className="py-2.5 px-3 text-right">Accepted Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {selectedGrnForView.items.map((i, idx) => (
                      <tr key={i.id}>
                        <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-zinc-900 dark:text-white">
                            {i.itemName}
                            {i.dose && <span className="ml-1.5 text-[11px] font-normal text-zinc-500">({i.dose})</span>}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                            <span>HSN: <strong className="text-zinc-700 dark:text-zinc-300">{i.hsnCode || '3004'}</strong></span>
                            <span>· Batch: <strong className="text-zinc-700 dark:text-zinc-300">{i.batchNumber || '—'}</strong></span>
                            <span>· Exp: <strong className="text-zinc-700 dark:text-zinc-300">{i.expiryDate || '—'}</strong></span>
                          </div>
                          {i.rejectionReason && i.rejectedQty > 0 && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                              Reason: {i.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-zinc-600 dark:text-zinc-400">
                          {i.orderedQty || 0}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums font-medium text-blue-700 dark:text-blue-400">
                          {i.receivedQty}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {i.acceptedQty}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                          {i.rejectedQty}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-zinc-900 dark:text-white">
                          {formatCurrency(i.acceptedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selectedGrnForView.hasDebitNoteGenerated && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CornerDownLeft className="w-3.5 h-3.5" />
                    Rejected / quarantined goods covered under Debit Note:
                  </span>
                  <span className="font-mono font-bold">{selectedGrnForView.debitNoteNumber}</span>
                </div>
              )}

              {selectedGrnForView.supplierInvoicePhoto && (
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 flex items-center gap-3">
                  <img
                    src={selectedGrnForView.supplierInvoicePhoto}
                    alt="Supplier invoice"
                    className="w-16 h-16 object-cover rounded-md border border-zinc-200 dark:border-zinc-700"
                  />
                  <div>
                    <p className="font-medium text-zinc-900 dark:text-white">Uploaded Supplier Invoice</p>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Ref: {selectedGrnForView.invoiceOrChallanNo}
                    </p>
                  </div>
                </div>
              )}

              {/* Totals Summary */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-md">
                  {selectedGrnForView.notes && (
                    <p>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">Notes: </span>
                      {selectedGrnForView.notes}
                    </p>
                  )}
                  {selectedGrnForView.purchaseBillNumber && (
                    <p className="mt-1">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">Linked Bill: </span>
                      <span className="font-mono text-blue-700 dark:text-blue-400">
                        {selectedGrnForView.purchaseBillNumber}
                      </span>
                    </p>
                  )}
                </div>
                <div className="w-full sm:w-80 space-y-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 p-4">
                  {selectedGrnForView.totalRejectedAmount > 0 && (
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Rejected Value</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(selectedGrnForView.totalRejectedAmount)}
                      </span>
                    </div>
                  )}
                  <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between">
                    <span className="font-medium text-blue-900 dark:text-blue-200 uppercase tracking-wide">
                      Total Accepted Value
                    </span>
                    <span className="text-base font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                      {formatCurrency(selectedGrnForView.totalAcceptedAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => printDocumentContent('grn-print-content', 'po-print-sheet', 'printing-po')}
                className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Print GRN
              </button>
              <button
                type="button"
                onClick={() => setSelectedGrnForView(null)}
                className="px-4 py-2 bg-zinc-900 dark:bg-zinc-100 hover:opacity-90 text-white dark:text-zinc-900 rounded-md font-medium transition-opacity"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal 8: View Debit Note Details */}
      {selectedDebitNoteForView && (
        <Modal
          isOpen={!!selectedDebitNoteForView}
          onClose={() => setSelectedDebitNoteForView(null)}
          title={`Debit Note: ${selectedDebitNoteForView.debitNoteNumber}`}
          subtitle={`Issued to ${selectedDebitNoteForView.vendorName} on ${selectedDebitNoteForView.issueDate}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs font-medium">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Reason for Return</span>
              <p className="font-bold text-slate-800 mt-1">{selectedDebitNoteForView.reason}</p>
            </div>

            <div className="space-y-2">
              {selectedDebitNoteForView.items.map((i) => (
                <div key={i.id} className="p-3 bg-white rounded-xl border border-slate-200 flex justify-between">
                  <div>
                    <span className="font-bold text-slate-800">{i.itemName}</span>
                    <p className="text-[11px] text-slate-500">
                      Qty Returned: {i.rejectedQty} @ {formatCurrency(i.unitPrice)}
                    </p>
                  </div>
                  <div className="text-right font-bold text-rose-600">
                    -{formatCurrency(i.totalAmount)}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex justify-between font-bold text-rose-900">
              <span>Total Payable Deduction:</span>
              <span>-{formatCurrency(selectedDebitNoteForView.totalAmount)}</span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedDebitNoteForView(null)}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-xl font-bold"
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