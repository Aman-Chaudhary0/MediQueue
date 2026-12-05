import { CalendarCheck, Clock } from 'lucide-react';
import React from 'react'
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";


const ChooseDate = ({ selectedDate, onChangeDate, selectedDoctor, availableSlotsCount }) => {

// ==========================================================================================================================================================================

    return (
        <section className='glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
            <div className="mb-5">
                <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-600">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[11px]">02</span>
                    Choose a date
                </div>
                <h2 className='text-xl font-bold tracking-tight text-gray-900 sm:text-2xl'>When would you like to visit?</h2>
                <p className="mt-1 text-sm text-gray-500">Pick an available date to see open appointment times.</p>
            </div>

            <div className='grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(14rem,0.8fr)] lg:items-start'>
                <div className='min-w-0 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-2 shadow-sm sm:p-4'>
                    <DatePicker
                        className='w-full'
                        selected={selectedDate}
                        onChange={(date) => onChangeDate?.(date)}
                        minDate={new Date()}
                        inline
                    />
                </div>

                <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-1'>
                    <div className='flex min-h-24 items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/75 p-4'>
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                            <CalendarCheck size={21} />
                        </div>
                        <div className="min-w-0">
                            <p className='text-[10px] font-semibold uppercase tracking-wide text-indigo-600'>Selected date</p>
                            <h3 className='mt-1 truncate text-sm font-bold text-gray-900 sm:text-base'>
                                {selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                            </h3>
                        </div>
                    </div>

                    <div className='flex min-h-24 items-center gap-3 rounded-2xl border border-cyan-100 bg-cyan-50/75 p-4'>
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-cyan-700 shadow-sm">
                            <Clock size={21} />
                        </div>
                        <div>
                            <p className='text-[10px] font-semibold uppercase tracking-wide text-cyan-700'>Available slots</p>
                            <h3 className='mt-1 text-sm font-bold text-gray-900 sm:text-base'>
                                {selectedDoctor
                                    ? `${availableSlotsCount} ${availableSlotsCount === 1 ? 'slot' : 'slots'}`
                                    : 'Select a doctor first'}
                            </h3>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default ChooseDate
