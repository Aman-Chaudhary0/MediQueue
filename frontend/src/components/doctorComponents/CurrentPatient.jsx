import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  FastForward,
  FileText,
  HeartPulse,
  LoaderCircle,
  Phone,
  Pill,
  Shield,
  SkipForward,
  UserRound,
  UserX,
} from "lucide-react";
import React, { useState } from "react";

const DetailRow = ({ label, value }) => (
  <div className="flex flex-col gap-1 border-b border-slate-100 py-2 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="break-words text-sm font-medium text-slate-800 sm:text-right">{value || "—"}</span>
  </div>
);

const CollapsibleSection = ({ id, title, icon, isExpanded, onToggle, children }) => (
  <section className="overflow-hidden rounded-2xl border border-slate-200">
    <button
      type="button"
      aria-expanded={isExpanded}
      aria-controls={`${id}-content`}
      onClick={onToggle}
      className="flex w-full items-center justify-between gap-3 bg-slate-50 px-4 py-3.5 text-left transition hover:bg-indigo-50/60 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500"
    >
      <span className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
          {icon}
        </span>
        <span className="font-semibold text-slate-800">{title}</span>
      </span>
      {isExpanded ? <ChevronUp size={18} className="shrink-0 text-slate-500" /> : <ChevronDown size={18} className="shrink-0 text-slate-500" />}
    </button>
    {isExpanded && (
      <div id={`${id}-content`} className="bg-white px-4 py-3">
        {children}
      </div>
    )}
  </section>
);

const CurrentPatient = ({
  patient,
  nextPatient,
  loading,
  error,
  actionLoading,
  actionError,
  canMarkNoShow,
  onRetry,
  onMarkCompleted,
  onNextPatient,
  onSkipPatient,
  onMarkNoShow,
}) => {
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    medical: true,
    allergies: false,
    medications: false,
    emergency: false,
    insurance: false,
  });

  const toggleSection = (section) => {
    setExpandedSections((current) => ({ ...current, [section]: !current[section] }));
  };

  if (loading) {
    return (
      <section className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <LoaderCircle size={26} className="animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-500">Loading today’s queue…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section role="alert" className="flex flex-col gap-4 rounded-3xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-start gap-3 text-sm text-rose-700">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          {error}
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          Try again
        </button>
      </section>
    );
  }

  if (!patient) {
    return (
      <section className="flex min-h-56 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white px-5 text-center shadow-sm">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
          <UserRound size={25} />
        </span>
        <h2 className="mt-4 font-semibold text-slate-900">No active patient</h2>
        <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
          There isn’t a patient in consultation right now. The next appointment will appear here.
        </p>
      </section>
    );
  }

  const isInConsultation = patient.status === "confirmed";
  const isQueueEligible = ["pending", "confirmed"].includes(patient.status);
  const patientStatusLabel = isInConsultation ? "In consultation" : "Waiting";
  const statusClass = isInConsultation
    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
    : "bg-amber-50 text-amber-700 ring-amber-200";

  return (
    <section className="space-y-5">
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-5 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              {isInConsultation ? "Now serving" : "Up next"}
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">Current patient</h2>
          </div>
          <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ${statusClass}`}>
            <span className="h-2 w-2 rounded-full bg-current" />
            {patientStatusLabel}
          </span>
        </div>

        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[180px_1fr] lg:items-center">
          <div className="flex flex-row items-center gap-4 rounded-2xl bg-indigo-50/70 p-4 lg:flex-col lg:justify-center lg:py-6">
            <div className="text-left lg:text-center">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600">Token</p>
              <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-indigo-950 sm:text-5xl">
                {patient.token}
              </p>
            </div>
            <span className="text-sm font-medium text-indigo-700 lg:mt-1">{patient.time}</span>
          </div>

          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            {patient.profilePic ? (
              <img src={patient.profilePic} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-4 ring-slate-50" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-500">
                {patient.name.trim().charAt(0).toUpperCase() || "P"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xl font-bold text-slate-950">{patient.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{patient.age} yrs <span aria-hidden="true">·</span> {patient.gender}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-2"><Phone size={15} className="text-slate-400" />{patient.phone}</span>
                <span className="inline-flex items-center gap-2"><CalendarDays size={15} className="text-slate-400" />{patient.date}</span>
                <span className="inline-flex items-center gap-2"><Clock3 size={15} className="text-slate-400" />{patient.time}</span>
              </div>
            </div>
          </div>
        </div>

        {actionError && (
          <div role="alert" className="mx-5 mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:mx-6">
            {actionError}
          </div>
        )}

        <div className="grid gap-2 border-t border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
          <button
            type="button"
            onClick={onMarkCompleted}
            disabled={actionLoading || !isInConsultation}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckCircle2 size={17} />
            {actionLoading ? "Updating…" : "Complete visit"}
          </button>
          <button
            type="button"
            onClick={onNextPatient}
            disabled={actionLoading || !isQueueEligible || (isInConsultation && !nextPatient)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FastForward size={17} />
            {isInConsultation
              ? nextPatient ? `Call next · #${nextPatient.token}` : "No next patient"
              : `Start visit · #${patient.token}`}
          </button>
          <button
            type="button"
            onClick={onSkipPatient}
            disabled={actionLoading || !isQueueEligible}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SkipForward size={17} />
            Skip patient
          </button>
          <button
            type="button"
            onClick={onMarkNoShow}
            disabled={actionLoading || !canMarkNoShow}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserX size={17} />
            Mark no-show
          </button>
        </div>
      </article>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-950">Patient information</h2>
          <p className="mt-1 text-sm text-slate-500">Review details relevant to today’s visit.</p>
        </div>

        <div className="space-y-3">
          <CollapsibleSection
            id="basic"
            title="Basic information"
            icon={<UserRound size={18} />}
            isExpanded={expandedSections.basic}
            onToggle={() => toggleSection("basic")}
          >
            <div className="grid gap-x-8 md:grid-cols-2">
              <DetailRow label="Patient name" value={patient.name} />
              <DetailRow label="Age / gender" value={`${patient.age} yrs / ${patient.gender}`} />
              <DetailRow label="Contact" value={patient.phone} />
              <DetailRow label="Token number" value={patient.token} />
              <DetailRow label="Queue status" value={patientStatusLabel} />
              <DetailRow label="Appointment time" value={patient.time} />
              <DetailRow label="Appointment date" value={patient.date} />
              <DetailRow label="Consultation fee" value={`Rs. ${patient.consultationFee}`} />
            </div>
          </CollapsibleSection>

          <CollapsibleSection
            id="medical"
            title="Medical history"
            icon={<HeartPulse size={18} />}
            isExpanded={expandedSections.medical}
            onToggle={() => toggleSection("medical")}
          >
            {patient.medicalHistory
              ? <p className="whitespace-pre-wrap rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-slate-700">{patient.medicalHistory}</p>
              : <p className="text-sm text-slate-500">No medical history recorded.</p>}
          </CollapsibleSection>

          <CollapsibleSection
            id="allergies"
            title="Allergies"
            icon={<AlertTriangle size={18} />}
            isExpanded={expandedSections.allergies}
            onToggle={() => toggleSection("allergies")}
          >
            {patient.allergies
              ? <p className="whitespace-pre-wrap rounded-xl bg-rose-50 p-3 text-sm leading-6 text-rose-800">{patient.allergies}</p>
              : <p className="text-sm text-slate-500">No allergies recorded.</p>}
          </CollapsibleSection>

          <CollapsibleSection
            id="medications"
            title="Current medications"
            icon={<Pill size={18} />}
            isExpanded={expandedSections.medications}
            onToggle={() => toggleSection("medications")}
          >
            {patient.currentMedications
              ? <p className="whitespace-pre-wrap rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-slate-700">{patient.currentMedications}</p>
              : <p className="text-sm text-slate-500">No medications recorded.</p>}
          </CollapsibleSection>

          <CollapsibleSection
            id="emergency"
            title="Emergency contact"
            icon={<Phone size={18} />}
            isExpanded={expandedSections.emergency}
            onToggle={() => toggleSection("emergency")}
          >
            {patient.emergencyContact && (patient.emergencyContact.name || patient.emergencyContact.phone) ? (
              <div className="grid gap-x-8 md:grid-cols-2">
                {patient.emergencyContact.name && <DetailRow label="Contact name" value={patient.emergencyContact.name} />}
                {patient.emergencyContact.relationship && <DetailRow label="Relationship" value={patient.emergencyContact.relationship} />}
                {patient.emergencyContact.phone && <DetailRow label="Phone number" value={patient.emergencyContact.phone} />}
              </div>
            ) : <p className="text-sm text-slate-500">No emergency contact recorded.</p>}
          </CollapsibleSection>

          <CollapsibleSection
            id="insurance"
            title="Insurance details"
            icon={<Shield size={18} />}
            isExpanded={expandedSections.insurance}
            onToggle={() => toggleSection("insurance")}
          >
            {patient.insuranceDetails && (patient.insuranceDetails.provider || patient.insuranceDetails.policyNumber) ? (
              <div className="grid gap-x-8 md:grid-cols-2">
                {patient.insuranceDetails.provider && <DetailRow label="Insurance provider" value={patient.insuranceDetails.provider} />}
                {patient.insuranceDetails.policyNumber && <DetailRow label="Policy number" value={patient.insuranceDetails.policyNumber} />}
                {patient.insuranceDetails.groupNumber && <DetailRow label="Group number" value={patient.insuranceDetails.groupNumber} />}
              </div>
            ) : <p className="text-sm text-slate-500">No insurance details recorded.</p>}
          </CollapsibleSection>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
          <FileText size={15} className="mt-0.5 shrink-0" />
          Confirm patient-provided details with them before making clinical decisions.
        </div>
      </section>
    </section>
  );
};

export default CurrentPatient;
