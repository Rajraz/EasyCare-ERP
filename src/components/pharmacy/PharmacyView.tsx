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
} from 'lucide-react';
import Button from '@mui/material/Button';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import MuiBadge from '@mui/material/Badge';
import { useHospital } from '../../context/HospitalContext';
import { useNotification } from '../../context/NotificationContext';
import { PharmacyItem, PharmacyBill, PharmacyBillItem, Prescription } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { formatCurrency, formatDate } from '../../lib/utils';

export const PharmacyView: React.FC = () => {
  const {
    pharmacyItems,
    addPharmacyItem,
    updatePharmacyStock,
    prescriptions,
    dispensePrescription,
    pharmacyBills,
    createPharmacyBill,
    patients,
    hospitalProfile,
  } = useHospital();
  const { showNotification } = useNotification();

  const [activeTab, setActiveTab] = useState<'prescriptions' | 'billing' | 'history' | 'inventory'>('prescriptions');
  const [searchTerm, setSearchTerm] = useState('');
  const [rxFilter, setRxFilter] = useState<'All' | 'Pending' | 'Completed'>('All');
  const [selectedRxDetails, setSelectedRxDetails] = useState<Prescription | null>(null);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [selectedInvoiceToPrint, setSelectedInvoiceToPrint] = useState<PharmacyBill | null>(null);

  // Delivery & Payment Fulfillment Modal State (For Doctor Prescriptions)
  const [selectedRxForDelivery, setSelectedRxForDelivery] = useState<Prescription | null>(null);
  const [rxPaymentMode, setRxPaymentMode] = useState<'UPI / QR Code' | 'Cash' | 'Debit/Credit Card'>('UPI / QR Code');
  const [rxCashTendered, setRxCashTendered] = useState<number | ''>('');
  const [rxUpiRef, setRxUpiRef] = useState('UPI/HOSP/' + Math.floor(100000 + Math.random() * 900000));
  const [rxDiscountPercent, setRxDiscountPercent] = useState<number>(0);

  // Individual Medicine Billing State
  const [patientType, setPatientType] = useState<'Walk-in' | 'OPD' | 'IPD'>('Walk-in');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [doctorName, setDoctorName] = useState('Dr. Rajesh Sharma, MD, DM');
  const [paymentMode, setPaymentMode] = useState<'UPI / QR Code' | 'Cash' | 'Debit/Credit Card'>('UPI / QR Code');
  const [indivCashTendered, setIndivCashTendered] = useState<number | ''>('');
  const [indivUpiRef, setIndivUpiRef] = useState('UPI/POS/' + Math.floor(100000 + Math.random() * 900000));

  // Billing Line Items
  const [billingItems, setBillingItems] = useState<
    {
      pharmacyItemId: string;
      medicineName: string;
      batchNumber: string;
      expiryDate: string;
      hsnCode: string;
      quantity: number;
      unitPrice: number;
      discountPercent: number;
      cgstPercent: number;
      sgstPercent: number;
      totalPrice: number;
    }[]
  >([]);

  // Item Selector State for Bill
  const [selectedMedId, setSelectedMedId] = useState('');
  const [itemQty, setItemQty] = useState(1);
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
      unitPrice: med.unitPrice,
      discountPercent: itemDiscount,
      cgstPercent: 2.5,
      sgstPercent: 2.5,
      totalPrice: rowTotal,
    };

    setBillingItems([...billingItems, newItem]);
    setSelectedMedId('');
    setItemQty(1);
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

    const newBill = createPharmacyBill({
      patientType,
      patientName: customerName,
      patientPhone: customerPhone,
      patientMrn: selectedPatientId ? patients.find((p) => p.id === selectedPatientId)?.mrn : undefined,
      doctorName,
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
    setSelectedInvoiceToPrint(newBill);
    showNotification(`Generated GST Tax Invoice ${newBill.billNumber} for ${customerName}!`, 'success');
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
    const calc = getRxBillDetails(selectedRxForDelivery);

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

    const patientRecord = patients.find((p) => p.id === selectedRxForDelivery.patientId || p.mrn === selectedRxForDelivery.patientMrn);

    // Create Pharmacy Bill
    const newBill = createPharmacyBill({
      patientType: 'OPD',
      patientName: selectedRxForDelivery.patientName,
      patientPhone: patientRecord?.phone || '+91 98450 12345',
      patientMrn: selectedRxForDelivery.patientMrn,
      doctorName: selectedRxForDelivery.doctorName,
      items: billItems,
      serviceFees: selectedRxForDelivery.serviceFees,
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
    dispensePrescription(selectedRxForDelivery.id, rxPaymentMode, newBill.id);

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

  const filteredItems = pharmacyItems.filter(
    (m) =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.genericName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const lowStockCount = pharmacyItems.filter((i) => i.stockQuantity <= i.reorderLevel).length;
  const pendingRxCount = prescriptions.filter((p) => !p.isDispensed).length;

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
          subtitle={lowStockCount > 0 ? `${lowStockCount} below reorder` : 'all stocked'}
          icon={Package}
          color="purple"
          onClick={() => setActiveTab('inventory')}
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
            id: 'inventory' as const,
            label: 'Formulary & Stock',
            Icon: Package,
            badge: String(pharmacyItems.length),
            badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-400',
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Patient Info & Medicine Entry */}
            <div className="lg:col-span-2 space-y-6">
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

                <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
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
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Prescribed By Doctor <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dr. Rajesh Sharma"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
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
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                    {formatDate(new Date().toISOString())}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                {/* Add Row Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-6">
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Select Drug from Formulary <span className="text-rose-500">*</span>
                    </label>
                    <SearchableSelect
                      value={selectedMedId}
                      onChange={setSelectedMedId}
                      placeholder="Search and choose medicine..."
                      searchPlaceholder="Search brand or generic..."
                      buttonClassName="py-2 text-xs"
                      options={pharmacyItems.map((med) => ({
                        value: med.id,
                        label: med.name,
                        sublabel: `Batch: ${med.batchNumber} · Exp: ${formatDate(med.expiryDate)} · MRP: ${formatCurrency(med.unitPrice)} (Stock: ${med.stockQuantity})`,
                      }))}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Qty *</label>
                    <input
                      type="number"
                      min="1"
                      value={itemQty}
                      onChange={(e) => setItemQty(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-center font-medium text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Discount %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={itemDiscount}
                      onChange={(e) => setItemDiscount(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-center font-medium text-sm text-blue-600 dark:text-blue-400 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-end">
                    <button
                      type="button"
                      disabled={!selectedMedId}
                      onClick={handleAddMedicineToBill}
                      className="w-full py-2 px-3 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-xs transition-opacity inline-flex items-center justify-center gap-1.5"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Add Item
                    </button>
                  </div>
                </div>

                {/* Billing Table */}
                <div className="border border-zinc-200 dark:border-zinc-800 rounded-md overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[650px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 font-medium uppercase text-[11px] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Medicine &amp; Form</th>
                        <th className="py-2.5 px-3">Batch &amp; Exp</th>
                        <th className="py-2.5 px-3">HSN</th>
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
                        billingItems.map((item, idx) => (
                          <tr key={idx} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                            <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white">{item.medicineName}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                              {item.batchNumber} | {formatDate(item.expiryDate)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-zinc-500 dark:text-zinc-400">{item.hsnCode}</td>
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
                        ))
                      ) : (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                            No medicines added yet. Select a drug above and click &ldquo;Add Item&rdquo;.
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
                <h3 className="font-medium text-zinc-900 dark:text-white text-sm">GST Bill Summary</h3>
                <Badge variant="info" size="sm">
                  {billingItems.length} items
                </Badge>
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
                    <span className="font-medium text-blue-900 dark:text-blue-200">NET PAYABLE:</span>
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
                Generate &amp; Print Pharmacy GST Bill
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
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
              <tr>
                <th className="py-3 px-4 w-14 text-center">S.No</th>
                <th className="py-3 px-4">Bill # &amp; Time</th>
                <th className="py-3 px-4">Patient / Customer</th>
                <th className="py-3 px-4">Prescribing Doctor</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">GST (5%)</th>
                <th className="py-3 px-4">Net Total (₹)</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {pharmacyBills.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-4 text-center">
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
                  <td className="py-3 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {bill.billNumber}
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-sans block font-normal tabular-nums">
                      {formatDate(bill.date)} {bill.time}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <p className="font-medium text-zinc-900 dark:text-white">{bill.patientName}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                      {bill.patientPhone} {bill.patientMrn ? `· ${bill.patientMrn}` : ''}
                    </p>
                  </td>

                  <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">{bill.doctorName}</td>

                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums">{bill.items.length} Medicines</td>

                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums">{formatCurrency(bill.totalGstAmount)}</td>

                  <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white text-sm tabular-nums">
                    {formatCurrency(bill.netTotal)}
                  </td>

                  <td className="py-3 px-4">
                    <Badge variant="purple" size="sm">
                      {bill.paymentMode}
                    </Badge>
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoiceToPrint(bill)}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded text-xs inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" /> Reprint Bill
                    </button>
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
          <div className="bg-white dark:bg-zinc-950 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <span className="text-xs px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums self-start sm:self-auto">
              {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'}
            </span>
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
                  <th className="py-3 px-4 text-right">Quick Restock</th>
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

                  return (
                    <tr key={med.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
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
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">Exp: {formatDate(med.expiryDate)}</p>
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
                          {isLow && (
                            <Badge variant="danger" size="sm">
                              Low Stock
                            </Badge>
                          )}
                        </div>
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
                          onClick={() => {
                            updatePharmacyStock(med.id, 50);
                            showNotification(`Restocked 50 strips of ${med.name}`, 'success');
                          }}
                          className="px-3 py-1.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-xs font-medium transition-colors"
                        >
                          +50 Strips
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

      {/* Doctor Prescriptions Desk */}
      {activeTab === 'prescriptions' && (
        <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Doctor Prescriptions Desk</h2>
            <div className="flex flex-wrap gap-1" aria-label="Filter prescriptions">
              {(['All', 'Pending', 'Completed'] as const).map((filter) => {
                const count = filter === 'All' ? prescriptions.length : filter === 'Pending' ? pendingRxCount : prescriptions.length - pendingRxCount;
                return (
                  <button key={filter} type="button" aria-pressed={rxFilter === filter}
                    onClick={() => setRxFilter(filter)}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium ${rxFilter === filter ? 'bg-blue-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'}`}>
                    {filter} ({count})
                  </button>
                );
              })}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-400">
                <tr>{['Patient', 'Doctor', 'Date', 'Diagnosis', 'Status', 'Details'].map((heading) =>
                  <th key={heading} className="px-4 py-3 font-medium">{heading}</th>
                )}</tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {prescriptions.filter((rx) => rxFilter === 'All' || (rxFilter === 'Completed' ? rx.isDispensed : !rx.isDispensed)).map((rx) => (
                  <tr key={rx.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer" onClick={() => setSelectedRxDetails(rx)}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900 dark:text-white">{rx.patientName}</div>
                      <div className="text-xs text-zinc-500">{rx.patientMrn}</div>
                    </td>
                    <td className="px-4 py-3">{rx.doctorName}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(rx.date)}</td>
                    <td className="px-4 py-3">{rx.diagnosis}</td>
                    <td className="px-4 py-3"><Badge variant={rx.isDispensed ? 'success' : 'warning'} size="sm">
                      {rx.isDispensed ? 'Completed' : 'Pending'}
                    </Badge></td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedRxDetails(rx); }}
                        className="text-blue-600 dark:text-blue-400 font-medium hover:underline">View details</button>
                    </td>
                  </tr>
                ))}
                {!prescriptions.some((rx) => rxFilter === 'All' || (rxFilter === 'Completed' ? rx.isDispensed : !rx.isDispensed)) && (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-zinc-500">No prescriptions found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedRxDetails && (
        <Modal isOpen onClose={() => setSelectedRxDetails(null)} title="Prescription Details"
          subtitle={`${selectedRxDetails.patientName} · ${selectedRxDetails.patientMrn}`} maxWidth="2xl">
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <p><span className="text-zinc-500">Doctor</span><br />{selectedRxDetails.doctorName}</p>
              <p><span className="text-zinc-500">Date</span><br />{formatDate(selectedRxDetails.date)}</p>
              <p><span className="text-zinc-500">Diagnosis</span><br />{selectedRxDetails.diagnosis}</p>
              <p><span className="text-zinc-500">Status</span><br />{selectedRxDetails.isDispensed ? 'Completed' : 'Pending'}</p>
            </div>
            <h3 className="font-semibold">Prescribed medicines</h3>
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-400">
                  <tr>{['Medicine name', 'SOS / Frequency', 'Qty', 'Food timing'].map(label =>
                    <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {selectedRxDetails.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{item.medicineName}</p>
                        <p className="text-xs text-zinc-500">{item.dosage} · {item.durationDays} days</p>
                        {item.instructions && <p className="text-xs text-zinc-500">{item.instructions}</p>}
                      </td>
                      <td className="px-3 py-3">{item.frequency}</td>
                      <td className="px-3 py-3">{item.quantity}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{item.mealTiming || 'Not specified'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!selectedRxDetails.isDispensed ? (
              <button type="button" onClick={() => {
                setSelectedRxForDelivery(selectedRxDetails);
                setSelectedRxDetails(null);
                setRxCashTendered('');
                setRxDiscountPercent(0);
              }} className="px-4 py-2 rounded-md bg-blue-600 text-white font-medium">
                Next
              </button>
            ) : selectedRxDetails.billId && (
              <button type="button" onClick={() => {
                const bill = pharmacyBills.find((b) => b.id === selectedRxDetails.billId);
                if (bill) { setSelectedRxDetails(null); setSelectedInvoiceToPrint(bill); }
                else showNotification('Bill not found.', 'info');
              }} className="px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700">View Bill</button>
            )}
          </div>
        </Modal>
      )}

      {/* Modal: Fulfill Prescription & Collect Payment */}
      {selectedRxForDelivery && (
        <Modal
          isOpen={Boolean(selectedRxForDelivery)}
          onClose={() => setSelectedRxForDelivery(null)}
          title="Fulfill Prescription & Collect Patient Payment"
          subtitle={`Prescription for ${selectedRxForDelivery.patientName} (${selectedRxForDelivery.patientMrn})`}
          maxWidth="2xl"
        >
          {(() => {
            const rxCalc = getRxBillDetails(selectedRxForDelivery);

            return (
              <div className="space-y-4 text-xs font-sans">
                {/* Meta Header */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Patient</span>
                    <p className="font-bold text-slate-900">{selectedRxForDelivery.patientName}</p>
                    <p className="font-mono text-[10px] text-slate-500">{selectedRxForDelivery.patientMrn}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Prescribed By</span>
                    <p className="font-bold text-slate-900">{selectedRxForDelivery.doctorName}</p>
                    <p className="text-[10px] text-slate-500">OPD Consultation</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Diagnosis</span>
                    <p className="font-bold text-slate-800 truncate">{selectedRxForDelivery.diagnosis}</p>
                    <p className="text-[10px] text-slate-500">Date: {selectedRxForDelivery.date}</p>
                  </div>
                </div>

                {/* Prescribed Items & Stock Status */}
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="p-2.5 bg-slate-100 font-bold text-slate-700 flex justify-between items-center text-[11px] min-w-[550px]">
                    <span>Medicines to Deliver & Dispense ({selectedRxForDelivery.items.length} items)</span>
                    <span className="text-slate-500 font-normal">HSN Code: 3004 (Medicaments)</span>
                  </div>
                  <table className="w-full text-left text-xs min-w-[550px]">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Medicine & Dosage</th>
                        <th className="py-2 px-3">Frequency</th>
                        <th className="py-2 px-3">Meal Timing</th>
                        <th className="py-2 px-3 text-center">Qty</th>
                        <th className="py-2 px-3 text-right">MRP (₹)</th>
                        <th className="py-2 px-3 text-right">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rxCalc.itemsWithPricing.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-800">{item.medicineName}</span>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <span>{item.dosage}</span>
                              <span>•</span>
                              <span>Batch: {item.batchNumber}</span>
                              <span>•</span>
                              <span className={item.stockAvailable >= item.quantity ? 'text-emerald-600 font-medium' : 'text-rose-600 font-bold'}>
                                {item.stockAvailable >= item.quantity ? `In Stock (${item.stockAvailable})` : `Low (${item.stockAvailable})`}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-mono font-bold text-[11px] bg-teal-50 text-teal-800 border border-teal-200 px-1.5 py-0.5 rounded">
                              {item.frequency}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              item.mealTiming === 'Before Food'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}>
                              {item.mealTiming || 'After Food'}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-bold text-center text-teal-800">{item.quantity}</td>
                          <td className="py-2 px-3 text-right text-slate-600">{formatCurrency(item.unitPrice)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900">{formatCurrency(item.lineSubtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <h3 className="font-semibold text-sm text-slate-900 border-b border-slate-200 pb-2">Invoice Total</h3>
                    <div className="flex justify-between text-slate-600"><span>Medicines (MRP)</span><span>{formatCurrency(rxCalc.subtotal)}</span></div>
                    {rxDiscountPercent > 0 && <div className="flex justify-between text-slate-600"><span>Discount</span><span>−{formatCurrency(rxCalc.discountAmount)}</span></div>}
                    <div className="flex justify-between text-slate-600"><span>CGST (2.5%)</span><span>{formatCurrency(rxCalc.cgstAmount)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>SGST (2.5%)</span><span>{formatCurrency(rxCalc.sgstAmount)}</span></div>
                    {([
                      ['Consultation fee', selectedRxForDelivery.serviceFees?.consultation],
                      ['Dressing fee', selectedRxForDelivery.serviceFees?.dressing],
                      ['Procedure fee', selectedRxForDelivery.serviceFees?.procedure],
                      ['Other fee', selectedRxForDelivery.serviceFees?.other],
                    ] as const).filter(([, amount]) => (amount || 0) > 0).map(([label, amount]) => (
                      <div key={label} className="flex justify-between text-slate-600"><span>{label}</span><span>{formatCurrency(amount || 0)}</span></div>
                    ))}
                    <div className="flex justify-between items-center border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
                      <span>Total payable</span><span className="text-lg text-teal-700">{formatCurrency(rxCalc.netTotal)}</span>
                    </div>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Payment Mode
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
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
                            onClick={() => setRxPaymentMode(m.id as any)}
                            className={`p-2 rounded-lg border text-center transition-all ${
                              isSel
                                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            <Icon className="w-4 h-4 mx-auto mb-1" />
                            <span className="text-[11px] font-bold">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* QR Code view */}
                    {rxPaymentMode === 'UPI / QR Code' && (
                      <div className="p-3 bg-white border border-teal-200 rounded-lg text-center space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-teal-900 flex items-center gap-1">
                            <QrCode className="w-3.5 h-3.5 text-teal-600" /> Dynamic Hospital UPI QR
                          </span>
                          <span className="font-extrabold text-teal-800">{formatCurrency(rxCalc.netTotal)}</span>
                        </div>
                        {/* QR Code SVG */}
                        <div className="bg-white p-2 rounded border border-slate-200 inline-block shadow-xs">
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
                          <p className="text-[10px] font-mono font-bold text-slate-600 mt-1">
                            easycarehospital@hdfcbank
                          </p>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-500 font-bold">
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-sky-700">GPay</span>
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-indigo-700">PhonePe</span>
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-cyan-700">Paytm</span>
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-emerald-700">BHIM</span>
                        </div>
                        <div className="text-left">
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">UPI Ref / UTR No.</label>
                          <input
                            type="text"
                            value={rxUpiRef}
                            onChange={(e) => setRxUpiRef(e.target.value)}
                            placeholder="UTR / Transaction Ref #"
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono font-semibold"
                          />
                        </div>
                      </div>
                    )}

                    {/* Cash view */}
                    {rxPaymentMode === 'Cash' && (
                      <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700">Cash Tendered (₹)</span>
                          <div className="flex gap-1">
                            {[100, 500, 1000].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setRxCashTendered(c)}
                                className="px-1.5 py-0.5 text-[10px] bg-slate-100 border border-slate-200 rounded font-semibold"
                              >
                                ₹{c}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="number"
                          value={rxCashTendered}
                          onChange={(e) => setRxCashTendered(Number(e.target.value))}
                          placeholder={`Min ₹${Math.ceil(rxCalc.netTotal)}`}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold"
                        />
                        {rxCashTendered !== '' && (
                          <div className="flex justify-between text-xs pt-1 border-t border-slate-100">
                            <span className="text-slate-600">Change to Return:</span>
                            <span className={`font-black ${Number(rxCashTendered) >= rxCalc.netTotal ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {Number(rxCashTendered) >= rxCalc.netTotal
                                ? formatCurrency(Number(rxCashTendered) - rxCalc.netTotal)
                                : `Short by ${formatCurrency(rxCalc.netTotal - Number(rxCashTendered))}`}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>


                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                    <button type="button" onClick={() => setSelectedRxForDelivery(null)}
                      className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700">Cancel</button>
                    <Button type="button" variant="contained" onClick={handleConfirmRxPaymentAndDispense}
                      sx={{ textTransform: 'none', backgroundColor: '#0d9488', '&:hover': { backgroundColor: '#0f766e' } }}>
                      Confirm Payment &amp; Deliver Medicines
                    </Button>
                  </div>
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
          title="Official Pharmacy GST Tax Invoice / Cash Memo"
          subtitle={`Bill No: ${selectedInvoiceToPrint.billNumber}`}
          maxWidth="2xl"
        >
          <div className="p-6 bg-white border border-slate-300 rounded-xl space-y-5 text-xs font-sans">
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
              <div>
                <h2 className="text-base font-black text-slate-900 tracking-tight">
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
                <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                  TAX INVOICE / CASH MEMO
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Patient Name</span>
                <p className="font-bold text-slate-900">{selectedInvoiceToPrint.patientName}</p>
                <p className="text-[10px] font-mono text-slate-500">
                  {selectedInvoiceToPrint.patientPhone}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Prescribing Doctor</span>
                <p className="font-bold text-slate-900">{selectedInvoiceToPrint.doctorName}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Payment Mode</span>
                <p className="font-bold text-teal-800">{selectedInvoiceToPrint.paymentMode}</p>
              </div>
            </div>

            {/* Items Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-100 font-bold text-slate-700 uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-2.5">S.No</th>
                    <th className="py-2 px-2.5">Medicine Description</th>
                    <th className="py-2 px-2.5">HSN</th>
                    <th className="py-2 px-2.5">Batch</th>
                    <th className="py-2 px-2.5">Exp (DD-MM-YYYY)</th>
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
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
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
                {([
                  ['Consultation fee', selectedInvoiceToPrint.serviceFees?.consultation],
                  ['Dressing fee', selectedInvoiceToPrint.serviceFees?.dressing],
                  ['Procedure fee', selectedInvoiceToPrint.serviceFees?.procedure],
                  ['Other fee', selectedInvoiceToPrint.serviceFees?.other],
                ] as const).filter(([, amount]) => (amount || 0) > 0).map(([label, amount]) => (
                  <div key={label} className="flex justify-between"><span>{label}</span><span>{formatCurrency(amount || 0)}</span></div>
                ))}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-black text-sm text-slate-900">
                  <span>TOTAL AMOUNT PAID:</span>
                  <span>{formatCurrency(selectedInvoiceToPrint.netTotal)}</span>
                </div>
              </div>
            </div>

            {/* Footer with Pharmacist Stamp & Print */}
            <div className="pt-4 border-t border-slate-200 flex justify-between items-end">
              <div>
                <p className="font-bold text-slate-800">{selectedInvoiceToPrint.pharmacistName}</p>
                <p className="text-[10px] text-slate-500">Registered Pharmacist Signature & Stamp</p>
              </div>

              <button
                onClick={() => window.print()}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-4 h-4" /> Print GST Cash Memo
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

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddItemModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-lg shadow-sm"
            >
              Save Formulary Item
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
