import { Bell } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { fetchWithAuth } from '../../api/fetchWithAuth'

const PatientNav = () => {
  const navigate = useNavigate()
  const { isAuthenticated, loading: authLoading } = useAuth()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [fullName, setFullName] = useState('')
  const [profilePic, setProfilePic] = useState('https://via.placeholder.com/100')
  const isLoading = authLoading || (isAuthenticated && loading)
  const displayError = !authLoading && !isAuthenticated
    ? 'Please login again to load patient data.'
    : error

  useEffect(() => {
    if (authLoading || !isAuthenticated) return

    const fetchMyPatient = async () => {
      try {
        setLoading(true)
        setError('')

        const data = await fetchWithAuth('/api/patient/me', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        const patient = data?.patient
        setFullName(patient?.user?.name || '')
        setProfilePic(patient?.profilepic || 'https://via.placeholder.com/100')
      } catch (e) {
        setError(e?.message || 'Failed to load patient data')
      } finally {
        setLoading(false)
      }
    }

    fetchMyPatient()
  }, [isAuthenticated, authLoading])



// ==========================================================================================================================================================================

  return (
    <div className='mb-6 flex flex-col gap-4 rounded-3xl border border-white/60 bg-white/70 p-4 shadow-lg backdrop-blur-xl sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-6'>
      <div>
        <div className='mb-2 inline-flex items-center gap-2 rounded-full bg-cyan-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-cyan-700'>
          <Bell size={12} /> Patient dashboard
        </div>
        <h1 className='text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl lg:text-4xl'>
          {isLoading ? 'Welcome back...' : `Welcome back, ${fullName || 'Patient'}!`}
        </h1>
        <p className='mt-1 text-sm text-gray-600'>Here's what's happening with your health appointments.</p>
        {displayError ? <p className='text-xs text-red-600 mt-1'>{displayError}</p> : null}
      </div>

      <div className='flex items-center justify-between gap-3 sm:justify-start'>

        {/* Profile Tab */}
        <div
          onClick={() => navigate('/patient/profile')}
          className='flex min-w-0 items-center gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-2.5 cursor-pointer shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'
          role='button'
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') navigate('/patient/profile')
          }}
        >
          <img src={profilePic} alt='profile' className='h-12 w-12 rounded-2xl object-cover ring-2 ring-cyan-100' />

          <div className='min-w-0'>
            <h3 className='truncate text-sm font-semibold text-gray-900'>
              {loading ? '...' : fullName || 'Patient'}
            </h3>
            <p className='text-xs font-medium text-gray-500'>Patient</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PatientNav
