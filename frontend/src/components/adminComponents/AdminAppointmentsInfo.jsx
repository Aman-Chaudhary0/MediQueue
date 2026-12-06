import React from "react";
import { AlertCircle, CalendarDays, CheckCircle2, Clock3, ShieldCheck, XCircle } from "lucide-react";

const AdminAppointmentsInfo = ({ analytics, loading }) => {
  const stats = analytics?.stats || {};
  const cards = [
    {
      label: "Total appointments",
      value: stats.totalAppointments,
      icon: <CalendarDays size={20} />,
      styles: "bg-indigo-50 text-indigo-700",
      accent: "text-indigo-700",
    },
    {
      label: "Completed",
      value: stats.completedAppointments,
      icon: <CheckCircle2 size={20} />,
      styles: "bg-emerald-50 text-emerald-700",
      accent: "text-emerald-700",
    },
    {
      label: "Pending",
      value: stats.pendingAppointments,
      icon: <Clock3 size={20} />,
      styles: "bg-amber-50 text-amber-700",
      accent: "text-amber-700",
    },
    {
      label: "Confirmed",
      value: stats.confirmedAppointments,
      icon: <ShieldCheck size={20} />,
      styles: "bg-cyan-50 text-cyan-700",
      accent: "text-cyan-700",
    },
    {
      label: "Cancelled",
      value: stats.cancelledAppointments,
      icon: <XCircle size={20} />,
      styles: "bg-rose-50 text-rose-700",
      accent: "text-rose-700",
    },
    {
      label: "No-show",
      value: stats.noShowAppointments,
      icon: <AlertCircle size={20} />,
      styles: "bg-orange-50 text-orange-700",
      accent: "text-orange-700",
    },
  ];

  return (
    <section aria-label="All-time appointment summary" className="mb-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Appointment overview</h2>
          <p className="mt-0.5 text-xs text-slate-500">All-time totals across the platform</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {cards.map(({ label, value, icon, styles, accent }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles}`}>
              {icon}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              {loading ? (
                <div role="status" aria-label={`Loading ${label}`} className="mt-2 h-7 w-14 animate-pulse rounded-md bg-slate-100" />
              ) : (
                <p className={`mt-0.5 text-2xl font-bold tracking-tight ${accent}`}>
                  {value ?? "—"}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default AdminAppointmentsInfo;
