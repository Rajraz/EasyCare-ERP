import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  Phone,
  HeartPulse,
  Check,
  AlertCircle,
  Plus,
  X,
  Shield,
  Droplets,
  MapPin,
  Mail,
  UserCheck,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { Button as MuiButton } from '@mui/material';
import { Modal } from '../common/Modal';
import { DatePicker } from '../common/DatePicker';
import { cn } from '../../lib/utils';

export interface RegisterPatientFormData {
  firstName: string;
  lastName: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  phone: string;
  email: string;
  address: string;
  bloodGroup: string;
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
}

interface NewPatientInwardModalProps {
  isOpen: boolean;
  onClose: () => void;
  formData: RegisterPatientFormData;
  setFormData: React.Dispatch<React.SetStateAction<RegisterPatientFormData>>;
  onSubmit: () => void;
  mode?: 'create' | 'edit';
  editingMrn?: string;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const COMMON_ALLERGIES = ['Penicillin', 'Sulfa', 'Aspirin', 'NSAIDs', 'Latex', 'Peanuts'];

const INSURANCE_OPTIONS = [
  { value: 'Star Health & Allied Insurance', short: 'Star Health' },
  { value: 'Ayushman Bharat - PMJAY (Govt of India)', short: 'PMJAY (Ayushman)' },
  { value: 'Medi Assist TPA (Corporate Cashless)', short: 'Medi Assist TPA' },
  { value: 'HDFC ERGO Health Suraksha', short: 'HDFC ERGO' },
  { value: 'CGHS (Central Govt Health Scheme)', short: 'CGHS' },
  { value: 'Cash / Self-Pay', short: 'Cash / Self-Pay' },
];

const STEPS = [
  { id: 1 as const, title: 'Basic Info', icon: User },
  { id: 2 as const, title: 'Contact', icon: Phone },
  { id: 3 as const, title: 'Medical & Insurance', icon: HeartPulse },
];

const RequiredStar: React.FC = () => (
  <span className="text-red-600 font-bold ml-0.5" aria-hidden="true">
    *
  </span>
);

export const NewPatientInwardModal: React.FC<NewPatientInwardModalProps> = ({
  isOpen,
  onClose,
  formData,
  setFormData,
  onSubmit,
  mode = 'create',
  editingMrn,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [allergyInput, setAllergyInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const isEditMode = mode === 'edit';

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setAllergyInput('');
      setValidationError(null);
    }
  }, [isOpen]);

  const computedAge = useMemo<number | null>(() => {
    const raw = formData.dob?.trim();
    if (!raw || !raw.includes('-')) return null;
    const parts = raw.split('-');
    if (parts.length !== 3) return null;

    let day: number;
    let month: number;
    let year: number;
    if (parts[0].length === 4) {
      year = Number(parts[0]);
      month = Number(parts[1]) - 1;
      day = Number(parts[2]);
    } else if (parts[2].length === 4) {
      day = Number(parts[0]);
      month = Number(parts[1]) - 1;
      year = Number(parts[2]);
    } else {
      return null;
    }

    const today = new Date();
    if (
      isNaN(day) ||
      isNaN(month) ||
      isNaN(year) ||
      year < 1900 ||
      year > today.getFullYear() ||
      month < 0 ||
      month > 11 ||
      day < 1 ||
      day > 31
    ) {
      return null;
    }

    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() - month;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
      age -= 1;
    }
    return Math.max(0, age);
  }, [formData.dob]);

  const allergyList = useMemo(() => {
    return formData.allergies
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [formData.allergies]);

  const setAllergyList = (nextList: string[]) => {
    setFormData((prev) => ({
      ...prev,
      allergies: nextList.join(', '),
    }));
  };

  const toggleAllergyPreset = (preset: string) => {
    const exists = allergyList.some((a) => a.toLowerCase() === preset.toLowerCase());
    if (exists) {
      setAllergyList(allergyList.filter((a) => a.toLowerCase() !== preset.toLowerCase()));
    } else {
      setAllergyList([...allergyList, preset]);
    }
  };

  const handleAddCustomAllergy = () => {
    const trimmed = allergyInput.trim();
    if (!trimmed) return;
    if (!allergyList.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setAllergyList([...allergyList, trimmed]);
    }
    setAllergyInput('');
  };

  const isStep1Complete = Boolean(formData.firstName.trim() && computedAge !== null);
  const isStep2Complete = Boolean(formData.phone.trim());
  const canQuickSubmit = isStep1Complete && isStep2Complete;

  const goToStep = (targetStep: 1 | 2 | 3) => {
    if (targetStep <= step) {
      setValidationError(null);
      setStep(targetStep);
      return;
    }

    if (targetStep >= 2) {
      if (!formData.firstName.trim()) {
        setValidationError('Please enter First Name to complete Basic Info before moving to Contact.');
        setStep(1);
        return;
      }
      if (computedAge === null) {
        setValidationError('Please enter a valid Date of Birth (DD-MM-YYYY) before moving to Contact.');
        setStep(1);
        return;
      }
    }

    if (targetStep === 3 && !formData.phone.trim()) {
      setValidationError('Please enter Mobile Number to complete Contact before moving to Medical & Insurance.');
      setStep(2);
      return;
    }

    setValidationError(null);
    setStep(targetStep);
  };

  const validateAndSubmit = () => {
    if (!formData.firstName.trim()) {
      setValidationError('Please enter First Name.');
      setStep(1);
      return;
    }
    if (computedAge === null) {
      setValidationError('Please enter a valid Date of Birth (DD-MM-YYYY).');
      setStep(1);
      return;
    }
    if (!formData.phone.trim()) {
      setValidationError('Please enter a valid Mobile Number.');
      setStep(2);
      return;
    }
    setValidationError(null);
    setStep(1);
    onSubmit();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    validateAndSubmit();
  };

  const handleNext = () => {
    if (step === 1) {
      goToStep(2);
    } else if (step === 2) {
      goToStep(3);
    }
  };

  const handleClose = () => {
    setValidationError(null);
    setStep(1);
    onClose();
  };

  const initials = `${formData.firstName.trim()[0] || ''}${formData.lastName.trim()[0] || ''}`.toUpperCase();
  const fullNamePreview = [formData.firstName.trim(), formData.lastName.trim()].filter(Boolean).join(' ');
  const showPolicyInput = Boolean(
    formData.insuranceProvider && formData.insuranceProvider !== 'Cash / Self-Pay'
  );

  // Clear visual contrast: Labels in slate-600, entered values in sky-700, placeholders in slate-400
  const labelClass = 'block text-[13px] font-semibold text-slate-600 mb-1.5';
  const inputBaseClass =
    'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-sky-700 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20 transition-all';

  const linearProgressPercent = step === 1 ? 33 : step === 2 ? 67 : 100;
  const stepperFillPercent = step === 1 ? 0 : step === 2 ? 50 : 100;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditMode ? 'Update Patient Details' : 'New Patient Inward'}
      subtitle={
        isEditMode
          ? `Update demographics, contact info, allergies, or insurance (${editingMrn || 'EMR'})`
          : '3-step inward · Auto-generates MRN & adds directly to All Patients'
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {/* Horizontal Progress Bar & Stepper Track */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Step {step} of 3 ·{' '}
                {step === 1
                  ? 'Basic Info & Identity'
                  : step === 2
                  ? 'Contact & Address'
                  : 'Medical & Insurance'}
              </span>
              <span
                className={cn(
                  'font-bold px-2.5 py-0.5 rounded-full text-[11px]',
                  step === 3 ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
                )}
              >
                {linearProgressPercent}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-600 rounded-full transition-all duration-300"
                style={{ width: `${linearProgressPercent}%` }}
              />
            </div>
          </div>

          <div className="px-2 pb-1">
            <div className="relative flex items-start justify-between">
              {/* Background Track */}
              <div
                aria-hidden="true"
                className="absolute top-4 left-[14%] right-[14%] h-1 bg-slate-200 rounded-full"
              />
              {/* Active Horizontal Progress Fill */}
              <div
                aria-hidden="true"
                className="absolute top-4 left-[14%] h-1 bg-gradient-to-r from-emerald-500 to-sky-600 rounded-full transition-all duration-300"
                style={{ width: `${stepperFillPercent * 0.72}%` }}
              />

              {STEPS.map((s) => {
                const Icon = s.icon;
                const active = step === s.id;
                const completed =
                  (s.id === 1 && isStep1Complete && step > 1) ||
                  (s.id === 2 && isStep2Complete && step > 2);

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(s.id)}
                    className="relative z-10 flex flex-col items-center w-1/3 group focus:outline-none"
                  >
                    <div
                      className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center border-2 text-xs font-bold transition-all duration-200',
                        active
                          ? 'bg-sky-600 border-sky-600 text-white shadow-md shadow-sky-600/30 scale-105'
                          : completed
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : 'bg-white border-slate-300 text-slate-500 group-hover:border-sky-400 group-hover:text-sky-600'
                      )}
                    >
                      {completed ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </div>
                    <span
                      className={cn(
                        'mt-1.5 text-xs font-semibold tracking-tight transition-colors text-center',
                        active
                          ? 'text-sky-700 font-bold'
                          : completed
                          ? 'text-emerald-700'
                          : 'text-slate-500 group-hover:text-slate-700'
                      )}
                    >
                      {s.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Patient Summary Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-sky-50 via-white to-emerald-50/80 border border-sky-200/80 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-sky-600 to-teal-600 text-white font-bold text-base flex items-center justify-center shadow-sm shrink-0">
              {initials || <User className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 text-base leading-snug truncate">
                {fullNamePreview || 'New Patient Inward'}
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5 truncate">
                {formData.gender}
                {computedAge !== null ? ` · ${computedAge} yrs` : ''} ·{' '}
                {formData.phone ? (
                  <span className="text-sky-700 font-semibold">{formData.phone}</span>
                ) : (
                  'Phone pending'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5" />
              {formData.bloodGroup}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 font-mono">
              {isEditMode && editingMrn ? editingMrn : 'MRN-AUTO'}
            </span>
          </div>
        </div>

        {/* Inline Validation Alert */}
        {validationError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span className="font-semibold">{validationError}</span>
          </div>
        )}

        {/* Step Container Card */}
        <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          {/* Step 1: Identity & Blood Group */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>
                    First Name
                    <RequiredStar />
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={formData.firstName}
                    onChange={(e) => {
                      setValidationError(null);
                      setFormData({ ...formData, firstName: e.target.value });
                    }}
                    placeholder="e.g. Ramesh"
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    Last Name
                    <span className="text-slate-400 font-normal text-xs ml-1.5">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => {
                      setValidationError(null);
                      setFormData({ ...formData, lastName: e.target.value });
                    }}
                    placeholder="e.g. Sharma"
                    className={inputBaseClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className={labelClass}>
                    Gender
                    <RequiredStar />
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Male', 'Female', 'Other'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setFormData({ ...formData, gender: g })}
                        className={cn(
                          'py-2.5 rounded-xl border text-[13px] font-semibold transition-all',
                          formData.gender === g
                            ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700'
                        )}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[13px] font-semibold text-slate-600">
                      Date of Birth
                      <RequiredStar />
                    </span>
                    {computedAge !== null && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                        Age: {computedAge} yrs
                      </span>
                    )}
                  </div>
                  <DatePicker
                    required
                    value={formData.dob}
                    onChange={(val) => {
                      setValidationError(null);
                      setFormData({ ...formData, dob: val });
                    }}
                    placeholder="DD-MM-YYYY"
                    inputClassName="py-2.5 text-sm border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Blood Group
                  <RequiredStar />
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {BLOOD_GROUPS.map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setFormData({ ...formData, bloodGroup: bg })}
                      className={cn(
                        'py-2.5 rounded-xl border text-[13px] font-bold transition-all',
                        formData.bloodGroup === bg
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700'
                      )}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Contact & Address */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>
                    Mobile Number (+91)
                    <RequiredStar />
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      autoFocus
                      value={formData.phone}
                      onChange={(e) => {
                        setValidationError(null);
                        setFormData({ ...formData, phone: e.target.value });
                      }}
                      placeholder="+91 98450 00000"
                      className={cn(inputBaseClass, 'pl-10')}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="patient@example.com"
                      className={cn(inputBaseClass, 'pl-10')}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>Residential Address</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="e.g. #42, Koramangala 5th Block, Bengaluru, Karnataka"
                    className={cn(inputBaseClass, 'pl-10')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Emergency Contact Name (Optional)</label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={formData.emergencyContactName}
                      onChange={(e) =>
                        setFormData({ ...formData, emergencyContactName: e.target.value })
                      }
                      placeholder="e.g. Meera Sharma - Spouse"
                      className={cn(inputBaseClass, 'pl-10')}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Emergency Contact Phone (Optional)</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={formData.emergencyContactPhone}
                      onChange={(e) =>
                        setFormData({ ...formData, emergencyContactPhone: e.target.value })
                      }
                      placeholder="+91 98450 11111"
                      className={cn(inputBaseClass, 'pl-10')}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Allergies & Insurance */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Interactive Allergy Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[13px] font-semibold text-slate-600">
                    Known Drug Allergies
                  </label>
                  {allergyList.length === 0 ? (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      NKDA (No Known Allergies)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAllergyList([])}
                      className="text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 mb-2.5">
                  {COMMON_ALLERGIES.map((preset) => {
                    const selected = allergyList.some(
                      (a) => a.toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => toggleAllergyPreset(preset)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5',
                          selected
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700'
                        )}
                      >
                        {selected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={allergyInput}
                    onChange={(e) => setAllergyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomAllergy();
                      }
                    }}
                    placeholder="Add custom allergy and press Enter..."
                    className={inputBaseClass}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomAllergy}
                    className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors shrink-0"
                  >
                    Add
                  </button>
                </div>

                {allergyList.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {allergyList.map((alg) => (
                      <span
                        key={alg}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold"
                      >
                        {alg}
                        <button
                          type="button"
                          onClick={() =>
                            setAllergyList(allergyList.filter((item) => item !== alg))
                          }
                          className="hover:text-rose-950"
                          aria-label={`Remove ${alg}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Interactive Insurance / PMJAY Scheme */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[13px] font-semibold text-slate-600">
                    Insurance / Payment Scheme
                  </label>
                  {formData.insuranceProvider && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          insuranceProvider: '',
                          insurancePolicyNumber: '',
                        })
                      }
                      className="text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors"
                    >
                      Clear selection
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {INSURANCE_OPTIONS.map((opt) => {
                    const active = formData.insuranceProvider === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            insuranceProvider: active ? '' : opt.value,
                            insurancePolicyNumber:
                              active || opt.value === 'Cash / Self-Pay'
                                ? ''
                                : formData.insurancePolicyNumber,
                          })
                        }
                        className={cn(
                          'p-3 rounded-xl border text-left transition-all flex items-center gap-2',
                          active
                            ? 'bg-sky-50 border-sky-500 text-sky-800 shadow-xs ring-1 ring-sky-500/20'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100/70'
                        )}
                      >
                        <Shield
                          className={cn(
                            'w-4 h-4 shrink-0',
                            active ? 'text-sky-600' : 'text-slate-400'
                          )}
                        />
                        <span className="text-xs font-semibold truncate">{opt.short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {showPolicyInput && (
                <div>
                  <label className={labelClass}>Policy / PMJAY Card #</label>
                  <input
                    type="text"
                    value={formData.insurancePolicyNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, insurancePolicyNumber: e.target.value })
                    }
                    placeholder="e.g. SH-88912-KA or PMJAY-1092"
                    className={cn(inputBaseClass, 'font-mono')}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions & Mandatory Note */}
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MuiButton
              type="button"
              variant="outlined"
              disabled={step === 1}
              onClick={() => goToStep(step === 3 ? 2 : 1)}
              startIcon={<ArrowLeft className="w-4 h-4" />}
              sx={{
                textTransform: 'none',
                borderColor: '#cbd5e1',
                color: '#334155',
                borderRadius: '0.625rem',
                fontWeight: 600,
                fontSize: '0.8125rem',
                '&.Mui-disabled': {
                  borderColor: '#e2e8f0',
                  color: '#94a3b8',
                },
              }}
            >
              Back
            </MuiButton>
            <span className="hidden sm:inline-flex items-center text-xs font-medium text-slate-500 ml-1">
              <span className="text-red-600 font-bold mr-1">*</span> Mandatory fields
            </span>
          </div>

          <div className="flex items-center gap-2">
            {canQuickSubmit && step < 3 && (
              <MuiButton
                key="quick-save-btn"
                type="button"
                variant="outlined"
                onClick={validateAndSubmit}
                startIcon={<Sparkles className="w-4 h-4" />}
                sx={{
                  textTransform: 'none',
                  borderColor: '#6ee7b7',
                  color: '#047857',
                  bgcolor: '#ecfdf5',
                  '&:hover': { bgcolor: '#d1fae5', borderColor: '#34d399' },
                  borderRadius: '0.625rem',
                  fontWeight: 700,
                  fontSize: '0.8125rem',
                }}
              >
                {isEditMode ? 'Save Changes' : 'Quick Inward'}
              </MuiButton>
            )}

            {step < 3 ? (
              <MuiButton
                key="next-step-btn"
                type="button"
                variant="contained"
                onClick={handleNext}
                endIcon={<ArrowRight className="w-4 h-4" />}
                sx={{
                  textTransform: 'none',
                  bgcolor: '#0284c7',
                  '&:hover': { bgcolor: '#0369a1' },
                  borderRadius: '0.625rem',
                  fontWeight: 700,
                  fontSize: '0.8125rem',
                }}
              >
                Next Step
              </MuiButton>
            ) : (
              <MuiButton
                key="submit-patient-btn"
                type="submit"
                variant="contained"
                startIcon={<Check className="w-4 h-4" />}
                sx={{
                  textTransform: 'none',
                  bgcolor: '#059669',
                  '&:hover': { bgcolor: '#047857' },
                  borderRadius: '0.625rem',
                  fontWeight: 700,
                  fontSize: '0.8125rem',
                }}
              >
                {isEditMode ? 'Save Patient Changes' : 'Complete New Patient Inward & Issue MRN'}
              </MuiButton>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};
