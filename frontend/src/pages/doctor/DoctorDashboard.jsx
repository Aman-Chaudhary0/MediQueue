import { CalendarDays, Clock, DollarSign, Save, ToggleLeft, Users } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import DoctorNav from '../../components/doctorComponents/DoctorNav';
import DocAppointmentsInfo from '../../components/doctorComponents/DocAppointmentsInfo';
import UpcomingPatientsCard from '../../components/doctorComponents/UpcomingPatientsCard';
import TodaySchedule from '../../components/doctorComponents/TodaySchedule';
import authService from '../../api/authService';

const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const emptyMedication = () => ({
    medicationName: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
})

const DoctorDashboard = () => {
    const [upcomingPatients, setUpcomingPatients] = useState([])
    const [upcomingPatientsLoading, setUpcomingPatientsLoading] = useState(true)
    const [upcomingPatientsError, setUpcomingPatientsError] = useState('')
    const [todaySchedule, setTodaySchedule] = useState([])
    const [todayScheduleLoading, setTodayScheduleLoading] = useState(true)
    const [todayScheduleError, setTodayScheduleError] = useState('')
    const [statsRefreshKey, setStatsRefreshKey] = useState(0)

    const [doctorAvailable, setDoctorAvailable] = useState(true)
    const [consultationFee, setConsultationFee] = useState('')
    const [schedule, setSchedule] = useState([])
    const [settingsLoading, setSettingsLoading] = useState(true)
    const [settingsError, setSettingsError] = useState('')
    const [settingsSuccess, setSettingsSuccess] = useState('')
    const [savingSettings, setSavingSettings] = useState(false)

    const [actionLoading, setActionLoading] = useState(false)
    const [actionMessage, setActionMessage] = useState('')
    const [actionError, setActionError] = useState('')
    const [notesAppointment, setNotesAppointment] = useState(null)
    const [consultationNotes, setConsultationNotes] = useState('')
    const [diagnosis, setDiagnosis] = useState('')
    const [prescription, setPrescription] = useState('')
    const [prescribedMedications, setPrescribedMedications] = useState([])
    const [followUpRequired, setFollowUpRequired] = useState(false)
    const [followUpNotes, setFollowUpNotes] = useState('')

    const fetchUpcomingPatients = useCallback(async () => {
        try {
            setUpcomingPatientsLoading(true)
            setUpcomingPatientsError('')

            const response = await authService.getDoctorUpcomingPatients()
            setUpcomingPatients(Array.isArray(response?.appointments) ? response.appointments : [])
        } catch (err) {
            setUpcomingPatientsError(err?.response?.data?.message || "Failed to load today's upcoming patients")
        } finally {
            setUpcomingPatientsLoading(false)
        }
    }, [])

    const fetchTodaySchedule = useCallback(async () => {
        try {
            setTodayScheduleLoading(true)
            setTodayScheduleError('')

            const response = await authService.getDoctorTodaySchedule()
            setTodaySchedule(Array.isArray(response?.appointments) ? response.appointments : [])
        } catch (err) {
            setTodayScheduleError(err?.response?.data?.message || "Failed to load today's schedule")
        } finally {
            setTodayScheduleLoading(false)
        }
    }, [])

    const fetchDoctorSettings = useCallback(async () => {
        try {
            setSettingsLoading(true)
            setSettingsError('')

            const [profileResponse, scheduleResponse] = await Promise.all([
                authService.getCurrentDoctorProfile(),
                authService.getDoctorSchedule(),
            ])

            const doctor = profileResponse?.doctor
            setDoctorAvailable(Boolean(doctor?.isAvailable))
            setConsultationFee(String(doctor?.consultationFee ?? ''))
            setSchedule(Array.isArray(scheduleResponse?.schedules) ? scheduleResponse.schedules : [])
        } catch (err) {
            setSettingsError(err?.response?.data?.message || 'Failed to load doctor settings')
        } finally {
            setSettingsLoading(false)
        }
    }, [])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchUpcomingPatients()
            fetchTodaySchedule()
            fetchDoctorSettings()
        }, 0)
        return () => clearTimeout(timer)
    }, [fetchDoctorSettings, fetchTodaySchedule, fetchUpcomingPatients])

    const statusStyles = {
        completed: "bg-emerald-50 text-emerald-700",
        inprogress: "bg-emerald-50 text-emerald-700",
        upcoming: "bg-slate-100 text-slate-600",
        active: "bg-indigo-50 text-indigo-700",
        break: "bg-slate-100 text-slate-500",
    };

    const formattedUpcomingPatients = useMemo(() => {
        const todayDateKey = new Date().toDateString()

        return upcomingPatients
            .filter((appointment) => {
                const bookingDateKey = new Date(appointment.appointmentDate).toDateString()
                return bookingDateKey === todayDateKey
            })
            .map((appointment) => ({
                id: appointment._id,
                token: appointment?.tokenNumber || '--',
                name: appointment?.patient?.user?.name || 'Patient',
                gender: appointment?.patient?.gender || 'N/A',
                age: appointment?.patient?.age || 'N/A',
                time: appointment?.startTime || '--',
                status: appointment?.status === 'confirmed' ? 'Confirmed' : 'Waiting',
            }))
    }, [upcomingPatients])

    const formattedTodaySchedule = useMemo(() => {
        const todayDateKey = new Date().toDateString()

        return todaySchedule
            .filter((appointment) => new Date(appointment.appointmentDate).toDateString() === todayDateKey)
            .map((appointment) => ({
                id: appointment._id,
                time: appointment?.startTime || '--',
                token: appointment?.tokenNumber || '--',
                name: appointment?.patient?.user?.name || 'Patient',
                notes: appointment?.consultationNotes || '',
                diagnosis: appointment?.diagnosis || '',
                prescription: appointment?.prescription || '',
                prescribedMedications: Array.isArray(appointment?.prescribedMedications)
                    ? appointment.prescribedMedications
                    : [],
                followUpRequired: Boolean(appointment?.followUpRequired),
                followUpNotes: appointment?.followUpNotes || '',
                lifecycleStatus: appointment?.status,
                status:
                    appointment?.status === 'completed'
                        ? 'completed'
                        : appointment?.status === 'confirmed'
                            ? 'active'
                            : 'upcoming',
            }))
    }, [todaySchedule]);

    const parseTimeToMinutes = (timeValue) => {
        if (!timeValue) return null;

        const match = String(timeValue).match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i);
        if (!match) return null;

        let hours = Number(match[1]);
        const minutes = Number(match[2]);
        const period = match[3].toUpperCase();

        if (period === "PM" && hours !== 12) hours += 12;
        if (period === "AM" && hours === 12) hours = 0;

        return hours * 60 + minutes;
    };

    const todayStats = useMemo(() => {
        const todayDateKey = new Date().toDateString();

        const completedToday = (todaySchedule || []).filter((appointment) => {
            const bookingDateKey = new Date(appointment.appointmentDate).toDateString();
            return bookingDateKey === todayDateKey && appointment?.status === "completed";
        });

        const patientsSeen = completedToday.length;

        const durationsMinutes = completedToday
            .map((a) => {
                const startMins = parseTimeToMinutes(a.startTime);
                const endMins = parseTimeToMinutes(a.endTime);
                if (startMins == null || endMins == null) return null;
                const diff = endMins - startMins;
                return diff >= 0 ? diff : null;
            })
            .filter((v) => typeof v === "number");

        const avgMinutes =
            durationsMinutes.length > 0
                ? Math.round(durationsMinutes.reduce((sum, v) => sum + v, 0) / durationsMinutes.length)
                : null;

        return {
            patientsSeen,
            avgMinutes,
        };
    }, [todaySchedule]);

    const updateScheduleRow = (dayOfWeek, field, value) => {
        setSettingsSuccess('')
        setSettingsError('')
        setSchedule((currentSchedule) =>
            currentSchedule.map((item) =>
                item.dayOfWeek === dayOfWeek
                    ? {
                        ...item,
                        [field]: value,
                    }
                    : item
            )
        )
    }

    const handleSaveFeeAndAvailability = async () => {
        try {
            setSavingSettings(true)
            setSettingsError('')
            setSettingsSuccess('')

            await authService.updateConsultationFee(Number(consultationFee || 0))
            await authService.updateDoctorAvailability(doctorAvailable)
            setSettingsSuccess('Availability and fee updated.')
        } catch (err) {
            setSettingsError(err?.response?.data?.message || 'Failed to save doctor settings')
        } finally {
            setSavingSettings(false)
        }
    }

    const handleSaveScheduleDay = async (scheduleItem) => {
        try {
            setSavingSettings(true)
            setSettingsError('')
            setSettingsSuccess('')

            const response = await authService.setDoctorSchedule({
                dayOfWeek: scheduleItem.dayOfWeek,
                isAvailable: Boolean(scheduleItem.isAvailable),
                startTime: scheduleItem.startTime,
                endTime: scheduleItem.endTime,
                breaks: scheduleItem.breaks || [],
                maxPatientsPerDay: Number(scheduleItem.maxPatientsPerDay || 20),
                slotDuration: Number(scheduleItem.slotDuration || 30),
            })

            setSchedule((currentSchedule) =>
                currentSchedule.map((item) =>
                    item.dayOfWeek === scheduleItem.dayOfWeek ? response.schedule : item
                )
            )
            setSettingsSuccess(`${daysOfWeek[scheduleItem.dayOfWeek]} schedule updated.`)
        } catch (err) {
            setSettingsError(err?.response?.data?.message || 'Failed to save schedule')
        } finally {
            setSavingSettings(false)
        }
    }

    const refreshAppointmentsAfterAction = async () => {
        await Promise.all([fetchTodaySchedule(), fetchUpcomingPatients()])
        setStatsRefreshKey((value) => value + 1)
    }

    const handleMarkCompleted = async (appointmentId) => {
        try {
            setActionLoading(true)
            setActionError('')
            setActionMessage('')

            await authService.updateAppointmentStatus(appointmentId, 'completed')
            setActionMessage('Appointment marked as completed.')
            await refreshAppointmentsAfterAction()
        } catch (err) {
            setActionError(err?.response?.data?.message || 'Failed to complete appointment')
        } finally {
            setActionLoading(false)
        }
    }

    const handleOpenNotes = (appointment) => {
        setNotesAppointment(appointment)
        setConsultationNotes(appointment?.notes || '')
        setDiagnosis(appointment?.diagnosis || '')
        setPrescription(appointment?.prescription || '')
        setPrescribedMedications(
            appointment?.prescribedMedications?.length
                ? appointment.prescribedMedications.map((medication) => ({
                    ...emptyMedication(),
                    ...medication,
                }))
                : [emptyMedication()]
        )
        setFollowUpRequired(Boolean(appointment?.followUpRequired))
        setFollowUpNotes(appointment?.followUpNotes || '')
        setActionError('')
        setActionMessage('')
    }

    const handleSaveNotes = async () => {
        if (!notesAppointment || actionLoading || notesAppointment.status !== 'active') return

        try {
            setActionLoading(true)
            setActionError('')
            setActionMessage('')

            await authService.addConsultationNotes(notesAppointment.id, {
                consultationNotes,
                diagnosis,
                prescription,
                prescribedMedications: prescribedMedications.filter((medication) =>
                    Object.values(medication).some((value) => value.trim())
                ),
                followUpRequired,
                followUpNotes,
            })
            setNotesAppointment(null)
            setConsultationNotes('')
            setDiagnosis('')
            setPrescription('')
            setPrescribedMedications([])
            setFollowUpRequired(false)
            setFollowUpNotes('')
            setActionMessage('Consultation notes saved.')
            await refreshAppointmentsAfterAction()
        } catch (err) {
            setActionError(err?.response?.data?.message || 'Failed to save consultation notes')
        } finally {
            setActionLoading(false)
        }
    }

    const updateMedication = (index, field, value) => {
        setPrescribedMedications((medications) =>
            medications.map((medication, medicationIndex) =>
                medicationIndex === index
                    ? { ...medication, [field]: value }
                    : medication
            )
        )
    }

    const isConsultationReadOnly = notesAppointment?.lifecycleStatus === 'completed'

    return (
        <main className="min-h-screen bg-slate-50">
          <div className='mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
            <DoctorNav />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-sm font-semibold text-slate-900">Practice overview</p>
                    <p className="mt-1 text-sm text-slate-500">Manage your queue, availability, and appointments.</p>
                </div>
                <button
                    type="button"
                    onClick={() => window.location.assign('/doctor/queue-management')}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                    Manage queue
                </button>
            </div>

            <DocAppointmentsInfo key={statsRefreshKey} />

            <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <ToggleLeft size={21} />
                        </span>
                        <div>
                            <h2 className="font-semibold text-slate-900">Availability</h2>
                            <p className="mt-0.5 text-xs text-slate-500">Control new appointment bookings</p>
                        </div>
                    </div>

                    <label className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
                        <span>
                            <span className="block text-sm font-semibold text-slate-800">Accept appointments</span>
                            <span className="mt-1 block text-xs text-slate-500">
                                {doctorAvailable ? "Patients can book with you" : "New bookings are paused"}
                            </span>
                        </span>
                        <input
                            type="checkbox"
                            checked={doctorAvailable}
                            onChange={(e) => setDoctorAvailable(e.target.checked)}
                            disabled={settingsLoading || savingSettings}
                            aria-label="Accept new appointments"
                            className="h-5 w-5 accent-indigo-600 disabled:cursor-not-allowed"
                        />
                    </label>

                    <label htmlFor="consultation-fee" className="block text-sm font-semibold text-slate-700">
                        Consultation fee
                        <div className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100">
                            <DollarSign size={17} className="shrink-0 text-slate-400" />
                            <input
                                id="consultation-fee"
                                type="number"
                                min="0"
                                step="1"
                                value={consultationFee}
                                onChange={(e) => setConsultationFee(e.target.value)}
                                disabled={settingsLoading || savingSettings}
                                className="w-full bg-transparent text-sm text-slate-900 outline-none disabled:cursor-not-allowed"
                                placeholder="0"
                            />
                        </div>
                    </label>

                    <button
                        type="button"
                        onClick={handleSaveFeeAndAvailability}
                        disabled={savingSettings || settingsLoading}
                        className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <Save size={16} /> {savingSettings ? "Saving…" : "Save availability"}
                    </button>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
                    <div className="mb-5 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                            <CalendarDays size={21} />
                        </span>
                        <div>
                            <h2 className="font-semibold text-slate-900">Weekly schedule</h2>
                            <p className="mt-0.5 text-xs text-slate-500">Set your clinic hours and daily capacity</p>
                        </div>
                    </div>

                    {settingsLoading ? (
                        <div className="flex min-h-36 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-500">Loading schedule…</div>
                    ) : (
                        <div className="space-y-3">
                            {schedule.map((item) => (
                                <div key={item.dayOfWeek} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-center">
                                    <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(item.isAvailable)}
                                            onChange={(e) => updateScheduleRow(item.dayOfWeek, 'isAvailable', e.target.checked)}
                                            disabled={settingsLoading || savingSettings}
                                            className="h-4 w-4 accent-indigo-600"
                                        />
                                        {daysOfWeek[item.dayOfWeek]}
                                    </label>

                                    <input
                                        type="text"
                                        value={item.startTime || ''}
                                        onChange={(e) => updateScheduleRow(item.dayOfWeek, 'startTime', e.target.value)}
                                        disabled={!item.isAvailable || savingSettings}
                                        aria-label={`${daysOfWeek[item.dayOfWeek]} start time`}
                                        className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                                        placeholder="9:00 AM"
                                    />

                                    <input
                                        type="text"
                                        value={item.endTime || ''}
                                        onChange={(e) => updateScheduleRow(item.dayOfWeek, 'endTime', e.target.value)}
                                        disabled={!item.isAvailable || savingSettings}
                                        aria-label={`${daysOfWeek[item.dayOfWeek]} end time`}
                                        className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                                        placeholder="5:00 PM"
                                    />

                                    <input
                                        type="number"
                                        min="1"
                                        value={item.maxPatientsPerDay || 20}
                                        onChange={(e) => updateScheduleRow(item.dayOfWeek, 'maxPatientsPerDay', e.target.value)}
                                        disabled={!item.isAvailable || savingSettings}
                                        aria-label={`${daysOfWeek[item.dayOfWeek]} patient limit`}
                                        className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                                        placeholder="Daily limit"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => handleSaveScheduleDay(item)}
                                        disabled={savingSettings}
                                        className="h-10 rounded-xl border border-indigo-200 bg-white px-4 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {savingSettings ? "Saving…" : "Save"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {settingsError ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{settingsError}</p> : null}
                    {settingsSuccess ? <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">{settingsSuccess}</p> : null}
                </section>
            </div>

            <section className="mb-8 w-full rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900">Upcoming patients</h2>
                    <p className="mt-1 text-sm text-slate-500">Patients booked for your clinic today.</p>
                </div>

                <div className="mb-1 hidden grid-cols-4 gap-5 border-b border-slate-100 px-2 pb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:grid">
                    <div>Token</div>
                    <div>Patient</div>
                    <div>Time</div>
                    <div>Status</div>
                </div>
                {upcomingPatientsLoading ? (
                    <div className="flex min-h-32 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-500">
                        Loading today’s patients…
                    </div>
                ) : upcomingPatientsError ? (
                    <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
                        {upcomingPatientsError}
                    </div>
                ) : formattedUpcomingPatients.length === 0 ? (
                    <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 text-center">
                        <p className="font-semibold text-slate-800">No patients scheduled yet</p>
                        <p className="mt-1 text-sm text-slate-500">Your upcoming appointments will appear here.</p>
                    </div>
                ) : (
                    formattedUpcomingPatients.map((item) => (
                        <UpcomingPatientsCard key={item.id} item={item} />
                    ))
                )}
            </section>

            <section className="w-full rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900">Today’s schedule</h2>
                    <p className="mt-1 text-sm text-slate-500">Review visits, add notes, and update appointment status.</p>
                </div>

                {actionError ? <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError}</div> : null}
                {actionMessage ? <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{actionMessage}</div> : null}

                <div className="relative">
                    <div className="absolute bottom-0 left-[6.45rem] top-0 hidden w-px bg-slate-200 sm:block"></div>

                    <div className="space-y-4">
                        {todayScheduleLoading ? (
                            <div className="flex min-h-32 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-500">
                                Loading today’s schedule…
                            </div>
                        ) : todayScheduleError ? (
                            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
                                {todayScheduleError}
                            </div>
                        ) : formattedTodaySchedule.length === 0 ? (
                            <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 text-center">
                                <p className="font-semibold text-slate-800">Your schedule is clear</p>
                                <p className="mt-1 text-sm text-slate-500">Appointments for today will appear here.</p>
                            </div>
                        ) : (
                            formattedTodaySchedule.map((item) => (
                                <TodaySchedule
                                    key={item.id}
                                    item={item}
                                    statusStyles={statusStyles}
                                    actionLoading={actionLoading}
                                    onMarkCompleted={handleMarkCompleted}
                                    onOpenNotes={handleOpenNotes}
                                />
                            ))
                        )}
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
                    <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <Clock size={20} />
                        </div>

                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Average consultation
                            </p>
                            <h3 className="mt-1 text-lg font-bold text-slate-900">
                                {todayScheduleLoading ? "..." : todayStats.avgMinutes == null ? "-- min" : `${todayStats.avgMinutes} min`}
                            </h3>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <Users size={20} />
                        </div>

                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Patients seen
                            </p>
                            <h3 className="mt-1 text-lg font-bold text-slate-900">
                                {todayScheduleLoading ? "..." : todayStats.patientsSeen}
                            </h3>
                        </div>
                    </div>
                </div>
            </section>

            {notesAppointment ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="consultation-notes-title">
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/60 bg-white p-5 shadow-2xl sm:p-6">
                        <h3 id="consultation-notes-title" className="text-lg font-bold text-slate-900">
                            {isConsultationReadOnly ? 'Consultation details' : 'Record consultation'}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {notesAppointment.name} - {notesAppointment.token}
                        </p>

                        {actionError && (
                            <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                {actionError}
                            </p>
                        )}

                        <div className="mt-4 space-y-4">
                            <label className="block text-sm font-medium text-slate-700">
                                Consultation notes
                                <textarea
                                    value={consultationNotes}
                                    onChange={(e) => setConsultationNotes(e.target.value)}
                                    rows={4}
                                    maxLength={2000}
                                    readOnly={isConsultationReadOnly}
                                    className="mt-1 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 read-only:bg-slate-50"
                                    placeholder="Enter consultation notes"
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Diagnosis
                                <textarea
                                    value={diagnosis}
                                    onChange={(e) => setDiagnosis(e.target.value)}
                                    rows={2}
                                    maxLength={1000}
                                    readOnly={isConsultationReadOnly}
                                    className="mt-1 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 read-only:bg-slate-50"
                                    placeholder="Enter diagnosis, if recorded"
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Prescription notes
                                <textarea
                                    value={prescription}
                                    onChange={(e) => setPrescription(e.target.value)}
                                    rows={2}
                                    maxLength={2000}
                                    readOnly={isConsultationReadOnly}
                                    className="mt-1 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 read-only:bg-slate-50"
                                    placeholder="Optional prescription instructions"
                                />
                            </label>

                            <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
                                <legend className="px-1 text-sm font-semibold text-slate-700">Medication details</legend>
                                {prescribedMedications.map((medication, index) => (
                                    <div key={index} className="space-y-3 rounded-lg bg-slate-50 p-3">
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {[
                                                ['medicationName', 'Medication name'],
                                                ['dosage', 'Dosage'],
                                                ['frequency', 'Frequency'],
                                                ['duration', 'Duration'],
                                            ].map(([field, label]) => (
                                                <label key={field} className="block text-xs font-medium text-slate-600">
                                                    {label}
                                                    <input
                                                        value={medication[field]}
                                                        onChange={(e) => updateMedication(index, field, e.target.value)}
                                                        maxLength={field === 'medicationName' ? 200 : 100}
                                                        readOnly={isConsultationReadOnly}
                                                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 read-only:bg-slate-100"
                                                    />
                                                </label>
                                            ))}
                                        </div>
                                        <label className="block text-xs font-medium text-slate-600">
                                            Instructions
                                            <input
                                                value={medication.instructions}
                                                onChange={(e) => updateMedication(index, 'instructions', e.target.value)}
                                                maxLength={500}
                                                readOnly={isConsultationReadOnly}
                                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 read-only:bg-slate-100"
                                            />
                                        </label>
                                        {!isConsultationReadOnly && prescribedMedications.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => setPrescribedMedications((items) => items.filter((_, itemIndex) => itemIndex !== index))}
                                                className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                                            >
                                                Remove medication
                                            </button>
                                        )}
                                    </div>
                                ))}
                                {!isConsultationReadOnly && (
                                    <button
                                        type="button"
                                        onClick={() => setPrescribedMedications((items) => [...items, emptyMedication()])}
                                        disabled={prescribedMedications.length >= 20}
                                        className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                                    >
                                        Add medication
                                    </button>
                                )}
                            </fieldset>

                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={followUpRequired}
                                    onChange={(e) => setFollowUpRequired(e.target.checked)}
                                    disabled={isConsultationReadOnly}
                                />
                                Follow-up required
                            </label>
                            <label className="block text-sm font-medium text-slate-700">
                                Follow-up notes
                                <textarea
                                    value={followUpNotes}
                                    onChange={(e) => setFollowUpNotes(e.target.value)}
                                    rows={2}
                                    maxLength={1000}
                                    readOnly={isConsultationReadOnly}
                                    className="mt-1 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 read-only:bg-slate-50"
                                />
                            </label>
                        </div>

                        <div className="mt-4 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setNotesAppointment(null)
                                    setActionError('')
                                }}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                                {isConsultationReadOnly ? 'Close' : 'Cancel'}
                            </button>
                            {!isConsultationReadOnly && (
                                <button
                                    type="button"
                                    onClick={handleSaveNotes}
                                    disabled={actionLoading}
                                    className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {actionLoading ? 'Saving…' : 'Save consultation'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ) : null}
          </div>
        </main>
    )
}

export default DoctorDashboard
