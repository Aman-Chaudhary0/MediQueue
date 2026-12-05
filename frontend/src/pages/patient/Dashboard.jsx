import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import PatientNav from '../../components/patientComponents/PatientNav';
import UpcomingAppointment from '../../components/patientComponents/UpcomingAppointment';
import LiveQueueStatus from '../../components/patientComponents/LiveQueueStatus';
import QuickOptions from '../../components/patientComponents/QuickOptions';
import DashAppointmentSummary from '../../components/patientComponents/DashAppointmentSummary';
import DashRecentAppointments from '../../components/patientComponents/DashRecentAppointments';
import { CalendarDays, Loader } from 'lucide-react';
import authService from '../../api/authService';


const parseAppointmentDateTime = (appointmentDateValue, startTime) => {
    const appointmentDate = new Date(appointmentDateValue)
    if (!startTime) return appointmentDate

    const match = String(startTime).match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i)
    if (!match) return appointmentDate

    let hours = Number(match[1])
    const minutes = Number(match[2])
    const period = match[3].toUpperCase()

    if (period === 'PM' && hours !== 12) hours += 12
    if (period === 'AM' && hours === 12) hours = 0

    const combinedDate = new Date(appointmentDate)
    combinedDate.setHours(hours, minutes, 0, 0)
    return combinedDate
}


const Dashboard = () => {
    const [allAppointments, setAllAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(true)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const tableScrollRef = useRef(null)
    const APPOINTMENTS_PER_PAGE = 10

    useEffect(() => {
        const fetchAppointments = async () => {
            try {
                setLoading(true)
                setError('')

                const response = await authService.getPatientAppointments()
                const allAppts = Array.isArray(response?.appointments) ? response.appointments : []
                
                // Get first page of appointments
                const startIndex = 0
                const endIndex = APPOINTMENTS_PER_PAGE
                const paginatedAppts = allAppts.slice(startIndex, endIndex)
                
                setAllAppointments(paginatedAppts)
                setHasMore(endIndex < allAppts.length)
            } catch (err) {
                setError(err?.response?.data?.message || 'Failed to load appointments')
            } finally {
                setLoading(false)
            }
        }

        fetchAppointments()
    }, [])

    const handleScroll = useCallback(() => {
        if (!tableScrollRef.current || isLoadingMore || !hasMore) return

        const { scrollLeft, scrollWidth, clientWidth } = tableScrollRef.current
        const scrolledPercentage = (scrollLeft + clientWidth) / scrollWidth

        // Load more when scrolled to 80% or more
        if (scrolledPercentage > 0.8) {
            setIsLoadingMore(true)
            setPage(prev => prev + 1)
            
            const fetchMore = async () => {
                try {
                    const response = await authService.getPatientAppointments()
                    const allAppts = Array.isArray(response?.appointments) ? response.appointments : []
                    
                    const startIndex = (page) * APPOINTMENTS_PER_PAGE
                    const endIndex = startIndex + APPOINTMENTS_PER_PAGE
                    const paginatedAppts = allAppts.slice(startIndex, endIndex)
                    
                    setAllAppointments(prev => [...prev, ...paginatedAppts])
                    setHasMore(endIndex < allAppts.length)
                } catch (err) {
                    console.error('Error loading more appointments:', err)
                } finally {
                    setIsLoadingMore(false)
                }
            }
            fetchMore()
        }
    }, [isLoadingMore, hasMore, page])

    useEffect(() => {
        const container = tableScrollRef.current
        if (container) {
            container.addEventListener('scroll', handleScroll)
            return () => container.removeEventListener('scroll', handleScroll)
        }
    }, [handleScroll])

    const formattedAppointments = useMemo(() => {
        const now = new Date()

        return allAppointments.map((appointment) => {
            const appointmentDate = new Date(appointment.appointmentDate)
            const appointmentDateTime = parseAppointmentDateTime(appointment.appointmentDate, appointment.startTime)
            const rawStatus = appointment?.status || 'pending'

            const displayStatus =
                rawStatus === 'completed'
                    ? 'Completed'
                    : rawStatus === 'cancelled'
                        ? 'Cancelled'
                        : appointmentDateTime >= now
                            ? 'Pending'
                            : 'Pending'

            return {
                id: appointment._id,
                doctorName: appointment?.doctor?.user?.name || 'Doctor',
                hospital: appointment?.doctor?.hospital || 'Hospital not added',
                specialization: appointment?.doctor?.specialization || appointment?.doctor?.department || 'Specialization not added',
                date: appointmentDate.toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                }),
                time: appointment?.startTime || '--',
                token: appointment?.tokenNumber || '--',
                status: displayStatus,
                photo: appointment?.doctor?.profilePic || '',
                appointmentDateTime,
                rawStatus,
            }
        })
    }, [allAppointments])

    const nearestPendingUpcomingAppointment = useMemo(() => {
        const now = new Date()

        return formattedAppointments
            .filter((appointment) => appointment.rawStatus === 'pending' && appointment.appointmentDateTime >= now)
            .sort((a, b) => a.appointmentDateTime - b.appointmentDateTime)[0] || null
    }, [formattedAppointments])

    const appointmentSummaryStats = useMemo(() => {
        const now = new Date()

        return formattedAppointments.reduce(
            (stats, appointment) => {
                stats.total += 1

                if (appointment.rawStatus === 'completed') {
                    stats.completed += 1
                } else if (appointment.rawStatus === 'cancelled') {
                    stats.cancelled += 1
                } else if (appointment.appointmentDateTime >= now) {
                    stats.upcoming += 1
                }

                return stats
            },
            {
                total: 0,
                upcoming: 0,
                completed: 0,
                cancelled: 0,
            }
        )
    }, [formattedAppointments])

// ==========================================================================================================================================================================

    return (

        // ============================= DASHBOARD ================================ 
        <div className='min-h-screen px-3 py-5 sm:px-6 sm:py-8 lg:px-8'>
          <main className='mx-auto max-w-7xl'>
            <PatientNav />
            <UpcomingAppointment
                appointment={nearestPendingUpcomingAppointment}
                loading={loading}
                error={error}
            />

            <LiveQueueStatus />

            <QuickOptions />


            <DashAppointmentSummary
                stats={appointmentSummaryStats}
                loading={loading}
                error={error}
            />



            {/* ================= RECENT APPOINTMENTS =============================== */}


            <section className="glass-card mb-6 overflow-hidden rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8">
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">Recent appointments</h2>
                        <p className="mt-1 text-sm text-gray-500">A quick look at your visits and appointment status.</p>
                    </div>
                    {!loading && !error && formattedAppointments.length > 0 && (
                        <span className="inline-flex w-fit items-center rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                            {formattedAppointments.length} {formattedAppointments.length === 1 ? 'appointment' : 'appointments'}
                        </span>
                    )}
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white/70" ref={tableScrollRef}>
                    {loading ? (
                        <div className='flex items-center justify-center gap-3 p-8 text-sm text-gray-600'>
                            <Loader className='h-5 w-5 animate-spin text-indigo-600' />
                            Loading appointments…
                        </div>
                    ) : error ? (
                        <div role="alert" className='m-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700'>
                            {error}
                        </div>
                    ) : formattedAppointments.length === 0 ? (
                        <div className='px-5 py-12 text-center'>
                            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                                <CalendarDays size={22} />
                            </div>
                            <p className="text-sm font-semibold text-gray-800">No appointments yet</p>
                            <p className="mt-1 text-sm text-gray-500">Your booked visits will appear here.</p>
                        </div>
                    ) : (
                        <>
                            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                                <thead className="bg-slate-50/90">
                                    <tr className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                                        <th scope="col" className="px-4 py-3">Doctor</th>
                                        <th scope="col" className="hidden px-4 py-3 sm:table-cell">Specialization</th>
                                        <th scope="col" className="hidden px-4 py-3 md:table-cell">Date &amp; time</th>
                                        <th scope="col" className="px-4 py-3">Token</th>
                                        <th scope="col" className="px-4 py-3">Status</th>
                                        <th scope="col" className="px-4 py-3">Details</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {formattedAppointments.map((item) => (
                                        <DashRecentAppointments key={item.id} item={item} />
                                    ))}
                                </tbody>
                            </table>
                            
                            {isLoadingMore && (
                                <div role="status" className='flex items-center justify-center gap-2 py-4 text-sm text-gray-500'>
                                    <Loader className='h-5 w-5 animate-spin text-indigo-600' />
                                    Loading more appointments…
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>



          </main>
        </div>




    )
}

export default Dashboard
