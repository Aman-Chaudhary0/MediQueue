import { Activity, ArrowRight, Clock3, Radio, Users } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { assets } from "../../assets/assets";
import authService from "../../api/authService";
import { createLiveQueueSocket } from "../../socket/liveQueueSocket";

const REFRESH_MS = 5000;

const LiveQueueStatus = () => {
  const navigate = useNavigate()
  const [queue, setQueue] = useState(null);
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
          setQueue(data);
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

  const currentlyServingToken = useMemo(() => {
    return queue?.currentlyServing?.tokenNumber || "--";
  }, [queue]);

  const currentlyServingName = useMemo(() => {
    return queue?.currentlyServing ? "Patient in queue" : "No active consultation";
  }, [queue]);

  const yourToken = useMemo(() => {
    return queue?.yourTokenNumber || "--";
  }, [queue]);

  const yourPositionText = useMemo(() => {
    if (!queue?.yourPosition) return "—";
    return `${queue.yourPosition}${queue.yourPosition === 1 ? "st" : queue.yourPosition === 2 ? "nd" : queue.yourPosition === 3 ? "rd" : "th"} in queue`;
  }, [queue]);

  const waitingText = useMemo(() => {
    return queue?.estimatedWaitingTime?.text || "-- mins";
  }, [queue]);

  return (
    <section className="glass-card mb-6 overflow-hidden rounded-3xl sm:mb-8">
      <div className="flex flex-col gap-3 border-b border-indigo-100/70 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700">
            <Activity size={21} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">Live queue</h2>
            <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">Stay up to date while you wait.</p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Updates every 5 seconds
        </span>
      </div>

      <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[1.4fr_0.8fr] lg:gap-6 lg:p-8">
        <div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/75 p-4">
              <p className="text-xs font-semibold text-emerald-800">Currently serving</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-700">
                {loading ? "..." : currentlyServingToken}
              </p>
              <p className="mt-1 truncate text-xs text-gray-600">{loading ? "Updating…" : currentlyServingName}</p>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/75 p-4">
              <p className="text-xs font-semibold text-indigo-800">Your token</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-indigo-700">
                {loading ? "..." : yourToken}
              </p>
              <p className="mt-1 text-xs text-gray-600">{loading ? "Checking position…" : yourPositionText}</p>
            </div>

            <div className="rounded-2xl border border-cyan-100 bg-cyan-50/75 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-cyan-900">
                <Clock3 size={14} /> Estimated wait
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-cyan-800">
                {loading ? "..." : waitingText}
              </p>
              <p className="mt-1 text-xs text-gray-600">Approximate time</p>
            </div>
          </div>

          {error ? (
            <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => navigate('/patient/live-queue')}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-lg sm:w-auto"
          >
            View full queue <ArrowRight size={16} />
          </button>
        </div>

        <div className="relative min-h-52 overflow-hidden rounded-2xl">
          <img
            src={assets.persons_sit}
            alt="Patients waiting in a hospital lobby"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
          <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/35 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <Radio size={14} /> Queue status
          </div>
          <div className="absolute inset-x-4 bottom-4 text-white">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Users size={17} /> Your visit, in real time
            </div>
            <p className="mt-1 text-xs leading-5 text-white/80">Follow your place in line and plan your wait.</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LiveQueueStatus;
