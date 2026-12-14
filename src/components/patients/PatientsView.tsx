import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  FileText,
  Activity,
  Heart,
  Shield,
  Phone,
  Calendar,
  AlertCircle,
  Eye,
  CheckCircle,
  Ticket,
  Pencil,
} from 'lucide-react';
import {
  Button as MuiButton,
  Chip as MuiChip,
  Tooltip as MuiTooltip,
} from '@mui/material';
import { useHospital } from '../../context/HospitalContext';
import { useNotification } from '../../context/NotificationContext';
import { Patient } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { NewPatientInwardModal, RegisterPatientFormData } from './NewPatientInwardModal';
import { generateMRN, formatDate } from '../../lib/utils';

interface PatientsViewProps {
  openInwardSignal?: number;
  patientsListSignal?: number;
}

export const PatientsView: React.FC<PatientsViewProps> = ({
  openInwardSignal = 0,
  patientsListSignal = 0,
}) => {
  const { patients, addPatient, updatePatient, prescriptions, labOrders, beds, inwardOpdToken, staff } = useHospital();
  const { showNotification } = useNotification();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>('all');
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

  const doctors = React.useMemo(() => {
    return staff.filter((s) => s.role === 'doctor' || s.designation.toLowerCase().includes('consultant') || s.designation.toLowerCase().includes('doctor'));
  }, [staff]);

  const createEmptyFormData = (): RegisterPatientFormData => ({
    firstName: '',
    lastName: '',
    gender: 'Male',
    dob: '',
    phone: '',
    email: '',
    address: '',
    bloodGroup: 'O+',
    allergies: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    insuranceProvider: '',
    insurancePolicyNumber: '',
  });

  // Patient Create / Update Form State
  const [formData, setFormData] = useState<RegisterPatientFormData>(createEmptyFormData);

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
    setFormData({
      firstName: patient.firstName || '',
      lastName: patient.lastName || '',
      gender: patient.gender || 'Male',
      dob: patient.dob ? formatDate(patient.dob) : '',
      phone: patient.phone || '',
      email: patient.email || '',
      address: patient.address || '',
      bloodGroup: patient.bloodGroup || 'O+',
      allergies: (patient.allergies || []).join(', '),
      emergencyContactName: patient.emergencyContactName || '',
      emergencyContactPhone: patient.emergencyContactPhone || '',
      insuranceProvider: patient.insuranceProvider || '',
      insurancePolicyNumber: patient.insurancePolicyNumber || '',
    });
    setIsInwardModalOpen(true);
  };

  const filteredPatients = patients.filter((p) => {
    const matchesSearch =
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.mrn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm);

    const matchesBlood =
      selectedBloodGroup === 'all' || p.bloodGroup === selectedBloodGroup;

    return matchesSearch && matchesBlood;
  });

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
      roomNumber: assignedDoc?.departmentName?.includes('Cardiology') ? 'OPD Chamber 101' : 'OPD Chamber 204',
      priority: 'normal',
      reason: issueReason,
      inwardedBy: 'Front Desk Receptionist',
    });

    setTokenPatientTarget(null);
    showNotification(`OPD Token ${tok.tokenDisplay} inwarded for ${tokenPatientTarget.firstName}! Queue position #${tok.tokenNumber}.`, 'success');
    setTokenFeedback(`OPD Token ${tok.tokenDisplay} successfully inwarded for ${tokenPatientTarget.firstName}! Queue position #${tok.tokenNumber}.`);
    setTimeout(() => setTokenFeedback(null), 5000);
  };

  const handleRegister = () => {
    if (!formData.firstName.trim() || !formData.phone.trim()) {
      return;
    }

    let age = 0;
    const rawDob = formData.dob?.trim();
    if (rawDob && rawDob.includes('-')) {
      const parts = rawDob.split('-');
      const year = parts[0].length === 4 ? Number(parts[0]) : parts[2]?.length === 4 ? Number(parts[2]) : NaN;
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
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      gender: formData.gender,
      dob: rawDob ? formatDate(rawDob) : '',
      age,
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim() || '#12, Residency Road, Bengaluru, Karnataka',
      bloodGroup: formData.bloodGroup,
      allergies: parsedAllergies,
      emergencyContactName: formData.emergencyContactName.trim(),
      emergencyContactPhone: formData.emergencyContactPhone.trim(),
      insuranceProvider: formData.insuranceProvider.trim(),
      insurancePolicyNumber:
        formData.insuranceProvider && formData.insuranceProvider !== 'Cash / Self-Pay'
          ? formData.insurancePolicyNumber.trim()
          : '',
    };

    if (editingPatient) {
      updatePatient(editingPatient.id, payload);
      const updatedPatient: Patient = { ...editingPatient, ...payload };
      const fullName = [updatedPatient.firstName, updatedPatient.lastName].filter(Boolean).join(' ');
      showNotification(`Patient ${fullName} (${updatedPatient.mrn}) details updated.`, 'success');
      setRecentlySavedPatient({ patient: updatedPatient, action: 'updated' });
      setSearchTerm('');
      setSelectedBloodGroup('all');
      setEditingPatient(null);
      setIsInwardModalOpen(false);
      setFormData(createEmptyFormData());
      return;
    }

    const newPat = addPatient({
      mrn: generateMRN(),
      ...payload,
    });

    setSearchTerm('');
    setSelectedBloodGroup('all');
    setRecentlySavedPatient({ patient: newPat, action: 'created' });
    setActiveEmrPatient(null);
    setIsInwardModalOpen(false);
    const fullName = [newPat.firstName, newPat.lastName].filter(Boolean).join(' ');
    showNotification(`Patient ${fullName} inwarded! Assigned MRN: ${newPat.mrn}`, 'success');
    setFormData(createEmptyFormData());
  };

  // Find related patient clinical records
  const patientPrescriptions = activeEmrPatient
    ? prescriptions.filter((p) => p.patientId === activeEmrPatient.id || p.patientMrn === activeEmrPatient.mrn)
    : [];

  const patientLabOrders = activeEmrPatient
    ? labOrders.filter((l) => l.patientId === activeEmrPatient.id || l.patientMrn === activeEmrPatient.mrn)
    : [];

  const patientBed = activeEmrPatient
    ? beds.find((b) => b.currentPatientId === activeEmrPatient.id)
    : null;

  return (
    <div className="space-y-6">
      {/* Module Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            All Patients &amp; Electronic Health Records (EHR / EMR)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Indian Medical Record System: ABHA/MRN records, PMJAY/TPA insurance coverage, vitals &amp; allergies.
          </p>
        </div>

        <MuiButton
          variant="contained"
          onClick={handleOpenInwardModal}
          sx={{
            bgcolor: '#0284c7',
            '&:hover': { bgcolor: '#0369a1' },
            textTransform: 'none',
            fontWeight: 700,
            fontSize: '0.8125rem',
            borderRadius: '0.75rem',
            py: 1,
            px: 2.5,
            boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)',
          }}
          startIcon={<UserPlus className="w-4 h-4" />}
        >
          New Patient Inward
        </MuiButton>
      </div>

      {recentlySavedPatient && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="font-bold text-sm text-emerald-950">
                {recentlySavedPatient.action === 'created'
                  ? 'New Patient Inward Completed'
                  : 'Patient Record Updated'}{' '}
                — {recentlySavedPatient.patient.firstName} {recentlySavedPatient.patient.lastName}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Hospital MRN: <span className="font-mono font-bold">{recentlySavedPatient.patient.mrn}</span> · Added to All Patients list below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <MuiButton
              size="small"
              variant="contained"
              onClick={() => {
                setTokenPatientTarget(recentlySavedPatient.patient);
                setIssueDoctorId(doctors[0]?.id || '');
              }}
              sx={{
                bgcolor: '#059669',
                '&:hover': { bgcolor: '#047857' },
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.75rem',
                borderRadius: '0.5rem',
              }}
              startIcon={<Ticket className="w-3.5 h-3.5" />}
            >
              Issue OPD Token
            </MuiButton>
            <MuiButton
              size="small"
              variant="outlined"
              onClick={() => setActiveEmrPatient(recentlySavedPatient.patient)}
              sx={{
                color: '#0284c7',
                borderColor: '#7dd3fc',
                bgcolor: '#ffffff',
                '&:hover': { bgcolor: '#f0f9ff' },
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.75rem',
                borderRadius: '0.5rem',
              }}
              startIcon={<Eye className="w-3.5 h-3.5" />}
            >
              View EMR
            </MuiButton>
            <button
              type="button"
              onClick={() => setRecentlySavedPatient(null)}
              className="text-emerald-600 hover:text-emerald-900 text-xs font-semibold px-2 py-1"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {tokenFeedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{tokenFeedback}</span>
          </div>
          <button onClick={() => setTokenFeedback(null)} className="text-emerald-500 hover:text-emerald-800 text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-center gap-4 justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Patient Name, MRN (e.g. MRN-2026-1001), or Phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
          <span className="text-xs font-semibold text-slate-500 mr-1">Blood Group:</span>
          {['all', 'A+', 'B+', 'O+', 'AB+', 'A-', 'B-', 'O-', 'AB-'].map((bg) => (
            <MuiChip
              key={bg}
              label={bg === 'all' ? 'All' : bg}
              clickable
              color={selectedBloodGroup === bg ? 'primary' : 'default'}
              variant={selectedBloodGroup === bg ? 'filled' : 'outlined'}
              size="small"
              onClick={() => setSelectedBloodGroup(bg)}
              sx={{
                fontWeight: 600,
                fontSize: '0.75rem',
                cursor: 'pointer',
                ...(selectedBloodGroup === bg
                  ? { bgcolor: '#0284c7', color: '#fff' }
                  : { bgcolor: '#f8fafc', color: '#475569' }),
              }}
            />
          ))}
          <span className="text-xs text-slate-400 pl-2">
            ({filteredPatients.length})
          </span>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">MRN & Patient Name</th>
                <th className="py-3.5 px-4">Gender / Age</th>
                <th className="py-3.5 px-4">Blood Group</th>
                <th className="py-3.5 px-4">Contact (+91)</th>
                <th className="py-3.5 px-4">TPA / PMJAY Scheme</th>
                <th className="py-3.5 px-4">Allergies</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPatients.map((patient) => {
                const isAdmitted = beds.some((b) => b.currentPatientId === patient.id);
                const isRecent = recentlySavedPatient?.patient.id === patient.id;

                return (
                  <tr
                    key={patient.id}
                    className={
                      isRecent
                        ? 'bg-emerald-50/60 hover:bg-emerald-50 transition-colors'
                        : 'hover:bg-slate-50/80 transition-colors'
                    }
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center shrink-0">
                          {patient.firstName?.[0] || ''}
                          {patient.lastName?.[0] || ''}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800 text-sm">
                              {patient.firstName} {patient.lastName}
                            </span>
                            {isRecent && (
                              <Badge variant="success" size="sm">
                                {recentlySavedPatient.action === 'created' ? 'Just Inwarded' : 'Updated'}
                              </Badge>
                            )}
                            {isAdmitted && (
                              <Badge variant="danger" size="sm">
                                Admitted
                              </Badge>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 font-semibold">
                            {patient.mrn}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      <span>{patient.gender}</span>
                      {patient.dob && patient.age > 0 && (
                        <>
                          , <span className="font-medium">{patient.age} yrs</span>
                        </>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="purple" size="sm">
                        {patient.bloodGroup}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      <span className="font-medium">{patient.phone}</span>
                      <p className="text-[10px] text-slate-400">{patient.email}</p>
                    </td>

                    <td className="py-3.5 px-4">
                      {patient.insuranceProvider ? (
                        <>
                          <span className="font-medium text-slate-700">{patient.insuranceProvider}</span>
                          {patient.insurancePolicyNumber && (
                            <p className="text-[10px] font-mono text-slate-400">
                              {patient.insurancePolicyNumber}
                            </p>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">Not Specified</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {patient.allergies.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {patient.allergies.map((alg, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                            >
                              {alg}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">NKDA (None)</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <MuiTooltip title="Inward Daily OPD Token for Consultation Queue" arrow>
                          <MuiButton
                            size="small"
                            variant="outlined"
                            onClick={() => {
                              setTokenPatientTarget(patient);
                              setIssueDoctorId(doctors[0]?.id || '');
                            }}
                            sx={{
                              color: '#059669',
                              borderColor: '#a7f3d0',
                              bgcolor: '#ecfdf5',
                              '&:hover': { bgcolor: '#d1fae5', borderColor: '#6ee7b7' },
                              textTransform: 'none',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              borderRadius: '0.5rem',
                              py: 0.5,
                              px: 1.5,
                            }}
                            startIcon={<Ticket className="w-3.5 h-3.5" />}
                          >
                            Issue Token
                          </MuiButton>
                        </MuiTooltip>

                        <MuiTooltip title="Edit / Update Patient Details" arrow>
                          <MuiButton
                            size="small"
                            variant="outlined"
                            onClick={() => handleOpenEditModal(patient)}
                            sx={{
                              color: '#475569',
                              borderColor: '#cbd5e1',
                              bgcolor: '#f8fafc',
                              '&:hover': { bgcolor: '#f1f5f9', borderColor: '#94a3b8' },
                              textTransform: 'none',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              borderRadius: '0.5rem',
                              py: 0.5,
                              px: 1.5,
                            }}
                            startIcon={<Pencil className="w-3.5 h-3.5" />}
                          >
                            Edit
                          </MuiButton>
                        </MuiTooltip>

                        <MuiTooltip title="Open Electronic Medical Record (EMR) & Clinical History" arrow>
                          <MuiButton
                            size="small"
                            variant="outlined"
                            onClick={() => setActiveEmrPatient(patient)}
                            sx={{
                              color: '#0284c7',
                              borderColor: '#bae6fd',
                              bgcolor: '#f0f9ff',
                              '&:hover': { bgcolor: '#e0f2fe', borderColor: '#7dd3fc' },
                              textTransform: 'none',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              borderRadius: '0.5rem',
                              py: 0.5,
                              px: 1.5,
                            }}
                            startIcon={<Eye className="w-3.5 h-3.5" />}
                          >
                            View EMR
                          </MuiButton>
                        </MuiTooltip>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Patient Inward / Update Modal */}
      <NewPatientInwardModal
        isOpen={isInwardModalOpen}
        onClose={() => {
          setIsInwardModalOpen(false);
          setEditingPatient(null);
        }}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleRegister}
        mode={editingPatient ? 'edit' : 'create'}
        editingMrn={editingPatient?.mrn}
      />

      {/* Comprehensive Patient EMR Record Modal */}
      {activeEmrPatient && (
        <Modal
          isOpen={Boolean(activeEmrPatient)}
          onClose={() => setActiveEmrPatient(null)}
          title={`Electronic Medical Record (EMR): ${activeEmrPatient.firstName} ${activeEmrPatient.lastName}`}
          subtitle={`Hospital MRN: ${activeEmrPatient.mrn} | Registered on ${formatDate(activeEmrPatient.registeredDate)}`}
          maxWidth="3xl"
        >
          <div className="space-y-6 text-xs">
            {/* Top Patient Profile Header Card */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Demographics</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">
                  {activeEmrPatient.gender}
                  {activeEmrPatient.dob && activeEmrPatient.age > 0 ? `, ${activeEmrPatient.age} yrs` : ''}
                </p>
                {activeEmrPatient.dob && (
                  <p className="text-slate-500 text-[11px]">DOB: {formatDate(activeEmrPatient.dob)}</p>
                )}
              </div>

              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Blood Group</p>
                <p className="font-bold text-rose-700 text-sm mt-0.5">{activeEmrPatient.bloodGroup}</p>
                <p className="text-slate-500 text-[11px]">Rh Factor Verified</p>
              </div>

              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Inpatient Status</p>
                {patientBed ? (
                  <div>
                    <span className="font-bold text-rose-600 text-xs">Bed {patientBed.bedNumber}</span>
                    <p className="text-slate-500 text-[10px]">{patientBed.wardName}</p>
                  </div>
                ) : (
                  <span className="font-semibold text-emerald-600">Outpatient (OPD)</span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">TPA / Insurance</p>
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(activeEmrPatient)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-600 hover:text-sky-800"
                  >
                    <Pencil className="w-3 h-3" />
                    Update
                  </button>
                </div>
                <p className="font-bold text-slate-800 text-xs mt-0.5">
                  {activeEmrPatient.insuranceProvider || 'Not Specified'}
                </p>
                {activeEmrPatient.insurancePolicyNumber && (
                  <p className="text-[10px] font-mono text-slate-500">
                    {activeEmrPatient.insurancePolicyNumber}
                  </p>
                )}
              </div>
            </div>

            {/* Allergies Alert */}
            {activeEmrPatient.allergies.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <div>
                  <span className="font-bold">Medical Alert - Documented Allergies: </span>
                  <span className="font-semibold">{activeEmrPatient.allergies.join(', ')}</span>
                </div>
              </div>
            )}

            {/* Prescriptions History */}
            <div>
              <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                Active Clinical Prescriptions ({patientPrescriptions.length})
              </h3>
              {patientPrescriptions.length > 0 ? (
                <div className="space-y-2">
                  {patientPrescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-3 bg-white border border-slate-200 rounded-xl space-y-2 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800">{rx.diagnosis}</span>
                          <span className="text-slate-400 text-[11px] ml-2">by {rx.doctorName}</span>
                        </div>
                        <Badge variant={rx.isDispensed ? 'success' : 'warning'} size="sm">
                          {rx.isDispensed ? 'Dispensed' : 'Pending Pharmacy'}
                        </Badge>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-lg space-y-1">
                        {rx.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-slate-700">
                              • {item.medicineName} ({item.dosage})
                            </span>
                            <span className="text-slate-500">
                              {item.frequency} for {item.durationDays} days (Qty: {item.quantity})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic bg-slate-50 p-3 rounded-lg">
                  No active prescriptions logged for this patient.
                </p>
              )}
            </div>

            {/* Diagnostic Lab Tests */}
            <div>
              <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600" />
                Laboratory & Diagnostic Investigations ({patientLabOrders.length})
              </h3>
              {patientLabOrders.length > 0 ? (
                <div className="space-y-2">
                  {patientLabOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{ord.testName}</span>
                          {ord.isAbnormal && (
                            <Badge variant="danger" size="sm">
                              Abnormal High
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Sample: {ord.specimenType} | Ordered on {formatDate(ord.orderDate)}
                        </p>
                        {ord.resultValue && (
                          <p className="text-xs font-bold text-sky-800 mt-1">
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
                <p className="text-slate-400 italic bg-slate-50 p-3 rounded-lg">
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
          isOpen={!!tokenPatientTarget}
          onClose={() => setTokenPatientTarget(null)}
          title={`Issue OPD Token - ${tokenPatientTarget.firstName} ${tokenPatientTarget.lastName}`}
          subtitle={`MRN: ${tokenPatientTarget.mrn} • Phone: ${tokenPatientTarget.phone}`}
          maxWidth="md"
        >
          <form onSubmit={handleIssueTokenSubmit} className="space-y-4 text-xs font-medium">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Select Consulting Doctor *</label>
              <select
                value={issueDoctorId}
                onChange={(e) => setIssueDoctorId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.firstName.startsWith('Dr.') ? `${doc.firstName} ${doc.lastName}` : `Dr. ${doc.firstName} ${doc.lastName}`} ({doc.departmentName || doc.specialization})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Reason for OPD Visit / Symptoms</label>
              <input
                type="text"
                required
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <MuiButton
                type="button"
                variant="outlined"
                onClick={() => setTokenPatientTarget(null)}
                sx={{
                  textTransform: 'none',
                  borderColor: '#cbd5e1',
                  color: '#475569',
                  borderRadius: '0.75rem',
                  fontWeight: 600,
                }}
              >
                Cancel
              </MuiButton>
              <MuiButton
                type="submit"
                variant="contained"
                sx={{
                  textTransform: 'none',
                  bgcolor: '#059669',
                  '&:hover': { bgcolor: '#047857' },
                  borderRadius: '0.75rem',
                  fontWeight: 700,
                }}
                startIcon={<Ticket className="w-4 h-4" />}
              >
                Generate & Inward Token
              </MuiButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
