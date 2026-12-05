import { CircleSlash, Clock, Users } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import authService from "../../api/authService";

const REFRESH_MS = 5000;

const QueueSummary = () => {
  const [queueStatus, setQueueStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetch = async () => {
    try {
      setError("");
      setLoading(true);
      const data = await authService.getLiveQueueStatus();
      setQueueStatus(data);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load queue summary");
      setQueueStatus(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch();
    const id = window.setInterval(fetch, REFRESH_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalInQueue = useMemo(() => {
    const list = queueStatus?.queue;
    if (!Array.isArray(list)) return null;
    return list.length;
  }, [queueStatus]);

  const avgWaitText = useMemo(() => {
    return queueStatus?.estimatedWaitingTime?.text || null;
  }, [queueStatus]);

  const queueStateText = useMemo(() => {
    if (loading) return "—";
    if (queueStatus?.live === false) return "No active queue";
    return queueStatus?.currentlyServing?.tokenNumber ? "Live" : "Normal";
  }, [queueStatus, loading]);

  return (
    <section className="glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8">
      <div className="mb-5">
        <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">Queue overview</h2>
        <p className="mt-1 text-sm text-gray-500">A quick summary of current activity.</p>
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-white/70 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users size={19} />
            </span>
            <p className="text-sm font-medium text-gray-600">People in queue</p>
          </div>
          <span className="shrink-0 text-xl font-bold text-gray-900 sm:text-2xl">
            {loading ? "..." : totalInQueue ?? "--"}
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-cyan-100 bg-white/70 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
              <Clock size={19} />
            </span>
            <p className="text-sm font-medium text-gray-600">Estimated wait</p>
          </div>
          <span className="max-w-[45%] truncate text-right text-sm font-bold text-gray-900 sm:text-base">
            {loading ? "..." : avgWaitText ?? "--"}
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white/70 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CircleSlash size={19} />
            </span>
            <p className="text-sm font-medium text-gray-600">Queue status</p>
          </div>
          <span className="shrink-0 text-right text-sm font-bold text-gray-900 sm:text-base">
            {queueStateText}
          </span>
        </div>
      </div>
    </section>
  );
};

export default QueueSummary;
