import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'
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

  if (isAuthenticated) return null

  const [formData, setFormData] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' })
  const [touched, setTouched] = useState({ email: false, password: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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
        login(response.user, response.accessToken, response.refreshToken)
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
    <div className="flex min-h-screen flex-col lg:flex-row">
      <AuthHeader />

      <div className="flex w-full items-center justify-center px-4 py-10 sm:px-6 lg:w-1/2 lg:py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center lg:hidden">
            <img src={assets.homepage_logo} alt="logo" className="mx-auto mb-3 h-12 w-12 rounded-2xl shadow-md" />
            <h1 className="text-2xl font-semibold text-gray-900">Medi<span className="text-indigo-600">Queue</span></h1>
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-gray-500">Your health, our priority</p>
          </div>

          <div className="glass-card rounded-[2rem] p-6 sm:p-8">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex items-center rounded-full bg-indigo-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-indigo-700">Sign in</div>
              <h2 className="text-3xl font-bold tracking-tight text-gray-900">Welcome back!</h2>
              <p className="mt-2 text-sm text-gray-600">Login to continue to your account.</p>
            </div>

            {error && (
              <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {success}
              </div>
            )}

            <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="email" className="block text-xs sm:text-sm font-medium text-gray-700">
                  Email Address
                </label>
                <input
                  type="email"
                  id="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`${fieldClass(fieldErrors.email)} mt-1 p-3 text-sm sm:text-base`}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="block text-xs sm:text-sm font-medium text-gray-700">
                  Password
                </label>
                <input
                  type="password"
                  id="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`${fieldClass(fieldErrors.password)} mt-1 p-3 text-sm sm:text-base`}
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.password}</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/forgot-password')}
                  className="text-xs sm:text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                >
                  Forgot Password?
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {loading ? 'Logging in...' : 'Login'}
                </button>
              </div>
            </form>

            <p className="mt-5 text-center text-xs sm:text-sm text-gray-600">
              Don't have an account?{' '}
              <button onClick={() => navigate('/register')} className="font-semibold text-indigo-700 hover:text-indigo-800">
                Register here
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
