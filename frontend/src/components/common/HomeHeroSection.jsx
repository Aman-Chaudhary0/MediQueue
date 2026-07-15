import { ShieldCheck, Clock, Bell } from 'lucide-react'
import React from 'react'
import { assets } from '../../assets/assets'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const HomeHeroSection = () => {
    const navigate = useNavigate()
    const { user } = useAuth()

    const shouldShowBookAppointment = user?.role === 'patient' || !user


// ==========================================================================================================================================================================

    return (
        <section className='mq-page-shell py-10 sm:py-14 lg:py-20'>
        <div className='grid items-center gap-8 overflow-hidden rounded-4xl border border-white/60 bg-white/65 p-5 shadow-xl backdrop-blur-xl lg:grid-cols-2 lg:p-10'>
        <div className='w-full'>

            <div className='mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-indigo-700'>
                <ShieldCheck size={14} /> Queue management reimagined
            </div>
            <h1 className='max-w-xl text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl'>Track your turn in <span className='bg-linear-to-r from-indigo-600 via-cyan-500 to-pink-500 bg-clip-text text-transparent'>real time.</span></h1>
            <p className='mt-4 max-w-xl text-sm leading-7 text-gray-600 sm:text-base'>MediQueue helps patients book appointments, get live queue updates, and reduce waiting time with a cleaner, calmer healthcare experience.</p>

            <div className='mt-6 flex flex-col gap-3 sm:flex-row'>
                {shouldShowBookAppointment && (
                    <button
                        onClick={() => navigate('/patient/book-appointment')}
                        className='w-full sm:w-auto rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 hover:scale-[1.01]'
                    >
                        Book Appointment
                    </button>
                )}
                <button className='w-full sm:w-auto rounded-full border border-gray-200 bg-white px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50'>How It Works</button>
            </div>

            <div className='mt-8 grid gap-3 sm:grid-cols-3'>
                <div className='rounded-2xl border border-gray-100 bg-white p-4 shadow-sm'>
                    <ShieldCheck className='mb-3 rounded-xl bg-indigo-50 p-2 text-indigo-600' size={40} />
                    <div className='text-sm font-semibold text-gray-900'>Safe and secure</div>
                    <p className='mt-1 text-xs leading-5 text-gray-600'>Protected access and reliable account flows.</p>
                </div>
                <div className='rounded-2xl border border-gray-100 bg-white p-4 shadow-sm'>
                    <Clock className='mb-3 rounded-xl bg-cyan-50 p-2 text-cyan-600' size={40} />
                    <div className='text-sm font-semibold text-gray-900'>Real-time waiting</div>
                    <p className='mt-1 text-xs leading-5 text-gray-600'>See queue progress without leaving the page.</p>
                </div>
                <div className='rounded-2xl border border-gray-100 bg-white p-4 shadow-sm'>
                    <Bell className='mb-3 rounded-xl bg-pink-50 p-2 text-pink-500' size={40} />
                    <div className='text-sm font-semibold text-gray-900'>Smart notifications</div>
                    <p className='mt-1 text-xs leading-5 text-gray-600'>Get timely updates and smoother appointment flow.</p>
                </div>
            </div>

        </div>
        <div className='relative w-full overflow-hidden rounded-3xl border border-white/70 bg-linear-to-br from-indigo-500 via-cyan-400 to-pink-400 p-3 shadow-2xl'>
            <div className='absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.28),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.18),transparent_26%)]' />
            <img src={assets.personSit} alt="Person Sitting" className='relative z-10 w-full h-auto rounded-[1.4rem] object-cover' />
        </div>
                </div>
        </section>
        
    )
}

export default HomeHeroSection
