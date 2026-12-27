import { showsMedicineFrequency } from '../../lib/medicineForm';
﻿import React, { useState } from 'react';
import {
  Stethoscope,
  Clock,
  User,
  HeartPulse,
  Pill,
  FlaskConical,
  CheckCircle,
  PlusCircle,
  FileText,
  AlertCircle,
  Calendar,
  CheckCircle2,
  Trash2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Bell,
  Eye,
  ShoppingBag,
  Info,
  Phone,
  Droplets,
  X,
  History,
  Scissors,
  Users,
  Plus,
  Check,
  Activity,
  Receipt,
  PauseCircle,
  PlayCircle,
  SkipForward,
  Ban,
} from 'lucide-react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import { useHospital } from '../../context/HospitalContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { Appointment, PrescriptionItem } from '../../types/hospital';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { formatCurrency, formatDate } from '../../lib/utils';
import { getExpiryInfo } from '../../lib/expiry';

const ALLERGY_OPTIONS = [
  'Penicillin',
  'Sulfa',
  'Aspirin',
  'NSAIDs',
  'Latex',
  'Peanuts',
  'Seafood',
  'Dust / Pollen',
  'Contrast Dye',
];

const PERSONAL_HABIT_OPTIONS = [
  'Smoking',
  'Drinking / Alcohol',
  'Tobacco Chewing',
  'Excess Caffeine',
  'Sedentary Lifestyle',
  'None',
];

const PAST_CONDITION_OPTIONS = [
  'Diabetes',
  'Hypertension',
  'Asthma / COPD',
  'Heart Disease',
  'Thyroid Disorder',
  'Kidney Disease',
  'Epilepsy',
  'None',
];

const FAMILY_HISTORY_OPTIONS = [
  'Diabetes',
  'Hypertension',
  'Heart Disease',
  'Asthma',
  'Cancer',
  'Stroke',
  'Thyroid',
  'None',
];

export const DoctorView: React.FC = () => {
  const {
    appointments,
    updateAppointmentStatus,
    opdTokens,
    updateOpdTokenStatus,
    pharmacyItems,
    addPrescription,
    prescriptions,
    labTests,
    addLabOrder,
    labOrders,
    patients,
    updatePatient,
  } = useHospital();
  const { currentUser } = useAuth();
  const { showNotification } = useNotification();

  const [deskTab, setDeskTab] = useState<'pending' | 'on_hold' | 'skipped' | 'completed'>('pending');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [receptionNotifiedMsg, setReceptionNotifiedMsg] = useState<string | null>(null);

  // Consultation state
  const [chiefComplaints, setChiefComplaints] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [referredDoctorName, setReferredDoctorName] = useState('');
  const [referredHospitalName, setReferredHospitalName] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [customAllergyInput, setCustomAllergyInput] = useState('');
  const [personalHabits, setPersonalHabits] = useState<string[]>([]);
  const [habitNotes, setHabitNotes] = useState('');
  const [isPastHistoryModalOpen, setIsPastHistoryModalOpen] = useState(false);
  const [pastConditions, setPastConditions] = useState<string[]>([]);
  const [pastHistoryNotes, setPastHistoryNotes] = useState('');
  const [hasSurgicalHistory, setHasSurgicalHistory] = useState<'no' | 'yes'>('no');
  const [surgeryName, setSurgeryName] = useState('');
  const [surgeryYear, setSurgeryYear] = useState('');
  const [surgeryNotes, setSurgeryNotes] = useState('');
  const [familyHistoryItems, setFamilyHistoryItems] = useState<string[]>([]);
  const [familyHistoryNotes, setFamilyHistoryNotes] = useState('');
  const [systemicHistory, setSystemicHistory] = useState({
    cvs: '',
    rs: '',
    cns: '',
    pa: '',
    ent: '',
    other: '',
  });
  const [consultationFee, setConsultationFee] = useState<string>('500');
  const [dressingFee, setDressingFee] = useState<string>('0');
  const [procedureFee, setProcedureFee] = useState<string>('0');
  const [otherFee, setOtherFee] = useState<string>('0');
  const [isAddMedModalOpen, setIsAddMedModalOpen] = useState(false);
  const [prescribedItems, setPrescribedItems] = useState<PrescriptionItem[]>([]);
  const [selectedLabTestIds, setSelectedLabTestIds] = useState<string[]>([]);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [lastDispatchedInfo, setLastDispatchedInfo] = useState<{
    patientName: string;
    itemCount: number;
    totalAmount: number;
    testCount: number;
    totalFees?: number;
  } | null>(null);

  const toggleListItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    item: string
  ) => {
    if (item === 'None') {
      setList(list.includes('None') ? [] : ['None']);
      return;
    }
    const withoutNone = list.filter((x) => x !== 'None');
    if (withoutNone.includes(item)) {
      setList(withoutNone.filter((x) => x !== item));
    } else {
      setList([...withoutNone, item]);
    }
  };

  const handleAddCustomAllergy = () => {
    const trimmed = customAllergyInput.trim();
    if (!trimmed) return;
    if (!selectedAllergies.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setSelectedAllergies((prev) => [...prev, trimmed]);
    }
    setCustomAllergyInput('');
  };

  const totalFees =
    (Number(consultationFee) || 0) +
    (Number(dressingFee) || 0) +
    (Number(procedureFee) || 0) +
    (Number(otherFee) || 0);

  // New Rx row state
  const [selectedMedId, setSelectedMedId] = useState('');
  const [dosage, setDosage] = useState('650mg');
  const [frequency, setFrequency] = useState<'1-0-1' | '1-1-1' | '1-0-0' | '0-0-1' | '1-1-1-1' | 'SOS' | string>('1-0-1');
  const [mealTiming, setMealTiming] = useState<'After Food' | 'Before Food' | 'With Food' | 'Empty Stomach'>('After Food');
  const [durationDays, setDurationDays] = useState(5);
  const [quantity, setQuantity] = useState(10);
  const [instructions, setInstructions] = useState('Take with a full glass of water');

  // Auto-calculate quantity helper
  const computeQuantity = (freq: string, days: number): number => {
    if (freq === '1-0-1') return Math.max(1, days * 2);
    if (freq === '1-1-1') return Math.max(1, days * 3);
    if (freq === '1-0-0' || freq === '0-0-1') return Math.max(1, days * 1);
    if (freq === '1-1-1-1') return Math.max(1, days * 4);
    if (freq === 'SOS') return 5;
    return Math.max(1, days * 2);
  };

  const selectedMedicine = pharmacyItems.find(m => m.id === selectedMedId);
  const showFrequency = showsMedicineFrequency(selectedMedicine);

  const handleFrequencyChange = (newFreq: string) => {
    setFrequency(newFreq);
    setQuantity(computeQuantity(newFreq, durationDays));
  };

  const handleDurationChange = (days: number) => {
    setDurationDays(days);
    setQuantity(showFrequency ? computeQuantity(frequency, days) : 1);
  };

  // Popular fast-click medicine templates
  const quickMedList = [
    { label: 'Paracetamol 650mg', nameSearch: 'Dolo 650mg', dosage: '650mg', freq: '1-0-1', timing: 'After Food' as const, days: 5, instructions: 'Take 1 tablet after food for fever or body ache' },
    { label: 'Augmentin 625 Duo', nameSearch: 'Augmentin', dosage: '625mg', freq: '1-0-1', timing: 'After Food' as const, days: 5, instructions: 'Complete full 5-day antibiotic course after meals' },
    { label: 'Pantoprazole 40mg', nameSearch: 'Pantocid', dosage: '40mg', freq: '1-0-0', timing: 'Before Food' as const, days: 7, instructions: 'Take early morning on empty stomach before food' },
    { label: 'Glycomet 500 SR', nameSearch: 'Glycomet', dosage: '500mg', freq: '1-0-1', timing: 'With Food' as const, days: 15, instructions: 'Take with main breakfast & dinner' },
    { label: 'Telma 40mg', nameSearch: 'Telma', dosage: '40mg', freq: '1-0-0', timing: 'Before Food' as const, days: 30, instructions: 'Take in morning before breakfast without fail' },
    { label: 'Atorva 20mg', nameSearch: 'Atorva', dosage: '20mg', freq: '0-0-1', timing: 'After Food' as const, days: 30, instructions: 'Take at bedtime after dinner' }
  ];

  const applyQuickDrug = (item: typeof quickMedList[0]) => {
    const matched = pharmacyItems.find(
      (m) =>
        m.name.toLowerCase().includes(item.nameSearch.toLowerCase()) ||
        m.genericName.toLowerCase().includes(item.nameSearch.toLowerCase())
    );
    if (matched) {
      setSelectedMedId(matched.id);
    }
    setDosage(item.dosage);
    setFrequency(item.freq);
    setMealTiming(item.timing);
    setDurationDays(item.days);
    setQuantity(computeQuantity(item.freq, item.days));
    setInstructions(item.instructions);
  };

  const handleAddMedication = () => {
    const med = pharmacyItems.find((m) => m.id === selectedMedId);
    if (!med) return;

    const newItem: PrescriptionItem = {
      pharmacyItemId: med.id,
      medicineName: med.name,
      dosage,
      frequency: showFrequency ? frequency : '',
      mealTiming,
      durationDays: Number(durationDays),
      quantity: Number(quantity) || (showFrequency ? computeQuantity(frequency, durationDays) : 1),
      instructions,
    };

    setPrescribedItems([...prescribedItems, newItem]);
    setSelectedMedId('');
    setInstructions('Take with a full glass of water');
    showNotification(`Added ${med.name} (${dosage}, ${frequency}, ${mealTiming})`, 'success');
  };

  const handleToggleLabTest = (testId: string) => {
    const test = labTests.find((t) => t.id === testId);
    if (selectedLabTestIds.includes(testId)) {
      setSelectedLabTestIds(selectedLabTestIds.filter((id) => id !== testId));
      if (test) showNotification(`Removed ${test.name} from lab orders`, 'info');
    } else {
      setSelectedLabTestIds([...selectedLabTestIds, testId]);
      if (test) showNotification(`Selected ${test.name} (${formatCurrency(test.price)})`, 'success');
    }
  };

  const handleCompleteConsultation = () => {
    if (!selectedAppointment) return;

    const doctorFullName = currentUser.firstName.startsWith('Dr.')
      ? `${currentUser.firstName} ${currentUser.lastName}`
      : `Dr. ${currentUser.firstName} ${currentUser.lastName}`;

    const serviceFeesPayload = {
      consultation: Math.max(0, Number(consultationFee) || 0),
      dressing: Math.max(0, Number(dressingFee) || 0),
      procedure: Math.max(0, Number(procedureFee) || 0),
      other: Math.max(0, Number(otherFee) || 0),
    };
    const serviceFeesSum =
      serviceFeesPayload.consultation +
      serviceFeesPayload.dressing +
      serviceFeesPayload.procedure +
      serviceFeesPayload.other;

    let totalAmount = 0;
    // 1. Dispatch Prescription if medications or doctor fees added
    if (prescribedItems.length > 0 || serviceFeesSum > 0) {
      const medsAmount = prescribedItems.reduce((sum, item) => {
        const med = pharmacyItems.find((m) => m.id === item.pharmacyItemId);
        return sum + (med ? med.unitPrice * item.quantity : 0);
      }, 0);
      totalAmount = medsAmount + serviceFeesSum;

      addPrescription({
        patientId: selectedAppointment.patientId,
        patientName: selectedAppointment.patientName,
        patientMrn: selectedAppointment.patientMrn,
        doctorId: currentUser.id,
        doctorName: doctorFullName,
        date: formatDate(new Date().toISOString()),
        diagnosis: diagnosis || 'Clinical Consultation',
        items: prescribedItems,
        serviceFees: serviceFeesPayload,
        isDispensed: false,
        totalAmount,
      });
    }

    // 2. Dispatch Lab Orders if tests selected
    const createdLabOrderIds: string[] = [];
    selectedLabTestIds.forEach((testId) => {
      const test = labTests.find((t) => t.id === testId);
      if (test) {
        const created = addLabOrder({
          patientId: selectedAppointment.patientId,
          patientName: selectedAppointment.patientName,
          patientMrn: selectedAppointment.patientMrn,
          doctorName: doctorFullName,
          testId: test.id,
          testName: test.name,
          specimenType: test.specimenType,
          normalRange: test.normalRange,
          unit: test.unit,
          price: test.price,
        });
        createdLabOrderIds.push(created.id);
      }
    });

    // 3. Build concise clinical summary note & mark appointment + OPD Token as completed
    const summaryParts: string[] = [];
    if (diagnosis.trim()) summaryParts.push(`Dx: ${diagnosis.trim()}`);
    if (chiefComplaints.trim()) summaryParts.push(`C/O: ${chiefComplaints.trim()}`);
    if (selectedAllergies.length > 0) summaryParts.push(`Allergies: ${selectedAllergies.join(', ')}`);
    if (personalHabits.length > 0) summaryParts.push(`Habits: ${personalHabits.join(', ')}`);
    if (hasSurgicalHistory === 'yes' && surgeryName.trim()) {
      summaryParts.push(`Surgery: ${surgeryName.trim()}${surgeryYear ? ` (${surgeryYear})` : ''}`);
    }
    if (clinicalNotes.trim()) summaryParts.push(clinicalNotes.trim());
    if (referredDoctorName.trim() || referredHospitalName.trim()) {
      summaryParts.push(
        `Ref: ${[referredDoctorName.trim(), referredHospitalName.trim()].filter(Boolean).join(', ')}`
      );
    }
    const finalNotes = summaryParts.join(' | ') || undefined;

    if (selectedAppointment.patientId) {
      updatePatient(selectedAppointment.patientId, {
        referredDoctorName: referredDoctorName.trim(),
        referredHospitalName: referredHospitalName.trim(),
      });
    }

    const mergedLabIds = [
      ...(selectedAppointment.labOrderIds || []),
      ...createdLabOrderIds,
    ];
    updateAppointmentStatus(selectedAppointment.id, 'completed', finalNotes, {
      holdReason: undefined,
      heldAt: undefined,
      consultationDraft: undefined,
      ...(mergedLabIds.length > 0 ? { labOrderIds: mergedLabIds } : {}),
    });

    const matchedToken = opdTokens.find(
      (t) =>
        t.id === selectedAppointment.id.replace('apt-tok-', '') ||
        (t.patientId === selectedAppointment.patientId && t.tokenNumber === selectedAppointment.tokenNumber)
    );
    if (matchedToken) {
      updateOpdTokenStatus(matchedToken.id, 'completed', finalNotes);
    }

    setLastDispatchedInfo({
      patientName: selectedAppointment.patientName,
      itemCount: prescribedItems.length,
      totalAmount,
      testCount: selectedLabTestIds.length,
      totalFees,
    });
    showNotification(
      `Consultation completed for ${selectedAppointment.patientName}! Dispatched to Pharmacy Desk & Lab.`,
      'success'
    );
    setIsSuccessModalOpen(true);
  };

  // Find detailed patient & derived lists
  const currentPatient = selectedAppointment
    ? patients.find((p) => p.id === selectedAppointment.patientId)
    : null;

  const handleHoldForLab = () => {
    if (!selectedAppointment) return;
    if (selectedLabTestIds.length === 0) {
      showNotification('Select at least one lab diagnostic test to hold for lab results.', 'info');
      return;
    }

    const doctorFullName = currentUser.firstName.startsWith('Dr.')
      ? `${currentUser.firstName} ${currentUser.lastName}`
      : `Dr. ${currentUser.firstName} ${currentUser.lastName}`;

    const newLabIds: string[] = [];
    const orderedTestNames: string[] = [];
    selectedLabTestIds.forEach((testId) => {
      const test = labTests.find((t) => t.id === testId);
      if (test) {
        const created = addLabOrder({
          patientId: selectedAppointment.patientId,
          patientName: selectedAppointment.patientName,
          patientMrn: selectedAppointment.patientMrn,
          doctorName: doctorFullName,
          testId: test.id,
          testName: test.name,
          specimenType: test.specimenType,
          normalRange: test.normalRange,
          unit: test.unit,
          price: test.price,
        });
        newLabIds.push(created.id);
        orderedTestNames.push(test.name);
      }
    });

    const summaryParts: string[] = [];
    if (diagnosis.trim()) summaryParts.push(`Dx: ${diagnosis.trim()}`);
    if (chiefComplaints.trim()) summaryParts.push(`C/O: ${chiefComplaints.trim()}`);
    if (clinicalNotes.trim()) summaryParts.push(clinicalNotes.trim());
    const draftNotes = summaryParts.join(' | ') || selectedAppointment.doctorNotes;

    const heldAt = `${formatDate(new Date().toISOString())} ${new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })}`;

    const mergedLabIds = [...(selectedAppointment.labOrderIds || []), ...newLabIds];

    if (selectedAppointment.patientId) {
      updatePatient(selectedAppointment.patientId, {
        referredDoctorName: referredDoctorName.trim(),
        referredHospitalName: referredHospitalName.trim(),
      });
    }

    updateAppointmentStatus(selectedAppointment.id, 'on_hold', draftNotes, {
      holdReason: `Awaiting Lab: ${orderedTestNames.join(', ')}`,
      heldAt,
      labOrderIds: mergedLabIds,
      consultationDraft: {
        chiefComplaints,
        diagnosis,
        referredDoctorName,
        referredHospitalName,
        clinicalNotes,
        selectedAllergies,
        personalHabits,
        habitNotes,
        pastConditions,
        pastHistoryNotes,
        hasSurgicalHistory,
        surgeryName,
        surgeryYear,
        surgeryNotes,
        familyHistoryItems,
        familyHistoryNotes,
        systemicHistory,
        consultationFee,
        dressingFee,
        procedureFee,
        otherFee,
        prescribedItems,
      },
    });

    showNotification(
      `${selectedAppointment.patientName} placed On Hold. ${newLabIds.length} lab test(s) sent to Laboratory.`,
      'info'
    );
    setSelectedLabTestIds([]);
    setSelectedAppointment(null);
    setReceptionNotifiedMsg(null);
    setDeskTab('on_hold');
  };

  const pendingAppointments = appointments.filter(
    (a) => a.status !== 'completed' && a.status !== 'on_hold' && a.status !== 'skipped' && a.status !== 'cancelled'
  );
  const onHoldAppointments = appointments.filter((a) => a.status === 'on_hold');
  const skippedAppointments = appointments.filter((a) => a.status === 'skipped');
  const completedAppointments = appointments.filter((a) => a.status === 'completed');
  const visibleAppointments =
    deskTab === 'pending'
      ? pendingAppointments
      : deskTab === 'on_hold'
      ? onHoldAppointments
      : deskTab === 'skipped'
      ? skippedAppointments
      : completedAppointments;

  const findMatchedToken = (apt: Appointment) =>
    opdTokens.find(
      (t) =>
        t.id === apt.id.replace('apt-tok-', '') ||
        (t.patientId === apt.patientId && t.tokenNumber === apt.tokenNumber)
    );

  const handleSkipPatient = (apt: Appointment, autoCallNext = false) => {
    updateAppointmentStatus(apt.id, 'skipped');
    const tok = findMatchedToken(apt);
    if (tok) {
      updateOpdTokenStatus(tok.id, 'skipped', 'Patient skipped — can visit later');
    }
    if (autoCallNext) {
      const nextApt = pendingAppointments.find((a) => a.id !== apt.id);
      if (nextApt) {
        showNotification(`${apt.patientName} skipped (moved to Skipped tab). Calling next: ${nextApt.patientName}.`, 'info');
        handleCallToCabin(nextApt);
        return;
      }
      setSelectedAppointment(null);
      setReceptionNotifiedMsg(null);
      setDeskTab('pending');
    }
    showNotification(`${apt.patientName} (Token #${apt.tokenNumber}) skipped — shown in Skipped tab to visit later.`, 'info');
  };

  const handleCancelPatient = (apt: Appointment, autoCallNext = false) => {
    updateAppointmentStatus(apt.id, 'cancelled');
    const tok = findMatchedToken(apt);
    if (tok) {
      updateOpdTokenStatus(tok.id, 'cancelled', 'Cancelled / Patient did not arrive');
    }
    if (autoCallNext) {
      const nextApt = pendingAppointments.find((a) => a.id !== apt.id);
      if (nextApt) {
        showNotification(`${apt.patientName} cancelled & removed from queue. Calling next: ${nextApt.patientName}.`, 'warning');
        handleCallToCabin(nextApt);
        return;
      }
      setSelectedAppointment(null);
      setReceptionNotifiedMsg(null);
      setDeskTab('pending');
    }
    showNotification(`${apt.patientName} (Token #${apt.tokenNumber}) cancelled and removed from active queue.`, 'warning');
  };

  const getAppointmentLabOrders = (apt: Appointment) => {
    if (apt.labOrderIds && apt.labOrderIds.length > 0) {
      return labOrders.filter((l) => apt.labOrderIds!.includes(l.id));
    }
    return labOrders.filter(
      (l) => l.patientId === apt.patientId || l.patientMrn === apt.patientMrn
    );
  };

  const doctorDisplayName = currentUser.firstName.startsWith('Dr.')
    ? `${currentUser.firstName} ${currentUser.lastName}`
    : `Dr. ${currentUser.firstName} ${currentUser.lastName}`;

  const matchedSelectedToken = selectedAppointment
    ? opdTokens.find(
        (t) =>
          t.id === selectedAppointment.id.replace('apt-tok-', '') ||
          (t.patientId === selectedAppointment.patientId &&
            t.tokenNumber === selectedAppointment.tokenNumber)
      )
    : undefined;

  const selectedPatientPrescriptions = selectedAppointment
    ? prescriptions.filter(
        (p) =>
          p.patientId === selectedAppointment.patientId ||
          p.patientMrn === selectedAppointment.patientMrn
      )
    : [];

  const selectedPatientLabOrders = selectedAppointment
    ? labOrders.filter(
        (l) =>
          l.patientId === selectedAppointment.patientId ||
          l.patientMrn === selectedAppointment.patientMrn
      )
    : [];

  const handleCallToCabin = (apt: Appointment) => {
    updateAppointmentStatus(apt.id, 'in_consultation');
    const matchedToken = opdTokens.find(
      (t) =>
        t.id === apt.id.replace('apt-tok-', '') ||
        (t.patientId === apt.patientId && t.tokenNumber === apt.tokenNumber)
    );
    if (matchedToken) {
      updateOpdTokenStatus(matchedToken.id, 'in_consultation');
    }
    const updatedApt: Appointment = { ...apt, status: 'in_consultation' };
    const patRecord = patients.find((p) => p.id === apt.patientId);
    setSelectedAppointment(updatedApt);
    setChiefComplaints(apt.reason || '');
    setDiagnosis(apt.doctorNotes || '');
    setReferredDoctorName(patRecord?.referredDoctorName || '');
    setReferredHospitalName(patRecord?.referredHospitalName || '');
    setClinicalNotes('');
    setSelectedAllergies(patRecord?.allergies ? [...patRecord.allergies] : []);
    setCustomAllergyInput('');
    setPersonalHabits([]);
    setHabitNotes('');
    setPastConditions([]);
    setPastHistoryNotes('');
    setHasSurgicalHistory('no');
    setSurgeryName('');
    setSurgeryYear('');
    setSurgeryNotes('');
    setFamilyHistoryItems([]);
    setFamilyHistoryNotes('');
    setSystemicHistory({ cvs: '', rs: '', cns: '', pa: '', ent: '', other: '' });
    setConsultationFee('500');
    setDressingFee('0');
    setProcedureFee('0');
    setOtherFee('0');
    setPrescribedItems([]);
    setSelectedLabTestIds([]);
    const notifyMsg = `Notification sent to Reception: Call ${apt.patientName} (Token #${apt.tokenNumber}) to ${doctorDisplayName}'s cabin.`;
    setReceptionNotifiedMsg(notifyMsg);
    showNotification(notifyMsg, 'info');
  };

  const handleResumeHeldPatient = (apt: Appointment) => {
    const draft = apt.consultationDraft;
    const patRecord = patients.find((p) => p.id === apt.patientId);
    setSelectedAppointment({ ...apt, status: 'in_consultation' });
    setChiefComplaints(draft?.chiefComplaints ?? apt.reason ?? '');
    setDiagnosis(draft?.diagnosis ?? apt.doctorNotes ?? '');
    setReferredDoctorName(draft?.referredDoctorName ?? patRecord?.referredDoctorName ?? '');
    setReferredHospitalName(draft?.referredHospitalName ?? patRecord?.referredHospitalName ?? '');
    setClinicalNotes(draft?.clinicalNotes ?? '');
    setSelectedAllergies(
      draft?.selectedAllergies ?? (patRecord?.allergies ? [...patRecord.allergies] : [])
    );
    setCustomAllergyInput('');
    setPersonalHabits(draft?.personalHabits ?? []);
    setHabitNotes(draft?.habitNotes ?? '');
    setPastConditions(draft?.pastConditions ?? []);
    setPastHistoryNotes(draft?.pastHistoryNotes ?? '');
    setHasSurgicalHistory(draft?.hasSurgicalHistory ?? 'no');
    setSurgeryName(draft?.surgeryName ?? '');
    setSurgeryYear(draft?.surgeryYear ?? '');
    setSurgeryNotes(draft?.surgeryNotes ?? '');
    setFamilyHistoryItems(draft?.familyHistoryItems ?? []);
    setFamilyHistoryNotes(draft?.familyHistoryNotes ?? '');
    setSystemicHistory(
      draft?.systemicHistory ?? { cvs: '', rs: '', cns: '', pa: '', ent: '', other: '' }
    );
    setConsultationFee(draft?.consultationFee ?? '500');
    setDressingFee(draft?.dressingFee ?? '0');
    setProcedureFee(draft?.procedureFee ?? '0');
    setOtherFee(draft?.otherFee ?? '0');
    setPrescribedItems(draft?.prescribedItems ?? []);
    setSelectedLabTestIds([]);
    setReceptionNotifiedMsg(null);
    showNotification(`Resumed ${apt.patientName} from Lab Hold. Review results and complete consultation.`, 'info');
  };

  const handleOpenCompletedDetails = (apt: Appointment) => {
    const patRecord = patients.find((p) => p.id === apt.patientId);
    setSelectedAppointment(apt);
    setReceptionNotifiedMsg(null);
    setDiagnosis(apt.doctorNotes || '');
    setReferredDoctorName(patRecord?.referredDoctorName || '');
    setReferredHospitalName(patRecord?.referredHospitalName || '');
  };

  const handleBackToList = () => {
    setSelectedAppointment(null);
    setReceptionNotifiedMsg(null);
  };

  // ============================================================
  // LIST VIEW: 2 TABS (PENDING & COMPLETED)
  // ============================================================
  if (!selectedAppointment) {
    return (
      <div className="space-y-6 font-sans">
        {/* Clean Page Header */}
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Doctor Desk
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Active Consultant:{' '}
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {doctorDisplayName}
              </span>{' '}
              ({currentUser.specialization || 'Clinical Specialist'})
            </p>
          </div>

          {/* 3 Tab Buttons: Pending, On Hold (Lab) & Completed */}
          <div className="inline-flex flex-wrap p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 self-start sm:self-auto gap-0.5">
            <button
              type="button"
              onClick={() => setDeskTab('pending')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                deskTab === 'pending'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>Pending</span>
              <span className="px-1.5 py-0.5 rounded text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-400 tabular-nums leading-none">
                {pendingAppointments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDeskTab('on_hold')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                deskTab === 'on_hold'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-purple-500" />
              <span>On Hold (Lab)</span>
              <span className="px-1.5 py-0.5 rounded text-[11px] bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-400 tabular-nums leading-none">
                {onHoldAppointments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDeskTab('skipped')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                deskTab === 'skipped'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <SkipForward className="w-3.5 h-3.5 text-orange-500" />
              <span>Skipped</span>
              <span className="px-1.5 py-0.5 rounded text-[11px] bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-400 tabular-nums leading-none">
                {skippedAppointments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDeskTab('completed')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                deskTab === 'completed'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Completed</span>
              <span className="px-1.5 py-0.5 rounded text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400 tabular-nums leading-none">
                {completedAppointments.length}
              </span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Queue"
            value={appointments.length}
            subtitle="all consultations today"
            icon={Stethoscope}
            color="blue"
          />
          <StatCard
            title="Pending"
            value={pendingAppointments.length}
            subtitle="waiting to be called"
            icon={Clock}
            color="amber"
            onClick={() => setDeskTab('pending')}
          />
          <StatCard
            title="On Hold (Lab)"
            value={onHoldAppointments.length}
            subtitle="awaiting lab reports"
            icon={FlaskConical}
            color="purple"
            onClick={() => setDeskTab('on_hold')}
          />
          <StatCard
            title="Completed"
            value={completedAppointments.length}
            subtitle="consultations finished"
            icon={CheckCircle2}
            color="emerald"
            onClick={() => setDeskTab('completed')}
          />
        </div>

        {/* Patients Queue Table (Pending / On Hold / Completed) */}
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                {deskTab === 'pending'
                  ? 'Pending Patients'
                  : deskTab === 'on_hold'
                  ? 'Patients On Hold (Lab Diagnostics)'
                  : deskTab === 'skipped'
                  ? 'Skipped Patients (Revisit Later)'
                  : 'Completed Patients'}
              </h2>
              <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                {visibleAppointments.length}
              </span>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {deskTab === 'pending'
                ? 'Call to Cabin, Skip (to revisit later), or Cancel (remove from queue)'
                : deskTab === 'on_hold'
                ? 'Click Resume & Complete once lab reports are ready'
                : deskTab === 'skipped'
                ? 'Skipped patients can be called again when they arrive, or cancelled'
                : 'Click any row to view completed patient details'}
            </span>
          </div>

          <div className="overflow-auto max-h-[calc(100vh-340px)] min-h-[280px]">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                <tr>
                  <th className="py-3 px-4 w-14 text-center">S.No</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Reason / Notes</th>
                  <th className="py-3 px-4">Slot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {visibleAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 px-4 text-center">
                      <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-2.5">
                        <Stethoscope className="w-5 h-5 text-zinc-400" />
                      </div>
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        No data found
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        {deskTab === 'pending'
                          ? 'No pending patients in your queue right now.'
                          : deskTab === 'on_hold'
                          ? 'No patients currently on hold for lab diagnostics.'
                          : 'No completed consultations yet.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  visibleAppointments.map((apt, idx) => {
                    const pat = patients.find((p) => p.id === apt.patientId);
                    const aptLabs = deskTab === 'on_hold' ? getAppointmentLabOrders(apt) : [];
                    const readyLabsCount = aptLabs.filter(
                      (l) => l.status === 'completed' || l.status === 'verified'
                    ).length;
                    const allLabsReady = aptLabs.length > 0 && readyLabsCount === aptLabs.length;
                    return (
                      <tr
                        key={apt.id}
                        onClick={() => {
                          if (deskTab === 'completed') {
                            handleOpenCompletedDetails(apt);
                          } else if (deskTab === 'on_hold') {
                            handleResumeHeldPatient(apt);
                          }
                        }}
                        className={`hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors ${
                          deskTab !== 'pending' ? 'cursor-pointer' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 px-2 py-0.5 rounded">
                            #{apt.tokenNumber}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {pat?.photoUrl ? (
                              <img
                                src={pat.photoUrl}
                                alt={apt.patientName}
                                className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-xs flex items-center justify-center shrink-0">
                                {apt.patientName
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((s) => s[0]?.toUpperCase() || '')
                                  .join('')}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-zinc-900 dark:text-white text-sm truncate">
                                {apt.patientName}
                              </p>
                              <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                                {apt.patientMrn}
                                {pat?.phone ? ` · ${pat.phone}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[280px]">
                          <p className="text-zinc-700 dark:text-zinc-300 truncate">
                            {deskTab === 'on_hold'
                              ? apt.holdReason || apt.doctorNotes || apt.reason
                              : deskTab === 'completed' && apt.doctorNotes
                              ? apt.doctorNotes
                              : apt.reason}
                          </p>
                          {deskTab === 'on_hold' && aptLabs.length > 0 && (
                            <p className="text-[11px] mt-0.5 text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                              <FlaskConical className="w-3 h-3 text-purple-500" />
                              <span>
                                {readyLabsCount}/{aptLabs.length} lab report{aptLabs.length === 1 ? '' : 's'} ready
                              </span>
                              {apt.heldAt && <span>· Held {apt.heldAt}</span>}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                          {apt.timeSlot}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {deskTab === 'on_hold' ? (
                            <Badge variant={allLabsReady ? 'success' : 'purple'} size="sm">
                              {allLabsReady ? 'Lab Ready' : 'On Hold'}
                            </Badge>
                          ) : (
                            <Badge
                              variant={
                                apt.status === 'in_consultation'
                                  ? 'info'
                                  : apt.status === 'checked_in'
                                  ? 'warning'
                                  : apt.status === 'skipped'
                                  ? 'warning'
                                  : apt.status === 'completed'
                                  ? 'success'
                                  : 'neutral'
                              }
                              size="sm"
                            >
                              {apt.status.replace('_', ' ')}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {deskTab === 'pending' ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCallToCabin(apt);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium transition-opacity"
                              >
                                <Bell className="w-3.5 h-3.5" />
                                Call to Cabin
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSkipPatient(apt, false);
                                }}
                                title="Skip for now — patient can revisit later"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 hover:bg-orange-100 text-xs font-medium"
                              >
                                <SkipForward className="w-3.5 h-3.5" />
                                Skip
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCancelPatient(apt, false);
                                }}
                                title="Cancel — patient not coming"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-medium"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            </div>
                          ) : deskTab === 'skipped' ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCallToCabin(apt);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium transition-opacity"
                              >
                                <Bell className="w-3.5 h-3.5" />
                                Call Again
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCancelPatient(apt, false);
                                }}
                                title="Cancel — patient not coming"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-medium"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            </div>
                          ) : deskTab === 'on_hold' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleResumeHeldPatient(apt);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-gradient-to-br from-purple-600 to-purple-700 hover:opacity-90 text-white text-xs font-medium transition-opacity"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              Resume &amp; Complete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenCompletedDetails(apt);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Details
                            </button>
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
    );
  }

  // ============================================================
  // DETAIL VIEW: ONLY SELECTED PATIENT DETAILS & CONSULTATION
  // ============================================================
  const isCompletedDetail = selectedAppointment.status === 'completed';

  return (
    <div className="space-y-6 font-sans">
      {/* Detail Page Header with Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={handleBackToList}
            aria-label="Back to Doctor Desk"
            className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                {selectedAppointment.patientName}
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                {selectedAppointment.patientMrn}
              </span>
              <Badge variant={isCompletedDetail ? 'success' : 'info'} size="sm">
                {isCompletedDetail ? 'Completed' : 'In Consultation'}
              </Badge>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Token #{selectedAppointment.tokenNumber} · Slot: {selectedAppointment.timeSlot} ·{' '}
              {doctorDisplayName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleBackToList}
          className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
        >
          Back to {isCompletedDetail ? 'Completed' : 'Pending'}
        </button>
      </div>

      {/* Reception Notification Banner (when called to cabin) */}
      {receptionNotifiedMsg && !isCompletedDetail && (
        <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-md text-xs text-blue-800 dark:text-blue-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>{receptionNotifiedMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setReceptionNotifiedMsg(null)}
            className="text-blue-500 hover:text-blue-800 dark:hover:text-blue-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Single Patient Full Details Card */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 sm:p-6 space-y-6">
        {/* Patient Profile & Demographics Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-4 min-w-0">
            {currentPatient?.photoUrl ? (
              <img
                src={currentPatient.photoUrl}
                alt={selectedAppointment.patientName}
                className="w-16 h-16 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-lg flex items-center justify-center shrink-0">
                {selectedAppointment.patientName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0]?.toUpperCase() || '')
                  .join('')}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-semibold text-zinc-900 dark:text-white">
                  {selectedAppointment.patientName}
                </span>
                {currentPatient?.bloodGroup && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-400 text-[11px] font-medium">
                    <Droplets className="w-3 h-3" />
                    {currentPatient.bloodGroup}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                {currentPatient && (
                  <span>
                    {currentPatient.gender}
                    {currentPatient.age > 0 ? ` · ${currentPatient.age} yrs` : ''}
                    {currentPatient.maritalStatus ? ` · ${currentPatient.maritalStatus}` : ''}
                  </span>
                )}
                {currentPatient?.phone && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Phone className="w-3 h-3" />
                    {currentPatient.phone}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Chief Complaint:{' '}
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {selectedAppointment.reason}
                </span>
              </p>
              {(currentPatient?.referredDoctorName || currentPatient?.referredHospitalName) && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Referred By:{' '}
                  <span className="font-medium text-blue-700 dark:text-blue-400">
                    {[currentPatient?.referredDoctorName, currentPatient?.referredHospitalName]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </p>
              )}
            </div>
          </div>

          <span className="self-start md:self-center px-3 py-1 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
            Token #{selectedAppointment.tokenNumber}
          </span>
        </div>

        {/* Patient Vitals Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              Blood Pressure
            </span>
            <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.bp || selectedAppointment.vitals?.bp || '120/80'} mmHg
            </p>
          </div>
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              Pulse
            </span>
            <p className="font-semibold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.pulse || selectedAppointment.vitals?.pulse || 74} bpm
            </p>
          </div>
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              Temperature
            </span>
            <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.temp || selectedAppointment.vitals?.temp || '98.6 F'}
            </p>
          </div>
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              SpO2
            </span>
            <p className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.spo2 || selectedAppointment.vitals?.spo2 || 99}%
            </p>
          </div>
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              Height / Weight
            </span>
            <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.height || '—'} /{' '}
              {matchedSelectedToken?.vitals?.weight || selectedAppointment.vitals?.weight || '—'}
            </p>
          </div>
          <div className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">
              BMI
            </span>
            <p className="font-semibold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
              {matchedSelectedToken?.vitals?.bmi || '—'}
            </p>
          </div>
        </div>

        {/* Documented Allergies */}
        {currentPatient && currentPatient.allergies.length > 0 && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>
              <strong className="font-semibold">Drug Allergies:</strong>{' '}
              {currentPatient.allergies.join(', ')}
            </span>
          </div>
        )}

        {/* COMPLETED TAB: Read-Only Consultation Summary */}
        {isCompletedDetail ? (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <p className="text-[11px] uppercase font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                Diagnosis &amp; Consultation Notes
              </p>
              <p className="text-sm text-zinc-800 dark:text-zinc-100">
                {selectedAppointment.doctorNotes ||
                  matchedSelectedToken?.doctorNotes ||
                  'Consultation completed.'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-2">
                <Pill className="w-4 h-4 text-zinc-500" />
                Prescriptions ({selectedPatientPrescriptions.length})
              </h3>
              {selectedPatientPrescriptions.length > 0 ? (
                <div className="space-y-2">
                  {selectedPatientPrescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-900 dark:text-white">
                          {rx.diagnosis}
                        </span>
                        <Badge variant={rx.isDispensed ? 'success' : 'warning'} size="sm">
                          {rx.isDispensed ? 'Dispensed' : 'Pending Pharmacy'}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                        {rx.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between">
                            <span>
                              • {item.medicineName} ({item.dosage})
                            </span>
                            <span>
                              {showsMedicineFrequency(pharmacyItems.find(m => m.id === item.pharmacyItemId)) && item.frequency && item.frequency + " · "}{item.durationDays}d · Qty {item.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                  No prescriptions recorded for this patient.
                </p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-zinc-500" />
                Lab Diagnostic Orders ({selectedPatientLabOrders.length})
              </h3>
              {selectedPatientLabOrders.length > 0 ? (
                <div className="space-y-2">
                  {selectedPatientLabOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-white">{ord.testName}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {ord.specimenType} · {formatDate(ord.orderDate)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          ord.status === 'verified'
                            ? 'success'
                            : ord.status === 'processing'
                            ? 'info'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {ord.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                  No lab orders recorded for this patient.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
              {/* Referral Details (Referred Doctor Name & Hospital Name) */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Referral Details
                  </h3>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Synced with Patient Registration record
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Referred Doctor Name
                    </label>
                    <input
                      type="text"
                      value={referredDoctorName}
                      onChange={(e) => setReferredDoctorName(e.target.value)}
                      placeholder="e.g. Dr. Arvind Kumar"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Referred Hospital Name
                    </label>
                    <input
                      type="text"
                      value={referredHospitalName}
                      onChange={(e) => setReferredHospitalName(e.target.value)}
                      placeholder="e.g. Apollo Clinic / City Hospital"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
                    />
                  </div>
                </div>
              </div>

              {/* Ordered Lab Results Card (when resuming a patient held for lab diagnostics) */}
              {selectedAppointment.labOrderIds && selectedAppointment.labOrderIds.length > 0 && (() => {
                const orderedLabs = getAppointmentLabOrders(selectedAppointment);
                return (
                  <div className="bg-white dark:bg-zinc-950 border border-purple-200 dark:border-purple-900/70 rounded-lg overflow-hidden">
                    <div className="border-b border-purple-200 dark:border-purple-900/70 px-5 py-3.5 bg-purple-50/70 dark:bg-purple-950/30 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                          Ordered Lab Diagnostics &amp; Results ({orderedLabs.length})
                        </h3>
                      </div>
                      {selectedAppointment.heldAt && (
                        <span className="text-[11px] text-purple-700 dark:text-purple-300">
                          Held since {selectedAppointment.heldAt}
                        </span>
                      )}
                    </div>
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {orderedLabs.map((ord) => {
                        const isReady = ord.status === 'completed' || ord.status === 'verified';
                        return (
                          <div
                            key={ord.id}
                            className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/50 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-zinc-900 dark:text-white">{ord.testName}</span>
                              <Badge variant={isReady ? 'success' : ord.status === 'processing' ? 'info' : 'warning'} size="sm">
                                {ord.status.replace('_', ' ')}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                              {ord.orderNumber} · {ord.specimenType}
                            </p>
                            {isReady && ord.resultValue ? (
                              <div
                                className={`mt-1 px-2.5 py-1.5 rounded text-xs font-medium ${
                                  ord.isAbnormal
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                                }`}
                              >
                                Result: <strong>{ord.resultValue} {ord.unit}</strong>
                                {ord.normalRange ? ` (Normal: ${ord.normalRange})` : ''}
                                {ord.isAbnormal ? ' · Abnormal' : ''}
                              </div>
                            ) : (
                              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                Awaiting laboratory result...
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Chief Complaint Container */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                    Chief Complaint
                  </h3>
                </div>
                <div className="p-5">
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Complaints Text
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Describe patient's main complaints, symptoms, and duration..."
                    value={chiefComplaints}
                    onChange={(e) => setChiefComplaints(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
                  />
                </div>
              </div>

              {/* Clinical Diagnosis, Examination Findings & Allergies Checklist */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                    Clinical Diagnosis &amp; Examination Findings
                  </h3>
                </div>
                <div className="p-5 space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Diagnosis
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Acute Bronchitis, Essential Hypertension (ICD-10: I10)"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Examination Findings &amp; Clinical Notes
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Enter detailed clinical examination observations, dietary advice, or follow-up plan..."
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
                    />
                  </div>

                  {/* Allergies Checklist (right below Diagnosis & Examination Findings) */}
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-rose-500" />
                        Allergies (Checklist)
                      </label>
                      {selectedAllergies.length === 0 ? (
                        <Badge variant="success" size="sm">NKDA (No Known Allergies)</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedAllergies([])}
                          className="text-xs text-zinc-500 hover:text-rose-600 transition-colors"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                      {ALLERGY_OPTIONS.map((item) => {
                        const checked = selectedAllergies.some(
                          (a) => a.toLowerCase() === item.toLowerCase()
                        );
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() =>
                              setSelectedAllergies((prev) =>
                                checked
                                  ? prev.filter((a) => a.toLowerCase() !== item.toLowerCase())
                                  : [...prev, item]
                              )
                            }
                            className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center gap-2 transition-colors ${
                              checked
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                                : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-rose-600 border-rose-600 text-white'
                                  : 'border-zinc-300 dark:border-zinc-600'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="truncate">{item}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customAllergyInput}
                        onChange={(e) => setCustomAllergyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomAllergy();
                          }
                        }}
                        placeholder="Add other allergy and press Enter..."
                        className="flex-1 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomAllergy}
                        className="px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium shrink-0"
                      >
                        Add
                      </button>
                    </div>

                    {selectedAllergies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedAllergies.map((alg) => (
                          <span
                            key={alg}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 text-xs font-medium"
                          >
                            {alg}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedAllergies((prev) => prev.filter((x) => x !== alg))
                              }
                              aria-label={`Remove ${alg}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal Habits & Past Medical History Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Personal Habits */}
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                    <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Personal Habits
                    </h3>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {PERSONAL_HABIT_OPTIONS.map((habit) => {
                        const active = personalHabits.includes(habit);
                        return (
                          <button
                            key={habit}
                            type="button"
                            onClick={() => toggleListItem(personalHabits, setPersonalHabits, habit)}
                            className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center gap-2 transition-colors ${
                              active
                                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-blue-300'
                                : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-zinc-300 dark:border-zinc-600'
                              }`}
                            >
                              {active && <Check className="w-3 h-3" />}
                            </span>
                            <span className="truncate">{habit}</span>
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={habitNotes}
                      onChange={(e) => setHabitNotes(e.target.value)}
                      placeholder="Habit notes (e.g. frequency, duration)..."
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Past Medical History (Click button to open Modal) */}
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden flex flex-col">
                  <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                        Past Medical History
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPastHistoryModalOpen(true)}
                      className="px-3 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-opacity"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Past History
                    </button>
                  </div>
                  <div
                    onClick={() => setIsPastHistoryModalOpen(true)}
                    className="p-5 flex-1 flex flex-col justify-between gap-3 cursor-pointer hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <p className="text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                          {selectedPatientPrescriptions.length}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Past Rx</p>
                      </div>
                      <div className="p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <p className="text-lg font-bold text-purple-600 dark:text-purple-400 tabular-nums">
                          {selectedPatientLabOrders.length}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Lab Reports</p>
                      </div>
                      <div className="p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <p className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                          {pastConditions.filter((c) => c !== 'None').length}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Conditions</p>
                      </div>
                    </div>

                    {pastConditions.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {pastConditions.map((c) => (
                          <Badge key={c} variant={c === 'None' ? 'neutral' : 'warning'} size="sm">
                            {c}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Click to view full past prescriptions, lab history, and record chronic conditions.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Surgical History & Family History Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Surgical History */}
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                    <Scissors className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Surgical History
                    </h3>
                  </div>
                  <div className="p-5 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                        Any previous surgery found?
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setHasSurgicalHistory('no')}
                          className={`py-2 rounded-md border text-xs font-medium transition-colors ${
                            hasSurgicalHistory === 'no'
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasSurgicalHistory('yes')}
                          className={`py-2 rounded-md border text-xs font-medium transition-colors ${
                            hasSurgicalHistory === 'yes'
                              ? 'bg-amber-600 border-amber-600 text-white'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          Yes — Previous Surgery
                        </button>
                      </div>
                    </div>

                    {hasSurgicalHistory === 'yes' && (
                      <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                              Surgery / Procedure Name
                            </label>
                            <input
                              type="text"
                              value={surgeryName}
                              onChange={(e) => setSurgeryName(e.target.value)}
                              placeholder="e.g. Appendectomy, Bypass Surgery"
                              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                              Year
                            </label>
                            <input
                              type="text"
                              value={surgeryYear}
                              onChange={(e) => setSurgeryYear(e.target.value)}
                              placeholder="e.g. 2021"
                              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 tabular-nums"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Hospital / Surgical Notes
                          </label>
                          <input
                            type="text"
                            value={surgeryNotes}
                            onChange={(e) => setSurgeryNotes(e.target.value)}
                            placeholder="Any complications, implants, or notes..."
                            className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Family History */}
                <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Family History
                    </h3>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {FAMILY_HISTORY_OPTIONS.map((item) => {
                        const active = familyHistoryItems.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleListItem(familyHistoryItems, setFamilyHistoryItems, item)}
                            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                              active
                                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-blue-300'
                                : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-zinc-300 dark:border-zinc-600'
                              }`}
                            >
                              {active && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className="truncate">{item}</span>
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      rows={2}
                      value={familyHistoryNotes}
                      onChange={(e) => setFamilyHistoryNotes(e.target.value)}
                      placeholder="Additional family history notes (e.g. Father — Hypertension, Mother — Type 2 DM)..."
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Systemic History / Examination (CVS, RS, CNS, PA/GI, ENT, Other) */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                    Systemic History &amp; Examination
                  </h3>
                </div>
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { key: 'cvs' as const, label: 'CVS (Cardiovascular)', placeholder: 'e.g. S1 S2 heard, no murmurs' },
                    { key: 'rs' as const, label: 'RS (Respiratory)', placeholder: 'e.g. B/L NVBS, clear' },
                    { key: 'cns' as const, label: 'CNS (Neurological)', placeholder: 'e.g. Conscious, oriented' },
                    { key: 'pa' as const, label: 'PA / GI (Abdomen)', placeholder: 'e.g. Soft, non-tender' },
                    { key: 'ent' as const, label: 'ENT / General', placeholder: 'e.g. Throat clear, no congestion' },
                    { key: 'other' as const, label: 'Other / Local Exam', placeholder: 'e.g. No edema, joints normal' },
                  ].map((sys) => (
                    <div key={sys.key}>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {sys.label}
                      </label>
                      <input
                        type="text"
                        value={systemicHistory[sys.key]}
                        onChange={(e) =>
                          setSystemicHistory((prev) => ({ ...prev, [sys.key]: e.target.value }))
                        }
                        placeholder={sys.placeholder}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Medications Card (Add Medication button opens Modal; added items shown here) */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Pill className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Medications (Prescription)
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                      {prescribedItems.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddMedModalOpen(true)}
                    className="px-3.5 py-1.5 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-opacity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Medication
                  </button>
                </div>

                <div className="p-5">
                  {prescribedItems.length === 0 ? (
                    <div className="py-8 text-center border border-dashed border-zinc-300 dark:border-zinc-700 rounded-md bg-zinc-50/50 dark:bg-zinc-900/30">
                      <Pill className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        No medications added yet
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Click Add Medication to select medicines and dosages.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-md">
                      <table className="w-full text-left text-xs min-w-[640px]">
                        <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 uppercase text-[11px] font-medium">
                          <tr>
                            <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                            <th className="py-2.5 px-3">Medicine</th>
                            <th className="py-2.5 px-3">Dosage / Freq</th>
                            <th className="py-2.5 px-3">Timing / Days</th>
                            <th className="py-2.5 px-3">Qty</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {prescribedItems.map((item, idx) => {
                            const invMed = pharmacyItems.find((m) => m.id === item.pharmacyItemId);
                            const exp = getExpiryInfo(invMed?.expiryDate);
                            return (
                            <tr key={`${item.pharmacyItemId}-${idx}`} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                              <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                              <td className="py-2.5 px-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="font-medium text-zinc-900 dark:text-white">{item.medicineName}</p>
                                  {exp.isExpired && <Badge variant="danger" size="sm">Expired</Badge>}
                                  {exp.isExpiringSoon && <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>}
                                </div>
                                {invMed && (
                                  <p className={`text-[10px] tabular-nums mt-0.5 ${exp.isExpired ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-zinc-500 dark:text-zinc-400'}`}>
                                    Stock: {invMed.stockQuantity} · Exp: {formatDate(invMed.expiryDate)}
                                  </p>
                                )}
                                {item.instructions && (
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.instructions}</p>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300">
                                {item.dosage}{showsMedicineFrequency(invMed) && item.frequency && <> · <span className="font-mono">{item.frequency}</span></>}
                              </td>
                              <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">
                                {item.mealTiming || 'After Food'} · {item.durationDays} days
                              </td>
                              <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white tabular-nums">
                                {item.quantity}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPrescribedItems((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                  aria-label={`Remove ${item.medicineName}`}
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

              {/* Diagnostic Lab Tests */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Lab Diagnostic Orders
                    </h3>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {selectedLabTestIds.length} selected
                  </span>
                </div>

                <div className="p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {labTests.map((test) => {
                      const isSelected = selectedLabTestIds.includes(test.id);
                      return (
                        <div
                          key={test.id}
                          onClick={() => handleToggleLabTest(test.id)}
                          className={`p-3 rounded-md border text-xs cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-blue-100'
                              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">{test.name}</span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums shrink-0">
                              {formatCurrency(test.price)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                            <span>{test.category} · {test.specimenType}</span>
                            {isSelected && (
                              <span className="font-medium text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" /> Selected
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {selectedLabTestIds.length > 0 && (
                    <div className="space-y-2">
                      <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md flex items-center justify-between text-xs">
                        <span className="text-zinc-600 dark:text-zinc-400">
                          Total Diagnostic Test Charges:{' '}
                          <strong className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                            {formatCurrency(
                              selectedLabTestIds.reduce((sum, id) => {
                                const t = labTests.find((x) => x.id === id);
                                return sum + (t ? t.price : 0);
                              }, 0)
                            )}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedLabTestIds([])}
                          className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-medium"
                        >
                          Clear All Tests
                        </button>
                      </div>
                      <div className="p-3 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/70 rounded-md text-xs text-purple-800 dark:text-purple-300 flex items-center gap-2">
                        <PauseCircle className="w-4 h-4 shrink-0" />
                        <span>
                          Lab test(s) selected — click <strong>Hold for Lab</strong> below to dispatch tests to the Laboratory and hold this patient until reports are ready, or complete consultation now.
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Consultation & Procedure Fees */}
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      Consultation &amp; Procedure Fees
                    </h3>
                  </div>
                  <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Total: {formatCurrency(totalFees)}
                  </span>
                </div>

                <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Consultation Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={consultationFee}
                      onChange={(e) => setConsultationFee(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Dressing Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={dressingFee}
                      onChange={(e) => setDressingFee(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Procedure / Inj. Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={procedureFee}
                      onChange={(e) => setProcedureFee(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Other Charges (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={otherFee}
                      onChange={(e) => setOtherFee(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Complete & Dispatch Footer */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-blue-500 shrink-0" />
                  Prescription &amp; lab orders sync directly to Pharmacy and Laboratory desks.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBackToList}
                    className="px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSkipPatient(selectedAppointment, true)}
                    className="px-3.5 py-2 text-sm font-medium rounded border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 hover:bg-orange-100 inline-flex items-center gap-1.5"
                  >
                    <SkipForward className="w-4 h-4" />
                    Skip &amp; Next
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCancelPatient(selectedAppointment, true)}
                    className="px-3.5 py-2 text-sm font-medium rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 inline-flex items-center gap-1.5"
                  >
                    <Ban className="w-4 h-4" />
                    Cancel &amp; Next
                  </button>
                  {selectedLabTestIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleHoldForLab}
                      className="px-4 py-2 text-sm font-medium rounded bg-gradient-to-br from-purple-600 to-purple-700 hover:opacity-90 text-white transition-opacity inline-flex items-center gap-2"
                    >
                      <PauseCircle className="w-4 h-4" />
                      Hold for Lab ({selectedLabTestIds.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCompleteConsultation}
                    className="px-5 py-2 text-sm font-medium rounded bg-gradient-to-br from-emerald-600 to-emerald-700 hover:opacity-90 text-white transition-opacity inline-flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Sign &amp; Complete Consultation
                  </button>
                </div>
              </div>
          </div>
        )}
      </div>

      {/* Past Medical History Modal */}
      <Modal
        isOpen={isPastHistoryModalOpen}
        onClose={() => setIsPastHistoryModalOpen(false)}
        title={`Past Medical History — ${selectedAppointment.patientName}`}
        subtitle={`MRN: ${selectedAppointment.patientMrn}`}
        maxWidth="2xl"
      >
        <div className="space-y-5 text-xs">
          {/* Chronic Conditions Checklist */}
          <div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2">
              Chronic / Past Medical Conditions
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PAST_CONDITION_OPTIONS.map((cond) => {
                const active = pastConditions.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => toggleListItem(pastConditions, setPastConditions, cond)}
                    className={`px-2.5 py-2 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'border-zinc-300 dark:border-zinc-600'
                      }`}
                    >
                      {active && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="truncate">{cond}</span>
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              value={pastHistoryNotes}
              onChange={(e) => setPastHistoryNotes(e.target.value)}
              placeholder="Additional past medical history details..."
              className="w-full mt-3 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Past Prescriptions */}
          <div>
            <h4 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-1.5">
              <Pill className="w-4 h-4 text-zinc-500" />
              Previous Prescriptions ({selectedPatientPrescriptions.length})
            </h4>
            {selectedPatientPrescriptions.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {selectedPatientPrescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-900 dark:text-white">{rx.diagnosis}</span>
                      <span className="text-[11px] text-zinc-500">{formatDate(rx.date)} · {rx.doctorName}</span>
                    </div>
                    {rx.items.map((it, idx) => (
                      <p key={idx} className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        • {it.medicineName} ({it.dosage}) — {it.frequency} × {it.durationDays}d
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                No previous prescriptions found.
              </p>
            )}
          </div>

          {/* Past Lab Reports */}
          <div>
            <h4 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-zinc-500" />
              Previous Lab Investigations ({selectedPatientLabOrders.length})
            </h4>
            {selectedPatientLabOrders.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {selectedPatientLabOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-white">{ord.testName}</p>
                      <p className="text-[11px] text-zinc-500">
                        {formatDate(ord.orderDate)} · {ord.specimenType}
                        {ord.resultValue ? ` · Result: ${ord.resultValue} ${ord.unit}` : ''}
                      </p>
                    </div>
                    <Badge variant={ord.status === 'verified' ? 'success' : 'warning'} size="sm">
                      {ord.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                No previous lab reports found.
              </p>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsPastHistoryModalOpen(false)}
              className="px-4 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-medium hover:opacity-90 transition-opacity"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Medication Modal */}
      <Modal
        isOpen={isAddMedModalOpen}
        onClose={() => setIsAddMedModalOpen(false)}
        title="Add Medication"
        subtitle="Select medicine from hospital formulary and configure dosage."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          {/* Quick Presets */}
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
              Quick Templates
            </p>
            <div className="flex flex-wrap gap-1.5">
              {quickMedList.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyQuickDrug(q)}
                  className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-400 text-[11px] font-medium transition-colors"
                >
                  {q.label} ({q.freq})
                </button>
              ))}
            </div>
          </div>

          {/* Searchable Medicine Dropdown */}
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Select Medicine <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={selectedMedId}
              onChange={(id) => { setSelectedMedId(id); setQuantity(showsMedicineFrequency(pharmacyItems.find(m => m.id === id)) ? computeQuantity(frequency, durationDays) : 1); }}
              placeholder="Search and select medicine..."
              searchPlaceholder="Search medicine name or generic..."
              options={pharmacyItems.map((m) => {
                const exp = getExpiryInfo(m.expiryDate);
                return {
                  value: m.id,
                  label: m.name,
                  sublabel: [
                    m.genericName,
                    `Stock: ${m.stockQuantity}`,
                    `Exp: ${formatDate(m.expiryDate)}`,
                    exp.isExpired ? 'EXPIRED' : exp.isExpiringSoon ? exp.badgeLabel : '',
                    formatCurrency(m.unitPrice),
                  ]
                    .filter(Boolean)
                    .join(' · '),
                };
              })}
            />

            {/* Selected Medicine Live Stock & Expiry Date Card */}
            {selectedMedicine && (() => {
              const exp = getExpiryInfo(selectedMedicine.expiryDate);
              const isLow = selectedMedicine.stockQuantity <= selectedMedicine.reorderLevel;
              return (
                <div
                  className={`mt-2.5 p-3 rounded-md border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                    exp.isExpired
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                      : exp.isExpiringSoon
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Batch: <strong className="font-mono">{selectedMedicine.batchNumber || '—'}</strong>
                    </span>
                    <span className={isLow ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                      Stock: <strong className="tabular-nums">{selectedMedicine.stockQuantity}</strong>
                    </span>
                    <span>
                      Expiry Date: <strong className="tabular-nums">{formatDate(selectedMedicine.expiryDate) || '—'}</strong>
                    </span>
                  </div>
                  {exp.isExpired ? (
                    <Badge variant="danger" size="sm">Expired — Do Not Dispense</Badge>
                  ) : exp.isExpiringSoon ? (
                    <Badge variant="warning" size="sm">{exp.badgeLabel}</Badge>
                  ) : (
                    <Badge variant="success" size="sm">Valid Stock</Badge>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Dosage
              </label>
              <input
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g. 650mg"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {showFrequency && (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => handleFrequencyChange(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="1-0-1">1-0-1 (Twice daily)</option>
                <option value="1-1-1">1-1-1 (Thrice daily)</option>
                <option value="1-0-0">1-0-0 (Morning)</option>
                <option value="0-0-1">0-0-1 (Night)</option>
                <option value="1-1-1-1">1-1-1-1 (4 times daily)</option>
                <option value="SOS">SOS (As needed)</option>
              </select>
            </div>

            )}

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Meal Timing
              </label>
              <select
                value={mealTiming}
                onChange={(e) => setMealTiming(e.target.value as any)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="After Food">After Food</option>
                <option value="Before Food">Before Food</option>
                <option value="With Food">With Food</option>
                <option value="Empty Stomach">Empty Stomach</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Duration (Days)
              </label>
              <input
                type="number"
                min={1}
                value={durationDays}
                onChange={(e) => handleDurationChange(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Instructions
            </label>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Take with warm water after meals"
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsAddMedModalOpen(false)}
              className="px-4 py-2 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!selectedMedId}
              onClick={() => {
                handleAddMedication();
                setIsAddMedModalOpen(false);
              }}
              className="px-4 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium hover:opacity-90 transition-opacity inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Medication
            </button>
          </div>
        </div>
      </Modal>

      {/* Success Modal */}
      <Modal
        isOpen={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        title="Consultation Completed Successfully"
        subtitle="Electronic medical record synchronized across Easy Care Super-Speciality Hospital."
        maxWidth="sm"
      >
        <div className="text-center py-4 space-y-3.5 text-xs">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-slate-900 text-sm">
              {lastDispatchedInfo?.patientName} - Consultation Finalized
            </p>
            <p className="text-slate-500 text-[11px] mt-0.5">
              Doctor consultation records signed & dispatched to hospital departments.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-left space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                <Pill className="w-3.5 h-3.5 text-teal-600" /> Pharmacy Routing:
              </span>
              <span className="font-bold text-teal-800">
                {lastDispatchedInfo?.itemCount || 0} Meds ({formatCurrency(lastDispatchedInfo?.totalAmount || 0)})
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                <FlaskConical className="w-3.5 h-3.5 text-sky-600" /> Lab Diagnostic Orders:
              </span>
              <span className="font-bold text-sky-800">
                {lastDispatchedInfo?.testCount || 0} Tests
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            The patient may now proceed to the <strong>Hospital Pharmacy Counter</strong> for medicine delivery and payment (Cash / UPI QR code).
          </p>

          <button
            onClick={() => {
              setIsSuccessModalOpen(false);
              setSelectedAppointment(null);
              setReceptionNotifiedMsg(null);
              setDeskTab('completed');
            }}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-md font-medium text-xs transition-colors"
          >
            Done &amp; Back to List
          </button>
        </div>
      </Modal>
    </div>
  );
};
