
import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Info, Stethoscope } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DoctorSelection from '../../components/patientComponents/DoctorSelection';
import ChooseDate from '../../components/patientComponents/ChooseDate';
import ChooseTimeSlot from '../../components/patientComponents/ChooseTimeSlot';
import AppointmentSummary from '../../components/patientComponents/AppointmentSummary';
import authService from '../../api/authService';

const BookAppointment = () => {
    const navigate = useNavigate()
    const [selectedDoctor, setSelectedDoctor] = useState(null)
    const [selectedDate, setSelectedDate] = useState(new Date())
    const [availableSlots, setAvailableSlots] = useState([])
    const [selectedSlot, setSelectedSlot] = useState(null)
    const [slotsLoading, setSlotsLoading] = useState(false)
    const [slotsError, setSlotsError] = useState('')
    const [slotRefreshKey, setSlotRefreshKey] = useState(0)

    const steps = [
        { number: 1, label: 'Choose doctor', complete: Boolean(selectedDoctor) },
        { number: 2, label: 'Pick a date', complete: Boolean(selectedDoctor) },
        { number: 3, label: 'Choose a time', complete: Boolean(selectedSlot) },
        { number: 4, label: 'Review & confirm', complete: false },
    ]

    const activeStep = !selectedDoctor ? 1 : selectedSlot ? 4 : 2
    const handleDoctorSelect = (doctor) => {
        setSelectedSlot(null)
        setSelectedDoctor(doctor)
    }

    const handleDateChange = (date) => {
        setSelectedSlot(null)
        setSelectedDate(date)
    }

    useEffect(() => {
        let isCurrentRequest = true

        const fetchAvailableSlots = async () => {
            try {
                if (!selectedDoctor?._id || !selectedDate) {
                    setAvailableSlots([])
                    setSelectedSlot(null)
                    setSlotsError('')
                    return
                }

                setSlotsLoading(true)
                setSlotsError('')

                const response = await authService.getAvailableSlots(
                    selectedDoctor._id,
                    selectedDate
                )

                if (isCurrentRequest) {
                    setAvailableSlots(Array.isArray(response?.availableSlots) ? response.availableSlots : [])
                    setSelectedSlot(null)
                }
            } catch (err) {
                if (isCurrentRequest) {
                    setAvailableSlots([])
                    setSelectedSlot(null)
                    setSlotsError(err?.response?.data?.message || 'Failed to load available slots')
                }
            } finally {
                if (isCurrentRequest) setSlotsLoading(false)
            }
        }

        fetchAvailableSlots()
        return () => {
            isCurrentRequest = false
        }
    }, [selectedDoctor, selectedDate, slotRefreshKey])

    const handleBookingConflict = () => {
        setSelectedSlot(null)
        setSlotRefreshKey((key) => key + 1)
    }



// ==========================================================================================================================================================================

    return (
        <div className='mx-auto min-h-screen max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8'>
            <header className="mb-6 sm:mb-8">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className='mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/70 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-x-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
                >
                    <ArrowLeft size={20} />
                    <span>Back</span>
                </button>

                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700">
                    <Stethoscope size={14} /> Patient care
                </div>
                <h1 className='text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl'>Book an appointment</h1>
                <p className='mt-2 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base'>Choose a doctor, date, and available time that works for you.</p>
            </header>

            <nav aria-label="Appointment booking steps" className="glass-card mb-6 rounded-2xl p-3 sm:mb-8 sm:p-4">
                <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                    {steps.map((step) => {
                        const isCurrent = step.number === activeStep ||
                            (step.number === 3 && Boolean(selectedDoctor) && !selectedSlot)
                        const isComplete = step.complete && !isCurrent

                        return (
                            <li key={step.number} aria-current={isCurrent ? 'step' : undefined} className="flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 sm:px-3">
                                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                    isComplete
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : isCurrent
                                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                                            : 'bg-slate-100 text-slate-500'
                                }`}>
                                    {isComplete ? <Check size={16} /> : step.number}
                                </span>
                                <span className={`truncate text-xs font-semibold sm:text-sm ${
                                    isCurrent || isComplete ? 'text-gray-900' : 'text-gray-500'
                                }`}>{step.label}</span>
                            </li>
                        )
                    })}
                </ol>
            </nav>

            <DoctorSelection
                selectedDoctorId={selectedDoctor?._id}
                onSelectDoctor={handleDoctorSelect}
            />

            <div className="grid gap-0 xl:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.75fr)] xl:items-start xl:gap-6">
                <div className="min-w-0">
                    <ChooseDate
                        selectedDate={selectedDate}
                        onChangeDate={handleDateChange}
                        selectedDoctor={selectedDoctor}
                        availableSlotsCount={availableSlots.length}
                    />

                    <ChooseTimeSlot
                        selectedDoctor={selectedDoctor}
                        selectedSlot={selectedSlot}
                        availableSlots={availableSlots}
                        loading={slotsLoading}
                        error={slotsError}
                        onSelectSlot={setSelectedSlot}
                    />
                </div>

                <div className="min-w-0 xl:sticky xl:top-6">
                    <AppointmentSummary
                        selectedDoctor={selectedDoctor}
                        selectedDate={selectedDate}
                        selectedSlot={selectedSlot}
                        onBookingConflict={handleBookingConflict}
                    />
                </div>
            </div>

            <aside className='mb-8 flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4 sm:p-5'>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Info size={20} />
                </div>
                <div>
                    <h2 className='text-sm font-bold text-amber-900'>A quick note before your visit</h2>
                    <p className='mt-1 text-sm leading-6 text-amber-800'>Please arrive 15 minutes before your scheduled appointment to complete check-in. Bring any relevant medical records with you.</p>
                </div>
            </aside>
        </div>
    )
}

export default BookAppointment
