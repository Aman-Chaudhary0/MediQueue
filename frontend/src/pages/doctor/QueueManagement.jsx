import { Users, Info, RefreshCw } from 'lucide-react'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import QueueManageNav from '../../components/doctorComponents/QueueManageNav';
import DocAppointmentsInfo from '../../components/doctorComponents/DocAppointmentsInfo';
import CurrentPatient from '../../components/doctorComponents/CurrentPatient';
import UpcomingQueue from '../../components/doctorComponents/UpcomingQueue';
import authService from '../../api/authService';
import { createLiveQueueSocket } from '../../socket/liveQueueSocket';

const REFRESH_MS = 5000
const getTokenNumberValue = (token) => Number(String(token || '').replace(/\D/g, '')) || 0
const hasAppointmentStarted = (appointment) => {
    const appointmentDate = new Date(appointment?.appointmentDate)
    const timeMatch = String(appointment?.startTime || '').match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i)
    if (Number.isNaN(appointmentDate.getTime()) || !timeMatch) return false

    let hours = Number(timeMatch[1])
    const minutes = Number(timeMatch[2])
    if (hours < 1 || hours > 12 || minutes > 59) return false
    const period = timeMatch[3].toUpperCase()
    if (period === 'PM' && hours !== 12) hours += 12
    if (period === 'AM' && hours === 12) hours = 0
    appointmentDate.setHours(hours, minutes, 0, 0)
    return appointmentDate <= new Date()
}

const QueueManagement = () => {
    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [actionLoading, setActionLoading] = useState(false)
    const [actionError, setActionError] = useState('')
    const mountedRef = useRef(false)
    const refreshQueueRef = useRef(null)
    const actionInFlightRef = useRef(false)

    const fetchTodaySchedule = (showLoading = false) =>
        refreshQueueRef.current?.(showLoading)

    useEffect(() => {
        mountedRef.current = true
        let requestInFlight = false
        let refreshPending = false
        let timer = null
        const refresh = async (showLoading = false) => {
            if (!mountedRef.current) return
            if (requestInFlight) {
                refreshPending = true
                return
            }

            requestInFlight = true
            if (showLoading) setLoading(true)
            try {
                const response = await authService.getDoctorTodaySchedule()
                if (mountedRef.current) {
                    setAppointments(Array.isArray(response?.appointments) ? response.appointments : [])
                    setError('')
                }
            } catch (err) {
                if (mountedRef.current) setError(err?.response?.data?.message || "Failed to load today's queue")
            } finally {
                requestInFlight = false
                if (mountedRef.current) {
                    setLoading(false)
                    if (timer) window.clearTimeout(timer)
                    timer = window.setTimeout(
                        () => void refresh(),
                        refreshPending ? 0 : REFRESH_MS
                    )
                    refreshPending = false
                }
            }
        }
        refreshQueueRef.current = refresh
        const initialTimer = window.setTimeout(() => void refresh(true), 0)

        let socket = null
        try {
            socket = createLiveQueueSocket({
                onTick: () => {
                    if (timer) window.clearTimeout(timer)
                    void refresh()
                },
            })
        } catch (error) {
            console.error('Queue socket unavailable', error?.name || 'UnknownError')
        }

        return () => {
            mountedRef.current = false
            window.clearTimeout(initialTimer)
            if (timer) window.clearTimeout(timer)
            socket?.close?.()
            refreshQueueRef.current = null
        }
    }, [])

    const todayAppointments = useMemo(() => {
        const todayDateKey = new Date().toDateString()

        return appointments
            .filter((appointment) => new Date(appointment.appointmentDate).toDateString() === todayDateKey)
            .sort((a, b) => getTokenNumberValue(a?.tokenNumber) - getTokenNumberValue(b?.tokenNumber))
    }, [appointments])

    const currentAppointment = useMemo(() => {
        return (
            todayAppointments.find((appointment) => appointment.status === 'confirmed') ||
            todayAppointments.find((appointment) => appointment.status === 'pending') ||
            null
        )
    }, [todayAppointments])

    const canMarkNoShow = useMemo(
        () => currentAppointment?.status === 'pending' && hasAppointmentStarted(currentAppointment),
        [currentAppointment]
    )

    const nextPendingAppointment = useMemo(() => {
        if (!currentAppointment) {
            return todayAppointments.find((appointment) => appointment.status === 'pending') || null
        }

        return (
            todayAppointments.find((appointment) => {
                return (
                    appointment._id !== currentAppointment._id &&
                    appointment.status === 'pending'
                )
            }) || null
        )
    }, [currentAppointment, todayAppointments])

    const currentPatient = useMemo(() => {
        if (!currentAppointment) return null

        return {
            id: currentAppointment._id,
            token: currentAppointment?.tokenNumber || '--',
            name: currentAppointment?.patient?.user?.name || 'Patient',
            age: currentAppointment?.patient?.age || 'N/A',
            gender: currentAppointment?.patient?.gender || 'N/A',
            phone: currentAppointment?.patient?.mobileNo || 'N/A',
            time: currentAppointment?.startTime || '--',
            date: new Date(currentAppointment.appointmentDate).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            }),
            status: currentAppointment?.status || 'pending',
            doctorName: currentAppointment?.doctor?.user?.name || 'Doctor',
            hospital: currentAppointment?.doctor?.hospital || 'Hospital not added',
            consultationFee: currentAppointment?.doctor?.consultationFee ?? 0,
            profilePic: currentAppointment?.patient?.profilepic || '',
            medicalHistory: currentAppointment?.patient?.medicalHistory || '',
            allergies: currentAppointment?.patient?.allergies || '',
            currentMedications: currentAppointment?.patient?.currentMedications || '',
            emergencyContact: currentAppointment?.patient?.emergencyContact || null,
            insuranceDetails: currentAppointment?.patient?.insuranceDetails || null,
        }
    }, [currentAppointment])

    const upcomingQueue = useMemo(() => {
        return todayAppointments
            .filter((appointment) => currentAppointment ? appointment._id !== currentAppointment._id : true)
            .filter((appointment) => appointment.status === 'pending')
            .map((appointment, index) => ({
                id: appointment._id,
                token: appointment?.tokenNumber || '--',
                name: appointment?.patient?.user?.name || 'Patient',
                age: appointment?.patient?.age || 'N/A',
                gender: appointment?.patient?.gender || 'N/A',
                time: appointment?.startTime || '--',
                status: index === 0 ? 'Next' : 'Waiting',
            }))
    }, [currentAppointment, todayAppointments])

    const runQueueAction = async (updates) => {
        if (actionInFlightRef.current) return
        actionInFlightRef.current = true
        try {
            setActionLoading(true)
            setActionError('')

            for (const update of updates) {
                if (!update?.appointmentId || !update?.status) continue
                await authService.updateAppointmentStatus(update.appointmentId, update.status)
            }

            await fetchTodaySchedule()
        } catch (err) {
            setActionError(err?.response?.data?.message || 'Failed to update queue status')
            await fetchTodaySchedule()
        } finally {
            actionInFlightRef.current = false
            setActionLoading(false)
        }
    }

    const handleMarkCompleted = async () => {
        if (!currentAppointment || currentAppointment.status !== 'confirmed') return

        await runQueueAction([
            {
                appointmentId: currentAppointment._id,
                status: 'completed',
            },
        ])
    }

    const handleNextPatient = async () => {
        if (!currentAppointment) return
        if (currentAppointment.status === 'pending') {
            await runQueueAction([
                { appointmentId: currentAppointment._id, status: 'confirmed' },
            ])
            return
        }
        if (currentAppointment.status !== 'confirmed' || !nextPendingAppointment) return

        await runQueueAction([
            {
                appointmentId: currentAppointment._id,
                status: 'completed',
            },
            { appointmentId: nextPendingAppointment._id, status: 'confirmed' },
        ])
    }

    const handleSkipPatient = async () => {
        if (!currentAppointment || !['pending', 'confirmed'].includes(currentAppointment.status)) return

        const updates = [{
                appointmentId: currentAppointment._id,
                status: 'cancelled',
            }]
        if (nextPendingAppointment) {
            updates.push({
                appointmentId: nextPendingAppointment._id,
                status: 'confirmed',
            })
        }

        await runQueueAction(updates)
    }

    const handleMarkNoShow = async () => {
        if (!currentAppointment || currentAppointment.status !== 'pending') return
        try {
            setActionLoading(true)
            setActionError('')
            await authService.markNoShow(currentAppointment._id)
            await fetchTodaySchedule()
        } catch (err) {
            setActionError(err?.response?.data?.message || 'Failed to mark no-show')
        } finally {
            setActionLoading(false)
        }
    }

// ==========================================================================================================================================================================

    return (
        <main className="min-h-screen bg-slate-50">
            <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <QueueManageNav />
                <DocAppointmentsInfo />

                <CurrentPatient
                    patient={currentPatient}
                    nextPatient={upcomingQueue[0] || null}
                    loading={loading}
                    error={error}
                    actionLoading={actionLoading}
                    actionError={actionError}
                    canMarkNoShow={canMarkNoShow}
                    onRetry={() => fetchTodaySchedule(true)}
                    onMarkCompleted={handleMarkCompleted}
                    onNextPatient={handleNextPatient}
                    onSkipPatient={handleSkipPatient}
                    onMarkNoShow={handleMarkNoShow}
                />

                <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">What’s next</p>
                            <h2 className="mt-1 text-lg font-bold text-slate-950">Waiting queue</h2>
                            <p className="mt-1 text-sm text-slate-500">Patients waiting for their appointment today.</p>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800">
                                <Users size={16} />
                                {upcomingQueue.length} waiting
                            </span>
                            <button
                                type="button"
                                onClick={() => fetchTodaySchedule(true)}
                                disabled={loading}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                                Refresh
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6">
                        <div className="mb-2 hidden grid-cols-4 gap-4 border-b border-slate-100 px-4 pb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:grid">
                            <span>Token</span>
                            <span>Patient</span>
                            <span>Time</span>
                            <span>Status</span>
                        </div>

                        <div className="space-y-2">
                            {loading ? (
                                <div className="flex min-h-32 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-500">
                                    Loading queue…
                                </div>
                            ) : error ? (
                                <div className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-slate-500">
                                    Queue is unavailable. Use the retry button above to load it again.
                                </div>
                            ) : upcomingQueue.length === 0 ? (
                                <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 text-center">
                                    <p className="font-semibold text-slate-800">No patients waiting</p>
                                    <p className="mt-1 text-sm text-slate-500">The waiting queue is clear for now.</p>
                                </div>
                            ) : (
                                upcomingQueue.map((patient) => (
                                    <UpcomingQueue key={patient.id} patient={patient} />
                                ))
                            )}
                        </div>
                    </div>
                </section>

                <aside className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-4 sm:p-5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm">
                        <Info size={18} />
                    </span>
                    <p className="pt-1 text-sm leading-6 text-slate-600">
                        <span className="font-semibold text-sky-900">Queue tip: </span>
                        Use <span className="font-semibold">Next patient</span> after a consultation to complete the current visit and call the next person. Skip or no-show actions update the queue immediately.
                    </p>
                </aside>
            </div>
        </main>
    )
}

export default QueueManagement
