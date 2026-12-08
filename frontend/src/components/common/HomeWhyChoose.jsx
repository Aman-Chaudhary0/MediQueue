import React from 'react'
import { BellRing, ChartNoAxesCombined, HeartHandshake, Radio } from 'lucide-react'

const features = [
    {
        icon: Radio,
        title: 'Real-time queue',
        description: 'See queue progress and estimated waiting details from your dashboard.',
        tone: 'bg-cyan-50 text-cyan-700',
    },
    {
        icon: HeartHandshake,
        title: 'A more considered visit',
        description: 'Keep appointment information and updates together in one place.',
        tone: 'bg-emerald-50 text-emerald-700',
    },
    {
        icon: BellRing,
        title: 'Helpful reminders',
        description: 'Stay informed with notifications about your appointment and queue.',
        tone: 'bg-violet-50 text-violet-700',
    },
    {
        icon: ChartNoAxesCombined,
        title: 'Clear insights',
        description: 'Give care teams useful tools to understand appointments and service flow.',
        tone: 'bg-orange-50 text-orange-700',
    },
]

const HomeWhyChoose = () => (
    <section id='features' className='mq-page-shell scroll-mt-28 py-8 sm:py-10 lg:py-12'>
        <div className='mx-auto max-w-6xl px-1 sm:px-2'>
            <div className='mx-auto mb-8 max-w-2xl text-center sm:mb-10'>
                <p className='mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-indigo-600'>Built around your time</p>
                <h2 className='text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl'>More clarity before you arrive</h2>
                <p className='mt-3 text-sm leading-6 text-gray-600'>MediQueue keeps the key parts of your visit connected and easy to follow.</p>
            </div>

            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                {features.map(({ icon, title, description, tone }) => (
                    <article key={title} className='rounded-2xl border border-white/90 bg-white/70 p-5 shadow-sm backdrop-blur transition duration-200 hover:-translate-y-1 hover:shadow-lg sm:p-6'>
                        <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}>
                            {React.createElement(icon, { size: 23 })}
                        </div>
                        <h3 className='text-base font-semibold text-gray-900'>{title}</h3>
                        <p className='mt-2 text-sm leading-6 text-gray-600'>{description}</p>
                    </article>
                ))}
            </div>
        </div>
    </section>
)

export default HomeWhyChoose
