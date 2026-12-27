import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  PackageCheck,
  ShieldCheck,
  PlusCircle,
  Search,
  CheckCircle2,
  Share2,
  Mail,
  MessageCircle,
  Copy,
  Eye,
  Trash2,
  UploadCloud,
  Image as ImageIcon,
  Clock,
  IndianRupee,
  BookOpen,
  FileText,
  Building2,
  AlertCircle,
  Printer,
  ArrowLeft,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { GoodsReceiptNote, GrnItem, PurchaseOrder, PurchaseOrderStatus } from '../../types/hospital';
import { formatApprovalTimestamp, formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';
import { DEFAULT_PAYMENT_TERM, PAYMENT_TERMS_OPTIONS } from '../../lib/paymentTerms';
import { printDocumentContent } from '../../lib/print';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { PhotoPreviewModal } from '../common/PhotoPreviewModal';
import { PurchaseOrderDocument } from './PurchaseOrderDocument';

type Section = 'po' | 'grn' | 'clearance';
type OrderLine = {
  medicineId: string;
  hsnCode: string;
  dose: string;
  stripQty: number;
  tabletsPerStrip: number;
  quantity: number;
  price: number;
  tax: number;
};
type ReceiptLine = {
  poItemId: string;
  hsnCode: string;
  dose: string;
  stripQty: number;
  tabletsPerStrip: number;
  quantity: number;
  batch: string;
  expiry: string;
};

const today = () => formatDate(new Date().toISOString());
const isoToday = () => new Date().toISOString().slice(0, 10);
const genNumber = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

const inputCls =
  'w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500';
const labelCls = 'block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5';
const primaryBtn =
  'px-4 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-opacity inline-flex items-center gap-1.5';
const secondaryBtn =
  'px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors inline-flex items-center gap-1.5';

const blankLine = (): OrderLine => ({
  medicineId: '',
  hsnCode: '3004',
  dose: '',
  stripQty: 1,
  tabletsPerStrip: 10,
  quantity: 1,
  price: 0,
  tax: 5,
});

const labelize = (value?: string) => (value || '').replace(/_/g, ' ');

function getPoBadgeVariant(status: PurchaseOrderStatus): 'warning' | 'info' | 'success' | 'danger' | 'neutral' {
  if (status === 'completed') return 'success';
  if (status === 'approved') return 'info';
  if (status === 'partially_received') return 'warning';
  if (status === 'pending_approval') return 'warning';
  if (status === 'cancelled') return 'danger';
  return 'neutral';
}

async function readPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please select a valid image file (JPG, PNG, WebP).');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not read the selected image.'));
      img.src = url;
    });
    const scale = Math.min(1, 900 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process image.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/jpeg', 0.62);
    if (result.length > 350000) throw new Error('Image is too large even after compression. Choose a smaller photo.');
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const PharmacyProcurementView: React.FC<{ section: Section }> = ({ section }) => {
  const {
    vendors,
    purchaseOrders,
    addPurchaseOrder,
    updatePurchaseOrderStatus,
    goodsReceiptNotes,
    addGoodsReceiptNote,
    purchaseBills,
    createPurchaseBillFromGrn,
    clearPurchaseBill,
    pharmacyItems,
    hospitalProfile,
  } = useHospital();
  const { currentRole, currentUser } = useAuth();
  const { showNotification } = useNotification();

  const isAdmin = currentRole === 'super_admin';
  const actor = `${currentUser.firstName} ${currentUser.lastName}`.trim();

  // Shared UI states
  const [searchTerm, setSearchTerm] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState<'all' | 'pending_approval' | 'approved' | 'completed'>('all');
  const [clearanceTab, setClearanceTab] = useState<'queue' | 'ledger'>('queue');
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string; subtitle?: string } | null>(null);

  // Modals
  const [orderOpen, setOrderOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [viewPo, setViewPo] = useState<PurchaseOrder | null>(null);
  const [viewGrn, setViewGrn] = useState<GoodsReceiptNote | null>(null);
  const [sharePoId, setSharePoId] = useState<string | null>(null);
  const [viewBillId, setViewBillId] = useState<string | null>(null);

  // New PO form state
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [customSupplierMode, setCustomSupplierMode] = useState(false);
  const [vendor, setVendor] = useState('');
  const [contact, setContact] = useState('');
  const [gstin, setGstin] = useState('');
  const [delivery, setDelivery] = useState(isoToday());
  const [paymentTerms, setPaymentTerms] = useState(DEFAULT_PAYMENT_TERM);
  const [poNotes, setPoNotes] = useState('');
  const [lines, setLines] = useState<OrderLine[]>([]);

  // Add Medicine Modal state (for New Pharmacy PO page)
  const [addMedModalOpen, setAddMedModalOpen] = useState(false);
  const [medDraft, setMedDraft] = useState<OrderLine>(blankLine());
  const [medError, setMedError] = useState('');

  // New GRN form state
  const [poId, setPoId] = useState('');
  const [receiptLines, setReceiptLines] = useState<ReceiptLine[]>([]);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [grnNotes, setGrnNotes] = useState('');
  const [photo, setPhoto] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');

  // Filtered datasets scoped to pharmacy procurement workflow
  const orders = useMemo(
    () => (purchaseOrders || []).filter((p) => (p.department || '').toLowerCase().includes('pharmacy')),
    [purchaseOrders]
  );
  // Always read the shared PO from live state so approval details are never stale.
  const sharePo = orders.find((p) => p.id === sharePoId) || null;
  const receipts = useMemo(
    () =>
      (goodsReceiptNotes || []).filter((g) =>
        orders.some((p) => p.id === g.poId || (g.poNumber && p.poNumber === g.poNumber))
      ),
    [goodsReceiptNotes, orders]
  );

  const syncedGrnIds = useRef<Set<string>>(new Set());
  // Automatically backfill any pharmacy GRN missing its Purchase Clearance bill
  // (for example from a prior session, zero-rate order, or localStorage quota drop).
  useEffect(() => {
    receipts.forEach((grn) => {
      if (syncedGrnIds.current.has(grn.id)) return;
      const isPharmacyLinked =
        orders.some((p) => p.id === grn.poId || (grn.poNumber && p.poNumber === grn.poNumber));
      if (!isPharmacyLinked) return;
      const hasBill = purchaseBills.some(
        (b) => b.grnId === grn.id || (b.grnNumber && b.grnNumber === grn.grnNumber)
      );
      if (!hasBill) {
        syncedGrnIds.current.add(grn.id);
        try {
          createPurchaseBillFromGrn(grn.id, {
            clearanceStatus: 'pending_clearance',
            requiresLedgerPosting: true,
            department: 'Central Hospital Pharmacy',
          });
        } catch (err) {
          console.error('Failed to backfill purchase clearance bill for GRN:', grn.grnNumber, err);
        }
      }
    });
  }, [receipts, orders, purchaseBills, createPurchaseBillFromGrn]);

  const bills = useMemo(
    () =>
      (purchaseBills || []).filter(
        (b) =>
          b &&
          (b.requiresLedgerPosting ||
            (b.department || '').toLowerCase().includes('pharmacy') ||
            (b.poId && orders.some((p) => p.id === b.poId)) ||
            (b.grnId && receipts.some((g) => g.id === b.grnId)))
      ),
    [purchaseBills, orders, receipts]
  );

  const getBillInvoicePhoto = (bill: { supplierInvoicePhoto?: string; grnId?: string; grnNumber?: string }) => {
    if (bill.supplierInvoicePhoto) return bill.supplierInvoicePhoto;
    const matchedGrn = goodsReceiptNotes.find(
      (g) => (bill.grnId && g.id === bill.grnId) || (bill.grnNumber && g.grnNumber === bill.grnNumber)
    );
    return matchedGrn?.supplierInvoicePhoto;
  };
  const ledgerEntries = useMemo(
    () => bills.filter((b) => Boolean(b.supplierLedgerPostedAt)),
    [bills]
  );

  // Supplier-wise ledger aggregation
  const supplierLedgerSummary = useMemo(() => {
    const map = new Map<string, { vendorName: string; count: number; totalPayable: number; lastDate: string }>();
    ledgerEntries.forEach((b) => {
      const prev = map.get(b.vendorName);
      if (prev) {
        prev.count += 1;
        prev.totalPayable += b.netPayable;
        prev.lastDate = b.supplierLedgerPostedAt || prev.lastDate;
      } else {
        map.set(b.vendorName, {
          vendorName: b.vendorName,
          count: 1,
          totalPayable: b.netPayable,
          lastDate: b.supplierLedgerPostedAt || b.clearedAt || b.billDate,
        });
      }
    });
    return Array.from(map.values());
  }, [ledgerEntries]);

  const selectedPo = orders.find((p) => p.id === poId);
  const viewBill = purchaseBills.find((b) => b.id === viewBillId);

  const remaining = (po: PurchaseOrder, itemId: string) => {
    const ordered = po.items.find((i) => i.id === itemId)?.quantity || 0;
    const received = receipts
      .filter((g) => g.poId === po.id)
      .reduce(
        (sum, g) =>
          sum + g.items.filter((i) => i.poItemId === itemId).reduce((n, i) => n + i.acceptedQty, 0),
        0
      );
    return Math.max(0, ordered - received);
  };

  const updateLine = (index: number, patch: Partial<OrderLine>) =>
    setLines((old) => old.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  const updateReceipt = (index: number, patch: Partial<ReceiptLine>) =>
    setReceiptLines((old) => old.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  const subtotal = lines.reduce((n, l) => n + l.quantity * l.price, 0);
  const tax = lines.reduce((n, l) => n + (l.quantity * l.price * l.tax) / 100, 0);
  const netAmount = subtotal + tax;

  const openOrder = () => {
    setSelectedVendorId('');
    setCustomSupplierMode(false);
    setVendor('');
    setContact('');
    setGstin('');
    setDelivery(isoToday());
    setPaymentTerms(DEFAULT_PAYMENT_TERM);
    setPoNotes('');
    setLines([]);
    setAddMedModalOpen(false);
    setMedDraft(blankLine());
    setMedError('');
    setError('');
    setOrderOpen(true);
  };

  const supplierOptions = useMemo(() => {
    const opts = vendors.map((v) => ({
      value: v.id,
      label: v.name,
      sublabel: [v.gstin, v.phone || v.email].filter(Boolean).join(' · '),
    }));
    const seenNames = new Set(vendors.map((v) => v.name.toLowerCase()));
    purchaseOrders.forEach((po) => {
      const name = (po.vendorName || '').trim();
      if (name && !seenNames.has(name.toLowerCase())) {
        seenNames.add(name.toLowerCase());
        opts.push({
          value: `custom:${name}`,
          label: name,
          sublabel: [po.vendorGstin, po.vendorContact].filter(Boolean).join(' · ') || 'Previous PO supplier',
        });
      }
    });
    return opts;
  }, [vendors, purchaseOrders]);

  const openAddMedicineModal = () => {
    setMedDraft(blankLine());
    setMedError('');
    setAddMedModalOpen(true);
  };

  const handleAppendMedicine = (keepOpen: boolean) => {
    if (!medDraft.medicineId) {
      setMedError('Please select a medicine from the list.');
      return;
    }
    if (medDraft.quantity < 1) {
      setMedError('Quantity must be at least 1.');
      return;
    }
    if (medDraft.price < 0 || medDraft.tax < 0 || medDraft.tax > 100) {
      setMedError('Enter a valid rate and GST percentage (0–100).');
      return;
    }
    setLines((prev) => [...prev, { ...medDraft }]);
    setError('');
    if (keepOpen) {
      setMedDraft(blankLine());
      setMedError('');
    } else {
      setAddMedModalOpen(false);
    }
  };

  const handleVendorPick = (vendorId: string) => {
    setSelectedVendorId(vendorId);
    if (vendorId.startsWith('custom:')) {
      const name = vendorId.slice('custom:'.length);
      const po = purchaseOrders.find((p) => (p.vendorName || '').trim() === name);
      setVendor(name);
      setContact(po?.vendorContact || '');
      setGstin(po?.vendorGstin || '');
      return;
    }
    const v = vendors.find((item) => item.id === vendorId);
    if (v) {
      setVendor(v.name);
      setContact(v.email || v.phone || '');
      setGstin(v.gstin || '');
    }
  };

  const saveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !vendor.trim() ||
      !lines.length ||
      lines.some((l) => !l.medicineId || l.quantity < 1 || l.price < 0 || l.tax < 0 || l.tax > 100)
    ) {
      setError('Please enter a supplier name and valid medicine lines.');
      return;
    }
    const items = lines.map((l, i) => {
      const med = pharmacyItems.find((m) => m.id === l.medicineId)!;
      const effectiveStrips = Math.max(1, Number(l.stripQty) || l.quantity);
      const effectiveTabsPerStrip = Math.max(1, Number(l.tabletsPerStrip) || 1);
      const effectiveTabletQty = effectiveStrips * effectiveTabsPerStrip;
      const lineSub = l.quantity * l.price;
      const lineTax = (lineSub * l.tax) / 100;
      return {
        id: `poi-${Date.now()}-${i}`,
        itemName: med.name,
        category: 'Pharmaceuticals' as const,
        hsnCode: l.hsnCode.trim() || med.hsnCode || '3004',
        dose: l.dose.trim() || med.dose || undefined,
        stripQty: effectiveStrips,
        tabletsPerStrip: effectiveTabsPerStrip,
        tabletQty: effectiveTabletQty,
        quantity: l.quantity,
        unit: 'Strips',
        unitPrice: l.price,
        taxRatePercent: l.tax,
        taxAmount: lineTax,
        totalPrice: lineSub + lineTax,
      };
    });
    addPurchaseOrder({
      poNumber: genNumber('PO'),
      vendorName: vendor.trim(),
      vendorContact: contact.trim(),
      vendorGstin: gstin.trim(),
      orderDate: today(),
      expectedDeliveryDate: formatDate(delivery),
      department: 'Central Hospital Pharmacy',
      items,
      subtotal,
      taxTotal: tax,
      discountTotal: 0,
      grandTotal: netAmount,
      paymentTerms: paymentTerms || DEFAULT_PAYMENT_TERM,
      notes: poNotes.trim() || undefined,
      status: 'pending_approval',
      createdBy: actor,
    });
    setOrderOpen(false);
    showNotification('Purchase order created and submitted for admin approval.', 'success');
  };

  const handleApprovePo = (po: PurchaseOrder) => {
    const approvedAt = formatApprovalTimestamp();
    updatePurchaseOrderStatus(po.id, 'approved', actor, approvedAt);
    if (viewPo?.id === po.id) {
      setViewPo({ ...po, status: 'approved', approvedBy: actor, approvedAt });
    }
    showNotification(`Purchase Order ${po.poNumber} approved by ${actor}.`, 'success');
  };

  const choosePo = (id: string) => {
    setPoId(id);
    const po = orders.find((p) => p.id === id);
    setReceiptLines(
      po
        ? po.items.map((i) => {
            const rem = remaining(po, i.id);
            const tps = i.tabletsPerStrip || 10;
            return {
              poItemId: i.id,
              hsnCode: i.hsnCode || '3004',
              dose: i.dose || '',
              stripQty: i.stripQty ?? rem,
              tabletsPerStrip: tps,
              quantity: rem,
              batch: '',
              expiry: '',
            };
          })
        : []
    );
    setError('');
  };

  const openReceipt = () => {
    setPoId('');
    setReceiptLines([]);
    setInvoiceNo('');
    setGrnNotes('');
    setPhoto('');
    setError('');
    setReceiptOpen(true);
  };

  const saveReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo || !['approved', 'partially_received'].includes(selectedPo.status)) {
      setError('Select an approved purchase order.');
      return;
    }
    if (!invoiceNo.trim()) {
      setError('Enter the supplier invoice number.');
      return;
    }
    if (!photo) {
      setError('Upload the supplier invoice photo before submitting.');
      return;
    }
    const active = receiptLines.filter((l) => l.quantity > 0);
    if (
      !active.length ||
      receiptLines.some((l) => l.quantity < 0 || l.quantity > remaining(selectedPo, l.poItemId)) ||
      active.some((l) => !l.batch.trim() || !l.expiry)
    ) {
      setError('Enter valid received quantities, batch numbers, and expiry dates.');
      return;
    }
    const items: GrnItem[] = active.map((l, i) => {
      const item = selectedPo.items.find((p) => p.id === l.poItemId)!;
      const tps = Math.max(1, Number(l.tabletsPerStrip) || item.tabletsPerStrip || 10);
      const recvStrips = Math.max(0, Number(l.quantity) || 0);
      const totalTabs = recvStrips * tps;
      return {
        id: `grni-${Date.now()}-${i}`,
        poItemId: item.id,
        itemName: item.itemName,
        hsnCode: l.hsnCode.trim() || item.hsnCode || '3004',
        dose: l.dose.trim() || item.dose || undefined,
        stripQty: recvStrips,
        tabletsPerStrip: tps,
        tabletQty: totalTabs,
        orderedQty: item.quantity,
        receivedQty: l.quantity,
        acceptedQty: l.quantity,
        rejectedQty: 0,
        unit: item.unit,
        unitPrice: item.unitPrice,
        batchNumber: l.batch.trim(),
        expiryDate: formatDate(l.expiry),
        acceptedAmount: l.quantity * item.unitPrice,
        rejectedAmount: 0,
      };
    });
    addGoodsReceiptNote(
      {
        grnNumber: genNumber('GRN'),
        poId: selectedPo.id,
        poNumber: selectedPo.poNumber,
        vendorName: selectedPo.vendorName,
        invoiceOrChallanNo: invoiceNo.trim(),
        supplierInvoicePhoto: photo,
        receiptDate: today(),
        receivedBy: actor,
        inspectedBy: actor,
        qcStatus: 'passed',
        items,
        totalAcceptedAmount: items.reduce((n, i) => n + i.acceptedAmount, 0),
        totalRejectedAmount: 0,
        status: 'inspected_accepted',
        hasDebitNoteGenerated: false,
        stockUpdated: true,
        notes: grnNotes.trim() || undefined,
      },
      { autoInwardBill: true, pharmacyWorkflow: true }
    );
    setReceiptOpen(false);
    showNotification('GRN inwarded! Stock updated and invoice sent to Purchase Clearance.', 'success');
  };

  const buildShareText = (po: PurchaseOrder) =>
    [
      `*Purchase Order: ${po.poNumber}*`,
      `Supplier: ${po.vendorName}`,
      po.vendorGstin ? `GSTIN: ${po.vendorGstin}` : '',
      `Order Date: ${po.orderDate}`,
      `Expected Delivery: ${po.expectedDeliveryDate}`,
      `Approved By: ${po.approvedBy || 'Pending approval'}`,
      `Approved At: ${po.approvedAt || 'Not recorded'}`,
      '',
      'Items:',
      ...po.items.map(
        (i, idx) =>
          `${idx + 1}. ${i.itemName} × ${i.quantity} ${i.unit} @ ${formatCurrency(i.unitPrice)} (+${i.taxRatePercent}% GST) = ${formatCurrency(i.totalPrice)}`
      ),
      '',
      `Subtotal (Taxable Value): ${formatCurrency(po.subtotal)}`,
      `Total GST: ${formatCurrency(po.taxTotal)}`,
      `Total Net Amount: ${formatCurrency(po.grandTotal)}`,
      `Payment Terms: ${po.paymentTerms}`,
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n');

  const printPurchaseOrder = () =>
    printDocumentContent('po-print-content', 'po-print-sheet', 'printing-po');

  const printSharedPurchaseOrder = () =>
    printDocumentContent('share-po-print-content', 'po-print-sheet', 'printing-po');

  const getWhatsAppUrl = (po: PurchaseOrder) => {
    const text = encodeURIComponent(buildShareText(po));
    const contactDigits = (po.vendorContact || '').replace(/\D/g, '');
    if (contactDigits.length >= 10 && !(po.vendorContact || '').includes('@')) {
      const normalized = contactDigits.length === 10 ? `91${contactDigits}` : contactDigits;
      return `https://wa.me/${normalized}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
  };

  const getMailtoUrl = (po: PurchaseOrder) => {
    const to = po.vendorContact?.includes('@') ? encodeURIComponent(po.vendorContact.trim()) : '';
    const subject = encodeURIComponent(`Approved Purchase Order ${po.poNumber} - ${po.vendorName}`);
    const body = encodeURIComponent(buildShareText(po));
    return `mailto:${to}?subject=${subject}&body=${body}`;
  };

  const handleCopyShareText = async (po: PurchaseOrder) => {
    try {
      await navigator.clipboard.writeText(buildShareText(po));
      showNotification(`Copied ${po.poNumber} details to clipboard.`, 'success');
    } catch {
      showNotification('Could not access clipboard. Use Email or WhatsApp share buttons.', 'info');
    }
  };

  // Search filters
  const q = searchTerm.trim().toLowerCase();
  const filteredOrders = orders.filter((po) => {
    if (poStatusFilter !== 'all') {
      if (poStatusFilter === 'approved' && !['approved', 'partially_received'].includes(po.status)) {
        return false;
      } else if (poStatusFilter !== 'approved' && po.status !== poStatusFilter) {
        return false;
      }
    }
    if (!q) return true;
    return (
      (po.poNumber || '').toLowerCase().includes(q) ||
      (po.vendorName || '').toLowerCase().includes(q) ||
      (po.approvedBy || '').toLowerCase().includes(q)
    );
  });

  const filteredReceipts = receipts.filter((g) => {
    if (!q) return true;
    return (
      (g.grnNumber || '').toLowerCase().includes(q) ||
      (g.poNumber || '').toLowerCase().includes(q) ||
      (g.vendorName || '').toLowerCase().includes(q) ||
      (g.invoiceOrChallanNo || '').toLowerCase().includes(q)
    );
  });

  const filteredBills = bills.filter((b) => {
    if (clearanceTab === 'ledger' && !b.supplierLedgerPostedAt) return false;
    if (!q) return true;
    return (
      (b.billNumber || '').toLowerCase().includes(q) ||
      (b.vendorName || '').toLowerCase().includes(q) ||
      (b.vendorInvoiceNo || '').toLowerCase().includes(q) ||
      (b.grnNumber || '').toLowerCase().includes(q) ||
      (b.poNumber || '').toLowerCase().includes(q)
    );
  });

  // KPI metrics
  const poPendingCount = orders.filter((p) => ['pending_approval', 'draft'].includes(p.status)).length;
  const poApprovedCount = orders.filter((p) => ['approved', 'partially_received'].includes(p.status)).length;
  const poCompletedCount = orders.filter((p) => p.status === 'completed').length;
  const poTotalValue = orders.reduce((s, p) => s + p.grandTotal, 0);

  const grnTotalValue = receipts.reduce((s, g) => s + g.totalAcceptedAmount, 0);
  const grnWithPhotoCount = receipts.filter((g) => Boolean(g.supplierInvoicePhoto)).length;
  const eligiblePosCount = orders.filter((p) => ['approved', 'partially_received'].includes(p.status)).length;

  const pendingClearanceCount = bills.filter((b) => b.clearanceStatus === 'pending_clearance').length;
  const clearedCount = bills.filter((b) => b.clearanceStatus === 'cleared').length;
  const totalLedgerPayable = ledgerEntries.reduce((s, b) => s + b.netPayable, 0);

  const sectionMeta = {
    po: {
      title: 'Purchase Orders',
      subtitle: 'Create supplier purchase orders, get admin approval, and share approved POs via Email or WhatsApp.',
      Icon: ClipboardList,
    },
    grn: {
      title: 'Goods Receipt Note (GRN)',
      subtitle: 'Receive goods against approved purchase orders, upload supplier invoice photos, and send to Purchase Clearance.',
      Icon: PackageCheck,
    },
    clearance: {
      title: 'Purchase Clearance & Supplier Ledger',
      subtitle: 'Review GRN invoices & photos, approve clearance (Admin), and automatically post payables to the Supplier Ledger.',
      Icon: ShieldCheck,
    },
  }[section];

  const HeaderIcon = sectionMeta.Icon;

  // Dedicated full page: New Pharmacy Purchase Order (Add Patient UI style)
  if (section === 'po' && orderOpen) {
    return (
      <div className="space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setOrderOpen(false)}
              aria-label="Back to Purchase Orders"
              className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                New Pharmacy Purchase Order
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                Select supplier and medicines. Submitted PO requires admin approval before sharing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOrderOpen(false)}
            className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Back to Purchase Orders
          </button>
        </div>

        <form className="space-y-6" onSubmit={saveOrder}>
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg relative z-20">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 rounded-t-lg">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">Supplier Details</h2>
            </div>
            <div className="p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="pharmacy-po-supplier-select" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Supplier Name <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomSupplierMode((prev) => !prev);
                        setSelectedVendorId('');
                      }}
                      className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      {customSupplierMode ? 'Select from list' : '+ Custom'}
                    </button>
                  </div>
                  {customSupplierMode ? (
                    <input
                      id="pharmacy-po-supplier-select"
                      required
                      className={inputCls}
                      placeholder="Type supplier name..."
                      value={vendor}
                      onChange={(e) => setVendor(e.target.value)}
                    />
                  ) : (
                    <SearchableSelect
                      id="pharmacy-po-supplier-select"
                      value={selectedVendorId}
                      onChange={handleVendorPick}
                      placeholder="Search & select supplier..."
                      searchPlaceholder="Search supplier name or GSTIN..."
                      options={supplierOptions}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <label className={labelCls}>Email or WhatsApp Phone</label>
                  <input
                    className={inputCls}
                    placeholder="sales@supplier.com or +91 98450..."
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <label className={labelCls}>GSTIN</label>
                  <input
                    className={`${inputCls} font-mono`}
                    placeholder="29AABCC1234D1Z5"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <label className={labelCls}>
                    Expected Delivery <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="date"
                    className={inputCls}
                    value={delivery}
                    onChange={(e) => setDelivery(e.target.value)}
                  />
                </div>
                <div className="min-w-0 relative z-30">
                  <label htmlFor="pharmacy-po-page-payment-terms" className={labelCls}>
                    Payment Terms <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    id="pharmacy-po-page-payment-terms"
                    value={paymentTerms}
                    onChange={setPaymentTerms}
                    placeholder="Select payment terms..."
                    searchPlaceholder="Search payment terms..."
                    options={PAYMENT_TERMS_OPTIONS.map((term) => ({ value: term, label: term }))}
                  />
                </div>
                <div className="min-w-0">
                  <label className={labelCls}>Notes (Optional)</label>
                  <input
                    className={inputCls}
                    placeholder="Urgent stock replenishment..."
                    value={poNotes}
                    onChange={(e) => setPoNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg relative z-10">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 rounded-t-lg flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                Medicine Order Lines ({lines.length})
              </h2>
              <button
                type="button"
                className={primaryBtn}
                onClick={openAddMedicineModal}
              >
                <PlusCircle className="w-4 h-4" />
                Add Medicine
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {lines.length === 0 ? (
                <div className="py-10 text-center rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/30">
                  <PackageCheck className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Click <strong>Add Medicine</strong> to open the selector modal and append items.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-lg">
                  <table className="w-full text-left text-xs min-w-[920px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-12 text-center">S.No</th>
                        <th className="py-3 px-4">Medicine</th>
                        <th className="py-3 px-3 w-28">Dose</th>
                        <th className="py-3 px-3 w-28">HSN Code</th>
                        <th className="py-3 px-3 w-24">Strip Qty</th>
                        <th className="py-3 px-3 w-24">Tabs / Strip</th>
                        <th className="py-3 px-3 text-center w-24">Total Tabs</th>
                        <th className="py-3 px-3 w-28">Rate (₹)</th>
                        <th className="py-3 px-3 w-20">GST %</th>
                        <th className="py-3 px-4 text-right">Line Total</th>
                        <th className="py-3 px-3 w-14 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {lines.map((l, i) => {
                        const med = pharmacyItems.find((m) => m.id === l.medicineId);
                        const rowSub = l.quantity * l.price;
                        const rowTotal = rowSub + (rowSub * l.tax) / 100;
                        const totalTabs = (Number(l.stripQty) || l.quantity) * (Number(l.tabletsPerStrip) || 1);
                        return (
                          <tr key={`${l.medicineId}-${i}`} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                            <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{i + 1}</td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-zinc-900 dark:text-white">{med?.name || 'Unknown Medicine'}</p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                {med?.genericName} {med ? `· Stock: ${med.stockQuantity}` : ''}
                              </p>
                            </td>
                            <td className="py-3 px-3">
                              <input
                                type="text"
                                placeholder="e.g. 500 mg"
                                className={`${inputCls} py-1.5 px-2 text-xs`}
                                value={l.dose}
                                onChange={(e) => updateLine(i, { dose: e.target.value })}
                              />
                            </td>
                            <td className="py-3 px-3">
                              <input
                                type="text"
                                className={`${inputCls} py-1.5 px-2 text-xs font-mono`}
                                value={l.hsnCode}
                                onChange={(e) => updateLine(i, { hsnCode: e.target.value })}
                              />
                            </td>
                            <td className="py-3 px-3">
                              <input
                                required
                                type="number"
                                min={1}
                                className={`${inputCls} py-1.5 px-2 text-xs tabular-nums`}
                                value={l.quantity}
                                onChange={(e) => {
                                  const q = Math.max(1, Number(e.target.value) || 1);
                                  updateLine(i, { quantity: q, stripQty: q });
                                }}
                              />
                            </td>
                            <td className="py-3 px-3">
                              <input
                                type="number"
                                min={1}
                                className={`${inputCls} py-1.5 px-2 text-xs tabular-nums`}
                                value={l.tabletsPerStrip}
                                onChange={(e) => updateLine(i, { tabletsPerStrip: Math.max(1, Number(e.target.value) || 1) })}
                              />
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                              {totalTabs}
                            </td>
                            <td className="py-3 px-3">
                              <input
                                required
                                type="number"
                                min={0}
                                step="0.01"
                                className={`${inputCls} py-1.5 px-2.5 text-xs tabular-nums`}
                                value={l.price}
                                onChange={(e) => updateLine(i, { price: Number(e.target.value) })}
                              />
                            </td>
                            <td className="py-3 px-3">
                              <input
                                required
                                type="number"
                                min={0}
                                max={100}
                                className={`${inputCls} py-1.5 px-2.5 text-xs tabular-nums`}
                                value={l.tax}
                                onChange={(e) => updateLine(i, { tax: Number(e.target.value) })}
                              />
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                              {formatCurrency(rowTotal)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setLines(lines.filter((_, n) => n !== i))}
                                className="p-1.5 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Remove medicine"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:w-80 space-y-2 text-xs">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Subtotal (Taxable Value)</span>
                <span className="font-medium text-zinc-900 dark:text-white tabular-nums">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Total GST</span>
                <span className="font-medium text-zinc-900 dark:text-white tabular-nums">
                  {formatCurrency(tax)}
                </span>
              </div>
              <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between">
                <span className="font-medium text-blue-900 dark:text-blue-200 uppercase tracking-wide">
                  Total Net Amount
                </span>
                <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums text-base">
                  {formatCurrency(netAmount)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => setOrderOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={primaryBtn}
                disabled={lines.length === 0 || lines.some((l) => !l.medicineId)}
              >
                <CheckCircle2 className="w-4 h-4" />
                Submit for Approval
              </button>
            </div>
          </div>
        </form>

        {/* Add Medicine Modal -> appends selected item to main PO page */}
        <Modal
          isOpen={addMedModalOpen}
          onClose={() => setAddMedModalOpen(false)}
          title="Add Medicine to Purchase Order"
          subtitle="Click the medicine field to search and pick, enter qty & rate, then append to the order list."
          maxWidth="lg"
        >
          <div className="space-y-4">
            {/* Medicine searchable dropdown field */}
            <div>
              <label htmlFor="po-modal-medicine-select" className={labelCls}>
                Medicine <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                id="po-modal-medicine-select"
                value={medDraft.medicineId}
                onChange={(id) => {
                  const med = pharmacyItems.find((m) => m.id === id);
                  setMedDraft((prev) => ({
                    ...prev,
                    medicineId: id,
                    hsnCode: med?.hsnCode || '3004',
                    dose: med?.dose || '',
                    tabletsPerStrip: med?.tabletsPerStrip || 10,
                    price: med?.unitPrice || 0,
                  }));
                  setMedError('');
                }}
                placeholder="Click to select medicine..."
                searchPlaceholder="Search brand, generic, category or supplier..."
                options={pharmacyItems.map((m) => {
                  const alreadyInOrder = lines.some((l) => l.medicineId === m.id);
                  const exp = getExpiryInfo(m.expiryDate);
                  return {
                    value: m.id,
                    label: [
                      m.name,
                      m.dose ? `(${m.dose})` : m.dosageForm ? `(${m.dosageForm})` : '',
                    ]
                      .filter(Boolean)
                      .join(' '),
                    sublabel: [
                      m.genericName,
                      m.dose ? `Dose: ${m.dose}` : '',
                      m.dosageForm || '',
                      m.hsnCode ? `HSN: ${m.hsnCode}` : '',
                      `Stock: ${m.stockQuantity}`,
                      `Exp: ${formatDate(m.expiryDate)}`,
                      exp.isExpired ? 'EXPIRED' : exp.isExpiringSoon ? exp.badgeLabel : '',
                      formatCurrency(m.unitPrice),
                      alreadyInOrder ? 'Already in order' : '',
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  };
                })}
              />
              {medDraft.medicineId && (() => {
                const picked = pharmacyItems.find((m) => m.id === medDraft.medicineId);
                if (!picked) return null;
                return (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1.5">
                    {picked.genericName} · {picked.category} · Current Stock:{' '}
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">
                      {picked.stockQuantity}
                    </span>
                  </p>
                );
              })()}
            </div>

            {/* Dose, HSN, Strip Qty, Tabs / Strip, Rate, GST */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className={labelCls}>Dose / Strength</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. 500 mg / 10 ml"
                  value={medDraft.dose}
                  onChange={(e) => setMedDraft((prev) => ({ ...prev, dose: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>HSN Code *</label>
                <input
                  type="text"
                  className={`${inputCls} font-mono`}
                  placeholder="e.g. 30049099"
                  value={medDraft.hsnCode}
                  onChange={(e) => setMedDraft((prev) => ({ ...prev, hsnCode: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Strip Qty *</label>
                <input
                  type="number"
                  min={1}
                  className={`${inputCls} tabular-nums`}
                  value={medDraft.quantity}
                  onChange={(e) => {
                    const q = Math.max(1, Number(e.target.value) || 1);
                    setMedDraft((prev) => ({ ...prev, quantity: q, stripQty: q }));
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Tabs / Strip *</label>
                <input
                  type="number"
                  min={1}
                  className={`${inputCls} tabular-nums`}
                  value={medDraft.tabletsPerStrip}
                  onChange={(e) =>
                    setMedDraft((prev) => ({ ...prev, tabletsPerStrip: Math.max(1, Number(e.target.value) || 1) }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Total Tablets</label>
                <input
                  type="number"
                  readOnly
                  tabIndex={-1}
                  className={`${inputCls} tabular-nums font-bold bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800`}
                  value={(medDraft.quantity || 0) * (medDraft.tabletsPerStrip || 1)}
                />
              </div>
              <div>
                <label className={labelCls}>Rate / Strip (₹) *</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={`${inputCls} tabular-nums`}
                  value={medDraft.price}
                  onChange={(e) => setMedDraft((prev) => ({ ...prev, price: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className={labelCls}>GST % *</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className={`${inputCls} tabular-nums`}
                  value={medDraft.tax}
                  onChange={(e) => setMedDraft((prev) => ({ ...prev, tax: Number(e.target.value) }))}
                />
              </div>
            </div>

            {/* Live line total preview */}
            <div className="p-3 rounded-md bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex items-center justify-between text-xs">
              <span className="font-medium text-blue-900 dark:text-blue-200">
                Line Total (incl. {medDraft.tax || 0}% GST)
              </span>
              <span className="text-sm font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                {formatCurrency(
                  medDraft.quantity * medDraft.price * (1 + (medDraft.tax || 0) / 100)
                )}
              </span>
            </div>

            {medError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md px-3 py-2">
                {medError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                className="px-3.5 py-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => setAddMedModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => handleAppendMedicine(true)}
              >
                <PlusCircle className="w-3.5 h-3.5 text-blue-600" />
                Add &amp; Keep Open
              </button>
              <button
                type="button"
                className={primaryBtn}
                onClick={() => handleAppendMedicine(false)}
              >
                <CheckCircle2 className="w-4 h-4" />
                Add Medicine
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Clean Page Header (Add Patient UI style) */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <HeaderIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            {sectionMeta.title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{sectionMeta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isAdmin && (section === 'po' || section === 'clearance') && (
            <span className="px-3 py-1.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Approval requires Admin role
            </span>
          )}
          {section === 'po' && (
            <button type="button" onClick={openOrder} className={primaryBtn}>
              <PlusCircle className="w-4 h-4" />
              New Purchase Order
            </button>
          )}
          {section === 'grn' && (
            <button type="button" onClick={openReceipt} className={primaryBtn}>
              <PlusCircle className="w-4 h-4" />
              Inward New GRN
            </button>
          )}
          {section === 'clearance' && (
            <button
              type="button"
              onClick={() => setClearanceTab(clearanceTab === 'queue' ? 'ledger' : 'queue')}
              className="px-4 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-sm font-medium transition-colors inline-flex items-center gap-1.5"
            >
              {clearanceTab === 'queue' ? (
                <>
                  <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  View Supplier Ledger
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Back to Clearance Queue
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* KPI StatCards per Section */}
      {section === 'po' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Orders" value={orders.length} subtitle="pharmacy procurement" icon={ClipboardList} color="blue" />
          <StatCard title="Pending Approval" value={poPendingCount} subtitle="awaiting admin" icon={Clock} color="amber" />
          <StatCard title="Approved / Open" value={poApprovedCount} subtitle="ready for GRN" icon={CheckCircle2} color="emerald" />
          <StatCard title="Total PO Value" value={formatCurrency(poTotalValue)} subtitle={`${poCompletedCount} completed`} icon={IndianRupee} color="purple" />
        </div>
      )}

      {section === 'grn' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total GRNs" value={receipts.length} subtitle="goods received notes" icon={PackageCheck} color="blue" />
          <StatCard title="Open POs for GRN" value={eligiblePosCount} subtitle="approved orders" icon={ClipboardList} color="amber" />
          <StatCard title="Invoices Uploaded" value={grnWithPhotoCount} subtitle="with photo proof" icon={ImageIcon} color="emerald" />
          <StatCard title="Accepted Value" value={formatCurrency(grnTotalValue)} subtitle="stock inwarded" icon={IndianRupee} color="purple" />
        </div>
      )}

      {section === 'clearance' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Pending Clearance"
            value={pendingClearanceCount}
            subtitle="awaiting admin approval"
            icon={Clock}
            color="amber"
            onClick={() => setClearanceTab('queue')}
          />
          <StatCard
            title="Cleared Invoices"
            value={clearedCount}
            subtitle="approved bills"
            icon={ShieldCheck}
            color="emerald"
            onClick={() => setClearanceTab('queue')}
          />
          <StatCard
            title="Ledger Entries"
            value={ledgerEntries.length}
            subtitle="posted to suppliers"
            icon={BookOpen}
            color="blue"
            onClick={() => setClearanceTab('ledger')}
          />
          <StatCard
            title="Supplier Payable"
            value={formatCurrency(totalLedgerPayable)}
            subtitle={`${supplierLedgerSummary.length} supplier${supplierLedgerSummary.length === 1 ? '' : 's'}`}
            icon={IndianRupee}
            color="purple"
            onClick={() => setClearanceTab('ledger')}
          />
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-zinc-950 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {section === 'po' && (
          <div className="inline-flex flex-wrap p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending_approval', label: 'Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPoStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  poStatusFilter === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {section === 'clearance' && (
          <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-1" role="tablist">
            {(
              [
                { id: 'queue' as const, label: 'Purchase Clearance', count: bills.length },
                { id: 'ledger' as const, label: 'Supplier Ledger', count: ledgerEntries.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={clearanceTab === tab.id}
                onClick={() => setClearanceTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                  clearanceTab === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 tabular-nums leading-none">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {section === 'grn' && (
          <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
            <PackageCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Submitting a GRN updates medicine stock and forwards the invoice to Purchase Clearance.</span>
          </div>
        )}

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder={
              section === 'po'
                ? 'Search PO number, supplier, approver...'
                : section === 'grn'
                ? 'Search GRN, PO, supplier, invoice...'
                : 'Search bill, supplier, PO, GRN, invoice...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Supplier-wise Ledger Summary Cards (visible in Supplier Ledger tab) */}
      {section === 'clearance' && clearanceTab === 'ledger' && supplierLedgerSummary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {supplierLedgerSummary.map((sup) => (
            <div
              key={sup.vendorName}
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Supplier Account
                </p>
                <p className="font-semibold text-zinc-900 dark:text-white text-sm mt-1 truncate">{sup.vendorName}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                  {sup.count} posted bill{sup.count === 1 ? '' : 's'} · Last: {sup.lastDate}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Net Payable</p>
                <p className="text-base font-bold text-blue-700 dark:text-blue-300 tabular-nums mt-0.5">
                  {formatCurrency(sup.totalPayable)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Data Table Card */}
      <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <h3 className="font-medium text-zinc-900 dark:text-white text-sm">
            {section === 'po'
              ? 'Pharmacy Purchase Orders Register'
              : section === 'grn'
              ? 'Goods Receipt Notes Register'
              : clearanceTab === 'queue'
              ? 'Purchase Clearance Queue'
              : 'Approved Supplier Ledger Entries'}
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
            {section === 'po'
              ? filteredOrders.length
              : section === 'grn'
              ? filteredReceipts.length
              : filteredBills.length}{' '}
            record
            {(section === 'po'
              ? filteredOrders.length
              : section === 'grn'
              ? filteredReceipts.length
              : filteredBills.length) === 1
              ? ''
              : 's'}
          </span>
        </div>

        <div className="overflow-auto max-h-[calc(100vh-380px)] min-h-[260px]">
          {/* PURCHASE ORDERS TABLE */}
          {section === 'po' && (
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                <tr>
                  <th className="py-3 px-4 w-14 text-center">S.No</th>
                  <th className="py-3 px-4">PO Number</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Order Date</th>
                  <th className="py-3 px-4 text-center">Items</th>
                  <th className="py-3 px-4 text-right">Total (₹)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Approved By</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-14 px-4 text-center">
                      <ClipboardList className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Create a new pharmacy purchase order to start the procurement workflow.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((po, idx) => (
                    <tr key={po.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">{idx + 1}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {po.poNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{po.vendorName}</p>
                        {po.vendorContact && (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[180px]">
                            {po.vendorContact}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                        {po.orderDate}
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                          {po.items.length}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(po.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge variant={getPoBadgeVariant(po.status)} size="sm">
                          <span className="capitalize">{labelize(po.status)}</span>
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        {po.approvedBy ? (
                          <div>
                            <p className="font-medium text-emerald-700 dark:text-emerald-400">{po.approvedBy}</p>
                            {po.approvedAt && (
                              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">{po.approvedAt}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" className={secondaryBtn} onClick={() => setViewPo(po)}>
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          {isAdmin && ['pending_approval', 'draft'].includes(po.status) && (
                            <button
                              type="button"
                              onClick={() => handleApprovePo(po)}
                              className="px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1 transition-opacity"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {po.approvedBy && (
                            <button
                              type="button"
                              onClick={() => setSharePoId(po.id)}
                              className="px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              Share
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {/* GRN TABLE */}
          {section === 'grn' && (
            <table className="w-full text-left text-xs min-w-[1040px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                <tr>
                  <th className="py-3 px-4 w-14 text-center">S.No</th>
                  <th className="py-3 px-4">GRN Number</th>
                  <th className="py-3 px-4">PO Number</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Invoice No.</th>
                  <th className="py-3 px-4 text-center">Ordered Qty</th>
                  <th className="py-3 px-4 text-center">Received Qty</th>
                  <th className="py-3 px-4 text-center">Invoice Photo</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Accepted Value</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 px-4 text-center">
                      <PackageCheck className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Inward a GRN against an approved purchase order to complete receiving.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map((g, idx) => {
                    const totalOrderedQty = g.items.reduce((sum, item) => sum + (item.orderedQty || 0), 0);
                    const totalReceivedQty = g.items.reduce((sum, item) => sum + (item.receivedQty || 0), 0);
                    return (
                    <tr
                      key={g.id}
                      onClick={() => setViewGrn(g)}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">{idx + 1}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {g.grnNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {g.poNumber || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-zinc-900 dark:text-white">{g.vendorName}</td>
                      <td className="py-3.5 px-4 font-mono text-zinc-700 dark:text-zinc-300">{g.invoiceOrChallanNo}</td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold">
                          {totalOrderedQty}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            totalReceivedQty >= totalOrderedQty
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {totalReceivedQty}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {g.supplierInvoicePhoto ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                url: g.supplierInvoicePhoto!,
                                title: `Supplier Invoice · ${g.invoiceOrChallanNo}`,
                                subtitle: `${g.vendorName} · ${g.grnNumber}`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-blue-500 transition-colors"
                            title="Click to preview invoice photo"
                          >
                            <img
                              src={g.supplierInvoicePhoto}
                              alt="Invoice"
                              className="w-6 h-6 object-cover rounded"
                            />
                            <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">Preview</span>
                          </button>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                        {g.receiptDate}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(g.totalAcceptedAmount)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge variant="success" size="sm">
                          <span className="capitalize">{labelize(g.status)}</span>
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className={secondaryBtn} onClick={() => setViewGrn(g)}>
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {/* PURCHASE CLEARANCE / SUPPLIER LEDGER TABLE */}
          {section === 'clearance' && (
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                {clearanceTab === 'ledger' ? (
                  <tr>
                    <th className="py-3 px-4 w-14 text-center">S.No</th>
                    <th className="py-3 px-4">Posted Date</th>
                    <th className="py-3 px-4">Bill Ref</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">PO / GRN</th>
                    <th className="py-3 px-4">Invoice &amp; Photo</th>
                    <th className="py-3 px-4 text-right">Credit / Payable (₹)</th>
                    <th className="py-3 px-4">Approved By</th>
                  </tr>
                ) : (
                  <tr>
                    <th className="py-3 px-4 w-14 text-center">S.No</th>
                    <th className="py-3 px-4">Bill Number</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">PO / GRN</th>
                    <th className="py-3 px-4">Invoice &amp; Photo</th>
                    <th className="py-3 px-4 text-right">Payable (₹)</th>
                    <th className="py-3 px-4">Clearance Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 px-4 text-center">
                      {clearanceTab === 'ledger' ? (
                        <BookOpen className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                      ) : (
                        <ShieldCheck className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                      )}
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        {clearanceTab === 'ledger'
                          ? 'Approve pending purchase clearances as Admin to post entries into the Supplier Ledger.'
                          : 'No supplier bills submitted from GRN yet.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredBills.map((b, idx) => {
                    const invoicePhoto = getBillInvoicePhoto(b);
                    return (
                    <tr key={b.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">{idx + 1}</td>
                      {clearanceTab === 'ledger' ? (
                        <>
                          <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                            {b.supplierLedgerPostedAt}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {b.billNumber}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-zinc-900 dark:text-white">{b.vendorName}</td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                            <div>{b.poNumber || '—'}</div>
                            <div>{b.grnNumber || '—'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-zinc-700 dark:text-zinc-300">{b.vendorInvoiceNo}</span>
                              {invoicePhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewPhoto({
                                      url: invoicePhoto,
                                      title: `Supplier Invoice · ${b.vendorInvoiceNo}`,
                                      subtitle: `${b.vendorName} · ${b.billNumber}`,
                                    })
                                  }
                                  className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" /> View
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                            {formatCurrency(b.netPayable)}
                          </td>
                          <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300">{b.clearedBy || 'Admin'}</td>
                        </>
                      ) : (
                        <>
                          <td className="py-3.5 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {b.billNumber}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-zinc-900 dark:text-white">{b.vendorName}</td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                            <div>{b.poNumber || '—'}</div>
                            <div>{b.grnNumber || '—'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-zinc-700 dark:text-zinc-300">{b.vendorInvoiceNo}</span>
                              {invoicePhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewPhoto({
                                      url: invoicePhoto,
                                      title: `Supplier Invoice · ${b.vendorInvoiceNo}`,
                                      subtitle: `${b.vendorName} · ${b.billNumber}`,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-blue-500 text-blue-600 dark:text-blue-400"
                                >
                                  <img
                                    src={invoicePhoto}
                                    alt="Invoice"
                                    className="w-5 h-5 rounded object-cover"
                                  />
                                  <span className="text-[10px] font-medium">View</span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatCurrency(b.netPayable)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge variant={b.clearanceStatus === 'cleared' ? 'success' : 'warning'} size="sm">
                              <span className="capitalize">{labelize(b.clearanceStatus)}</span>
                            </Badge>
                            {b.supplierLedgerPostedAt && (
                              <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                                Ledger Posted ({b.supplierLedgerPostedAt})
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button type="button" className={secondaryBtn} onClick={() => setViewBillId(b.id)}>
                                <Eye className="w-3.5 h-3.5" />
                                Review
                              </button>
                              {isAdmin && b.clearanceStatus === 'pending_clearance' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    clearPurchaseBill(
                                      b.id,
                                      actor,
                                      'Approved after reviewing PO, GRN, and supplier invoice photo.'
                                    );
                                    showNotification(
                                      `Clearance approved for ${b.billNumber} and Supplier Ledger updated.`,
                                      'success'
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1 transition-opacity"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: Inward GRN */}
      <Modal
        isOpen={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title="Inward Goods Receipt Note (GRN)"
        subtitle="Select an approved PO, verify received batch/expiry, and upload the supplier invoice photo."
        maxWidth="2xl"
      >
        <form className="space-y-4 font-sans" onSubmit={saveReceipt}>
          <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3">
            <div>
              <label className={labelCls}>
                Approved Purchase Order <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                value={poId}
                onChange={choosePo}
                placeholder="Select approved purchase order..."
                searchPlaceholder="Search PO number or supplier..."
                options={orders
                  .filter((p) => ['approved', 'partially_received'].includes(p.status))
                  .map((p) => ({
                    value: p.id,
                    label: `${p.poNumber} · ${p.vendorName}`,
                    sublabel: `${p.items.length} item(s) · ${formatCurrency(p.grandTotal)} · ${labelize(p.status)}`,
                  }))}
              />
            </div>

            {selectedPo && (
              <div className="space-y-3 pt-2">
                {receiptLines.map((l, i) => {
                  const poItem = selectedPo.items.find((p) => p.id === l.poItemId);
                  const maxQty = remaining(selectedPo, l.poItemId);
                  return (
                    <div
                      key={l.poItemId}
                      className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-zinc-900 dark:text-white">
                          {poItem?.itemName}{' '}
                          <span className="text-[11px] font-mono text-zinc-500 ml-1">
                            HSN: {l.hsnCode || poItem?.hsnCode || '3004'}
                          </span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px]">
                            Ordered: <strong>{poItem?.quantity ?? 0}</strong> strips
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 text-[11px]">
                            Total Tabs: <strong>{(l.quantity || 0) * (l.tabletsPerStrip || 1)}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-[11px]">
                            Remaining: <strong>{maxQty}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Dose
                          </label>
                          <input
                            type="text"
                            placeholder="500 mg"
                            className={`${inputCls} text-xs`}
                            value={l.dose}
                            onChange={(e) => updateReceipt(i, { dose: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            HSN Code
                          </label>
                          <input
                            type="text"
                            className={`${inputCls} font-mono text-xs`}
                            value={l.hsnCode}
                            onChange={(e) => updateReceipt(i, { hsnCode: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Ordered Strips
                          </label>
                          <input
                            type="number"
                            readOnly
                            tabIndex={-1}
                            className={`${inputCls} tabular-nums bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-300 cursor-not-allowed`}
                            value={poItem?.quantity ?? 0}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Received Strips
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={maxQty}
                            className={`${inputCls} tabular-nums`}
                            value={l.quantity}
                            onChange={(e) => {
                              const q = Number(e.target.value);
                              updateReceipt(i, { quantity: q, stripQty: q });
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Tabs / Strip
                          </label>
                          <input
                            type="number"
                            min={1}
                            className={`${inputCls} tabular-nums`}
                            value={l.tabletsPerStrip}
                            onChange={(e) => updateReceipt(i, { tabletsPerStrip: Math.max(1, Number(e.target.value) || 1) })}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Batch No. {l.quantity > 0 && <span className="text-rose-500">*</span>}
                          </label>
                          <input
                            required={l.quantity > 0}
                            className={`${inputCls} font-mono`}
                            placeholder="e.g. BTH-26-01"
                            value={l.batch}
                            onChange={(e) => updateReceipt(i, { batch: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Expiry Date {l.quantity > 0 && <span className="text-rose-500">*</span>}
                          </label>
                          <input
                            required={l.quantity > 0}
                            type="date"
                            className={inputCls}
                            value={l.expiry}
                            onChange={(e) => updateReceipt(i, { expiry: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>
                  Supplier Invoice Number <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  className={`${inputCls} font-mono`}
                  placeholder="e.g. INV-SUP-2026-884"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>GRN Remarks (Optional)</label>
                <input
                  className={inputCls}
                  placeholder="Box sealed & cold-chain verified"
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Supplier Invoice Photo <span className="text-rose-500">*</span>
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 rounded-lg p-4 cursor-pointer bg-zinc-50 dark:bg-zinc-900/50 transition-colors">
                <UploadCloud className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-1" />
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {photoBusy ? 'Processing image...' : photo ? 'Change supplier invoice photo' : 'Click to upload supplier invoice photo'}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  JPG, PNG, or WebP (auto-compressed)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setPhotoBusy(true);
                    setError('');
                    try {
                      setPhoto(await readPhoto(file));
                    } catch (err) {
                      setPhoto('');
                      setError(err instanceof Error ? err.message : 'Image upload failed.');
                    } finally {
                      setPhotoBusy(false);
                    }
                  }}
                />
              </label>

              {photo && (
                <div className="mt-3 flex items-center gap-3 p-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        url: photo,
                        title: `Invoice Preview · ${invoiceNo || 'New GRN'}`,
                        subtitle: selectedPo?.vendorName,
                      })
                    }
                    className="shrink-0 rounded overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500 transition-all"
                  >
                    <img src={photo} alt="Supplier invoice preview" className="w-16 h-16 object-cover" />
                  </button>
                  <div className="text-xs min-w-0 flex-1">
                    <p className="font-medium text-emerald-700 dark:text-emerald-400">Invoice photo ready</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Click thumbnail to inspect full size before submitting.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhoto('')}
                    className="p-1.5 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title="Remove photo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" className={secondaryBtn} onClick={() => setReceiptOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={primaryBtn} disabled={!selectedPo || !photo || photoBusy}>
              <CheckCircle2 className="w-4 h-4" />
              Submit GRN to Purchase Clearance
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: View GRN Details (Ordered Qty vs Received Qty) */}
      {viewGrn && (
        <Modal
          isOpen
          onClose={() => setViewGrn(null)}
          title={`GRN Details · ${viewGrn.grnNumber}`}
          subtitle={`${viewGrn.vendorName}${viewGrn.poNumber ? ` · PO: ${viewGrn.poNumber}` : ''} · Invoice: ${viewGrn.invoiceOrChallanNo}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">GRN Number</span>
                <p className="font-mono font-semibold text-blue-600 dark:text-blue-400 mt-0.5">{viewGrn.grnNumber}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">PO Number</span>
                <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">{viewGrn.poNumber || '—'}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Receipt Date</span>
                <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">{viewGrn.receiptDate}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Received By</span>
                <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{viewGrn.receivedBy}</p>
              </div>
            </div>

            <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[560px]">
                <thead className="bg-zinc-50 dark:bg-zinc-900 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                    <th className="py-2.5 px-3">Product / Medicine</th>
                    <th className="py-2.5 px-3 text-center">Ordered</th>
                    <th className="py-2.5 px-3 text-center">Strips / Tabs</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {viewGrn.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-zinc-900 dark:text-white">
                          {item.itemName}
                          {item.dose && <span className="ml-1.5 text-[11px] font-normal text-zinc-500">({item.dose})</span>}
                        </p>
                        <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                          <span>HSN: <strong className="text-zinc-700 dark:text-zinc-300">{item.hsnCode || '3004'}</strong></span>
                          <span>· Batch: <strong className="text-zinc-700 dark:text-zinc-300">{item.batchNumber || '—'}</strong></span>
                          <span>· Exp: <strong className="text-zinc-700 dark:text-zinc-300">{item.expiryDate || '—'}</strong></span>
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                        {item.orderedQty}
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            item.receivedQty >= item.orderedQty
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {item.stripQty ?? item.receivedQty} strips
                        </span>
                        <p className="text-[10px] text-zinc-500 mt-0.5">
                          {item.tabletQty ?? item.receivedQty * (item.tabletsPerStrip || 1)} tabs ({item.tabletsPerStrip || 10}/strip)
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrency(item.unitPrice)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                        {formatCurrency(item.acceptedAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {viewGrn.supplierInvoicePhoto && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        url: viewGrn.supplierInvoicePhoto!,
                        title: `Supplier Invoice · ${viewGrn.invoiceOrChallanNo}`,
                        subtitle: `${viewGrn.vendorName} · ${viewGrn.grnNumber}`,
                      })
                    }
                    className="shrink-0 rounded overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500"
                  >
                    <img src={viewGrn.supplierInvoicePhoto} alt="Supplier invoice" className="w-12 h-12 object-cover" />
                  </button>
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900 dark:text-white truncate">
                      Invoice: <span className="font-mono">{viewGrn.invoiceOrChallanNo}</span>
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Click thumbnail to preview full size.</p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 font-semibold text-blue-700 dark:text-blue-300 tabular-nums shrink-0">
                  {formatCurrency(viewGrn.totalAcceptedAmount)}
                </span>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" className={secondaryBtn} onClick={() => setViewGrn(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: View / Print Purchase Order */}
      {viewPo && (
        <Modal
          isOpen
          onClose={() => setViewPo(null)}
          title={`Purchase Order ${viewPo.poNumber}`}
          subtitle={`${viewPo.vendorName} · Expected ${viewPo.expectedDeliveryDate}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs font-sans">
            <PurchaseOrderDocument
              po={viewPo}
              hospitalProfile={hospitalProfile}
              contentId="po-print-content"
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={printPurchaseOrder} className={secondaryBtn}>
                <Printer className="w-3.5 h-3.5" />
                Print PO
              </button>
              {isAdmin && ['pending_approval', 'draft'].includes(viewPo.status) && (
                <button type="button" onClick={() => handleApprovePo(viewPo)} className={primaryBtn}>
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Purchase Order
                </button>
              )}
              {viewPo.approvedBy && (
                <button
                  type="button"
                  onClick={() => {
                    const id = viewPo.id;
                    setViewPo(null);
                    setSharePoId(id);
                  }}
                  className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  Share PO
                </button>
              )}
              <button type="button" className={secondaryBtn} onClick={() => setViewPo(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Share Approved Purchase Order (Same Print Page UI + Email & WhatsApp) */}
      {sharePo && (
        <Modal
          isOpen
          onClose={() => setSharePoId(null)}
          title={`Share Purchase Order ${sharePo.poNumber}`}
          subtitle={`Approved by ${sharePo.approvedBy || 'Pending approval'}${
            sharePo.approvedAt ? ` at ${sharePo.approvedAt}` : ''
          } · Ready to send to ${sharePo.vendorName}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 font-sans text-xs">
            {/* Identical Print-Page PO Preview (includes Approved By & Approved At) */}
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 sm:p-5">
              <PurchaseOrderDocument
                po={sharePo}
                hospitalProfile={hospitalProfile}
                contentId="share-po-print-content"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={printSharedPurchaseOrder}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-sm font-medium transition-colors"
              >
                <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Print / Save PDF
              </button>
              <a
                href={getMailtoUrl(sharePo)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium transition-opacity"
              >
                <Mail className="w-4 h-4" />
                Share via Email
              </a>
              <a
                href={getWhatsAppUrl(sharePo)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Share via WhatsApp
              </a>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => handleCopyShareText(sharePo)}
                className={secondaryBtn}
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Details
              </button>
              <button type="button" className={secondaryBtn} onClick={() => setSharePoId(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Review Purchase Clearance */}
      {viewBill && (() => {
        const viewBillPhoto = getBillInvoicePhoto(viewBill);
        const linkedGrn = goodsReceiptNotes.find(
          (g) =>
            (viewBill.grnId && g.id === viewBill.grnId) ||
            (viewBill.grnNumber && g.grnNumber === viewBill.grnNumber)
        );
        const linkedPo = purchaseOrders.find(
          (p) =>
            (viewBill.poId && p.id === viewBill.poId) ||
            (viewBill.poNumber && p.poNumber === viewBill.poNumber)
        );
        return (
        <Modal
          isOpen
          onClose={() => setViewBillId(null)}
          title={`Purchase Clearance · ${viewBill.billNumber}`}
          subtitle={`${viewBill.vendorName} · Invoice ${viewBill.vendorInvoiceNo}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Supplier</span>
                <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{viewBill.vendorName}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">PO Number</span>
                <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">{viewBill.poNumber || '—'}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">GRN Number</span>
                <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">{viewBill.grnNumber || '—'}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Invoice No.</span>
                <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">{viewBill.vendorInvoiceNo}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Status</span>
                <div className="mt-0.5">
                  <Badge variant={viewBill.clearanceStatus === 'cleared' ? 'success' : 'warning'} size="sm">
                    <span className="capitalize">{labelize(viewBill.clearanceStatus)}</span>
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Approved By</span>
                <p className="font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {viewBill.clearedBy || 'Awaiting Admin Approval'}
                </p>
              </div>
            </div>

            {/* Product Description (from linked GRN or PO) */}
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="font-medium text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <PackageCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Product Description ({linkedGrn?.items.length || linkedPo?.items.length || 0} item
                  {(linkedGrn?.items.length || linkedPo?.items.length || 0) === 1 ? '' : 's'})
                </span>
                {linkedGrn?.grnNumber && (
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    {linkedGrn.grnNumber}
                  </span>
                )}
              </div>

              {linkedGrn && linkedGrn.items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[580px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                        <th className="py-2.5 px-3">Product Description</th>
                        <th className="py-2.5 px-3">HSN</th>
                        <th className="py-2.5 px-3">Batch / Exp</th>
                        <th className="py-2.5 px-3 text-center">Ordered</th>
                        <th className="py-2.5 px-3 text-center">Strips / Tabs</th>
                        <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {linkedGrn.items.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                          <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-zinc-900 dark:text-white">{item.itemName}</p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {item.unit}{item.dose ? ` · Dose: ${item.dose}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                            {item.hsnCode || '3004'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                            <div>{item.batchNumber || '—'}</div>
                            <div>Exp: {item.expiryDate || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums text-zinc-700 dark:text-zinc-300">
                            {item.orderedQty}
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums">
                            <span className="font-semibold text-blue-700 dark:text-blue-300">{item.stripQty ?? item.receivedQty} strips</span>
                            <div className="text-[10px] text-zinc-500">{item.tabletQty ?? item.receivedQty * (item.tabletsPerStrip || 1)} tabs</div>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-white">
                            {formatCurrency(item.acceptedAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : linkedPo && linkedPo.items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[520px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                        <th className="py-2.5 px-3">Product Description</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">GST %</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {linkedPo.items.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                          <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-zinc-900 dark:text-white">{item.itemName}</p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {item.unit}{item.dose ? ` · Dose: ${item.dose}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-blue-700 dark:text-blue-300">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                            {item.taxRatePercent}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-white">
                            {formatCurrency(item.totalPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="p-4 text-center text-zinc-500 dark:text-zinc-400">
                  No product line items linked to this bill.
                </p>
              )}
            </div>

            {viewBillPhoto && (
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Uploaded Supplier Invoice Photo
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        url: viewBillPhoto,
                        title: `Supplier Invoice · ${viewBill.vendorInvoiceNo}`,
                        subtitle: `${viewBill.vendorName} · ${viewBill.billNumber}`,
                      })
                    }
                    className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                  >
                    Open full screen
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPhoto({
                      url: viewBillPhoto,
                      title: `Supplier Invoice · ${viewBill.vendorInvoiceNo}`,
                      subtitle: `${viewBill.vendorName} · ${viewBill.billNumber}`,
                    })
                  }
                  className="w-full flex justify-center bg-zinc-50 dark:bg-zinc-900 rounded border border-zinc-200 dark:border-zinc-800 p-2 hover:border-blue-500 transition-colors"
                >
                  <img
                    src={viewBillPhoto}
                    alt="Supplier invoice"
                    className="max-h-72 w-auto object-contain rounded"
                  />
                </button>
              </div>
            )}

            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Subtotal (Accepted Goods)</span>
                <span className="tabular-nums font-medium text-zinc-900 dark:text-white">
                  {formatCurrency(viewBill.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>GST / Tax</span>
                <span className="tabular-nums">{formatCurrency(viewBill.taxAmount)}</span>
              </div>
              <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-md flex items-center justify-between">
                <span className="font-medium text-blue-900 dark:text-blue-200">Net Payable to Supplier</span>
                <span className="text-lg font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                  {formatCurrency(viewBill.netPayable)}
                </span>
              </div>
            </div>

            {viewBill.supplierLedgerPostedAt && (
              <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Posted to Supplier Ledger on <strong>{viewBill.supplierLedgerPostedAt}</strong> by{' '}
                  <strong>{viewBill.clearedBy}</strong>.
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" className={secondaryBtn} onClick={() => setViewBillId(null)}>
                Close
              </button>
              {isAdmin && viewBill.clearanceStatus === 'pending_clearance' && (
                <button
                  type="button"
                  className={primaryBtn}
                  onClick={() => {
                    clearPurchaseBill(
                      viewBill.id,
                      actor,
                      'Approved after review of PO, GRN and supplier invoice.'
                    );
                    setViewBillId(null);
                    setClearanceTab('ledger');
                    showNotification(
                      'Purchase Clearance approved and Supplier Ledger entry created.',
                      'success'
                    );
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Post to Supplier Ledger
                </button>
              )}
            </div>
          </div>
        </Modal>
        );
      })()}

      {/* Fullscreen Invoice Photo Preview Lightbox */}
      <PhotoPreviewModal
        isOpen={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        imageUrl={previewPhoto?.url || ''}
        title={previewPhoto?.title}
        subtitle={previewPhoto?.subtitle}
      />
    </div>
  );
};
