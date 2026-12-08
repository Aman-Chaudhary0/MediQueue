import { CalendarCheck, CheckCircle2, CircleDollarSign, Clock3, MapPin, UserRound } from 'lucide-react'
import React, { useRef, useState } from 'react'
import authService from '../../api/authService'

const AppointmentSummary = ({ selectedDoctor, selectedDate, selectedSlot, onBookingConflict }) => {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [bookingComplete, setBookingComplete] = useState(false)
    const submissionInProgress = useRef(false)

    const canBook = selectedDoctor && selectedDate && selectedSlot

    const navigateToDashboard = () => {
        window.location.assign('/patient/dashboard')
    }

    const handleBookAppointment = async () => {
        if (submissionInProgress.current || bookingComplete) return

        try {
            if (!canBook) {
                setError('Please select a doctor, date, and time slot first.')
                return
            }

            submissionInProgress.current = true
            setLoading(true)
            setError('')
            setSuccess('')

            const response = await authService.bookAppointment(
                selectedDoctor._id,
                selectedDate,
                selectedSlot.startTime,
                selectedSlot.endTime,
                '',
                ''
            )

            setBookingComplete(true)
            setSuccess(
                response?.notificationStatus === 'failed'
                    ? 'Appointment booked, but the confirmation email could not be delivered.'
                    : 'Appointment booked successfully.'
            )
            window.setTimeout(navigateToDashboard, 800)
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to book appointment')
            if (err?.response?.status === 409) onBookingConflict?.()
        } finally {
            submissionInProgress.current = false
            setLoading(false)
        }
    }


// ========================================================================================================================

    return (
        <section className='glass-card mb-8 overflow-hidden rounded-3xl'>
            <div className="border-b border-indigo-100/70 px-4 py-5 sm:px-6">
                <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-600">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[11px]">04</span>
                    Final step
                </div>
                <h2 className='text-xl font-bold tracking-tight text-gray-900 sm:text-2xl'>Review your appointment</h2>
                <p className="mt-1 text-sm text-gray-500">Check your details before confirming.</p>
            </div>

            <div className="space-y-4 p-4 sm:p-6">
            <div className='flex items-center gap-4 rounded-2xl border border-slate-100 bg-white/70 p-4'>
                {selectedDoctor?.profilePic ? (
                    <img
                        src={selectedDoctor.profilePic}
                        alt={selectedDoctor?.user?.name || 'Doctor'}
                        className='h-16 w-16 shrink-0 rounded-2xl object-cover ring-4 ring-indigo-50 sm:h-20 sm:w-20'
                    />
                ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 sm:h-20 sm:w-20">
                        <UserRound className="h-8 w-8" />
                    </div>
                )}
                <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">Doctor</p>
                    <h3 className='mt-1 truncate text-base font-bold text-gray-900'>{selectedDoctor?.user?.name || 'Select a doctor'}</h3>
                    <p className='mt-0.5 truncate text-sm text-gray-600'>{selectedDoctor?.specialization || selectedDoctor?.department || 'Specialization not added'}</p>
                    <p className='mt-1 flex items-center gap-1.5 truncate text-xs text-gray-500'>
                        <MapPin size={13} className="shrink-0" />
                        {selectedDoctor?.hospital || 'Hospital not added'}
                    </p>
                </div>
            </div>

            <div className='grid gap-3 sm:grid-cols-2'>
                <div className="rounded-2xl border border-cyan-100 bg-cyan-50/65 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-800">
                        <CalendarCheck size={15} /> Date & time
                    </p>
                    <p className="mt-2 text-sm font-bold text-gray-900">
                        {selectedDate && selectedSlot
                            ? selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                            : 'Choose a date and time'}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
                        <Clock3 size={13} />
                        {selectedSlot?.startTime || 'No time selected'}
                    </p>
                </div>

                <div className="rounded-2xl border border-amber-100 bg-amber-50/65 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                        <CircleDollarSign size={16} /> Consultation fee
                    </p>
                    <p className='mt-2 text-sm font-bold text-gray-900'>
                        {selectedDoctor?.consultationFee ? `Rs. ${selectedDoctor.consultationFee}` : 'Not added'}
                    </p>
                </div>
            </div>

            {error ? <p role="alert" className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p> : null}
            {success ? <p role="status" className='rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700'>{success}</p> : null}

            <button
                type='button'
                onClick={handleBookAppointment}
                disabled={!canBook || loading || bookingComplete}
                aria-busy={loading}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    !canBook || loading
                        ? 'cursor-not-allowed bg-slate-300 text-slate-600'
                        : 'bg-linear-to-r from-indigo-600 to-cyan-500 shadow-lg shadow-indigo-200 hover:-translate-y-0.5 hover:shadow-xl'
                }`}
            >
                {loading ? 'Booking…' : canBook ? <><CheckCircle2 size={17} /> Confirm appointment</> : 'Select a doctor, date, and time'}
            </button>
            </div>
        </section>
    )
}

export default AppointmentSummary
