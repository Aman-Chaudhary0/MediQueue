import React, { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import LiveQueueCard from "../../components/patientComponents/LiveQueueCard";
import QueueStatusCard from "../../components/patientComponents/QueueStatusCard";
import QueueSummary from "../../components/patientComponents/QueueSummary";
import LiveQueueNotification from "../../components/patientComponents/LiveQueueNotification";
import ImportantInstructions from "../../components/patientComponents/ImportantInstructions";
import authService from "../../api/authService";
import { createLiveQueueSocket } from "../../socket/liveQueueSocket";

const REFRESH_MS = 5000;

const getStatusStyle = (status) => {
  if (status === "In Progress") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "Completed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
};

const LiveQueue = () => {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [queueStatus, setQueueStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    let refreshPending = false;
    let timer = null;
    const fetchStatus = async () => {
      if (!active) return;
      if (requestInFlight) {
        refreshPending = true;
        return;
      }

      requestInFlight = true;
      try {
        const data = await authService.getLiveQueueStatus();
        if (active) {
          setQueueStatus(data);
          setQueue(Array.isArray(data?.queue) ? data.queue : []);
          setError("");
        }
      } catch (err) {
        if (active) setError(err?.response?.data?.message || "Failed to load live queue");
      } finally {
        requestInFlight = false;
        if (active) {
          setLoading(false);
          if (refreshPending) {
            refreshPending = false;
            void fetchStatus();
          } else {
            timer = window.setTimeout(fetchStatus, REFRESH_MS);
          }
        }
      }
    };

    void fetchStatus();
    let socket = null;
    try {
      socket = createLiveQueueSocket({
        onTick: () => {
          if (timer) window.clearTimeout(timer);
          void fetchStatus();
        },
        onError: () => {},
      });
    } catch (error) {
      console.error("Live queue socket unavailable", error?.name || "UnknownError");
    }

    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
      socket?.close?.();
    };
  }, []);

  const rows = useMemo(() => {
    if (!queue?.length) return [];
    return queue;
  }, [queue]);

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <main className="mx-auto max-w-7xl">
        <header className="mb-6 sm:mb-8">
          <button
            type="button"
            onClick={() => navigate("/patient/dashboard")}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/70 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-x-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <ArrowLeft size={17} /> Back to dashboard
          </button>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
                <Activity size={14} /> Patient queue
              </span>
              <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Live queue</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">
                Track your place in line and see updates as the queue moves.
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-sm">
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Updates every 5 seconds
            </span>
          </div>
        </header>

        <section className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start sm:mb-8">
        <LiveQueueCard queueStatus={queueStatus} loading={loading} error={error} />

        <section className="glass-card overflow-hidden rounded-3xl lg:col-span-2">
          <div className="flex flex-col gap-3 border-b border-indigo-100/70 bg-white/50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">Queue status</h2>
              <p className="mt-1 text-sm text-gray-500">Patients currently in the active queue</p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
              </span>
              Live
            </span>
          </div>

          <div className="p-4 sm:p-6">
            <div className="mb-2 hidden grid-cols-3 rounded-xl bg-slate-50 px-4 py-3 sm:grid">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Token</div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Patient</div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Status</div>
            </div>

            {error ? (
              <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-5 text-sm text-rose-800">
                {error}
              </div>
            ) : loading ? (
              <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white/70 px-4 py-10 text-sm text-gray-600">
                <RefreshCw size={17} className="animate-spin text-indigo-600" />
                Loading live queue...
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-4 py-10 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Activity size={20} />
                </div>
                <h3 className="font-semibold text-gray-900">No queue data yet</h3>
                <p className="mt-1 text-sm text-gray-500">Queue updates will appear here when available.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white/70 px-4 sm:px-5">
                {rows.map((item, index) => (
                  <QueueStatusCard
                    key={item.tokenNumber || `${item.patientName}-${index}`}
                    item={{
                      token: item.tokenNumber || "--",
                      name: "Patient",
                      status: item.status || "Waiting",
                    }}
                    index={index}
                    getStatusStyle={getStatusStyle}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
        </section>

        <QueueSummary queueStatus={queueStatus} loading={loading} error={error} />
        {/* <LiveQueueNotification /> */}
        <ImportantInstructions />
      </main>
    </div>
  );
};

export default LiveQueue;
