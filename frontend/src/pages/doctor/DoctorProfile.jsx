import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { AlertTriangle, ArrowLeft, Camera, CheckCircle2, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react'
import { fetchWithAuth } from '../../api/fetchWithAuth'
import authService from '../../api/authService'

const DoctorProfile = () => {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [doctorId, setDoctorId] = useState('')
  const [doctorName, setDoctorName] = useState('')
  const [mobileNo, setMobileNo] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [department, setDepartment] = useState('')
  const [experience, setExperience] = useState('')
  const [consultationFee, setConsultationFee] = useState('')
  const [hospital, setHospital] = useState('')
  const [profilePic, setProfilePic] = useState('')
  const [bio, setBio] = useState('')
  const [status, setStatus] = useState('active')

  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [showLogoutModal, setShowLogoutModal] = useState(false)

  const openFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  useEffect(() => {
    if (authLoading || !isAuthenticated) return

    const fetchMyDoctor = async () => {
      try {
        setLoading(true)
        setError('')
        setSaveError('')
        setSaveSuccess('')

        const data = await fetchWithAuth('/api/doctor/me', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        const doctor = data?.doctor

        setDoctorId(doctor?._id || '')
        setDoctorName(doctor?.user?.name || '')
        setMobileNo(doctor?.mobileNo || '')
        setSpecialization(doctor?.specialization || '')
        setDepartment(doctor?.department || '')
        setExperience(String(doctor?.experience ?? ''))
        setConsultationFee(String(doctor?.consultationFee ?? ''))
        setHospital(doctor?.hospital || '')
        setProfilePic(doctor?.profilePic || '')
        setBio(doctor?.bio || '')
        setStatus(doctor?.status || 'active')
      } catch (e) {
        setError(e?.message || 'Failed to load doctor profile')
      } finally {
        setLoading(false)
      }
    }

    fetchMyDoctor()
  }, [isAuthenticated, authLoading])

  useEffect(() => {
    return () => {
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl)
    }
  }, [uploadPreviewUrl])

  const onChooseFile = (e) => {
    const file = e.target.files?.[0]
    setSaveError('')
    setSaveSuccess('')

    if (!file) {
      setSelectedFile(null)
      setUploadPreviewUrl('')
      return
    }

    // optional guardrails
    const isImage = file.type.startsWith('image/')
    if (!isImage) {
      setSelectedFile(null)
      setUploadPreviewUrl('')
      setSaveError('Please select an image file (JPG/PNG).')
      return
    }

    // 2MB limit
    const maxBytes = 2 * 1024 * 1024
    if (file.size > maxBytes) {
      setSelectedFile(null)
      setUploadPreviewUrl('')
      setSaveError('Image should be up to 2MB.')
      return
    }

    if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl)

    setSelectedFile(file)
    setUploadPreviewUrl(URL.createObjectURL(file))

    // allow picking the exact same file again later
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const onSave = async () => {
    try {
      setSaving(true)
      setSaveError('')
      setSaveSuccess('')

      if (!doctorId) throw new Error('Doctor id not found. Please refresh and try again.')

      const formData = new FormData()
      formData.append('specialization', specialization?.trim())
      formData.append('department', department?.trim())
      formData.append('experience', experience === '' ? undefined : Number(experience))
      formData.append('mobileNo', mobileNo?.trim())
      formData.append('consultationFee', consultationFee === '' ? undefined : Number(consultationFee))
      formData.append('hospital', hospital?.trim())
      formData.append('bio', bio ?? '')
      formData.append('status', status)

      // Upload profile pic if a file is selected
      if (selectedFile) {
        formData.append('profilepic', selectedFile)
      }

      const data = await fetchWithAuth('/api/doctor/me', {
        method: 'PUT',
        headers: {},
        body: formData,
      })

      const updated = data?.doctor
      setSpecialization(updated?.specialization || specialization)
      setDepartment(updated?.department || department)
      setExperience(String(updated?.experience ?? experience))
      setMobileNo(updated?.mobileNo || mobileNo)
      setConsultationFee(String(updated?.consultationFee ?? consultationFee))
      setHospital(updated?.hospital || hospital)
      setBio(updated?.bio || bio)
      setStatus(updated?.status || status)
      setProfilePic(updated?.profilePic || profilePic)

      setSaveSuccess('Profile updated successfully.')
      setSelectedFile(null)
      setUploadPreviewUrl('')
    } catch (e) {
      setSaveError(e?.message || 'Failed to update doctor profile')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true)
      await authService.logout()
      logout()
      setShowLogoutModal(false)
      navigate('/')
    } catch (err) {
      setLogoutError(err?.response?.data?.message || err?.message || 'Logout failed. Please try again.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  const statusLabel = status === 'on-leave' ? 'On leave' : status.charAt(0).toUpperCase() + status.slice(1)
  const inputClass = 'mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <button
          type="button"
          onClick={() => navigate('/doctor/dashboard')}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          <ArrowLeft size={16} />
          Doctor dashboard
        </button>

        <header className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-8">
          <div aria-hidden="true" className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-cyan-300/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">Account settings</p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Doctor profile</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">
                Keep your professional details and clinic information up to date.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-semibold text-indigo-50">
              <ShieldCheck size={16} />
              {statusLabel}
            </div>
          </div>
        </header>

        {loading && (
          <div role="status" className="mb-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            Loading your profile…
          </div>
        )}
        {error && <div role="alert" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
        {saveError && <div role="alert" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{saveError}</div>}
        {saveSuccess && (
          <div role="status" className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
            <CheckCircle2 size={18} />
            {saveSuccess}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <h2 className="font-bold text-slate-950">Professional information</h2>
              <p className="mt-1 text-sm text-slate-500">This information is shown to patients when they book.</p>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()
                onSave()
              }}
              noValidate
            >
              <div className="p-5 sm:p-6">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onChooseFile}
                />

                <div className="mb-6 flex flex-col gap-4 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    disabled={loading || saving}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-indigo-100 text-2xl font-bold text-indigo-700 ring-1 ring-slate-200 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:cursor-not-allowed"
                    aria-label="Choose a profile photo"
                  >
                    {uploadPreviewUrl || profilePic
                      ? <img src={uploadPreviewUrl || profilePic} alt="" className="h-full w-full object-cover" />
                      : doctorName.trim().charAt(0).toUpperCase() || <UserRound size={28} className="mx-auto" />}
                    <span className="absolute inset-x-0 bottom-0 flex justify-center bg-slate-950/55 py-1 text-white">
                      <Camera size={14} />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">Profile photo</p>
                    <p className="mt-1 text-sm text-slate-500">Use a clear, professional photo. JPG or PNG, up to 2MB.</p>
                    {selectedFile && <p className="mt-1 truncate text-xs font-medium text-indigo-700">Selected: {selectedFile.name}</p>}
                    <button
                      type="button"
                      onClick={openFilePicker}
                      disabled={loading || saving}
                      className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Camera size={15} />
                      Change photo
                    </button>
                  </div>
                </div>

                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="doctor-name" className="text-sm font-semibold text-slate-700">Full name</label>
                    <input id="doctor-name" value={doctorName} disabled className={inputClass} />
                    <p className="mt-1 text-xs text-slate-400">Contact support to change your account name.</p>
                  </div>

                  <div>
                    <label htmlFor="doctor-mobile" className="text-sm font-semibold text-slate-700">Mobile number</label>
                    <input id="doctor-mobile" type="tel" value={mobileNo} onChange={(event) => setMobileNo(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="Add a contact number" />
                  </div>

                  <div>
                    <label htmlFor="doctor-specialization" className="text-sm font-semibold text-slate-700">Specialization</label>
                    <input id="doctor-specialization" value={specialization} onChange={(event) => setSpecialization(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="e.g. Cardiology" />
                  </div>

                  <div>
                    <label htmlFor="doctor-department" className="text-sm font-semibold text-slate-700">Department</label>
                    <input id="doctor-department" value={department} onChange={(event) => setDepartment(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="e.g. Outpatient care" />
                  </div>

                  <div>
                    <label htmlFor="doctor-experience" className="text-sm font-semibold text-slate-700">Experience (years)</label>
                    <input id="doctor-experience" type="number" min="0" value={experience} onChange={(event) => setExperience(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="Years of experience" />
                  </div>

                  <div>
                    <label htmlFor="doctor-fee" className="text-sm font-semibold text-slate-700">Consultation fee</label>
                    <input id="doctor-fee" type="number" min="0" step="1" value={consultationFee} onChange={(event) => setConsultationFee(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="0" />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="doctor-hospital" className="text-sm font-semibold text-slate-700">Clinic or hospital</label>
                    <input id="doctor-hospital" value={hospital} onChange={(event) => setHospital(event.target.value)} disabled={loading || saving} className={inputClass} placeholder="Enter your clinic or hospital name" />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="doctor-bio" className="text-sm font-semibold text-slate-700">Professional bio</label>
                    <textarea id="doctor-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={4} disabled={loading || saving} className={`${inputClass} h-auto resize-y py-3`} placeholder="Share a brief introduction and areas of expertise." />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="doctor-status" className="text-sm font-semibold text-slate-700">Availability status</label>
                    <select id="doctor-status" value={status} onChange={(event) => setStatus(event.target.value)} disabled={loading || saving} className={inputClass}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="on-leave">On leave</option>
                    </select>
                    <p className="mt-1 text-xs text-slate-400">This status may affect whether patients can book appointments.</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-xs text-slate-500">Remember to save after making changes.</p>
                <button
                  type="submit"
                  disabled={saving || loading || Boolean(error)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={16} />
                  {saving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          </section>

          <aside className="space-y-4">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShieldCheck size={20} />
              </div>
              <h2 className="mt-4 font-bold text-slate-950">Account security</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">Keep your password secure and sign out when you’re finished.</p>
              <button
                type="button"
                onClick={() => navigate('/change-password')}
                className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Change password
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutError('')
                  setShowLogoutModal(true)
                }}
                disabled={isLoggingOut}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={16} />
                Log out
              </button>
            </section>

            <section className="rounded-3xl border border-sky-100 bg-sky-50/70 p-5">
              <p className="text-sm font-semibold text-sky-950">Profile visibility</p>
              <p className="mt-1 text-sm leading-6 text-sky-900/75">
                Your specialization, clinic details, and bio help patients find the right care.
              </p>
            </section>
          </aside>
        </div>
      </div>

      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="logout-title">
          <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle size={20} />
              </span>
              <div>
                <h2 id="logout-title" className="font-bold text-slate-950">Log out of your account?</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">You’ll need to sign in again to access your doctor dashboard.</p>
              </div>
            </div>
            {logoutError && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{logoutError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                disabled={isLoggingOut}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Stay signed in
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={16} />
                {isLoggingOut ? "Logging out…" : "Log out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default DoctorProfile
