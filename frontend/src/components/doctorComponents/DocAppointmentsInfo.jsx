import React, { useEffect, useState } from "react";
import { CircleCheck, ClipboardClock, Clock3, Users } from "lucide-react";
import authService from "../../api/authService";

const EMPTY_STATS = { total: 0, completed: 0, inProgress: 0, pending: 0 };

const DocAppointmentsInfo = () => {
  const [stats, setStats] = useState(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setError("");
        const response = await authService.getDoctorAppointmentStats();
        setStats(response?.stats || EMPTY_STATS);
      } catch (requestError) {
        setError(requestError?.response?.data?.message || "Failed to load appointment stats");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const statCards = [
    { title: "Total appointments", value: stats.total, icon: <Users size={21} />, tone: "indigo" },
    { title: "Completed", value: stats.completed, icon: <CircleCheck size={21} />, tone: "emerald" },
    { title: "In progress", value: stats.inProgress, icon: <Clock3 size={21} />, tone: "amber" },
    { title: "Pending", value: stats.pending, icon: <ClipboardClock size={21} />, tone: "sky" },
  ];

  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    sky: "bg-sky-50 text-sky-600",
  };

  if (error) {
    return (
      <div role="alert" className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <section aria-label="Appointment statistics" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {statCards.map(({ title, value, icon, tone }) => (
        <article key={title} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
            {icon}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              {loading ? <span className="inline-block h-7 w-8 animate-pulse rounded bg-slate-100" /> : value}
            </p>
          </div>
        </article>
      ))}
    </section>
  );
};

export default DocAppointmentsInfo;
