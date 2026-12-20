import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Ticket,
  Search,
  UserPlus,
  CheckCircle2,
  Clock,
  Activity,
  Printer,
  Volume2,
  Stethoscope,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  AlertCircle,
  Calendar,
  Building2,
  PlusCircle,
  Phone,
  Maximize2,
  Minimize2,
  Filter,
  Sparkles,
  SkipForward,
  Play,
  ArrowRightLeft,
  X,
  HeartPulse,
  User,
  Check,
  Pill,
  FlaskConical,
  Trash2,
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
  OpdToken,
  TokenStatus,
  TokenPriority,
  TokenVitals,
  Patient,
  Staff,
  PrescriptionItem,
} from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { SearchableSelect } from '../common/SearchableSelect';
import { generateMRN, formatDate, formatCurrency } from '../../lib/utils';

type TokenTab = 'list' | 'new_token' | 'display_board';

interface OpdTokensViewProps {
  onAddPatient?: () => void;
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
}

export const OpdTokensView: React.FC<OpdTokensViewProps> = ({
  onAddPatient,
  preselectedPatientId,
  onClearPreselectedPatient,
}) => {
  const {
    opdTokens,
    inwardOpdToken,
    updateOpdTokenStatus,
    updateOpdTokenVitals,
    transferOpdToken,
    patients,
    addPatient,
    staff,
    hospitalProfile,
    pharmacyItems,
    addPrescription,
    labTests,
    addLabOrder,
  } = useHospital();

  const { currentUser } = useAuth();
  const { showNotification } = useNotification();

  // Active Page View (default: All Tokens list)
  const [activeTab, setActiveTab] = useState<TokenTab>('list');

  // Search Patient for Inwarding
  const [patientSearchTerm, setPatientSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // Active Doctor Filter for Token-Wise Management
  const [selectedDoctorFilter, setSelectedDoctorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals State
  const [isPrintTokenModalOpen, setIsPrintTokenModalOpen] = useState(false);
  const [tokenToPrint, setTokenToPrint] = useState<OpdToken | null>(null);
  const [isVitalsModalOpen, setIsVitalsModalOpen] = useState(false);
  const [tokenForVitals, setTokenForVitals] = useState<OpdToken | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [tokenForTransfer, setTokenForTransfer] = useState<OpdToken | null>(null);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [tokenForComplete, setTokenForComplete] = useState<OpdToken | null>(null);

  // Fullscreen state for Display Board
  const [isFullscreen, setIsFullscreen] = useState(false);
  const displayBoardRef = useRef<HTMLDivElement>(null);
  const patientSearchInputRef = useRef<HTMLInputElement>(null);

  const handleSelectPatient = (pat: Patient) => {
    setSelectedPatient(pat);
    setPatientSearchTerm('');
  };

  const handleChangePatient = () => {
    setSelectedPatient(null);
    setPatientSearchTerm('');
    window.setTimeout(() => {
      patientSearchInputRef.current?.focus();
    }, 20);
  };

  // Success / Feedback Notification
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Get active hospital doctors
  const doctors = useMemo(() => {
    return staff.filter((s) => s.role === 'doctor' || s.designation.toLowerCase().includes('consultant') || s.designation.toLowerCase().includes('doctor'));
  }, [staff]);

  // Inward Form State
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    doctors[0]?.id || ''
  );
  const [roomNumber, setRoomNumber] = useState('OPD Chamber 101');
  const [tokenPriority, setTokenPriority] = useState<TokenPriority>('normal');
  const [visitReason, setVisitReason] = useState('General Consultation & Health Check');
  const [inwardVitals, setInwardVitals] = useState<TokenVitals>({
    bp: '120/80',
    pulse: 74,
    temp: '98.6 F',
    spo2: 99,
    weight: '65',
    height: '',
  });
  const [bpSystolic, setBpSystolic] = useState('120');
  const [bpDiastolic, setBpDiastolic] = useState('80');

  // Auto-calculated BMI from Height (cm) & Weight (kg)
  const bmiResult = useMemo(() => {
    const h = parseFloat(String(inwardVitals.height || '').replace(/[^0-9.]/g, ''));
    const w = parseFloat(String(inwardVitals.weight || '').replace(/[^0-9.]/g, ''));
    if (!h || !w || h <= 0 || w <= 0) return null;
    const hm = h > 3 ? h / 100 : h; // Treat values > 3 as cm, otherwise meters
    const value = w / (hm * hm);
    if (!Number.isFinite(value) || value <= 0) return null;
    const rounded = value.toFixed(1);
    let label = 'Normal';
    let variant: 'info' | 'success' | 'warning' | 'danger' = 'success';
    if (value < 18.5) {
      label = 'Underweight';
      variant = 'info';
    } else if (value >= 25 && value < 30) {
      label = 'Overweight';
      variant = 'warning';
    } else if (value >= 30) {
      label = 'Obese';
      variant = 'danger';
    }
    return { value: rounded, label, variant };
  }, [inwardVitals.height, inwardVitals.weight]);

  // Quick Register Patient Form State (when search patient not found)
  const [quickPatientForm, setQuickPatientForm] = useState({
    firstName: '',
    lastName: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    age: 35,
    phone: '',
    bloodGroup: 'O+',
    address: 'Bengaluru, Karnataka',
  });

  // Complete Consultation Form State (with Prescriptions & Lab Tests)
  const [consultNotes, setConsultNotes] = useState('');
  const [consultDiagnosis, setConsultDiagnosis] = useState('');
  const [tokenRxItems, setTokenRxItems] = useState<PrescriptionItem[]>([]);
  const [tokenLabTests, setTokenLabTests] = useState<string[]>([]);
  const [tokenMedId, setTokenMedId] = useState('');
  const [tokenDosage, setTokenDosage] = useState('650mg');
  const [tokenFrequency, setTokenFrequency] = useState('1-0-1');
  const [tokenMealTiming, setTokenMealTiming] = useState<'After Food' | 'Before Food' | 'With Food' | 'Empty Stomach'>('After Food');
  const [tokenDurationDays, setTokenDurationDays] = useState(5);
  const [tokenQty, setTokenQty] = useState(10);
  const [tokenInstructions, setTokenInstructions] = useState('Take with warm water');

  // Helper to compute tablet quantity based on frequency and duration
  const calcTokenQty = (freq: string, days: number): number => {
    if (freq === '1-0-1') return Math.max(1, days * 2);
    if (freq === '1-1-1') return Math.max(1, days * 3);
    if (freq === '1-0-0' || freq === '0-0-1') return Math.max(1, days * 1);
    if (freq === '1-1-1-1') return Math.max(1, days * 4);
    if (freq === 'SOS') return 5;
    return Math.max(1, days * 2);
  };

  // Transfer Form State
  const [transferTargetDoctorId, setTransferTargetDoctorId] = useState('');
  const [transferTargetRoom, setTransferTargetRoom] = useState('');

  // Today's date string DD-MM-YYYY
  const todayStr = useMemo(() => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}-${month}-${d.getFullYear()}`;
  }, []);

  // Filtered patients for search
  const searchedPatients = useMemo(() => {
    if (!patientSearchTerm.trim()) return [];
    const term = patientSearchTerm.trim().toLowerCase();
    return patients.filter(
      (p) =>
        p.phone.includes(term) ||
        p.mrn.toLowerCase().includes(term) ||
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(term)
    );
  }, [patients, patientSearchTerm]);

  // Auto-select newly registered patient when returning from New Patient Inward page
  useEffect(() => {
    if (!preselectedPatientId) return;
    const found = patients.find((p) => p.id === preselectedPatientId);
    if (found) {
      setActiveTab('new_token');
      setSelectedPatient(found);
      setPatientSearchTerm('');
      onClearPreselectedPatient?.();
    }
  }, [preselectedPatientId, patients, onClearPreselectedPatient]);

  // Today's Tokens
  const todayTokens = useMemo(() => {
    return opdTokens.filter((t) => t.date === todayStr);
  }, [opdTokens, todayStr]);

  // Filtered Tokens for Queue view
  const filteredTokens = useMemo(() => {
    return todayTokens.filter((token) => {
      const matchDoctor =
        selectedDoctorFilter === 'all' || token.doctorId === selectedDoctorFilter;
      const matchStatus =
        statusFilter === 'all' || token.status === statusFilter;
      return matchDoctor && matchStatus;
    });
  }, [todayTokens, selectedDoctorFilter, statusFilter]);

  // Statistics
  const waitingCount = todayTokens.filter((t) => t.status === 'waiting').length;
  const inConsultCount = todayTokens.filter((t) => t.status === 'in_consultation').length;
  const completedCount = todayTokens.filter((t) => t.status === 'completed').length;
  const skippedCount = todayTokens.filter((t) => t.status === 'skipped').length;

  // Selected Doctor for Queue
  const currentDoctorObj = doctors.find((d) => d.id === selectedDoctorFilter);

  // Active Calling Token for Selected Doctor (or overall)
  const currentServingToken = useMemo(() => {
    if (selectedDoctorFilter !== 'all') {
      return (
        todayTokens.find(
          (t) => t.doctorId === selectedDoctorFilter && t.status === 'in_consultation'
        ) || null
      );
    }
    return todayTokens.find((t) => t.status === 'in_consultation') || null;
  }, [todayTokens, selectedDoctorFilter]);

  // ==========================================
  // Handlers
  // ==========================================

  // Inward token for an existing found patient
  const handleInwardExistingPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    const assignedDoc = doctors.find((d) => d.id === selectedDoctorId) || doctors[0];
    const docName = assignedDoc
      ? assignedDoc.firstName.startsWith('Dr.')
        ? `${assignedDoc.firstName} ${assignedDoc.lastName}`
        : `Dr. ${assignedDoc.firstName} ${assignedDoc.lastName}`
      : 'Dr. Duty Medical Officer';

    const bpFormatted =
      bpSystolic.trim() || bpDiastolic.trim()
        ? `${bpSystolic.trim() || '—'}/${bpDiastolic.trim() || '—'}`
        : '';

    const newToken = inwardOpdToken({
      patientId: selectedPatient.id,
      patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
      patientMrn: selectedPatient.mrn,
      patientPhone: selectedPatient.phone,
      patientAge: selectedPatient.age,
      patientGender: selectedPatient.gender,
      doctorId: assignedDoc?.id || 'staff-2',
      doctorName: docName,
      department: assignedDoc?.departmentName || 'General Medicine & OPD',
      roomNumber: roomNumber || 'OPD Chamber 101',
      priority: tokenPriority,
      reason: visitReason,
      vitals: {
        ...inwardVitals,
        bp: bpFormatted,
        weight: inwardVitals.weight ? `${inwardVitals.weight.toString().replace(/\s*kg$/i, '').trim()} kg` : '',
        height: inwardVitals.height ? `${inwardVitals.height.toString().replace(/\s*cm$/i, '').trim()} cm` : '',
        bmi: bmiResult ? `${bmiResult.value} (${bmiResult.label})` : '',
      },
      inwardedBy: `${currentUser.firstName} ${currentUser.lastName} (${currentUser.designation || 'Front Desk'})`,
    });

    setTokenToPrint(newToken);
    setIsPrintTokenModalOpen(true);
    showNotification(
      `Token ${newToken.tokenDisplay} successfully inwarded for ${selectedPatient.firstName} ${selectedPatient.lastName}! Queue #${newToken.tokenNumber}.`,
      'success'
    );
    setFeedbackMessage(
      `Token ${newToken.tokenDisplay} successfully inwarded for ${selectedPatient.firstName} ${selectedPatient.lastName}! Queue Position: #${newToken.tokenNumber}.`
    );
    setTimeout(() => setFeedbackMessage(null), 5000);

    // Reset Search & Inward state and navigate back to All Tokens page
    setSelectedPatient(null);
    setPatientSearchTerm('');
    setActiveTab('list');
  };

  // Quick Register and Inward (when search patient not found)
  const handleQuickRegisterAndInward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPatientForm.firstName || !quickPatientForm.phone) {
      alert('Please provide patient First Name and Phone number.');
      return;
    }

    // 1. Create Patient
    const newPat = addPatient({
      mrn: generateMRN(),
      firstName: quickPatientForm.firstName,
      lastName: quickPatientForm.lastName || 'Walk-in',
      gender: quickPatientForm.gender,
      dob: `01-01-${new Date().getFullYear() - Number(quickPatientForm.age || 30)}`,
      age: Number(quickPatientForm.age || 30),
      phone: quickPatientForm.phone,
      email: `${quickPatientForm.firstName.toLowerCase()}.${Date.now().toString().slice(-4)}@easycare.in`,
      address: quickPatientForm.address,
      bloodGroup: quickPatientForm.bloodGroup,
      allergies: [],
      emergencyContactName: 'Relative / Attender',
      emergencyContactPhone: quickPatientForm.phone,
      insuranceProvider: 'Self Pay / Cashless Pending',
      insurancePolicyNumber: 'OPD-DIRECT',
    });

    // 2. Inward Token
    const assignedDoc = doctors.find((d) => d.id === selectedDoctorId) || doctors[0];
    const docName = assignedDoc
      ? assignedDoc.firstName.startsWith('Dr.')
        ? `${assignedDoc.firstName} ${assignedDoc.lastName}`
        : `Dr. ${assignedDoc.firstName} ${assignedDoc.lastName}`
      : 'Dr. Duty Medical Officer';

    const newToken = inwardOpdToken({
      patientId: newPat.id,
      patientName: `${newPat.firstName} ${newPat.lastName}`,
      patientMrn: newPat.mrn,
      patientPhone: newPat.phone,
      patientAge: newPat.age,
      patientGender: newPat.gender,
      doctorId: assignedDoc?.id || 'staff-2',
      doctorName: docName,
      department: assignedDoc?.departmentName || 'General Medicine & OPD',
      roomNumber: roomNumber || 'OPD Chamber 101',
      priority: tokenPriority,
      reason: visitReason,
      vitals: inwardVitals,
      inwardedBy: `${currentUser.firstName} ${currentUser.lastName} (${currentUser.designation || 'Front Desk'})`,
    });

    setTokenToPrint(newToken);
    setIsPrintTokenModalOpen(true);
    showNotification(
      `New Patient ${newPat.firstName} registered (${newPat.mrn}) & Token ${newToken.tokenDisplay} inwarded!`,
      'success'
    );
    setFeedbackMessage(
      `New Patient ${newPat.firstName} registered (${newPat.mrn}) & Token ${newToken.tokenDisplay} inwarded!`
    );
    setTimeout(() => setFeedbackMessage(null), 5000);

    // Reset Form
    setPatientSearchTerm('');
    setQuickPatientForm({
      firstName: '',
      lastName: '',
      gender: 'Male',
      age: 35,
      phone: '',
      bloodGroup: 'O+',
      address: 'Bengaluru, Karnataka',
    });
  };

  // Doctor Token Action: Call Next Token
  const handleCallNextToken = (docId?: string) => {
    const targetDocId = docId || (selectedDoctorFilter !== 'all' ? selectedDoctorFilter : undefined);
    const nextWaiting = todayTokens.find((t) => {
      if (t.status !== 'waiting') return false;
      if (targetDocId && t.doctorId !== targetDocId) return false;
      return true;
    });

    if (!nextWaiting) {
      alert('No patients currently waiting in the queue for this doctor.');
      return;
    }

    updateOpdTokenStatus(nextWaiting.id, 'in_consultation');
    showNotification(
      `Called Token ${nextWaiting.tokenDisplay} (${nextWaiting.patientName}) to ${nextWaiting.roomNumber || 'Doctor Cabin'}!`,
      'info'
    );
    setFeedbackMessage(
      `Called Token ${nextWaiting.tokenDisplay} (${nextWaiting.patientName}) to ${nextWaiting.roomNumber || 'Doctor Cabin'}!`
    );
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  // Doctor Token Action: Complete
  const handleConfirmCompleteConsultation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenForComplete) return;

    // 1. Dispatch Prescription to Pharmacy if medications were added
    if (tokenRxItems.length > 0) {
      const totalAmount = tokenRxItems.reduce((sum, item) => {
        const med = pharmacyItems.find((m) => m.id === item.pharmacyItemId);
        return sum + (med ? med.unitPrice * item.quantity : 0);
      }, 0);

      addPrescription({
        patientId: tokenForComplete.patientId,
        patientName: tokenForComplete.patientName,
        patientMrn: tokenForComplete.patientMrn,
        doctorId: tokenForComplete.doctorId || currentUser.id,
        doctorName: tokenForComplete.doctorName || currentUser.firstName,
        date: formatDate(new Date().toISOString()),
        diagnosis: consultDiagnosis || 'OPD Clinical Consultation',
        items: tokenRxItems,
        isDispensed: false,
        totalAmount,
      });
    }

    // 2. Dispatch Diagnostic Lab Orders if lab tests were selected
    if (tokenLabTests.length > 0) {
      tokenLabTests.forEach((testId) => {
        const test = labTests.find((t) => t.id === testId);
        if (test) {
          addLabOrder({
            patientId: tokenForComplete.patientId,
            patientName: tokenForComplete.patientName,
            patientMrn: tokenForComplete.patientMrn,
            doctorName: tokenForComplete.doctorName || currentUser.firstName,
            testId: test.id,
            testName: test.name,
            specimenType: test.specimenType,
            normalRange: test.normalRange,
            unit: test.unit,
            price: test.price,
          });
        }
      });
    }

    const fullNotes = consultDiagnosis
      ? `Diagnosis: ${consultDiagnosis}. Notes: ${consultNotes || 'Consultation complete.'}${
          tokenRxItems.length > 0 ? ` (Prescribed ${tokenRxItems.length} meds)` : ''
        }${tokenLabTests.length > 0 ? ` (${tokenLabTests.length} tests ordered)` : ''}`
      : consultNotes || 'OPD Consultation finished.';

    updateOpdTokenStatus(tokenForComplete.id, 'completed', fullNotes);
    setIsCompleteModalOpen(false);

    let summaryMsg = `Consultation completed for Token ${tokenForComplete.tokenDisplay} (${tokenForComplete.patientName}).`;
    if (tokenRxItems.length > 0) summaryMsg += ` Rx sent to Pharmacy Desk.`;
    if (tokenLabTests.length > 0) summaryMsg += ` Lab tests dispatched.`;

    setFeedbackMessage(summaryMsg);
    setTokenForComplete(null);
    setConsultDiagnosis('');
    setConsultNotes('');
    setTokenRxItems([]);
    setTokenLabTests([]);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  // Doctor Token Action: Skip
  const handleSkipToken = (token: OpdToken) => {
    updateOpdTokenStatus(token.id, 'skipped', 'Patient absent when called');
    setFeedbackMessage(`Token ${token.tokenDisplay} moved to Skipped list.`);
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  // Doctor Token Action: Recall
  const handleRecallToken = (token: OpdToken) => {
    updateOpdTokenStatus(token.id, 'waiting', 'Recalled to active queue');
    setFeedbackMessage(`Token ${token.tokenDisplay} restored to Waiting queue.`);
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  // Vitals Save
  const handleSaveVitals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenForVitals) return;
    updateOpdTokenVitals(tokenForVitals.id, tokenForVitals.vitals || {});
    setIsVitalsModalOpen(false);
    setFeedbackMessage(`Vitals updated for Token ${tokenForVitals.tokenDisplay}`);
    setTokenForVitals(null);
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  // Transfer Save
  const handleSaveTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenForTransfer) return;
    const targetDoc = doctors.find((d) => d.id === transferTargetDoctorId);
    if (!targetDoc) return;

    const targetDocName = targetDoc.firstName.startsWith('Dr.')
      ? `${targetDoc.firstName} ${targetDoc.lastName}`
      : `Dr. ${targetDoc.firstName} ${targetDoc.lastName}`;

    transferOpdToken(
      tokenForTransfer.id,
      targetDoc.id,
      targetDocName,
      targetDoc.departmentName || 'Speciality OPD',
      transferTargetRoom || 'OPD Chamber 101'
    );

    setIsTransferModalOpen(false);
    setFeedbackMessage(
      `Token ${tokenForTransfer.tokenDisplay} transferred to ${targetDocName} (${transferTargetRoom || 'Chamber'})`
    );
    setTokenForTransfer(null);
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  // Toggle Fullscreen on display board
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      displayBoardRef.current?.requestFullscreen().catch((err) => console.error(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
      setIsFullscreen(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header — switches cleanly between All Tokens list, New Token page, and TV Board */}
      {activeTab === 'new_token' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedPatient(null);
                setPatientSearchTerm('');
                setActiveTab('list');
              }}
              aria-label="Back to All Tokens"
              className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                New OPD Token
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                Search an existing patient or register a new patient to issue a token.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedPatient(null);
              setPatientSearchTerm('');
              setActiveTab('list');
            }}
            className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            Back to All Tokens
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                OPD Tokens
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 tabular-nums">
                {todayStr}
              </span>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              All issued outpatient tokens, live status tracking, and token slip printing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'display_board' ? (
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className="flex items-center gap-1.5 px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                All Tokens
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('display_board')}
                className="flex items-center gap-1.5 px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <Building2 className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                Waiting TV Board
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedPatient(null);
                setPatientSearchTerm('');
                setActiveTab('new_token');
              }}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity"
            >
              <PlusCircle className="w-4 h-4" />
              New Token
            </button>
          </div>
        </div>
      )}

      {/* Floating Alert / Feedback Banner */}
      {feedbackMessage && (
        <div className="p-3.5 bg-white dark:bg-zinc-950 border border-blue-200 dark:border-blue-900 rounded-md text-xs text-blue-700 dark:text-blue-300 font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-500 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPI Strip (only on All Tokens page) */}
      {activeTab === 'list' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title="Total Tokens Today"
            value={todayTokens.length}
            subtitle={`inwarded on ${todayStr}`}
            icon={Ticket}
            color="blue"
          />
          <StatCard
            title="Waiting in Queue"
            value={waitingCount}
            subtitle="in waiting room"
            icon={Clock}
            color="amber"
          />
          <StatCard
            title="In Consultation"
            value={inConsultCount}
            subtitle="inside doctor cabin"
            icon={Stethoscope}
            color="purple"
          />
          <StatCard
            title="Consulted & Done"
            value={completedCount}
            subtitle="Rx / tests issued"
            icon={CheckCircle2}
            color="emerald"
          />
        </div>
      )}

      {/* ============================================================ */}
      {/* PAGE 1: ALL OPD TOKENS LIST (DEFAULT)                        */}
      {/* ============================================================ */}
      {activeTab === 'list' && (
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                All OPD Tokens
              </h2>
              <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
                {opdTokens.length}
              </span>
            </div>
          </div>

          <div className="overflow-auto max-h-[calc(100vh-340px)] min-h-[280px]">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
                <tr>
                  <th className="py-3 px-4 w-14 text-center">S.No</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor &amp; Dept</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {opdTokens.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 px-4 text-center">
                      <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-2.5">
                        <Ticket className="w-5 h-5 text-zinc-400" />
                      </div>
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        No data found
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Click New Token to search or register a patient and issue a token.
                      </p>
                    </td>
                  </tr>
                ) : (
                  opdTokens.map((tok, idx) => {
                    const pat = patients.find((p) => p.id === tok.patientId);
                    const statusVariant =
                      tok.status === 'completed'
                        ? 'success'
                        : tok.status === 'in_consultation'
                        ? 'info'
                        : tok.status === 'waiting'
                        ? 'warning'
                        : 'neutral';
                    const priorityVariant =
                      tok.priority === 'emergency'
                        ? 'danger'
                        : tok.priority === 'senior_citizen'
                        ? 'purple'
                        : tok.priority === 'follow_up'
                        ? 'info'
                        : 'neutral';

                    return (
                      <tr
                        key={tok.id}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                      >
                        <td className="py-3 px-4 text-center text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 px-2 py-0.5 rounded">
                            {tok.tokenDisplay}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            {pat?.photoUrl ? (
                              <img
                                src={pat.photoUrl}
                                alt={tok.patientName}
                                className="w-8 h-8 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-[11px] flex items-center justify-center shrink-0">
                                {tok.patientName
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((s) => s[0]?.toUpperCase() || '')
                                  .join('')}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-zinc-900 dark:text-white truncate">
                                {tok.patientName}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                                {tok.patientMrn} · {tok.patientPhone}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-zinc-800 dark:text-zinc-200">
                            {tok.doctorName}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {tok.department}
                            {tok.roomNumber ? ` · ${tok.roomNumber}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Badge variant={priorityVariant} size="sm">
                            {tok.priority.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 tabular-nums">
                          <p>{tok.date}</p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-500">{tok.time}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Badge variant={statusVariant} size="sm">
                            {tok.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setTokenToPrint(tok);
                              setIsPrintTokenModalOpen(true);
                            }}
                            title="Print Token Slip"
                            className="px-2.5 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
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
      )}

      {/* ============================================================ */}
      {/* PAGE 2: NEW OPD TOKEN (SEARCH OR REGISTER -> ISSUE TOKEN)    */}
      {/* ============================================================ */}
      {activeTab === 'new_token' && (
        <div className="space-y-6">
          {/* Patient Search Bar (hidden once patient is selected) */}
          {!selectedPatient && (
          <div className="bg-white dark:bg-zinc-950 p-5 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <h2 className="text-sm font-medium text-zinc-900 dark:text-white mb-1 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Search Patient by Phone Number, MRN/UHID, or Full Name
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
              Search an existing patient to issue a token. If not found, you can register and issue a token.
            </p>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={patientSearchInputRef}
                type="text"
                autoFocus
                placeholder="Type patient phone (e.g. 98451), MRN (e.g. MRN-2026-1001), or name..."
                value={patientSearchTerm}
                onChange={(e) => {
                  setPatientSearchTerm(e.target.value);
                  if (selectedPatient) setSelectedPatient(null);
                }}
                className="w-full pl-10 pr-14 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
              {patientSearchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setPatientSearchTerm('');
                    setSelectedPatient(null);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 text-xs font-medium"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Search Results List (if search term entered) */}
            {patientSearchTerm.trim() && (
              <div className="mt-4 border border-zinc-200 dark:border-zinc-800 rounded-md overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-800">
                {searchedPatients.length > 0 ? (
                  <>
                    <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 uppercase flex items-center justify-between">
                      <span>Found {searchedPatients.length} Existing Patient(s)</span>
                      <span className="text-blue-600 dark:text-blue-400">Click to Select Patient</span>
                    </div>
                    {searchedPatients.map((pat) => (
                      <div
                        key={pat.id}
                        onClick={() => handleSelectPatient(pat)}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60 bg-white dark:bg-zinc-950"
                      >
                        <div className="flex items-center gap-3">
                          {pat.photoUrl ? (
                            <img
                              src={pat.photoUrl}
                              alt={`${pat.firstName} ${pat.lastName}`}
                              className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-medium text-xs uppercase shrink-0">
                              {pat.firstName[0]}
                              {pat.lastName[0]}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-zinc-900 dark:text-white text-xs">
                                {pat.firstName} {pat.lastName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono">
                                {pat.mrn}
                              </span>
                              <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                                {pat.gender}
                                {pat.age > 0 ? `, ${pat.age} yrs` : ''}
                                {pat.bloodGroup ? ` · Blood: ${pat.bloodGroup}` : ''}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-3">
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-zinc-400" />
                                {pat.phone}
                              </span>
                              <span className="truncate">{pat.address}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPatient(pat);
                          }}
                          className="px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1 transition-all shrink-0 bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-zinc-700 dark:text-zinc-200 hover:text-blue-700 dark:hover:text-blue-400"
                        >
                          Select Patient
                        </button>
                      </div>
                    ))}
                  </>
                ) : (
                  /* Patient Not Found Banner with Register & Token Action */
                  <div className="p-4 bg-zinc-50 dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
                      <div>
                        <span className="font-medium text-xs text-zinc-900 dark:text-white">
                          No data found matching &ldquo;{patientSearchTerm}&rdquo;
                        </span>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Click Register Patient &amp; Issue Token to go to the New Patient Inward page.
                        </p>
                      </div>
                    </div>
                    {onAddPatient && (
                      <button
                        type="button"
                        onClick={onAddPatient}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium transition-opacity"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Register Patient &amp; Issue Token
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          )}

          {/* Condition 1: Patient Found & Selected -> Clean Inward Token Card (Add Patient UI style) */}
          {selectedPatient && (
            <form
              onSubmit={handleInwardExistingPatient}
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden"
            >
              {/* Card Header */}
              <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  {selectedPatient.photoUrl ? (
                    <img
                      src={selectedPatient.photoUrl}
                      alt={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
                      className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-sm flex items-center justify-center shrink-0">
                      {selectedPatient.firstName?.[0] || ''}
                      {selectedPatient.lastName?.[0] || ''}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-medium text-zinc-900 dark:text-white truncate">
                        Step 2: Inward OPD Token for {selectedPatient.firstName} {selectedPatient.lastName}
                      </h3>
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                        {selectedPatient.mrn}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {selectedPatient.gender}
                      {selectedPatient.age > 0 ? ` · ${selectedPatient.age} yrs` : ''} · {selectedPatient.phone}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleChangePatient}
                  className="self-start sm:self-auto px-3 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Change Patient
                </button>
              </div>

              {/* Form Body */}
              <div className="p-5 sm:p-6 space-y-5">
                {/* Consulting Doctor & Priority (OPD Chamber removed) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Consulting Doctor &amp; Speciality <span className="text-rose-500">*</span>
                    </label>
                    <SearchableSelect
                      value={selectedDoctorId}
                      onChange={(val) => {
                        setSelectedDoctorId(val);
                        const doc = doctors.find((d) => d.id === val);
                        if (doc?.departmentName?.includes('Cardiology')) setRoomNumber('OPD Chamber 101');
                        else if (doc?.departmentName?.includes('Emergency')) setRoomNumber('OPD Chamber 204');
                        else setRoomNumber('OPD Chamber 302');
                      }}
                      placeholder="Select consulting doctor..."
                      searchPlaceholder="Search doctor or department..."
                      ariaLabel="Consulting Doctor & Speciality"
                      options={doctors.map((doc) => ({
                        value: doc.id,
                        label: doc.firstName.startsWith('Dr.')
                          ? `${doc.firstName} ${doc.lastName}`
                          : `Dr. ${doc.firstName} ${doc.lastName}`,
                        sublabel: doc.departmentName || doc.specialization,
                      }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Queue Priority
                    </label>
                    <SearchableSelect
                      value={tokenPriority}
                      onChange={(val) => setTokenPriority(val as TokenPriority)}
                      placeholder="Select priority..."
                      searchPlaceholder="Search priority..."
                      ariaLabel="Queue Priority"
                      options={[
                        { value: 'normal', label: 'Normal Walk-in' },
                        { value: 'senior_citizen', label: 'Senior Citizen / Geriatric (Fast-track)' },
                        { value: 'emergency', label: 'Emergency / Acute Triage' },
                        { value: 'follow_up', label: 'Follow-up / Report Review' },
                      ]}
                    />
                  </div>
                </div>

                {/* Reason for Visit */}
                <div>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Chief Complaint / Reason for Visit <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={visitReason}
                    onChange={(e) => setVisitReason(e.target.value)}
                    placeholder="e.g. Fever for 3 days, chest heaviness, routine BP check..."
                    className="w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>

                {/* Preliminary Vitals Section */}
                <div className="border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 rounded-lg p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Preliminary Reception Vitals (Optional)
                    </span>
                    {bmiResult && (
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 text-xs">
                        <span className="text-zinc-500 dark:text-zinc-400">BMI:</span>
                        <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                          {bmiResult.value}
                        </span>
                        <Badge variant={bmiResult.variant} size="sm">
                          {bmiResult.label}
                        </Badge>
                      </div>
                    )}
                  </div>

                  {/* Row 1: Blood Pressure (2 input boxes), Pulse, Temperature, SpO2 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Blood Pressure (mmHg)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={300}
                          placeholder="120"
                          aria-label="Systolic Blood Pressure"
                          value={bpSystolic}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBpSystolic(val);
                            setInwardVitals({
                              ...inwardVitals,
                              bp: val || bpDiastolic ? `${val}/${bpDiastolic}` : '',
                            });
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 text-center tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                        />
                        <span className="text-zinc-400 font-medium">/</span>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          placeholder="80"
                          aria-label="Diastolic Blood Pressure"
                          value={bpDiastolic}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBpDiastolic(val);
                            setInwardVitals({
                              ...inwardVitals,
                              bp: bpSystolic || val ? `${bpSystolic}/${val}` : '',
                            });
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 text-center tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Pulse (BPM)
                      </label>
                      <input
                        type="number"
                        placeholder="72"
                        value={inwardVitals.pulse ?? ''}
                        onChange={(e) =>
                          setInwardVitals({
                            ...inwardVitals,
                            pulse: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Temperature
                      </label>
                      <input
                        type="text"
                        placeholder="98.6 F"
                        value={inwardVitals.temp || ''}
                        onChange={(e) => setInwardVitals({ ...inwardVitals, temp: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        SpO2 (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="99"
                        value={inwardVitals.spo2 ?? ''}
                        onChange={(e) =>
                          setInwardVitals({
                            ...inwardVitals,
                            spo2: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Row 2: Height, Weight & Auto-calculated BMI */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Height (cm)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        placeholder="e.g. 170"
                        value={inwardVitals.height || ''}
                        onChange={(e) => setInwardVitals({ ...inwardVitals, height: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        placeholder="e.g. 65"
                        value={inwardVitals.weight || ''}
                        onChange={(e) => setInwardVitals({ ...inwardVitals, weight: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        BMI (Auto-calculated)
                      </label>
                      <div className="h-[38px] px-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md flex items-center justify-between gap-2 text-sm">
                        {bmiResult ? (
                          <>
                            <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                              {bmiResult.value} kg/m²
                            </span>
                            <Badge variant={bmiResult.variant} size="sm">
                              {bmiResult.label}
                            </Badge>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-400 dark:text-zinc-500">
                            Enter height &amp; weight
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean Footer Bar matching Add Patient UI */}
              <div className="border-t border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-end gap-3 bg-zinc-50/60 dark:bg-zinc-900/40">
                <button
                  type="button"
                  onClick={handleChangePatient}
                  className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white transition-opacity inline-flex items-center gap-2"
                >
                  <Ticket className="w-4 h-4" />
                  Generate &amp; Inward OPD Token
                </button>
              </div>
            </form>
          )}

        </div>
      )}

      {/* ============================================================ */}
      {/* WAITING HALL TV / QUEUE DISPLAY BOARD                        */}
      {/* ============================================================ */}
      {activeTab === 'display_board' && (
        <div
          ref={displayBoardRef}
          className={`space-y-6 ${
            isFullscreen ? 'bg-zinc-950 text-white p-8 overflow-y-auto min-h-screen' : ''
          }`}
        >
          {/* TV Display Header (fixed crisp contrast) */}
          <div className="bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight !text-white">
                  {hospitalProfile.appName || 'Easy Care'} — OPD Live Queue Display Board
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Real-time Doctor Queue, Current Patient &amp; Completed Counts · {todayStr}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right font-mono hidden sm:block">
                <div className="text-base font-semibold text-blue-400 tabular-nums">
                  {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className="text-[11px] text-zinc-400">{hospitalProfile.appName || 'Easy Care'} OPD</div>
              </div>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-md text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen TV Mode'}
              </button>
            </div>
          </div>

          {/* Doctor Live Queue Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => {
              const docTodayTokens = todayTokens.filter((t) => t.doctorId === doc.id);
              const activeDocToken = docTodayTokens.find((t) => t.status === 'in_consultation');
              const waitingDocTokens = docTodayTokens.filter((t) => t.status === 'waiting');
              const completedDocCount = docTodayTokens.filter((t) => t.status === 'completed').length;
              const waitingCountForDoc = waitingDocTokens.length;

              return (
                <div
                  key={doc.id}
                  className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col"
                >
                  {/* Doctor Card Header */}
                  <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                        {doc.firstName.startsWith('Dr.')
                          ? `${doc.firstName} ${doc.lastName}`
                          : `Dr. ${doc.firstName} ${doc.lastName}`}
                      </h4>
                      <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5 truncate">
                        {doc.departmentName || doc.specialization}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 shrink-0">
                      Chamber 10{doc.id.slice(-1) || '1'}
                    </span>
                  </div>

                  {/* Per-Doctor Live Counts: Waiting / Serving / Completed */}
                  <div className="grid grid-cols-3 divide-x divide-zinc-200 dark:divide-zinc-800 border-b border-zinc-200 dark:border-zinc-800">
                    <div className="p-3 text-center">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Waiting
                      </p>
                      <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                        {waitingCountForDoc}
                      </p>
                    </div>
                    <div className="p-3 text-center">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Serving
                      </p>
                      <p className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5 tabular-nums">
                        {activeDocToken ? activeDocToken.tokenDisplay : '—'}
                      </p>
                    </div>
                    <div className="p-3 text-center">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Completed
                      </p>
                      <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                        {completedDocCount}
                      </p>
                    </div>
                  </div>

                  {/* Current Patient Box */}
                  <div className="p-5 text-center border-b border-zinc-200 dark:border-zinc-800 bg-blue-50/40 dark:bg-blue-950/15 flex-1 flex flex-col items-center justify-center min-h-[120px]">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                      Current Patient
                    </span>
                    {activeDocToken ? (
                      <div className="space-y-1">
                        <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {activeDocToken.tokenDisplay}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-white text-base">
                          {activeDocToken.patientName}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          Inside Cabin · Call Time: {activeDocToken.calledAt || activeDocToken.time}
                        </div>
                      </div>
                    ) : (
                      <div className="py-2">
                        <span className="text-2xl font-mono block font-semibold text-zinc-300 dark:text-zinc-700">
                          —
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          No active patient right now
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Waiting Queue List */}
                  <div className="p-4 bg-zinc-50/60 dark:bg-zinc-900/40 text-xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-zinc-600 dark:text-zinc-400 text-[11px] uppercase tracking-wider">
                        Waiting Queue
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-400 tabular-nums">
                        {waitingCountForDoc} waiting
                      </span>
                    </div>

                    {waitingDocTokens.length > 0 ? (
                      <div className="space-y-1.5">
                        {waitingDocTokens.slice(0, 5).map((nextT, idx) => (
                          <div
                            key={nextT.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white dark:bg-zinc-950 rounded-md border border-zinc-200 dark:border-zinc-800"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                                #{idx + 1}
                              </span>
                              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                                {nextT.tokenDisplay}
                              </span>
                              <span className="text-zinc-800 dark:text-zinc-200 truncate">
                                {nextT.patientName}
                              </span>
                            </div>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                              {nextT.time}
                            </span>
                          </div>
                        ))}
                        {waitingDocTokens.length > 5 && (
                          <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400 pt-1">
                            +{waitingDocTokens.length - 5} more waiting
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-zinc-400 dark:text-zinc-500 text-[11px] py-1">
                        No pending queue.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: PRINTABLE OPD TOKEN SLIP                             */}
      {/* ============================================================ */}
      {isPrintTokenModalOpen && tokenToPrint && (
        <Modal
          isOpen={isPrintTokenModalOpen}
          onClose={() => setIsPrintTokenModalOpen(false)}
          title="OPD Consultation Token Slip"
          subtitle={`Issued on ${tokenToPrint.date} at ${tokenToPrint.time}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs font-medium">
            {/* Printable Slip Container */}
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 bg-white space-y-4 text-center">
              {/* Slip Header */}
              <div className="border-b border-slate-200 pb-3">
                <h3 className="font-extrabold text-base text-slate-900 uppercase tracking-tight">
                  {hospitalProfile.hospitalName || 'Easy Care Super-Speciality Hospital'}
                </h3>
                <p className="text-[10px] text-slate-500">
                  {hospitalProfile.tagline || 'Excellence in Patient Care & Clinical Service'} &bull; Phone: {hospitalProfile.phone || '+91 80 4455 0000'}
                </p>
                <div className="inline-block mt-1 px-2.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                  OUTPATIENT CONSULTATION TOKEN SLIP
                </div>
              </div>

              {/* Huge Token Display */}
              <div className="py-2">
                <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">YOUR TOKEN NUMBER</span>
                <div className="text-5xl font-black font-mono text-sky-600 my-1">
                  {tokenToPrint.tokenDisplay}
                </div>
                <span className="text-xs text-slate-500 font-semibold">
                  Queue Position Today: #{tokenToPrint.tokenNumber}
                </span>
              </div>

              {/* Patient & Doctor Table */}
              <div className="border-t border-b border-slate-200 py-3 text-left space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient Name:</span>
                  <span className="font-bold text-slate-900">{tokenToPrint.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">MRN / UHID:</span>
                  <span className="font-mono font-bold text-slate-800">{tokenToPrint.patientMrn}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Age / Gender:</span>
                  <span className="font-semibold text-slate-800">{tokenToPrint.patientAge} Yrs / {tokenToPrint.patientGender}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone:</span>
                  <span className="font-semibold text-slate-800">{tokenToPrint.patientPhone}</span>
                </div>
                <div className="border-t border-slate-100 pt-2 flex justify-between">
                  <span className="text-slate-500">Doctor Assigned:</span>
                  <span className="font-bold text-indigo-700">{tokenToPrint.doctorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">OPD Chamber / Room:</span>
                  <span className="font-bold text-slate-900">{tokenToPrint.roomNumber || 'Room 101'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department:</span>
                  <span className="font-semibold text-slate-700">{tokenToPrint.department}</span>
                </div>
                {tokenToPrint.vitals && (
                  <div className="border-t border-slate-100 pt-1 text-[11px] text-slate-600 flex justify-between">
                    <span>Recorded Vitals:</span>
                    <span className="font-mono">BP {tokenToPrint.vitals.bp || '—'} &bull; Pulse {tokenToPrint.vitals.pulse || '—'} &bull; Temp {tokenToPrint.vitals.temp || '—'}</span>
                  </div>
                )}
              </div>

              {/* Instructions */}
              <div className="text-[10px] text-slate-400 space-y-0.5">
                <p>&bull; Please wait comfortably in the designated waiting hall.</p>
                <p>&bull; Watch the live display screen for your token call number.</p>
                <p>&bull; Inwarded By: {tokenToPrint.inwardedBy} at {tokenToPrint.time}</p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                Print Token Thermal Slip
              </button>

              <button
                type="button"
                onClick={() => setIsPrintTokenModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-semibold"
              >
                Done / Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* MODAL: COMPLETE CONSULTATION (DOCTOR)                       */}
      {/* ============================================================ */}
      {isCompleteModalOpen && tokenForComplete && (
        <Modal
          isOpen={isCompleteModalOpen}
          onClose={() => setIsCompleteModalOpen(false)}
          title={`Complete Consultation - Token ${tokenForComplete.tokenDisplay}`}
          subtitle={`Patient: ${tokenForComplete.patientName} • Doctor: ${tokenForComplete.doctorName}`}
          maxWidth="lg"
        >
          <form onSubmit={handleConfirmCompleteConsultation} className="space-y-4 text-xs font-medium">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Clinical Diagnosis</label>
                <input
                  type="text"
                  placeholder="e.g. Acute Bronchitis, Essential Hypertension..."
                  value={consultDiagnosis}
                  onChange={(e) => setConsultDiagnosis(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Doctor Consultation Notes</label>
                <input
                  type="text"
                  placeholder="Advice, findings, follow-up..."
                  value={consultNotes}
                  onChange={(e) => setConsultNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Prescribe Medications Section (Tablets with 1-0-1 and Before/After Food) */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <Pill className="w-4 h-4 text-teal-600" /> Prescribe Tablets (Will Route to Pharmacy Desk)
                </span>
                <span className="text-[10px] text-teal-700 font-bold bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                  {tokenRxItems.length} tablets added
                </span>
              </div>

              {/* Drug Row Form */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs bg-white p-2.5 rounded-lg border border-slate-200">
                <div className="sm:col-span-5">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Medicine / Tablet</label>
                  <select
                    value={tokenMedId}
                    onChange={(e) => {
                      setTokenMedId(e.target.value);
                      const m = pharmacyItems.find((x) => x.id === e.target.value);
                      if (m) {
                        if (m.name.toLowerCase().includes('dolo') || m.name.toLowerCase().includes('paracetamol')) {
                          setTokenDosage('650mg');
                          setTokenFrequency('1-0-1');
                          setTokenMealTiming('After Food');
                          setTokenInstructions('Take after food for fever or pain');
                        } else if (m.name.toLowerCase().includes('panto')) {
                          setTokenDosage('40mg');
                          setTokenFrequency('1-0-0');
                          setTokenMealTiming('Before Food');
                          setTokenInstructions('Take early morning before food');
                        }
                      }
                    }}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="">-- Choose Tablet / Drug --</option>
                    {pharmacyItems.map((med) => (
                      <option key={med.id} value={med.id}>
                        {med.name} (MRP: {formatCurrency(med.unitPrice)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Frequency</label>
                  <select
                    value={tokenFrequency}
                    onChange={(e) => {
                      setTokenFrequency(e.target.value);
                      setTokenQty(calcTokenQty(e.target.value, tokenDurationDays));
                    }}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                  >
                    <option value="1-0-1">1-0-1 (Morning & Night)</option>
                    <option value="1-1-1">1-1-1 (Thrice a day)</option>
                    <option value="1-0-0">1-0-0 (Morning only)</option>
                    <option value="0-0-1">0-0-1 (Night only)</option>
                    <option value="1-1-1-1">1-1-1-1 (4 times daily)</option>
                    <option value="SOS">SOS (As needed)</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Meal Timing</label>
                  <select
                    value={tokenMealTiming}
                    onChange={(e) => setTokenMealTiming(e.target.value as any)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-teal-800"
                  >
                    <option value="After Food">After Food (Post Cibum)</option>
                    <option value="Before Food">Before Food (Ante Cibum)</option>
                    <option value="With Food">With Food</option>
                    <option value="Empty Stomach">Empty Stomach</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Duration (Days)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={tokenDurationDays}
                    onChange={(e) => {
                      const d = Number(e.target.value) || 1;
                      setTokenDurationDays(d);
                      setTokenQty(calcTokenQty(tokenFrequency, d));
                    }}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-bold"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Total Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={tokenQty}
                    onChange={(e) => setTokenQty(Number(e.target.value) || 1)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-extrabold text-teal-800"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Instructions</label>
                  <input
                    type="text"
                    placeholder="e.g. Take with warm water"
                    value={tokenInstructions}
                    onChange={(e) => setTokenInstructions(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs"
                  />
                </div>

                <div className="sm:col-span-2 flex items-end">
                  <button
                    type="button"
                    disabled={!tokenMedId}
                    onClick={() => {
                      const med = pharmacyItems.find((m) => m.id === tokenMedId);
                      if (!med) return;
                      const newItem: PrescriptionItem = {
                        pharmacyItemId: med.id,
                        medicineName: med.name,
                        dosage: tokenDosage,
                        frequency: tokenFrequency,
                        mealTiming: tokenMealTiming,
                        durationDays: tokenDurationDays,
                        quantity: tokenQty,
                        instructions: tokenInstructions,
                      };
                      setTokenRxItems([...tokenRxItems, newItem]);
                      setTokenMedId('');
                    }}
                    className="w-full py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1 shadow-xs"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              {/* Table of added medicines */}
              {tokenRxItems.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-[10px] font-bold text-slate-600 uppercase">
                      <tr>
                        <th className="py-1.5 px-2.5">Medicine</th>
                        <th className="py-1.5 px-2.5">Schedule</th>
                        <th className="py-1.5 px-2.5">Timing</th>
                        <th className="py-1.5 px-2.5">Qty</th>
                        <th className="py-1.5 px-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tokenRxItems.map((it, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-2.5 font-bold text-slate-800">{it.medicineName} ({it.dosage})</td>
                          <td className="py-1.5 px-2.5 font-mono text-teal-800 font-bold">{it.frequency}</td>
                          <td className="py-1.5 px-2.5">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              it.mealTiming === 'Before Food'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}>
                              {it.mealTiming || 'After Food'}
                            </span>
                          </td>
                          <td className="py-1.5 px-2.5 font-bold">{it.quantity}</td>
                          <td className="py-1.5 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setTokenRxItems(tokenRxItems.filter((_, i) => i !== idx))}
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Diagnostic Lab Tests Picker */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4 text-sky-600" /> Order Diagnostic Pathology / Radiology Tests
                </span>
                <span className="text-[10px] text-sky-700 font-bold bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                  {tokenLabTests.length} tests selected
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                {labTests.slice(0, 8).map((t) => {
                  const isChecked = tokenLabTests.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setTokenLabTests(tokenLabTests.filter((id) => id !== t.id));
                        } else {
                          setTokenLabTests([...tokenLabTests, t.id]);
                        }
                      }}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        isChecked
                          ? 'bg-sky-50 border-sky-400 text-sky-950 shadow-xs'
                          : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <div className="font-bold text-[11px] truncate">{t.name}</div>
                      <div className="text-[10px] text-slate-400">{formatCurrency(t.price)}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="text-[11px] text-slate-500">
                Will forward prescriptions to <strong>Pharmacy Desk</strong> & orders to <strong>Lab</strong>.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCompleteModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finish & Route to Pharmacy
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* MODAL: UPDATE VITALS                                         */}
      {/* ============================================================ */}
      {isVitalsModalOpen && tokenForVitals && (
        <Modal
          isOpen={isVitalsModalOpen}
          onClose={() => setIsVitalsModalOpen(false)}
          title={`Update Vitals for Token ${tokenForVitals.tokenDisplay}`}
          subtitle={`Patient: ${tokenForVitals.patientName} (${tokenForVitals.patientMrn})`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveVitals} className="space-y-4 text-xs font-medium">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Blood Pressure (BP)</label>
                <input
                  type="text"
                  placeholder="120/80"
                  value={tokenForVitals.vitals?.bp || ''}
                  onChange={(e) =>
                    setTokenForVitals({
                      ...tokenForVitals,
                      vitals: { ...tokenForVitals.vitals, bp: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Pulse Rate (BPM)</label>
                <input
                  type="number"
                  placeholder="72"
                  value={tokenForVitals.vitals?.pulse || ''}
                  onChange={(e) =>
                    setTokenForVitals({
                      ...tokenForVitals,
                      vitals: { ...tokenForVitals.vitals, pulse: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Temperature</label>
                <input
                  type="text"
                  placeholder="98.6 F"
                  value={tokenForVitals.vitals?.temp || ''}
                  onChange={(e) =>
                    setTokenForVitals({
                      ...tokenForVitals,
                      vitals: { ...tokenForVitals.vitals, temp: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Oxygen Saturation (SpO2 %)</label>
                <input
                  type="number"
                  placeholder="99"
                  value={tokenForVitals.vitals?.spo2 || ''}
                  onChange={(e) =>
                    setTokenForVitals({
                      ...tokenForVitals,
                      vitals: { ...tokenForVitals.vitals, spo2: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-slate-700 font-semibold mb-1">Weight</label>
                <input
                  type="text"
                  placeholder="e.g. 68 kg"
                  value={tokenForVitals.vitals?.weight || ''}
                  onChange={(e) =>
                    setTokenForVitals({
                      ...tokenForVitals,
                      vitals: { ...tokenForVitals.vitals, weight: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsVitalsModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-xs"
              >
                Save Vitals
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* MODAL: TRANSFER TOKEN TO ANOTHER DOCTOR                     */}
      {/* ============================================================ */}
      {isTransferModalOpen && tokenForTransfer && (
        <Modal
          isOpen={isTransferModalOpen}
          onClose={() => setIsTransferModalOpen(false)}
          title={`Transfer Token ${tokenForTransfer.tokenDisplay}`}
          subtitle={`Current: ${tokenForTransfer.doctorName} &bull; Patient: ${tokenForTransfer.patientName}`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveTransfer} className="space-y-4 text-xs font-medium">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Transfer to Doctor *</label>
              <select
                value={transferTargetDoctorId}
                onChange={(e) => {
                  setTransferTargetDoctorId(e.target.value);
                  const doc = doctors.find((d) => d.id === e.target.value);
                  if (doc?.departmentName?.includes('Cardiology')) setTransferTargetRoom('OPD Chamber 101');
                  else if (doc?.departmentName?.includes('Emergency')) setTransferTargetRoom('OPD Chamber 204');
                  else setTransferTargetRoom('OPD Chamber 302');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-500"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.firstName.startsWith('Dr.') ? `${doc.firstName} ${doc.lastName}` : `Dr. ${doc.firstName} ${doc.lastName}`} ({doc.departmentName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Target Chamber / Room</label>
              <input
                type="text"
                required
                value={transferTargetRoom}
                onChange={(e) => setTransferTargetRoom(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-4 h-4" />
                Confirm Transfer
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
