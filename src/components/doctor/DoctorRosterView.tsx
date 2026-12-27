import React, { useEffect, useMemo, useState } from 'react';
import {
  Stethoscope,
  CalendarClock,
  BedDouble,
  IndianRupee,
  PlusCircle,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  X,
  Clock,
  HeartPulse,
  Printer,
  ClipboardList,
  Activity,
  Users,
  Wallet,
  Pill,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { PrescriptionItem } from '../../types/hospital';
import { formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';
import { printDocumentContent } from '../../lib/print';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';

export type DoctorRosterSection = 'duty' | 'rounds' | 'salary';

interface DoctorRosterViewProps {
  section: DoctorRosterSection;
}

export type DutyShift = 'Morning (08 AM - 02 PM)' | 'Afternoon (02 PM - 08 PM)' | 'Night (08 PM - 08 AM)' | 'Full Day / 24h On-Call';
export type DutyType =
  | 'OPD Duty'
  | 'Ward Duty'
  | 'ICU Duty'
  | 'Emergency / Casualty'
  | 'Ward Nursing'
  | 'ICU Nursing'
  | 'OT Assistance'
  | 'Emergency Triage'
  | 'On-Call';
export type DutyStatus = 'scheduled' | 'on_duty' | 'completed' | 'relieved';

export interface DutyDoctorAllocation {
  id: string;
  doctorId: string;
  doctorName: string;
  staffRole?: 'doctor' | 'nurse';
  department: string;
  wardId?: string;
  wardName: string;
  dutyDate: string; // YYYY-MM-DD
  shift: DutyShift;
  dutyType: DutyType;
  status: DutyStatus;
  notes?: string;
  createdAt: string;
}

export type RoundCondition = 'Stable' | 'Improving' | 'Under Observation' | 'Critical' | 'Ready for Discharge';
export type RoundType = 'Morning Round' | 'Evening Round' | 'Emergency Call' | 'Specialist Consult' | 'Pre-Discharge Check';

export interface AdmittedRoomVisit {
  id: string;
  bedId: string;
  bedNumber: string;
  wardName: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:mm
  visitType: RoundType;
  visitFee: number;
  bp: string;
  pulse: string;
  temp: string;
  spo2: string;
  condition: RoundCondition;
  clinicalNotes: string;
  treatmentAdvice: string;
  nextRoundTime?: string;
  prescribedItems?: PrescriptionItem[];
  sentToPharmacy?: boolean;
  createdAt: string;
}

export type DoctorSalaryStatus = 'pending' | 'approved' | 'paid';

export interface DoctorSalaryRecord {
  id: string;
  month: number; // 1-12
  year: number;
  doctorId: string;
  doctorName: string;
  department: string;
  fixedSalary: number;
  opdIncentive: number;
  ipdVisitBonusOverride?: number;
  deductionsTds: number;
  paymentMode: 'Bank Transfer / NEFT' | 'Cheque' | 'Cash';
  status: DoctorSalaryStatus;
  paidAt?: string;
  remarks?: string;
}

const DUTY_KEY = 'hosperp_duty_allocations_v1';
const ROUNDS_KEY = 'hosperp_room_visits_v1';
const DOC_SALARY_KEY = 'hosperp_doctor_salaries_v1';

const SHIFTS: DutyShift[] = [
  'Morning (08 AM - 02 PM)',
  'Afternoon (02 PM - 08 PM)',
  'Night (08 PM - 08 AM)',
  'Full Day / 24h On-Call',
];

const DUTY_TYPES: DutyType[] = [
  'OPD Duty',
  'Ward Duty',
  'ICU Duty',
  'Emergency / Casualty',
  'Ward Nursing',
  'ICU Nursing',
  'OT Assistance',
  'Emergency Triage',
  'On-Call',
];
const ROUND_TYPES: RoundType[] = ['Morning Round', 'Evening Round', 'Emergency Call', 'Specialist Consult', 'Pre-Discharge Check'];
const CONDITIONS: RoundCondition[] = ['Stable', 'Improving', 'Under Observation', 'Critical', 'Ready for Discharge'];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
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

const isoToday = () => new Date().toISOString().slice(0, 10);
const currentTimeHHMM = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

export const DoctorRosterView: React.FC<DoctorRosterViewProps> = ({ section }) => {
  const { staff, wards, beds, patients, pharmacyItems, addPrescription, addTransaction, hospitalProfile } = useHospital();
  const { currentUser } = useAuth();

  const doctors = useMemo(() => {
    const list = staff.filter((s) => s.role === 'doctor');
    return list.length > 0 ? list : staff.slice(0, 2);
  }, [staff]);

  const nurses = useMemo(() => staff.filter((s) => s.role === 'nurse'), [staff]);

  const rosterStaff = useMemo(() => {
    const list = staff.filter((s) => s.role === 'doctor' || s.role === 'nurse');
    return list.length > 0 ? list : staff;
  }, [staff]);

  const occupiedBeds = useMemo(() => beds.filter((b) => b.status === 'occupied' && b.currentPatientName), [beds]);

  const getDoctorDisplayName = (s: { firstName: string; lastName: string }) => {
    const full = `${s.firstName} ${s.lastName}`.trim();
    return full.startsWith('Dr.') ? full : `Dr. ${full}`;
  };

  const getStaffRosterDisplayName = (s: { firstName: string; lastName: string; role: string }) => {
    if (s.role === 'doctor') return getDoctorDisplayName(s);
    return `${s.firstName} ${s.lastName}`.trim();
  };

  // Seed defaults dynamically from real doctors & nurses
  const [allocations, setAllocations] = useState<DutyDoctorAllocation[]>(() => {
    const docSeeds: DutyDoctorAllocation[] = doctors.slice(0, 2).map((doc, idx) => ({
      id: `duty-seed-${idx + 1}`,
      doctorId: doc.id,
      doctorName: getDoctorDisplayName(doc),
      staffRole: 'doctor',
      department: doc.departmentName || doc.specialization || 'General',
      wardId: wards[idx]?.id,
      wardName: wards[idx]?.name || (idx === 0 ? 'ICU Critical Care' : 'Emergency & Casualty'),
      dutyDate: isoToday(),
      shift: idx === 0 ? 'Morning (08 AM - 02 PM)' : 'Afternoon (02 PM - 08 PM)',
      dutyType: idx === 0 ? 'ICU Duty' : 'Emergency / Casualty',
      status: idx === 0 ? 'on_duty' : 'scheduled',
      notes: idx === 0 ? 'Primary ICU & CCU round responsibility' : 'Emergency triage & night handover',
      createdAt: formatDate(new Date().toISOString()),
    }));
    const nurseSeeds: DutyDoctorAllocation[] = nurses.slice(0, 1).map((n) => ({
      id: 'duty-seed-nurse-1',
      doctorId: n.id,
      doctorName: `${n.firstName} ${n.lastName}`.trim(),
      staffRole: 'nurse',
      department: n.departmentName || 'Nursing',
      wardId: wards[0]?.id,
      wardName: wards[0]?.name || 'ICU Critical Care',
      dutyDate: isoToday(),
      shift: 'Morning (08 AM - 02 PM)',
      dutyType: 'ICU Nursing',
      status: 'on_duty',
      notes: 'Medication chart & vitals monitoring',
      createdAt: formatDate(new Date().toISOString()),
    }));
    return loadLocal(DUTY_KEY, [...docSeeds, ...nurseSeeds]);
  });

  const [visits, setVisits] = useState<AdmittedRoomVisit[]>(() => {
    const fallback: AdmittedRoomVisit[] = occupiedBeds.slice(0, 2).map((bed, idx) => {
      const doc = doctors[idx % doctors.length];
      return {
        id: `visit-seed-${idx + 1}`,
        bedId: bed.id,
        bedNumber: bed.bedNumber,
        wardName: bed.wardName,
        patientId: bed.currentPatientId || `pat-${idx}`,
        patientName: bed.currentPatientName || 'Inpatient',
        doctorId: doc?.id || 'doc-1',
        doctorName: doc ? getDoctorDisplayName(doc) : 'Dr. Rajesh Sharma',
        visitDate: isoToday(),
        visitTime: idx === 0 ? '09:30' : '11:15',
        visitType: 'Morning Round',
        visitFee: 800,
        bp: '122/78',
        pulse: '78',
        temp: '98.4',
        spo2: '98',
        condition: idx === 0 ? 'Stable' : 'Under Observation',
        clinicalNotes: 'Patient resting comfortably. Vitals reviewed and stable on current regimen.',
        treatmentAdvice: 'Continue IV fluids & prescribed antibiotics. Review CBC tomorrow morning.',
        nextRoundTime: '06:00 PM',
        createdAt: formatDate(new Date().toISOString()),
      };
    });
    return loadLocal(ROUNDS_KEY, fallback);
  });

  const [salaryRecords, setSalaryRecords] = useState<DoctorSalaryRecord[]>(() =>
    loadLocal(DOC_SALARY_KEY, [])
  );

  useEffect(() => {
    try { localStorage.setItem(DUTY_KEY, JSON.stringify(allocations)); } catch (e) { console.error(e); }
  }, [allocations]);
  useEffect(() => {
    try { localStorage.setItem(ROUNDS_KEY, JSON.stringify(visits)); } catch (e) { console.error(e); }
  }, [visits]);
  useEffect(() => {
    try { localStorage.setItem(DOC_SALARY_KEY, JSON.stringify(salaryRecords)); } catch (e) { console.error(e); }
  }, [salaryRecords]);

  const [toast, setToast] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [shiftFilter, setShiftFilter] = useState<string>('all');
  const [dutyRoleFilter, setDutyRoleFilter] = useState<'all' | 'doctor' | 'nurse'>('all');
  const [roundsSubTab, setRoundsSubTab] = useState<'rooms' | 'logs'>('rooms');

  // Salary Month & Year
  const now = new Date();
  const [salMonth, setSalMonth] = useState(now.getMonth() + 1);
  const [salYear, setSalYear] = useState(now.getFullYear());

  useEffect(() => {
    setSearchTerm('');
  }, [section, roundsSubTab]);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  // =========================================================
  // 1. DUTY DOCTOR ALLOCATION STATE & HANDLERS
  // =========================================================
  const [dutyModalOpen, setDutyModalOpen] = useState(false);
  const [editingDuty, setEditingDuty] = useState<DutyDoctorAllocation | null>(null);
  const [dutyForm, setDutyForm] = useState({
    doctorId: '',
    wardName: '',
    dutyDate: isoToday(),
    shift: 'Morning (08 AM - 02 PM)' as DutyShift,
    dutyType: 'Ward Duty' as DutyType,
    status: 'scheduled' as DutyStatus,
    notes: '',
  });

  const openAddDuty = () => {
    setEditingDuty(null);
    setDutyForm({
      doctorId: doctors[0]?.id || '',
      wardName: wards[0]?.name || 'General Ward',
      dutyDate: isoToday(),
      shift: 'Morning (08 AM - 02 PM)',
      dutyType: 'Ward Duty',
      status: 'scheduled',
      notes: '',
    });
    setDutyModalOpen(true);
  };

  const openEditDuty = (d: DutyDoctorAllocation) => {
    setEditingDuty(d);
    setDutyForm({
      doctorId: d.doctorId,
      wardName: d.wardName,
      dutyDate: d.dutyDate,
      shift: d.shift,
      dutyType: d.dutyType,
      status: d.status,
      notes: d.notes || '',
    });
    setDutyModalOpen(true);
  };

  const handleSaveDuty = (e: React.FormEvent) => {
    e.preventDefault();
    const member = rosterStaff.find((d) => d.id === dutyForm.doctorId);
    if (!member) return;
    const wardObj = wards.find((w) => w.name === dutyForm.wardName);
    const memberRole: 'doctor' | 'nurse' = member.role === 'nurse' ? 'nurse' : 'doctor';
    const payload = {
      doctorId: member.id,
      doctorName: getStaffRosterDisplayName(member),
      staffRole: memberRole,
      department: member.departmentName || member.specialization || (memberRole === 'nurse' ? 'Nursing' : 'General'),
      wardId: wardObj?.id,
      wardName: dutyForm.wardName || 'OPD',
      dutyDate: dutyForm.dutyDate,
      shift: dutyForm.shift,
      dutyType: dutyForm.dutyType,
      status: dutyForm.status,
      notes: dutyForm.notes.trim(),
    };
    if (editingDuty) {
      setAllocations((prev) => prev.map((a) => (a.id === editingDuty.id ? { ...a, ...payload } : a)));
      flashToast(`Duty roster updated for ${payload.doctorName}.`);
    } else {
      setAllocations((prev) => [
        { id: `duty-${Date.now()}`, ...payload, createdAt: formatDate(new Date().toISOString()) },
        ...prev,
      ]);
      flashToast(`${payload.doctorName} (${memberRole === 'nurse' ? 'Staff Nurse' : 'Doctor'}) allocated to ${payload.wardName}.`);
    }
    setDutyModalOpen(false);
  };

  // =========================================================
  // 2. ADMITTED ROOM VISITING STATE & HANDLERS
  // =========================================================
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<AdmittedRoomVisit | null>(null);
  const [printVisit, setPrintVisit] = useState<AdmittedRoomVisit | null>(null);
  const [visitForm, setVisitForm] = useState({
    bedId: '',
    doctorId: '',
    visitDate: isoToday(),
    visitTime: currentTimeHHMM(),
    visitType: 'Morning Round' as RoundType,
    visitFee: '800',
    bp: '120/80',
    pulse: '76',
    temp: '98.4',
    spo2: '98',
    condition: 'Stable' as RoundCondition,
    clinicalNotes: '',
    treatmentAdvice: '',
    nextRoundTime: '',
  });
  const [visitMeds, setVisitMeds] = useState<PrescriptionItem[]>([]);
  const [sendToPharmacy, setSendToPharmacy] = useState(true);
  const [includeVisitFeeInBill, setIncludeVisitFeeInBill] = useState(false);
  const [draftMedId, setDraftMedId] = useState('');
  const [draftDosage, setDraftDosage] = useState('1 tab');
  const [draftFreq, setDraftFreq] = useState('1-0-1');
  const [draftMeal, setDraftMeal] = useState('After Food');
  const [draftDays, setDraftDays] = useState('3');
  const [draftQty, setDraftQty] = useState('6');

  const handleAddVisitMed = () => {
    const item = pharmacyItems.find((p) => p.id === draftMedId);
    if (!item) return;
    const qty = Math.max(1, Number(draftQty) || 1);
    const days = Math.max(1, Number(draftDays) || 1);
    setVisitMeds((prev) => [
      ...prev,
      {
        pharmacyItemId: item.id,
        medicineName: item.name,
        dosage: draftDosage.trim() || '1 tab',
        frequency: draftFreq,
        mealTiming: draftMeal,
        durationDays: days,
        quantity: qty,
        instructions: `${draftFreq} · ${draftMeal}`,
      },
    ]);
    setSendToPharmacy(true);
    setDraftMedId('');
  };

  const estimatedRxTotal = useMemo(() => {
    return visitMeds.reduce((sum, m) => {
      const p = pharmacyItems.find((i) => i.id === m.pharmacyItemId);
      return sum + (p ? p.unitPrice * m.quantity : 0);
    }, 0);
  }, [visitMeds, pharmacyItems]);

  const openAddVisit = (bedId?: string) => {
    setEditingVisit(null);
    const defaultBed = bedId || occupiedBeds[0]?.id || '';
    setVisitForm({
      bedId: defaultBed,
      doctorId: doctors[0]?.id || '',
      visitDate: isoToday(),
      visitTime: currentTimeHHMM(),
      visitType: 'Morning Round',
      visitFee: '800',
      bp: '120/80',
      pulse: '76',
      temp: '98.4',
      spo2: '98',
      condition: 'Stable',
      clinicalNotes: '',
      treatmentAdvice: '',
      nextRoundTime: '',
    });
    setVisitMeds([]);
    setSendToPharmacy(true);
    setIncludeVisitFeeInBill(false);
    setDraftMedId('');
    setVisitModalOpen(true);
  };

  const openEditVisit = (v: AdmittedRoomVisit) => {
    setEditingVisit(v);
    setVisitForm({
      bedId: v.bedId,
      doctorId: v.doctorId,
      visitDate: v.visitDate,
      visitTime: v.visitTime,
      visitType: v.visitType,
      visitFee: String(v.visitFee),
      bp: v.bp,
      pulse: v.pulse,
      temp: v.temp,
      spo2: v.spo2,
      condition: v.condition,
      clinicalNotes: v.clinicalNotes,
      treatmentAdvice: v.treatmentAdvice,
      nextRoundTime: v.nextRoundTime || '',
    });
    setVisitMeds(v.prescribedItems || []);
    setSendToPharmacy(!v.sentToPharmacy);
    setIncludeVisitFeeInBill(false);
    setDraftMedId('');
    setVisitModalOpen(true);
  };

  const handleSaveVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const doc = doctors.find((d) => d.id === visitForm.doctorId);
    const bed = beds.find((b) => b.id === visitForm.bedId);
    if (!doc || (!bed && !editingVisit)) return;

    const shouldSendRx = visitMeds.length > 0 && sendToPharmacy;
    const payload = {
      bedId: bed?.id || editingVisit!.bedId,
      bedNumber: bed?.bedNumber || editingVisit!.bedNumber,
      wardName: bed?.wardName || editingVisit!.wardName,
      patientId: bed?.currentPatientId || editingVisit!.patientId,
      patientName: bed?.currentPatientName || editingVisit!.patientName,
      doctorId: doc.id,
      doctorName: getDoctorDisplayName(doc),
      visitDate: visitForm.visitDate,
      visitTime: visitForm.visitTime,
      visitType: visitForm.visitType,
      visitFee: Math.max(0, Number(visitForm.visitFee) || 0),
      bp: visitForm.bp.trim(),
      pulse: visitForm.pulse.trim(),
      temp: visitForm.temp.trim(),
      spo2: visitForm.spo2.trim(),
      condition: visitForm.condition,
      clinicalNotes: visitForm.clinicalNotes.trim(),
      treatmentAdvice: visitForm.treatmentAdvice.trim(),
      nextRoundTime: visitForm.nextRoundTime.trim(),
      prescribedItems: visitMeds,
      sentToPharmacy: editingVisit?.sentToPharmacy || shouldSendRx,
    };

    if (shouldSendRx) {
      const patObj = patients.find((p) => p.id === payload.patientId);
      const feeCharge = includeVisitFeeInBill ? payload.visitFee : 0;
      addPrescription({
        patientId: payload.patientId,
        patientName: payload.patientName,
        patientMrn: patObj?.mrn || `IPD-${payload.bedNumber}`,
        doctorId: payload.doctorId,
        doctorName: payload.doctorName,
        date: formatDate(new Date().toISOString()),
        diagnosis: `IPD Round · Bed ${payload.bedNumber} (${payload.wardName}) — ${payload.condition}`,
        items: visitMeds,
        serviceFees: feeCharge > 0 ? { consultation: feeCharge } : undefined,
        isDispensed: false,
        totalAmount: estimatedRxTotal + feeCharge,
      });
    }

    if (editingVisit) {
      setVisits((prev) => prev.map((v) => (v.id === editingVisit.id ? { ...v, ...payload } : v)));
      flashToast(
        shouldSendRx
          ? `Visit updated & ${visitMeds.length} medicine(s) sent to Pharmacy Billing.`
          : `Room visit updated for ${payload.patientName} (Bed ${payload.bedNumber}).`
      );
    } else {
      setVisits((prev) => [
        { id: `visit-${Date.now()}`, ...payload, createdAt: formatDate(new Date().toISOString()) },
        ...prev,
      ]);
      flashToast(
        shouldSendRx
          ? `Visit saved & ${visitMeds.length} medicine(s) sent to Pharmacy Prescriptions Desk for billing.`
          : `Visit recorded for ${payload.patientName} by ${payload.doctorName} (${formatCurrency(payload.visitFee)}).`
      );
    }
    setVisitModalOpen(false);
  };

  // =========================================================
  // 3. DOCTOR SALARY & PAYOUTS STATE & COMPUTATIONS
  // =========================================================
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<{
    doctorId: string;
    doctorName: string;
    department: string;
    fixedSalary: number;
    autoVisitCount: number;
    autoVisitFees: number;
    opdIncentive: number;
    deductionsTds: number;
    paymentMode: DoctorSalaryRecord['paymentMode'];
    status: DoctorSalaryStatus;
    remarks: string;
  } | null>(null);
  const [printSlip, setPrintSlip] = useState<{
    doctorName: string;
    department: string;
    month: number;
    year: number;
    fixedSalary: number;
    visitCount: number;
    visitFees: number;
    opdIncentive: number;
    deductionsTds: number;
    netPayable: number;
    status: DoctorSalaryStatus;
    paymentMode: string;
    paidAt?: string;
    remarks?: string;
  } | null>(null);

  const monthlyDoctorSalaries = useMemo(() => {
    const monthPrefix = `${salYear}-${String(salMonth).padStart(2, '0')}`;
    return doctors.map((doc) => {
      const docName = getDoctorDisplayName(doc);
      const docVisits = visits.filter(
        (v) => v.doctorId === doc.id && v.visitDate.startsWith(monthPrefix)
      );
      const autoVisitFees = docVisits.reduce((s, v) => s + (Number(v.visitFee) || 0), 0);
      const existing = salaryRecords.find(
        (r) => r.doctorId === doc.id && r.month === salMonth && r.year === salYear
      );
      const fixedSalary = existing ? existing.fixedSalary : doc.basicSalary || 0;
      const opdIncentive = existing ? existing.opdIncentive : 0;
      const visitFees = existing?.ipdVisitBonusOverride !== undefined ? existing.ipdVisitBonusOverride : autoVisitFees;
      const deductionsTds = existing ? existing.deductionsTds : Math.round((fixedSalary + visitFees) * 0.1);
      const gross = fixedSalary + visitFees + opdIncentive;
      const netPayable = Math.max(0, gross - deductionsTds);
      return {
        doctorId: doc.id,
        doctorName: docName,
        department: doc.departmentName || doc.specialization || 'Clinical',
        fixedSalary,
        autoVisitCount: docVisits.length,
        autoVisitFees,
        visitFees,
        opdIncentive,
        deductionsTds,
        gross,
        netPayable,
        paymentMode: existing?.paymentMode || 'Bank Transfer / NEFT',
        status: existing?.status || 'pending',
        paidAt: existing?.paidAt,
        remarks: existing?.remarks || '',
      };
    });
  }, [doctors, visits, salaryRecords, salMonth, salYear]);

  const handleSaveDoctorSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSalary) return;
    const id = `dsal-${editingSalary.doctorId}-${salYear}-${salMonth}`;
    const existing = salaryRecords.find((r) => r.id === id);
    const updated: DoctorSalaryRecord = {
      id,
      month: salMonth,
      year: salYear,
      doctorId: editingSalary.doctorId,
      doctorName: editingSalary.doctorName,
      department: editingSalary.department,
      fixedSalary: Math.max(0, Number(editingSalary.fixedSalary) || 0),
      opdIncentive: Math.max(0, Number(editingSalary.opdIncentive) || 0),
      deductionsTds: Math.max(0, Number(editingSalary.deductionsTds) || 0),
      paymentMode: editingSalary.paymentMode,
      status: editingSalary.status,
      paidAt: editingSalary.status === 'paid' ? existing?.paidAt || formatDate(new Date().toISOString()) : undefined,
      remarks: editingSalary.remarks.trim(),
    };
    setSalaryRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [updated, ...prev];
    });
    if (updated.status === 'paid' && existing?.status !== 'paid') {
      const net = Math.max(0, updated.fixedSalary + editingSalary.autoVisitFees + updated.opdIncentive - updated.deductionsTds);
      addTransaction({
        ref: `DSAL-${salYear}${String(salMonth).padStart(2, '0')}-${updated.doctorId.slice(-3)}`,
        date: formatDate(new Date().toISOString()),
        type: 'expense',
        category: 'Doctor Salary & Consultation',
        amount: net,
        description: `Doctor Salary (${MONTHS[salMonth - 1]} ${salYear}) — ${updated.doctorName}`,
        paymentChannel: updated.paymentMode,
      });
    }
    setSalaryModalOpen(false);
    flashToast(`Salary updated for ${editingSalary.doctorName} (${MONTHS[salMonth - 1]} ${salYear}).`);
  };

  const handleMarkSalaryPaid = (row: (typeof monthlyDoctorSalaries)[number]) => {
    const id = `dsal-${row.doctorId}-${salYear}-${salMonth}`;
    const updated: DoctorSalaryRecord = {
      id,
      month: salMonth,
      year: salYear,
      doctorId: row.doctorId,
      doctorName: row.doctorName,
      department: row.department,
      fixedSalary: row.fixedSalary,
      opdIncentive: row.opdIncentive,
      deductionsTds: row.deductionsTds,
      paymentMode: row.paymentMode,
      status: 'paid',
      paidAt: formatDate(new Date().toISOString()),
      remarks: row.remarks,
    };
    setSalaryRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [updated, ...prev];
    });
    addTransaction({
      ref: `DSAL-${salYear}${String(salMonth).padStart(2, '0')}-${row.doctorId.slice(-3)}`,
      date: formatDate(new Date().toISOString()),
      type: 'expense',
      category: 'Doctor Salary & Consultation',
      amount: row.netPayable,
      description: `Doctor Salary Paid (${MONTHS[salMonth - 1]} ${salYear}) — ${row.doctorName}`,
      paymentChannel: row.paymentMode,
    });
    flashToast(`${row.doctorName} marked Paid (${formatCurrency(row.netPayable)}). Posted to GL.`);
  };

  const conditionBadgeVariant = (c: RoundCondition) =>
    c === 'Stable' || c === 'Improving' || c === 'Ready for Discharge'
      ? 'success'
      : c === 'Critical'
      ? 'danger'
      : 'warning';

  // =========================================================
  // RENDER: 1. DUTY DOCTOR ALLOCATION
  // =========================================================
  if (section === 'duty') {
    const q = searchTerm.trim().toLowerCase();
    const filtered = allocations
      .filter((a) => dutyRoleFilter === 'all' || (a.staffRole || 'doctor') === dutyRoleFilter)
      .filter((a) => shiftFilter === 'all' || a.status === shiftFilter)
      .filter(
        (a) =>
          !q ||
          a.doctorName.toLowerCase().includes(q) ||
          a.wardName.toLowerCase().includes(q) ||
          a.dutyType.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q)
      );
    const wardOptions = Array.from(new Set([...wards.map((w) => w.name), 'OPD Block', 'Emergency & Casualty', 'Operation Theatre']));
    const doctorDuties = allocations.filter((a) => (a.staffRole || 'doctor') === 'doctor').length;
    const nurseDuties = allocations.filter((a) => a.staffRole === 'nurse').length;

    return (
      <div className="space-y-4 sm:space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              Duty Roster Allocation (Doctors &amp; Staff Nurses)
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Assign doctors and staff nurses to OPD, ICU, Emergency, OT, and IPD wards shift-wise with live handover status.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddDuty}
            className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Allocate Duty Staff
          </button>
        </div>

        {toast && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{toast}</span>
            <button type="button" onClick={() => setToast(null)}><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Doctor Duties" value={doctorDuties} subtitle={`${allocations.filter((a) => (a.staffRole || 'doctor') === 'doctor' && a.status === 'on_duty').length} on duty now`} icon={Stethoscope} color="blue" />
          <StatCard title="Nurse Duties" value={nurseDuties} subtitle={`${allocations.filter((a) => a.staffRole === 'nurse' && a.status === 'on_duty').length} on duty now`} icon={Users} color="emerald" />
          <StatCard title="Night / On-Call" value={allocations.filter((a) => a.shift.includes('Night') || a.shift.includes('24h')).length} subtitle="24x7 emergency cover" icon={Clock} color="amber" />
          <StatCard title="Units Covered" value={new Set(allocations.map((a) => a.wardName)).size} subtitle="Wards & departments" icon={BedDouble} color="indigo" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search doctor, nurse, ward..."
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs"
              />
            </div>
            <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs">
              {([
                { id: 'all' as const, label: 'All' },
                { id: 'doctor' as const, label: 'Doctors' },
                { id: 'nurse' as const, label: 'Staff Nurses' },
              ]).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDutyRoleFilter(r.id)}
                  className={`px-3 py-1 rounded-md font-medium whitespace-nowrap ${
                    dutyRoleFilter === r.id ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <div className="w-full lg:w-auto overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 rounded-lg text-xs whitespace-nowrap">
              {(['all', 'scheduled', 'on_duty', 'completed', 'relieved'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShiftFilter(s)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize shrink-0 ${
                    shiftFilter === s ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {s.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {filtered.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-500">No duty allocations found.</div>
            ) : (
              filtered.map((a, idx) => (
                <div key={a.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-zinc-400">#{idx + 1}</span>
                        <Badge variant={a.staffRole === 'nurse' ? 'success' : 'info'} size="sm">
                          {a.staffRole === 'nurse' ? 'Staff Nurse' : 'Doctor'}
                        </Badge>
                        <Badge variant={a.status === 'on_duty' ? 'success' : a.status === 'scheduled' ? 'info' : 'neutral'} size="sm">
                          {a.status.replace('_', ' ')}
                        </Badge>
                        <span className="text-[11px] text-zinc-500 tabular-nums">{formatDate(a.dutyDate)}</span>
                      </div>
                      <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-1">{a.doctorName}</p>
                      <p className="text-[11px] text-zinc-500">{a.wardName} · {a.dutyType}</p>
                      <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium mt-0.5">{a.shift}</p>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => openEditDuty(a)} className="p-2 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => { setAllocations((prev) => prev.filter((x) => x.id !== a.id)); flashToast('Allocation removed.'); }} className="p-2 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  {a.notes && <p className="text-[11px] italic text-zinc-500">{a.notes}</p>}
                </div>
              ))
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs min-w-[920px] border-collapse">
              <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                  <th className="py-3 px-3 w-12 text-center">S.No</th>
                  <th className="py-3 px-4">Doctor / Staff Nurse</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Ward / Unit</th>
                  <th className="py-3 px-3">Duty Type</th>
                  <th className="py-3 px-3">Shift</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr><td colSpan={8} className="py-12 text-center text-zinc-500">No duty allocations found.</td></tr>
                ) : (
                  filtered.map((a, idx) => (
                    <tr key={a.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-zinc-900 dark:text-white">{a.doctorName}</p>
                          <Badge variant={a.staffRole === 'nurse' ? 'success' : 'info'} size="sm">
                            {a.staffRole === 'nurse' ? 'Nurse' : 'Doctor'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-zinc-500">{a.department}</p>
                      </td>
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">{formatDate(a.dutyDate)}</td>
                      <td className="py-3 px-3 font-medium">{a.wardName}</td>
                      <td className="py-3 px-3">{a.dutyType}</td>
                      <td className="py-3 px-3 text-blue-700 dark:text-blue-400 font-medium whitespace-nowrap">{a.shift}</td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={a.status === 'on_duty' ? 'success' : a.status === 'scheduled' ? 'info' : 'neutral'} size="sm">
                          {a.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditDuty(a)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600" title="Edit"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => { setAllocations((prev) => prev.filter((x) => x.id !== a.id)); flashToast('Allocation removed.'); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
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
          isOpen={dutyModalOpen}
          onClose={() => setDutyModalOpen(false)}
          title={editingDuty ? 'Update Duty Roster Allocation' : 'Allocate Duty Doctor / Staff Nurse'}
          subtitle="Assign doctor or staff nurse shift, ward/unit, duty type, and handover status."
          maxWidth="lg"
        >
          <form onSubmit={handleSaveDuty} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Doctor / Staff Nurse *</label>
                <SearchableSelect
                  value={dutyForm.doctorId}
                  onChange={(id) => {
                    const picked = rosterStaff.find((s) => s.id === id);
                    setDutyForm({
                      ...dutyForm,
                      doctorId: id,
                      dutyType: picked?.role === 'nurse' ? 'Ward Nursing' : dutyForm.dutyType,
                    });
                  }}
                  placeholder="Select doctor or staff nurse..."
                  searchPlaceholder="Search name, role or department..."
                  buttonClassName="py-2 text-xs"
                  options={rosterStaff.map((s) => ({
                    value: s.id,
                    label: `${getStaffRosterDisplayName(s)} (${s.role === 'nurse' ? 'Staff Nurse' : 'Doctor'})`,
                    sublabel: s.departmentName || s.specialization || s.designation,
                  }))}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Duty Date *</label>
                <input type="date" required value={dutyForm.dutyDate} onChange={(e) => setDutyForm({ ...dutyForm, dutyDate: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Ward / Unit *</label>
                <select value={dutyForm.wardName} onChange={(e) => setDutyForm({ ...dutyForm, wardName: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  {wardOptions.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Shift *</label>
                <select value={dutyForm.shift} onChange={(e) => setDutyForm({ ...dutyForm, shift: e.target.value as DutyShift })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  {SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Duty Type *</label>
                <select value={dutyForm.dutyType} onChange={(e) => setDutyForm({ ...dutyForm, dutyType: e.target.value as DutyType })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  {DUTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Status *</label>
                <select value={dutyForm.status} onChange={(e) => setDutyForm({ ...dutyForm, status: e.target.value as DutyStatus })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  <option value="scheduled">Scheduled</option>
                  <option value="on_duty">On Duty</option>
                  <option value="completed">Completed</option>
                  <option value="relieved">Relieved</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Handover Notes</label>
                <textarea rows={2} value={dutyForm.notes} onChange={(e) => setDutyForm({ ...dutyForm, notes: e.target.value })} placeholder="Special instructions / ward notes..." className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setDutyModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
              <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">{editingDuty ? 'Update Duty' : 'Save Allocation'}</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================
  // RENDER: 2. ADMITTED ROOM VISITING (IPD ROUNDS & UPDATES)
  // =========================================================
  if (section === 'rounds') {
    const q = searchTerm.trim().toLowerCase();
    const filteredVisits = visits.filter(
      (v) =>
        !q ||
        v.patientName.toLowerCase().includes(q) ||
        v.doctorName.toLowerCase().includes(q) ||
        v.bedNumber.toLowerCase().includes(q) ||
        v.wardName.toLowerCase().includes(q)
    );
    const totalVisitFees = visits.reduce((s, v) => s + (Number(v.visitFee) || 0), 0);

    return (
      <div className="space-y-4 sm:space-y-5 font-sans">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              Admitted Room Visits (IPD Rounds)
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Record and update doctor visits for admitted patients, vitals, progress notes, and round fees (synced to Doctor Salary).
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddVisit()}
            className="w-full sm:w-auto shrink-0 px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Record Room Visit
          </button>
        </div>

        {toast && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{toast}</span>
            <button type="button" onClick={() => setToast(null)}><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCard title="Admitted Rooms" value={occupiedBeds.length} subtitle="Currently occupied beds" icon={BedDouble} color="blue" />
          <StatCard title="Total Visits Logged" value={visits.length} subtitle="Doctor round entries" icon={ClipboardList} color="indigo" />
          <StatCard title="Critical Patients" value={visits.filter((v) => v.condition === 'Critical').length} subtitle="Immediate review needed" icon={Activity} color="rose" />
          <StatCard title="Total Visit Fees" value={formatCurrency(totalVisitFees)} subtitle="Feeds Doctor Salary" icon={IndianRupee} color="emerald" />
        </div>

        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs">
            <button type="button" onClick={() => setRoundsSubTab('rooms')} className={`px-3.5 py-1.5 rounded-md font-medium ${roundsSubTab === 'rooms' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'}`}>
              Occupied Rooms ({occupiedBeds.length})
            </button>
            <button type="button" onClick={() => setRoundsSubTab('logs')} className={`px-3.5 py-1.5 rounded-md font-medium ${roundsSubTab === 'logs' ? 'bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-sm' : 'text-zinc-600 dark:text-zinc-400'}`}>
              All Visit Logs ({visits.length})
            </button>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search bed, patient, doctor..." className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs" />
          </div>
        </div>

        {roundsSubTab === 'rooms' ? (
          occupiedBeds.length === 0 ? (
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-12 text-center text-xs text-zinc-500">
              No currently admitted patients found in Wards &amp; Beds.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {occupiedBeds
                .filter((b) => !q || (b.currentPatientName || '').toLowerCase().includes(q) || b.bedNumber.toLowerCase().includes(q) || b.wardName.toLowerCase().includes(q))
                .map((bed) => {
                  const bedVisits = visits.filter((v) => v.bedId === bed.id);
                  const latest = bedVisits[0];
                  const feeSum = bedVisits.reduce((s, v) => s + (Number(v.visitFee) || 0), 0);
                  return (
                    <div key={bed.id} className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden flex flex-col text-xs">
                      <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-700 dark:text-blue-400">Bed {bed.bedNumber}</span>
                            <span className="text-[11px] text-zinc-500">{bed.wardName}</span>
                          </div>
                          <p className="font-semibold text-sm text-zinc-900 dark:text-white mt-0.5 truncate">{bed.currentPatientName}</p>
                        </div>
                        {latest && <Badge variant={conditionBadgeVariant(latest.condition)} size="sm">{latest.condition}</Badge>}
                      </div>
                      <div className="p-4 flex-1 space-y-2">
                        {latest ? (
                          <>
                            <p className="text-[11px] text-zinc-500">
                              Last Visit: <strong className="text-zinc-800 dark:text-zinc-200">{latest.doctorName}</strong> · {formatDate(latest.visitDate)} {latest.visitTime}
                            </p>
                            <div className="grid grid-cols-4 gap-1.5 text-center bg-zinc-50 dark:bg-zinc-900 p-2 rounded border border-zinc-200/70 dark:border-zinc-800 text-[10px]">
                              <div><p className="text-zinc-400">BP</p><p className="font-bold">{latest.bp || '—'}</p></div>
                              <div><p className="text-zinc-400">Pulse</p><p className="font-bold">{latest.pulse || '—'}</p></div>
                              <div><p className="text-zinc-400">Temp</p><p className="font-bold">{latest.temp || '—'}°</p></div>
                              <div><p className="text-zinc-400">SpO2</p><p className="font-bold">{latest.spo2 || '—'}%</p></div>
                            </div>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2">{latest.clinicalNotes}</p>
                          </>
                        ) : (
                          <p className="text-[11px] italic text-zinc-400 py-4 text-center">No doctor round logged yet for this admission.</p>
                        )}
                        <div className="flex items-center justify-between text-[11px] pt-2 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-zinc-500 flex items-center gap-1.5">
                            Visits: <strong className="text-zinc-900 dark:text-white">{bedVisits.length}</strong>
                            {latest?.sentToPharmacy && (
                              <Badge variant="info" size="sm">Rx Sent ({latest.prescribedItems?.length || 0})</Badge>
                            )}
                          </span>
                          <span className="text-zinc-500">Total Fees: <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(feeSum)}</strong></span>
                        </div>
                      </div>
                      <div className="px-4 py-2.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
                        <button type="button" onClick={() => openAddVisit(bed.id)} className="flex-1 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium inline-flex items-center justify-center gap-1">
                          <PlusCircle className="w-3.5 h-3.5" /> Add Visit
                        </button>
                        {latest && (
                          <button type="button" onClick={() => openEditVisit(latest)} className="px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 font-medium inline-flex items-center gap-1">
                            <Edit3 className="w-3.5 h-3.5 text-blue-600" /> Update
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )
        ) : (
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredVisits.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-zinc-500">No visit logs found.</div>
              ) : (
                filteredVisits.map((v) => (
                  <div key={v.id} className="p-4 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-zinc-900 dark:text-white">{v.patientName} <span className="font-mono text-xs text-blue-600">({v.bedNumber})</span></p>
                        <p className="text-[11px] text-zinc-500">{v.doctorName} · {formatDate(v.visitDate)} {v.visitTime}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <Badge variant={conditionBadgeVariant(v.condition)} size="sm">{v.condition}</Badge>
                          {v.sentToPharmacy && <Badge variant="info" size="sm">Rx → Pharmacy ({v.prescribedItems?.length || 0})</Badge>}
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(v.visitFee)}</span>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => setPrintVisit(v)} className="p-1.5 rounded border border-zinc-300 text-zinc-600"><Printer className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => openEditVisit(v)} className="p-1.5 rounded border border-zinc-300 text-blue-600"><Edit3 className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => { setVisits((prev) => prev.filter((x) => x.id !== v.id)); flashToast('Visit deleted.'); }} className="p-1.5 rounded border border-zinc-300 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{v.clinicalNotes}</p>
                  </div>
                ))
              )}
            </div>
            <div className="hidden lg:block overflow-x-auto max-h-[560px]">
              <table className="w-full text-left text-xs min-w-[960px] border-collapse">
                <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
                  <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                    <th className="py-3 px-3 w-12 text-center">S.No</th>
                    <th className="py-3 px-3">Date &amp; Time</th>
                    <th className="py-3 px-3">Patient / Bed</th>
                    <th className="py-3 px-3">Doctor / Type</th>
                    <th className="py-3 px-3">Vitals</th>
                    <th className="py-3 px-3 text-center">Condition</th>
                    <th className="py-3 px-3 text-right">Fee (₹)</th>
                    <th className="py-3 px-3 text-right w-32">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredVisits.length === 0 ? (
                    <tr><td colSpan={8} className="py-12 text-center text-zinc-500">No visit logs found.</td></tr>
                  ) : (
                    filteredVisits.map((v, idx) => (
                      <tr key={v.id} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30 align-top">
                        <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-3 whitespace-nowrap tabular-nums">{formatDate(v.visitDate)}<br /><span className="text-[11px] text-zinc-400">{v.visitTime}</span></td>
                        <td className="py-3 px-3"><p className="font-semibold text-zinc-900 dark:text-white">{v.patientName}</p><p className="text-[11px] font-mono text-blue-600">Bed {v.bedNumber} · {v.wardName}</p></td>
                        <td className="py-3 px-3"><p className="font-medium">{v.doctorName}</p><p className="text-[11px] text-zinc-500">{v.visitType}</p></td>
                        <td className="py-3 px-3 text-[11px] font-mono whitespace-nowrap">BP {v.bp || '—'} · P {v.pulse || '—'}<br />T {v.temp || '—'}°F · SpO2 {v.spo2 || '—'}%</td>
                        <td className="py-3 px-3 text-center"><Badge variant={conditionBadgeVariant(v.condition)} size="sm">{v.condition}</Badge></td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">{formatCurrency(v.visitFee)}</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => setPrintVisit(v)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-600" title="Print"><Printer className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => openEditVisit(v)} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600" title="Update"><Edit3 className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => { setVisits((prev) => prev.filter((x) => x.id !== v.id)); flashToast('Visit deleted.'); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-rose-500" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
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

        {/* Record / Update Visit Modal */}
        <Modal
          isOpen={visitModalOpen}
          onClose={() => setVisitModalOpen(false)}
          title={editingVisit ? `Update Room Visit · ${editingVisit.patientName}` : 'Record Admitted Room Visit'}
          subtitle="Log vitals, progress notes, treatment plan, and visiting fee (auto-synced to Doctor Salary)."
          maxWidth="2xl"
        >
          <form onSubmit={handleSaveVisit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Admitted Room / Patient *</label>
                <select
                  required
                  value={visitForm.bedId}
                  onChange={(e) => setVisitForm({ ...visitForm, bedId: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md"
                >
                  <option value="">Select occupied bed...</option>
                  {occupiedBeds.map((b) => (
                    <option key={b.id} value={b.id}>Bed {b.bedNumber} ({b.wardName}) — {b.currentPatientName}</option>
                  ))}
                  {editingVisit && !occupiedBeds.some((b) => b.id === editingVisit.bedId) && (
                    <option value={editingVisit.bedId}>Bed {editingVisit.bedNumber} — {editingVisit.patientName}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Visiting Doctor *</label>
                <SearchableSelect
                  value={visitForm.doctorId}
                  onChange={(id) => setVisitForm({ ...visitForm, doctorId: id })}
                  placeholder="Select doctor..."
                  searchPlaceholder="Search doctor..."
                  buttonClassName="py-2 text-xs"
                  options={doctors.map((d) => ({ value: d.id, label: getDoctorDisplayName(d), sublabel: d.departmentName || d.specialization }))}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Visit Date *</label>
                <input type="date" required value={visitForm.visitDate} onChange={(e) => setVisitForm({ ...visitForm, visitDate: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Visit Time *</label>
                <input type="time" required value={visitForm.visitTime} onChange={(e) => setVisitForm({ ...visitForm, visitTime: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Visit Type *</label>
                <select value={visitForm.visitType} onChange={(e) => setVisitForm({ ...visitForm, visitType: e.target.value as RoundType })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  {ROUND_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Visiting Fee (₹) *</label>
                <input type="number" min="0" step="10" required value={visitForm.visitFee} onChange={(e) => setVisitForm({ ...visitForm, visitFee: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-bold" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800">
              <div><label className="block font-semibold mb-1 text-[11px]">BP (mmHg)</label><input value={visitForm.bp} onChange={(e) => setVisitForm({ ...visitForm, bp: e.target.value })} placeholder="120/80" className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded" /></div>
              <div><label className="block font-semibold mb-1 text-[11px]">Pulse (bpm)</label><input value={visitForm.pulse} onChange={(e) => setVisitForm({ ...visitForm, pulse: e.target.value })} placeholder="76" className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded" /></div>
              <div><label className="block font-semibold mb-1 text-[11px]">Temp (°F)</label><input value={visitForm.temp} onChange={(e) => setVisitForm({ ...visitForm, temp: e.target.value })} placeholder="98.4" className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded" /></div>
              <div><label className="block font-semibold mb-1 text-[11px]">SpO2 (%)</label><input value={visitForm.spo2} onChange={(e) => setVisitForm({ ...visitForm, spo2: e.target.value })} placeholder="98" className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded" /></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Clinical Condition *</label>
                <select value={visitForm.condition} onChange={(e) => setVisitForm({ ...visitForm, condition: e.target.value as RoundCondition })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Next Round Time</label>
                <input value={visitForm.nextRoundTime} onChange={(e) => setVisitForm({ ...visitForm, nextRoundTime: e.target.value })} placeholder="e.g. 06:00 PM" className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Clinical Progress Notes *</label>
              <textarea required rows={2} value={visitForm.clinicalNotes} onChange={(e) => setVisitForm({ ...visitForm, clinicalNotes: e.target.value })} placeholder="Patient examination findings & progress..." className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Treatment / Medication Advice</label>
              <textarea rows={2} value={visitForm.treatmentAdvice} onChange={(e) => setVisitForm({ ...visitForm, treatmentAdvice: e.target.value })} placeholder="Changes to medication, diet, lab orders..." className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" />
            </div>

            {/* Prescribe Medicines -> Pharmacy Billing */}
            <div className="border border-blue-200 dark:border-blue-900/70 rounded-lg p-3 space-y-3 bg-blue-50/30 dark:bg-blue-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wide">
                  <Pill className="w-3.5 h-3.5" />
                  Prescribe Medicines (Send to Pharmacy Billing)
                </span>
                {visitMeds.length > 0 && (
                  <Badge variant="info" size="sm">Est. Rx: {formatCurrency(estimatedRxTotal)}</Badge>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-5 min-w-0">
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Medicine (with Stock &amp; Expiry)</label>
                  <SearchableSelect
                    value={draftMedId}
                    onChange={setDraftMedId}
                    placeholder="Search & pick medicine..."
                    searchPlaceholder="Search medicine name..."
                    buttonClassName="py-1.5 text-xs"
                    options={pharmacyItems.map((m) => {
                      const exp = getExpiryInfo(m.expiryDate);
                      return {
                        value: m.id,
                        label: `${m.name} (${formatCurrency(m.unitPrice)})`,
                        sublabel: `Stock: ${m.stockQuantity} · Exp: ${m.expiryDate}${exp.status === 'expired' ? ' · EXPIRED' : exp.status === 'expiring_soon' ? ' · Expiring Soon' : ''}`,
                      };
                    })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Freq.</label>
                  <select value={draftFreq} onChange={(e) => setDraftFreq(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs">
                    <option value="1-0-1">1-0-1</option>
                    <option value="1-1-1">1-1-1</option>
                    <option value="1-0-0">1-0-0</option>
                    <option value="0-0-1">0-0-1</option>
                    <option value="SOS">SOS</option>
                    <option value="OD">OD</option>
                    <option value="BD">BD</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Timing</label>
                  <select value={draftMeal} onChange={(e) => setDraftMeal(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs">
                    <option value="After Food">After Food</option>
                    <option value="Before Food">Before Food</option>
                    <option value="With Food">With Food</option>
                    <option value="Empty Stomach">Empty Stomach</option>
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Qty</label>
                  <input type="number" min="1" value={draftQty} onChange={(e) => setDraftQty(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-center tabular-nums" />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={!draftMedId}
                    onClick={handleAddVisitMed}
                    className="w-full py-1.5 px-2.5 rounded-md bg-blue-600 disabled:opacity-40 text-white font-medium text-xs inline-flex items-center justify-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input value={draftDosage} onChange={(e) => setDraftDosage(e.target.value)} placeholder="Dosage (e.g. 1 tab / 5ml)" className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-[11px]" />
                <input type="number" min="1" value={draftDays} onChange={(e) => setDraftDays(e.target.value)} placeholder="Duration (Days)" className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-[11px]" />
              </div>

              {visitMeds.length > 0 && (
                <div className="space-y-1.5 bg-white dark:bg-zinc-950 rounded-md border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visitMeds.map((m, i) => {
                    const p = pharmacyItems.find((it) => it.id === m.pharmacyItemId);
                    return (
                      <div key={`${m.pharmacyItemId}-${i}`} className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-white truncate">{m.medicineName}</p>
                          <p className="text-zinc-500">{m.dosage} · {m.frequency} · {m.mealTiming} · {m.durationDays}d</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min="1"
                            value={m.quantity}
                            onChange={(e) => {
                              const nextQty = Math.max(1, Number(e.target.value) || 1);
                              setVisitMeds((prev) => prev.map((row, idx) => (idx === i ? { ...row, quantity: nextQty } : row)));
                            }}
                            className="w-12 px-1.5 py-1 border border-zinc-300 dark:border-zinc-700 rounded text-center tabular-nums"
                          />
                          <span className="font-semibold tabular-nums w-16 text-right">{formatCurrency((p?.unitPrice || 0) * m.quantity)}</span>
                          <button type="button" onClick={() => setVisitMeds((prev) => prev.filter((_, idx) => idx !== i))} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {visitMeds.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 pt-1 text-[11px]">
                  <label className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200">
                    <input type="checkbox" checked={sendToPharmacy} onChange={(e) => setSendToPharmacy(e.target.checked)} className="rounded text-blue-600" />
                    Send to Pharmacy Prescriptions Desk for Billing
                  </label>
                  {sendToPharmacy && Number(visitForm.visitFee) > 0 && (
                    <label className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
                      <input type="checkbox" checked={includeVisitFeeInBill} onChange={(e) => setIncludeVisitFeeInBill(e.target.checked)} className="rounded text-blue-600" />
                      Include Visit Fee ({formatCurrency(Number(visitForm.visitFee) || 0)}) in Pharmacy Bill
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setVisitModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md">Cancel</button>
              <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">
                {visitMeds.length > 0 && sendToPharmacy
                  ? editingVisit ? 'Update Visit & Send to Pharmacy' : 'Save Visit & Send to Pharmacy'
                  : editingVisit ? 'Update Visit' : 'Save Visit'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Print Visit Summary Modal */}
        {printVisit && (
          <Modal isOpen={!!printVisit} onClose={() => setPrintVisit(null)} title={`IPD Round Sheet · Bed ${printVisit.bedNumber}`} subtitle={printVisit.patientName} maxWidth="lg">
            <div className="space-y-4 text-xs">
              <div id="visit-print-content" className="po-print-paper space-y-3 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4">
                <div className="border-b pb-2 flex justify-between items-start gap-2">
                  <div>
                    <p className="text-[10px] uppercase font-semibold text-blue-600">IPD Doctor Round Summary</p>
                    <h2 className="text-base font-bold">{hospitalProfile?.hospitalName || 'Easy Care Hospital'}</h2>
                  </div>
                  <div className="text-right font-mono text-[11px]">{formatDate(printVisit.visitDate)} · {printVisit.visitTime}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <p><strong>Patient:</strong> {printVisit.patientName}</p>
                  <p><strong>Bed / Ward:</strong> {printVisit.bedNumber} ({printVisit.wardName})</p>
                  <p><strong>Doctor:</strong> {printVisit.doctorName}</p>
                  <p><strong>Condition:</strong> {printVisit.condition}</p>
                  <p><strong>Vitals:</strong> BP {printVisit.bp} | P {printVisit.pulse} | T {printVisit.temp}°F | SpO2 {printVisit.spo2}%</p>
                  <p><strong>Round Fee:</strong> {formatCurrency(printVisit.visitFee)}</p>
                </div>
                <p><strong>Clinical Notes:</strong> {printVisit.clinicalNotes}</p>
                <p><strong>Treatment Advice:</strong> {printVisit.treatmentAdvice || '—'}</p>
                <p className="text-[11px] text-zinc-500 pt-3 border-t">Logged by: {currentUser?.fullName || printVisit.doctorName}</p>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button type="button" onClick={() => printDocumentContent('visit-print-content', 'po-print-sheet', 'printing-po')} className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md font-medium inline-flex items-center justify-center gap-1.5"><Printer className="w-4 h-4" /> Print</button>
                <button type="button" onClick={() => setPrintVisit(null)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 rounded-md">Close</button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    );
  }

  // =========================================================
  // RENDER: 3. DOCTOR SALARY & PAYOUTS
  // =========================================================
  const totalGross = monthlyDoctorSalaries.reduce((s, r) => s + r.gross, 0);
  const totalVisitPayout = monthlyDoctorSalaries.reduce((s, r) => s + r.visitFees, 0);
  const totalNet = monthlyDoctorSalaries.reduce((s, r) => s + r.netPayable, 0);
  const paidCount = monthlyDoctorSalaries.filter((r) => r.status === 'paid').length;

  return (
    <div className="space-y-4 sm:space-y-5 font-sans">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            Doctor Salary &amp; Payouts
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Monthly retainer salary, auto-calculated IPD room visit fees, OPD incentives, TDS deductions &amp; payslips.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select value={salMonth} onChange={(e) => setSalMonth(Number(e.target.value))} className="px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-semibold">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select value={salYear} onChange={(e) => setSalYear(Number(e.target.value))} className="px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-semibold">
            {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{toast}</span>
          <button type="button" onClick={() => setToast(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard title="Active Doctors" value={monthlyDoctorSalaries.length} subtitle={`${paidCount} paid in ${MONTHS[salMonth - 1]}`} icon={Users} color="blue" />
        <StatCard title="Gross Salary" value={formatCurrency(totalGross)} subtitle="Fixed + Visits + Incentives" icon={Stethoscope} color="indigo" />
        <StatCard title="IPD Visit Payout" value={formatCurrency(totalVisitPayout)} subtitle="Auto-pulled from room visits" icon={HeartPulse} color="amber" />
        <StatCard title="Net Payable" value={formatCurrency(totalNet)} subtitle="After TDS deductions" icon={IndianRupee} color="emerald" />
      </div>

      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
        <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
          {monthlyDoctorSalaries.map((r) => (
            <div key={r.doctorId} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-zinc-900 dark:text-white">{r.doctorName}</p>
                  <p className="text-[11px] text-zinc-500">{r.department}</p>
                  <Badge variant={r.status === 'paid' ? 'success' : r.status === 'approved' ? 'info' : 'warning'} size="sm">{r.status}</Badge>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-zinc-400">Net Payable</p>
                  <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(r.netPayable)}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] bg-zinc-50 dark:bg-zinc-900 p-2 rounded">
                <div><p className="text-zinc-400">Fixed</p><p className="font-semibold tabular-nums">{formatCurrency(r.fixedSalary)}</p></div>
                <div><p className="text-zinc-400">Visits ({r.autoVisitCount})</p><p className="font-semibold tabular-nums">{formatCurrency(r.visitFees)}</p></div>
                <div className="text-right"><p className="text-zinc-400">TDS</p><p className="font-semibold text-rose-600 tabular-nums">-{formatCurrency(r.deductionsTds)}</p></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { setEditingSalary({ doctorId: r.doctorId, doctorName: r.doctorName, department: r.department, fixedSalary: r.fixedSalary, autoVisitCount: r.autoVisitCount, autoVisitFees: r.autoVisitFees, opdIncentive: r.opdIncentive, deductionsTds: r.deductionsTds, paymentMode: r.paymentMode, status: r.status, remarks: r.remarks }); setSalaryModalOpen(true); }} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 font-medium inline-flex items-center gap-1"><Edit3 className="w-3.5 h-3.5 text-blue-600" /> Edit</button>
                {r.status !== 'paid' && <button type="button" onClick={() => handleMarkSalaryPaid(r)} className="px-3 py-1.5 rounded bg-emerald-600 text-white font-medium">Mark Paid</button>}
                <button type="button" onClick={() => setPrintSlip({ doctorName: r.doctorName, department: r.department, month: salMonth, year: salYear, fixedSalary: r.fixedSalary, visitCount: r.autoVisitCount, visitFees: r.visitFees, opdIncentive: r.opdIncentive, deductionsTds: r.deductionsTds, netPayable: r.netPayable, status: r.status, paymentMode: r.paymentMode, paidAt: r.paidAt, remarks: r.remarks })} className="px-3 py-1.5 rounded border border-zinc-300 font-medium inline-flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Slip</button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden lg:block overflow-x-auto max-h-[560px]">
          <table className="w-full text-left text-xs min-w-[960px] border-collapse">
            <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-900 border-b-2 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold uppercase text-[11px]">
              <tr className="divide-x divide-zinc-200 dark:divide-zinc-800">
                <th className="py-3 px-3 w-12 text-center">S.No</th>
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-3 text-right">Fixed Salary</th>
                <th className="py-3 px-3 text-right">IPD Visits</th>
                <th className="py-3 px-3 text-right">Incentive</th>
                <th className="py-3 px-3 text-right">TDS / Ded.</th>
                <th className="py-3 px-3 text-right">Net Payable</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right w-48">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {monthlyDoctorSalaries.map((r, idx) => (
                <tr key={r.doctorId} className="divide-x divide-zinc-200/70 dark:divide-zinc-800/70 hover:bg-blue-50/30">
                  <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                  <td className="py-3 px-4"><p className="font-semibold text-zinc-900 dark:text-white">{r.doctorName}</p><p className="text-[11px] text-zinc-500">{r.department}</p></td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(r.fixedSalary)}</td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(r.visitFees)}<br /><span className="text-[10px] text-zinc-400">{r.autoVisitCount} round(s)</span></td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{formatCurrency(r.opdIncentive)}</td>
                  <td className="py-3 px-3 text-right text-rose-600 tabular-nums whitespace-nowrap">-{formatCurrency(r.deductionsTds)}</td>
                  <td className="py-3 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">{formatCurrency(r.netPayable)}</td>
                  <td className="py-3 px-3 text-center"><Badge variant={r.status === 'paid' ? 'success' : r.status === 'approved' ? 'info' : 'warning'} size="sm">{r.status}</Badge></td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => { setEditingSalary({ doctorId: r.doctorId, doctorName: r.doctorName, department: r.department, fixedSalary: r.fixedSalary, autoVisitCount: r.autoVisitCount, autoVisitFees: r.autoVisitFees, opdIncentive: r.opdIncentive, deductionsTds: r.deductionsTds, paymentMode: r.paymentMode, status: r.status, remarks: r.remarks }); setSalaryModalOpen(true); }} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-blue-600" title="Edit Salary"><Edit3 className="w-3.5 h-3.5" /></button>
                      {r.status !== 'paid' && <button type="button" onClick={() => handleMarkSalaryPaid(r)} className="px-2 py-1.5 rounded bg-emerald-600 text-white text-[11px] font-medium">Pay</button>}
                      <button type="button" onClick={() => setPrintSlip({ doctorName: r.doctorName, department: r.department, month: salMonth, year: salYear, fixedSalary: r.fixedSalary, visitCount: r.autoVisitCount, visitFees: r.visitFees, opdIncentive: r.opdIncentive, deductionsTds: r.deductionsTds, netPayable: r.netPayable, status: r.status, paymentMode: r.paymentMode, paidAt: r.paidAt, remarks: r.remarks })} className="p-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-600" title="Payslip"><Printer className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Doctor Salary Modal */}
      {editingSalary && (
        <Modal isOpen={salaryModalOpen} onClose={() => setSalaryModalOpen(false)} title={`Update Salary · ${editingSalary.doctorName}`} subtitle={`${MONTHS[salMonth - 1]} ${salYear}`} maxWidth="lg">
          <form onSubmit={handleSaveDoctorSalary} className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-900 flex justify-between items-center">
              <span>Auto-synced IPD Room Visits ({editingSalary.autoVisitCount} rounds)</span>
              <strong className="tabular-nums text-blue-700 dark:text-blue-300">{formatCurrency(editingSalary.autoVisitFees)}</strong>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block font-semibold mb-1">Fixed Monthly Salary (₹)</label><input type="number" min="0" value={editingSalary.fixedSalary} onChange={(e) => setEditingSalary({ ...editingSalary, fixedSalary: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold" /></div>
              <div><label className="block font-semibold mb-1">OPD / Procedure Incentive (₹)</label><input type="number" min="0" value={editingSalary.opdIncentive} onChange={(e) => setEditingSalary({ ...editingSalary, opdIncentive: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold" /></div>
              <div><label className="block font-semibold mb-1">TDS / Deductions (₹)</label><input type="number" min="0" value={editingSalary.deductionsTds} onChange={(e) => setEditingSalary({ ...editingSalary, deductionsTds: Number(e.target.value) })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md tabular-nums font-semibold text-rose-600" /></div>
              <div>
                <label className="block font-semibold mb-1">Payment Mode</label>
                <select value={editingSalary.paymentMode} onChange={(e) => setEditingSalary({ ...editingSalary, paymentMode: e.target.value as DoctorSalaryRecord['paymentMode'] })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Status</label>
                <select value={editingSalary.status} onChange={(e) => setEditingSalary({ ...editingSalary, status: e.target.value as DoctorSalaryStatus })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md">
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid (Posts to GL)</option>
                </select>
              </div>
            </div>
            <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 flex justify-between items-center font-bold">
              <span>Net Payable</span>
              <span className="text-base text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatCurrency(Math.max(0, editingSalary.fixedSalary + editingSalary.autoVisitFees + editingSalary.opdIncentive - editingSalary.deductionsTds))}
              </span>
            </div>
            <div><label className="block font-semibold mb-1">Remarks</label><input value={editingSalary.remarks} onChange={(e) => setEditingSalary({ ...editingSalary, remarks: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md" /></div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button type="button" onClick={() => setSalaryModalOpen(false)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 rounded-md">Cancel</button>
              <button type="submit" className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 text-white font-medium rounded-md">Save Salary</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Print Doctor Payslip Modal */}
      {printSlip && (
        <Modal isOpen={!!printSlip} onClose={() => setPrintSlip(null)} title={`Doctor Payslip · ${MONTHS[printSlip.month - 1]} ${printSlip.year}`} subtitle={printSlip.doctorName} maxWidth="lg">
          <div className="space-y-4 text-xs">
            <div id="dsal-print-content" className="po-print-paper space-y-3 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5">
              <div className="border-b pb-3 flex justify-between items-start gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">Doctor Payout Statement</p>
                  <h2 className="text-base font-bold">{hospitalProfile?.hospitalName || 'Easy Care Hospital'}</h2>
                </div>
                <div className="text-right font-mono">{MONTHS[printSlip.month - 1]} {printSlip.year}</div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <p><strong>Doctor:</strong> {printSlip.doctorName}</p>
                <p><strong>Department:</strong> {printSlip.department}</p>
                <p><strong>Mode:</strong> {printSlip.paymentMode}</p>
                <p><strong>Status:</strong> {printSlip.status.toUpperCase()}{printSlip.paidAt ? ` (${printSlip.paidAt})` : ''}</p>
              </div>
              <div className="border border-zinc-200 rounded divide-y divide-zinc-200">
                <div className="flex justify-between px-3 py-2"><span>Fixed Monthly Salary</span><span className="tabular-nums font-semibold">{formatCurrency(printSlip.fixedSalary)}</span></div>
                <div className="flex justify-between px-3 py-2"><span>IPD Room Visiting Fees ({printSlip.visitCount} rounds)</span><span className="tabular-nums font-semibold">{formatCurrency(printSlip.visitFees)}</span></div>
                <div className="flex justify-between px-3 py-2"><span>OPD / Procedure Incentives</span><span className="tabular-nums font-semibold">{formatCurrency(printSlip.opdIncentive)}</span></div>
                <div className="flex justify-between px-3 py-2 text-rose-600"><span>Less: TDS / Deductions</span><span className="tabular-nums font-semibold">-{formatCurrency(printSlip.deductionsTds)}</span></div>
                <div className="flex justify-between px-3 py-2.5 bg-emerald-50/70 font-bold text-sm"><span>Net Payable</span><span className="tabular-nums text-emerald-700">{formatCurrency(printSlip.netPayable)}</span></div>
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => printDocumentContent('dsal-print-content', 'po-print-sheet', 'printing-po')} className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md font-medium inline-flex items-center justify-center gap-1.5"><Printer className="w-4 h-4" /> Print Payslip</button>
              <button type="button" onClick={() => setPrintSlip(null)} className="w-full sm:w-auto px-4 py-2 border border-zinc-300 rounded-md">Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
