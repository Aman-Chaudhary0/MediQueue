import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'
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

  if (isAuthenticated) return null

  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirm_password: '' })
  const [fieldErrors, setFieldErrors] = useState({ name: '', email: '', password: '', confirm_password: '' })
  const [touched, setTouched] = useState({ name: false, email: false, password: false, confirm_password: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [otpOpen, setOtpOpen] = useState(false)
  const [otpValue, setOtpValue] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpSuccess, setOtpSuccess] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [emailVerified, setEmailVerified] = useState(false)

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
    try {
      const response = await authService.registerPatient(formData.name, formData.email, formData.password)
      if (response.success) {
        setSuccess('OTP sent. Enter the OTP below to finish registration.')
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
        login(response.user, response.accessToken)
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
    <div className="flex min-h-screen flex-col lg:flex-row">
      <AuthHeader />

      <div className="flex w-full items-center justify-center px-4 py-10 sm:px-6 lg:w-1/2 lg:py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center lg:hidden">
            <img src={assets.homepage_logo} alt="logo" className="mx-auto mb-3 h-12 w-12 rounded-2xl shadow-md" />
            <h1 className="text-2xl font-semibold text-gray-900">Medi<span className="text-indigo-600">Queue</span></h1>
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-gray-500">Your health, our priority</p>
          </div>

          <div className="glass-card rounded-4xl p-6 sm:p-8">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex items-center rounded-full bg-indigo-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-indigo-700">Register</div>
              <h2 className="text-3xl font-bold tracking-tight text-gray-900">Create Account</h2>
              <p className="mt-2 text-sm text-gray-600">Join MediQueue and start managing appointments.</p>
            </div>
    

            {error && (
              <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
            )}
            {success && (
              <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>
            )}

            <form className="space-y-4 sm:space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
              <div>
                <label htmlFor="name" className="block text-xs sm:text-sm font-medium text-gray-700">Full Name</label>
                <input
                  type="text" id="name" placeholder="Enter your full name"
                  value={formData.name} onChange={handleChange} onBlur={handleBlur}
                  className={`${fieldClass(fieldErrors.name)} mt-1 p-3 text-sm sm:text-base`}
                />
                {fieldErrors.name && <p className="mt-1 text-xs text-red-500">{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="email" className="block text-xs sm:text-sm font-medium text-gray-700">Email Address</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="email" id="email" placeholder="Enter your email"
                    value={formData.email} onChange={handleChange} onBlur={handleBlur}
                    className={`${fieldClass(fieldErrors.email)} flex-1 p-3 text-sm sm:text-base`}
                  />
                  <button
                    type="button" onClick={handleSendOtp}
                    disabled={loading}
                    className="shrink-0 rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? 'Sending...' : emailVerified ? 'Verified ✓' : 'Verify'}
                  </button>
                </div>
                {fieldErrors.email && <p className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>}
              </div>

              <div>
                <label htmlFor="password" className="block text-xs sm:text-sm font-medium text-gray-700">Password</label>
                <input
                  type="password" id="password" placeholder="Enter your password"
                  value={formData.password} onChange={handleChange} onBlur={handleBlur}
                  className={`${fieldClass(fieldErrors.password)} mt-1 p-3 text-sm sm:text-base`}
                />
                {fieldErrors.password
                  ? <p className="mt-1 text-xs text-red-500">{fieldErrors.password}</p>
                  : <p className="mt-1 text-xs text-gray-500">Use 8+ characters with uppercase, lowercase, number, and special character.</p>
                }
              </div>

              <div>
                <label htmlFor="confirm_password" className="block text-xs sm:text-sm font-medium text-gray-700">Confirm Password</label>
                <input
                  type="password" id="confirm_password" placeholder="Confirm your password"
                  value={formData.confirm_password} onChange={handleChange} onBlur={handleBlur}
                  className={`${fieldClass(fieldErrors.confirm_password)} mt-1 p-3 text-sm sm:text-base`}
                />
                {fieldErrors.confirm_password && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.confirm_password}</p>
                )}
              </div>


              <button
                type="button"
                disabled={!emailVerified}
                onClick={() => emailVerified && navigate('/patient/dashboard', { replace: true })}
                className="w-full rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {emailVerified ? 'Registered ✓' : 'Register (verify email first)'}
              </button>

              <p className="text-center text-xs sm:text-sm text-gray-600">
                Already have an account?{' '}
                <button type="button" onClick={() => navigate('/login')} className="font-semibold text-indigo-700 hover:text-indigo-800">
                  Login here
                </button>
              </p>
            </form>
          </div>

          <div className="mt-4 rounded-3xl border border-white/60 bg-white/75 p-6 text-center shadow-lg backdrop-blur-xl sm:mt-6 sm:p-8">
            <p className="mb-3 text-sm font-semibold text-gray-900">Are you a Doctor?</p>
            <p className="mb-4 text-sm text-gray-600">Contact an administrator to create your account.</p>
            <button
              type="button" onClick={() => navigate('/contact-us')}
              className="w-full rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-800 shadow-sm hover:bg-gray-50"
            >
              Contact Admin
            </button>
          </div>
        </div>
      </div>

      {otpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Verify OTP</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Enter the OTP sent to <span className="font-semibold">{pendingEmail}</span>
                </p>
              </div>
              <button type="button" onClick={() => { if (!otpLoading) setOtpOpen(false) }} className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">✕</button>
            </div>

            <form className="mt-4 space-y-3" onSubmit={handleVerifyOtp} noValidate>
              {otpError && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{otpError}</div>
              )}
              {otpSuccess && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{otpSuccess}</div>
              )}
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700">OTP</label>
                <input
                  value={otpValue}
                  onChange={(e) => { setOtpValue(e.target.value); setOtpError('') }}
                  placeholder="Enter 6-digit OTP"
                  inputMode="numeric"
                  className={`${fieldClass(!!otpError)} mt-1 p-3 text-sm sm:text-base`}
                />
              </div>
              <button
                type="submit" disabled={otpLoading}
                className="w-full rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {otpLoading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <p className="text-center text-xs text-gray-500">Didn't receive OTP? Click Verify again to resend.</p>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Login
