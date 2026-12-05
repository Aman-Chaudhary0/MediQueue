import React from "react";
import { ArrowLeft, Stethoscope } from "lucide-react";
import { useNavigate } from "react-router-dom";

const ManageDocNav = () => {
  const navigate = useNavigate();

  return (
    <header className="relative isolate overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
      <div
        aria-hidden="true"
        className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-indigo-100/70 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/admin/dashboard")}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <ArrowLeft size={16} />
            Admin dashboard
          </button>

          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              <Stethoscope size={23} />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
                Admin workspace
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Manage doctors
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                Review your care team, manage access, and keep doctor profiles up to date.
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default ManageDocNav;
