import { BellRing, Clock3, TicketCheck, UsersRound } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { assets } from "../../assets/assets";
import authService from "../../api/authService";

const REFRESH_MS = 5000;

const LiveQueueCard = () => {
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStatus = async () => {
    try {
      setError("");
      setLoading(true);
      const data = await authService.getLiveQueueStatus();
      setQueue(data);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load live queue");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const id = window.setInterval(fetchStatus, REFRESH_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const yourToken = useMemo(() => queue?.yourTokenNumber || "--", [queue]);
  const yourPosition = useMemo(() => queue?.yourPosition ?? null, [queue]);
  const aheadCountText = useMemo(() => {
    if (queue?.aheadCount === null || queue?.aheadCount === undefined) return "—";
    return String(queue.aheadCount);
  }, [queue]);

  const waitingText = useMemo(() => queue?.estimatedWaitingTime?.text || "-- mins", [queue]);

  return (
    <section className="glass-card overflow-hidden rounded-3xl lg:col-span-1">
      <div className="relative h-40 sm:h-48">
        <img
          src={assets.live_queue}
          alt="Live queue"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/15 to-transparent" />
        <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
          <div className="text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">Your visit</p>
            <h2 className="mt-1 text-xl font-bold">Queue at a glance</h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Live
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5">
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3 text-center sm:px-2">
          <div className="mx-auto flex w-fit items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <TicketCheck size={15} /> Your token
          </div>
          <h3 className="py-2 text-3xl font-bold tracking-tight text-indigo-700 sm:text-2xl xl:text-3xl">
            {loading ? "..." : yourToken}
          </h3>
          <p className="text-[11px] font-medium text-indigo-600">Assigned to you</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 text-center sm:px-2">
          <div className="mx-auto flex w-fit items-center gap-1.5 text-xs font-semibold text-gray-600">
            <UsersRound size={15} /> Your position
          </div>
          <h3 className="py-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-2xl xl:text-3xl">
            {loading ? "..." : yourPosition ?? "—"}
          </h3>
          <p className="text-[11px] font-medium text-gray-500">Ahead: {loading ? "..." : aheadCountText}</p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 text-center sm:px-2">
          <div className="mx-auto flex w-fit items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Clock3 size={15} /> Est. wait
          </div>
          <h3 className="py-2 text-lg font-bold tracking-tight text-emerald-700 sm:text-base xl:text-lg">
            {loading ? "..." : waitingText}
          </h3>
          <p className="text-[11px] font-medium text-emerald-700/80">Approximate</p>
        </div>
      </div>

      {error ? (
        <div role="alert" className="border-t border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="flex items-start gap-3 border-t border-indigo-100/70 bg-white/50 px-4 py-4 sm:items-center sm:px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <BellRing size={17} />
        </span>
        <p className="text-sm leading-5 text-gray-600">Keep this page open to follow your queue as it updates.</p>
      </div>
    </section>
  );
};

export default LiveQueueCard;
