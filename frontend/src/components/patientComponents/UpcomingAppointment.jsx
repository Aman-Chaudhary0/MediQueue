import { ArrowRight, CalendarDays, Clock3, MapPin, Stethoscope } from 'lucide-react'
import React from 'react'
import { useNavigate } from 'react-router-dom'

const UpcomingAppointment = ({ appointment, loading, error }) => {
    const navigate = useNavigate()

// ==========================================================================================================================================================================

    return (
        <section className='glass-card relative mb-6 overflow-hidden rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
            <div className="pointer-events-none absolute inset-x-10 top-0 h-1 rounded-full bg-linear-to-r from-indigo-500 via-cyan-400 to-emerald-400" />
            <div className='mb-5 flex items-center justify-between gap-4'>
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                        <CalendarDays size={21} />
                    </div>
                    <div>
                        <h2 className='text-lg font-bold tracking-tight text-gray-900 sm:text-xl'>Upcoming appointment</h2>
                        <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">Your next scheduled visit</p>
                    </div>
                </div>
                {appointment && (
                    <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline-flex">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Scheduled
                    </span>
                )}
            </div>
            {loading ? (
                <div role="status" className='rounded-2xl border border-slate-100 bg-white/70 p-6 text-center text-sm text-gray-600'>
                    Loading upcoming appointment…
                </div>
            ) : error ? (
                <div role="alert" className='rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700'>
                    {error}
                </div>
            ) : !appointment ? (
                <div className='flex flex-col items-center rounded-2xl border border-dashed border-indigo-200 bg-white/55 px-5 py-8 text-center'>
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                        <CalendarDays size={22} />
                    </div>
                    <p className="text-sm font-semibold text-gray-800">Nothing scheduled yet</p>
                    <p className="mt-1 max-w-sm text-sm leading-6 text-gray-500">When you book a visit, your next appointment will show up here.</p>
                </div>
            ) : (
                <>
                    <div className='flex flex-col gap-5 rounded-2xl border border-white/80 bg-white/70 p-4 shadow-sm sm:flex-row sm:items-center sm:p-5'>
                        <img
                            src={appointment.photo || 'https://via.placeholder.com/100'}
                            alt={`${appointment.doctorName}`}
                            className='h-20 w-20 shrink-0 self-center rounded-2xl object-cover ring-4 ring-indigo-50 sm:h-24 sm:w-24 sm:self-auto'
                        />
                        <div className='min-w-0 flex-1 text-center sm:text-left'>
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-600">Your care team</p>
                            <h3 className='truncate text-base font-bold text-gray-900 sm:text-lg'>{appointment.doctorName}</h3>
                            <p className='mt-1 text-sm font-medium text-indigo-700'>{appointment.specialization}</p>
                            <p className='mt-2 flex items-center justify-center gap-1.5 text-xs text-gray-500 sm:justify-start sm:text-sm'>
                                <MapPin size={15} className="shrink-0 text-gray-400" /> {appointment.hospital}
                            </p>
                        </div>
                        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-48">
                            <div className="rounded-xl bg-indigo-50/80 p-3">
                                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                                    <CalendarDays size={13} /> Date
                                </p>
                                <p className='text-xs font-semibold text-gray-800 sm:text-sm'>{appointment.date}</p>
                            </div>
                            <div className="rounded-xl bg-cyan-50/80 p-3">
                                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-700">
                                    <Clock3 size={13} /> Time
                                </p>
                                <p className='text-xs font-semibold text-gray-800 sm:text-sm'>{appointment.time}</p>
                            </div>
                            <div className="col-span-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                                <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                                    <Stethoscope size={14} /> Queue token
                                </span>
                                <span className="font-mono text-lg font-bold text-indigo-700">{appointment.token}</span>
                            </div>
                        </div>
                    </div>
                    <button
                        type='button'
                        onClick={() => navigate(`/patient/appointment/${appointment.id}`)}
                        className='mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-lg sm:w-auto'
                    >
                        View appointment details <ArrowRight size={16} />
                    </button>
                </>
            )}
        </section>
    )
}

export default UpcomingAppointment
