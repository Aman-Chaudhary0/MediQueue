import React from 'react'
import { CalendarDays, Laptop2, Ticket } from 'lucide-react'

const steps = [
    {
        number: '01',
        icon: CalendarDays,
        title: 'Choose a doctor and time',
        description: 'Browse available doctors and pick an appointment slot that suits you.',
    },
    {
        number: '02',
        icon: Ticket,
        title: 'Get your queue token',
        description: 'Your booking comes with a token so you know your place in the queue.',
    },
    {
        number: '03',
        icon: Laptop2,
        title: 'Follow the live queue',
        description: 'Check queue progress and updates from your patient dashboard.',
    },
]

const HomeHowWorks = () => (
    <section id='how-it-works' className='mq-page-shell scroll-mt-28 py-8 sm:py-10 lg:py-12'>
        <div className='mx-auto max-w-6xl rounded-[2rem] border border-white/80 bg-white/70 px-5 py-9 shadow-lg shadow-indigo-950/5 backdrop-blur sm:px-8 sm:py-12 lg:px-12'>
            <div className='mx-auto mb-8 max-w-2xl text-center sm:mb-10'>
                <p className='mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-indigo-600'>Simple from start to finish</p>
                <h2 className='text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl'>A smoother visit in three steps</h2>
                <p className='mt-3 text-sm leading-6 text-gray-600'>Plan your appointment and stay up to date at every step.</p>
            </div>

            <div className='grid gap-4 md:grid-cols-3 md:gap-5'>
                {steps.map(({ number, icon, title, description }) => (
                    <article key={number} className='relative rounded-2xl border border-indigo-100/80 bg-white/85 p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md sm:p-6'>
                        <div className='mb-5 flex items-center justify-between'>
                            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600'>
                                {React.createElement(icon, { size: 23 })}
                            </div>
                            <span className='text-sm font-bold tracking-[0.15em] text-indigo-200'>{number}</span>
                        </div>
                        <h3 className='text-base font-semibold text-gray-900'>{title}</h3>
                        <p className='mt-2 text-sm leading-6 text-gray-600'>{description}</p>
                    </article>
                ))}
            </div>
        </div>
    </section>
)

export default HomeHowWorks
