import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'
import { AlertCircle, ArrowRight, Check, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import AuthHeader from '../../components/common/AuthHeader'
import authService from '../../api/authService'
import { useAuth } from '../../context/AuthContext'
import { rules, validateField, validateAll, hasErrors, fieldClass } from '../../utils/validation'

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

  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirm_password: '' })
  const [fieldErrors, setFieldErrors] = useState({ name: '', email: '', password: '', confirm_password: '' })
  const [touched, setTouched] = useState({ name: false, email: false, password: false, confirm_password: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [otpOpen, setOtpOpen] = useState(false)
  const [developmentOtp, setDevelopmentOtp] = useState('')
  const [otpValue, setOtpValue] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpSuccess, setOtpSuccess] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [emailVerified, setEmailVerified] = useState(false)

  if (isAuthenticated) return null

  const getSchema = () => ({
    name: [rules.required('Name'), rules.minLength(2, 'Name')],
    email: [rules.required('Email'), rules.email()],
    password: [rules.required('Password'), rules.strongPassword()],
    confirm_password: [rules.required('Confirm password'), rules.passwordMatch(() => formData.password)],
  })

  const handleChange = (e) => {
    const { id, value } = e.target
    const updated = { ...formData, [id]: value }
    setFormData(updated)
    setError('')
    if (id === 'email' || id === 'name' || id === 'password' || id === 'confirm_password') {
      setEmailVerified(false)
    }
    if (touched[id]) {
      const schema = getSchema()
      setFieldErrors(prev => ({ ...prev, [id]: validateField(value, schema[id]) }))
      // re-validate confirm when password changes
      if (id === 'password' && touched.confirm_password) {
        setFieldErrors(prev => ({
          ...prev,
          confirm_password: validateField(updated.confirm_password, [rules.passwordMatch(() => value)]),
        }))
      }
    }
  }

  const handleBlur = (e) => {
    const { id, value } = e.target
    setTouched(prev => ({ ...prev, [id]: true }))
    const schema = getSchema()
    setFieldErrors(prev => ({ ...prev, [id]: validateField(value, schema[id]) }))
  }

  const handleSendOtp = async (e) => {
    e?.preventDefault?.()
    const schema = getSchema()
    const errors = validateAll(schema, formData)
    setFieldErrors(errors)
    setTouched({ name: true, email: true, password: true, confirm_password: true })
    if (hasErrors(errors)) return

    setLoading(true)
    setError('')
    setSuccess('')
    setDevelopmentOtp('')
    try {
      const response = await authService.registerPatient(formData.name, formData.email, formData.password)
      if (response.success) {
        setSuccess('OTP sent. Enter the OTP below to finish registration.')
        setDevelopmentOtp(import.meta.env.DEV && response.otp ? String(response.otp) : '')
        setPendingEmail(formData.email)
        setOtpValue('')
        setOtpError('')
        setOtpSuccess('')
        setOtpOpen(true)
      } else {
        setError(response.message || 'Could not send OTP. Please try again.')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (otpLoading) return
    setOtpError('')
    if (!otpValue.trim() || !/^\d{4,8}$/.test(otpValue.trim())) {
      setOtpError('Enter a valid 4–8 digit OTP')
      return
    }
    setOtpLoading(true)
    try {
      const response = await authService.verifyOtp(pendingEmail, otpValue.trim())
      if (response.success) {
        login(response.user)
        setEmailVerified(true)
        setOtpSuccess('OTP verified! Redirecting...')
        setTimeout(() => { window.location.href = '/patient/dashboard' }, 600)
      } else {
        setOtpError(response.message || 'Invalid OTP.')
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || 'OTP verification failed.')
    } finally {
      setOtpLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden lg:flex-row">
      <AuthHeader compact />

      <main className="relative flex min-h-screen w-full items-center justify-center px-4 py-8 sm:px-8 lg:w-1/2 lg:px-10 lg:py-12">
        <div className="pointer-events-none absolute -right-24 top-8 h-72 w-72 rounded-full bg-cyan-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-indigo-200/25 blur-3xl" />

        <div className="relative w-full max-w-lg">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <img src={assets.homepage_logo} alt="MediQueue logo" className="h-12 w-12 rounded-2xl shadow-md" />
            <div>
              <h1 className="text-xl font-bold text-gray-900">Medi<span className="text-indigo-600">Queue</span></h1>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">Care, without the wait</p>
            </div>
          </div>

          <section className="glass-card relative overflow-hidden rounded-[1.75rem] p-5 sm:rounded-[2rem] sm:p-8 lg:p-9">
            <div className="pointer-events-none absolute inset-x-12 top-0 h-1 rounded-full bg-linear-to-r from-indigo-500 via-cyan-400 to-pink-400" />
            <div className="relative mb-6">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700">
                <UserRound size={14} /> Patient registration
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-[2.1rem]">Create your account</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">A few details and a quick email check are all you need to get started.</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm leading-5 text-rose-800">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div role="status" aria-live="polite" className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm leading-5 text-emerald-800">
                <Mail size={18} className="mt-0.5 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <form className="space-y-4 sm:space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
              <div>
                <label htmlFor="name" className="mb-2 block text-sm font-semibold text-gray-700">Full name</label>
                <div className="relative">
                  <UserRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    id="name"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={formData.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                    className={`${fieldClass(fieldErrors.name)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                  />
                </div>
                {fieldErrors.name && <p id="name-error" className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-gray-700">Email address</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      id="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                      className={`${fieldClass(fieldErrors.email)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {emailVerified ? <Check size={17} /> : <ShieldCheck size={17} />}
                    {loading ? 'Sending…' : emailVerified ? 'Verified' : 'Send code'}
                  </button>
                </div>
                {fieldErrors.email && <p id="email-error" className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.email}</p>}
                {!fieldErrors.email && <p className="mt-1.5 text-xs text-gray-500">We’ll send a one-time code to verify your email.</p>}
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-semibold text-gray-700">Password</label>
                <div className="relative">
                  <LockKeyhole size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    id="password"
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : 'password-hint'}
                    className={`${fieldClass(fieldErrors.password)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                  />
                </div>
                {fieldErrors.password
                  ? <p id="password-error" className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.password}</p>
                  : <p id="password-hint" className="mt-1.5 text-xs leading-5 text-gray-500">Use 8+ characters with uppercase, lowercase, number, and special character.</p>
                }
              </div>

              <div>
                <label htmlFor="confirm_password" className="mb-2 block text-sm font-semibold text-gray-700">Confirm password</label>
                <div className="relative">
                  <LockKeyhole size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    id="confirm_password"
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={formData.confirm_password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={Boolean(fieldErrors.confirm_password)}
                    aria-describedby={fieldErrors.confirm_password ? 'confirm-password-error' : undefined}
                    className={`${fieldClass(fieldErrors.confirm_password)} mt-0 rounded-xl bg-white/85 py-3.5 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 sm:text-base`}
                  />
                </div>
                {fieldErrors.confirm_password && (
                  <p id="confirm-password-error" className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.confirm_password}</p>
                )}
              </div>

              <button
                type="button"
                disabled={!emailVerified}
                onClick={() => emailVerified && navigate('/patient/dashboard', { replace: true })}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {emailVerified ? 'Continue to your dashboard' : 'Verify your email to continue'}
                <ArrowRight size={17} />
              </button>

              <p className="text-center text-sm text-gray-600">
                Already have an account?{' '}
                <button type="button" onClick={() => navigate('/login')} className="font-semibold text-indigo-700 transition hover:text-indigo-900 hover:underline">
                  Sign in
                </button>
              </p>
            </form>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-indigo-600" />
              <div>
                <p className="text-sm font-semibold text-gray-900">Are you a doctor?</p>
                <p className="mt-1 text-xs leading-5 text-gray-600">Doctor accounts are created by an administrator.</p>
                <button type="button" onClick={() => navigate('/contact-us')} className="mt-2 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline">
                  Contact the admin
                </button>
              </div>
            </div>
          </section>
          <p className="mt-5 text-center text-xs text-gray-500">Your appointments and queue updates, all in one place.</p>
        </div>
      </main>

      {otpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="otp-title">
          <div className="w-full max-w-md rounded-[1.75rem] border border-white/60 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-700">
                  <ShieldCheck size={13} /> Email verification
                </div>
                <h3 id="otp-title" className="text-xl font-bold text-gray-900">Check your inbox</h3>
                <p className="mt-1 text-sm leading-6 text-gray-600">
                  Enter the OTP sent to <span className="font-semibold">{pendingEmail}</span>
                </p>
              </div>
              <button type="button" aria-label="Close verification dialog" onClick={() => { if (!otpLoading) setOtpOpen(false) }} className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">✕</button>
            </div>

            {developmentOtp && (
              <div role="status" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Development test code</p>
                <p className="mt-1 font-mono text-xl font-bold tracking-[0.3em] text-amber-950">{developmentOtp}</p>
              </div>
            )}

            <form className="mt-4 space-y-3" onSubmit={handleVerifyOtp} noValidate>
              {otpError && (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{otpError}</div>
              )}
              {otpSuccess && (
                <div role="status" aria-live="polite" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{otpSuccess}</div>
              )}
              <div>
                <label htmlFor="otp" className="mb-2 block text-sm font-semibold text-gray-700">One-time code</label>
                <input
                  id="otp"
                  value={otpValue}
                  onChange={(e) => { setOtpValue(e.target.value); setOtpError('') }}
                  placeholder="Enter your code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-invalid={Boolean(otpError)}
                  className={`${fieldClass(!!otpError)} mt-0 rounded-xl bg-white py-3.5 px-4 text-sm shadow-sm sm:text-base`}
                />
              </div>
              <button
                type="submit" disabled={otpLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {otpLoading ? 'Verifying…' : 'Verify code'}
              </button>
              <p className="text-center text-xs leading-5 text-gray-500">Didn’t receive a code? Close this window and request another one.</p>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Login
