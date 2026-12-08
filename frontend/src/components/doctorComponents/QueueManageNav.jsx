import { ArrowLeft, ListOrdered } from "lucide-react";
import React from "react";
import { useNavigate } from "react-router-dom";

const QueueManageNav = () => {
  const navigate = useNavigate();

  return (
    <header className="mb-6 flex flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-7">
      <div>
        <button
          type="button"
          onClick={() => navigate("/doctor/dashboard")}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          <ArrowLeft size={16} />
          Doctor dashboard
        </button>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <ListOrdered size={22} />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Clinic operations</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Queue management</h1>
          </div>
        </div>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
          Manage today’s patient flow, update visit status, and keep the waiting queue moving.
        </p>
      </div>
    </header>
  );
};

export default QueueManageNav;
