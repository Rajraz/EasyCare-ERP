import { showsMedicineFrequency } from '../../lib/medicineForm';
import React, { useState } from 'react';
import {
  Pill,
  Package,
  AlertTriangle,
  Search,
  PlusCircle,
  CheckCircle2,
  Receipt,
  ShoppingCart,
  Printer,
  Calendar,
  Layers,
  FileText,
  User,
  QrCode,
  DollarSign,
  Trash2,
  Smartphone,
  CreditCard,
  Banknote,
  ShoppingBag,
  ExternalLink,
  ShieldCheck,
  Clock,
  Sparkles,
  Eye,
  Stethoscope,
  RotateCcw,
  ClipboardCheck,
  XCircle,
  ArrowLeftRight,
} from 'lucide-react';
import Button from '@mui/material/Button';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import MuiBadge from '@mui/material/Badge';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import {
  PharmacyItem,
  PharmacyBill,
  PharmacyBillItem,
  PharmacyBillType,
  Prescription,
} from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { PhotoPreviewModal } from '../common/PhotoPreviewModal';
import { formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';

const frequencyOptions = ['1-0-0', '0-0-1', '1-0-1', '1-1-1', '1-1-1-1', 'SOS'];
const pharmacyBillTypes: PharmacyBillType[] = ['GST Tax Invoice', 'Cash Memo'];
/** Bills saved before bill types existed are treated as GST Tax Invoices. */
const getBillType = (bill: PharmacyBill): PharmacyBillType => bill.billType || 'GST Tax Invoice';

export const PharmacyView: React.FC = () => {
  const {
    pharmacyItems,
    addPharmacyItem,
    updatePharmacyStock,
    prescriptions,
    updatePrescriptionItemQuantity,
    dispensePrescription,
    pharmacyBills,
    createPharmacyBill,
    addTransaction,
    patients,
    staff,
    hospitalProfile,
  } = useHospital();
  const { currentRole, currentUser } = useAuth();
  const { showNotification } = useNotification();
  const isAdmin = currentRole === 'super_admin';
  const actorName = `${currentUser.firstName} ${currentUser.lastName}`.trim() || currentUser.username || 'User';

  const [activeTab, setActiveTab] = useState<'prescriptions' | 'billing' | 'history' | 'returns' | 'inventory' | 'stock_requests'>(() => {
    try {
      const requested = sessionStorage.getItem('hosperp_pharmacy_initial_tab');
      if (requested === 'stock_requests' || requested === 'inventory' || requested === 'returns' || requested === 'history' || requested === 'billing' || requested === 'prescriptions') {
        sessionStorage.removeItem('hosperp_pharmacy_initial_tab');
        return requested;
      }
    } catch {
      // ignore storage errors
    }
    return 'prescriptions';
  });

  // Inventory Update Requests (User Request → Admin Approve → Admin Reversal)
  type InventoryRequestType = 'add' | 'reduce' | 'write_off';
  type InventoryRequestStatus = 'pending' | 'approved' | 'rejected' | 'reversed';
  type InventoryUpdateRequest = {
    id: string;
    requestNumber: string;
    pharmacyItemId: string;
    medicineName: string;
    batchNumber: string;
    dosageForm: string;
    requestType: InventoryRequestType;
    quantity: number;
    requestedDelta: number;
    appliedDelta?: number;
    stockAtRequest: number;
    stockBeforeApproval?: number;
    stockAfterApproval?: number;
    stockBeforeReversal?: number;
    stockAfterReversal?: number;
    reason: string;
    remarks?: string;
    status: InventoryRequestStatus;
    requestedBy: string;
    requestedByRole: string;
    requestedAt: string;
    approvedBy?: string;
    approvedAt?: string;
    rejectedBy?: string;
    rejectedAt?: string;
    rejectionReason?: string;
    reversedBy?: string;
    reversedAt?: string;
    reversalReason?: string;
  };
  const INV_REQ_KEY = 'hosperp_inventory_update_requests_v1';
  const [inventoryRequests, setInventoryRequests] = useState<InventoryUpdateRequest[]>(() => {
    try {
      const raw = localStorage.getItem(INV_REQ_KEY);
      return raw ? (JSON.parse(raw) as InventoryUpdateRequest[]) : [];
    } catch {
      return [];
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(INV_REQ_KEY, JSON.stringify(inventoryRequests));
    } catch (e) {
      console.error(e);
    }
  }, [inventoryRequests]);

  const [invReqStatusFilter, setInvReqStatusFilter] = useState<'all' | InventoryRequestStatus>('all');
  const [invReqSearch, setInvReqSearch] = useState('');
  const [isInvReqModalOpen, setIsInvReqModalOpen] = useState(false);
  const [invReqItemId, setInvReqItemId] = useState('');
  const [invReqType, setInvReqType] = useState<InventoryRequestType>('add');
  const [invReqQty, setInvReqQty] = useState<number>(10);
  const [invReqReason, setInvReqReason] = useState('Physical Stock Count Variance');
  const [invReqRemarks, setInvReqRemarks] = useState('');
  const [reversingReq, setReversingReq] = useState<InventoryUpdateRequest | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [rejectingReq, setRejectingReq] = useState<InventoryUpdateRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const openInventoryRequestModal = (itemId?: string) => {
    setInvReqItemId(itemId || pharmacyItems[0]?.id || '');
    setInvReqType('add');
    setInvReqQty(10);
    setInvReqReason('Physical Stock Count Variance');
    setInvReqRemarks('');
    setIsInvReqModalOpen(true);
  };

  const handleSubmitInventoryRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const item = pharmacyItems.find((m) => m.id === invReqItemId);
    if (!item) {
      showNotification('Please select a medicine item.', 'error');
      return;
    }
    const qty = Math.floor(Number(invReqQty) || 0);
    if (qty <= 0) {
      showNotification('Enter a valid quantity greater than zero.', 'error');
      return;
    }
    const delta = invReqType === 'add' ? qty : -qty;
    const nowLabel = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const newReq: InventoryUpdateRequest = {
      id: `invreq-${Date.now()}`,
      requestNumber: `STK-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`,
      pharmacyItemId: item.id,
      medicineName: item.name,
      batchNumber: item.batchNumber || '—',
      dosageForm: item.dosageForm,
      requestType: invReqType,
      quantity: qty,
      requestedDelta: delta,
      stockAtRequest: item.stockQuantity,
      reason: invReqReason.trim() || 'Manual Stock Adjustment',
      remarks: invReqRemarks.trim() || undefined,
      status: 'pending',
      requestedBy: actorName,
      requestedByRole: currentRole.replace(/_/g, ' '),
      requestedAt: nowLabel,
    };
    setInventoryRequests((prev) => [newReq, ...prev]);
    setIsInvReqModalOpen(false);
    setActiveTab('stock_requests');
    showNotification(`Inventory update request ${newReq.requestNumber} submitted for admin approval.`, 'success');
  };

  const handleApproveInventoryRequest = (req: InventoryUpdateRequest) => {
    if (!isAdmin || req.status !== 'pending') return;
    const item = pharmacyItems.find((m) => m.id === req.pharmacyItemId);
    if (!item) {
      showNotification('Medicine item not found in formulary.', 'error');
      return;
    }
    const beforeStock = item.stockQuantity;
    const afterStock = Math.max(0, beforeStock + req.requestedDelta);
    const appliedDelta = afterStock - beforeStock;
    const nowLabel = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    updatePharmacyStock(item.id, req.requestedDelta);
    setInventoryRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: 'approved',
              appliedDelta,
              stockBeforeApproval: beforeStock,
              stockAfterApproval: afterStock,
              approvedBy: actorName,
              approvedAt: nowLabel,
            }
          : r
      )
    );
    showNotification(
      `Approved ${req.requestNumber}: ${item.name} stock updated (${beforeStock} → ${afterStock}).`,
      'success'
    );
  };

  const handleConfirmRejectInventoryRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !rejectingReq || rejectingReq.status !== 'pending') return;
    const nowLabel = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    setInventoryRequests((prev) =>
      prev.map((r) =>
        r.id === rejectingReq.id
          ? {
              ...r,
              status: 'rejected',
              rejectedBy: actorName,
              rejectedAt: nowLabel,
              rejectionReason: rejectionReason.trim() || 'Rejected by Admin',
            }
          : r
      )
    );
    showNotification(`Rejected request ${rejectingReq.requestNumber}. Stock unchanged.`, 'warning');
    setRejectingReq(null);
    setRejectionReason('');
  };

  const handleConfirmReverseInventoryRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !reversingReq || reversingReq.status !== 'approved') return;
    const item = pharmacyItems.find((m) => m.id === reversingReq.pharmacyItemId);
    if (!item) {
      showNotification('Medicine item not found in formulary.', 'error');
      return;
    }
    const effectiveApplied = reversingReq.appliedDelta ?? reversingReq.requestedDelta;
    const reverseDelta = -effectiveApplied;
    const beforeReversal = item.stockQuantity;
    const afterReversal = Math.max(0, beforeReversal + reverseDelta);
    const nowLabel = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    updatePharmacyStock(item.id, reverseDelta);
    setInventoryRequests((prev) =>
      prev.map((r) =>
        r.id === reversingReq.id
          ? {
              ...r,
              status: 'reversed',
              stockBeforeReversal: beforeReversal,
              stockAfterReversal: afterReversal,
              reversedBy: actorName,
              reversedAt: nowLabel,
              reversalReason: reversalReason.trim() || 'Admin stock reversal',
            }
          : r
      )
    );
    showNotification(
      `Reversed ${reversingReq.requestNumber}: ${item.name} stock reverted (${beforeReversal} → ${afterReversal}).`,
      'warning'
    );
    setReversingReq(null);
    setReversalReason('');
  };

  const pendingInvReqCount = inventoryRequests.filter((r) => r.status === 'pending').length;
  const approvedInvReqCount = inventoryRequests.filter((r) => r.status === 'approved').length;
  const reversedInvReqCount = inventoryRequests.filter((r) => r.status === 'reversed').length;
  const rejectedInvReqCount = inventoryRequests.filter((r) => r.status === 'rejected').length;
  const filteredInvRequests = inventoryRequests.filter((r) => {
    if (invReqStatusFilter !== 'all' && r.status !== invReqStatusFilter) return false;
    const q = invReqSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.requestNumber.toLowerCase().includes(q) ||
      r.medicineName.toLowerCase().includes(q) ||
      r.batchNumber.toLowerCase().includes(q) ||
      r.requestedBy.toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q)
    );
  });

  // Customer Sales Returns (Tablets / Medicines Return)
  type CustomerReturnRecord = {
    id: string;
    returnNumber: string;
    billId: string;
    billNumber: string;
    patientName: string;
    date: string;
    items: Array<{ pharmacyItemId: string; medicineName: string; returnQty: number; refundAmount: number }>;
    totalRefund: number;
    reason: string;
    restocked: boolean;
  };
  const RETURNS_KEY = 'hosperp_pharmacy_returns_v1';
  const [salesReturns, setSalesReturns] = useState<CustomerReturnRecord[]>(() => {
    try {
      const raw = localStorage.getItem(RETURNS_KEY);
      return raw ? (JSON.parse(raw) as CustomerReturnRecord[]) : [];
    } catch {
      return [];
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(RETURNS_KEY, JSON.stringify(salesReturns));
    } catch (e) {
      console.error(e);
    }
  }, [salesReturns]);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnBillId, setReturnBillId] = useState('');
  const [returnQtyMap, setReturnQtyMap] = useState<Record<number, number>>({});
  const [returnReason, setReturnReason] = useState('Unused / Extra Tablets');
  const [returnRestock, setReturnRestock] = useState(true);

  const openReturnForBill = (billId?: string) => {
    const picked = billId || pharmacyBills[0]?.id || '';
    setReturnBillId(picked);
    setReturnQtyMap({});
    setReturnReason('Unused / Extra Tablets');
    setReturnRestock(true);
    setReturnModalOpen(true);
  };

  const selectedReturnBill = pharmacyBills.find((b) => b.id === returnBillId);
  const computedReturnItems = (selectedReturnBill?.items || [])
    .map((item, idx) => {
      const qty = Math.min(item.quantity, Math.max(0, Math.floor(Number(returnQtyMap[idx]) || 0)));
      const perUnitWithGst = item.quantity > 0 ? item.totalPrice / item.quantity : item.unitPrice;
      return {
        idx,
        item,
        returnQty: qty,
        refundAmount: qty * perUnitWithGst,
      };
    })
    .filter((x) => x.returnQty > 0);
  const totalReturnRefund = computedReturnItems.reduce((s, x) => s + x.refundAmount, 0);

  const handleSubmitCustomerReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReturnBill || computedReturnItems.length === 0) {
      showNotification('Select at least 1 tablet/medicine quantity to return.', 'info');
      return;
    }
    if (returnRestock) {
      computedReturnItems.forEach(({ item, returnQty }) => {
        if (item.pharmacyItemId) {
          updatePharmacyStock(item.pharmacyItemId, returnQty);
        }
      });
    }
    const retNum = `SR-${new Date().getFullYear()}-${String(salesReturns.length + 1).padStart(3, '0')}`;
    const record: CustomerReturnRecord = {
      id: `sr-${Date.now()}`,
      returnNumber: retNum,
      billId: selectedReturnBill.id,
      billNumber: selectedReturnBill.billNumber,
      patientName: selectedReturnBill.patientName,
      date: formatDate(new Date().toISOString()),
      items: computedReturnItems.map(({ item, returnQty, refundAmount }) => ({
        pharmacyItemId: item.pharmacyItemId,
        medicineName: item.medicineName,
        returnQty,
        refundAmount,
      })),
      totalRefund: totalReturnRefund,
      reason: returnReason,
      restocked: returnRestock,
    };
    setSalesReturns((prev) => [record, ...prev]);
    addTransaction({
      ref: retNum,
      date: record.date,
      type: 'expense',
      category: 'Pharmacy Sales Return',
      amount: totalReturnRefund,
      description: `Customer return (${retNum}) against ${selectedReturnBill.billNumber} — ${selectedReturnBill.patientName} (${returnReason})`,
      paymentChannel: selectedReturnBill.paymentMode || 'Cash',
    });
    setReturnModalOpen(false);
    setActiveTab('returns');
    showNotification(
      `Return ${retNum} saved (${formatCurrency(totalReturnRefund)})${returnRestock ? ' · Stock restored to inventory.' : '.'}`,
      'success'
    );
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [rxFilter, setRxFilter] = useState<'Pending' | 'Completed'>('Pending');
  const [rxSearchTerm, setRxSearchTerm] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [selectedRxDetails, setSelectedRxDetails] = useState<Prescription | null>(null);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [selectedInvoiceToPrint, setSelectedInvoiceToPrint] = useState<PharmacyBill | null>(null);

  const printPharmacyInvoice = () => {
    const invoice = document.getElementById('pharmacy-invoice-content');
    if (!invoice) return;
    const sheet = document.createElement('div');
    sheet.id = 'pharmacy-print-sheet';
    const copy = invoice.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.querySelectorAll('[data-invoice-actions]').forEach(el => el.remove());
    sheet.appendChild(copy);
    document.body.appendChild(sheet);
    document.body.classList.add('printing-pharmacy-invoice');
    const cleanup = () => {
      sheet.remove();
      document.body.classList.remove('printing-pharmacy-invoice');
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    try { window.print(); } finally {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    }
  };

  // Delivery & Payment Fulfillment Modal State (For Doctor Prescriptions)
  const [selectedRxForDelivery, setSelectedRxForDelivery] = useState<Prescription | null>(null);
  const [rxPaymentMode, setRxPaymentMode] = useState<'UPI / QR Code' | 'Cash' | 'Debit/Credit Card'>('UPI / QR Code');
  const [rxCashTendered, setRxCashTendered] = useState<number | ''>('');
  const [rxUpiRef, setRxUpiRef] = useState('UPI/HOSP/' + Math.floor(100000 + Math.random() * 900000));
  const [rxDiscountPercent, setRxDiscountPercent] = useState<number>(0);

  // Individual Medicine Billing State
  const [patientType, setPatientType] = useState<'Walk-in' | 'OPD' | 'IPD'>('Walk-in');
  const [billType, setBillType] = useState<PharmacyBillType>('GST Tax Invoice');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [paymentMode, setPaymentMode] = useState<'UPI / QR Code' | 'Cash' | 'Debit/Credit Card'>('UPI / QR Code');
  const [indivCashTendered, setIndivCashTendered] = useState<number | ''>('');
  const [indivUpiRef, setIndivUpiRef] = useState('UPI/POS/' + Math.floor(100000 + Math.random() * 900000));

  // Billing Line Items
  const [billingItems, setBillingItems] = useState<PharmacyBillItem[]>([]);

  // Item Selector State for Bill
  const [selectedMedId, setSelectedMedId] = useState('');
  const [itemQty, setItemQty] = useState(1);
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'expired' | 'expiring_soon'>('all');
  const [itemFrequency, setItemFrequency] = useState('');
  const [isMedicineModalOpen, setIsMedicineModalOpen] = useState(false);
  const showItemFrequency = showsMedicineFrequency(pharmacyItems.find(m => m.id === selectedMedId));
  const showRowFrequency = (id: string) => showsMedicineFrequency(pharmacyItems.find(m => m.id === id));
  const [itemDiscount, setItemDiscount] = useState(5); // default 5% discount

  // New Drug Form State
  const [itemForm, setItemForm] = useState({
    name: '',
    genericName: '',
    category: 'Antibiotic',
    dosageForm: 'Tablet (Strip of 10)',
    batchNumber: 'BTH-26-90A',
    expiryDate: '30-06-2028',
    stockQuantity: 100,
    reorderLevel: 30,
    unitPrice: 150.00,
    hsnCode: '3004',
    supplier: 'Sun Pharmaceuticals India',
  });

  const handlePatientSelect = (patId: string) => {
    setSelectedPatientId(patId);
    const pat = patients.find((p) => p.id === patId);
    if (pat) {
      setCustomerName(`${pat.firstName} ${pat.lastName}`);
      setCustomerPhone(pat.phone);
    }
  };

  const handleAddMedicineToBill = () => {
    const med = pharmacyItems.find((m) => m.id === selectedMedId);
    if (!med) return;

    if (itemQty > med.stockQuantity) {
      alert(`Only ${med.stockQuantity} units available in stock.`);
      return;
    }

    const rowSubtotal = med.unitPrice * itemQty;
    const discountAmt = (rowSubtotal * itemDiscount) / 100;
    const taxableAmt = rowSubtotal - discountAmt;
    const cgstAmt = (taxableAmt * 2.5) / 100;
    const sgstAmt = (taxableAmt * 2.5) / 100;
    const rowTotal = taxableAmt + cgstAmt + sgstAmt;

    const newItem = {
      pharmacyItemId: med.id,
      medicineName: med.name,
      batchNumber: med.batchNumber,
      expiryDate: med.expiryDate,
      hsnCode: med.hsnCode || '3004',
      quantity: itemQty,
      frequency: showItemFrequency ? itemFrequency : '',
      unitPrice: med.unitPrice,
      discountPercent: itemDiscount,
      cgstPercent: 2.5,
      sgstPercent: 2.5,
      totalPrice: rowTotal,
    };

    setBillingItems([...billingItems, newItem]);
    setSelectedMedId('');
    setItemQty(1);
    setItemFrequency('');
    setIsMedicineModalOpen(false);
    showNotification(`Added ${med.name} (Qty: ${itemQty}) to bill cart`, 'info');
  };

  const handleRemoveBillingItem = (idx: number) => {
    setBillingItems(billingItems.filter((_, i) => i !== idx));
  };

  // Calculations for Individual Bill
  const billSubtotal = billingItems.reduce(
    (sum, it) => sum + it.unitPrice * it.quantity,
    0
  );
  const billDiscount = billingItems.reduce(
    (sum, it) => sum + (it.unitPrice * it.quantity * it.discountPercent) / 100,
    0
  );
  const taxableAmount = billSubtotal - billDiscount;
  const billCgst = taxableAmount * 0.025;
  const billSgst = taxableAmount * 0.025;
  const billTotalGst = billCgst + billSgst;
  const billNetTotal = taxableAmount + billTotalGst;

  const handleGenerateIndividualBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (billingItems.length === 0) {
      alert('Please add at least one medicine item to generate the bill.');
      return;
    }
    if (!customerName || !customerPhone) {
      alert('Please enter patient/customer name and mobile number.');
      return;
    }

    const selectedDoctor = staff.find(member => member.id === selectedDoctorId && member.role === 'doctor' && member.isActive);
    if (patientType !== 'Walk-in' && (!selectedPatientId || !selectedDoctor)) {
      showNotification('Select a hospital patient and doctor before submitting.', 'info');
      return;
    }

    const newBill = createPharmacyBill({
      billType,
      patientType,
      patientName: customerName,
      patientPhone: customerPhone,
      patientMrn: selectedPatientId ? patients.find((p) => p.id === selectedPatientId)?.mrn : undefined,
      doctorName: patientType === 'Walk-in' ? doctorName.trim() : selectedDoctor!.firstName + ' ' + selectedDoctor!.lastName,
      items: billingItems,
      subtotal: billSubtotal,
      discountAmount: billDiscount,
      cgstAmount: billCgst,
      sgstAmount: billSgst,
      totalGstAmount: billTotalGst,
      netTotal: billNetTotal,
      paymentMode,
      pharmacistName: 'Vikram Patel (Reg Pharmacist - DL: KA-B1-20B-99120)',
    });

    // Reset bill state and show printable invoice
    setBillingItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setSelectedPatientId('');
    setSelectedDoctorId('');
    setDoctorName('');
    setBillType('GST Tax Invoice');
    setSelectedInvoiceToPrint(newBill);
    showNotification(`Generated ${newBill.billType} ${newBill.billNumber} for ${customerName}!`, 'success');
  };

  // Helper to calculate totals for prescription fulfillment
  const getRxBillDetails = (rx: Prescription) => {
    let subtotal = 0;
    const itemsWithPricing = rx.items.map((item) => {
      const stockItem = pharmacyItems.find((m) => m.id === item.pharmacyItemId) ||
        pharmacyItems.find((m) => m.name.toLowerCase().includes(item.medicineName.toLowerCase()));
      const unitPrice = stockItem ? stockItem.unitPrice : 45.0;
      const batchNumber = stockItem ? stockItem.batchNumber : 'RX-26-01';
      const expiryDate = stockItem ? stockItem.expiryDate : '2028-06-30';
      const hsnCode = stockItem?.hsnCode || '3004';
      const lineSubtotal = unitPrice * item.quantity;
      subtotal += lineSubtotal;
      return {
        ...item,
        pharmacyItemId: stockItem ? stockItem.id : item.pharmacyItemId,
        unitPrice,
        batchNumber,
        expiryDate,
        hsnCode,
        stockAvailable: stockItem ? stockItem.stockQuantity : 100,
        lineSubtotal,
      };
    });

    const discountAmount = (subtotal * rxDiscountPercent) / 100;
    const taxableAmount = subtotal - discountAmount;
    const cgstAmount = taxableAmount * 0.025;
    const sgstAmount = taxableAmount * 0.025;
    const totalGstAmount = cgstAmount + sgstAmount;
    const serviceFeesTotal = Object.values(rx.serviceFees || {}).reduce((sum, fee) => sum + (fee || 0), 0);
    const netTotal = taxableAmount + totalGstAmount + serviceFeesTotal;

    return {
      serviceFeesTotal,
      itemsWithPricing,
      subtotal,
      discountAmount,
      cgstAmount,
      sgstAmount,
      totalGstAmount,
      netTotal,
    };
  };

  const handleConfirmRxPaymentAndDispense = () => {
    if (!selectedRxForDelivery) return;
    const liveRx = prescriptions.find((p) => p.id === selectedRxForDelivery.id) || selectedRxForDelivery;
    const calc = getRxBillDetails(liveRx);

    const billItems: PharmacyBillItem[] = calc.itemsWithPricing.map((item) => {
      const lineTaxable = item.lineSubtotal * (1 - rxDiscountPercent / 100);
      const rowCgst = lineTaxable * 0.025;
      const rowSgst = lineTaxable * 0.025;
      return {
        pharmacyItemId: item.pharmacyItemId,
        medicineName: item.medicineName,
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        hsnCode: item.hsnCode,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: rxDiscountPercent,
        cgstPercent: 2.5,
        sgstPercent: 2.5,
        totalPrice: lineTaxable + rowCgst + rowSgst,
      };
    });

    const patientRecord = patients.find((p) => p.id === liveRx.patientId || p.mrn === liveRx.patientMrn);

    // Create Pharmacy Bill
    const newBill = createPharmacyBill({
      billType: 'GST Tax Invoice',
      patientType: 'OPD',
      patientName: liveRx.patientName,
      patientPhone: patientRecord?.phone || '+91 98450 12345',
      patientMrn: liveRx.patientMrn,
      doctorName: liveRx.doctorName,
      items: billItems,
      serviceFees: liveRx.serviceFees,
      subtotal: calc.subtotal,
      discountAmount: calc.discountAmount,
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      totalGstAmount: calc.totalGstAmount,
      netTotal: calc.netTotal,
      paymentMode: rxPaymentMode,
      pharmacistName: 'Vikram Patel (Reg Pharmacist - DL: KA-B1-20B-99120)',
    });

    // Mark prescription as dispensed with bill link
    dispensePrescription(liveRx.id, rxPaymentMode, newBill.id);

    // Close fulfillment modal and display printable invoice
    setSelectedRxForDelivery(null);
    setSelectedInvoiceToPrint(newBill);
    showNotification(`Prescription fulfilled! Dispatched medicines and generated bill ${newBill.billNumber}`, 'success');
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = `MED-${String(pharmacyItems.length + 1).padStart(3, '0')}`;

    addPharmacyItem({
      ...itemForm,
      itemCode: code,
      stockQuantity: Number(itemForm.stockQuantity),
      reorderLevel: Number(itemForm.reorderLevel),
      unitPrice: Number(itemForm.unitPrice),
    });

    setIsAddItemModalOpen(false);
    showNotification(`Added new drug ${itemForm.name} to Indian formulary master`, 'success');
  };

  const lowStockCount = pharmacyItems.filter((i) => i.stockQuantity <= i.reorderLevel).length;
  const expiredCount = pharmacyItems.filter((i) => getExpiryInfo(i.expiryDate).isExpired).length;
  const expiringSoonCount = pharmacyItems.filter((i) => getExpiryInfo(i.expiryDate).isExpiringSoon).length;
  const inStockCount = pharmacyItems.filter(
    (i) => i.stockQuantity > i.reorderLevel && !getExpiryInfo(i.expiryDate).isExpired
  ).length;

  const filteredItems = pharmacyItems.filter((m) => {
    const q = searchTerm.trim().toLowerCase();
    const matchSearch =
      !q ||
      (m.name || '').toLowerCase().includes(q) ||
      (m.genericName || '').toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q) ||
      (m.itemCode || '').toLowerCase().includes(q) ||
      (m.batchNumber || '').toLowerCase().includes(q) ||
      (m.hsnCode || '').toLowerCase().includes(q);
    if (!matchSearch) return false;
    const exp = getExpiryInfo(m.expiryDate);
    if (inventoryFilter === 'expired') return exp.isExpired;
    if (inventoryFilter === 'expiring_soon') return exp.isExpiringSoon;
    if (inventoryFilter === 'low_stock') return m.stockQuantity <= m.reorderLevel;
    if (inventoryFilter === 'in_stock') return m.stockQuantity > m.reorderLevel && !exp.isExpired;
    return true;
  });

  const pendingRxCount = prescriptions.filter((p) => !p.isDispensed).length;
  const completedRxCount = prescriptions.length - pendingRxCount;

  const getServiceFeesTotal = (rx: Prescription) =>
    Object.values(rx.serviceFees || {}).reduce((sum, fee) => sum + (fee || 0), 0);

  const getServiceFeeEntries = (fees?: Prescription['serviceFees']) =>
    (
      [
        ['Consultation Fee', fees?.consultation],
        ['Dressing Fee', fees?.dressing],
        ['Procedure Fee', fees?.procedure],
        ['Other Fee', fees?.other],
      ] as const
    ).filter(([, amount]) => (amount || 0) > 0);

  const filteredPrescriptions = prescriptions.filter((rx) => {
    const matchesTab = rxFilter === 'Completed' ? rx.isDispensed : !rx.isDispensed;
    if (!matchesTab) return false;
    const q = rxSearchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      rx.patientName.toLowerCase().includes(q) ||
      rx.patientMrn.toLowerCase().includes(q) ||
      rx.doctorName.toLowerCase().includes(q) ||
      rx.diagnosis.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 font-sans">
      {/* Clean Page Header (Add Patient UI style) */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Pill className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Pharmacy &amp; POS
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Doctor prescription fulfillment, individual GST medicine billing, invoices register, and formulary stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lowStockCount > 0 && (
            <span className="px-3 py-1.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-medium text-xs flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              {lowStockCount} Low Stock
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsAddItemModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium text-sm rounded transition-opacity inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Add Formulary Drug
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Pending Rx"
          value={pendingRxCount}
          subtitle="ready to dispense"
          icon={Clock}
          color="amber"
          onClick={() => setActiveTab('prescriptions')}
        />
        <StatCard
          title="Total Prescriptions"
          value={prescriptions.length}
          subtitle="from doctor desk"
          icon={Pill}
          color="blue"
          onClick={() => setActiveTab('prescriptions')}
        />
        <StatCard
          title="Invoices Issued"
          value={pharmacyBills.length}
          subtitle="GST bills & cash memos"
          icon={Receipt}
          color="emerald"
          onClick={() => setActiveTab('history')}
        />
        <StatCard
          title="Formulary Items"
          value={pharmacyItems.length}
          subtitle={
            expiredCount > 0
              ? `${expiredCount} expired · ${lowStockCount} low stock`
              : lowStockCount > 0
              ? `${lowStockCount} below reorder`
              : 'all stocked'
          }
          icon={Package}
          color={expiredCount > 0 ? 'rose' : 'purple'}
          onClick={() => {
            setInventoryFilter(expiredCount > 0 ? 'expired' : 'all');
            setActiveTab('inventory');
          }}
        />
      </div>

      {/* Clean Segmented Tabs: 1st Doctor Prescriptions Desk, 2nd Individual Medicine Billing */}
      <div className="bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-1 flex flex-wrap gap-1">
        {[
          {
            id: 'prescriptions' as const,
            label: 'Doctor Prescriptions Desk',
            Icon: Pill,
            badge: pendingRxCount > 0 ? `${pendingRxCount} Pending` : String(prescriptions.length),
            badgeClass:
              pendingRxCount > 0
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-400'
                : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
          },
          {
            id: 'billing' as const,
            label: 'Individual Medicine Billing',
            Icon: Receipt,
            badge: undefined,
            badgeClass: '',
          },
          {
            id: 'history' as const,
            label: 'Invoices Register',
            Icon: FileText,
            badge: String(pharmacyBills.length),
            badgeClass: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
          },
          {
            id: 'returns' as const,
            label: 'Customer Returns',
            Icon: RotateCcw,
            badge: String(salesReturns.length),
            badgeClass:
              salesReturns.length > 0
                ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
          },
          {
            id: 'inventory' as const,
            label: 'Formulary & Stock',
            Icon: Package,
            badge: String(pharmacyItems.length),
            badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-400',
          },
          {
            id: 'stock_requests' as const,
            label: 'Stock Update Requests',
            Icon: ClipboardCheck,
            badge: pendingInvReqCount > 0 ? `${pendingInvReqCount} Pending` : String(inventoryRequests.length),
            badgeClass:
              pendingInvReqCount > 0
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
          },
        ].map(({ id, label, Icon, badge, badgeClass }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                isActive
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              />
              <span>{label}</span>
              {badge && (
                <span className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums leading-none ${badgeClass}`}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Individual Medicine Billing (GST Invoice) */}
      {activeTab === 'billing' && (
        <form onSubmit={handleGenerateIndividualBill} className="space-y-6">
          <div className="space-y-6">
            {/* Left 2 Cols: Patient Info & Medicine Entry */}
            <div className="space-y-6">
              {/* Customer / Patient Selection Box */}
              <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-5 py-3.5">
                  <h3 className="font-medium text-zinc-900 dark:text-white text-sm flex items-center gap-2">
                    <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Patient / Customer Details
                  </h3>
                  <div className="inline-flex p-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs">
                    {(['Walk-in', 'OPD', 'IPD'] as const).map((t) => (
                      <button
                        type="button"
                        key={t}
                        onClick={() => {
                          setPatientType(t);
                          setDoctorName('');
                          setSelectedDoctorId('');
                          if (t === 'Walk-in') setSelectedPatientId('');
                        }}
                        className={`px-3 py-1 rounded font-medium transition-colors ${
                          patientType === t
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
                  {patientType !== 'Walk-in' ? (
                    <div>
                      <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Select Hospital Patient <span className="text-rose-500">*</span>
                      </label>
                      <SearchableSelect
                        value={selectedPatientId}
                        onChange={handlePatientSelect}
                        placeholder="Choose registered patient..."
                        searchPlaceholder="Search name or MRN..."
                        buttonClassName="py-2 text-xs"
                        options={patients.map((p) => ({
                          value: p.id,
                          label: `${p.firstName} ${p.lastName}`,
                          sublabel: `${p.mrn} · ${p.phone}`,
                        }))}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Customer / Patient Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ramesh Kumar"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Mobile Number (+91) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98450 00000"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="bill-doctor" className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Prescribed By Doctor {patientType === 'Walk-in' ? '(Optional)' : <span className="text-rose-500">*</span>}
                    </label>
                    {patientType === 'Walk-in' ? (
                      <input id="bill-doctor" type="text" placeholder="Enter doctor name (optional)"
                        value={doctorName} onChange={e => setDoctorName(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm" />
                    ) : (
                      <select id="bill-doctor" required value={selectedDoctorId} onChange={e => setSelectedDoctorId(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm">
                        <option value="">Select doctor</option>
                        {staff.filter(member => member.role === 'doctor' && member.isActive).map(member => (
                          <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <label htmlFor="bill-type" className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Bill Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="bill-type"
                      required
                      value={billType}
                      onChange={(e) => setBillType(e.target.value as PharmacyBillType)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    >
                      {pharmacyBillTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Medicine Item Selector Card */}
              <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-5 py-3.5">
                  <h3 className="font-medium text-zinc-900 dark:text-white text-sm flex items-center gap-2">
                    <Pill className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Add Medicines to Bill (HSN 3004 · 5% GST)
                  </h3>
                  <button type="button" onClick={() => { setSelectedMedId(''); setItemFrequency(''); setItemQty(1); setIsMedicineModalOpen(true); }}
                    className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4" /> Add Medicine
                  </button>
                </div>

                <div className="p-5 space-y-4">
                {/* Billing Table */}
                <div className="border border-zinc-200 dark:border-zinc-800 rounded-md overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[650px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 font-medium uppercase text-[11px] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Medicine &amp; Form</th>
                        <th className="py-2.5 px-3">Batch &amp; Exp</th>
                        <th className="py-2.5 px-3">HSN</th>
                        <th className="py-2.5 px-3">Frequency / SOS</th>
                        <th className="py-2.5 px-3">Qty</th>
                        <th className="py-2.5 px-3">MRP (₹)</th>
                        <th className="py-2.5 px-3">Disc %</th>
                        <th className="py-2.5 px-3">GST (5%)</th>
                        <th className="py-2.5 px-3 text-right">Total (₹)</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {billingItems.length > 0 ? (
                        billingItems.map((item, idx) => {
                          const exp = getExpiryInfo(item.expiryDate);
                          return (
                          <tr key={idx} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                            <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white">{item.medicineName}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                              <div>{item.batchNumber} | <span className={exp.isExpired ? 'text-rose-600 font-semibold' : ''}>{formatDate(item.expiryDate)}</span></div>
                              {exp.isExpired && <Badge variant="danger" size="sm">Expired</Badge>}
                              {exp.isExpiringSoon && <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-zinc-500 dark:text-zinc-400">{item.hsnCode}</td>
                            {showRowFrequency(item.pharmacyItemId) ? (
                            <td className="py-2.5 px-3">
                              <select aria-label={'Frequency for ' + item.medicineName} value={item.frequency || ''}
                                onChange={(e) => setBillingItems(prev => prev.map((row, i) => i === idx ? { ...row, frequency: e.target.value } : row))}
                                className="w-32 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-900">
                                <option value="">Select frequency</option>
                                {frequencyOptions.map(option => <option key={option} value={option}>{option}</option>)}
                              </select>
                            </td>
                            ) : <td className="py-2.5 px-3 text-zinc-400">—</td>}
                            <td className="py-2.5 px-3 font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">{item.quantity}</td>
                            <td className="py-2.5 px-3 tabular-nums">{formatCurrency(item.unitPrice)}</td>
                            <td className="py-2.5 px-3 text-blue-600 dark:text-blue-400 font-medium tabular-nums">{item.discountPercent}%</td>
                            <td className="py-2.5 px-3 text-zinc-500 dark:text-zinc-400 font-mono text-[10px]">
                              CGST: 2.5% + SGST: 2.5%
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-white text-right tabular-nums">
                              {formatCurrency(item.totalPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveBillingItem(idx)}
                                className="text-zinc-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={10} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                            No medicines added yet. Click &ldquo;Add Medicine&rdquo; to select a medicine.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                </div>
              </div>
            </div>

            {/* Right Column: Bill Summary & Checkout */}
            <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-5 py-3.5">
                <h3 className="font-medium text-zinc-900 dark:text-white text-sm">Bill Summary</h3>
                <div className="flex items-center gap-1.5">
                  <Badge variant={billType === 'GST Tax Invoice' ? 'info' : 'warning'} size="sm">
                    {billType}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {billingItems.length} items
                  </Badge>
                </div>
              </div>
              <div className="p-5 space-y-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Gross Total (MRP):</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">{formatCurrency(billSubtotal)}</span>
                  </div>

                  <div className="flex justify-between text-blue-600 dark:text-blue-400 font-medium">
                    <span>Trade Discount:</span>
                    <span className="tabular-nums">-{formatCurrency(billDiscount)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-600 dark:text-zinc-400 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <span>Taxable Value:</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">{formatCurrency(taxableAmount)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-500 dark:text-zinc-400 text-[11px]">
                    <span>CGST (2.5%):</span>
                    <span className="tabular-nums">+{formatCurrency(billCgst)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-500 dark:text-zinc-400 text-[11px]">
                    <span>SGST (2.5%):</span>
                    <span className="tabular-nums">+{formatCurrency(billSgst)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-700 dark:text-zinc-300 font-medium pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <span>Total GST:</span>
                    <span className="tabular-nums">{formatCurrency(billTotalGst)}</span>
                  </div>

                  <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-md flex items-center justify-between text-sm">
                    <span className="font-medium text-blue-900 dark:text-blue-200 uppercase tracking-wide">
                      Total Net Amount:
                    </span>
                    <span className="font-bold text-lg text-blue-700 dark:text-blue-300 tabular-nums">
                      {formatCurrency(billNetTotal)}
                    </span>
                  </div>
                </div>

                {/* Payment Mode Selector */}
                <div className="mt-5 space-y-2">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 uppercase tracking-wide">
                    Payment Mode <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    {(['UPI / QR Code', 'Cash', 'Debit/Credit Card'] as const).map((mode) => (
                      <button
                        type="button"
                        key={mode}
                        onClick={() => setPaymentMode(mode)}
                        className={`p-2 rounded-md border text-center font-medium transition-colors ${
                          paymentMode === mode
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                        }`}
                      >
                        {mode === 'UPI / QR Code' && <QrCode className="w-4 h-4 mx-auto mb-1 text-blue-600 dark:text-blue-400" />}
                        {mode === 'Cash' && <Banknote className="w-4 h-4 mx-auto mb-1 text-emerald-600 dark:text-emerald-400" />}
                        {mode === 'Debit/Credit Card' && <CreditCard className="w-4 h-4 mx-auto mb-1 text-purple-600 dark:text-purple-400" />}
                        <span className="text-[11px] block">{mode === 'Debit/Credit Card' ? 'Card' : mode}</span>
                      </button>
                    ))}
                  </div>

                  {/* Dynamic UPI QR Code Display for Retail Cashier & Patient */}
                  {paymentMode === 'UPI / QR Code' && (
                    <div className="p-3 bg-slate-50 border border-teal-200 rounded-xl space-y-2 text-center">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span className="flex items-center gap-1 text-teal-800">
                          <QrCode className="w-3.5 h-3.5 text-teal-600" /> Dynamic UPI QR Code
                        </span>
                        <span className="text-teal-900 font-extrabold">{formatCurrency(billNetTotal)}</span>
                      </div>

                      <div className="bg-white p-2.5 rounded-lg border border-slate-200 inline-block shadow-xs mx-auto">
                        <svg className="w-28 h-28 mx-auto" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect width="100" height="100" fill="white" />
                          <rect x="10" y="10" width="24" height="24" rx="3" fill="#0f172a" />
                          <rect x="14" y="14" width="16" height="16" rx="2" fill="white" />
                          <rect x="18" y="18" width="8" height="8" rx="1" fill="#0d9488" />
                          <rect x="66" y="10" width="24" height="24" rx="3" fill="#0f172a" />
                          <rect x="70" y="14" width="16" height="16" rx="2" fill="white" />
                          <rect x="74" y="18" width="8" height="8" rx="1" fill="#0d9488" />
                          <rect x="10" y="66" width="24" height="24" rx="3" fill="#0f172a" />
                          <rect x="14" y="70" width="16" height="16" rx="2" fill="white" />
                          <rect x="18" y="74" width="8" height="8" rx="1" fill="#0d9488" />
                          <rect x="38" y="12" width="6" height="6" fill="#0f172a" />
                          <rect x="48" y="12" width="6" height="6" fill="#0f172a" />
                          <rect x="42" y="22" width="6" height="6" fill="#0f172a" />
                          <rect x="52" y="22" width="6" height="6" fill="#0d9488" />
                          <rect x="12" y="38" width="6" height="6" fill="#0f172a" />
                          <rect x="22" y="38" width="6" height="6" fill="#0d9488" />
                          <rect x="32" y="38" width="6" height="6" fill="#0f172a" />
                          <rect x="42" y="38" width="16" height="16" rx="3" fill="#0f172a" />
                          <rect x="45" y="41" width="10" height="10" rx="2" fill="white" />
                          <rect x="48" y="44" width="4" height="4" fill="#0d9488" />
                          <rect x="62" y="38" width="6" height="6" fill="#0f172a" />
                          <rect x="72" y="38" width="6" height="6" fill="#0d9488" />
                          <rect x="82" y="38" width="6" height="6" fill="#0f172a" />
                          <rect x="38" y="58" width="6" height="6" fill="#0d9488" />
                          <rect x="48" y="58" width="6" height="6" fill="#0f172a" />
                          <rect x="58" y="58" width="6" height="6" fill="#0f172a" />
                          <rect x="68" y="58" width="6" height="6" fill="#0d9488" />
                          <rect x="78" y="58" width="6" height="6" fill="#0f172a" />
                          <rect x="38" y="68" width="6" height="6" fill="#0f172a" />
                          <rect x="48" y="68" width="6" height="6" fill="#0d9488" />
                          <rect x="58" y="68" width="6" height="6" fill="#0f172a" />
                          <rect x="68" y="68" width="6" height="6" fill="#0f172a" />
                          <rect x="78" y="68" width="6" height="6" fill="#0d9488" />
                          <rect x="38" y="78" width="6" height="6" fill="#0d9488" />
                          <rect x="48" y="78" width="6" height="6" fill="#0f172a" />
                          <rect x="58" y="78" width="6" height="6" fill="#0d9488" />
                          <rect x="68" y="78" width="6" height="6" fill="#0f172a" />
                          <rect x="78" y="78" width="6" height="6" fill="#0f172a" />
                        </svg>
                        <p className="text-[10px] font-mono text-slate-500 font-bold mt-1">
                          easycarehospital@hdfcbank
                        </p>
                      </div>

                      <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-500 font-bold">
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-sky-700">GPay</span>
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-indigo-700">PhonePe</span>
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-cyan-700">Paytm</span>
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-emerald-700">BHIM</span>
                      </div>

                      <div className="text-left">
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">UPI Ref / UTR No.</label>
                        <input
                          type="text"
                          value={indivUpiRef}
                          onChange={(e) => setIndivUpiRef(e.target.value)}
                          placeholder="e.g. UPI/20261101/99221"
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {/* Cash Change Calculator */}
                  {paymentMode === 'Cash' && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-slate-700">Cash Received (₹)</label>
                        <div className="flex gap-1">
                          {[100, 500, 1000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setIndivCashTendered(amt)}
                              className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded hover:bg-slate-100 font-semibold"
                            >
                              ₹{amt}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="number"
                        value={indivCashTendered}
                        onChange={(e) => setIndivCashTendered(Number(e.target.value))}
                        placeholder={billNetTotal ? `Min ₹${Math.ceil(billNetTotal)}` : 'Enter amount'}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                      />
                      {indivCashTendered !== '' && (
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                          <span className="text-slate-600">Change to Return:</span>
                          <span
                            className={`font-black ${
                              Number(indivCashTendered) >= billNetTotal ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {Number(indivCashTendered) >= billNetTotal
                              ? formatCurrency(Number(indivCashTendered) - billNetTotal)
                              : `Short by ${formatCurrency(billNetTotal - Number(indivCashTendered))}`}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={billingItems.length === 0}
                className="w-full py-2.5 px-4 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-opacity inline-flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Submit &amp; Print Bill
              </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Tab 3: Pharmacy Invoices Register */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <h3 className="font-medium text-zinc-900 dark:text-white text-sm">
              Pharmacy Cash Memo &amp; GST Bill Register
            </h3>
            <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
              {pharmacyBills.length} invoice{pharmacyBills.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="overflow-auto max-h-[calc(100vh-340px)] min-h-[260px]">
            <table className="w-full text-left text-xs min-w-[1080px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
              <tr>
                <th className="py-3 px-4 w-14 text-center">S.No</th>
                <th className="py-3 px-4">Bill # &amp; Time</th>
                <th className="py-3 px-4">Bill Type</th>
                <th className="py-3 px-4">Patient / Customer</th>
                <th className="py-3 px-4">Prescribing Doctor</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4 text-right">Total GST</th>
                <th className="py-3 px-4 text-right">Net Amount (₹)</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {pharmacyBills.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 px-4 text-center">
                    <Receipt className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                  </td>
                </tr>
              ) : (
                pharmacyBills.map((bill, idx) => (
                <tr key={bill.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                  <td className="py-3 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                    {bill.billNumber}
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-sans block font-normal tabular-nums">
                      {formatDate(bill.date)} {bill.time}
                    </span>
                  </td>

                  <td className="py-3 px-4 whitespace-nowrap">
                    <Badge variant={getBillType(bill) === 'GST Tax Invoice' ? 'info' : 'warning'} size="sm">
                      {getBillType(bill)}
                    </Badge>
                  </td>

                  <td className="py-3 px-4">
                    <p className="font-medium text-zinc-900 dark:text-white">{bill.patientName}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                      {bill.patientPhone} {bill.patientMrn ? `· ${bill.patientMrn}` : ''}
                    </p>
                  </td>

                  <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">{bill.doctorName}</td>

                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                    {bill.items.length} Medicines
                  </td>

                  <td className="py-3 px-4 text-right text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {formatCurrency(bill.totalGstAmount)}
                  </td>

                  <td className="py-3 px-4 text-right font-semibold text-zinc-900 dark:text-white text-sm tabular-nums">
                    {formatCurrency(bill.netTotal)}
                  </td>

                  <td className="py-3 px-4">
                    <Badge variant="purple" size="sm">
                      {bill.paymentMode}
                    </Badge>
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openReturnForBill(bill.id)}
                        className="px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 text-orange-700 dark:text-orange-300 font-medium rounded text-xs inline-flex items-center gap-1 transition-colors"
                        title="Return tablets/medicines from this bill"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Return
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceToPrint(bill)}
                        className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded text-xs inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" /> Reprint Bill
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
      )}

      {/* Tab: Customer Returns (Sales Return / Tablet Return) */}
      {activeTab === 'returns' && (
        <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium text-zinc-900 dark:text-white text-sm flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-orange-600" />
                Customer Tablet &amp; Medicine Returns ({salesReturns.length})
              </h3>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Record customer returns against any pharmacy bill and automatically add good tablets back to inventory stock.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openReturnForBill()}
              className="px-3.5 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              New Customer Return
            </button>
          </div>
          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7]">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Return # / Date</th>
                  <th className="py-3 px-4">Against Bill #</th>
                  <th className="py-3 px-4">Customer / Patient</th>
                  <th className="py-3 px-4">Returned Items</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4 text-center">Stock</th>
                  <th className="py-3 px-4 text-right">Refund (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {salesReturns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 px-4 text-center text-zinc-500">
                      <RotateCcw className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No customer returns recorded</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Click <strong>New Customer Return</strong> or <strong>Return</strong> on any invoice.</p>
                    </td>
                  </tr>
                ) : (
                  salesReturns.map((r, idx) => (
                    <tr key={r.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                      <td className="py-3 px-4 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-orange-600 whitespace-nowrap">
                        {r.returnNumber}
                        <span className="block font-sans font-normal text-[11px] text-zinc-500">{r.date}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-blue-600">{r.billNumber}</td>
                      <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white">{r.patientName}</td>
                      <td className="py-3 px-4 space-y-0.5">
                        {r.items.map((it, i) => (
                          <p key={i} className="text-[11px]">
                            {it.medicineName} — <strong>{it.returnQty}</strong> returned
                          </p>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{r.reason}</td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={r.restocked ? 'success' : 'neutral'} size="sm">
                          {r.restocked ? 'Restocked' : 'Damaged / Discarded'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-rose-600 tabular-nums whitespace-nowrap">
                        {formatCurrency(r.totalRefund)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Formulary Master & Stock */}
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-950 p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search brand, generic name, batch or HSN..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => openInventoryRequestModal()}
                  className="px-3.5 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Request Stock Update
                </button>
                <span className="text-xs px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            {/* Clickable Stock & Expiry Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                {([
                  { id: 'all', label: 'All', count: pharmacyItems.length },
                  { id: 'in_stock', label: 'In Stock', count: inStockCount },
                  { id: 'low_stock', label: 'Low Stock', count: lowStockCount },
                  { id: 'expired', label: 'Expired', count: expiredCount },
                  { id: 'expiring_soon', label: 'Expiring Soon', count: expiringSoonCount },
                ] as const).map((pill) => {
                  const active = inventoryFilter === pill.id;
                  const isExpiredPill = pill.id === 'expired';
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setInventoryFilter(pill.id)}
                      className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? isExpiredPill
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                          : isExpiredPill && pill.count > 0
                          ? 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{pill.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums leading-none ${
                          active && isExpiredPill
                            ? 'bg-white/25 text-white'
                            : isExpiredPill && pill.count > 0
                            ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-semibold'
                            : 'bg-zinc-200/80 dark:bg-zinc-700/70 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {pill.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(inventoryFilter !== 'all' || searchTerm.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setInventoryFilter('all');
                    setSearchTerm('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-auto max-h-[calc(100vh-340px)] min-h-[260px]">
              <table className="w-full text-left text-xs min-w-[840px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                <tr>
                  <th className="py-3 px-4 w-14 text-center">S.No</th>
                  <th className="py-3 px-4">Medication &amp; Manufacturer</th>
                  <th className="py-3 px-4">Generic Salt</th>
                  <th className="py-3 px-4">HSN Code</th>
                  <th className="py-3 px-4">Batch # &amp; Expiry</th>
                  <th className="py-3 px-4">Stock Level</th>
                  <th className="py-3 px-4">MRP Rate (₹)</th>
                  <th className="py-3 px-4 text-right">Stock Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 px-4 text-center">
                      <Package className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((med, idx) => {
                  const isLow = med.stockQuantity <= med.reorderLevel;
                  const exp = getExpiryInfo(med.expiryDate);

                  return (
                    <tr
                      key={med.id}
                      className={`transition-colors ${
                        exp.isExpired
                          ? 'bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                      }`}
                    >
                      <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-900 dark:text-white text-sm">{med.name}</div>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                          {med.dosageForm} · {med.supplier}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">{med.genericName}</td>

                      <td className="py-3.5 px-4 font-mono text-zinc-500 dark:text-zinc-400">
                        {med.hsnCode || '3004'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono text-zinc-800 dark:text-zinc-200 font-medium">
                          {med.batchNumber}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p
                            className={`text-[11px] tabular-nums ${
                              exp.isExpired
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : exp.isExpiringSoon
                                ? 'text-amber-600 dark:text-amber-400 font-medium'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            Exp: {formatDate(med.expiryDate)}
                          </p>
                          {exp.isExpired && (
                            <Badge variant="danger" size="sm">Expired</Badge>
                          )}
                          {exp.isExpiringSoon && (
                            <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-semibold tabular-nums ${
                              isLow ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-white'
                            }`}
                          >
                            {med.stockQuantity}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {med.dosageForm.toLowerCase().includes('tab') || med.dosageForm.toLowerCase().includes('cap') ? 'tabs' : 'units'}
                          </span>
                          {isLow && (
                            <Badge variant="danger" size="sm">
                              Low Stock
                            </Badge>
                          )}
                        </div>
                        {(med.tabletsPerStrip || (med.dosageForm.toLowerCase().includes('tab') || med.dosageForm.toLowerCase().includes('cap'))) && (() => {
                          const tps = med.tabletsPerStrip || 10;
                          const strips = Math.floor(med.stockQuantity / tps);
                          const loose = med.stockQuantity % tps;
                          return (
                            <span className="block text-[10px] font-medium text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                              {strips} strip{strips === 1 ? '' : 's'}{loose > 0 ? ` + ${loose} loose` : ''} ({tps}/strip)
                            </span>
                          );
                        })()}
                        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                          Reorder at: {med.reorderLevel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-white tabular-nums">
                        {formatCurrency(med.unitPrice)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openInventoryRequestModal(med.id)}
                          className="px-3 py-1.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          Request Update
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
        </div>
      )}

      {/* Tab 5: Inventory Update Requests (User Request → Admin Approve → Admin Reversal) */}
      {activeTab === 'stock_requests' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Pending Approval"
              value={pendingInvReqCount}
              subtitle="awaiting admin review"
              icon={Clock}
              color="amber"
              onClick={() => setInvReqStatusFilter('pending')}
            />
            <StatCard
              title="Approved"
              value={approvedInvReqCount}
              subtitle="applied to inventory"
              icon={CheckCircle2}
              color="emerald"
              onClick={() => setInvReqStatusFilter('approved')}
            />
            <StatCard
              title="Reversed"
              value={reversedInvReqCount}
              subtitle="reverted by admin"
              icon={RotateCcw}
              color="purple"
              onClick={() => setInvReqStatusFilter('reversed')}
            />
            <StatCard
              title="Rejected"
              value={rejectedInvReqCount}
              subtitle="no stock change"
              icon={XCircle}
              color="rose"
              onClick={() => setInvReqStatusFilter('rejected')}
            />
          </div>

          <div className="bg-white dark:bg-zinc-950 p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={invReqSearch}
                  onChange={(e) => setInvReqSearch(e.target.value)}
                  placeholder="Search request #, medicine, batch, user..."
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={() => openInventoryRequestModal()}
                className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <PlusCircle className="w-4 h-4" />
                New Update Request
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
                {([
                  { id: 'all', label: 'All', count: inventoryRequests.length },
                  { id: 'pending', label: 'Pending', count: pendingInvReqCount },
                  { id: 'approved', label: 'Approved', count: approvedInvReqCount },
                  { id: 'reversed', label: 'Reversed', count: reversedInvReqCount },
                  { id: 'rejected', label: 'Rejected', count: rejectedInvReqCount },
                ] as const).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setInvReqStatusFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                      invReqStatusFilter === pill.id
                        ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-700/70 text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {pill.count}
                    </span>
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {isAdmin
                  ? 'Admin mode: You can Approve, Reject, or Reverse approved stock updates.'
                  : 'User mode: Requests require Admin approval to update inventory.'}
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-auto max-h-[calc(100vh-360px)] min-h-[260px]">
              <table className="w-full text-left text-xs min-w-[980px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">Request #</th>
                    <th className="py-3 px-4">Medicine &amp; Batch</th>
                    <th className="py-3 px-4">Change Qty</th>
                    <th className="py-3 px-4">Stock Impact</th>
                    <th className="py-3 px-4">Reason &amp; Requested By</th>
                    <th className="py-3 px-4">Status &amp; Audit</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredInvRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 px-4 text-center">
                        <ClipboardCheck className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          No inventory update requests found
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Submit a request to add, reduce, or write off stock. Admin approval updates live inventory.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredInvRequests.map((req, idx) => {
                      const liveItem = pharmacyItems.find((m) => m.id === req.pharmacyItemId);
                      const isPositive = req.requestedDelta > 0;
                      const unitLabel =
                        req.dosageForm.toLowerCase().includes('tab') || req.dosageForm.toLowerCase().includes('cap')
                          ? 'tabs'
                          : 'units';
                      return (
                        <tr key={req.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                          <td className="py-3.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                              {req.requestNumber}
                            </p>
                            <p className="text-[10px] text-zinc-500 tabular-nums mt-0.5">{req.requestedAt}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-zinc-900 dark:text-white">{req.medicineName}</p>
                            <p className="text-[10px] font-mono text-zinc-500">Batch: {req.batchNumber}</p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded font-semibold tabular-nums ${
                                isPositive
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                              }`}
                            >
                              {isPositive ? `+${req.quantity}` : `-${req.quantity}`} {unitLabel}
                            </span>
                            <p className="text-[10px] text-zinc-500 mt-0.5 capitalize">
                              {req.requestType === 'add'
                                ? 'Add Stock'
                                : req.requestType === 'write_off'
                                ? 'Damaged / Expired'
                                : 'Reduce Stock'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                            {req.status === 'pending' && (
                              <div className="text-zinc-600 dark:text-zinc-300">
                                <span className="font-semibold">{liveItem?.stockQuantity ?? req.stockAtRequest}</span>
                                <span className="text-zinc-400 mx-1">→</span>
                                <span className="font-semibold text-blue-700 dark:text-blue-400">
                                  {Math.max(0, (liveItem?.stockQuantity ?? req.stockAtRequest) + req.requestedDelta)}
                                </span>
                                <p className="text-[10px] text-zinc-500">projected on approval</p>
                              </div>
                            )}
                            {req.status === 'approved' && (
                              <div className="text-emerald-700 dark:text-emerald-400">
                                <span>{req.stockBeforeApproval}</span>
                                <span className="mx-1">→</span>
                                <span className="font-bold">{req.stockAfterApproval}</span>
                                <p className="text-[10px] text-zinc-500">applied ({(req.appliedDelta ?? req.requestedDelta) >= 0 ? '+' : ''}{req.appliedDelta ?? req.requestedDelta})</p>
                              </div>
                            )}
                            {req.status === 'reversed' && (
                              <div className="text-purple-700 dark:text-purple-300">
                                <span>{req.stockBeforeReversal}</span>
                                <span className="mx-1">→</span>
                                <span className="font-bold">{req.stockAfterReversal}</span>
                                <p className="text-[10px] text-zinc-500">
                                  reverted (was {req.stockBeforeApproval} → {req.stockAfterApproval})
                                </p>
                              </div>
                            )}
                            {req.status === 'rejected' && (
                              <span className="text-zinc-500">Unchanged ({req.stockAtRequest})</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-zinc-800 dark:text-zinc-200">{req.reason}</p>
                            {req.remarks && <p className="text-[10px] text-zinc-500">{req.remarks}</p>}
                            <p className="text-[10px] text-zinc-500 mt-0.5">
                              By <span className="font-medium text-zinc-700 dark:text-zinc-300">{req.requestedBy}</span> ({req.requestedByRole})
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            {req.status === 'pending' && <Badge variant="warning" size="sm">Pending</Badge>}
                            {req.status === 'approved' && (
                              <div className="space-y-0.5">
                                <Badge variant="success" size="sm">Approved</Badge>
                                <p className="text-[10px] text-zinc-500">
                                  {req.approvedBy} · {req.approvedAt}
                                </p>
                              </div>
                            )}
                            {req.status === 'reversed' && (
                              <div className="space-y-0.5">
                                <Badge variant="info" size="sm">Reversed</Badge>
                                <p className="text-[10px] text-zinc-500">
                                  {req.reversedBy} · {req.reversedAt}
                                </p>
                                {req.reversalReason && (
                                  <p className="text-[10px] text-purple-700 dark:text-purple-300">
                                    Reason: {req.reversalReason}
                                  </p>
                                )}
                              </div>
                            )}
                            {req.status === 'rejected' && (
                              <div className="space-y-0.5">
                                <Badge variant="danger" size="sm">Rejected</Badge>
                                <p className="text-[10px] text-zinc-500">
                                  {req.rejectedBy} · {req.rejectedAt}
                                </p>
                                {req.rejectionReason && (
                                  <p className="text-[10px] text-rose-600 dark:text-rose-400">
                                    Reason: {req.rejectionReason}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {req.status === 'pending' && isAdmin && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleApproveInventoryRequest(req)}
                                  className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingReq(req);
                                    setRejectionReason('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-[11px] font-medium"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                            {req.status === 'pending' && !isAdmin && (
                              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                                Awaiting Admin
                              </span>
                            )}
                            {req.status === 'approved' && isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReversingReq(req);
                                  setReversalReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-md border border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-950/70 text-[11px] font-medium inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reverse
                              </button>
                            )}
                            {req.status === 'approved' && !isAdmin && (
                              <span className="text-[11px] text-zinc-400">Locked</span>
                            )}
                            {(req.status === 'reversed' || req.status === 'rejected') && (
                              <span className="text-[11px] text-zinc-400">Closed</span>
                            )}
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
      )}

      {/* Doctor Prescriptions Desk */}
      {activeTab === 'prescriptions' && (
        <div className="space-y-4">
          {/* Sub-tabs (Pending / Completed) + Search Bar */}
          <div className="bg-white dark:bg-zinc-950 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 self-start"
              role="tablist"
              aria-label="Prescription status tabs"
            >
              {(
                [
                  { id: 'Pending' as const, label: 'Pending', count: pendingRxCount, activeBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' },
                  { id: 'Completed' as const, label: 'Completed', count: completedRxCount, activeBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' },
                ] as const
              ).map((tab) => {
                const isActive = rxFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setRxFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                      isActive
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums leading-none ${
                        isActive ? tab.activeBadge : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search patient, MRN, doctor or diagnosis..."
                value={rxSearchTerm}
                onChange={(e) => setRxSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* List-wise Table with S.No & Frozen Sticky Header */}
          <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <h3 className="font-medium text-zinc-900 dark:text-white text-sm flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {rxFilter === 'Pending' ? 'Pending Prescriptions' : 'Completed & Dispensed Prescriptions'}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                {filteredPrescriptions.length} record{filteredPrescriptions.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="overflow-auto max-h-[calc(100vh-360px)] min-h-[260px]">
              <table className="w-full text-left text-xs min-w-[920px]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                  <tr>
                    <th className="py-3 px-4 w-14 text-center">S.No</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Diagnosis</th>
                    <th className="py-3 px-4 text-center">Items</th>
                    <th className="py-3 px-4 text-right">Doctor Fees</th>
                    <th className="py-3 px-4 text-right">Total (₹)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredPrescriptions.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-14 px-4 text-center">
                        <Pill className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data found</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                          {rxFilter === 'Pending'
                            ? 'No pending doctor prescriptions awaiting fulfillment.'
                            : 'No completed prescriptions match your search.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredPrescriptions.map((rx, idx) => {
                      const pat = patients.find((p) => p.id === rx.patientId || p.mrn === rx.patientMrn);
                      const doctorFees = getServiceFeesTotal(rx);
                      const linkedBill = rx.billId ? pharmacyBills.find((b) => b.id === rx.billId) : undefined;
                      const calc = getRxBillDetails(rx);
                      const displayTotal = linkedBill ? linkedBill.netTotal : calc.netTotal;

                      return (
                        <tr
                          key={rx.id}
                          onClick={() => setSelectedRxDetails(rx)}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              {pat?.photoUrl ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewPhoto({
                                      url: pat.photoUrl!,
                                      title: rx.patientName,
                                      subtitle: rx.patientMrn,
                                    });
                                  }}
                                  className="w-8 h-8 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0 hover:ring-2 hover:ring-blue-500 transition-all"
                                  title="Preview photo"
                                >
                                  <img src={pat.photoUrl} alt={rx.patientName} className="w-full h-full object-cover" />
                                </button>
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[11px] font-semibold shrink-0">
                                  {rx.patientName
                                    .split(' ')
                                    .map((w) => w[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-zinc-900 dark:text-white text-sm truncate">{rx.patientName}</p>
                                <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{rx.patientMrn}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300">{rx.doctorName}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                            {formatDate(rx.date)}
                          </td>
                          <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300 max-w-[200px] truncate" title={rx.diagnosis}>
                            {rx.diagnosis}
                          </td>
                          <td className="py-3.5 px-4 text-center tabular-nums">
                            <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                              {rx.items.length}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums">
                            {doctorFees > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 font-medium">
                                {formatCurrency(doctorFees)}
                              </span>
                            ) : (
                              <span className="text-zinc-400 dark:text-zinc-600">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                            {formatCurrency(displayTotal)}
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant={rx.isDispensed ? 'success' : 'warning'} size="sm">
                              {rx.isDispensed ? 'Completed' : 'Pending'}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => setSelectedRxDetails(rx)}
                                className="px-2.5 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Details
                              </button>
                              {!rx.isDispensed ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRxForDelivery(rx);
                                    setRxCashTendered('');
                                    setRxDiscountPercent(0);
                                  }}
                                  className="px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium transition-opacity"
                                >
                                  Fulfill
                                </button>
                              ) : (
                                linkedBill && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedInvoiceToPrint(linkedBill)}
                                    className="px-2.5 py-1.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                    Bill
                                  </button>
                                )
                              )}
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
      )}

      {/* Modal: Prescription Details */}
      {selectedRxDetails && (() => {
        const liveRxDetails = prescriptions.find((p) => p.id === selectedRxDetails.id) || selectedRxDetails;
        const detailCalc = getRxBillDetails(liveRxDetails);
        const detailFees = getServiceFeeEntries(liveRxDetails.serviceFees);
        const linkedBill = liveRxDetails.billId
          ? pharmacyBills.find((b) => b.id === liveRxDetails.billId)
          : undefined;

        return (
          <Modal
            isOpen
            onClose={() => setSelectedRxDetails(null)}
            title="Prescription Details"
            subtitle={`${liveRxDetails.patientName} · ${liveRxDetails.patientMrn}`}
            maxWidth="2xl"
          >
            <div className="space-y-4 text-xs font-sans">
              {/* Patient & Doctor Meta Card */}
              <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">Doctor</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{liveRxDetails.doctorName}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">Date</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">{formatDate(liveRxDetails.date)}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">Diagnosis</span>
                  <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{liveRxDetails.diagnosis}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">Status</span>
                  <div className="mt-0.5">
                    <Badge variant={liveRxDetails.isDispensed ? 'success' : 'warning'} size="sm">
                      {liveRxDetails.isDispensed ? 'Completed' : 'Pending'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Prescribed Medicines Card */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <h3 className="font-medium text-zinc-900 dark:text-white text-xs flex items-center gap-1.5">
                    <Pill className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Prescribed Medicines ({liveRxDetails.items.length})
                  </h3>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {!liveRxDetails.isDispensed ? 'Qty editable · HSN 3004' : 'HSN 3004'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[540px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-3 py-2.5 w-12 text-center">S.No</th>
                        <th className="px-3 py-2.5">Medicine</th>
                        <th className="px-3 py-2.5">SOS / Frequency</th>
                        <th className="px-3 py-2.5">Food Timing</th>
                        <th className="px-3 py-2.5 text-center w-32">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {liveRxDetails.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-zinc-500 dark:text-zinc-400">
                            No medicines prescribed — doctor consultation / service fees only.
                          </td>
                        </tr>
                      ) : (
                        liveRxDetails.items.map((item, index) => (
                          <tr key={index} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                            <td className="px-3 py-2.5 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">{index + 1}</td>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-zinc-900 dark:text-white">{item.medicineName}</p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {item.dosage} · {item.durationDays} days
                              </p>
                              {item.instructions && (
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{item.instructions}</p>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {showRowFrequency(item.pharmacyItemId) && item.frequency ? (
                                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300">
                                  {item.frequency}
                                </span>
                              ) : (
                                <span className="text-zinc-400">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                              {item.mealTiming || 'Not specified'}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {!liveRxDetails.isDispensed ? (
                                <div className="inline-flex items-center rounded border border-zinc-300 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-900">
                                  <button
                                    type="button"
                                    aria-label={`Decrease quantity for ${item.medicineName}`}
                                    onClick={() =>
                                      updatePrescriptionItemQuantity(
                                        liveRxDetails.id,
                                        index,
                                        Math.max(1, item.quantity - 1)
                                      )
                                    }
                                    className="px-2 py-1 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    aria-label={`Quantity for ${item.medicineName}`}
                                    value={item.quantity}
                                    onChange={(e) =>
                                      updatePrescriptionItemQuantity(
                                        liveRxDetails.id,
                                        index,
                                        Math.max(1, Number(e.target.value) || 1)
                                      )
                                    }
                                    className="w-12 py-1 text-center text-xs font-semibold text-zinc-900 dark:text-white bg-transparent border-x border-zinc-200 dark:border-zinc-700 focus:outline-none tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Increase quantity for ${item.medicineName}`}
                                    onClick={() =>
                                      updatePrescriptionItemQuantity(
                                        liveRxDetails.id,
                                        index,
                                        item.quantity + 1
                                      )
                                    }
                                    className="px-2 py-1 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold"
                                  >
                                    +
                                  </button>
                                </div>
                              ) : (
                                <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                                  {item.quantity}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Charges & Doctor Service Fees Breakdown */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-2">
                <h4 className="font-medium text-zinc-900 dark:text-white text-xs pb-2 border-b border-zinc-200 dark:border-zinc-800">
                  Bill &amp; Doctor Fee Summary
                </h4>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Medicines Subtotal (MRP)</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatCurrency(linkedBill ? linkedBill.subtotal : detailCalc.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Total GST (CGST 2.5% + SGST 2.5%)</span>
                  <span className="tabular-nums">
                    {formatCurrency(linkedBill ? linkedBill.totalGstAmount : detailCalc.totalGstAmount)}
                  </span>
                </div>
                {detailFees.map(([label, amount]) => (
                  <div key={label} className="flex justify-between text-blue-700 dark:text-blue-300 font-medium">
                    <span>{label}</span>
                    <span className="tabular-nums">{formatCurrency(amount || 0)}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-sm">
                  <span className="font-semibold text-zinc-900 dark:text-white">
                    {liveRxDetails.isDispensed ? 'Total Net Amount (Paid)' : 'Estimated Total Net Amount'}
                  </span>
                  <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                    {formatCurrency(linkedBill ? linkedBill.netTotal : detailCalc.netTotal)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setSelectedRxDetails(null)}
                  className="px-4 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium transition-colors"
                >
                  Close
                </button>
                {!liveRxDetails.isDispensed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRxForDelivery(liveRxDetails);
                      setSelectedRxDetails(null);
                      setRxCashTendered('');
                      setRxDiscountPercent(0);
                    }}
                    className="px-4 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium transition-opacity"
                  >
                    Fulfill &amp; Collect Payment
                  </button>
                ) : (
                  linkedBill && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRxDetails(null);
                        setSelectedInvoiceToPrint(linkedBill);
                      }}
                      className="px-4 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-opacity"
                    >
                      <Printer className="w-4 h-4" />
                      View GST Bill
                    </button>
                  )
                )}
              </div>
            </div>
          </Modal>
        );
      })()}

      <Modal isOpen={isMedicineModalOpen} onClose={() => setIsMedicineModalOpen(false)}
        title="Add Medicine" subtitle="Select a medicine and enter bill details." maxWidth="lg">
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium" htmlFor="bill-medicine">Select Medicine</label>
            <select id="bill-medicine" value={selectedMedId}
              onChange={e => { setSelectedMedId(e.target.value); setItemFrequency(''); }}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm">
              <option value="">Choose medicine</option>
              {pharmacyItems.map(m => {
                const exp = getExpiryInfo(m.expiryDate);
                return (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.batchNumber} · Stock: {m.stockQuantity} · Exp: {formatDate(m.expiryDate)}{exp.isExpired ? ' [EXPIRED]' : exp.isExpiringSoon ? ` [${exp.badgeLabel}]` : ''} · {formatCurrency(m.unitPrice)}
                  </option>
                );
              })}
            </select>
            {selectedMedId && (() => {
              const med = pharmacyItems.find((m) => m.id === selectedMedId);
              if (!med) return null;
              const exp = getExpiryInfo(med.expiryDate);
              return (
                <div
                  className={`p-2.5 rounded-md border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    exp.isExpired
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                      : exp.isExpiringSoon
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <span className="tabular-nums">
                    Stock: <strong>{med.stockQuantity}</strong> · Batch: <strong className="font-mono">{med.batchNumber}</strong> · Exp: <strong>{formatDate(med.expiryDate)}</strong>
                  </span>
                  {exp.isExpired ? (
                    <Badge variant="danger" size="sm">Expired</Badge>
                  ) : exp.isExpiringSoon ? (
                    <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>
                  ) : null}
                </div>
              );
            })()}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {showItemFrequency && <div>
              <label className="block text-xs font-medium mb-1.5">Frequency / SOS</label>
              <select value={itemFrequency} onChange={e => setItemFrequency(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm">
                <option value="">Select frequency</option>
                {frequencyOptions.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>}
            <div>
              <label className="block text-xs font-medium mb-1.5">Quantity</label>
              <input type="number" min={1} value={itemQty} onChange={e => setItemQty(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Discount %</label>
              <input type="number" min={0} max={100} value={itemDiscount} onChange={e => setItemDiscount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
            <button type="button" onClick={() => setIsMedicineModalOpen(false)}
              className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm">Cancel</button>
            <button type="button" disabled={!selectedMedId || itemQty < 1 || itemDiscount < 0 || itemDiscount > 100}
              onClick={handleAddMedicineToBill}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-md text-sm font-medium">Add Medicine</button>
          </div>
        </div>
      </Modal>

      {/* Modal: Fulfill Prescription & Collect Payment (Add Patient UI style) */}
      {selectedRxForDelivery && (
        <Modal
          isOpen={Boolean(selectedRxForDelivery)}
          onClose={() => setSelectedRxForDelivery(null)}
          title="Fulfill Prescription & Collect Patient Payment"
          subtitle={`Prescription for ${selectedRxForDelivery.patientName} (${selectedRxForDelivery.patientMrn})`}
          maxWidth="2xl"
        >
          {(() => {
            const liveDeliveryRx = prescriptions.find((p) => p.id === selectedRxForDelivery.id) || selectedRxForDelivery;
            const rxCalc = getRxBillDetails(liveDeliveryRx);
            const feeEntries = getServiceFeeEntries(liveDeliveryRx.serviceFees);

            return (
              <div className="space-y-4 text-xs font-sans">
                {/* Patient / Doctor / Diagnosis Meta Card */}
                <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">
                      Patient
                    </span>
                    <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{selectedRxForDelivery.patientName}</p>
                    <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{selectedRxForDelivery.patientMrn}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">
                      Prescribed By
                    </span>
                    <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{selectedRxForDelivery.doctorName}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">OPD Consultation</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400">
                      Diagnosis
                    </span>
                    <p className="font-medium text-zinc-900 dark:text-white truncate mt-0.5" title={selectedRxForDelivery.diagnosis}>
                      {selectedRxForDelivery.diagnosis}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Date: {formatDate(selectedRxForDelivery.date)}
                    </p>
                  </div>
                </div>

                {/* Prescribed Items & Stock Status Card */}
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[11px]">
                    <span className="font-medium text-zinc-900 dark:text-white flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Medicines to Deliver &amp; Dispense ({selectedRxForDelivery.items.length} items)
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">HSN Code: 3004</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[580px]">
                      <thead className="bg-zinc-50 dark:bg-zinc-900 text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                        <tr>
                          <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                          <th className="py-2.5 px-3">Medicine &amp; Dosage</th>
                          <th className="py-2.5 px-3">Frequency</th>
                          <th className="py-2.5 px-3">Meal Timing</th>
                          <th className="py-2.5 px-3 text-center">Qty</th>
                          <th className="py-2.5 px-3 text-right">MRP (₹)</th>
                          <th className="py-2.5 px-3 text-right">Total (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {rxCalc.itemsWithPricing.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 px-3 text-center text-zinc-500 dark:text-zinc-400">
                              No medicines prescribed — collecting doctor consultation / service fees only.
                            </td>
                          </tr>
                        ) : (
                          rxCalc.itemsWithPricing.map((item, idx) => (
                            <tr key={idx} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                              <td className="py-2.5 px-3 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-medium text-zinc-900 dark:text-white">{item.medicineName}</span>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-1 mt-0.5">
                                  <span>{item.dosage}</span>
                                  <span>·</span>
                                  <span className="font-mono">{item.batchNumber}</span>
                                  <span>·</span>
                                  <span
                                    className={
                                      item.stockAvailable >= item.quantity
                                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                        : 'text-rose-600 dark:text-rose-400 font-semibold'
                                    }
                                  >
                                    {item.stockAvailable >= item.quantity
                                      ? `In Stock (${item.stockAvailable})`
                                      : `Low (${item.stockAvailable})`}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                {showRowFrequency(item.pharmacyItemId) && item.frequency ? (
                                  <span className="font-mono text-[11px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 px-1.5 py-0.5 rounded">
                                    {item.frequency}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400">—</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                                    item.mealTiming === 'Before Food'
                                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900'
                                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                                  }`}
                                >
                                  {item.mealTiming || 'After Food'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <div className="inline-flex items-center rounded border border-zinc-300 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-900">
                                  <button
                                    type="button"
                                    aria-label={`Decrease quantity for ${item.medicineName}`}
                                    onClick={() =>
                                      updatePrescriptionItemQuantity(
                                        selectedRxForDelivery.id,
                                        idx,
                                        Math.max(1, item.quantity - 1)
                                      )
                                    }
                                    className="px-2 py-1 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    aria-label={`Quantity for ${item.medicineName}`}
                                    value={item.quantity}
                                    onChange={(e) =>
                                      updatePrescriptionItemQuantity(
                                        selectedRxForDelivery.id,
                                        idx,
                                        Math.max(1, Number(e.target.value) || 1)
                                      )
                                    }
                                    className="w-12 py-1 text-center text-xs font-semibold text-blue-700 dark:text-blue-300 bg-transparent border-x border-zinc-200 dark:border-zinc-700 focus:outline-none tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Increase quantity for ${item.medicineName}`}
                                    onClick={() =>
                                      updatePrescriptionItemQuantity(
                                        selectedRxForDelivery.id,
                                        idx,
                                        item.quantity + 1
                                      )
                                    }
                                    className="px-2 py-1 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right text-zinc-600 dark:text-zinc-400 tabular-nums">
                                {formatCurrency(item.unitPrice)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                                {formatCurrency(item.lineSubtotal)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Invoice Summary & Payment Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left: Invoice Total Breakdown */}
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-2.5">
                    <h3 className="font-medium text-sm text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      Invoice Total
                    </h3>
                    <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                      <span>Medicines (MRP)</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">{formatCurrency(rxCalc.subtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400">
                      <label htmlFor="rx-discount" className="text-xs">Trade Discount (%)</label>
                      <input
                        id="rx-discount"
                        type="number"
                        min={0}
                        max={100}
                        value={rxDiscountPercent}
                        onChange={(e) => setRxDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                        className="w-20 px-2 py-1 text-right bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 tabular-nums"
                      />
                    </div>
                    {rxDiscountPercent > 0 && (
                      <div className="flex justify-between text-blue-600 dark:text-blue-400 font-medium">
                        <span>Discount ({rxDiscountPercent}%)</span>
                        <span className="tabular-nums">-{formatCurrency(rxCalc.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400 text-[11px]">
                      <span>CGST (2.5%)</span>
                      <span className="tabular-nums">+{formatCurrency(rxCalc.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400 text-[11px]">
                      <span>SGST (2.5%)</span>
                      <span className="tabular-nums">+{formatCurrency(rxCalc.sgstAmount)}</span>
                    </div>
                    <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex justify-between font-semibold text-zinc-700 dark:text-zinc-300">
                      <span>Total GST (CGST + SGST)</span>
                      <span className="tabular-nums">{formatCurrency(rxCalc.totalGstAmount)}</span>
                    </div>
                    {feeEntries.length > 0 && (
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                        <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Doctor Added Fees
                        </p>
                        {feeEntries.map(([label, amount]) => (
                          <div key={label} className="flex justify-between text-blue-700 dark:text-blue-300 font-medium">
                            <span>{label}</span>
                            <span className="tabular-nums">+{formatCurrency(amount || 0)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-md flex items-center justify-between">
                      <span className="font-medium text-blue-900 dark:text-blue-200 text-xs uppercase tracking-wide">
                        Total Net Amount
                      </span>
                      <span className="font-bold text-lg text-blue-700 dark:text-blue-300 tabular-nums">
                        {formatCurrency(rxCalc.netTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Payment Mode */}
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3">
                    <h3 className="font-medium text-sm text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      Payment Mode
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'UPI / QR Code', icon: QrCode, label: 'UPI / QR' },
                        { id: 'Cash', icon: Banknote, label: 'Cash' },
                        { id: 'Debit/Credit Card', icon: CreditCard, label: 'Card' },
                      ].map((m) => {
                        const Icon = m.icon;
                        const isSel = rxPaymentMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setRxPaymentMode(m.id as 'UPI / QR Code' | 'Cash' | 'Debit/Credit Card')}
                            className={`p-2.5 rounded-md border text-center transition-colors ${
                              isSel
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <Icon className="w-4 h-4 mx-auto mb-1" />
                            <span className="text-[11px] font-medium block">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* QR Code view */}
                    {rxPaymentMode === 'UPI / QR Code' && (
                      <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md text-center space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                            <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Dynamic Hospital UPI QR
                          </span>
                          <span className="font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                            {formatCurrency(rxCalc.netTotal)}
                          </span>
                        </div>
                        <div className="bg-white p-2 rounded border border-zinc-200 inline-block">
                          <svg className="w-24 h-24 mx-auto" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect width="100" height="100" fill="white" />
                            <rect x="10" y="10" width="24" height="24" rx="3" fill="#0f172a" />
                            <rect x="14" y="14" width="16" height="16" rx="2" fill="white" />
                            <rect x="18" y="18" width="8" height="8" rx="1" fill="#2563eb" />
                            <rect x="66" y="10" width="24" height="24" rx="3" fill="#0f172a" />
                            <rect x="70" y="14" width="16" height="16" rx="2" fill="white" />
                            <rect x="74" y="18" width="8" height="8" rx="1" fill="#2563eb" />
                            <rect x="10" y="66" width="24" height="24" rx="3" fill="#0f172a" />
                            <rect x="14" y="70" width="16" height="16" rx="2" fill="white" />
                            <rect x="18" y="74" width="8" height="8" rx="1" fill="#2563eb" />
                            <rect x="38" y="12" width="6" height="6" fill="#0f172a" />
                            <rect x="48" y="12" width="6" height="6" fill="#0f172a" />
                            <rect x="42" y="22" width="6" height="6" fill="#0f172a" />
                            <rect x="52" y="22" width="6" height="6" fill="#2563eb" />
                            <rect x="12" y="38" width="6" height="6" fill="#0f172a" />
                            <rect x="22" y="38" width="6" height="6" fill="#2563eb" />
                            <rect x="32" y="38" width="6" height="6" fill="#0f172a" />
                            <rect x="42" y="38" width="16" height="16" rx="3" fill="#0f172a" />
                            <rect x="45" y="41" width="10" height="10" rx="2" fill="white" />
                            <rect x="48" y="44" width="4" height="4" fill="#2563eb" />
                            <rect x="62" y="38" width="6" height="6" fill="#0f172a" />
                            <rect x="72" y="38" width="6" height="6" fill="#2563eb" />
                            <rect x="82" y="38" width="6" height="6" fill="#0f172a" />
                            <rect x="38" y="58" width="6" height="6" fill="#2563eb" />
                            <rect x="48" y="58" width="6" height="6" fill="#0f172a" />
                            <rect x="58" y="58" width="6" height="6" fill="#0f172a" />
                            <rect x="68" y="58" width="6" height="6" fill="#2563eb" />
                            <rect x="78" y="58" width="6" height="6" fill="#0f172a" />
                            <rect x="38" y="68" width="6" height="6" fill="#0f172a" />
                            <rect x="48" y="68" width="6" height="6" fill="#2563eb" />
                            <rect x="58" y="68" width="6" height="6" fill="#0f172a" />
                            <rect x="68" y="68" width="6" height="6" fill="#0f172a" />
                            <rect x="78" y="68" width="6" height="6" fill="#2563eb" />
                            <rect x="38" y="78" width="6" height="6" fill="#2563eb" />
                            <rect x="48" y="78" width="6" height="6" fill="#0f172a" />
                            <rect x="58" y="78" width="6" height="6" fill="#2563eb" />
                            <rect x="68" y="78" width="6" height="6" fill="#0f172a" />
                            <rect x="78" y="78" width="6" height="6" fill="#0f172a" />
                          </svg>
                          <p className="text-[10px] font-mono text-zinc-600 mt-1">easycarehospital@hdfcbank</p>
                        </div>
                        <div className="text-left">
                          <label className="block text-[10px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            UPI Ref / UTR No.
                          </label>
                          <input
                            type="text"
                            value={rxUpiRef}
                            onChange={(e) => setRxUpiRef(e.target.value)}
                            placeholder="UTR / Transaction Ref #"
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    )}

                    {/* Cash view */}
                    {rxPaymentMode === 'Cash' && (
                      <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">Cash Tendered (₹)</span>
                          <div className="flex gap-1">
                            {[100, 500, 1000].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setRxCashTendered(c)}
                                className="px-2 py-0.5 text-[10px] bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded text-zinc-700 dark:text-zinc-300 font-medium"
                              >
                                ₹{c}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="number"
                          value={rxCashTendered}
                          onChange={(e) => setRxCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={`Min ₹${Math.ceil(rxCalc.netTotal)}`}
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 tabular-nums"
                        />
                        {rxCashTendered !== '' && (
                          <div className="flex justify-between text-xs pt-2 border-t border-zinc-200 dark:border-zinc-800">
                            <span className="text-zinc-600 dark:text-zinc-400">Change to Return:</span>
                            <span
                              className={`font-semibold tabular-nums ${
                                Number(rxCashTendered) >= rxCalc.netTotal
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {Number(rxCashTendered) >= rxCalc.netTotal
                                ? formatCurrency(Number(rxCashTendered) - rxCalc.netTotal)
                                : `Short by ${formatCurrency(rxCalc.netTotal - Number(rxCashTendered))}`}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Card view */}
                    {rxPaymentMode === 'Debit/Credit Card' && (
                      <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md text-zinc-600 dark:text-zinc-400 text-[11px] flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span>Swipe or tap patient card on POS terminal for {formatCurrency(rxCalc.netTotal)}.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setSelectedRxForDelivery(null)}
                    className="px-4 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmRxPaymentAndDispense}
                    className="px-5 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium transition-opacity inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirm Payment &amp; Deliver Medicines
                  </button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Official Indian Pharmacy GST Tax Invoice / Cash Memo Modal */}
      {selectedInvoiceToPrint && (
        <Modal
          isOpen={Boolean(selectedInvoiceToPrint)}
          onClose={() => setSelectedInvoiceToPrint(null)}
          title={`Pharmacy ${getBillType(selectedInvoiceToPrint)}`}
          subtitle={`Bill No: ${selectedInvoiceToPrint.billNumber} · Bill Type: ${getBillType(selectedInvoiceToPrint)}`}
          maxWidth="4xl"
        >
          <div id="pharmacy-invoice-content" className="invoice-paper bg-white text-slate-900 border border-slate-200 rounded-lg p-4 sm:p-6 space-y-5 text-xs font-sans">
            {/* Header */}
            <div className="invoice-heading border-b-2 border-slate-800 pb-4 flex flex-wrap justify-between items-start gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                  {(hospitalProfile?.hospitalName || 'EASY CARE SUPER-SPECIALITY HOSPITAL').toUpperCase()} PHARMACY
                </h2>
                <p className="text-[11px] text-slate-600">
                  Licensed 24x7 Inpatient & Retail Medical Dispensary • {hospitalProfile?.address || '124/B Healthcare Boulevard, Metro District, Bengaluru - 560001'}
                </p>
                <div className="text-[10px] text-slate-500 mt-1 space-y-0.5">
                  <p>Drug License No: <strong className="text-slate-800">{hospitalProfile?.drugLicenseNumber || 'KA-B1-20B-99120 & 21B-99121'}</strong></p>
                  <p>GSTIN: <strong className="text-slate-800">{hospitalProfile?.gstin || '29AABCE9988D1Z5'}</strong> • Phone: <strong className="text-slate-800">{hospitalProfile?.phone || '+91 80 4910 2200'}</strong></p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-bold text-xs border border-slate-400 text-slate-900 px-2 py-1 rounded">
                  {getBillType(selectedInvoiceToPrint).toUpperCase()}
                </span>
                <p className="text-[11px] font-mono font-bold text-slate-900 mt-1.5">
                  {selectedInvoiceToPrint.billNumber}
                </p>
                <p className="text-[10px] text-slate-500">
                  Date: {formatDate(selectedInvoiceToPrint.date)} {selectedInvoiceToPrint.time}
                </p>
              </div>
            </div>

            {/* Patient & Doctor Meta */}
            <div className="invoice-patient grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Patient Name</span>
                <p className="font-bold text-slate-900">{selectedInvoiceToPrint.patientName}</p>
                <p className="text-[10px] font-mono text-slate-500">
                  {selectedInvoiceToPrint.patientPhone}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Prescribing Doctor</span>
                <p className="font-bold text-slate-900">{selectedInvoiceToPrint.doctorName || 'Not specified'}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Payment Mode</span>
                <p className="font-bold text-teal-800">{selectedInvoiceToPrint.paymentMode}</p>
              </div>
            </div>

            {/* Items Table */}
            <div className="invoice-table-wrap border border-slate-200 rounded-lg overflow-x-auto">
              <table className="invoice-table w-full text-left">
                <thead className="bg-slate-100 font-bold text-slate-700 uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-2.5">S.No</th>
                    <th className="py-2 px-2.5">Medicine Description</th>
                    <th className="py-2 px-2.5">HSN</th>
                    <th className="py-2 px-2.5">Batch</th>
                    <th className="py-2 px-2.5">Exp (DD-MM-YYYY)</th>
                    <th className="py-2 px-2.5">Frequency / SOS</th>
                    <th className="py-2 px-2.5">Qty</th>
                    <th className="py-2 px-2.5">MRP (₹)</th>
                    <th className="py-2 px-2.5">Disc%</th>
                    <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoiceToPrint.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-2.5 font-bold text-slate-900">{it.medicineName}</td>
                      <td className="py-2 px-2.5 font-mono text-[10px] text-slate-500">{it.hsnCode}</td>
                      <td className="py-2 px-2.5 font-mono text-[10px]">{it.batchNumber}</td>
                      <td className="py-2 px-2.5 font-mono text-[10px]">{formatDate(it.expiryDate)}</td>
                      <td className="py-2 px-2.5">{showRowFrequency(it.pharmacyItemId) ? it.frequency || "—" : "—"}</td>
                      <td className="py-2 px-2.5 font-bold">{it.quantity}</td>
                      <td className="py-2 px-2.5">{formatCurrency(it.unitPrice)}</td>
                      <td className="py-2 px-2.5 text-teal-700">{it.discountPercent}%</td>
                      <td className="py-2 px-2.5 font-extrabold text-right text-slate-900">
                        {formatCurrency(it.totalPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Tax Calculation Breakdown */}
            <div className="invoice-totals flex justify-end">
              <div className="w-full sm:w-80 space-y-2 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(selectedInvoiceToPrint.subtotal)}</span>
                </div>
                {selectedInvoiceToPrint.discountAmount > 0 && (
                  <div className="flex justify-between text-teal-700 font-semibold">
                    <span>Discount:</span>
                    <span>-{formatCurrency(selectedInvoiceToPrint.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>CGST (2.5%):</span>
                  <span>+{formatCurrency(selectedInvoiceToPrint.cgstAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>SGST (2.5%):</span>
                  <span>+{formatCurrency(selectedInvoiceToPrint.sgstAmount)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-700 text-[11px]">
                  <span>Total GST (CGST + SGST):</span>
                  <span>+{formatCurrency(selectedInvoiceToPrint.totalGstAmount)}</span>
                </div>
                {([
                  ['Consultation fee', selectedInvoiceToPrint.serviceFees?.consultation],
                  ['Dressing fee', selectedInvoiceToPrint.serviceFees?.dressing],
                  ['Procedure fee', selectedInvoiceToPrint.serviceFees?.procedure],
                  ['Other fee', selectedInvoiceToPrint.serviceFees?.other],
                ] as const).filter(([, amount]) => (amount || 0) > 0).map(([label, amount]) => (
                  <div key={label} className="flex justify-between"><span>{label}</span><span>{formatCurrency(amount || 0)}</span></div>
                ))}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-black text-sm text-slate-900">
                  <span>TOTAL NET AMOUNT:</span>
                  <span>{formatCurrency(selectedInvoiceToPrint.netTotal)}</span>
                </div>
              </div>
            </div>

            {/* Footer with Pharmacist Stamp & Print */}
            <div className="invoice-signature pt-5 border-t border-slate-200 flex flex-wrap justify-between items-end gap-4">
              <div>
                <p className="font-bold text-slate-800">{selectedInvoiceToPrint.pharmacistName}</p>
                <p className="text-[10px] text-slate-500">Registered Pharmacist Signature & Stamp</p>
              </div>

              <button type="button" data-invoice-actions
                onClick={printPharmacyInvoice}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-4 h-4" /> Print Invoice
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Medication Modal */}
      <Modal
        isOpen={isAddItemModalOpen}
        onClose={() => setIsAddItemModalOpen(false)}
        title="Add New Medication to Indian Formulary Master"
        subtitle="Registers medicine with Indian HSN Code 3004, Batch No, and MRP rate."
        maxWidth="lg"
      >
        <form onSubmit={handleAddItemSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Brand Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Augmentin 625 Duo"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Generic Salt Composition *</label>
              <input
                type="text"
                required
                placeholder="e.g. Amoxicillin + Clavulanic Acid"
                value={itemForm.genericName}
                onChange={(e) => setItemForm({ ...itemForm, genericName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Drug Category *</label>
              <input
                type="text"
                required
                placeholder="e.g. Antibiotic, Antidiabetic"
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dosage Form *</label>
              <input
                type="text"
                required
                placeholder="e.g. Strip of 10 Tablets"
                value={itemForm.dosageForm}
                onChange={(e) => setItemForm({ ...itemForm, dosageForm: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">HSN Code *</label>
              <input
                type="text"
                required
                value={itemForm.hsnCode}
                onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Batch Number *</label>
              <input
                type="text"
                required
                value={itemForm.batchNumber}
                onChange={(e) => setItemForm({ ...itemForm, batchNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expiry Date (DD-MM-YYYY) *</label>
              <input
                type="text"
                required
                placeholder="DD-MM-YYYY"
                value={itemForm.expiryDate}
                onChange={(e) => setItemForm({ ...itemForm, expiryDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Stock (Strips / Units) *</label>
              <input
                type="number"
                min="0"
                required
                value={itemForm.stockQuantity}
                onChange={(e) => setItemForm({ ...itemForm, stockQuantity: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">MRP Unit Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={itemForm.unitPrice}
                onChange={(e) => setItemForm({ ...itemForm, unitPrice: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 font-bold text-teal-800"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddItemModalOpen(false)}
              className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium rounded transition-opacity"
            >
              Save Formulary Item
            </button>
          </div>
        </form>
      </Modal>

      <PhotoPreviewModal
        isOpen={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        imageUrl={previewPhoto?.url || ''}
        title={previewPhoto?.title}
        subtitle={previewPhoto?.subtitle}
      />

      {/* Customer Tablet / Medicine Return Modal */}
      <Modal
        isOpen={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        title="Customer Tablet / Medicine Return"
        subtitle="Select bill, enter return qty per medicine, and optionally restock back to inventory."
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmitCustomerReturn} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Select Pharmacy Bill *</label>
            <SearchableSelect
              value={returnBillId}
              onChange={(id) => {
                setReturnBillId(id);
                setReturnQtyMap({});
              }}
              placeholder="Search bill # or patient name..."
              searchPlaceholder="Search bill number or patient..."
              options={pharmacyBills.map((b) => ({
                value: b.id,
                label: `${b.billNumber} · ${b.patientName}`,
                sublabel: `${formatDate(b.date)} · ${b.items.length} item(s) · ${formatCurrency(b.netTotal)}`,
              }))}
            />
          </div>

          {selectedReturnBill && (
            <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase text-zinc-500">
                  <tr>
                    <th className="py-2.5 px-3">Medicine</th>
                    <th className="py-2.5 px-3 text-center">Sold Qty</th>
                    <th className="py-2.5 px-3 text-center w-28">Return Qty</th>
                    <th className="py-2.5 px-3 text-right">Refund (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {selectedReturnBill.items.map((item, idx) => {
                    const retQty = Math.min(item.quantity, Math.max(0, Math.floor(Number(returnQtyMap[idx]) || 0)));
                    const perUnit = item.quantity > 0 ? item.totalPrice / item.quantity : item.unitPrice;
                    return (
                      <tr key={idx}>
                        <td className="py-2.5 px-3">
                          <p className="font-medium text-zinc-900 dark:text-white">{item.medicineName}</p>
                          <p className="text-[10px] text-zinc-500 font-mono">Batch: {item.batchNumber || '—'} · Rate: {formatCurrency(perUnit)}/unit</p>
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums font-semibold">{item.quantity}</td>
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={item.quantity}
                            value={returnQtyMap[idx] ?? 0}
                            onChange={(e) => setReturnQtyMap((prev) => ({ ...prev, [idx]: Number(e.target.value) }))}
                            className="w-20 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded text-center tabular-nums font-semibold"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-rose-600">
                          {formatCurrency(retQty * perUnit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Return Reason *</label>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              >
                <option value="Unused / Extra Tablets">Unused / Extra Tablets</option>
                <option value="Doctor Changed Rx">Doctor Changed Rx</option>
                <option value="Wrong Medicine">Wrong Medicine</option>
                <option value="Allergy / Reaction">Allergy / Reaction</option>
                <option value="Damaged / Expired">Damaged / Expired</option>
              </select>
            </div>
            <label className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200 pt-2 sm:pt-5">
              <input
                type="checkbox"
                checked={returnRestock}
                onChange={(e) => setReturnRestock(e.target.checked)}
                className="rounded text-blue-600"
              />
              Add returned tablets back to Inventory Stock
            </label>
          </div>

          <div className="p-3 rounded-lg bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 flex items-center justify-between font-bold">
            <span className="text-orange-800 dark:text-orange-300">Total Refund Amount (incl. GST)</span>
            <span className="text-base text-rose-600 tabular-nums">{formatCurrency(totalReturnRefund)}</span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setReturnModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
            <button type="submit" disabled={computedReturnItems.length === 0} className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 disabled:opacity-40 text-white font-medium rounded-md">
              Confirm Return &amp; {returnRestock ? 'Restock' : 'Refund'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Submit Inventory Update Request */}
      <Modal
        isOpen={isInvReqModalOpen}
        onClose={() => setIsInvReqModalOpen(false)}
        title="Inventory Update Request"
        subtitle="Submit a stock adjustment request. Live inventory updates only after Admin approval."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitInventoryRequest} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Medicine / Inventory Item <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={invReqItemId}
              onChange={setInvReqItemId}
              placeholder="Select medicine..."
              searchPlaceholder="Search medicine name, batch, HSN..."
              options={pharmacyItems.map((m) => ({
                value: m.id,
                label: `${m.name}${m.dose ? ` (${m.dose})` : ''}`,
                sublabel: `Batch: ${m.batchNumber} · Live Stock: ${m.stockQuantity} · HSN: ${m.hsnCode || '3004'}`,
              }))}
            />
          </div>

          {(() => {
            const picked = pharmacyItems.find((m) => m.id === invReqItemId);
            if (!picked) return null;
            const delta = invReqType === 'add' ? Number(invReqQty || 0) : -Number(invReqQty || 0);
            const projected = Math.max(0, picked.stockQuantity + delta);
            return (
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <div>
                  <span className="text-[10px] uppercase text-zinc-500 block">Current Live Stock</span>
                  <span className="text-sm font-bold text-zinc-900 dark:text-white">{picked.stockQuantity}</span>
                </div>
                <ArrowLeftRight className="w-4 h-4 text-zinc-400" />
                <div className="text-right">
                  <span className="text-[10px] uppercase text-zinc-500 block">Projected After Approval</span>
                  <span className={`text-sm font-bold ${delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {projected} ({delta >= 0 ? `+${delta}` : delta})
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Adjustment Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={invReqType}
                onChange={(e) => setInvReqType(e.target.value as InventoryRequestType)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
              >
                <option value="add">Add Stock (+)</option>
                <option value="reduce">Reduce Stock (−)</option>
                <option value="write_off">Damaged / Expired Write-off (−)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Quantity (Tabs / Units) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={invReqQty}
                onChange={(e) => setInvReqQty(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Reason <span className="text-rose-500">*</span>
            </label>
            <select
              value={invReqReason}
              onChange={(e) => setInvReqReason(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
            >
              <option value="Physical Stock Count Variance">Physical Stock Count Variance</option>
              <option value="Opening Stock Correction">Opening Stock Correction</option>
              <option value="Damaged / Broken Packing">Damaged / Broken Packing</option>
              <option value="Expired Stock Write-off">Expired Stock Write-off</option>
              <option value="Found Unrecorded Stock">Found Unrecorded Stock</option>
              <option value="Supplier Sample / Bonus Stock">Supplier Sample / Bonus Stock</option>
              <option value="Data Entry Mistake">Data Entry Mistake</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Remarks / Reference Note
            </label>
            <textarea
              rows={2}
              value={invReqRemarks}
              onChange={(e) => setInvReqRemarks(e.target.value)}
              placeholder="Optional note for admin reviewer (e.g., shelf count ref, batch photo note)..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsInvReqModalOpen(false)}
              className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-700 dark:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium rounded-md"
            >
              Submit Request for Approval
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Admin Reject Inventory Request */}
      <Modal
        isOpen={Boolean(rejectingReq)}
        onClose={() => setRejectingReq(null)}
        title={`Reject Request · ${rejectingReq?.requestNumber || ''}`}
        subtitle="Rejecting keeps live inventory unchanged and logs the reason."
        maxWidth="md"
      >
        <form onSubmit={handleConfirmRejectInventoryRequest} className="space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <p className="font-semibold text-zinc-900 dark:text-white">{rejectingReq?.medicineName}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Requested change: {rejectingReq && (rejectingReq.requestedDelta > 0 ? `+${rejectingReq.quantity}` : `-${rejectingReq.quantity}`)} · By {rejectingReq?.requestedBy}
            </p>
          </div>
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Rejection Reason *
            </label>
            <textarea
              rows={2}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this stock update request is rejected..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setRejectingReq(null)} className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-md">
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Admin Reverse Approved Inventory Update */}
      <Modal
        isOpen={Boolean(reversingReq)}
        onClose={() => setReversingReq(null)}
        title={`Reverse Approved Update · ${reversingReq?.requestNumber || ''}`}
        subtitle="Reverts the previously approved stock quantity back in live inventory with audit tracking."
        maxWidth="md"
      >
        {reversingReq && (() => {
          const item = pharmacyItems.find((m) => m.id === reversingReq.pharmacyItemId);
          const applied = reversingReq.appliedDelta ?? reversingReq.requestedDelta;
          const reverseDelta = -applied;
          const currentStock = item?.stockQuantity ?? reversingReq.stockAfterApproval ?? 0;
          const afterReverse = Math.max(0, currentStock + reverseDelta);
          const wouldClamp = currentStock + reverseDelta < 0;
          return (
            <form onSubmit={handleConfirmReverseInventoryRequest} className="space-y-4 text-xs">
              <div className="p-3.5 rounded-lg bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 space-y-2 tabular-nums">
                <p className="font-semibold text-purple-900 dark:text-purple-200">{reversingReq.medicineName}</p>
                <p className="text-[11px] text-purple-800 dark:text-purple-300">
                  Originally approved by {reversingReq.approvedBy}: {reversingReq.stockBeforeApproval} → {reversingReq.stockAfterApproval} ({applied >= 0 ? `+${applied}` : applied})
                </p>
                <div className="pt-2 border-t border-purple-200/70 dark:border-purple-800 flex items-center justify-between font-bold text-purple-900 dark:text-purple-100">
                  <span>Reversal Effect Now</span>
                  <span>
                    {currentStock} → {afterReverse} ({reverseDelta >= 0 ? `+${reverseDelta}` : reverseDelta})
                  </span>
                </div>
              </div>

              {wouldClamp && (
                <div className="p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-[11px]">
                  Note: Some stock was already dispensed after approval. Inventory will be clamped to 0.
                </div>
              )}

              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Reversal Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="Why is this approved stock adjustment being reversed?"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <button type="button" onClick={() => setReversingReq(null)} className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md inline-flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  Confirm Reversal
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
};
