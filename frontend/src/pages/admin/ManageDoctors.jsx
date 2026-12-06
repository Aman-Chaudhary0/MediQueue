import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronDown, LoaderCircle, Plus, Search, UsersRound, X } from "lucide-react";
import ManageDocNav from "../../components/adminComponents/ManageDocNav";
import ManageDocInfo from "../../components/adminComponents/ManageDocInfo";
import DoctorInfoCard from "../../components/adminComponents/DoctorInfoCard";
import AddDoctorForm from "../../components/adminComponents/AddDoctorForm";
import authService from "../../api/authService";

const ManageDoctors = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [totalDoctors, setTotalDoctors] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [deletingDoctorId, setDeletingDoctorId] = useState(null);
  const [deleteLoadingId, setDeleteLoadingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [workflowLoadingId, setWorkflowLoadingId] = useState(null);
  const [workflowError, setWorkflowError] = useState("");
  const [workflowSuccess, setWorkflowSuccess] = useState("");
  const requestIdRef = useRef(0);
  const searchTimeoutRef = useRef(null);

  const fetchDoctors = useCallback(async (pageNum = 1) => {
    const requestId = ++requestIdRef.current;
    try {
      if (pageNum === 1) setLoading(true);
      else setIsLoadingMore(true);
      setError("");

      const response = await authService.getAdminDoctors(pageNum, 10, searchQuery);
      if (requestId !== requestIdRef.current) return;

      const results = Array.isArray(response?.doctors) ? response.doctors : [];
      setTotalDoctors(Number(response?.total) || 0);
      setDoctors((current) => pageNum === 1 ? results : [...current, ...results]);
      setHasMore(pageNum < (response?.pages || 1));
      setPage(pageNum);
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(err?.response?.data?.message || "Failed to load doctors");
        if (pageNum === 1) {
          setDoctors([]);
          setTotalDoctors(0);
        }
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => fetchDoctors(1), 0);
    return () => clearTimeout(timer);
  }, [fetchDoctors]);

  useEffect(() => () => clearTimeout(searchTimeoutRef.current), []);

  const applySearchQuery = useCallback((value) => {
    const nextQuery = value.trim();
    if (nextQuery === searchQuery) return;
    setSearchQuery(nextQuery);
    setPage(1);
    setDoctors([]);
    setTotalDoctors(0);
    setHasMore(true);
  }, [searchQuery]);

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearchInput(value);
    clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => applySearchQuery(value), 300);
  };

  const handleClearSearch = () => {
    clearTimeout(searchTimeoutRef.current);
    setSearchInput("");
    applySearchQuery("");
  };

  const cards = useMemo(() => doctors.map((doctor) => {
    const hasDoctorProfile = Boolean(doctor.doctorProfile?._id);
    const status = String(doctor.doctorProfile?.status ?? "inactive").toLowerCase();
    return {
      ...doctor,
      id: doctor._id,
      doctorProfileId: doctor.doctorProfile?._id,
      verificationStatus: hasDoctorProfile
        ? doctor.doctorProfile?.verificationStatus ?? "approved"
        : "missing",
      name: doctor.user?.name || doctor.name,
      email: doctor.user?.email || doctor.email,
      phone: doctor.doctorProfile?.mobileNo || doctor.phone,
      specialty: doctor.doctorProfile?.specialization || "—",
      department: doctor.doctorProfile?.department || "—",
      experience: doctor.doctorProfile?.experience ?? "—",
      status: !hasDoctorProfile
        ? "No profile"
        : status === "on-leave" || status === "on leave"
        ? "On Leave"
        : status === "inactive" ? "Inactive" : "Active",
      image: doctor.doctorProfile?.profilePic || doctor.profilePic || doctor.image || "",
    };
  }), [doctors]);

  const handleAddDoctorSuccess = () => {
    setIsModalOpen(false);
    setDoctors([]);
    setHasMore(true);
    fetchDoctors(1);
  };

  const handleDeleteRequest = useCallback((doctorId) => {
    setDeleteError("");
    setDeletingDoctorId(doctorId);
  }, []);

  const handleDeleteAbort = useCallback(() => {
    setDeleteError("");
    setDeletingDoctorId(null);
  }, []);

  const handleDeleteConfirm = useCallback(async (doctorId) => {
    try {
      setDeleteError("");
      setDeletingDoctorId(doctorId);
      setDeleteLoadingId(doctorId);
      await authService.deleteUser(doctorId);
      setDeletingDoctorId(null);
      setDoctors([]);
      setHasMore(true);
      await fetchDoctors(1);
    } catch (err) {
      setDeleteError(err?.response?.data?.message || "Failed to delete doctor");
    } finally {
      setDeleteLoadingId(null);
    }
  }, [fetchDoctors]);

  const handleWorkflowAction = useCallback(async (doctorProfileId, action) => {
    if (!doctorProfileId) return;
    try {
      setWorkflowLoadingId(doctorProfileId);
      setWorkflowError("");
      setWorkflowSuccess("");
      const response = await authService.updateDoctorApprovalStatus(doctorProfileId, action);
      setWorkflowSuccess(response?.message || "Doctor status updated");
      setDoctors([]);
      setHasMore(true);
      await fetchDoctors(1);
    } catch (err) {
      setWorkflowError(err?.response?.data?.message || "Failed to update doctor status");
    } finally {
      setWorkflowLoadingId(null);
    }
  }, [fetchDoctors]);

  const visibleCount = Math.min(doctors.length, totalDoctors);

  return (
    <main className="min-h-full bg-slate-50/70">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ManageDocNav />
        <ManageDocInfo doctors={doctors} total={totalDoctors} loading={loading} />

        <AddDoctorForm
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleAddDoctorSuccess}
        />

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-5 border-b border-slate-100 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Doctor directory</h2>
              <p className="mt-1 text-sm text-slate-500">
                {loading && doctors.length === 0
                  ? "Loading doctor records…"
                  : `Showing ${visibleCount} of ${totalDoctors} ${totalDoctors === 1 ? "doctor" : "doctors"}`}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
              <div className="relative min-w-0 flex-1 sm:min-w-[280px] lg:w-80 lg:flex-none">
                <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <label htmlFor="doctor-search" className="sr-only">
                  Search doctors by name, specialty, or department
                </label>
                <input
                  id="doctor-search"
                  type="search"
                  placeholder="Search doctors…"
                  value={searchInput}
                  onChange={handleSearchChange}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear doctor search"
                    onClick={handleClearSearch}
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <Plus size={18} />
                Add doctor
              </button>
            </div>
          </div>

          {(error || deleteError || workflowError || workflowSuccess) && (
            <div className="space-y-2 px-5 pt-4 sm:px-6">
              {error && (
                <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span className="flex-1">{error}</span>
                  <button type="button" onClick={() => fetchDoctors(1)} className="shrink-0 font-semibold underline underline-offset-2 hover:text-red-900">
                    Retry
                  </button>
                </div>
              )}
              {deleteError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">{deleteError}</div>}
              {workflowError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">{workflowError}</div>}
              {workflowSuccess && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">{workflowSuccess}</div>}
            </div>
          )}

          <div className="p-3 sm:p-5">
            {loading && cards.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl bg-slate-50 text-center">
                <LoaderCircle size={28} className="animate-spin text-indigo-600" />
                <p className="text-sm font-medium text-slate-600">Loading doctor directory…</p>
              </div>
            ) : cards.length === 0 ? (
              <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
                  <UsersRound size={25} />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {searchQuery ? "No matching doctors" : "No doctors yet"}
                </h3>
                <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
                  {searchQuery
                    ? "Try another name, specialty, or department."
                    : "Add a doctor to start building your care team directory."}
                </p>
                {searchQuery ? (
                  <button type="button" onClick={handleClearSearch} className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    Clear search
                  </button>
                ) : (
                  <button type="button" onClick={() => setIsModalOpen(true)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2">
                    <Plus size={17} />
                    Add first doctor
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                        <th className="rounded-l-xl px-4 py-3.5">Doctor</th>
                        <th className="px-4 py-3.5">Specialty</th>
                        <th className="px-4 py-3.5">Department</th>
                        <th className="px-4 py-3.5">Experience</th>
                        <th className="px-4 py-3.5">Contact</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="rounded-r-xl px-4 py-3.5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cards.map((doctor) => (
                        <DoctorInfoCard
                          key={doctor.id}
                          doctor={doctor}
                          isTableRow
                          isConfirmingDelete={deletingDoctorId === doctor.id}
                          onRequestDelete={() => handleDeleteRequest(doctor.id)}
                          onConfirmDelete={() => handleDeleteConfirm(doctor.id)}
                          onAbortDelete={handleDeleteAbort}
                          onWorkflowAction={handleWorkflowAction}
                          actionLoading={workflowLoadingId === doctor.doctorProfileId}
                          deleteLoading={deleteLoadingId === doctor.id}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3 lg:hidden">
                  {cards.map((doctor) => (
                    <DoctorInfoCard
                      key={doctor.id}
                      doctor={doctor}
                      index={doctor.id}
                      isTableRow={false}
                      isConfirmingDelete={deletingDoctorId === doctor.id}
                      onRequestDelete={() => handleDeleteRequest(doctor.id)}
                      onConfirmDelete={() => handleDeleteConfirm(doctor.id)}
                      onAbortDelete={handleDeleteAbort}
                      onWorkflowAction={handleWorkflowAction}
                      actionLoading={workflowLoadingId === doctor.doctorProfileId}
                      deleteLoading={deleteLoadingId === doctor.id}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {cards.length > 0 && (
            <div aria-live="polite" className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row">
              <p className="text-sm text-slate-500">
                {hasMore
                  ? `Showing ${visibleCount} of ${totalDoctors} doctors`
                  : `You’re viewing all ${totalDoctors} ${totalDoctors === 1 ? "doctor" : "doctors"}`}
              </p>
              {hasMore && (
                <button
                  type="button"
                  onClick={() => fetchDoctors(page + 1)}
                  disabled={isLoadingMore || loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoadingMore ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" />
                      Loading doctors…
                    </>
                  ) : (
                    <>
                      Load more doctors
                      <ChevronDown size={16} />
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default ManageDoctors;
