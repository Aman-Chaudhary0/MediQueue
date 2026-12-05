import React from 'react'
import { ArrowRight, Bell, Clock3, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { assets } from '../../assets/assets'
import { useAuth } from '../../context/AuthContext'

const highlights = [
    {
        icon: ShieldCheck,
        title: 'Carefully protected',
        description: 'Secure access for your account and appointments.',
        tone: 'bg-indigo-50 text-indigo-600',
    },
    {
        icon: Clock3,
        title: 'Live queue updates',
        description: 'Follow your place in line as the queue moves.',
        tone: 'bg-cyan-50 text-cyan-700',
    },
    {
        icon: Bell,
        title: 'Timely reminders',
        description: 'Stay informed with appointment notifications.',
        tone: 'bg-pink-50 text-pink-600',
    },
]

const HomeHeroSection = () => {
    const { user } = useAuth()
    const canBookAppointment = !user || user.role === 'patient'

    return (
        <section className='mq-page-shell py-7 sm:py-10 lg:py-14'>
            <div className='relative isolate overflow-hidden rounded-[2rem] border border-white/80 bg-white/75 shadow-xl shadow-indigo-950/10 backdrop-blur-xl'>
                <div className='pointer-events-none absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full bg-cyan-200/30 blur-3xl' />
                <div className='pointer-events-none absolute -bottom-32 left-1/3 -z-10 h-80 w-80 rounded-full bg-indigo-200/30 blur-3xl' />

                <div className='grid items-center gap-8 p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:p-12'>
                    <div className='py-1 lg:py-4'>
                        <div className='mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700 sm:text-xs'>
                            <ShieldCheck size={15} /> A calmer way to manage care
                        </div>

                        <h1 className='max-w-2xl text-[2.55rem] font-bold leading-[1.08] tracking-tight text-gray-900 sm:text-5xl lg:text-[3.5rem]'>
                            Your visit, with less waiting and more <span className='bg-linear-to-r from-indigo-600 via-cyan-500 to-pink-500 bg-clip-text text-transparent'>peace of mind.</span>
                        </h1>
                        <p className='mt-5 max-w-xl text-sm leading-7 text-gray-600 sm:text-base'>
                            Book an appointment, keep track of your queue, and know what to expect before you arrive—all in one simple place.
                        </p>

                        <div className='mt-7 flex flex-col gap-3 sm:flex-row'>
                            {canBookAppointment && (
                                <Link
                                    to='/patient/book-appointment'
                                    className='inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl'
                                >
                                    Book an appointment <ArrowRight size={17} />
                                </Link>
                            )}
                            <a
                                href='#how-it-works'
                                className='inline-flex items-center justify-center rounded-full border border-gray-200 bg-white/90 px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700'
                            >
                                See how it works
                            </a>
                        </div>

                        <div className='mt-9 grid gap-3 sm:grid-cols-3'>
                            {highlights.map(({ icon, title, description, tone }) => (
                                <article key={title} className='rounded-2xl border border-white bg-white/80 p-4 shadow-sm'>
                                    <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
                                        {React.createElement(icon, { size: 20 })}
                                    </div>
                                    <h2 className='text-sm font-semibold text-gray-900'>{title}</h2>
                                    <p className='mt-1 text-xs leading-5 text-gray-600'>{description}</p>
                                </article>
                            ))}
                        </div>
                    </div>

                    <div className='relative mx-auto w-full max-w-xl'>
                        <div className='absolute -inset-2 rounded-[2rem] bg-linear-to-br from-indigo-500 via-cyan-400 to-pink-400 opacity-80 blur-sm' />
                        <div className='relative overflow-hidden rounded-[1.65rem] border border-white/80 bg-white p-2.5 shadow-2xl'>
                            <img
                                src={assets.personSit}
                                alt='Patient waiting comfortably for an appointment'
                                className='aspect-[4/3] w-full rounded-[1.2rem] object-cover'
                            />
                            <div className='absolute bottom-5 left-5 right-5 flex items-center gap-3 rounded-2xl border border-white/70 bg-white/90 p-3.5 shadow-lg backdrop-blur sm:bottom-6 sm:left-6 sm:right-6 sm:p-4'>
                                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600'>
                                    <Clock3 size={20} />
                                </div>
                                <div className='min-w-0'>
                                    <p className='text-sm font-semibold text-gray-900'>Know where you stand</p>
                                    <p className='mt-0.5 text-xs text-gray-600'>Queue progress, at a glance.</p>
                                </div>
                                <span className='ml-auto h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 ring-4 ring-emerald-100' aria-hidden='true' />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default HomeHeroSection
