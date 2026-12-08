import React from 'react'
import { CalendarClock, Clock3, Loader } from 'lucide-react'

const ChooseTimeSlot = ({ selectedDoctor, selectedSlot, availableSlots, loading, error, onSelectSlot }) => {
    const groupedSlots = availableSlots.reduce((acc, slot) => {
        const period = slot.period || 'Available'
        if (!acc[period]) acc[period] = []
        acc[period].push(slot)
        return acc
    }, {})

// ==========================================================================================================================================================================

    return (
        <section className='glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
            <div className="mb-5">
                <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-600">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[11px]">03</span>
                    Choose a time
                </div>
                <h2 className='text-xl font-bold tracking-tight text-gray-900 sm:text-2xl'>Select an available slot</h2>
                <p className="mt-1 text-sm text-gray-500">Choose the time that best fits your schedule.</p>
            </div>
            {!selectedDoctor ? (
                <div className='flex items-center gap-3 rounded-2xl border border-slate-100 bg-white/70 p-5 text-sm text-gray-600'>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <CalendarClock size={19} />
                    </div>
                    Select a doctor to view available time slots.
                </div>
            ) : loading ? (
                <div role="status" className='flex items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white/70 p-7 text-sm text-gray-600'>
                    <Loader className="h-5 w-5 animate-spin text-indigo-600" />
                    Loading available times…
                </div>
            ) : error ? (
                <div role="alert" className='rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700'>
                    {error}
                </div>
            ) : availableSlots.length === 0 ? (
                <div className='rounded-2xl border border-dashed border-indigo-200 bg-white/55 px-5 py-8 text-center'>
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Clock3 size={20} />
                    </div>
                    <p className="text-sm font-semibold text-gray-800">No open times for this date</p>
                    <p className="mt-1 text-sm text-gray-500">Choose another date to see more availability.</p>
                </div>
            ) : (
                <div className='flex flex-col gap-5'>
                    {Object.entries(groupedSlots).map(([period, slots]) => (
                        <div key={period} className="rounded-2xl border border-slate-100 bg-white/55 p-4 sm:p-5">
                            <h3 className='mb-3 text-sm font-bold text-gray-800'>{period}</h3>
                            <div className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 2xl:grid-cols-3'>
                                {slots.map((slot) => (
                                    <button
                                        key={`${slot.startTime}-${slot.endTime}`}
                                        type='button'
                                        onClick={() => onSelectSlot?.(slot)}
                                        aria-pressed={selectedSlot?.startTime === slot.startTime && selectedSlot?.endTime === slot.endTime}
                                        className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                                            selectedSlot?.startTime === slot.startTime && selectedSlot?.endTime === slot.endTime
                                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-200'
                                                : 'border-slate-200 bg-white text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
                                        }`}
                                    >
                                        {slot.startTime}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    )
}

export default ChooseTimeSlot
