import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Building2,
  Download,
  Eye,
  IndianRupee,
  Package,
  AlertTriangle,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShoppingCart,
  TrendingUp,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';
import { printDocumentContent } from '../../lib/print';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { SearchableSelect } from '../common/SearchableSelect';
import { Modal } from '../common/Modal';

export type ReportSection = 'stock' | 'sales' | 'supplier';

interface ReportsViewProps {
  section: ReportSection;
}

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

const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const ReportsView: React.FC<ReportsViewProps> = ({ section }) => {
  const {
    pharmacyItems,
    pharmacyBills,
    invoices,
    purchaseOrders,
    goodsReceiptNotes,
    debitNotes,
    purchaseBills,
    vendors,
    hospitalProfile,
  } = useHospital();

  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Stock filters
  const [stockCategory, setStockCategory] = useState('all');
  const [stockSupplier, setStockSupplier] = useState('all');
  const [stockStatus, setStockStatus] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'expired' | 'expiring_soon'>('all');

  // Sales filters
  const [salesMode, setSalesMode] = useState<'product' | 'bill'>('product');
  const [paymentModeFilter, setPaymentModeFilter] = useState('all');
  const [patientTypeFilter, setPatientTypeFilter] = useState('all');

  // Supplier filters
  const [supplierStatus, setSupplierStatus] = useState<'all' | 'due' | 'settled'>('all');
  const [selectedSupplierName, setSelectedSupplierName] = useState<string | null>(null);

  const resetFilters = () => {
    setSearchTerm('');
    setDateFrom('');
    setDateTo('');
    setStockCategory('all');
    setStockSupplier('all');
    setStockStatus('all');
    setPaymentModeFilter('all');
    setPatientTypeFilter('all');
    setSupplierStatus('all');
  };

  // =========================================================
  // 1. PRODUCT-WISE STOCK REPORT
  // =========================================================
  const stockCategories = useMemo(
    () => Array.from(new Set(pharmacyItems.map((i) => i.category).filter(Boolean))).sort(),
    [pharmacyItems]
  );

  const stockSuppliers = useMemo(
    () => Array.from(new Set(pharmacyItems.map((i) => i.supplier).filter(Boolean))).sort(),
    [pharmacyItems]
  );

  const stockReportRows = useMemo(() => {
    return pharmacyItems.map((item) => {
      const lowerName = (item.name || '').toLowerCase().trim();

      const inwardQty = goodsReceiptNotes.reduce((sum, grn) => {
        if (!matchesDateRange(grn.receiptDate, dateFrom, dateTo)) return sum;
        return (
          sum +
          grn.items.reduce((s, gi) => {
            const gName = (gi.itemName || '').toLowerCase().trim();
            if (gName === lowerName || gName.includes(lowerName) || lowerName.includes(gName)) {
              return s + (gi.acceptedQty || 0);
            }
            return s;
          }, 0)
        );
      }, 0);

      const soldQty = pharmacyBills.reduce((sum, bill) => {
        if (!matchesDateRange(bill.date, dateFrom, dateTo)) return sum;
        return (
          sum +
          bill.items.reduce((s, bi) => {
            if (bi.pharmacyItemId === item.id || (bi.medicineName || '').toLowerCase().trim() === lowerName) {
              return s + (bi.quantity || 0);
            }
            return s;
          }, 0)
        );
      }, 0);

      const returnQty = debitNotes.reduce((sum, dn) => {
        if (!matchesDateRange(dn.issueDate, dateFrom, dateTo)) return sum;
        return (
          sum +
          dn.items.reduce((s, di) => {
            const dName = (di.itemName || '').toLowerCase().trim();
            if (dName === lowerName || dName.includes(lowerName) || lowerName.includes(dName)) {
              return s + (di.rejectedQty || 0);
            }
            return s;
          }, 0)
        );
      }, 0);

      const status: 'in_stock' | 'low_stock' | 'out_of_stock' =
        item.stockQuantity <= 0
          ? 'out_of_stock'
          : item.stockQuantity <= item.reorderLevel
          ? 'low_stock'
          : 'in_stock';

      const stockValue = (item.stockQuantity || 0) * (item.unitPrice || 0);

      return {
        ...item,
        inwardQty,
        soldQty,
        returnQty,
        stockValue,
        status,
        expiryInfo: getExpiryInfo(item.expiryDate),
      };
    });
  }, [pharmacyItems, goodsReceiptNotes, pharmacyBills, debitNotes, dateFrom, dateTo]);

  const filteredStockRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return stockReportRows.filter((row) => {
      const matchCat = stockCategory === 'all' || row.category === stockCategory;
      const matchSup = stockSupplier === 'all' || row.supplier === stockSupplier;
      const matchStatus =
        stockStatus === 'all' ||
        (stockStatus === 'expired'
          ? row.expiryInfo.isExpired
          : stockStatus === 'expiring_soon'
          ? row.expiryInfo.isExpiringSoon
          : row.status === stockStatus);
      const matchQuery =
        !q ||
        (row.name || '').toLowerCase().includes(q) ||
        (row.genericName || '').toLowerCase().includes(q) ||
        (row.itemCode || '').toLowerCase().includes(q) ||
        (row.batchNumber || '').toLowerCase().includes(q) ||
        (row.supplier || '').toLowerCase().includes(q);
      return matchCat && matchSup && matchStatus && matchQuery;
    });
  }, [stockReportRows, searchTerm, stockCategory, stockSupplier, stockStatus]);

  const stockTotals = useMemo(() => {
    return filteredStockRows.reduce(
      (acc, r) => {
        acc.units += r.stockQuantity || 0;
        acc.value += r.stockValue || 0;
        acc.inward += r.inwardQty || 0;
        acc.sold += r.soldQty || 0;
        acc.returns += r.returnQty || 0;
        if (r.status === 'low_stock' || r.status === 'out_of_stock') acc.alerts += 1;
        if (r.expiryInfo.isExpired) acc.expired += 1;
        return acc;
      },
      { units: 0, value: 0, inward: 0, sold: 0, returns: 0, alerts: 0, expired: 0 }
    );
  }, [filteredStockRows]);

  // =========================================================
  // 2. SALES REPORT (Product-Wise & Bill-Wise)
  // =========================================================
  const filteredPharmacySalesBills = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return pharmacyBills.filter((b) => {
      const matchDate = matchesDateRange(b.date, dateFrom, dateTo);
      const matchMode = paymentModeFilter === 'all' || b.paymentMode === paymentModeFilter;
      const matchType = patientTypeFilter === 'all' || b.patientType === patientTypeFilter;
      const matchQuery =
        !q ||
        (b.billNumber || '').toLowerCase().includes(q) ||
        (b.patientName || '').toLowerCase().includes(q) ||
        (b.doctorName || '').toLowerCase().includes(q) ||
        (b.items || []).some((it) => (it.medicineName || '').toLowerCase().includes(q));
      return matchDate && matchMode && matchType && matchQuery;
    });
  }, [pharmacyBills, searchTerm, dateFrom, dateTo, paymentModeFilter, patientTypeFilter]);

  const productSalesRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        productName: string;
        category: string;
        billIds: Set<string>;
        qtySold: number;
        grossSales: number;
        discount: number;
        gst: number;
        netSales: number;
      }
    >();

    const itemCategoryById = new Map(pharmacyItems.map((p) => [p.id, p.category]));
    const itemCategoryByName = new Map(pharmacyItems.map((p) => [p.name.toLowerCase(), p.category]));

    filteredPharmacySalesBills.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const key = it.pharmacyItemId || (it.medicineName || '').toLowerCase();
        const gross = (it.quantity || 0) * (it.unitPrice || 0);
        const disc = gross * ((it.discountPercent || 0) / 100);
        const taxable = gross - disc;
        const gstAmt = taxable * (((it.cgstPercent || 0) + (it.sgstPercent || 0)) / 100);
        const net = it.totalPrice || taxable + gstAmt;

        const existing = map.get(key);
        if (existing) {
          existing.billIds.add(bill.id);
          existing.qtySold += it.quantity || 0;
          existing.grossSales += gross;
          existing.discount += disc;
          existing.gst += gstAmt;
          existing.netSales += net;
        } else {
          map.set(key, {
            key,
            productName: it.medicineName,
            category:
              itemCategoryById.get(it.pharmacyItemId) ||
              itemCategoryByName.get((it.medicineName || '').toLowerCase()) ||
              'Pharmacy',
            billIds: new Set([bill.id]),
            qtySold: it.quantity || 0,
            grossSales: gross,
            discount: disc,
            gst: gstAmt,
            netSales: net,
          });
        }
      });
    });

    // Also include Pharmacy-type line items from Hospital Billing Invoices when unfiltered by POS patient type/mode
    if (patientTypeFilter === 'all' && paymentModeFilter === 'all') {
      const q = searchTerm.trim().toLowerCase();
      invoices.forEach((inv) => {
        if (!matchesDateRange(inv.date, dateFrom, dateTo)) return;
        (inv.items || [])
          .filter((li) => li.type === 'Pharmacy')
          .forEach((li) => {
            if (q && !(li.description || '').toLowerCase().includes(q)) return;
            const key = `inv:${(li.description || '').toLowerCase()}`;
            const existing = map.get(key);
            if (existing) {
              existing.billIds.add(inv.id);
              existing.qtySold += li.quantity || 0;
              existing.grossSales += li.totalPrice || 0;
              existing.netSales += li.totalPrice || 0;
            } else {
              map.set(key, {
                key,
                productName: li.description,
                category: 'IPD / Billing Pharmacy',
                billIds: new Set([inv.id]),
                qtySold: li.quantity || 0,
                grossSales: li.totalPrice || 0,
                discount: 0,
                gst: 0,
                netSales: li.totalPrice || 0,
              });
            }
          });
      });
    }

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        billsCount: r.billIds.size,
        avgRate: r.qtySold > 0 ? r.netSales / r.qtySold : 0,
      }))
      .sort((a, b) => b.netSales - a.netSales);
  }, [filteredPharmacySalesBills, pharmacyItems, invoices, patientTypeFilter, paymentModeFilter, searchTerm, dateFrom, dateTo]);

  const salesTotals = useMemo(() => {
    const units = productSalesRows.reduce((s, r) => s + r.qtySold, 0);
    const gross = productSalesRows.reduce((s, r) => s + r.grossSales, 0);
    const discount = productSalesRows.reduce((s, r) => s + r.discount, 0);
    const gst = productSalesRows.reduce((s, r) => s + r.gst, 0);
    const net = productSalesRows.reduce((s, r) => s + r.netSales, 0);
    return {
      bills: filteredPharmacySalesBills.length,
      units,
      gross,
      discount,
      gst,
      net,
    };
  }, [productSalesRows, filteredPharmacySalesBills]);

  const paymentModes = useMemo(
    () => Array.from(new Set(pharmacyBills.map((b) => b.paymentMode).filter(Boolean))).sort(),
    [pharmacyBills]
  );

  // =========================================================
  // 3. SUPPLIER-WISE REPORT
  // =========================================================
  const supplierReportRows = useMemo(() => {
    const map = new Map<
      string,
      {
        vendorName: string;
        gstin: string;
        contact: string;
        poCount: number;
        poValue: number;
        grnCount: number;
        grnAcceptedQty: number;
        grnAcceptedValue: number;
        dnCount: number;
        dnValue: number;
        billCount: number;
        billedGross: number;
        paidAmount: number;
        balanceDue: number;
      }
    >();

    const ensure = (name: string) => {
      const clean = (name || 'Unknown Supplier').trim();
      const existing = map.get(clean);
      if (existing) return existing;
      const vMeta = vendors.find((v) => v.name.toLowerCase() === clean.toLowerCase());
      const entry = {
        vendorName: clean,
        gstin: vMeta?.gstin || '',
        contact: vMeta?.phone || vMeta?.email || '',
        poCount: 0,
        poValue: 0,
        grnCount: 0,
        grnAcceptedQty: 0,
        grnAcceptedValue: 0,
        dnCount: 0,
        dnValue: 0,
        billCount: 0,
        billedGross: 0,
        paidAmount: 0,
        balanceDue: 0,
      };
      map.set(clean, entry);
      return entry;
    };

    vendors.forEach((v) => ensure(v.name));

    purchaseOrders.forEach((po) => {
      if (!matchesDateRange(po.orderDate, dateFrom, dateTo)) return;
      const row = ensure(po.vendorName);
      if (!row.gstin && po.vendorGstin) row.gstin = po.vendorGstin;
      if (!row.contact && po.vendorContact) row.contact = po.vendorContact;
      row.poCount += 1;
      row.poValue += po.grandTotal || 0;
    });

    goodsReceiptNotes.forEach((grn) => {
      if (!matchesDateRange(grn.receiptDate, dateFrom, dateTo)) return;
      const row = ensure(grn.vendorName);
      row.grnCount += 1;
      row.grnAcceptedQty += grn.items.reduce((s, i) => s + (i.acceptedQty || 0), 0);
      row.grnAcceptedValue += grn.totalAcceptedAmount || 0;
    });

    debitNotes.forEach((dn) => {
      if (!matchesDateRange(dn.issueDate, dateFrom, dateTo)) return;
      const row = ensure(dn.vendorName);
      row.dnCount += 1;
      row.dnValue += dn.totalAmount || 0;
    });

    purchaseBills.forEach((bill) => {
      if (!matchesDateRange(bill.billDate, dateFrom, dateTo)) return;
      const row = ensure(bill.vendorName);
      if (!row.gstin && bill.vendorGstin) row.gstin = bill.vendorGstin;
      row.billCount += 1;
      row.billedGross += (bill.grossAmount || 0) + (bill.freightOrAdjustments || 0);
      row.paidAmount += bill.paidAmount || 0;
      row.balanceDue += bill.balanceDue || 0;
    });

    return Array.from(map.values()).sort((a, b) => b.balanceDue - a.balanceDue || b.poValue - a.poValue);
  }, [vendors, purchaseOrders, goodsReceiptNotes, debitNotes, purchaseBills, dateFrom, dateTo]);

  const filteredSupplierRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return supplierReportRows.filter((row) => {
      const matchStatus =
        supplierStatus === 'all' ||
        (supplierStatus === 'due' && row.balanceDue > 0) ||
        (supplierStatus === 'settled' && row.balanceDue <= 0);
      const matchQuery =
        !q ||
        row.vendorName.toLowerCase().includes(q) ||
        row.gstin.toLowerCase().includes(q) ||
        row.contact.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [supplierReportRows, searchTerm, supplierStatus]);

  const supplierTotals = useMemo(() => {
    return filteredSupplierRows.reduce(
      (acc, r) => {
        acc.poCount += r.poCount;
        acc.poValue += r.poValue;
        acc.grnCount += r.grnCount;
        acc.grnValue += r.grnAcceptedValue;
        acc.dnValue += r.dnValue;
        acc.billed += r.billedGross;
        acc.paid += r.paidAmount;
        acc.due += r.balanceDue;
        return acc;
      },
      { poCount: 0, poValue: 0, grnCount: 0, grnValue: 0, dnValue: 0, billed: 0, paid: 0, due: 0 }
    );
  }, [filteredSupplierRows]);

  const activeSupplierDetail = useMemo(() => {
    if (!selectedSupplierName) return null;
    return {
      summary: supplierReportRows.find((r) => r.vendorName === selectedSupplierName) || null,
      pos: purchaseOrders.filter((p) => p.vendorName === selectedSupplierName),
      grns: goodsReceiptNotes.filter((g) => g.vendorName === selectedSupplierName),
      dns: debitNotes.filter((d) => d.vendorName === selectedSupplierName),
      bills: purchaseBills.filter((b) => b.vendorName === selectedSupplierName),
    };
  }, [selectedSupplierName, supplierReportRows, purchaseOrders, goodsReceiptNotes, debitNotes, purchaseBills]);

  const handleExportCsv = () => {
    if (section === 'stock') {
      downloadCsv(
        'product-wise-stock-report.csv',
        [
          'S.No',
          'Item Code',
          'Product Name',
          'Generic Name',
          'Category',
          'Batch',
          'Expiry',
          'Supplier',
          'Inward Qty',
          'Sold Qty',
          'Return Qty',
          'Current Stock',
          'Unit Price',
          'Stock Value',
          'Status',
        ],
        filteredStockRows.map((r, i) => [
          i + 1,
          r.itemCode,
          r.name,
          r.genericName,
          r.category,
          r.batchNumber,
          r.expiryDate,
          r.supplier,
          r.inwardQty,
          r.soldQty,
          r.returnQty,
          r.stockQuantity,
          r.unitPrice,
          r.stockValue.toFixed(2),
          r.status.replace(/_/g, ' '),
        ])
      );
      return;
    }

    if (section === 'sales') {
      if (salesMode === 'product') {
        downloadCsv(
          'product-wise-sales-report.csv',
          ['S.No', 'Product Name', 'Category', 'Bills', 'Qty Sold', 'Gross Sales', 'Discount', 'GST', 'Net Sales', 'Avg Rate'],
          productSalesRows.map((r, i) => [
            i + 1,
            r.productName,
            r.category,
            r.billsCount,
            r.qtySold,
            r.grossSales.toFixed(2),
            r.discount.toFixed(2),
            r.gst.toFixed(2),
            r.netSales.toFixed(2),
            r.avgRate.toFixed(2),
          ])
        );
      } else {
        downloadCsv(
          'bill-wise-sales-report.csv',
          ['S.No', 'Bill No', 'Date', 'Patient Name', 'Type', 'Payment Mode', 'Items', 'Subtotal', 'Discount', 'GST', 'Net Total'],
          filteredPharmacySalesBills.map((b, i) => [
            i + 1,
            b.billNumber,
            b.date,
            b.patientName,
            b.patientType,
            b.paymentMode,
            b.items.length,
            b.subtotal.toFixed(2),
            b.discountAmount.toFixed(2),
            b.totalGstAmount.toFixed(2),
            b.netTotal.toFixed(2),
          ])
        );
      }
      return;
    }

    downloadCsv(
      'supplier-wise-report.csv',
      ['S.No', 'Supplier Name', 'GSTIN', 'PO Count', 'PO Value', 'GRN Count', 'Accepted Qty', 'Accepted Value', 'Debit Notes', 'Billed Gross', 'Paid', 'Balance Due'],
      filteredSupplierRows.map((r, i) => [
        i + 1,
        r.vendorName,
        r.gstin,
        r.poCount,
        r.poValue.toFixed(2),
        r.grnCount,
        r.grnAcceptedQty,
        r.grnAcceptedValue.toFixed(2),
        r.dnValue.toFixed(2),
        r.billedGross.toFixed(2),
        r.paidAmount.toFixed(2),
        r.balanceDue.toFixed(2),
      ])
    );
  };

  const meta = {
    stock: {
      title: 'Product-Wise Stock Report',
      subtitle: 'Live inventory balance with GRN inward, POS sales, debit note returns, and stock valuation.',
      Icon: Boxes,
    },
    sales: {
      title: 'Sales Report',
      subtitle: 'Product-wise and bill-wise pharmacy sales with GST, discounts, and payment mode breakdown.',
      Icon: ShoppingCart,
    },
    supplier: {
      title: 'Supplier-Wise Report',
      subtitle: 'Consolidated vendor purchases across POs, GRNs, debit notes, bills, payments, and balance due.',
      Icon: Building2,
    },
  }[section];

  const HeaderIcon = meta.Icon;
  const hasActiveFilters =
    Boolean(searchTerm.trim() || dateFrom || dateTo) ||
    (section === 'stock' && (stockCategory !== 'all' || stockSupplier !== 'all' || stockStatus !== 'all')) ||
    (section === 'sales' && (paymentModeFilter !== 'all' || patientTypeFilter !== 'all')) ||
    (section === 'supplier' && supplierStatus !== 'all');

  return (
    <div className="space-y-5 font-sans">
      {/* Page Header */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <HeaderIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            {meta.title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{meta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => printDocumentContent('report-print-content', 'po-print-sheet', 'printing-po')}
            className="px-4 py-2 text-xs sm:text-sm font-medium rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white inline-flex items-center gap-1.5 transition-opacity"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      {section === 'stock' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Products" value={filteredStockRows.length} subtitle="Active inventory SKUs" icon={Package} color="blue" />
          <StatCard title="Current Stock Units" value={stockTotals.units.toLocaleString()} subtitle={`Inward: ${stockTotals.inward} · Sold: ${stockTotals.sold}`} icon={Boxes} color="emerald" />
          <StatCard title="Total Stock Value" value={formatCurrency(stockTotals.value)} subtitle="At current unit rate" icon={IndianRupee} color="indigo" />
          <StatCard title="Low / Out of Stock" value={stockTotals.alerts} subtitle={`${stockTotals.expired} expired batch${stockTotals.expired === 1 ? '' : 'es'}`} icon={AlertTriangle} color="rose" />
        </div>
      )}

      {section === 'sales' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Bills" value={salesTotals.bills} subtitle="Filtered pharmacy sales" icon={Receipt} color="blue" />
          <StatCard title="Units Sold" value={salesTotals.units.toLocaleString()} subtitle={`${productSalesRows.length} distinct products`} icon={ShoppingCart} color="emerald" />
          <StatCard title="Total GST" value={formatCurrency(salesTotals.gst)} subtitle={`Discounts: ${formatCurrency(salesTotals.discount)}`} icon={BarChart3} color="amber" />
          <StatCard title="Net Sales Revenue" value={formatCurrency(salesTotals.net)} subtitle="Inclusive of taxes" icon={TrendingUp} color="indigo" />
        </div>
      )}

      {section === 'supplier' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Suppliers" value={filteredSupplierRows.length} subtitle={`${supplierTotals.poCount} POs · ${supplierTotals.grnCount} GRNs`} icon={Building2} color="blue" />
          <StatCard title="Total Purchase Value" value={formatCurrency(supplierTotals.poValue)} subtitle={`GRN Accepted: ${formatCurrency(supplierTotals.grnValue)}`} icon={FileText} color="indigo" />
          <StatCard title="Total Paid" value={formatCurrency(supplierTotals.paid)} subtitle={`Debit Notes: ${formatCurrency(supplierTotals.dnValue)}`} icon={CheckCircle2} color="emerald" />
          <StatCard title="Balance Due" value={formatCurrency(supplierTotals.due)} subtitle="Net payable outstanding" icon={IndianRupee} color="rose" />
        </div>
      )}

      {/* Filters Card */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
          <div className="relative xl:col-span-4">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                section === 'stock'
                  ? 'Search product, code, batch or supplier...'
                  : section === 'sales'
                  ? 'Search bill, product, patient or doctor...'
                  : 'Search supplier name, GSTIN or contact...'
              }
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {section === 'stock' && (
            <>
              <div className="xl:col-span-2">
                <SearchableSelect
                  value={stockCategory}
                  onChange={setStockCategory}
                  placeholder="All Categories"
                  searchPlaceholder="Search category..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Categories' },
                    ...stockCategories.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </div>
              <div className="xl:col-span-2">
                <SearchableSelect
                  value={stockSupplier}
                  onChange={setStockSupplier}
                  placeholder="All Suppliers"
                  searchPlaceholder="Search supplier..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Suppliers' },
                    ...stockSuppliers.map((s) => ({ value: s, label: s })),
                  ]}
                />
              </div>
            </>
          )}

          {section === 'sales' && (
            <>
              <div className="xl:col-span-2">
                <SearchableSelect
                  value={paymentModeFilter}
                  onChange={setPaymentModeFilter}
                  placeholder="All Payment Modes"
                  searchPlaceholder="Search mode..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Payment Modes' },
                    ...paymentModes.map((m) => ({ value: m, label: m })),
                  ]}
                />
              </div>
              <div className="xl:col-span-2">
                <SearchableSelect
                  value={patientTypeFilter}
                  onChange={setPatientTypeFilter}
                  placeholder="All Types"
                  searchPlaceholder="Search type..."
                  buttonClassName="py-2 px-3 text-xs"
                  options={[
                    { value: 'all', label: 'All Customer Types' },
                    { value: 'OPD', label: 'OPD' },
                    { value: 'IPD', label: 'IPD' },
                    { value: 'Walk-in', label: 'Walk-in' },
                  ]}
                />
              </div>
            </>
          )}

          {section === 'supplier' && (
            <div className="xl:col-span-4 flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
              {([
                ['all', 'All Suppliers'],
                ['due', 'Balance Due'],
                ['settled', 'Settled'],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSupplierStatus(val)}
                  className={`flex-1 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                    supplierStatus === val
                      ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="xl:col-span-4 flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            <span className="text-[11px] text-zinc-400 shrink-0">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="flex-1 min-w-0 px-2.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Second row: status pills or sales view toggle + reset */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {section === 'stock' && (
            <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
              {([
                ['all', 'All'],
                ['in_stock', 'In Stock'],
                ['low_stock', 'Low Stock'],
                ['out_of_stock', 'Out of Stock'],
                ['expired', 'Expired'],
                ['expiring_soon', 'Expiring Soon'],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStockStatus(val)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    stockStatus === val
                      ? val === 'expired'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                      : val === 'expired'
                      ? 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {section === 'sales' && (
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setSalesMode('product')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  salesMode === 'product'
                    ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Product-Wise Sales ({productSalesRows.length})
              </button>
              <button
                type="button"
                onClick={() => setSalesMode('bill')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  salesMode === 'bill'
                    ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Bill-Wise Sales ({filteredPharmacySalesBills.length})
              </button>
            </div>
          )}

          {section === 'supplier' && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Click any supplier row or <span className="font-medium text-zinc-700 dark:text-zinc-200">View</span> button for full PO, GRN, Debit Note &amp; Bill breakdown.
            </p>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Printable Report Table Container */}
      <div
        id="report-print-content"
        className="po-print-paper bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden"
      >
        {/* Print-only Header */}
        <div className="hidden print:block px-5 py-4 border-b border-zinc-200">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600">
            {hospitalProfile?.hospitalName || 'Easy Care Hospital'}
          </p>
          <h2 className="text-base font-semibold text-zinc-900 mt-0.5">{meta.title}</h2>
          {(dateFrom || dateTo) && (
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Period: {dateFrom || 'Start'} to {dateTo || 'Today'}
            </p>
          )}
        </div>

        <div className="overflow-x-auto max-h-[580px]">
          {/* STOCK REPORT TABLE */}
          {section === 'stock' && (
            <table className="po-print-table w-full text-left text-xs min-w-[1160px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3">Code</th>
                  <th className="py-3 px-4">Product / Generic</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Batch / Expiry</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3 text-right">Inward</th>
                  <th className="py-3 px-3 text-right">Sold</th>
                  <th className="py-3 px-3 text-right">Return</th>
                  <th className="py-3 px-3 text-right">Stock</th>
                  <th className="py-3 px-3 text-right">Rate (₹)</th>
                  <th className="py-3 px-4 text-right">Value (₹)</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredStockRows.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-14 text-center text-zinc-500">No data found</td>
                  </tr>
                ) : (
                  filteredStockRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {row.itemCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{row.name}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{row.genericName}</p>
                      </td>
                      <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">{row.category}</td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        <div className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200">{row.batchNumber}</div>
                        <div className={`text-[10px] ${row.expiryInfo.isExpired ? 'text-rose-600 dark:text-rose-400 font-semibold' : row.expiryInfo.isExpiringSoon ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-zinc-500'}`}>
                          Exp: {formatDate(row.expiryDate)}
                        </div>
                        {row.expiryInfo.isExpired && (
                          <div className="mt-0.5"><Badge variant="danger" size="sm">Expired</Badge></div>
                        )}
                        {row.expiryInfo.isExpiringSoon && (
                          <div className="mt-0.5"><Badge variant="warning" size="sm">{row.expiryInfo.badgeLabel}</Badge></div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400 max-w-[160px] truncate" title={row.supplier}>
                        {row.supplier}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                        {row.inwardQty}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-blue-700 dark:text-blue-400 font-medium">
                        {row.soldQty}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-amber-600 dark:text-amber-400 font-medium">
                        {row.returnQty}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-bold text-zinc-900 dark:text-white">
                        {row.stockQuantity}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {formatCurrency(row.unitPrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(row.stockValue)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <Badge
                          variant={
                            row.status === 'in_stock'
                              ? 'success'
                              : row.status === 'low_stock'
                              ? 'warning'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {row.status === 'in_stock'
                            ? 'In Stock'
                            : row.status === 'low_stock'
                            ? 'Low Stock'
                            : 'Out of Stock'}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-blue-50/60 dark:bg-blue-950/30 border-t-2 border-zinc-300 dark:border-zinc-700 font-bold text-xs">
                <tr>
                  <td colSpan={6} className="py-3 px-4 text-right text-zinc-700 dark:text-zinc-300 uppercase text-[11px]">
                    Totals ({filteredStockRows.length} products)
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums">{stockTotals.inward}</td>
                  <td className="py-3 px-3 text-right text-blue-700 dark:text-blue-400 tabular-nums">{stockTotals.sold}</td>
                  <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-400 tabular-nums">{stockTotals.returns}</td>
                  <td className="py-3 px-3 text-right text-zinc-900 dark:text-white tabular-nums">{stockTotals.units}</td>
                  <td className="py-3 px-3 text-right text-zinc-400">—</td>
                  <td className="py-3 px-4 text-right text-blue-700 dark:text-blue-300 tabular-nums whitespace-nowrap">
                    {formatCurrency(stockTotals.value)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}

          {/* SALES REPORT TABLE: Product-Wise */}
          {section === 'sales' && salesMode === 'product' && (
            <table className="po-print-table w-full text-left text-xs min-w-[980px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-3 text-center">Bills</th>
                  <th className="py-3 px-3 text-right">Qty Sold</th>
                  <th className="py-3 px-3 text-right">Gross Sales (₹)</th>
                  <th className="py-3 px-3 text-right">Discount (₹)</th>
                  <th className="py-3 px-3 text-right">GST (₹)</th>
                  <th className="py-3 px-3 text-right">Avg Rate (₹)</th>
                  <th className="py-3 px-4 text-right">Net Sales (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {productSalesRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-14 text-center text-zinc-500">No data found</td>
                  </tr>
                ) : (
                  productSalesRows.map((row, idx) => (
                    <tr key={row.key} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white">{row.productName}</td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{row.category}</td>
                      <td className="py-3 px-3 text-center tabular-nums text-zinc-700 dark:text-zinc-300">{row.billsCount}</td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                        {row.qtySold}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {formatCurrency(row.grossSales)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {row.discount > 0 ? formatCurrency(row.discount) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {row.gst > 0 ? formatCurrency(row.gst) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {formatCurrency(row.avgRate)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(row.netSales)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-blue-50/60 dark:bg-blue-950/30 border-t-2 border-zinc-300 dark:border-zinc-700 font-bold text-xs">
                <tr>
                  <td colSpan={4} className="py-3 px-4 text-right text-zinc-700 dark:text-zinc-300 uppercase text-[11px]">
                    Sales Totals
                  </td>
                  <td className="py-3 px-3 text-right text-blue-700 dark:text-blue-300 tabular-nums">{salesTotals.units}</td>
                  <td className="py-3 px-3 text-right text-zinc-900 dark:text-white tabular-nums whitespace-nowrap">{formatCurrency(salesTotals.gross)}</td>
                  <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">{formatCurrency(salesTotals.discount)}</td>
                  <td className="py-3 px-3 text-right text-zinc-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">{formatCurrency(salesTotals.gst)}</td>
                  <td className="py-3 px-3 text-right text-zinc-400">—</td>
                  <td className="py-3 px-4 text-right text-blue-700 dark:text-blue-300 tabular-nums whitespace-nowrap">{formatCurrency(salesTotals.net)}</td>
                </tr>
              </tfoot>
            </table>
          )}

          {/* SALES REPORT TABLE: Bill-Wise */}
          {section === 'sales' && salesMode === 'bill' && (
            <table className="po-print-table w-full text-left text-xs min-w-[980px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Bill No</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-4">Patient / Customer</th>
                  <th className="py-3 px-3 text-center">Type</th>
                  <th className="py-3 px-3">Payment Mode</th>
                  <th className="py-3 px-3 text-center">Items</th>
                  <th className="py-3 px-3 text-right">Subtotal (₹)</th>
                  <th className="py-3 px-3 text-right">GST (₹)</th>
                  <th className="py-3 px-4 text-right">Net Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredPharmacySalesBills.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-14 text-center text-zinc-500">No data found</td>
                  </tr>
                ) : (
                  filteredPharmacySalesBills.map((bill, idx) => (
                    <tr key={bill.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {bill.billNumber}
                      </td>
                      <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                        {bill.date}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{bill.patientName}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{bill.doctorName}</p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant="info" size="sm">{bill.patientType}</Badge>
                      </td>
                      <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">{bill.paymentMode}</td>
                      <td className="py-3 px-3 text-center tabular-nums">{bill.items.length}</td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(bill.subtotal)}</td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                        {formatCurrency(bill.totalGstAmount)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(bill.netTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-blue-50/60 dark:bg-blue-950/30 border-t-2 border-zinc-300 dark:border-zinc-700 font-bold text-xs">
                <tr>
                  <td colSpan={7} className="py-3 px-4 text-right text-zinc-700 dark:text-zinc-300 uppercase text-[11px]">
                    Bill Totals ({filteredPharmacySalesBills.length} bills)
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(filteredPharmacySalesBills.reduce((s, b) => s + b.subtotal, 0))}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(filteredPharmacySalesBills.reduce((s, b) => s + b.totalGstAmount, 0))}
                  </td>
                  <td className="py-3 px-4 text-right text-blue-700 dark:text-blue-300 tabular-nums whitespace-nowrap">
                    {formatCurrency(filteredPharmacySalesBills.reduce((s, b) => s + b.netTotal, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}

          {/* SUPPLIER-WISE REPORT TABLE */}
          {section === 'supplier' && (
            <table className="po-print-table w-full text-left text-xs min-w-[1100px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Supplier / GSTIN</th>
                  <th className="py-3 px-3 text-center">POs</th>
                  <th className="py-3 px-3 text-right">PO Value (₹)</th>
                  <th className="py-3 px-3 text-center">GRNs</th>
                  <th className="py-3 px-3 text-right">GRN Value (₹)</th>
                  <th className="py-3 px-3 text-right">Debit Notes (₹)</th>
                  <th className="py-3 px-3 text-right">Billed (₹)</th>
                  <th className="py-3 px-3 text-right">Paid (₹)</th>
                  <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right" data-print-hide="true">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredSupplierRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 text-center text-zinc-500">No data found</td>
                  </tr>
                ) : (
                  filteredSupplierRows.map((row, idx) => (
                    <tr
                      key={row.vendorName}
                      onClick={() => setSelectedSupplierName(row.vendorName)}
                      className="cursor-pointer hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
                    >
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{row.vendorName}</p>
                        {row.gstin && (
                          <p className="text-[10px] font-mono text-zinc-500 mt-0.5">{row.gstin}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">{row.poCount}</td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(row.poValue)}</td>
                      <td className="py-3 px-3 text-center tabular-nums">{row.grnCount}</td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(row.grnAcceptedValue)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {row.dnValue > 0 ? formatCurrency(row.dnValue) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium whitespace-nowrap">
                        {formatCurrency(row.billedGross)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(row.paidAmount)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                        {formatCurrency(row.balanceDue)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <Badge variant={row.balanceDue > 0 ? 'warning' : 'success'} size="sm">
                          {row.balanceDue > 0 ? 'Due' : 'Settled'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap" data-print-hide="true">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSupplierName(row.vendorName);
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-md inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-blue-50/60 dark:bg-blue-950/30 border-t-2 border-zinc-300 dark:border-zinc-700 font-bold text-xs">
                <tr>
                  <td colSpan={2} className="py-3 px-4 text-right text-zinc-700 dark:text-zinc-300 uppercase text-[11px]">
                    Totals ({filteredSupplierRows.length} suppliers)
                  </td>
                  <td className="py-3 px-3 text-center tabular-nums">{supplierTotals.poCount}</td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(supplierTotals.poValue)}</td>
                  <td className="py-3 px-3 text-center tabular-nums">{supplierTotals.grnCount}</td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(supplierTotals.grnValue)}</td>
                  <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                    {formatCurrency(supplierTotals.dnValue)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(supplierTotals.billed)}</td>
                  <td className="py-3 px-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {formatCurrency(supplierTotals.paid)}
                  </td>
                  <td className="py-3 px-4 text-right text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                    {formatCurrency(supplierTotals.due)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {/* Supplier Detail Drill-Down Modal */}
      {activeSupplierDetail && (
        <Modal
          isOpen={!!activeSupplierDetail}
          onClose={() => setSelectedSupplierName(null)}
          title={selectedSupplierName || 'Supplier Report'}
          subtitle={`Complete procurement & payable summary${activeSupplierDetail.summary?.gstin ? ` · GSTIN: ${activeSupplierDetail.summary.gstin}` : ''}`}
          maxWidth="3xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <p className="text-[10px] uppercase text-zinc-500">PO Value</p>
                <p className="font-bold text-sm text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                  {formatCurrency(activeSupplierDetail.summary?.poValue || 0)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <p className="text-[10px] uppercase text-zinc-500">GRN Accepted</p>
                <p className="font-bold text-sm text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                  {formatCurrency(activeSupplierDetail.summary?.grnAcceptedValue || 0)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <p className="text-[10px] uppercase text-zinc-500">Paid</p>
                <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {formatCurrency(activeSupplierDetail.summary?.paidAmount || 0)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                <p className="text-[10px] uppercase text-blue-700 dark:text-blue-400">Balance Due</p>
                <p className="font-bold text-sm text-rose-700 dark:text-rose-400 mt-0.5 tabular-nums">
                  {formatCurrency(activeSupplierDetail.summary?.balanceDue || 0)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-semibold">
                  Purchase Orders ({activeSupplierDetail.pos.length})
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-44 overflow-y-auto">
                  {activeSupplierDetail.pos.length === 0 ? (
                    <p className="py-5 text-center text-zinc-500">No purchase orders</p>
                  ) : (
                    activeSupplierDetail.pos.map((p) => (
                      <div key={p.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold text-blue-700 dark:text-blue-400">{p.poNumber}</p>
                          <p className="text-[10px] text-zinc-500">{p.orderDate} · {p.status.replace(/_/g, ' ')}</p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatCurrency(p.grandTotal)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-semibold">
                  GRN Receipts ({activeSupplierDetail.grns.length})
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-44 overflow-y-auto">
                  {activeSupplierDetail.grns.length === 0 ? (
                    <p className="py-5 text-center text-zinc-500">No GRN receipts</p>
                  ) : (
                    activeSupplierDetail.grns.map((g) => (
                      <div key={g.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold text-zinc-900 dark:text-white">{g.grnNumber}</p>
                          <p className="text-[10px] text-zinc-500">{g.receiptDate} · Challan: {g.invoiceOrChallanNo}</p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatCurrency(g.totalAcceptedAmount)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-semibold">
                  Purchase Bills ({activeSupplierDetail.bills.length})
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-44 overflow-y-auto">
                  {activeSupplierDetail.bills.length === 0 ? (
                    <p className="py-5 text-center text-zinc-500">No purchase bills</p>
                  ) : (
                    activeSupplierDetail.bills.map((b) => (
                      <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold text-zinc-900 dark:text-white">{b.billNumber}</p>
                          <p className="text-[10px] text-zinc-500">{b.billDate} · Due: {formatCurrency(b.balanceDue)}</p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatCurrency(b.grossAmount)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-semibold">
                  Debit Notes ({activeSupplierDetail.dns.length})
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-44 overflow-y-auto">
                  {activeSupplierDetail.dns.length === 0 ? (
                    <p className="py-5 text-center text-zinc-500">No debit notes</p>
                  ) : (
                    activeSupplierDetail.dns.map((d) => (
                      <div key={d.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold text-amber-700 dark:text-amber-400">{d.debitNoteNumber}</p>
                          <p className="text-[10px] text-zinc-500 truncate max-w-[180px]">{d.reason}</p>
                        </div>
                        <span className="font-semibold text-rose-600 tabular-nums">-{formatCurrency(d.totalAmount)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setSelectedSupplierName(null)}
                className="px-4 py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md font-medium"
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
