import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  FileText,
  Activity,
  Phone,
  MapPin,
  AlertCircle,
  Eye,
  CheckCircle,
  Ticket,
  Pencil,
  BedDouble,
  UserCheck,
  Calendar,
  Droplets,
  X,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useNotification } from '../../context/NotificationContext';
import { Patient } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { PhotoPreviewModal } from '../common/PhotoPreviewModal';
import { SearchableSelect } from '../common/SearchableSelect';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { NewPatientInwardPage, PatientInwardFormData } from './NewPatientInwardPage';
import { generateMRN, formatDate } from '../../lib/utils';

interface PatientsViewProps {
  openInwardSignal?: number;
  patientsListSignal?: number;
  onPatientCreated?: (patientId: string) => void;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Other'];

export const PatientsView: React.FC<PatientsViewProps> = ({
  openInwardSignal = 0,
  patientsListSignal = 0,
  onPatientCreated,
}) => {
  const { patients, addPatient, updatePatient, prescriptions, labOrders, beds, inwardOpdToken, staff } =
    useHospital();
  const { showNotification } = useNotification();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [selectedMaritalStatus, setSelectedMaritalStatus] = useState<string>('all');
  const [isInwardModalOpen, setIsInwardModalOpen] = useState(() => openInwardSignal > 0);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [recentlySavedPatient, setRecentlySavedPatient] = useState<{
    patient: Patient;
    action: 'created' | 'updated';
  } | null>(null);
  const [activeEmrPatient, setActiveEmrPatient] = useState<Patient | null>(null);
  const [tokenPatientTarget, setTokenPatientTarget] = useState<Patient | null>(null);
  const [issueDoctorId, setIssueDoctorId] = useState('');
  const [issueReason, setIssueReason] = useState('General Consultation & Health Check');
  const [tokenFeedback, setTokenFeedback] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const doctors = React.useMemo(() => {
    return staff.filter(
      (s) =>
        s.role === 'doctor' ||
        s.designation.toLowerCase().includes('consultant') ||
        s.designation.toLowerCase().includes('doctor')
    );
  }, [staff]);

  const createEmptyFormData = (): PatientInwardFormData => ({
    name: '',
    relationType: '',
    guardianName: '',
    gender: 'Male',
    age: '',
    dob: '',
    maritalStatus: '',
    phone: '',
    emergencyContactPhone: '',
    bloodGroup: 'O+',
    address: '',
    photoUrl: '',
    email: '',
    allergies: '',
    emergencyContactName: '',
    insuranceProvider: '',
    insurancePolicyNumber: '',
    referredDoctorName: '',
    referredHospitalName: '',
  });

  // Patient Create / Update Form State
  const [formData, setFormData] = useState<PatientInwardFormData>(createEmptyFormData);

  useEffect(() => {
    if (openInwardSignal > 0) {
      setEditingPatient(null);
      setFormData(createEmptyFormData());
      setActiveEmrPatient(null);
      setIsInwardModalOpen(true);
    }
  }, [openInwardSignal]);

  useEffect(() => {
    if (patientsListSignal > 0 && openInwardSignal === 0) {
      setEditingPatient(null);
      setIsInwardModalOpen(false);
    }
  }, [patientsListSignal, openInwardSignal]);

  const handleOpenInwardModal = () => {
    setEditingPatient(null);
    setFormData(createEmptyFormData());
    setIsInwardModalOpen(true);
  };

  const handleOpenEditModal = (patient: Patient) => {
    setActiveEmrPatient(null);
    setEditingPatient(patient);
    const fullName = [patient.firstName, patient.lastName].filter(Boolean).join(' ').trim();
    setFormData({
      name: fullName,
      relationType: patient.relationType || '',
      guardianName: patient.guardianName || '',
      gender: patient.gender || 'Male',
      age: patient.age ? String(patient.age) : '',
      dob: patient.dob ? formatDate(patient.dob) : '',
      maritalStatus: patient.maritalStatus || '',
      phone: patient.phone || '',
      emergencyContactPhone: patient.emergencyContactPhone || '',
      bloodGroup: patient.bloodGroup || '',
      address: patient.address || '',
      photoUrl: patient.photoUrl || '',
      email: patient.email || '',
      allergies: (patient.allergies || []).join(', '),
      emergencyContactName: patient.emergencyContactName || '',
      insuranceProvider: patient.insuranceProvider || '',
      insurancePolicyNumber: patient.insurancePolicyNumber || '',
      referredDoctorName: patient.referredDoctorName || '',
      referredHospitalName: patient.referredHospitalName || '',
    });
    setIsInwardModalOpen(true);
  };

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    selectedBloodGroup !== 'all' ||
    selectedGender !== 'all' ||
    selectedMaritalStatus !== 'all';

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedBloodGroup('all');
    setSelectedGender('all');
    setSelectedMaritalStatus('all');
  };

  const filteredPatients = patients.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
      (p.guardianName || '').toLowerCase().includes(q) ||
      p.mrn.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      (p.emergencyContactPhone || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q) ||
      (p.referredDoctorName || '').toLowerCase().includes(q) ||
      (p.referredHospitalName || '').toLowerCase().includes(q);

    const matchesBlood = selectedBloodGroup === 'all' || p.bloodGroup === selectedBloodGroup;
    const matchesGender = selectedGender === 'all' || p.gender === selectedGender;
    const matchesMarital =
      selectedMaritalStatus === 'all' ||
      (p.maritalStatus || '').toLowerCase() === selectedMaritalStatus.toLowerCase();

    return matchesSearch && matchesBlood && matchesGender && matchesMarital;
  });

  // Summary Metrics
  const admittedCount = patients.filter((p) => beds.some((b) => b.currentPatientId === p.id)).length;
  const opdCount = Math.max(0, patients.length - admittedCount);
  const todayStr = formatDate(new Date().toISOString());
  const registeredTodayCount = patients.filter(
    (p) => p.registeredDate && formatDate(p.registeredDate) === todayStr
  ).length;

  const handleIssueTokenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenPatientTarget) return;

    const assignedDoc = doctors.find((d) => d.id === issueDoctorId) || doctors[0];
    const docName = assignedDoc
      ? assignedDoc.firstName.startsWith('Dr.')
        ? `${assignedDoc.firstName} ${assignedDoc.lastName}`
        : `Dr. ${assignedDoc.firstName} ${assignedDoc.lastName}`
      : 'Dr. Duty Medical Officer';

    const tok = inwardOpdToken({
      patientId: tokenPatientTarget.id,
      patientName: `${tokenPatientTarget.firstName} ${tokenPatientTarget.lastName}`,
      patientMrn: tokenPatientTarget.mrn,
      patientPhone: tokenPatientTarget.phone,
      patientAge: tokenPatientTarget.age,
      patientGender: tokenPatientTarget.gender,
      doctorId: assignedDoc?.id || 'staff-2',
      doctorName: docName,
      department: assignedDoc?.departmentName || 'General OPD',
      roomNumber: assignedDoc?.departmentName?.includes('Cardiology')
        ? 'OPD Chamber 101'
        : 'OPD Chamber 204',
      priority: 'normal',
      reason: issueReason,
      inwardedBy: 'Front Desk Receptionist',
    });

    setTokenPatientTarget(null);
    showNotification(
      `OPD Token ${tok.tokenDisplay} inwarded for ${tokenPatientTarget.firstName}! Queue position #${tok.tokenNumber}.`,
      'success'
    );
    setTokenFeedback(
      `OPD Token ${tok.tokenDisplay} successfully inwarded for ${tokenPatientTarget.firstName}! Queue position #${tok.tokenNumber}.`
    );
    setTimeout(() => setTokenFeedback(null), 5000);
  };

  const handleRegister = () => {
    const trimmedName = formData.name.trim();
    if (!trimmedName || !formData.gender || !formData.phone.trim() || !formData.address.trim()) {
      return;
    }

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0] || trimmedName;
    const lastName = nameParts.slice(1).join(' ');

    const rawDob = formData.dob?.trim();
    let age = formData.age.trim() ? Math.max(0, Math.min(130, Number(formData.age) || 0)) : 0;
    if (!formData.age.trim() && rawDob && rawDob.includes('-')) {
      const parts = rawDob.split('-');
      const year =
        parts[0].length === 4 ? Number(parts[0]) : parts[2]?.length === 4 ? Number(parts[2]) : NaN;
      if (!isNaN(year) && year >= 1900 && year <= new Date().getFullYear()) {
        age = Math.max(0, new Date().getFullYear() - year);
      }
    }

    const parsedAllergies = formData.allergies
      ? formData.allergies
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const payload = {
      firstName,
      lastName,
      relationType: formData.relationType,
      guardianName: formData.guardianName.trim(),
      gender: formData.gender as 'Male' | 'Female' | 'Other',
      dob: rawDob ? formatDate(rawDob) : '',
      age,
      maritalStatus: formData.maritalStatus.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
      bloodGroup: formData.bloodGroup.trim(),
      photoUrl: formData.photoUrl || '',
      allergies: parsedAllergies,
      emergencyContactName: formData.emergencyContactName.trim(),
      emergencyContactPhone: formData.emergencyContactPhone.trim(),
      insuranceProvider: formData.insuranceProvider.trim(),
      insurancePolicyNumber:
        formData.insuranceProvider && formData.insuranceProvider !== 'Cash / Self-Pay'
          ? formData.insurancePolicyNumber.trim()
          : '',
      referredDoctorName: formData.referredDoctorName.trim(),
      referredHospitalName: formData.referredHospitalName.trim(),
    };

    if (editingPatient) {
      updatePatient(editingPatient.id, payload);
      const updatedPatient: Patient = { ...editingPatient, ...payload };
      const fullName = [updatedPatient.firstName, updatedPatient.lastName].filter(Boolean).join(' ');
      showNotification(`Patient ${fullName} (${updatedPatient.mrn}) details updated.`, 'success');
      setRecentlySavedPatient({ patient: updatedPatient, action: 'updated' });
      clearFilters();
      setEditingPatient(null);
      setIsInwardModalOpen(false);
      setFormData(createEmptyFormData());
      return;
    }

    const newPat = addPatient({
      mrn: generateMRN(),
      ...payload,
    });

    clearFilters();
    setRecentlySavedPatient({ patient: newPat, action: 'created' });
    setActiveEmrPatient(null);
    setIsInwardModalOpen(false);
    const fullName = [newPat.firstName, newPat.lastName].filter(Boolean).join(' ');
    showNotification(`Patient ${fullName} inwarded! Assigned MRN: ${newPat.mrn}`, 'success');
    setFormData(createEmptyFormData());
    onPatientCreated?.(newPat.id);
  };

  // Find related patient clinical records
  const patientPrescriptions = activeEmrPatient
    ? prescriptions.filter(
        (p) => p.patientId === activeEmrPatient.id || p.patientMrn === activeEmrPatient.mrn
      )
    : [];

  const patientLabOrders = activeEmrPatient
    ? labOrders.filter(
        (l) => l.patientId === activeEmrPatient.id || l.patientMrn === activeEmrPatient.mrn
      )
    : [];

  const patientBed = activeEmrPatient
    ? beds.find((b) => b.currentPatientId === activeEmrPatient.id)
    : null;

  // Render New Patient Inward / Edit as a dedicated full page instead of a modal
  if (isInwardModalOpen) {
    return (
      <NewPatientInwardPage
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleRegister}
        onCancel={() => {
          setIsInwardModalOpen(false);
          setEditingPatient(null);
        }}
        mode={editingPatient ? 'edit' : 'create'}
        editingMrn={editingPatient?.mrn}
      />
    );
  }

  const selectClass =
    'px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors';

  return (
    <div className="space-y-6">
      {/* Page Header Card */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
            All Patients &amp; EHR / EMR
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Complete patient registry with demographics, contact details, address, photo, and clinical records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenInwardModal}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity"
        >
          <UserPlus className="w-4 h-4" />
          New Patient Inward
        </button>
      </div>

      {/* Summary Stats Grid (Reference StatsGrid style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Patients"
          value={patients.length}
          subtitle="registered in EMR"
          icon={Users}
          color="blue"
        />
        <StatCard
          title="Admitted (IPD)"
          value={admittedCount}
          subtitle="currently assigned beds"
          icon={BedDouble}
          color="rose"
        />
        <StatCard
          title="Outpatients (OPD)"
          value={opdCount}
          subtitle="ambulatory records"
          icon={UserCheck}
          color="emerald"
        />
        <StatCard
          title="Added Today"
          value={registeredTodayCount}
          subtitle={todayStr}
          icon={Calendar}
          color="purple"
        />
      </div>

      {/* Recently Saved Confirmation Banner */}
      {recentlySavedPatient && (
        <div className="bg-white dark:bg-zinc-950 border border-emerald-200 dark:border-emerald-900/80 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {recentlySavedPatient.patient.photoUrl ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewPhoto({
                    url: recentlySavedPatient.patient.photoUrl || '',
                    title: `${recentlySavedPatient.patient.firstName} ${recentlySavedPatient.patient.lastName}`.trim(),
                    subtitle: recentlySavedPatient.patient.mrn,
                  })
                }
                title="Click to preview photo"
                className="shrink-0 rounded-md overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500 transition-all cursor-zoom-in"
              >
                <img
                  src={recentlySavedPatient.patient.photoUrl}
                  alt={`${recentlySavedPatient.patient.firstName} ${recentlySavedPatient.patient.lastName}`}
                  className="w-11 h-11 object-cover"
                />
              </button>
            ) : (
              <div className="w-10 h-10 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                {recentlySavedPatient.action === 'created'
                  ? 'New Patient Inward Saved'
                  : 'Patient Details Updated'}{' '}
                — {recentlySavedPatient.patient.firstName} {recentlySavedPatient.patient.lastName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono font-medium text-zinc-700 dark:text-zinc-300">
                  {recentlySavedPatient.patient.mrn}
                </span>
                <span>· {recentlySavedPatient.patient.gender}</span>
                {recentlySavedPatient.patient.age > 0 && (
                  <span>· {recentlySavedPatient.patient.age} yrs</span>
                )}
                {recentlySavedPatient.patient.maritalStatus && (
                  <span>· {recentlySavedPatient.patient.maritalStatus}</span>
                )}
                <span>· {recentlySavedPatient.patient.phone}</span>
                {recentlySavedPatient.patient.bloodGroup && (
                  <span>· {recentlySavedPatient.patient.bloodGroup}</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTokenPatientTarget(recentlySavedPatient.patient);
                setIssueDoctorId(doctors[0]?.id || '');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity"
            >
              <Ticket className="w-3.5 h-3.5" />
              Issue OPD Token
            </button>
            <button
              type="button"
              onClick={() => setActiveEmrPatient(recentlySavedPatient.patient)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              View EMR
            </button>
            <button
              type="button"
              onClick={() => setRecentlySavedPatient(null)}
              aria-label="Dismiss banner"
              className="p-1.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Token Feedback Toast */}
      {tokenFeedback && (
        <div className="p-3.5 bg-white dark:bg-zinc-950 border border-emerald-200 dark:border-emerald-900 rounded-md text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{tokenFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setTokenFeedback(null)}
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar Card */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search name, S/O or D/O/Spouse, MRN, phone, address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchableSelect
            value={selectedGender}
            onChange={setSelectedGender}
            ariaLabel="Filter by gender"
            searchPlaceholder="Search gender..."
            className="w-36"
            buttonClassName="py-1.5 px-3 text-xs"
            options={[
              { value: 'all', label: 'All Genders' },
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' },
              { value: 'Other', label: 'Other' },
            ]}
          />

          <SearchableSelect
            value={selectedMaritalStatus}
            onChange={setSelectedMaritalStatus}
            ariaLabel="Filter by marital status"
            searchPlaceholder="Search status..."
            className="w-44"
            buttonClassName="py-1.5 px-3 text-xs"
            options={[
              { value: 'all', label: 'All Marital Statuses' },
              ...MARITAL_STATUSES.map((s) => ({ value: s, label: s })),
            ]}
          />

          <SearchableSelect
            value={selectedBloodGroup}
            onChange={setSelectedBloodGroup}
            ariaLabel="Filter by blood group"
            searchPlaceholder="Search blood group..."
            className="w-40"
            buttonClassName="py-1.5 px-3 text-xs"
            options={[
              { value: 'all', label: 'All Blood Groups' },
              ...BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg })),
            ]}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-2.5 py-2 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          )}

          <span className="text-xs px-2.5 py-1.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 tabular-nums">
            {filteredPatients.length} record{filteredPatients.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Crisp Flat Patients Table Showing All Saved Form Details */}
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-340px)] min-h-[320px]">
          <table className="w-full text-left text-xs min-w-[980px]">
            <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px] shadow-[inset_0_-1px_0_#e4e4e7] dark:shadow-[inset_0_-1px_0_#27272a]">
              <tr>
                <th className="py-3 px-4 w-16 text-center">S.No</th>
                <th className="py-3 px-4">Patient &amp; MRN</th>
                <th className="py-3 px-4">Demographics</th>
                <th className="py-3 px-4">Marital Status</th>
                <th className="py-3 px-4">Blood Group</th>
                <th className="py-3 px-4">Phone Number</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3">
                      <Users className="w-6 h-6 text-zinc-400" />
                    </div>
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      No matching patients found
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      {hasActiveFilters
                        ? 'Try clearing your search or filters.'
                        : 'Click "New Patient Inward" to register the first patient.'}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-3 px-3.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        Reset Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient, index) => {
                  const isAdmitted = beds.some((b) => b.currentPatientId === patient.id);
                  const isRecent = recentlySavedPatient?.patient.id === patient.id;
                  const fullName = [patient.firstName, patient.lastName].filter(Boolean).join(' ');

                  return (
                    <tr
                      key={patient.id}
                      className={
                        isRecent
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 transition-colors'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors'
                      }
                    >
                      {/* S.No */}
                      <td className="py-3.5 px-4 text-center font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {index + 1}
                      </td>

                      {/* Photo + Name + MRN */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {patient.photoUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({
                                  url: patient.photoUrl || '',
                                  title: fullName,
                                  subtitle: patient.mrn,
                                })
                              }
                              title="Click to preview photo"
                              className="shrink-0 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500 transition-all cursor-zoom-in"
                            >
                              <img
                                src={patient.photoUrl}
                                alt={fullName}
                                className="w-9 h-9 object-cover"
                              />
                            </button>
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-xs flex items-center justify-center shrink-0">
                              {patient.firstName?.[0] || ''}
                              {patient.lastName?.[0] || ''}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-zinc-900 dark:text-white text-sm">
                                {fullName}
                              </span>
                              {isRecent && (
                                <Badge variant="success" size="sm">
                                  {recentlySavedPatient.action === 'created' ? 'New' : 'Updated'}
                                </Badge>
                              )}
                              {isAdmitted && (
                                <Badge variant="danger" size="sm">
                                  Admitted
                                </Badge>
                              )}
                            </div>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {patient.mrn}
                            </span>
                            {patient.guardianName && (
                              <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[200px]">
                                {patient.relationType ? `${patient.relationType} ` : ''}
                                {patient.guardianName}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Gender / Age / DOB */}
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-zinc-800 dark:text-zinc-200">
                          {patient.gender}
                          {patient.age > 0 ? ` · ${patient.age} yrs` : ''}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                          {patient.dob ? `DOB: ${formatDate(patient.dob)}` : 'DOB: —'}
                        </p>
                      </td>

                      {/* Marital Status */}
                      <td className="py-3.5 px-4">
                        {patient.maritalStatus ? (
                          <Badge variant="neutral" size="sm">
                            {patient.maritalStatus}
                          </Badge>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-500">—</span>
                        )}
                      </td>

                      {/* Blood Group */}
                      <td className="py-3.5 px-4">
                        {patient.bloodGroup ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-400 font-medium text-[11px]">
                            <Droplets className="w-3 h-3" />
                            {patient.bloodGroup}
                          </span>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-500">—</span>
                        )}
                      </td>

                      {/* Phone Number */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 tabular-nums">
                          <Phone className="w-3 h-3 text-zinc-400 shrink-0" />
                          {patient.phone}
                        </p>
                      </td>

                      {/* Address */}
                      <td className="py-3.5 px-4 max-w-[240px]">
                        {patient.address ? (
                          <p
                            title={patient.address}
                            className="text-zinc-600 dark:text-zinc-300 line-clamp-2 flex items-start gap-1.5"
                          >
                            <MapPin className="w-3 h-3 text-zinc-400 shrink-0 mt-0.5" />
                            <span>{patient.address}</span>
                          </p>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-500">—</span>
                        )}
                      </td>

                      {/* Row Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTokenPatientTarget(patient);
                              setIssueDoctorId(doctors[0]?.id || '');
                            }}
                            title="Issue Daily OPD Token"
                            className="px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            Token
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(patient)}
                            title="Edit Patient Details"
                            className="px-2.5 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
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

      {/* Comprehensive Patient EMR Record Modal (Showing ALL Saved Form Details) */}
      {activeEmrPatient && (
        <Modal
          isOpen={Boolean(activeEmrPatient)}
          onClose={() => setActiveEmrPatient(null)}
          title={`${activeEmrPatient.firstName} ${activeEmrPatient.lastName}`.trim()}
          subtitle={`MRN: ${activeEmrPatient.mrn} · Registered on ${formatDate(activeEmrPatient.registeredDate)}`}
          maxWidth="3xl"
        >
          <div className="space-y-6 text-xs">
            {/* Top Profile Card with Photo & Quick Edit */}
            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {activeEmrPatient.photoUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        url: activeEmrPatient.photoUrl || '',
                        title: `${activeEmrPatient.firstName} ${activeEmrPatient.lastName}`.trim(),
                        subtitle: activeEmrPatient.mrn,
                      })
                    }
                    title="Click to preview photo"
                    className="shrink-0 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500 transition-all cursor-zoom-in"
                  >
                    <img
                      src={activeEmrPatient.photoUrl}
                      alt={`${activeEmrPatient.firstName} ${activeEmrPatient.lastName}`}
                      className="w-16 h-16 object-cover"
                    />
                  </button>
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-lg flex items-center justify-center shrink-0">
                    {activeEmrPatient.firstName?.[0] || ''}
                    {activeEmrPatient.lastName?.[0] || ''}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-white truncate">
                      {activeEmrPatient.firstName} {activeEmrPatient.lastName}
                    </h3>
                    {activeEmrPatient.bloodGroup && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-400 font-medium text-[11px]">
                        <Droplets className="w-3 h-3" />
                        {activeEmrPatient.bloodGroup}
                      </span>
                    )}
                    {patientBed ? (
                      <Badge variant="danger" size="sm">
                        Bed {patientBed.bedNumber}
                      </Badge>
                    ) : (
                      <Badge variant="success" size="sm">
                        OPD
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                    {activeEmrPatient.mrn}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenEditModal(activeEmrPatient)}
                className="self-start sm:self-auto px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Details
              </button>
            </div>

            {/* All Saved Form Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Gender', value: activeEmrPatient.gender || '—' },
                {
                  label: activeEmrPatient.relationType || 'S/O, D/O / Spouse',
                  value: activeEmrPatient.guardianName || '—',
                },
                {
                  label: 'Age',
                  value: activeEmrPatient.age > 0 ? `${activeEmrPatient.age} yrs` : '—',
                },
                {
                  label: 'Date of Birth',
                  value: activeEmrPatient.dob ? formatDate(activeEmrPatient.dob) : '—',
                },
                { label: 'Marital Status', value: activeEmrPatient.maritalStatus || '—' },
                { label: 'Phone Number', value: activeEmrPatient.phone || '—' },
                {
                  label: 'Emergency Contact',
                  value: activeEmrPatient.emergencyContactPhone || '—',
                },
                { label: 'Blood Group', value: activeEmrPatient.bloodGroup || '—' },
                {
                  label: 'TPA / Insurance',
                  value: activeEmrPatient.insuranceProvider || 'Not Specified',
                },
                {
                  label: 'Referred Doctor',
                  value: activeEmrPatient.referredDoctorName || '—',
                },
                {
                  label: 'Referred Hospital',
                  value: activeEmrPatient.referredHospitalName || '—',
                },
              ].map((field) => (
                <div
                  key={field.label}
                  className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                >
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {field.label}
                  </p>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100 mt-1 break-words tabular-nums">
                    {field.value}
                  </p>
                </div>
              ))}

              <div className="col-span-2 sm:col-span-4 p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Residential Address
                </p>
                <p className="font-medium text-zinc-900 dark:text-zinc-100 mt-1">
                  {activeEmrPatient.address || '—'}
                </p>
              </div>
            </div>

            {/* Allergies Alert */}
            {activeEmrPatient.allergies.length > 0 && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md flex items-center gap-2 text-rose-800 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <div>
                  <span className="font-semibold">Documented Allergies: </span>
                  <span>{activeEmrPatient.allergies.join(', ')}</span>
                </div>
              </div>
            )}

            {/* Prescriptions History */}
            <div>
              <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                Active Clinical Prescriptions ({patientPrescriptions.length})
              </h3>
              {patientPrescriptions.length > 0 ? (
                <div className="space-y-2">
                  {patientPrescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-zinc-900 dark:text-white">
                            {rx.diagnosis}
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400 text-[11px] ml-2">
                            by {rx.doctorName}
                          </span>
                        </div>
                        <Badge variant={rx.isDispensed ? 'success' : 'warning'} size="sm">
                          {rx.isDispensed ? 'Dispensed' : 'Pending Pharmacy'}
                        </Badge>
                      </div>

                      <div className="bg-zinc-50 dark:bg-zinc-900 p-2.5 rounded space-y-1">
                        {rx.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-zinc-700 dark:text-zinc-200">
                              • {item.medicineName} ({item.dosage})
                            </span>
                            <span className="text-zinc-500 dark:text-zinc-400">
                              {item.frequency} for {item.durationDays} days (Qty: {item.quantity})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                  No active prescriptions logged for this patient.
                </p>
              )}
            </div>

            {/* Diagnostic Lab Tests */}
            <div>
              <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-2">
                <Activity className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                Laboratory &amp; Diagnostic Investigations ({patientLabOrders.length})
              </h3>
              {patientLabOrders.length > 0 ? (
                <div className="space-y-2">
                  {patientLabOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-zinc-900 dark:text-white">
                            {ord.testName}
                          </span>
                          {ord.isAbnormal && (
                            <Badge variant="danger" size="sm">
                              Abnormal High
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Sample: {ord.specimenType} | Ordered on {formatDate(ord.orderDate)}
                        </p>
                        {ord.resultValue && (
                          <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1">
                            Result: {ord.resultValue} {ord.unit} (Ref: {ord.normalRange})
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          ord.status === 'verified'
                            ? 'success'
                            : ord.status === 'processing'
                            ? 'info'
                            : 'warning'
                        }
                      >
                        {ord.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 rounded-md">
                  No diagnostic lab orders logged for this patient.
                </p>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Quick Issue OPD Token Modal */}
      {tokenPatientTarget && (
        <Modal
          isOpen={Boolean(tokenPatientTarget)}
          onClose={() => setTokenPatientTarget(null)}
          title={`Issue OPD Token — ${tokenPatientTarget.firstName} ${tokenPatientTarget.lastName}`}
          subtitle={`MRN: ${tokenPatientTarget.mrn} · Phone: ${tokenPatientTarget.phone}`}
          maxWidth="md"
        >
          <form onSubmit={handleIssueTokenSubmit} className="space-y-4 text-sm">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Select Consulting Doctor <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                value={issueDoctorId}
                onChange={setIssueDoctorId}
                placeholder="Select consulting doctor..."
                searchPlaceholder="Search doctor or department..."
                ariaLabel="Select Consulting Doctor"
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
                Reason for OPD Visit / Symptoms
              </label>
              <input
                type="text"
                required
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setTokenPatientTarget(null)}
                className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity inline-flex items-center gap-1.5"
              >
                <Ticket className="w-4 h-4" />
                Generate &amp; Inward Token
              </button>
            </div>
          </form>
        </Modal>
      )}
      {/* Patient DP Photo Lightbox Preview */}
      {previewPhoto && (
        <PhotoPreviewModal
          isOpen={Boolean(previewPhoto)}
          onClose={() => setPreviewPhoto(null)}
          imageUrl={previewPhoto.url}
          title={previewPhoto.title}
          subtitle={previewPhoto.subtitle}
        />
      )}
    </div>
  );
};
