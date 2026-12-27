import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  User,
  Phone,
  MapPin,
  Droplets,
  AlertCircle,
  Trash2,
  Upload,
  CheckCircle2,
  Stethoscope,
  Building2,
} from 'lucide-react';
import { DatePicker } from '../common/DatePicker';
import { PhotoPreviewModal } from '../common/PhotoPreviewModal';
import { SearchableSelect } from '../common/SearchableSelect';
import { cn } from '../../lib/utils';

export interface PatientInwardFormData {
  name: string;
  relationType: 'S/O' | 'D/O' | 'Spouse' | '';
  guardianName: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  age: string;
  dob: string;
  maritalStatus: string;
  phone: string;
  emergencyContactPhone: string;
  bloodGroup: string;
  address: string;
  photoUrl: string;
  // Preserved existing optional fields on edit
  email: string;
  allergies: string;
  emergencyContactName: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  referredDoctorName: string;
  referredHospitalName: string;
}

interface NewPatientInwardPageProps {
  formData: PatientInwardFormData;
  setFormData: React.Dispatch<React.SetStateAction<PatientInwardFormData>>;
  onSubmit: () => void;
  onCancel: () => void;
  mode?: 'create' | 'edit';
  editingMrn?: string;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const MARITAL_STATUS_OPTIONS = [
  'Single',
  'Married',
  'Divorced',
  'Widowed',
  'Other',
];

const RequiredStar: React.FC = () => (
  <span className="text-rose-500 ml-0.5" aria-hidden="true">
    *
  </span>
);

const calculateAgeFromDob = (rawDob: string): string => {
  const raw = rawDob.trim();
  if (!raw || !raw.includes('-')) return '';
  const parts = raw.split('-');
  if (parts.length !== 3) return '';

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
    return '';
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
    return '';
  }

  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return String(Math.max(0, age));
};

const calculateDobFromAge = (rawAge: string): string => {
  const trimmed = rawAge.trim();
  if (!trimmed) return '';
  const ageNum = Number(trimmed);
  if (isNaN(ageNum) || !Number.isFinite(ageNum) || ageNum < 0 || ageNum > 130) {
    return '';
  }
  const today = new Date();
  const birthYear = today.getFullYear() - Math.floor(ageNum);
  return `01-01-${birthYear}`;
};

export const NewPatientInwardPage: React.FC<NewPatientInwardPageProps> = ({
  formData,
  setFormData,
  onSubmit,
  onCancel,
  mode = 'create',
  editingMrn,
}) => {
  const isEditMode = mode === 'edit';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const handleDobChange = (val: string) => {
    setValidationError(null);
    if (!val.trim()) {
      setFormData((prev) => ({ ...prev, dob: '', age: '' }));
      return;
    }
    const derivedAge = calculateAgeFromDob(val);
    setFormData((prev) => ({
      ...prev,
      dob: val,
      age: derivedAge !== '' ? derivedAge : prev.age,
    }));
  };

  const handleAgeChange = (val: string) => {
    setValidationError(null);
    if (!val.trim()) {
      setFormData((prev) => ({ ...prev, age: '', dob: '' }));
      return;
    }
    const derivedDob = calculateDobFromAge(val);
    setFormData((prev) => ({
      ...prev,
      age: val,
      dob: derivedDob || prev.dob,
    }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhotoError(null);
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Photo size must be 2 MB or less.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoError(null);
    setFormData((prev) => ({ ...prev, photoUrl: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      setValidationError('Please enter patient Name.');
      return;
    }
    if (!formData.gender) {
      setValidationError('Please select Gender.');
      return;
    }
    if (!formData.phone.trim()) {
      setValidationError('Please enter Phone Number.');
      return;
    }
    if (!formData.address.trim()) {
      setValidationError('Please enter Address.');
      return;
    }

    setValidationError(null);
    onSubmit();
  };

  const initials = formData.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const labelClass = 'block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5';
  const inputClass =
    'w-full px-3.5 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors';

  return (
    <div className="space-y-6">
      {/* Page Header (Reference ProjectDetails style) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to Patients"
            className="mt-0.5 p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-white">
                {isEditMode ? 'Update Patient Details' : 'New Patient Inward'}
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                {isEditMode && editingMrn ? editingMrn : 'MRN-AUTO'}
              </span>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              {isEditMode
                ? 'Update patient demographics, contact details, address, and photo.'
                : 'Fill in the patient details below to register a new inward record.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="self-start sm:self-auto px-3.5 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
        >
          Back to All Patients
        </button>
      </div>

      {/* Inline Validation Error */}
      {validationError && (
        <div className="p-3.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span className="font-medium">{validationError}</span>
        </div>
      )}

      {/* Main Form Grid */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Form Fields Card */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-zinc-800 dark:text-zinc-200">
              Patient Information
            </h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Fields marked with <span className="text-rose-500">*</span> are required
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Name* */}
            <div>
              <label htmlFor="patient-name" className={labelClass}>
                Name
                <RequiredStar />
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="patient-name"
                  type="text"
                  autoFocus
                  required
                  value={formData.name}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormData((prev) => ({ ...prev, name: e.target.value }));
                  }}
                  placeholder="Enter full name (e.g. Ramesh Sharma)"
                  className={cn(inputClass, 'pl-9')}
                />
              </div>
            </div>

            {/* S/O, D/O or Spouse Name */}
            <div>
              <label htmlFor="patient-guardian-name" className={labelClass}>
                S/O, D/O or Spouse Name
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="grid grid-cols-3 gap-1.5 sm:w-64 shrink-0" role="group" aria-label="Relation type">
                  {(['S/O', 'D/O', 'Spouse'] as const).map((rel) => {
                    const active = formData.relationType === rel;
                    return (
                      <button
                        key={rel}
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            relationType: active ? '' : rel,
                          }))
                        }
                        className={cn(
                          'py-2 rounded-md border text-xs sm:text-sm font-medium transition-colors',
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                        )}
                      >
                        {rel}
                      </button>
                    );
                  })}
                </div>
                <div className="relative flex-1">
                  <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="patient-guardian-name"
                    type="text"
                    value={formData.guardianName}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, guardianName: e.target.value }))
                    }
                    placeholder={
                      formData.relationType === 'S/O'
                        ? "Enter father's name"
                        : formData.relationType === 'D/O'
                        ? "Enter father's name"
                        : formData.relationType === 'Spouse'
                        ? "Enter spouse's name"
                        : 'Enter father / spouse name'
                    }
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </div>
            </div>

            {/* Gender* & Marital Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className={labelClass}>
                  Gender
                  <RequiredStar />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Male', 'Female', 'Other'] as const).map((g) => {
                    const active = formData.gender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setValidationError(null);
                          setFormData((prev) => ({ ...prev, gender: g }));
                        }}
                        className={cn(
                          'py-2 rounded-md border text-sm font-medium transition-colors',
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                        )}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="patient-marital-status" className={labelClass}>
                  Marital Status
                </label>
                <SearchableSelect
                  id="patient-marital-status"
                  value={formData.maritalStatus}
                  onChange={(val) =>
                    setFormData((prev) => ({ ...prev, maritalStatus: val }))
                  }
                  placeholder="Select marital status"
                  searchPlaceholder="Search marital status..."
                  options={[
                    { value: '', label: 'Select marital status' },
                    ...MARITAL_STATUS_OPTIONS.map((status) => ({
                      value: status,
                      label: status,
                    })),
                  ]}
                />
              </div>
            </div>

            {/* Date of Birth & Age */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className={labelClass}>Date of Birth</label>
                <DatePicker
                  value={formData.dob}
                  onChange={handleDobChange}
                  placeholder="DD-MM-YYYY"
                  inputClassName="py-2 text-sm border-zinc-300 dark:border-zinc-700 rounded-md"
                />
              </div>

              <div>
                <label htmlFor="patient-age" className={labelClass}>
                  Age (Years)
                </label>
                <input
                  id="patient-age"
                  type="number"
                  min={0}
                  max={130}
                  value={formData.age}
                  onChange={(e) => handleAgeChange(e.target.value)}
                  placeholder="Enter age or select DOB"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Phone Number* & Emergency Contact Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="patient-phone" className={labelClass}>
                  Phone Number
                  <RequiredStar />
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="patient-phone"
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => {
                      setValidationError(null);
                      setFormData((prev) => ({ ...prev, phone: e.target.value }));
                    }}
                    placeholder="+91 98450 00000"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="patient-emergency-phone" className={labelClass}>
                  Emergency Contact Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="patient-emergency-phone"
                    type="tel"
                    value={formData.emergencyContactPhone}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        emergencyContactPhone: e.target.value,
                      }))
                    }
                    placeholder="+91 98450 11111"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </div>
            </div>

            {/* Blood Group */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Blood Group
                </label>
                {formData.bloodGroup && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, bloodGroup: '' }))}
                    className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {BLOOD_GROUPS.map((bg) => {
                  const active = formData.bloodGroup === bg;
                  return (
                    <button
                      key={bg}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          bloodGroup: active ? '' : bg,
                        }))
                      }
                      className={cn(
                        'py-2 rounded-md border text-sm font-medium transition-colors',
                        active
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-300 dark:hover:border-rose-800'
                      )}
                    >
                      {bg}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Address* */}
            <div>
              <label htmlFor="patient-address" className={labelClass}>
                Address
                <RequiredStar />
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 top-3 pointer-events-none" />
                <textarea
                  id="patient-address"
                  rows={3}
                  required
                  value={formData.address}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormData((prev) => ({ ...prev, address: e.target.value }));
                  }}
                  placeholder="Enter complete residential address, city, and pin code"
                  className={cn(inputClass, 'pl-9 resize-none')}
                />
              </div>
            </div>

            {/* Referred Doctor Name & Hospital Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
              <div>
                <label htmlFor="patient-referred-doctor" className={labelClass}>
                  Referred Doctor Name
                </label>
                <div className="relative">
                  <Stethoscope className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="patient-referred-doctor"
                    type="text"
                    value={formData.referredDoctorName}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, referredDoctorName: e.target.value }))
                    }
                    placeholder="e.g. Dr. Arvind Kumar"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="patient-referred-hospital" className={labelClass}>
                  Referred Hospital Name
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="patient-referred-hospital"
                    type="text"
                    value={formData.referredHospitalName}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, referredHospitalName: e.target.value }))
                    }
                    placeholder="e.g. Apollo Clinic / City Hospital"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Submit Footer */}
          <div className="border-t border-zinc-200 dark:border-zinc-800 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-end gap-3 bg-zinc-50/60 dark:bg-zinc-900/40">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 text-sm font-medium rounded bg-gradient-to-br from-blue-500 to-blue-600 text-white hover:opacity-90 transition-opacity flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isEditMode ? 'Update Patient' : 'Submit'}
            </button>
          </div>
        </div>

        {/* Right: Photo Upload & Live Summary Card */}
        <div className="space-y-6">
          {/* Photo Card */}
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 flex items-center gap-2">
              <Camera className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
              <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Patient Photo
              </h2>
            </div>

            <div className="p-5 flex flex-col items-center text-center gap-4">
              {formData.photoUrl ? (
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  title="Click to preview photo"
                  className="rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:ring-2 hover:ring-blue-500 transition-all cursor-zoom-in"
                >
                  <img
                    src={formData.photoUrl}
                    alt={formData.name || 'Patient preview'}
                    className="w-32 h-32 object-cover"
                  />
                </button>
              ) : (
                <div className="w-32 h-32 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-500 gap-1.5">
                  {initials ? (
                    <span className="text-2xl font-semibold text-zinc-600 dark:text-zinc-300">
                      {initials}
                    </span>
                  ) : (
                    <>
                      <User className="w-8 h-8" />
                      <span className="text-[11px]">No photo</span>
                    </>
                  )}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
                id="patient-photo-upload"
              />

              <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-medium rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {formData.photoUrl ? 'Change Photo' : 'Upload Photo'}
                </button>

                {formData.photoUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="px-3 py-2 text-xs font-medium rounded border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                JPG, PNG or WebP · Max 2 MB
              </p>

              {photoError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  {photoError}
                </p>
              )}
            </div>
          </div>

          {/* Live Summary Card */}
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5">
              <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Record Summary
              </h2>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Name</span>
                <span className="font-medium text-zinc-900 dark:text-white truncate max-w-[180px]">
                  {formData.name.trim() || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {formData.relationType || 'S/O / D/O / Spouse'}
                </span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate max-w-[180px]">
                  {formData.guardianName.trim() || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Gender / Age</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {formData.gender || '—'}
                  {formData.age ? ` · ${formData.age} yrs` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Marital Status</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {formData.maritalStatus || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Phone</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                  {formData.phone.trim() || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Emergency</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                  {formData.emergencyContactPhone.trim() || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Blood Group</span>
                {formData.bloodGroup ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-400 font-medium">
                    <Droplets className="w-3 h-3" />
                    {formData.bloodGroup}
                  </span>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>

      <PhotoPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        imageUrl={formData.photoUrl}
        title={formData.name.trim() || 'Patient Photo'}
        subtitle={isEditMode && editingMrn ? editingMrn : undefined}
      />
    </div>
  );
};
