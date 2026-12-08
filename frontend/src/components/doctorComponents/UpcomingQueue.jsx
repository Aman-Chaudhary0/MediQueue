import React from "react";

const UpcomingQueue = ({ patient }) => {
  const isNext = patient.status === "Next";

  return (
    <article className={`grid gap-4 rounded-2xl border p-4 transition md:grid-cols-4 md:items-center md:gap-4 ${
      isNext
        ? "border-amber-200 bg-amber-50/70"
        : "border-slate-100 bg-slate-50/60 hover:border-indigo-100 hover:bg-indigo-50/40"
    }`}>
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Token</p>
        <span className={`inline-flex min-w-12 items-center justify-center rounded-lg px-3 py-1.5 font-mono text-lg font-bold ${
          isNext ? "bg-amber-100 text-amber-900" : "bg-white text-indigo-700 ring-1 ring-slate-200"
        }`}>
          {patient.token}
        </span>
      </div>

      <div className="min-w-0">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Patient</p>
        <p className="truncate font-semibold text-slate-900">{patient.name}</p>
        <p className="mt-0.5 text-sm text-slate-500">{patient.age} yrs <span aria-hidden="true">·</span> {patient.gender}</p>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Appointment time</p>
        <p className="text-sm font-medium text-slate-700">{patient.time}</p>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Queue status</p>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          isNext ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
        }`}>
          {patient.status}
        </span>
      </div>
    </article>
  );
};

export default UpcomingQueue;
