import React from 'react';
import {
  Printer,
  Phone,
  Mail,
  Calendar,
  Clock,
  ShieldCheck,
  Building2,
  BadgeCheck,
  MapPin,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { Staff, HospitalProfile } from '../../types/hospital';
import { Modal } from './Modal';
import { printDocumentContent } from '../../lib/print';

interface StaffIdCardModalProps {
  staff: Staff | null;
  hospitalProfile: HospitalProfile;
  onClose: () => void;
}

export const StaffIdCardModal: React.FC<StaffIdCardModalProps> = ({
  staff,
  hospitalProfile,
  onClose,
}) => {
  if (!staff) return null;

  const fullName = `${staff.firstName} ${staff.lastName}`.trim();
  const initials = `${staff.firstName?.[0] || ''}${staff.lastName?.[0] || ''}`.toUpperCase();
  const roleLabel = staff.role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  // Deterministic crisp visual barcode pattern derived from Employee ID
  const barSeed = (staff.employeeId || staff.id).split('').map((c) => c.charCodeAt(0));
  const bars = Array.from({ length: 34 }, (_, i) => {
    const val = barSeed[i % barSeed.length] + i * 7;
    return {
      width: val % 3 === 0 ? 3 : val % 2 === 0 ? 2 : 1,
      gap: i % 5 === 0 ? 2 : 1,
      tall: i % 7 === 0 ? 'h-9' : 'h-7',
    };
  });

  return (
    <Modal
      isOpen={!!staff}
      onClose={onClose}
      title={`Staff ID Card · ${staff.employeeId}`}
      subtitle={`${fullName} — Front & Back Side (Hospital Address & Details)`}
      maxWidth="3xl"
    >
      <div className="space-y-4 text-xs">
        {/* Printable Front & Back CR80 Hospital ID Cards */}
        <div
          id="staff-id-print-content"
          className="po-print-paper grid grid-cols-1 sm:grid-cols-2 gap-5 justify-items-center"
        >
          {/* ================= FRONT SIDE ================= */}
          <div className="w-full max-w-[330px] flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 text-center mb-1.5">
              Front Side
            </p>
            <div className="flex-1 rounded-xl overflow-hidden border-2 border-blue-700/80 dark:border-blue-500/70 bg-white dark:bg-zinc-950 shadow-md flex flex-col">
              {/* Lanyard Slot + Header */}
              <div className="bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 px-5 pt-3 pb-4 text-center text-white">
                <div className="w-12 h-2 rounded-full bg-white/30 mx-auto mb-2.5 border border-white/40" />
                <div className="flex items-center justify-center gap-2">
                  <div className="w-8 h-8 rounded-md bg-white/15 border border-white/25 flex items-center justify-center shrink-0 overflow-hidden">
                    {hospitalProfile.logoUrl ? (
                      <img
                        src={hospitalProfile.logoUrl}
                        alt={hospitalProfile.appName || 'Logo'}
                        className="w-full h-full object-contain bg-white p-0.5"
                      />
                    ) : (
                      <Building2 className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-bold leading-tight truncate tracking-wide">
                      {hospitalProfile.appName || 'Easy Care'}
                    </p>
                    <p className="text-[9px] text-blue-100 uppercase tracking-[0.12em] truncate">
                      {hospitalProfile.hospitalName || 'Super-Speciality Hospital'}
                    </p>
                  </div>
                </div>
                <div className="mt-2 inline-block px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[9px] font-semibold uppercase tracking-[0.18em] text-white">
                  Staff Identity Card
                </div>
              </div>

              {/* Avatar + Name + Employee ID */}
              <div className="px-5 pt-4 pb-3 text-center">
                <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-blue-600 to-slate-800 text-white text-2xl font-bold flex items-center justify-center border-4 border-white dark:border-zinc-900 shadow-md ring-2 ring-blue-200 dark:ring-blue-800">
                  {initials}
                </div>

                <h2 className="text-base font-bold text-zinc-900 dark:text-white mt-2.5 leading-snug">
                  {fullName}
                </h2>
                <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  {staff.designation}
                </p>

                <div className="mt-2 flex items-center justify-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-slate-900 dark:bg-blue-600 text-white font-mono text-[11px] font-bold tracking-wider">
                    <BadgeCheck className="w-3 h-3" />
                    {staff.employeeId}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-[10px] font-semibold">
                    {roleLabel}
                  </span>
                </div>
              </div>

              {/* Staff Details */}
              <div className="px-5 pb-3 space-y-1.5 text-[11px] flex-1">
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-500 font-medium">Department</span>
                  <span className="col-span-2 font-semibold text-zinc-900 dark:text-zinc-100 text-right truncate">
                    {staff.departmentName || 'General'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-500 font-medium flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Phone
                  </span>
                  <span className="col-span-2 font-mono font-semibold text-zinc-900 dark:text-zinc-100 text-right">
                    {staff.phone}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-500 font-medium flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Joined
                  </span>
                  <span className="col-span-2 font-mono text-zinc-800 dark:text-zinc-200 text-right">
                    {staff.joiningDate}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-500 font-medium flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Shift
                  </span>
                  <span className="col-span-2 text-zinc-800 dark:text-zinc-200 text-right truncate">
                    {staff.shiftTiming || 'Regular'}
                  </span>
                </div>
                {staff.licenseNumber && (
                  <div className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-100 dark:border-zinc-800">
                    <span className="text-zinc-500 font-medium flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> License
                    </span>
                    <span className="col-span-2 font-mono font-semibold text-zinc-800 dark:text-zinc-200 text-right truncate">
                      {staff.licenseNumber}
                    </span>
                  </div>
                )}
              </div>

              {/* Barcode + Sign */}
              <div className="px-5 pb-3 pt-1 flex items-end justify-between gap-3">
                <div className="flex flex-col items-start">
                  <div className="flex items-end" aria-hidden="true">
                    {bars.map((b, idx) => (
                      <span
                        key={idx}
                        className={`inline-block bg-zinc-900 dark:bg-zinc-200 ${b.tall}`}
                        style={{ width: `${b.width}px`, marginRight: `${b.gap}px` }}
                      />
                    ))}
                  </div>
                  <span className="text-[9px] font-mono tracking-[0.2em] text-zinc-500 mt-0.5">
                    {staff.employeeId}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <div className="border-t border-zinc-500 w-24 pt-0.5 text-[9px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Authorized Sign
                  </div>
                </div>
              </div>

              <div className="bg-blue-700 text-white px-4 py-1.5 text-center text-[9px] font-semibold uppercase tracking-[0.14em]">
                {hospitalProfile.shortName || hospitalProfile.appName || 'Easy Care'} · Valid Employee
              </div>
            </div>
          </div>

          {/* ================= BACK SIDE (ADDRESS & HOSPITAL DETAILS) ================= */}
          <div className="w-full max-w-[330px] flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 text-center mb-1.5">
              Back Side
            </p>
            <div className="flex-1 rounded-xl overflow-hidden border-2 border-slate-700/80 dark:border-zinc-600 bg-white dark:bg-zinc-950 shadow-md flex flex-col">
              {/* Top Band */}
              <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-slate-800 px-5 pt-3 pb-3 text-center text-white">
                <div className="w-12 h-2 rounded-full bg-white/30 mx-auto mb-2 border border-white/40" />
                <p className="text-sm font-bold tracking-wide leading-tight">
                  {hospitalProfile.hospitalName || 'Easy Care Super-Speciality Hospital'}
                </p>
                {hospitalProfile.tagline && (
                  <p className="text-[9px] text-blue-100 mt-0.5">{hospitalProfile.tagline}</p>
                )}
                {hospitalProfile.accreditation && (
                  <p className="mt-1 inline-block px-2 py-0.5 rounded bg-white/15 border border-white/25 text-[9px] font-medium">
                    {hospitalProfile.accreditation}
                  </p>
                )}
              </div>

              {/* Hospital Address & Contact Details */}
              <div className="px-5 py-4 space-y-2.5 text-[11px] flex-1">
                <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/70 space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    Hospital Address
                  </p>
                  <p className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
                    {hospitalProfile.address || 'Main Hospital Campus'}
                  </p>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                    <span className="text-zinc-500 flex items-center gap-1 shrink-0">
                      <Phone className="w-3 h-3" /> Helpline
                    </span>
                    <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 text-right">
                      {hospitalProfile.phone || '—'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                    <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 shrink-0">
                      <AlertCircle className="w-3 h-3" /> Emergency
                    </span>
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-300 text-right">
                      {hospitalProfile.emergencyContact || hospitalProfile.phone || '—'}
                    </span>
                  </div>
                  {hospitalProfile.email && (
                    <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                      <span className="text-zinc-500 flex items-center gap-1 shrink-0">
                        <Mail className="w-3 h-3" /> Email
                      </span>
                      <span className="text-zinc-800 dark:text-zinc-200 text-right break-all">
                        {hospitalProfile.email}
                      </span>
                    </div>
                  )}
                  {hospitalProfile.website && (
                    <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                      <span className="text-zinc-500 flex items-center gap-1 shrink-0">
                        <Globe className="w-3 h-3" /> Website
                      </span>
                      <span className="text-blue-700 dark:text-blue-400 text-right break-all">
                        {hospitalProfile.website}
                      </span>
                    </div>
                  )}
                  {hospitalProfile.drugLicenseNumber && (
                    <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                      <span className="text-zinc-500 shrink-0">Drug Lic.</span>
                      <span className="font-mono text-zinc-800 dark:text-zinc-200 text-right">
                        {hospitalProfile.drugLicenseNumber}
                      </span>
                    </div>
                  )}
                  {hospitalProfile.gstin && (
                    <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-1">
                      <span className="text-zinc-500 shrink-0">GSTIN</span>
                      <span className="font-mono text-zinc-800 dark:text-zinc-200 text-right">
                        {hospitalProfile.gstin}
                      </span>
                    </div>
                  )}
                </div>

                {/* Staff Contact / Terms */}
                <div className="pt-1 space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                    Important Instructions
                  </p>
                  <ul className="text-[10px] text-zinc-600 dark:text-zinc-400 space-y-1 list-disc pl-3.5 leading-snug">
                    <li>This card is property of <strong>{hospitalProfile.appName || 'Easy Care'}</strong> and is non-transferable.</li>
                    <li>Must be displayed prominently at all times within hospital premises.</li>
                    <li>If found, please return to the HR / Admin Office at the address above.</li>
                  </ul>
                </div>
              </div>

              {/* Back Side Signatory Footer */}
              <div className="bg-slate-100 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 px-5 py-3 flex items-end justify-between gap-3">
                <div className="text-[9px] text-zinc-500">
                  <p className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
                    ID: {staff.employeeId}
                  </p>
                  <p>{staff.email || staff.phone}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="border-t border-zinc-500 w-24 pt-0.5 text-[9px] font-semibold text-zinc-700 dark:text-zinc-300">
                    HR / Director Sign
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md font-medium text-zinc-700 dark:text-zinc-200"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => printDocumentContent('staff-id-print-content', 'po-print-sheet', 'printing-po')}
            className="w-full sm:w-auto px-5 py-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white rounded-md font-medium inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Print Front &amp; Back ID
          </button>
        </div>
      </div>
    </Modal>
  );
};
