import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
    ArrowLeft,
    CalendarDays,
    CalendarX2,
    CheckCircle2,
    ChevronRight,
    Clock3,
    RefreshCw,
    Search,
    Stethoscope,
    X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import RecentAppointments from '../../components/patientComponents/RecentAppointments'
import PatientNav from '../../components/patientComponents/PatientNav'
import authService from '../../api/authService'

const APPOINTMENTS_PER_PAGE = 10

const requestAppointments = async () => {
    const response = await authService.getPatientAppointments()
    return Array.isArray(response?.appointments) ? response.appointments : []
}

const getFetchErrorMessage = (err) =>
    err?.response?.data?.message || 'Failed to load appointment history.'

const AppointmentHistory = () => {
    const navigate = useNavigate()
    const [allAppointments, setAllAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [visibleCount, setVisibleCount] = useState(APPOINTMENTS_PER_PAGE)
    const [searchTerm, setSearchTerm] = useState('')

    const fetchAppointments = useCallback(async () => {
        try {
            setLoading(true)
            setError('')
            setAllAppointments(await requestAppointments())
        } catch (err) {
            setError(getFetchErrorMessage(err))
            setAllAppointments([])
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        let isActive = true

        const loadAppointments = async () => {
            try {
                const nextAppointments = await requestAppointments()
                if (isActive) {
                    setAllAppointments(nextAppointments)
                    setError('')
                }
            } catch (err) {
                if (isActive) {
                    setError(getFetchErrorMessage(err))
                    setAllAppointments([])
                }
            } finally {
                if (isActive) setLoading(false)
            }
        }

        loadAppointments()
        return () => {
            isActive = false
        }
    }, [])

    const formattedAppointments = useMemo(() => {
        const now = new Date()

        return allAppointments.map((appointment, index) => {
            const dateValue = appointment?.appointmentDate ? new Date(appointment.appointmentDate) : null
            const validDate = dateValue && !Number.isNaN(dateValue.getTime()) ? dateValue : null
            const normalizedStatus = String(appointment?.status || 'pending').toLowerCase()
            const isUpcoming = validDate && validDate >= now && ['pending', 'confirmed'].includes(normalizedStatus)

            let displayStatus = 'Pending'
            if (normalizedStatus === 'completed') {
                displayStatus = 'Completed'
            } else if (normalizedStatus === 'cancelled') {
                displayStatus = 'Cancelled'
            } else if (normalizedStatus === 'no-show') {
                displayStatus = 'No Show'
            } else if (isUpcoming) {
                displayStatus = 'Upcoming'
            }

            return {
                id: appointment?._id || appointment?.id || `appointment-${index}`,
                doctorName: appointment?.doctor?.user?.name || 'Doctor',
                hospital: appointment?.doctor?.hospital || 'Hospital not added',
                specialization:
                    appointment?.doctor?.specialization ||
                    appointment?.doctor?.department ||
                    'Specialization not added',
                date: validDate
                    ? validDate.toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                    })
                    : 'Date not available',
                time: appointment?.startTime || '--',
                token: appointment?.tokenNumber ?? '--',
                status: displayStatus,
                photo: appointment?.doctor?.profilePic || '',
                rating: appointment?.rating ?? null,
            }
        })
    }, [allAppointments])

    const filteredAppointments = useMemo(() => {
        const query = searchTerm.trim().toLowerCase()
        if (!query) return formattedAppointments

        return formattedAppointments.filter((appointment) =>
            [
                appointment.doctorName,
                appointment.hospital,
                appointment.specialization,
                appointment.status,
            ].some((value) => value.toLowerCase().includes(query))
        )
    }, [formattedAppointments, searchTerm])

    const visibleAppointments = filteredAppointments.slice(0, visibleCount)

    const appointmentStats = useMemo(() => {
        const now = new Date()

        return allAppointments.reduce(
            (stats, appointment) => {
                const appointmentDate = appointment?.appointmentDate
                    ? new Date(appointment.appointmentDate)
                    : null
                const status = String(appointment?.status || 'pending').toLowerCase()

                stats.total += 1
                if (status === 'completed') {
                    stats.completed += 1
                } else if (status === 'cancelled') {
                    stats.cancelled += 1
                } else if (status === 'no-show') {
                    stats.noShow += 1
                } else if (
                    appointmentDate &&
                    !Number.isNaN(appointmentDate.getTime()) &&
                    appointmentDate >= now &&
                    ['pending', 'confirmed'].includes(status)
                ) {
                    stats.upcoming += 1
                }

                return stats
            },
            { total: 0, completed: 0, upcoming: 0, cancelled: 0, noShow: 0 }
        )
    }, [allAppointments])

    const handleSearchChange = (event) => {
        setSearchTerm(event.target.value)
        setVisibleCount(APPOINTMENTS_PER_PAGE)
    }

    const hasMore = filteredAppointments.length > visibleCount

    return (
        <div className="min-h-screen bg-slate-50 px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
            <main className="mx-auto max-w-7xl">
                <PatientNav />

                <header className="mb-6 sm:mb-8">
                    <button
                        type="button"
                        onClick={() => navigate('/patient/dashboard')}
                        className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-x-0.5 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                        <ArrowLeft size={16} />
                        Back to dashboard
                    </button>

                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-cyan-600 px-5 py-7 text-white shadow-lg shadow-indigo-200/60 sm:px-8 sm:py-9">
                        <div className="relative z-10 max-w-2xl">
                            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-50">
                                <CalendarDays size={13} />
                                Your care timeline
                            </span>
                            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
                                Appointment history
                            </h1>
                            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100 sm:text-base">
                                Review your visits, check appointment status, and find your consultation details in one place.
                            </p>
                        </div>
                        <CalendarDays
                            aria-hidden="true"
                            className="absolute -bottom-9 -right-5 h-40 w-40 rotate-12 text-white/10 sm:-right-1 sm:h-52 sm:w-52"
                            strokeWidth={1}
                        />
                    </div>
                </header>

                <section aria-label="Appointment summary" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
                    <SummaryCard
                        label="Total appointments"
                        value={loading ? '—' : appointmentStats.total}
                        icon={<CalendarDays size={21} />}
                        color="indigo"
                    />
                    <SummaryCard
                        label="Completed visits"
                        value={loading ? '—' : appointmentStats.completed}
                        icon={<CheckCircle2 size={21} />}
                        color="emerald"
                    />
                    <SummaryCard
                        label="Upcoming visits"
                        value={loading ? '—' : appointmentStats.upcoming}
                        icon={<Clock3 size={21} />}
                        color="amber"
                    />
                    <SummaryCard
                        label="Cancelled or missed"
                        value={loading ? '—' : appointmentStats.cancelled + appointmentStats.noShow}
                        icon={<CalendarX2 size={21} />}
                        color="rose"
                    />
                </section>

                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-slate-100 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                                    Your appointments
                                </h2>
                                {!loading && !error && (
                                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                                        {filteredAppointments.length}
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-sm text-slate-500">
                                Search by doctor, hospital, specialty, or status.
                            </p>
                        </div>

                        <div className="relative w-full lg:max-w-sm">
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            />
                            <input
                                type="search"
                                aria-label="Search appointments"
                                placeholder="Search appointments"
                                value={searchTerm}
                                onChange={handleSearchChange}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={() => {
                                        setSearchTerm('')
                                        setVisibleCount(APPOINTMENTS_PER_PAGE)
                                    }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                    </div>

                    {loading ? (
                        <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-6">
                            <span className="sr-only">Loading appointment history</span>
                            {[0, 1, 2].map((item) => (
                                <div key={item} className="animate-pulse rounded-2xl border border-slate-100 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-11 w-11 rounded-xl bg-slate-100" />
                                        <div className="flex-1 space-y-2">
                                            <div className="h-3 w-1/3 rounded bg-slate-100" />
                                            <div className="h-3 w-1/2 rounded bg-slate-100" />
                                        </div>
                                        <div className="hidden h-7 w-20 rounded-full bg-slate-100 sm:block" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <div role="alert" className="m-4 flex flex-col items-center rounded-2xl border border-rose-100 bg-rose-50 px-5 py-10 text-center sm:m-6">
                            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-rose-600 shadow-sm">
                                <CalendarX2 size={22} />
                            </div>
                            <p className="font-semibold text-slate-900">We couldn’t load your appointments</p>
                            <p className="mt-1 max-w-md text-sm text-slate-600">{error}</p>
                            <button
                                type="button"
                                onClick={fetchAppointments}
                                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                            >
                                <RefreshCw size={15} />
                                Try again
                            </button>
                        </div>
                    ) : filteredAppointments.length === 0 ? (
                        <div className="px-5 py-12 text-center sm:py-16">
                            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                                {searchTerm ? <Search size={23} /> : <Stethoscope size={23} />}
                            </div>
                            <h3 className="font-semibold text-slate-900">
                                {searchTerm ? 'No matching appointments' : 'No appointments yet'}
                            </h3>
                            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                                {searchTerm
                                    ? 'Try another doctor, hospital, specialty, or status.'
                                    : 'Your booked visits will appear here once you schedule an appointment.'}
                            </p>
                            {searchTerm ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="mt-4 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                                >
                                    Clear search
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => navigate('/patient/book-appointment')}
                                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                                >
                                    Book an appointment
                                    <ChevronRight size={16} />
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="hidden overflow-x-auto lg:block">
                                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                                    <thead className="bg-slate-50">
                                        <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            <th scope="col" className="px-5 py-3.5">Doctor</th>
                                            <th scope="col" className="px-5 py-3.5">Specialization</th>
                                            <th scope="col" className="px-5 py-3.5">Date &amp; time</th>
                                            <th scope="col" className="px-5 py-3.5">Token</th>
                                            <th scope="col" className="px-5 py-3.5">Status</th>
                                            <th scope="col" className="px-5 py-3.5"><span className="sr-only">Details</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {visibleAppointments.map((item) => (
                                            <RecentAppointments key={item.id} item={item} isTableRow />
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="space-y-3 p-4 lg:hidden sm:p-6">
                                {visibleAppointments.map((item) => (
                                    <RecentAppointments key={item.id} item={item} isTableRow={false} />
                                ))}
                            </div>

                            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:px-6">
                                <p className="text-xs font-medium text-slate-500">
                                    Showing <span className="text-slate-700">{visibleAppointments.length}</span> of{' '}
                                    <span className="text-slate-700">{filteredAppointments.length}</span> appointments
                                </p>
                                {hasMore && (
                                    <button
                                        type="button"
                                        onClick={() => setVisibleCount((count) => count + APPOINTMENTS_PER_PAGE)}
                                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:w-auto"
                                    >
                                        Show more appointments
                                        <ChevronRight size={16} />
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </main>
        </div>
    )
}

const SummaryCard = ({ label, value, icon, color }) => {
    const colors = {
        indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
        emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
        amber: 'bg-amber-50 text-amber-700 ring-amber-100',
        rose: 'bg-rose-50 text-rose-700 ring-rose-100',
    }

    return (
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${colors[color]}`}>
                {icon}
            </div>
            <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 sm:text-sm">{label}</p>
                <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
            </div>
        </div>
    )
}

export default AppointmentHistory
