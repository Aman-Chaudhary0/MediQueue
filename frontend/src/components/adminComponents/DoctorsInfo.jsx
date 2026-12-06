import { BriefcaseMedical, Calendar, Clock, Users } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import authService from "../../api/authService";

const DoctorsInfo = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = async () => {
    try {
      setError("");
      setLoading(true);
      const response = await authService.getAdminDashboardStats();
      setStats(response?.stats || null);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load dashboard stats");
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchStats(), 0);
    return () => clearTimeout(timer);
  }, []);

  const formattedAvgDuration = useMemo(() => {
    if (stats?.avgAppointmentDurationMinutes == null) return "—";
    return `${stats.avgAppointmentDurationMinutes}m`;
  }, [stats]);

  return (
    <section className="mt-6 sm:mt-8">
      <div className="mb-4">
        <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">Practice overview</h2>
        <p className="mt-1 text-sm text-gray-500">A snapshot of activity across MediQueue.</p>
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="glass-card flex min-w-0 items-center gap-4 rounded-3xl p-4 sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Users size={23} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total patients</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900">{loading ? "..." : stats?.totalPatients ?? "--"}</p>
          </div>
        </article>

        <article className="glass-card flex min-w-0 items-center gap-4 rounded-3xl p-4 sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <BriefcaseMedical size={22} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total doctors</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900">{loading ? "..." : stats?.totalDoctors ?? "--"}</p>
          </div>
        </article>

        <article className="glass-card flex min-w-0 items-center gap-4 rounded-3xl p-4 sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
            <Calendar size={22} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Appointments today</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900">{loading ? "..." : stats?.appointmentsToday ?? "--"}</p>
          </div>
        </article>

        <article className="glass-card flex min-w-0 items-center gap-4 rounded-3xl p-4 sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <Clock size={22} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Average appointment duration</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900">{loading ? "..." : formattedAvgDuration}</p>
          </div>
        </article>
      </div>
    </section>
  );
};

export default DoctorsInfo;
