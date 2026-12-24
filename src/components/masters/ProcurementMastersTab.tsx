import React, { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  Ruler,
  Tags,
  Percent,
  PlusCircle,
  Search,
  Edit3,
  Trash2,
  Phone,
  Mail,
  MapPin,
  FileCheck2,
  CheckCircle2,
  Clock,
  Building2,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import {
  GstSlabMaster,
  ItemCategoryMaster,
  UomGroupType,
  UomItem,
} from '../../types/hospital';
import { Vendor } from '../../data/mockData';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { formatDate } from '../../lib/utils';

export type ProcurementMasterMode = 'suppliers' | 'uoms' | 'categories';

interface ProcurementMastersTabProps {
  mode: ProcurementMasterMode;
  onShowToast?: (msg: string) => void;
}

const UOM_STORAGE_KEY = 'hosperp_uoms_v1';
const CATEGORY_STORAGE_KEY = 'hosperp_item_categories_v1';
const GST_STORAGE_KEY = 'hosperp_gst_slabs_v1';

const UOM_GROUPS: UomGroupType[] = ['Count / Packaging', 'Volume', 'Weight', 'Medical / Lab'];

const PAYMENT_TERMS_OPTIONS = [
  'Immediate / Advance',
  '7 Days Net',
  '15 Days Net',
  '30 Days Net',
  '45 Days Net',
  '60 Days Net',
];

const INITIAL_UOMS: UomItem[] = [
  { id: 'uom-tab', code: 'TAB', name: 'Tablet', group: 'Count / Packaging', conversionNote: '1 Strip = 10 / 15 Tablets', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-cap', code: 'CAP', name: 'Capsule', group: 'Count / Packaging', conversionNote: '1 Strip = 10 Capsules', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-strip', code: 'STRIP', name: 'Strip', group: 'Count / Packaging', conversionNote: 'Standard blister pack', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-box', code: 'BOX', name: 'Box', group: 'Count / Packaging', conversionNote: '1 Box = 10 Strips', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-nos', code: 'NOS', name: 'Numbers / Pieces', group: 'Count / Packaging', conversionNote: 'Individual unit count', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-pkt', code: 'PKT', name: 'Packet', group: 'Count / Packaging', conversionNote: 'Consumables / dressings', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-btl', code: 'BTL', name: 'Bottle', group: 'Volume', conversionNote: 'Syrups / IV fluids', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-ml', code: 'ML', name: 'Millilitre', group: 'Volume', conversionNote: '1000 ML = 1 LTR', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-ltr', code: 'LTR', name: 'Litre', group: 'Volume', conversionNote: 'Bulk liquids / reagents', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-gm', code: 'GM', name: 'Gram', group: 'Weight', conversionNote: '1000 GM = 1 KG', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-kg', code: 'KG', name: 'Kilogram', group: 'Weight', conversionNote: 'Bulk materials / gas', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-vial', code: 'VIAL', name: 'Vial', group: 'Medical / Lab', conversionNote: 'Injectable multi/single dose', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-amp', code: 'AMP', name: 'Ampoule', group: 'Medical / Lab', conversionNote: 'Sealed sterile injection', isActive: true, createdAt: '01-04-2026' },
  { id: 'uom-kit', code: 'KIT', name: 'Test Kit', group: 'Medical / Lab', conversionNote: 'Diagnostic assay kit', isActive: true, createdAt: '01-04-2026' },
];

const INITIAL_CATEGORIES: ItemCategoryMaster[] = [
  { id: 'cat-1', code: 'CAT-PHARM', name: 'Pharmaceuticals & IV Fluids', defaultGstPercent: 12, description: 'Tablets, injectables, antibiotics, IV infusions & syrups', isActive: true, createdAt: '01-04-2026' },
  { id: 'cat-2', code: 'CAT-SURG', name: 'Surgical Consumables & Dialysis', defaultGstPercent: 12, description: 'Syringes, catheters, sutures, gloves & dialysis disposables', isActive: true, createdAt: '01-04-2026' },
  { id: 'cat-3', code: 'CAT-LAB', name: 'Lab Reagents & Bio-Assay Kits', defaultGstPercent: 18, description: 'Pathology chemicals, rapid kits & analyzer consumables', isActive: true, createdAt: '01-04-2026' },
  { id: 'cat-4', code: 'CAT-BIO', name: 'Biomedical Spares & Oxygen Systems', defaultGstPercent: 18, description: 'Medical device spares, sensors & O2 pipeline parts', isActive: true, createdAt: '01-04-2026' },
  { id: 'cat-5', code: 'CAT-GEN', name: 'General Store & Housekeeping', defaultGstPercent: 18, description: 'Stationery, linen, disinfectants & non-clinical items', isActive: true, createdAt: '01-04-2026' },
  { id: 'cat-6', code: 'CAT-EXM', name: 'Exempt Essential Drugs', defaultGstPercent: 0, description: 'Life-saving & GST-exempt essential hospital medicines', isActive: true, createdAt: '01-04-2026' },
];

const INITIAL_GST_SLABS: GstSlabMaster[] = [
  { id: 'gst-0', label: 'GST 0% (Exempt)', ratePercent: 0, hsnHint: 'Life-saving drugs & essential services', isActive: true, createdAt: '01-04-2026' },
  { id: 'gst-5', label: 'GST 5%', ratePercent: 5, hsnHint: 'HSN 3004 — Selected essential medicines', isActive: true, createdAt: '01-04-2026' },
  { id: 'gst-12', label: 'GST 12%', ratePercent: 12, hsnHint: 'HSN 3004 / 9018 — Standard pharma & surgicals', isActive: true, createdAt: '01-04-2026' },
  { id: 'gst-18', label: 'GST 18%', ratePercent: 18, hsnHint: 'HSN 3822 / 9027 — Lab reagents & equipment', isActive: true, createdAt: '01-04-2026' },
  { id: 'gst-28', label: 'GST 28%', ratePercent: 28, hsnHint: 'Luxury / non-essential appliances', isActive: true, createdAt: '01-04-2026' },
];

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const ProcurementMastersTab: React.FC<ProcurementMastersTabProps> = ({
  mode,
  onShowToast,
}) => {
  const { vendors, addVendor, updateVendor, deleteVendor } = useHospital();

  const [uoms, setUoms] = useState<UomItem[]>(() => loadLocal(UOM_STORAGE_KEY, INITIAL_UOMS));
  const [categories, setCategories] = useState<ItemCategoryMaster[]>(() =>
    loadLocal(CATEGORY_STORAGE_KEY, INITIAL_CATEGORIES)
  );
  const [gstSlabs, setGstSlabs] = useState<GstSlabMaster[]>(() =>
    loadLocal(GST_STORAGE_KEY, INITIAL_GST_SLABS)
  );

  useEffect(() => {
    try {
      localStorage.setItem(UOM_STORAGE_KEY, JSON.stringify(uoms));
    } catch (e) {
      console.error(e);
    }
  }, [uoms]);

  useEffect(() => {
    try {
      localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error(e);
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(GST_STORAGE_KEY, JSON.stringify(gstSlabs));
    } catch (e) {
      console.error(e);
    }
  }, [gstSlabs]);

  const [searchTerm, setSearchTerm] = useState('');
  const [uomGroupFilter, setUomGroupFilter] = useState<'all' | UomGroupType>('all');
  const [supplierCatFilter, setSupplierCatFilter] = useState<string>('all');
  const [catSubTab, setCatSubTab] = useState<'categories' | 'gst'>('categories');

  useEffect(() => {
    setSearchTerm('');
  }, [mode, catSubTab]);

  // Supplier Modal
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [vendorForm, setVendorForm] = useState<Omit<Vendor, 'id'>>({
    name: '',
    category: 'Pharmaceuticals & IV Fluids',
    gstin: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    paymentTerms: '30 Days Net',
    openingBalance: 0,
    openingBalanceType: 'Cr',
  });

  // UOM Modal
  const [uomModalOpen, setUomModalOpen] = useState(false);
  const [editingUom, setEditingUom] = useState<UomItem | null>(null);
  const [uomForm, setUomForm] = useState<Omit<UomItem, 'id' | 'createdAt'>>({
    code: '',
    name: '',
    group: 'Count / Packaging',
    conversionNote: '',
    isActive: true,
  });

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ItemCategoryMaster | null>(null);
  const [catForm, setCatForm] = useState<Omit<ItemCategoryMaster, 'id' | 'createdAt'>>({
    code: '',
    name: '',
    defaultGstPercent: 12,
    description: '',
    isActive: true,
  });

  // GST Slab Modal
  const [gstModalOpen, setGstModalOpen] = useState(false);
  const [editingGst, setEditingGst] = useState<GstSlabMaster | null>(null);
  const [gstForm, setGstForm] = useState<Omit<GstSlabMaster, 'id' | 'createdAt'>>({
    label: '',
    ratePercent: 12,
    hsnHint: '',
    isActive: true,
  });

  const notify = (msg: string) => onShowToast?.(msg);

  // =====================================================
  // SUPPLIER MASTER
  // =====================================================
  const supplierCategories = useMemo(() => {
    const set = new Set<string>(vendors.map((v) => v.category).filter(Boolean));
    return Array.from(set);
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vendors
      .filter((v) => supplierCatFilter === 'all' || v.category === supplierCatFilter)
      .filter(
        (v) =>
          !q ||
          v.name.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q) ||
          v.gstin.toLowerCase().includes(q) ||
          v.contactPerson.toLowerCase().includes(q) ||
          v.phone.toLowerCase().includes(q) ||
          v.email.toLowerCase().includes(q)
      );
  }, [vendors, supplierCatFilter, searchTerm]);

  const openAddVendor = () => {
    setEditingVendor(null);
    setVendorForm({
      name: '',
      category: categories[0]?.name || 'Pharmaceuticals & IV Fluids',
      gstin: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      paymentTerms: '30 Days Net',
      openingBalance: 0,
      openingBalanceType: 'Cr',
    });
    setVendorModalOpen(true);
  };

  const openEditVendor = (v: Vendor) => {
    setEditingVendor(v);
    setVendorForm({
      name: v.name,
      category: v.category,
      gstin: v.gstin,
      contactPerson: v.contactPerson,
      phone: v.phone,
      email: v.email,
      address: v.address,
      paymentTerms: v.paymentTerms,
      openingBalance: Number(v.openingBalance) || 0,
      openingBalanceType: v.openingBalanceType || 'Cr',
    });
    setVendorModalOpen(true);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm.name.trim()) return;
    const payload = {
      ...vendorForm,
      name: vendorForm.name.trim(),
      gstin: vendorForm.gstin.trim().toUpperCase(),
      contactPerson: vendorForm.contactPerson.trim(),
      phone: vendorForm.phone.trim(),
      email: vendorForm.email.trim(),
      address: vendorForm.address.trim(),
      openingBalance: Math.max(0, Number(vendorForm.openingBalance) || 0),
      openingBalanceType: vendorForm.openingBalanceType || 'Cr',
    };
    if (editingVendor) {
      updateVendor(editingVendor.id, payload);
      notify(`Supplier "${payload.name}" updated.`);
    } else {
      addVendor(payload);
      notify(`Supplier "${payload.name}" added and available in PO / GRN.`);
    }
    setVendorModalOpen(false);
  };

  const handleDeleteVendor = (v: Vendor) => {
    deleteVendor(v.id);
    notify(`Supplier "${v.name}" removed from Supplier Master.`);
  };

  if (mode === 'suppliers') {
    const withGstin = vendors.filter((v) => v.gstin.trim().length > 0).length;
    const creditTermsCount = vendors.filter((v) => !v.paymentTerms.toLowerCase().includes('immediate')).length;

    return (
      <div className="space-y-4 sm:space-y-5">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              Supplier / Vendor Master
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Central supplier directory synced directly with Purchase Orders, GRNs, Debit Notes, and Supplier Ledgers.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddVendor}
            className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Add Supplier
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Total Suppliers" value={vendors.length} subtitle="Synced to PO & GRN" icon={Truck} color="blue" />
          <StatCard title="GST Registered" value={withGstin} subtitle={`${vendors.length - withGstin} without GSTIN`} icon={FileCheck2} color="emerald" />
          <StatCard title="Credit Term Vendors" value={creditTermsCount} subtitle="Net 7–60 days cycle" icon={Clock} color="indigo" />
          <StatCard title="Supply Categories" value={supplierCategories.length} subtitle="Active vendor groups" icon={Building2} color="amber" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search supplier, GSTIN, contact or phone..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
            />
          </div>
          <div className="w-full lg:w-auto overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs whitespace-nowrap">
              <button
                type="button"
                onClick={() => setSupplierCatFilter('all')}
                className={`px-3 py-1.5 rounded-md font-medium shrink-0 ${
                  supplierCatFilter === 'all'
                    ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                All ({vendors.length})
              </button>
              {supplierCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSupplierCatFilter(cat)}
                  className={`px-3 py-1.5 rounded-md font-medium shrink-0 ${
                    supplierCatFilter === cat
                      ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredVendors.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No suppliers found.</div>
            ) : (
              filteredVendors.map((v, idx) => (
                <div key={v.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-zinc-400 tabular-nums">#{idx + 1}</span>
                        <Badge variant="info" size="sm">{v.paymentTerms}</Badge>
                      </div>
                      <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1 break-words">{v.name}</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{v.category}</p>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditVendor(v)}
                        className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-blue-600"
                        aria-label="Edit supplier"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVendor(v)}
                        className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-rose-500"
                        aria-label="Delete supplier"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-[11px] text-zinc-600 dark:text-zinc-300">
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <span className="font-mono"><strong className="text-zinc-500">GSTIN:</strong> {v.gstin || '—'}</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap text-zinc-900 dark:text-white">
                        OB: ₹{(Number(v.openingBalance) || 0).toLocaleString('en-IN')}{' '}
                        <span className={v.openingBalanceType === 'Dr' ? 'text-blue-600' : 'text-emerald-600'}>
                          {v.openingBalanceType || 'Cr'}
                        </span>
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-zinc-400 shrink-0" /> {v.contactPerson} · {v.phone}</p>
                    {v.email && <p className="flex items-center gap-1.5 break-all"><Mail className="w-3 h-3 text-zinc-400 shrink-0" /> {v.email}</p>}
                    {v.address && <p className="flex items-start gap-1.5"><MapPin className="w-3 h-3 text-zinc-400 shrink-0 mt-0.5" /> {v.address}</p>}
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
                  <th className="py-3 px-4">Supplier Name</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">GSTIN</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Payment Terms</th>
                  <th className="py-3 px-3 text-right">Opening Bal</th>
                  <th className="py-3 px-3 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-zinc-500">No suppliers found.</td>
                  </tr>
                ) : (
                  filteredVendors.map((v, idx) => (
                    <tr key={v.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 align-top">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900 dark:text-white">{v.name}</p>
                        {v.address && <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{v.address}</p>}
                      </td>
                      <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300">{v.category}</td>
                      <td className="py-3 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {v.gstin || '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-medium text-zinc-800 dark:text-zinc-200">{v.contactPerson}</p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">{v.phone}</p>
                        {v.email && <p className="text-[11px] text-zinc-400">{v.email}</p>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge variant="info" size="sm">{v.paymentTerms}</Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold text-zinc-900 dark:text-white">
                        ₹{(Number(v.openingBalance) || 0).toLocaleString('en-IN')}{' '}
                        <span className={`text-[10px] font-bold ${v.openingBalanceType === 'Dr' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {v.openingBalanceType || 'Cr'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditVendor(v)}
                            className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 text-blue-600"
                            title="Edit Supplier"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVendor(v)}
                            className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-rose-50 text-rose-500"
                            title="Delete Supplier"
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

        {/* Add / Edit Supplier Modal */}
        <Modal
          isOpen={vendorModalOpen}
          onClose={() => setVendorModalOpen(false)}
          title={editingVendor ? `Edit Supplier: ${editingVendor.name}` : 'Add New Supplier'}
          subtitle="Updates are synced immediately with Purchase Orders, GRN, Debit Notes & Reports."
          maxWidth="xl"
        >
          <form onSubmit={handleSaveVendor} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Supplier / Company Name *</label>
                <input
                  required
                  value={vendorForm.name}
                  onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                  placeholder="e.g. Sun Pharmaceutical Distributors"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Supply Category *</label>
                <select
                  value={vendorForm.category}
                  onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  {!categories.some((c) => c.name === vendorForm.category) && vendorForm.category && (
                    <option value={vendorForm.category}>{vendorForm.category}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">GSTIN Number</label>
                <input
                  value={vendorForm.gstin}
                  onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value.toUpperCase() })}
                  placeholder="e.g. 27AAACC1206D1ZM"
                  maxLength={15}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Contact Person *</label>
                <input
                  required
                  value={vendorForm.contactPerson}
                  onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Phone Number *</label>
                <input
                  required
                  value={vendorForm.phone}
                  onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Email Address</label>
                <input
                  type="email"
                  value={vendorForm.email}
                  onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
                  placeholder="orders@supplier.com"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Payment Terms *</label>
                <select
                  value={vendorForm.paymentTerms}
                  onChange={(e) => setVendorForm({ ...vendorForm, paymentTerms: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                >
                  {PAYMENT_TERMS_OPTIONS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Opening Balance (₹)</label>
                <div className="flex items-stretch gap-1.5">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={vendorForm.openingBalance ?? 0}
                    onChange={(e) => setVendorForm({ ...vendorForm, openingBalance: Number(e.target.value) })}
                    className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold"
                  />
                  <div className="grid grid-cols-2 rounded-md border border-zinc-300 dark:border-zinc-700 overflow-hidden shrink-0 w-20">
                    {(['Cr', 'Dr'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setVendorForm({ ...vendorForm, openingBalanceType: t })}
                        className={`text-[11px] font-bold transition-colors ${
                          (vendorForm.openingBalanceType || 'Cr') === t
                            ? t === 'Cr'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-zinc-900 text-zinc-500'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Address</label>
                <textarea
                  rows={2}
                  value={vendorForm.address}
                  onChange={(e) => setVendorForm({ ...vendorForm, address: e.target.value })}
                  placeholder="Registered office / warehouse address..."
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-700 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md"
              >
                {editingVendor ? 'Update Supplier' : 'Save Supplier'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =====================================================
  // UOM MASTER (UNITS OF MEASURE)
  // =====================================================
  if (mode === 'uoms') {
    const filteredUoms = uoms
      .filter((u) => uomGroupFilter === 'all' || u.group === uomGroupFilter)
      .filter((u) => {
        const q = searchTerm.trim().toLowerCase();
        return (
          !q ||
          u.code.toLowerCase().includes(q) ||
          u.name.toLowerCase().includes(q) ||
          u.group.toLowerCase().includes(q) ||
          (u.conversionNote || '').toLowerCase().includes(q)
        );
      });

    const openAddUom = () => {
      setEditingUom(null);
      setUomForm({
        code: '',
        name: '',
        group: 'Count / Packaging',
        conversionNote: '',
        isActive: true,
      });
      setUomModalOpen(true);
    };

    const openEditUom = (u: UomItem) => {
      setEditingUom(u);
      setUomForm({
        code: u.code,
        name: u.name,
        group: u.group,
        conversionNote: u.conversionNote || '',
        isActive: u.isActive,
      });
      setUomModalOpen(true);
    };

    const handleSaveUom = (e: React.FormEvent) => {
      e.preventDefault();
      if (!uomForm.code.trim() || !uomForm.name.trim()) return;
      const cleanCode = uomForm.code.trim().toUpperCase();
      if (editingUom) {
        setUoms((prev) =>
          prev.map((u) =>
            u.id === editingUom.id
              ? { ...u, ...uomForm, code: cleanCode, name: uomForm.name.trim(), conversionNote: uomForm.conversionNote?.trim() }
              : u
          )
        );
        notify(`UOM "${cleanCode}" updated.`);
      } else {
        setUoms((prev) => [
          {
            id: `uom-${Date.now()}`,
            code: cleanCode,
            name: uomForm.name.trim(),
            group: uomForm.group,
            conversionNote: uomForm.conversionNote?.trim(),
            isActive: uomForm.isActive,
            createdAt: formatDate(new Date().toISOString()),
          },
          ...prev,
        ]);
        notify(`UOM "${cleanCode} — ${uomForm.name.trim()}" added.`);
      }
      setUomModalOpen(false);
    };

    return (
      <div className="space-y-4 sm:space-y-5">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Ruler className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              Unit of Measure (UOM) Master
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Standard packaging, volume, weight, and clinical measurement units for pharmacy, stores &amp; procurement.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddUom}
            className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Add UOM
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Total UOMs" value={uoms.length} subtitle="Configured units" icon={Ruler} color="blue" />
          <StatCard title="Active Units" value={uoms.filter((u) => u.isActive).length} subtitle="Available for items" icon={CheckCircle2} color="emerald" />
          <StatCard title="Packaging Units" value={uoms.filter((u) => u.group === 'Count / Packaging').length} subtitle="Tab, Cap, Strip, Box" icon={Tags} color="indigo" />
          <StatCard title="Medical & Lab" value={uoms.filter((u) => u.group === 'Medical / Lab').length} subtitle="Vial, Ampoule, Kit" icon={FileCheck2} color="amber" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search UOM code, name or conversion..."
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
            />
          </div>
          <div className="w-full lg:w-auto overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs whitespace-nowrap">
              {(['all', ...UOM_GROUPS] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setUomGroupFilter(g)}
                  className={`px-3 py-1.5 rounded-md font-medium shrink-0 ${
                    uomGroupFilter === g
                      ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {g === 'all' ? 'All' : g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredUoms.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No UOM records found.</div>
            ) : (
              filteredUoms.map((u, idx) => (
                <div key={u.id} className="p-4 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-zinc-400 tabular-nums">#{idx + 1}</span>
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-400">{u.code}</span>
                      <Badge variant={u.isActive ? 'success' : 'neutral'} size="sm">{u.isActive ? 'Active' : 'Inactive'}</Badge>
                    </div>
                    <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1">{u.name}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{u.group}{u.conversionNote ? ` · ${u.conversionNote}` : ''}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => openEditUom(u)} className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => { setUoms((prev) => prev.filter((item) => item.id !== u.id)); notify(`UOM "${u.code}" removed.`); }} className="p-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs min-w-[780px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-28">UOM Code</th>
                  <th className="py-3 px-4">Unit Name</th>
                  <th className="py-3 px-3">Group</th>
                  <th className="py-3 px-4">Conversion / Note</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredUoms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-zinc-500">No UOM records found.</td>
                  </tr>
                ) : (
                  filteredUoms.map((u, idx) => (
                    <tr key={u.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700 dark:text-blue-400">{u.code}</td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{u.name}</td>
                      <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">{u.group}</td>
                      <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400">{u.conversionNote || '—'}</td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={u.isActive ? 'success' : 'neutral'} size="sm">{u.isActive ? 'Active' : 'Inactive'}</Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditUom(u)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 text-blue-600" title="Edit UOM"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => { setUoms((prev) => prev.filter((item) => item.id !== u.id)); notify(`UOM "${u.code}" removed.`); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-rose-50 text-rose-500" title="Delete UOM"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <Modal
          isOpen={uomModalOpen}
          onClose={() => setUomModalOpen(false)}
          title={editingUom ? `Edit UOM: ${editingUom.code}` : 'Add Unit of Measure (UOM)'}
          subtitle="Define measurement code, full name, and packaging conversion note."
          maxWidth="md"
        >
          <form onSubmit={handleSaveUom} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">UOM Code *</label>
                <input
                  required
                  value={uomForm.code}
                  onChange={(e) => setUomForm({ ...uomForm, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. STRIP"
                  maxLength={10}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Unit Name *</label>
                <input
                  required
                  value={uomForm.name}
                  onChange={(e) => setUomForm({ ...uomForm, name: e.target.value })}
                  placeholder="e.g. Blister Strip (10 Tabs)"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Group *</label>
              <select
                value={uomForm.group}
                onChange={(e) => setUomForm({ ...uomForm, group: e.target.value as UomGroupType })}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              >
                {UOM_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Conversion / Description</label>
              <input
                value={uomForm.conversionNote}
                onChange={(e) => setUomForm({ ...uomForm, conversionNote: e.target.value })}
                placeholder="e.g. 1 Box = 10 Strips = 100 Tablets"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
              />
            </div>
            <label className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={uomForm.isActive}
                onChange={(e) => setUomForm({ ...uomForm, isActive: e.target.checked })}
                className="rounded border-zinc-300 text-blue-600"
              />
              Active UOM
            </label>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setUomModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
              <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">{editingUom ? 'Update UOM' : 'Save UOM'}</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =====================================================
  // ITEM CATEGORIES & GST TAX SLABS MASTER
  // =====================================================
  const filteredCats = categories.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    return !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q);
  });

  const filteredGst = gstSlabs.filter((g) => {
    const q = searchTerm.trim().toLowerCase();
    return !q || g.label.toLowerCase().includes(q) || `${g.ratePercent}`.includes(q) || (g.hsnHint || '').toLowerCase().includes(q);
  });

  const openAddCat = () => {
    setEditingCat(null);
    setCatForm({ code: `CAT-${categories.length + 1}`, name: '', defaultGstPercent: 12, description: '', isActive: true });
    setCatModalOpen(true);
  };

  const openEditCat = (c: ItemCategoryMaster) => {
    setEditingCat(c);
    setCatForm({ code: c.code, name: c.name, defaultGstPercent: c.defaultGstPercent, description: c.description || '', isActive: c.isActive });
    setCatModalOpen(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    if (editingCat) {
      setCategories((prev) => prev.map((c) => (c.id === editingCat.id ? { ...c, ...catForm, code: catForm.code.trim().toUpperCase(), name: catForm.name.trim() } : c)));
      notify(`Category "${catForm.name.trim()}" updated.`);
    } else {
      setCategories((prev) => [
        {
          id: `cat-${Date.now()}`,
          code: catForm.code.trim().toUpperCase(),
          name: catForm.name.trim(),
          defaultGstPercent: Number(catForm.defaultGstPercent) || 0,
          description: catForm.description?.trim(),
          isActive: catForm.isActive,
          createdAt: formatDate(new Date().toISOString()),
        },
        ...prev,
      ]);
      notify(`Category "${catForm.name.trim()}" added.`);
    }
    setCatModalOpen(false);
  };

  const openAddGst = () => {
    setEditingGst(null);
    setGstForm({ label: '', ratePercent: 12, hsnHint: '', isActive: true });
    setGstModalOpen(true);
  };

  const openEditGst = (g: GstSlabMaster) => {
    setEditingGst(g);
    setGstForm({ label: g.label, ratePercent: g.ratePercent, hsnHint: g.hsnHint || '', isActive: g.isActive });
    setGstModalOpen(true);
  };

  const handleSaveGst = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Math.max(0, Number(gstForm.ratePercent) || 0);
    const label = gstForm.label.trim() || `GST ${rate}%`;
    if (editingGst) {
      setGstSlabs((prev) => prev.map((g) => (g.id === editingGst.id ? { ...g, ...gstForm, label, ratePercent: rate } : g)));
      notify(`GST slab "${label}" updated.`);
    } else {
      setGstSlabs((prev) => [
        ...prev,
        { id: `gst-${Date.now()}`, label, ratePercent: rate, hsnHint: gstForm.hsnHint?.trim(), isActive: gstForm.isActive, createdAt: formatDate(new Date().toISOString()) },
      ]);
      notify(`GST slab "${label}" added.`);
    }
    setGstModalOpen(false);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Tags className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            Categories &amp; GST Tax Master
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
            Configure procurement item categories, default GST tax slabs, and CGST / SGST auto-splits.
          </p>
        </div>
        <button
          type="button"
          onClick={catSubTab === 'categories' ? openAddCat : openAddGst}
          className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" />
          {catSubTab === 'categories' ? 'Add Category' : 'Add GST Slab'}
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setCatSubTab('categories')}
            className={`px-3.5 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 ${
              catSubTab === 'categories' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Tags className="w-3.5 h-3.5" />
            Item Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setCatSubTab('gst')}
            className={`px-3.5 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 ${
              catSubTab === 'gst' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            GST Tax Slabs ({gstSlabs.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={catSubTab === 'categories' ? 'Search category...' : 'Search GST slab or HSN...'}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
          />
        </div>
      </div>

      {catSubTab === 'categories' ? (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs min-w-[680px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-3 w-28">Code</th>
                  <th className="py-3 px-4">Category Name</th>
                  <th className="py-3 px-3 text-center w-28">Default GST</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredCats.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-zinc-500">No categories found.</td></tr>
                ) : (
                  filteredCats.map((c, idx) => (
                    <tr key={c.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono font-semibold text-blue-700 dark:text-blue-400">{c.code}</td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{c.name}</td>
                      <td className="py-3 px-3 text-center font-semibold tabular-nums">{c.defaultGstPercent}%</td>
                      <td className="py-3 px-4 text-zinc-500">{c.description || '—'}</td>
                      <td className="py-3 px-3 text-center"><Badge variant={c.isActive ? 'success' : 'neutral'} size="sm">{c.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditCat(c)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => { setCategories((prev) => prev.filter((i) => i.id !== c.id)); notify(`Category "${c.name}" removed.`); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs min-w-[680px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Tax Slab</th>
                  <th className="py-3 px-3 text-right">GST %</th>
                  <th className="py-3 px-3 text-right">CGST %</th>
                  <th className="py-3 px-3 text-right">SGST %</th>
                  <th className="py-3 px-4">HSN / Applicability</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredGst.length === 0 ? (
                  <tr><td colSpan={8} className="py-10 text-center text-zinc-500">No GST slabs found.</td></tr>
                ) : (
                  filteredGst.map((g, idx) => (
                    <tr key={g.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">{g.label}</td>
                      <td className="py-3 px-3 text-right font-bold text-blue-700 dark:text-blue-400 tabular-nums">{g.ratePercent}%</td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300">{g.ratePercent / 2}%</td>
                      <td className="py-3 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300">{g.ratePercent / 2}%</td>
                      <td className="py-3 px-4 text-zinc-500">{g.hsnHint || '—'}</td>
                      <td className="py-3 px-3 text-center"><Badge variant={g.isActive ? 'success' : 'neutral'} size="sm">{g.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditGst(g)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => { setGstSlabs((prev) => prev.filter((i) => i.id !== g.id)); notify(`GST slab "${g.label}" removed.`); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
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

      {/* Category Modal */}
      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `Edit Category: ${editingCat.name}` : 'Add Item Category'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveCat} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Code *</label>
              <input required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono uppercase" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Category Name *</label>
              <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Default GST (%)</label>
            <select value={catForm.defaultGstPercent} onChange={(e) => setCatForm({ ...catForm, defaultGstPercent: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
              {gstSlabs.map((g) => (
                <option key={g.id} value={g.ratePercent}>{g.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Description</label>
            <textarea rows={2} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
          </div>
          <label className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            <input type="checkbox" checked={catForm.isActive} onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })} className="rounded border-zinc-300 text-blue-600" />
            Active Category
          </label>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setCatModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
            <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">{editingCat ? 'Update' : 'Save Category'}</button>
          </div>
        </form>
      </Modal>

      {/* GST Slab Modal */}
      <Modal
        isOpen={gstModalOpen}
        onClose={() => setGstModalOpen(false)}
        title={editingGst ? `Edit GST Slab: ${editingGst.label}` : 'Add GST Tax Slab'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveGst} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Slab Label *</label>
              <input required value={gstForm.label} onChange={(e) => setGstForm({ ...gstForm, label: e.target.value })} placeholder="e.g. GST 12%" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Rate (%) *</label>
              <input type="number" min={0} max={100} step="0.5" required value={gstForm.ratePercent} onChange={(e) => setGstForm({ ...gstForm, ratePercent: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums" />
            </div>
          </div>
          <p className="text-[11px] text-zinc-500">Auto-split: CGST <strong>{gstForm.ratePercent / 2}%</strong> + SGST <strong>{gstForm.ratePercent / 2}%</strong></p>
          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">HSN / Applicability Note</label>
            <input value={gstForm.hsnHint} onChange={(e) => setGstForm({ ...gstForm, hsnHint: e.target.value })} placeholder="e.g. HSN 3004 — Standard pharma" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
          </div>
          <label className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            <input type="checkbox" checked={gstForm.isActive} onChange={(e) => setGstForm({ ...gstForm, isActive: e.target.checked })} className="rounded border-zinc-300 text-blue-600" />
            Active Tax Slab
          </label>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => setGstModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
            <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">{editingGst ? 'Update' : 'Save Slab'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
