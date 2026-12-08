import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  RefreshCw,
  Stethoscope,
  UsersRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import authService from "../../api/authService";
import AdminAppointmentsInfo from "../../components/adminComponents/AdminAppointmentsInfo";
import AnalyticsCharts from "../../components/adminComponents/AnalyticsCharts";

const Analytics = () => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  const fetchAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      setError("");
      const response = await authService.getAdminAnalytics();
      setAnalytics(response?.analytics || null);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load analytics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchAnalytics(), 0);
    return () => clearTimeout(timer);
  }, [fetchAnalytics]);

  const handleGenerateReport = async () => {
    try {
      setReportLoading(true);
      setReportError("");
      const response = await authService.generatePlatformReport();
      setReport(response?.report || null);
    } catch (err) {
      setReportError(err?.response?.data?.message || "Failed to generate report.");
    } finally {
      setReportLoading(false);
    }
  };

  const stats = analytics?.stats || {};
  const topDoctor = Array.isArray(analytics?.doctorPerformance)
    ? analytics.doctorPerformance[0]
    : null;
  const avgDuration = stats.avgAppointmentDurationMinutes;

  const generatedAt = (() => {
    if (!report?.generatedAt) return null;
    const date = new Date(report.generatedAt);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
  })();

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 sm:mb-8">
          <button
            type="button"
            onClick={() => navigate("/admin/dashboard")}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-x-0.5 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <ArrowLeft size={16} />
            Admin dashboard
          </button>

          <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-700 px-5 py-6 text-white shadow-lg shadow-indigo-200/50 sm:px-8 sm:py-8">
            <div aria-hidden="true" className="absolute -right-8 -top-20 -z-10 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-100">
                  <BarChart3 size={13} />
                  Platform insights
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
                  Analytics overview
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100 sm:text-base">
                  Explore appointment trends, doctor activity, and platform-wide operational metrics.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={() => fetchAnalytics(true)}
                  disabled={loading || refreshing}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  {refreshing ? "Refreshing…" : "Refresh"}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-800 shadow-sm transition hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {reportLoading ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <FileText size={16} />
                  )}
                  {reportLoading ? "Generating…" : "Generate report"}
                </button>
              </div>
            </div>
            <BarChart3
              aria-hidden="true"
              className="absolute -bottom-12 right-52 hidden h-48 w-48 rotate-[-12deg] text-white/5 lg:block"
              strokeWidth={1}
            />
          </div>
        </header>

        {error && (
          <div role="alert" className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchAnalytics()}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg px-3 py-2 font-semibold text-rose-800 transition hover:bg-rose-100 disabled:opacity-60 sm:self-auto"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        {reportError && (
          <div role="alert" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {reportError}
          </div>
        )}

        {report && (
          <section aria-label="Generated platform report" className="mb-6 overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-indigo-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <FileText size={19} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-900">Platform report</h2>
                  <p className="text-xs text-slate-500">A current snapshot of platform records</p>
                </div>
              </div>
              {generatedAt && (
                <p className="text-xs font-medium text-slate-500">Generated {generatedAt}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5">
              <ReportGroup
                title="Doctors"
                icon={<Stethoscope size={17} />}
                color="indigo"
                rows={[
                  ["Total", report.doctors?.total],
                  ["Approved", report.doctors?.approved],
                  ["Pending", report.doctors?.pending],
                  ["Rejected", report.doctors?.rejected],
                  ["Suspended", report.doctors?.suspended],
                ]}
              />
              <ReportGroup
                title="Patients"
                icon={<UsersRound size={17} />}
                color="emerald"
                rows={[["Total", report.patients?.total]]}
              />
              <ReportGroup
                title="Appointments"
                icon={<CalendarDays size={17} />}
                color="violet"
                rows={[
                  ["Total", report.appointments?.total],
                  ["Completed", report.appointments?.completed],
                  ["Pending", report.appointments?.pending],
                  ["Confirmed", report.appointments?.confirmed],
                  ["Cancelled", report.appointments?.cancelled],
                  ["No-show", report.appointments?.noShow],
                ]}
              />
            </div>
          </section>
        )}

        <AdminAppointmentsInfo analytics={analytics} loading={loading} />

        <AnalyticsCharts analytics={analytics} loading={loading} />

        <section aria-label="Operational highlights" className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2 sm:gap-6">
          <article className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
              <Clock3 size={20} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-600">Average appointment duration</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                {loading ? "—" : avgDuration > 0 ? `${avgDuration} min` : "—"}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Calculated from completed appointments with recorded start and end times.
              </p>
            </div>
          </article>

          <article className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-600">Most booked doctor</p>
              {loading ? (
                <div role="status" aria-label="Loading doctor performance" className="mt-2 h-7 w-44 animate-pulse rounded-md bg-slate-100" />
              ) : (
                <>
                  <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900">
                    {topDoctor?.name || "No appointment data yet"}
                  </p>
                  {topDoctor && (
                    <p className="mt-1 text-xs text-slate-500">
                      {topDoctor.appointments} appointments recorded
                    </p>
                  )}
                </>
              )}
            </div>
          </article>
        </section>
      </div>
    </main>
  );
};

const ReportGroup = ({ title, icon, color, rows }) => {
  const colorStyles = {
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    violet: "bg-violet-50 text-violet-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${colorStyles[color]}`}>
          {icon}
        </span>
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      </div>
      <dl className="space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 text-sm">
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-semibold tabular-nums text-slate-800">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default Analytics;
