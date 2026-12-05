import { Stethoscope } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { fetchWithAuth } from "../../api/fetchWithAuth";

const DoctorNav = () => {
  const navigate = useNavigate();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [profilePic, setProfilePic] = useState("");

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;

    const fetchMyDoctor = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await fetchWithAuth("/api/doctor/me", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });
        const doctor = data?.doctor;
        setDoctorName(doctor?.user?.name || "");
        setProfilePic(doctor?.profilePic || "");
      } catch (requestError) {
        setError(requestError?.message || "Failed to load doctor profile");
      } finally {
        setLoading(false);
      }
    };

    fetchMyDoctor();
  }, [isAuthenticated, authLoading]);

  const initials = doctorName.trim().charAt(0).toUpperCase() || "D";

  return (
    <header className="relative mb-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-5 text-white shadow-xl shadow-indigo-950/10 sm:mb-8 sm:p-8">
      <div aria-hidden="true" className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-300/10 blur-3xl" />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-100">
            <Stethoscope size={14} />
            Doctor workspace
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            {loading ? "Welcome back, Doctor" : `Welcome back, ${doctorName || "Doctor"}`}
          </h1>
          <p className="mt-2 text-sm leading-6 text-indigo-100 sm:text-base">
            Your clinical overview and schedule for today.
          </p>
          {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
        </div>

        <button
          type="button"
          onClick={() => navigate("/doctor/profile")}
          className="flex w-full items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 text-left transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white/80 sm:w-auto sm:min-w-52"
          aria-label="View doctor profile"
        >
          {profilePic ? (
            <img
              src={profilePic}
              alt=""
              onError={() => setProfilePic("")}
              className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-white/30"
            />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-lg font-bold text-white ring-1 ring-white/20">
              {initials}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">
              {loading ? "Loading profile…" : doctorName || "Doctor"}
            </span>
            <span className="mt-0.5 block text-xs text-indigo-100">View your profile</span>
          </span>
        </button>
      </div>
    </header>
  );
};

export default DoctorNav;
