import { CalendarDays, CircleCheck, CircleX, Clock } from 'lucide-react'
import React from 'react'

const DashAppointmentSummary = ({ stats, loading, error }) => {
    const summaryStats = stats || {
        total: 0,
        upcoming: 0,
        completed: 0,
        cancelled: 0,
    }

// ==========================================================================================================================================================================

  return (
    <section className='glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
      <div className="mb-5">
        <h2 className='text-lg font-bold tracking-tight text-gray-900 sm:text-xl'>Appointment summary</h2>
        <p className="mt-1 text-sm text-gray-500">A snapshot of your appointment activity.</p>
      </div>
      {error ? <p role="alert" className='mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p> : null}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4'>
        <div className='flex items-center gap-4 rounded-2xl border border-violet-100 bg-white/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <CalendarDays size={23} />
          </div>
          <div>
            <p className='text-xs font-semibold text-gray-500'>Total appointments</p>
            <p className='mt-1 text-2xl font-bold tracking-tight text-gray-900'>{loading ? '—' : summaryStats.total}</p>
          </div>
        </div>

        <div className='flex items-center gap-4 rounded-2xl border border-amber-100 bg-white/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Clock size={23} />
          </div>
          <div>
            <p className='text-xs font-semibold text-gray-500'>Upcoming appointments</p>
            <p className='mt-1 text-2xl font-bold tracking-tight text-gray-900'>{loading ? '—' : summaryStats.upcoming}</p>
          </div>
        </div>

        <div className='flex items-center gap-4 rounded-2xl border border-emerald-100 bg-white/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CircleCheck size={23} />
          </div>
          <div>
            <p className='text-xs font-semibold text-gray-500'>Completed visits</p>
            <p className='mt-1 text-2xl font-bold tracking-tight text-gray-900'>{loading ? '—' : summaryStats.completed}</p>
          </div>
        </div>

        <div className='flex items-center gap-4 rounded-2xl border border-rose-100 bg-white/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <CircleX size={23} />
          </div>
          <div>
            <p className='text-xs font-semibold text-gray-500'>Cancelled appointments</p>
            <p className='mt-1 text-2xl font-bold tracking-tight text-gray-900'>{loading ? '—' : summaryStats.cancelled}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default DashAppointmentSummary
