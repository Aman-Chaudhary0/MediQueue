import React from "react";
import {
  Ban,
  CheckCircle2,
  LoaderCircle,
  Mail,
  PauseCircle,
  Phone,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";

const getStatusStyle = (status) => {
  if (status === "Active") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "On Leave") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

const getVerificationStyle = (status) => {
  if (status === "approved") return "bg-emerald-50 text-emerald-700";
  if (status === "pending") return "bg-amber-50 text-amber-700";
  if (status === "suspended" || status === "rejected") return "bg-rose-50 text-rose-700";
  return "bg-slate-100 text-slate-600";
};

const DoctorAvatar = ({ doctor, compact = false }) => (
  doctor.image ? (
    <img
      src={doctor.image}
      alt=""
      aria-hidden="true"
      className={`${compact ? "h-11 w-11 rounded-xl" : "h-12 w-12 rounded-2xl"} shrink-0 object-cover ring-1 ring-inset ring-slate-200`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${compact ? "h-11 w-11 rounded-xl text-sm" : "h-12 w-12 rounded-2xl text-base"} flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-100 to-cyan-100 font-bold text-indigo-700 ring-1 ring-inset ring-indigo-100`}
    >
      {(doctor.name || "D").trim().charAt(0).toUpperCase()}
    </span>
  )
);

const DoctorIdentity = ({ doctor, compact = false, showEmail = true }) => (
  <div className="flex min-w-0 items-center gap-3">
    <DoctorAvatar doctor={doctor} compact={compact} />
    <div className="min-w-0">
      <h3 className="truncate font-semibold text-slate-900">{doctor.name || "Doctor"}</h3>
      {showEmail && <p className="mt-0.5 truncate text-xs text-slate-500">{doctor.email || "Email not added"}</p>}
      <p className="mt-1 truncate font-mono text-[10px] text-slate-400" title={doctor.id}>
        ID · {doctor.id || "Unavailable"}
      </p>
    </div>
  </div>
);

const ContactLine = ({ icon: Icon, children }) => (
  <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
    {React.createElement(Icon, { size: 14, "aria-hidden": true, className: "shrink-0 text-slate-400" })}
    <span className="truncate">{children || "Not provided"}</span>
  </div>
);

const DoctorInfoCard = ({
  doctor,
  isTableRow = true,
  isConfirmingDelete = false,
  onRequestDelete,
  onConfirmDelete,
  onAbortDelete,
  onWorkflowAction,
  actionLoading = false,
  deleteLoading = false,
}) => {
  const verificationStatus = String(doctor.verificationStatus || "approved").toLowerCase();
  const status = String(doctor.status || "").toLowerCase();
  const workflowActions = [];

  if (verificationStatus === "pending") {
    workflowActions.push({
      key: "approve",
      label: "Approve",
      icon: CheckCircle2,
      className: "border-emerald-200 text-emerald-700 hover:bg-emerald-50",
    });
    workflowActions.push({
      key: "reject",
      label: "Reject",
      icon: Ban,
      className: "border-rose-200 text-rose-700 hover:bg-rose-50",
    });
  } else if (verificationStatus === "suspended") {
    workflowActions.push({
      key: "reactivate",
      label: "Reactivate",
      icon: RotateCcw,
      className: "border-emerald-200 text-emerald-700 hover:bg-emerald-50",
    });
  } else if (status === "active") {
    workflowActions.push({
      key: "deactivate",
      label: "Deactivate",
      icon: PauseCircle,
      className: "border-amber-200 text-amber-700 hover:bg-amber-50",
    });
    workflowActions.push({
      key: "suspend",
      label: "Suspend",
      icon: Ban,
      className: "border-rose-200 text-rose-700 hover:bg-rose-50",
    });
  } else if (verificationStatus === "approved") {
    workflowActions.push({
      key: "reactivate",
      label: "Reactivate",
      icon: RotateCcw,
      className: "border-emerald-200 text-emerald-700 hover:bg-emerald-50",
    });
  }

  const workflowButtons = workflowActions.map(({ key, label, icon: Icon, className }) => (
    <button
      key={key}
      type="button"
      onClick={() => onWorkflowAction?.(doctor.doctorProfileId, key)}
      disabled={actionLoading || !doctor.doctorProfileId}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {actionLoading ? <LoaderCircle size={14} className="animate-spin" /> : React.createElement(Icon, { size: 14 })}
      {label}
    </button>
  ));

  const deleteControl = isConfirmingDelete ? (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5">
      <span className="mr-1 text-xs font-medium text-rose-800">Remove this doctor?</span>
      <button
        type="button"
        onClick={onConfirmDelete}
        disabled={deleteLoading}
        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
      >
        {deleteLoading ? <LoaderCircle size={14} className="animate-spin" /> : <Trash2 size={14} />}
        {deleteLoading ? "Removing…" : "Confirm"}
      </button>
      <button
        type="button"
        onClick={onAbortDelete}
        disabled={deleteLoading}
        className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-white disabled:opacity-60"
      >
        Cancel
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={onRequestDelete}
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
    >
      <Trash2 size={14} />
      Delete
    </button>
  );

  const stateBadges = (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStatusStyle(doctor.status)}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {doctor.status || "Unknown"}
      </span>
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${getVerificationStyle(verificationStatus)}`}>
        {verificationStatus === "suspended" && <ShieldAlert size={11} />}
        {verificationStatus}
      </span>
    </div>
  );

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {workflowButtons}
      {deleteControl}
    </div>
  );

  if (!isTableRow) {
    return (
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <DoctorIdentity doctor={doctor} />
          {stateBadges}
        </div>

        <div className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Specialty</p>
            <p className="mt-1 truncate text-sm font-medium text-slate-700">{doctor.specialty || "—"}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Department</p>
            <p className="mt-1 truncate text-sm font-medium text-slate-700">{doctor.department || "—"}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Experience</p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {doctor.experience && doctor.experience !== "—" ? `${doctor.experience} years` : "—"}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Contact</p>
            <div className="mt-1">
              <ContactLine icon={Phone}>{doctor.phone}</ContactLine>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-medium text-slate-500">Doctor account actions</p>
          {actions}
        </div>
      </article>
    );
  }

  return (
    <tr className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-indigo-50/30">
      <td className="px-4 py-4">
        <DoctorIdentity doctor={doctor} compact showEmail={false} />
      </td>
      <td className="px-4 py-4 text-sm text-slate-700">{doctor.specialty || "—"}</td>
      <td className="px-4 py-4 text-sm text-slate-600">{doctor.department || "—"}</td>
      <td className="px-4 py-4 text-sm text-slate-600">
        {doctor.experience && doctor.experience !== "—" ? `${doctor.experience} years` : "—"}
      </td>
      <td className="px-4 py-4">
        <div className="space-y-1.5">
          <ContactLine icon={Phone}>{doctor.phone}</ContactLine>
          <ContactLine icon={Mail}>{doctor.email}</ContactLine>
        </div>
      </td>
      <td className="px-4 py-4">{stateBadges}</td>
      <td className="px-4 py-4">
        <div className="flex min-w-52 flex-wrap justify-end gap-1.5">{actions}</div>
      </td>
    </tr>
  );
};

export default DoctorInfoCard;
