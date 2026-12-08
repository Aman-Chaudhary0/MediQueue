import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'
import { AlertCircle, ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import AuthHeader from '../../components/common/AuthHeader'
import authService from '../../api/authService'
import { useAuth } from '../../context/AuthContext'
import { rules, validateField, validateAll, hasErrors, fieldClass } from '../../utils/validation'

const SCHEMA = {
  email: [rules.required('Email'), rules.email()],
  password: [rules.required('Password')],
}

const Login = () => {
  const navigate = useNavigate()
  const { isAuthenticated, user, login } = useAuth()

  useEffect(() => {
    if (!isAuthenticated) return
    if (user?.role === 'admin') navigate('/admin/dashboard', { replace: true })
    else if (user?.role === 'doctor') navigate('/doctor/dashboard', { replace: true })
    else if (user?.role === 'patient') navigate('/patient/dashboard', { replace: true })
    else navigate('/', { replace: true })
  }, [isAuthenticated, user, navigate])

  const [formData, setFormData] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' })
  const [touched, setTouched] = useState({ email: false, password: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  if (isAuthenticated) return null

  const handleChange = (e) => {
    const { id, value } = e.target
    setFormData(prev => ({ ...prev, [id]: value }))
    setError('')
    if (touched[id]) {
      setFieldErrors(prev => ({ ...prev, [id]: validateField(value, SCHEMA[id]) }))
    }
  }

  const handleBlur = (e) => {
    const { id, value } = e.target
    setTouched(prev => ({ ...prev, [id]: true }))
    setFieldErrors(prev => ({ ...prev, [id]: validateField(value, SCHEMA[id]) }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateAll(SCHEMA, formData)
    setFieldErrors(errors)
    setTouched({ email: true, password: true })
    if (hasErrors(errors)) return

    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const response = await authService.login(formData.email, formData.password)
      if (response.success || response.message === 'Login successful') {
        setSuccess('Login successful! Redirecting...')
        login(response.user)
        setTimeout(() => {
          if (response.user.role === 'admin') window.location.href = '/admin/dashboard'
          else if (response.user.role === 'doctor') window.location.href = '/doctor/dashboard'
          else window.location.href = '/patient/dashboard'
        }, 1500)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='relative flex min-h-screen flex-col overflow-hidden lg:flex-row'>
      <AuthHeader compact />

      <main className='relative flex min-h-screen w-full items-center justify-center px-4 py-8 sm:px-8 lg:w-1/2 lg:px-10 lg:py-12'>
        <div className='pointer-events-none absolute -right-24 top-8 h-72 w-72 rounded-full bg-cyan-200/25 blur-3xl' />
        <div className='pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-indigo-200/25 blur-3xl' />

        <div className='relative w-full max-w-md'>
          <div className='mb-6 flex items-center justify-center gap-3 lg:hidden'>
            <img src={assets.homepage_logo} alt='MediQueue logo' className='h-12 w-12 rounded-2xl shadow-md' />
            <div>
              <h1 className='text-xl font-bold text-gray-900'>Medi<span className='text-indigo-600'>Queue</span></h1>
              <p className='text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500'>Care, without the wait</p>
            </div>
          </div>

          <section className='glass-card relative overflow-hidden rounded-[1.75rem] p-5 sm:rounded-[2rem] sm:p-8 lg:p-9'>
            <div className='pointer-events-none absolute inset-x-12 top-0 h-1 rounded-full bg-linear-to-r from-indigo-500 via-cyan-400 to-pink-400' />
            <div className='relative mb-7'>
              <div className='mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700'>
                <LockKeyhole size={14} /> Secure sign in
              </div>
              <h2 className='text-3xl font-bold tracking-tight text-gray-900 sm:text-[2.1rem]'>Welcome back</h2>
              <p className='mt-2 text-sm leading-6 text-gray-600'>Sign in to manage your appointments and stay up to date.</p>
            </div>

            {error && (
              <div role='alert' className='mb-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm leading-5 text-rose-800'>
                <AlertCircle size={18} className='mt-0.5 shrink-0' />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div role='status' aria-live='polite' className='mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm leading-5 text-emerald-800'>
                <Mail size={18} className='mt-0.5 shrink-0' />
                <span>{success}</span>
              </div>
            )}

            <form className='space-y-5' onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor='email' className='mb-2 block text-sm font-semibold text-gray-700'>Email address</label>
                <div className='relative'>
                  <Mail size={18} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400' />
                  <input
                    type='email'
                    id='email'
                    autoComplete='email'
                    placeholder='you@example.com'
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    className={`${fieldClass(fieldErrors.email)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                  />
                </div>
                {fieldErrors.email && <p id='email-error' className='mt-1.5 text-xs font-medium text-rose-600'>{fieldErrors.email}</p>}
              </div>

              <div>
                <label htmlFor='password' className='mb-2 block text-sm font-semibold text-gray-700'>Password</label>
                <div className='relative'>
                  <LockKeyhole size={18} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400' />
                  <input
                    type='password'
                    id='password'
                    autoComplete='current-password'
                    placeholder='Enter your password'
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    className={`${fieldClass(fieldErrors.password)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                  />
                </div>
                {fieldErrors.password && <p id='password-error' className='mt-1.5 text-xs font-medium text-rose-600'>{fieldErrors.password}</p>}
              </div>

              <div className='flex justify-end'>
                <button
                  type='button'
                  onClick={() => navigate('/forgot-password')}
                  className='text-sm font-semibold text-indigo-700 transition hover:text-indigo-900 hover:underline'
                >
                  Forgot password?
                </button>
              </div>

              <button
                type='submit'
                disabled={loading}
                className='inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60'
              >
                {loading ? 'Logging in…' : 'Sign in'}
                {!loading && <ArrowRight size={17} />}
              </button>
            </form>

            <div className='my-6 flex items-center gap-3' aria-hidden='true'>
              <span className='h-px flex-1 bg-indigo-100' />
              <span className='text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400'>New to MediQueue?</span>
              <span className='h-px flex-1 bg-indigo-100' />
            </div>

            <p className='text-center text-sm text-gray-600'>
              Create an account{' '}
              <button type='button' onClick={() => navigate('/register')} className='font-semibold text-indigo-700 transition hover:text-indigo-900 hover:underline'>
                Register here
              </button>
            </p>
          </section>
          <p className='mt-5 text-center text-xs text-gray-500'>Your appointments and queue updates, all in one place.</p>
        </div>
      </main>
    </div>
  )
}

export default Login
