import React, { useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Headset,
  Mail,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import Navbar from '../../components/Navbar'
import api from '../../api/axiosConfig'

const emptyForm = { name: '', email: '', phone: '', message: '' }

const ContactUs = () => {
  const [formData, setFormData] = useState(emptyForm)
  const [status, setStatus] = useState('idle')
  const [statusMessage, setStatusMessage] = useState('')

  const handleInputChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({ ...current, [name]: value }))
    if (status === 'error' || status === 'success') {
      setStatus('idle')
      setStatusMessage('')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      message: formData.message.trim(),
    }

    if (Object.values(payload).some((value) => !value)) {
      setStatus('error')
      setStatusMessage('Please complete every field before sending your message.')
      return
    }

    setStatus('loading')
    setStatusMessage('')

    try {
      const response = await api.post('/contact/send', payload)
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'We could not send your message. Please try again.')
      }

      setFormData(emptyForm)
      setStatus('success')
      setStatusMessage(response.data.message || 'Your message has been sent successfully.')
    } catch (error) {
      setStatus('error')
      setStatusMessage(
        error.response?.data?.message || error.message || 'We could not send your message. Please try again.'
      )
    }
  }

  const isLoading = status === 'loading'

  return (
    <div className='min-h-screen'>
      <Navbar />

      <main className='mq-page-shell py-8 sm:py-12 lg:py-16'>
        <div className='mx-auto max-w-6xl'>
          <header className='mx-auto mb-8 max-w-2xl text-center sm:mb-10'>
            <div className='mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-700 shadow-sm'>
              <MessageSquare size={14} /> Contact MediQueue
            </div>
            <h1 className='text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl'>
              How can we <span className='bg-linear-to-r from-indigo-600 via-cyan-500 to-pink-500 bg-clip-text text-transparent'>help you today?</span>
            </h1>
            <p className='mx-auto mt-4 max-w-xl text-sm leading-7 text-gray-600 sm:text-base'>
              Send us a question, share feedback, or let us know where you need a hand.
            </p>
          </header>

          <div className='grid overflow-hidden rounded-[2rem] border border-white/80 bg-white/75 shadow-xl shadow-indigo-950/10 backdrop-blur lg:grid-cols-[0.82fr_1.18fr]'>
            <aside className='relative overflow-hidden bg-linear-to-br from-indigo-700 via-indigo-600 to-cyan-600 p-6 text-white sm:p-9 lg:p-10'>
              <div className='pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-white/10 bg-white/5' />
              <div className='pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full border border-white/10 bg-white/5' />

              <div className='relative z-10'>
                <div className='mb-7 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/15 shadow-lg'>
                  <Headset size={27} />
                </div>
                <h2 className='max-w-sm text-2xl font-bold leading-tight sm:text-3xl'>We’re listening.</h2>
                <p className='mt-3 max-w-sm text-sm leading-7 text-indigo-100'>Tell us what’s on your mind and our team will review your message.</p>

                <div className='mt-8 space-y-3'>
                  <div className='flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm'>
                    <CalendarDays className='mt-0.5 shrink-0 text-cyan-100' size={19} />
                    <div>
                      <h3 className='text-sm font-semibold'>Appointments</h3>
                      <p className='mt-1 text-xs leading-5 text-indigo-100'>Questions about booking or managing a visit.</p>
                    </div>
                  </div>
                  <div className='flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm'>
                    <ShieldCheck className='mt-0.5 shrink-0 text-cyan-100' size={19} />
                    <div>
                      <h3 className='text-sm font-semibold'>Account support</h3>
                      <p className='mt-1 text-xs leading-5 text-indigo-100'>Help with signing in or using your account.</p>
                    </div>
                  </div>
                  <div className='flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm'>
                    <MessageSquare className='mt-0.5 shrink-0 text-cyan-100' size={19} />
                    <div>
                      <h3 className='text-sm font-semibold'>Feedback and ideas</h3>
                      <p className='mt-1 text-xs leading-5 text-indigo-100'>Share thoughts that could improve your experience.</p>
                    </div>
                  </div>
                </div>

                <p className='mt-8 flex items-center gap-2 text-xs font-medium text-indigo-100'>
                  <ShieldCheck size={15} /> Your details are used to respond to your request.
                </p>
              </div>
            </aside>

            <section className='p-5 sm:p-8 lg:p-10'>
              <div className='mb-7'>
                <p className='text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600'>Contact form</p>
                <h2 className='mt-2 text-2xl font-bold tracking-tight text-gray-900'>Send us a message</h2>
                <p className='mt-2 text-sm leading-6 text-gray-600'>Fill in the details and we’ll get back to you.</p>
              </div>

              {statusMessage && (
                <div
                  role={status === 'error' ? 'alert' : 'status'}
                  aria-live='polite'
                  className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                    status === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {status === 'success' ? <CheckCircle2 size={19} className='mt-0.5 shrink-0' /> : <AlertCircle size={19} className='mt-0.5 shrink-0' />}
                  <p>{statusMessage}</p>
                </div>
              )}

              <form className='space-y-5' onSubmit={handleSubmit}>
                <div className='grid gap-5 sm:grid-cols-2'>
                  <div>
                    <label htmlFor='contact-name' className='mb-2 block text-sm font-medium text-gray-700'>Full name</label>
                    <div className='relative'>
                      <UserRound size={18} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400' />
                      <input
                        id='contact-name'
                        name='name'
                        type='text'
                        autoComplete='name'
                        required
                        disabled={isLoading}
                        value={formData.name}
                        onChange={handleInputChange}
                        placeholder='Your name'
                        className='w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-gray-50'
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor='contact-phone' className='mb-2 block text-sm font-medium text-gray-700'>Phone number</label>
                    <div className='relative'>
                      <Phone size={18} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400' />
                      <input
                        id='contact-phone'
                        name='phone'
                        type='tel'
                        autoComplete='tel'
                        required
                        disabled={isLoading}
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder='Your phone number'
                        className='w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-gray-50'
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor='contact-email' className='mb-2 block text-sm font-medium text-gray-700'>Email address</label>
                  <div className='relative'>
                    <Mail size={18} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400' />
                    <input
                      id='contact-email'
                      name='email'
                      type='email'
                      autoComplete='email'
                      required
                      disabled={isLoading}
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder='you@example.com'
                      className='w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-gray-50'
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor='contact-message' className='mb-2 block text-sm font-medium text-gray-700'>Message</label>
                  <textarea
                    id='contact-message'
                    name='message'
                    required
                    disabled={isLoading}
                    rows={5}
                    value={formData.message}
                    onChange={handleInputChange}
                    placeholder='Write your message here…'
                    className='w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm leading-6 shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-gray-50'
                  />
                </div>

                <button
                  type='submit'
                  disabled={isLoading}
                  className='inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto'
                >
                  {isLoading ? 'Sending…' : 'Send message'}
                  {isLoading ? <span className='h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white' /> : <Send size={16} />}
                </button>
              </form>
            </section>
          </div>

          <p className='mt-5 text-center text-xs text-gray-500'>For urgent medical concerns, contact your healthcare provider directly.</p>
        </div>
      </main>
    </div>
  )
}

export default ContactUs
