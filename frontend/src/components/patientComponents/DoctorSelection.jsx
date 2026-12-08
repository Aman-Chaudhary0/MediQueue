import React, { useEffect, useState, useRef, useCallback } from 'react'
import { CheckCircle2, Clock3, Loader, MapPin, Search, UserRound } from 'lucide-react'
import authService from '../../api/authService'

const DoctorSelection = ({ selectedDoctorId, onSelectDoctor }) => {
  const [allDoctors, setAllDoctors] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const scrollContainerRef = useRef(null)
  const DOCTORS_PER_PAGE = 10

  // Fetch doctors with pagination
  const fetchDoctors = useCallback(async (pageNum = 1) => {
    try {
      const data = await authService.getAllDoctors()
      const doctorList = Array.isArray(data?.doctors) ? data.doctors : []
      
      // Calculate pagination
      const startIndex = (pageNum - 1) * DOCTORS_PER_PAGE
      const endIndex = startIndex + DOCTORS_PER_PAGE
      const paginatedDoctors = doctorList.slice(startIndex, endIndex)
      
      if (pageNum === 1) {
        setAllDoctors(paginatedDoctors)
      } else {
        setAllDoctors(prev => [...prev, ...paginatedDoctors])
      }
      
      // Check if there are more doctors to fetch
      setHasMore(endIndex < doctorList.length)
      setError('')
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load doctors')
    } finally {
      setLoading(false)
      if (pageNum > 1) setIsLoadingMore(false)
    }
  }, [])

  // Initial fetch
  useEffect(() => {
    const timer = setTimeout(() => fetchDoctors(1), 0)
    return () => clearTimeout(timer)
  }, [fetchDoctors])

  // Handle scroll to load more
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current || isLoadingMore || !hasMore) return

    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current
    const scrolledPercentage = (scrollTop + clientHeight) / scrollHeight

    // Load more when user scrolls to 80% or more
    if (scrolledPercentage > 0.8) {
      setPage(prev => prev + 1)
      setIsLoadingMore(true)
      fetchDoctors(page + 1)
    }
  }, [isLoadingMore, hasMore, page, fetchDoctors])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (container) {
      container.addEventListener('scroll', handleScroll)
      return () => container.removeEventListener('scroll', handleScroll)
    }
  }, [handleScroll])

  const filteredDoctors = allDoctors.filter((doctor) => {
    const query = searchTerm.trim().toLowerCase()
    if (!query) return true

    const doctorName = doctor?.user?.name?.toLowerCase() || ''
    const specialization = doctor?.specialization?.toLowerCase() || ''
    const department = doctor?.department?.toLowerCase() || ''
    const hospital = doctor?.hospital?.toLowerCase() || ''

    return (
      doctorName.includes(query) ||
      specialization.includes(query) ||
      department.includes(query) ||
      hospital.includes(query)
    )
  })

// ==========================================================================================================================================================================

  return (
    <section className='glass-card mb-6 rounded-3xl p-4 sm:mb-8 sm:p-6 lg:p-8'>
      <div className='mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between'>
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-600">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[11px]">01</span>
            Choose your doctor
          </div>
          <h2 className='text-xl font-bold tracking-tight text-gray-900 sm:text-2xl'>Find the right care for you</h2>
          <p className="mt-1 text-sm text-gray-500">Search by doctor, speciality, or hospital.</p>
        </div>

        <div className='relative w-full lg:max-w-sm'>
          <label htmlFor="doctor-search" className="sr-only">Search doctors</label>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            id="doctor-search"
            placeholder='Search doctors or speciality'
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className='mt-0 w-full rounded-xl border border-slate-200 bg-white/80 py-3 pl-11 pr-4 text-sm shadow-sm transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100'
          />
        </div>
      </div>

      {loading ? (
        <div role="status" className='flex items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white/70 p-8 text-sm text-gray-600'>
          <Loader className="h-5 w-5 animate-spin text-indigo-600" />
          Loading doctors…
        </div>
      ) : error ? (
        <div role="alert" className='rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700'>
          {error}
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className='rounded-2xl border border-dashed border-indigo-200 bg-white/55 px-5 py-10 text-center'>
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Search size={19} />
          </div>
          <p className="text-sm font-semibold text-gray-800">No doctors found</p>
          <p className="mt-1 text-sm text-gray-500">Try another name, speciality, or hospital.</p>
        </div>
      ) : (
        <div 
          ref={scrollContainerRef}
          className='scrollbar-hide flex max-h-[34rem] flex-col gap-3 overflow-y-auto pr-1'
        >
          {filteredDoctors.map((doctor) => {
            const isBookable = doctor?.status === 'active' && doctor?.isAvailable !== false

            return (
            <div
              key={doctor._id}
              className={`group flex flex-col gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                isBookable ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600' : 'cursor-not-allowed opacity-60'
              } ${
                selectedDoctorId === doctor._id
                  ? 'border-indigo-300 bg-indigo-50/70 ring-2 ring-indigo-100'
                  : 'border-slate-100 bg-white/75 hover:border-indigo-100'
              }`}
              onClick={() => {
                if (isBookable) onSelectDoctor?.(doctor)
              }}
              role='button'
              tabIndex={isBookable ? 0 : -1}
              aria-disabled={!isBookable}
              onKeyDown={(e) => {
                if (isBookable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSelectDoctor?.(doctor)
                }
              }}
            >
              {doctor?.profilePic ? (
                <img
                  src={doctor.profilePic}
                  alt={doctor?.user?.name || 'Doctor'}
                  className='h-20 w-20 shrink-0 self-center rounded-2xl object-cover ring-4 ring-indigo-50 sm:self-auto'
                />
              ) : (
                <div className='flex h-20 w-20 shrink-0 items-center justify-center self-center rounded-2xl bg-indigo-50 text-indigo-500 sm:self-auto'>
                  <UserRound className='h-9 w-9' />
                </div>
              )}

              <div className='min-w-0 flex-1'>
                <div className='flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between'>
                  <div className="min-w-0">
                    <div className='flex items-center justify-center gap-2 sm:justify-start'>
                      <h3 className='truncate text-center text-base font-bold text-gray-900 sm:text-left sm:text-lg'>
                      {doctor?.user?.name || 'Doctor'}
                      </h3>
                      {selectedDoctorId === doctor._id ? (
                        <CheckCircle2 className='h-5 w-5 shrink-0 text-indigo-600' />
                      ) : null}
                    </div>
                    <p className='mt-0.5 text-center text-xs font-medium text-indigo-700 sm:text-left sm:text-sm'>
                      {doctor?.specialization || doctor?.department || 'Specialization not added'}
                    </p>
                  </div>

                  <span className={`mx-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:mx-0 ${
                    isBookable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${isBookable ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    {isBookable ? 'Available' : 'Unavailable'}
                  </span>
                </div>

                <div className='mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-gray-600 sm:justify-start sm:text-sm'>
                  <p className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin size={14} className="shrink-0 text-gray-400" />
                    <span className="truncate">{doctor?.hospital || 'Hospital not added'}</span>
                  </p>
                  <p className="inline-flex items-center gap-1.5">
                    <Clock3 size={14} className="shrink-0 text-gray-400" />
                    {doctor?.experience ? `${doctor.experience} years experience` : 'Experience not added'}
                  </p>
                </div>
              </div>
            </div>
          )})}

          {/* Loading indicator for more doctors */}
          {isLoadingMore && (
            <div role="status" className='flex items-center justify-center gap-2 py-4 text-sm text-gray-500'>
              <Loader className='h-5 w-5 animate-spin text-indigo-600' />
              Loading more doctors…
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default DoctorSelection
