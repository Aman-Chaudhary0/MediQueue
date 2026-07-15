import { Bell } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { fetchWithAuth } from '../../api/fetchWithAuth'

const DoctorNav = () => {
  const navigate = useNavigate()
  const { isAuthenticated, loading: authLoading } = useAuth()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [doctorName, setDoctorName] = useState('')
  const [profilePic, setProfilePic] = useState('https://via.placeholder.com/100')

  useEffect(() => {
    if (authLoading) return
    if (!isAuthenticated) {
      setLoading(false)
      setError('Please login again to load doctor profile.')
      return
    }

    const fetchMyDoctor = async () => {
      try {
        setLoading(true)
        setError('')

        // fetching api
        const data = await fetchWithAuth('/api/doctor/me', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        const doctor = data?.doctor

        setDoctorName(doctor?.user?.name || '')
        setProfilePic(doctor?.profilePic || 'https://via.placeholder.com/100')
      } catch (e) {
        setError(e?.message || 'Failed to load doctor profile')
      } finally {
        setLoading(false)
      }
    }

    fetchMyDoctor()
  }, [isAuthenticated, authLoading])


// ==========================================================================================================================================================================

  return (
    <div className='mb-6 flex flex-col gap-4 rounded-3xl border border-white/60 bg-white/70 p-4 shadow-lg backdrop-blur-xl sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-6'>
      <div>
        <div className='mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-indigo-700'>
          <Bell size={12} /> Doctor dashboard
        </div>
        <h1 className='text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl lg:text-4xl'>
          {loading ? 'Welcome back, Doctor!' : `Welcome back, ${doctorName || 'Doctor'}!`}
        </h1>
        <p className='mt-1 text-sm text-gray-600'>Here's what's happening with your health appointments.</p>
        {error ? <p className='text-xs text-red-600 mt-1'>{error}</p> : null}
      </div>

      <div className='flex items-center justify-between gap-3 sm:justify-start'>

        <div
          onClick={() => navigate('/doctor/profile')}
          className='flex min-w-0 items-center gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-2.5 cursor-pointer shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'
          role='button'
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') navigate('/doctor/profile')
          }}
        >
          <img src={profilePic} alt='profile' className='h-12 w-12 rounded-2xl object-cover ring-2 ring-indigo-100' />

          <div className='min-w-0'>
            <h3 className='truncate text-sm font-semibold text-gray-900'>
              {loading ? '...' : doctorName || 'Doctor'}
            </h3>
            <p className='text-xs font-medium text-gray-500'>Doctor</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DoctorNav
