import React from "react";

const UpcomingPatientsCard = ({ item }) => {
  const isConfirmed = item.status === "Confirmed";

  return (
    <article className="grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 transition hover:border-indigo-100 hover:bg-indigo-50/40 md:grid-cols-4 md:items-center md:gap-5 md:rounded-none md:border-0 md:border-b md:bg-transparent md:px-2 md:py-4 md:last:border-0">
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Token</p>
        <span className="inline-flex min-w-12 items-center justify-center rounded-lg bg-indigo-50 px-3 py-1.5 font-mono text-lg font-bold text-indigo-700">
          {item.token}
        </span>
      </div>

      <div className="min-w-0">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Patient details</p>
        <p className="truncate font-semibold text-slate-900">{item.name}</p>
        <p className="mt-0.5 text-sm text-slate-500">{item.gender}, {item.age} yrs</p>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Appointment time</p>
        <p className="text-sm font-medium text-slate-700">{item.time}</p>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Status</p>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          isConfirmed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
        }`}>
          {item.status}
        </span>
      </div>
    </article>
  );
};

export default UpcomingPatientsCard;
