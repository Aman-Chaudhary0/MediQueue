import { Clock, Bell, Users, ShieldCheck, Sparkles } from 'lucide-react'
import React from 'react'
import { assets } from '../../assets/assets'

const AuthHeader = ({ compact = false }) => {

// ==========================================================================================================================================================================

    return (
        <aside className='relative hidden overflow-hidden lg:block lg:w-1/2'>
            <div className='absolute inset-0 bg-slate-950/35' />
            <img src={assets.hospital_lobby} alt="hospital lobby" className='h-screen w-full object-cover' />

            <div className='absolute inset-0 flex flex-col justify-between p-6 xl:p-8'>
                <div className='flex items-center gap-3 rounded-2xl bg-white/15 px-4 py-3 text-white backdrop-blur-md'>
                    <img src={assets.homepage_logo} alt="logo" className='h-12 w-12 rounded-2xl shadow-lg' />
                    <div>
                        <h1 className='text-xl font-semibold'>Medi<span className='text-cyan-200'>Queue</span></h1>
                        <p className='text-xs text-white/80'>Your health, our priority</p>
                    </div>
                </div>

                <div className={`max-w-xl text-white ${compact ? 'space-y-5' : 'space-y-6'}`}>
                    <div className='inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] backdrop-blur-md'>
                        <Sparkles size={14} /> Smart queue experience
                    </div>
                    <h1 className='text-4xl font-bold leading-tight xl:text-5xl'>Skip the wait, <span className='text-cyan-200'>feel in control.</span></h1>
                    <p className='max-w-lg text-sm leading-7 text-white/85 xl:text-base'>Book appointments, track your queue in real time, and move through care with a calm, premium experience that feels modern and effortless.</p>

                    {compact ? (
                        <div className='grid gap-3 sm:grid-cols-2'>
                            <div className='rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md'>
                                <Users className='mb-3 rounded-xl bg-white/15 p-2 text-cyan-100' size={42} />
                                <h3 className='text-sm font-semibold'>Live queue</h3>
                                <p className='mt-1 text-xs leading-5 text-white/75'>Follow your place in line and view updates.</p>
                            </div>
                            <div className='rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md'>
                                <Clock className='mb-3 rounded-xl bg-white/15 p-2 text-cyan-100' size={42} />
                                <h3 className='text-sm font-semibold'>Appointments in one place</h3>
                                <p className='mt-1 text-xs leading-5 text-white/75'>Book visits and keep track of what’s next.</p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className='grid gap-3 sm:grid-cols-3'>
                                <div className='rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md'>
                                    <Users className='mb-3 rounded-xl bg-white/15 p-2 text-cyan-100' size={44} />
                                    <h3 className='text-sm font-semibold'>Live queue</h3>
                                    <p className='mt-1 text-xs leading-5 text-white/75'>Track your position and receive instant updates.</p>
                                </div>
                                <div className='rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md'>
                                    <Clock className='mb-3 rounded-xl bg-white/15 p-2 text-cyan-100' size={44} />
                                    <h3 className='text-sm font-semibold'>Fast booking</h3>
                                    <p className='mt-1 text-xs leading-5 text-white/75'>Schedule visits quickly with a cleaner workflow.</p>
                                </div>
                                <div className='rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md'>
                                    <Bell className='mb-3 rounded-xl bg-white/15 p-2 text-cyan-100' size={44} />
                                    <h3 className='text-sm font-semibold'>Smart alerts</h3>
                                    <p className='mt-1 text-xs leading-5 text-white/75'>Stay updated with timely reminders and status changes.</p>
                                </div>
                            </div>

                            <div className='flex flex-wrap gap-3 pt-2 text-xs font-medium text-white/85'>
                                <span className='inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 backdrop-blur-md'><ShieldCheck size={14} /> Secure access</span>
                                <span className='inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 backdrop-blur-md'><Clock size={14} /> Responsive booking</span>
                                <span className='inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 backdrop-blur-md'><Bell size={14} /> Instant notifications</span>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </aside>
    )
}

export default AuthHeader
