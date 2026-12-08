import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { LoaderCircle, Search, Stethoscope } from "lucide-react";
import AdminDashNav from "../../components/adminComponents/AdminDashNav";
import DoctorsInfo from "../../components/adminComponents/DoctorsInfo";
import authService from "../../api/authService";

const AdminDashboard = () => {
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [errorDoctors, setErrorDoctors] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const observerTarget = useRef(null);
  const searchTimeoutRef = useRef(null);
  const requestIdRef = useRef(0);

  // Fetch doctors with pagination and search
  const fetchDoctors = useCallback(
    async (pageNum = 1) => {
      const requestId = ++requestIdRef.current;
      try {
        if (pageNum === 1) {
          setLoadingDoctors(true);
        } else {
          setIsLoadingMore(true);
        }
        setErrorDoctors("");

        const response = await authService.getAdminDoctors(pageNum, 10, searchQuery);
        if (requestId !== requestIdRef.current) return;
        const newDoctors = Array.isArray(response?.doctors) ? response.doctors : [];

        if (pageNum === 1) {
          setDoctors(newDoctors);
        } else {
          setDoctors((prev) => [...prev, ...newDoctors]);
        }

        // Check if there are more pages
        const totalPages = response?.pages || 1;
        setHasMore(pageNum < totalPages);
        setPage(pageNum);
      } catch (err) {
        if (requestId === requestIdRef.current && pageNum === 1) {
          setErrorDoctors(err?.response?.data?.message || "Failed to load doctors");
          setDoctors([]);
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setLoadingDoctors(false);
          setIsLoadingMore(false);
        }
      }
    },
    [searchQuery]
  );

  useEffect(() => {
    const timer = setTimeout(() => fetchDoctors(1), 0);
    return () => clearTimeout(timer);
  }, [fetchDoctors]);

  useEffect(() => () => {
    clearTimeout(searchTimeoutRef.current);
    requestIdRef.current += 1;
  }, []);

  // Handle search input with debounce
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchInput(value);
    clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      const nextQuery = value.trim();
      if (nextQuery !== searchQuery) {
        requestIdRef.current += 1;
        setDoctors([]);
        setPage(1);
        setHasMore(true);
        setSearchQuery(nextQuery);
      }
    }, 300);
  };

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore && !loadingDoctors) {
          fetchDoctors(page + 1);
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, loadingDoctors, page, fetchDoctors]);

  const rows = useMemo(() => {
    return doctors.map((d) => ({
      id: d._id || d.id || "",
      name: d.user?.name || d.name || "Doctor",
      email: d.user?.email || d.email || "--",
      specialization: d.doctorProfile?.specialization || "--",
      department: d.doctorProfile?.department || "--",
      experience: d.doctorProfile?.experience ?? "--",
      status: d.doctorProfile?._id
        ? d.doctorProfile.status || "inactive"
        : "No profile",
      phone: d.doctorProfile?.mobileNo || d.phone || "--",
    }));
  }, [doctors]);

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <main className="mx-auto max-w-7xl">
        <AdminDashNav />
        <DoctorsInfo />

        <section className="glass-card mt-6 overflow-hidden rounded-3xl sm:mt-8">
          <div className="flex flex-col gap-4 border-b border-indigo-100/70 bg-white/50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
                <Stethoscope size={13} /> Directory
              </span>
              <h2 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Doctors</h2>
              <p className="mt-1 text-sm text-gray-500">Search and review clinician profiles.</p>
            </div>

            <label className="relative block w-full sm:max-w-sm">
              <span className="sr-only">Search doctors by name or specialty</span>
              <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                placeholder="Search name or specialty..."
                value={searchInput}
                onChange={handleSearchChange}
                className="w-full rounded-xl border border-slate-200 bg-white/80 py-3 pl-10 pr-4 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </label>
          </div>

          <div className="p-4 sm:p-6">
            {loadingDoctors && rows.length === 0 ? (
              <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white/60 px-4 py-12 text-sm text-gray-600">
                <LoaderCircle size={19} className="animate-spin text-indigo-600" />
                Loading doctors...
              </div>
            ) : errorDoctors ? (
              <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                {errorDoctors}
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-4 py-12 text-center">
                <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Search size={19} />
                </span>
                <h3 className="font-semibold text-gray-900">No doctors found</h3>
                <p className="mt-1 text-sm text-gray-500">Try another name or specialty.</p>
              </div>
            ) : (
              <>
                <div className="mb-2 hidden grid-cols-5 gap-4 rounded-xl bg-slate-50 px-5 py-3 text-left lg:grid">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Doctor</div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Specialty</div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Department</div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Experience</div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Status</div>
                </div>

                <div className="hidden divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 bg-white/60 lg:block">
                  {rows.map((d) => (
                    <div key={d.id || d.email} className="grid grid-cols-5 items-center gap-4 px-5 py-4 transition hover:bg-indigo-50/30">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{d.name}</p>
                        <p className="truncate text-sm text-gray-500">{d.email}</p>
                      </div>
                      <div className="truncate text-sm text-gray-700">{d.specialization}</div>
                      <div className="truncate text-sm text-gray-700">{d.department}</div>
                      <div className="text-sm text-gray-700">{d.experience}</div>
                      <div>
                        <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
                          String(d.status).toLowerCase() === "active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}>
                          {String(d.status)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 lg:hidden">
                  {rows.map((d) => (
                    <article key={d.id || d.email} className="rounded-2xl border border-slate-100 bg-white/70 p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-gray-900">{d.name}</h3>
                          <p className="mt-0.5 truncate text-sm text-gray-500">{d.email}</p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          String(d.status).toLowerCase() === "active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}>
                          {String(d.status)}
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-3 text-sm">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Specialty</p>
                          <p className="mt-0.5 text-gray-800">{d.specialization}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Department</p>
                          <p className="mt-0.5 text-gray-800">{d.department}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Experience</p>
                          <p className="mt-0.5 text-gray-800">{d.experience}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {hasMore && rows.length > 0 && (
                  <div ref={observerTarget} className="py-5 text-center" aria-live="polite">
                    {isLoadingMore && (
                      <span className="inline-flex items-center gap-2 text-sm font-medium text-gray-600">
                        <LoaderCircle size={17} className="animate-spin text-indigo-600" />
                        Loading more doctors...
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;
