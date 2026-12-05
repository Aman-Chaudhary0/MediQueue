import { ArrowRight, CalendarClock, File, MessageSquare, UserRound } from 'lucide-react'
import React from 'react'
import { useNavigate } from 'react-router-dom'

const QuickOptions = () => {
  const navigate = useNavigate()

  const onBookAppointment = () => navigate('/patient/book-appointment')
  const onLiveQueue = () => navigate('/patient/live-queue')
  const onAppointmentHistory = () => navigate('/patient/appointment-history')
  const onContactSupport = () => navigate('/contact-us')


// ==========================================================================================================================================================================

  return (
    <section className='glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
      <div className="mb-5">
        <h2 className='text-lg font-bold tracking-tight text-gray-900 sm:text-xl'>Quick actions</h2>
        <p className="mt-1 text-sm text-gray-500">The things you need, right where you need them.</p>
      </div>

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <button
          type="button"
          onClick={onBookAppointment}
          className='group flex w-full items-center gap-3 rounded-2xl border border-indigo-100 bg-white/75 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-white hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <CalendarClock size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className='block text-sm font-semibold text-gray-900'>Book appointment</span>
            <span className="mt-0.5 block text-xs text-gray-500">Find a time that works for you</span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </button>

        <button
          type="button"
          onClick={onLiveQueue}
          className='group flex w-full items-center gap-3 rounded-2xl border border-cyan-100 bg-white/75 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:bg-white hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600'
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
            <UserRound size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className='block text-sm font-semibold text-gray-900'>Live queue</span>
            <span className="mt-0.5 block text-xs text-gray-500">See your place in line</span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-cyan-700" />
        </button>

        <button
          type="button"
          onClick={onAppointmentHistory}
          className='group flex w-full items-center gap-3 rounded-2xl border border-emerald-100 bg-white/75 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-white hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600'
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <File size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className='block text-sm font-semibold text-gray-900'>Appointment history</span>
            <span className="mt-0.5 block text-xs text-gray-500">Review your previous visits</span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" />
        </button>

        <button
          type="button"
          onClick={onContactSupport}
          className='group flex w-full items-center gap-3 rounded-2xl border border-amber-100 bg-white/75 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-200 hover:bg-white hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600'
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <MessageSquare size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className='block text-sm font-semibold text-gray-900'>Contact support</span>
            <span className="mt-0.5 block text-xs text-gray-500">We’re here if you need help</span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-amber-700" />
        </button>
      </div>
    </section>
  )
}

export default QuickOptions
