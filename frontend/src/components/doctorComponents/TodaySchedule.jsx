import React from "react";

const TodaySchedule = ({ item, statusStyles, actionLoading, onMarkCompleted, onOpenNotes }) => (
  <article className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-4">
    <div className="flex shrink-0 items-center gap-3 text-sm font-semibold text-slate-500 sm:w-24 sm:justify-end">
      <span className={`h-2.5 w-2.5 rounded-full sm:hidden ${
        item.status === "completed" ? "bg-emerald-500" : item.status === "active" ? "bg-indigo-500" : "bg-slate-300"
      }`} />
      {item.time}
    </div>

    <div className="relative hidden w-5 shrink-0 justify-center sm:flex">
      <span className="absolute inset-y-0 w-px bg-slate-200" />
      <span className={`relative mt-4 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
        item.status === "completed" ? "bg-emerald-500" : item.status === "active" ? "bg-indigo-500" : "bg-slate-300"
      }`} />
    </div>

    <div className={`min-w-0 flex-1 rounded-2xl border p-4 ${
      item.status === "active"
        ? "border-indigo-200 bg-indigo-50/60"
        : "border-slate-200 bg-white"
    }`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {item.token && (
            <span className="inline-flex shrink-0 rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-slate-700 ring-1 ring-slate-200">
              #{item.token}
            </span>
          )}
          <span className="truncate text-sm font-semibold text-slate-900">{item.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[item.status] || "bg-slate-100 text-slate-600"}`}>
            {item.status === "inprogress" ? "In progress" : item.status}
          </span>
          {(item.status === "active" || item.status === "completed") && (
            <button
              type="button"
              onClick={() => onOpenNotes?.(item)}
              disabled={actionLoading}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {item.status === "completed" ? "View consultation" : "Consultation"}
            </button>
          )}
          {item.status === "active" && (
            <button
              type="button"
              onClick={() => onMarkCompleted?.(item.id)}
              disabled={actionLoading}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {actionLoading ? "Updating…" : "Complete"}
            </button>
          )}
        </div>
      </div>
      {item.status === "upcoming" && (
        <p className="mt-3 text-xs text-slate-500">
          Start this visit from Queue Management before recording consultation details.
        </p>
      )}
    </div>
  </article>
);

export default TodaySchedule;
