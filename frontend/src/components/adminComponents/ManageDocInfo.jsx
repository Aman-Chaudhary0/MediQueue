import React, { useMemo } from "react";
import { BriefcaseMedical, Clock3, ShieldCheck, UserRoundCheck } from "lucide-react";

const normalizeStatus = (status) => String(status || "").trim().toLowerCase().replace(/[\s_]+/g, "-");

const ManageDocInfo = ({ doctors = [], total = 0, loading = false }) => {
  const counts = useMemo(() => {
    const active = doctors.filter((doctor) => {
      const status = normalizeStatus(doctor.doctorProfile?.status ?? doctor.status);
      return status === "active" || status === "on-duty" || status === "onduty" || status === "onduty-today";
    }).length;
    const pending = doctors.filter(
      (doctor) => normalizeStatus(doctor.doctorProfile?.verificationStatus) === "pending"
    ).length;
    const onLeave = doctors.filter((doctor) => {
      const status = normalizeStatus(doctor.doctorProfile?.status ?? doctor.status);
      return status === "on-leave" || status === "onleave";
    }).length;

    return { active, pending, onLeave };
  }, [doctors]);

  const stats = [
    {
      label: "Total doctors",
      value: total,
      hint: "Matching records",
      icon: <BriefcaseMedical size={21} />,
      iconClass: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Active",
      value: counts.active,
      hint: "On loaded page",
      icon: <ShieldCheck size={21} />,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pending review",
      value: counts.pending,
      hint: "On loaded page",
      icon: <Clock3 size={21} />,
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "On leave",
      value: counts.onLeave,
      hint: "On loaded page",
      icon: <UserRoundCheck size={21} />,
      iconClass: "bg-sky-50 text-sky-600",
    },
  ];

  return (
    <section aria-label="Doctor summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, hint, icon, iconClass }) => (
        <div
          key={label}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
            {icon}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="text-2xl font-bold tracking-tight text-slate-950">
                {loading && doctors.length === 0 ? "—" : value}
              </p>
              <p className="truncate text-xs text-slate-400">{hint}</p>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
};

export default ManageDocInfo;
