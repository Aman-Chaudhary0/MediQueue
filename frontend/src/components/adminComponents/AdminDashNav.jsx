import { LogOut } from 'lucide-react'
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'
import authService from '../../api/authService'
import { useAuth } from '../../context/AuthContext'

const AdminDashNav = () => {
  const navigate = useNavigate()
  const { logout, user } = useAuth()
  const adminName = user?.name || 'Admin'
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogoutClick = () => {
    setIsLogoutModalOpen(true)
    setConfirmLogout(false)
  }

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true)
      await authService.logout()
      logout()
      navigate('/login')
    } catch (err) {
      console.error('Logout failed:', err)
      logout()
      navigate('/login')
    } finally {
      setIsLoggingOut(false)
    }
  }

  const handleCloseModal = () => {
    setIsLogoutModalOpen(false)
    setConfirmLogout(false)
  }

// ==========================================================================================================================================================================

  return (
    <>
    <nav className="w-full rounded-3xl border border-white/60 bg-white/75 p-4 shadow-lg backdrop-blur-xl sm:p-6">

          <div className='flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between'>

          {/* Left Section */}
          <div className='flex flex-col gap-4'>
            <div>
              <div className='mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-indigo-700'>Admin panel</div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                            Admin Dashboard
                        </h1>
              <p className="mt-1 text-sm text-gray-600">
                            Welcome back, {adminName}. Here's what's happening today.
                        </p>
                    </div>



            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate('/admin/manage-doctors')}
                className="w-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:scale-[1.01] sm:w-auto"
                        >
                            Manage Doctors
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate('/admin/analytics')}
                className="w-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-200 transition hover:scale-[1.01] sm:w-auto"
                        >
                            Analytics
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate('/change-password')}
                className="w-full rounded-full border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 sm:w-auto"
                        >
                            Change Password
                        </button>
                    </div>
                </div>

                {/* Right Section */}
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">

                 

                    <div className="flex items-center justify-between gap-3 sm:justify-start">

                        {/* Profile Tab */}
                        <div
                          className="flex min-w-0 items-center gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-2.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                        >

                            <img
                                src={assets.adminProfile}
                                alt="profile"
                                className="h-12 w-12 rounded-2xl object-cover ring-2 ring-indigo-100"
                            />

                            <div className="min-w-0">
                                <h3 className="truncate text-sm font-semibold text-gray-900">
                                    {adminName}
                                </h3>
                                <p className="text-xs font-medium text-gray-500">
                                    Admin
                                </p>
                            </div>
                        </div>

                        {/* Logout Button */}
                        <button
                          type="button"
                          onClick={handleLogoutClick}
                          className="flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-200 transition hover:scale-[1.01]"
                          title="Logout"
                        >
                          <LogOut size={18} />
                          <span className="text-xs font-medium">Logout</span>
                        </button>
                    </div>

                </div>
                </div>
            </nav>

            {/* Logout Confirmation Modal */}
            {isLogoutModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
                <div className="w-full max-w-sm rounded-3xl border border-white/60 bg-white p-6 shadow-2xl">
                  <h2 className="mb-2 text-lg font-semibold text-gray-900">Confirm Logout</h2>
                  <p className="mb-6 text-sm text-gray-600">
                    {!confirmLogout
                      ? 'Are you sure you want to logout?'
                      : 'Click confirm again to logout.'}
                  </p>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      disabled={isLoggingOut}
                      className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    {!confirmLogout ? (
                      <button
                        type="button"
                        onClick={() => setConfirmLogout(true)}
                        className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:scale-[1.01]"
                      >
                        Yes, I'm sure
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConfirmLogout}
                        disabled={isLoggingOut}
                        className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:scale-[1.01] disabled:opacity-50"
                      >
                        {isLoggingOut ? 'Logging out...' : 'Confirm Logout'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            </>
  )
}

export default AdminDashNav
