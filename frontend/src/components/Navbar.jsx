import React, { useState } from 'react'
import { assets } from '../assets/assets'
import { Menu, X, LogOut, AlertTriangle, ChevronRight, HeartPulse } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import authService from '../api/authService'

// 3 sections - logo, list of pages, login/signup and responsive hamburger menu for mobile 
const Navbar = () => {
    const [isOpen, setIsOpen] = useState(false)
    const [showLogoutModal, setShowLogoutModal] = useState(false)
    const [isLoggingOut, setIsLoggingOut] = useState(false)
    const navigate = useNavigate()
    const { isAuthenticated, logout } = useAuth()

    const toggleMenu = () => {
        setIsOpen(!isOpen)
    }

    const handleLogout = async () => {
        try {
            setIsLoggingOut(true)
            await authService.logout()
            logout()
            setShowLogoutModal(false)
            setIsOpen(false)
            navigate('/')
        } catch (err) {
            console.error('Logout failed:', err)
            alert('Logout failed. Please try again.')
        } finally {
            setIsLoggingOut(false)
        }
    }


// ==========================================================================================================================================================================

    return (
        <header className='sticky top-0 z-40 w-full border-b border-white/40 bg-white/75 backdrop-blur-xl'>
            <div className='mq-page-shell'>
            <div className='flex h-18 items-center justify-between gap-4 py-3'>
                <button onClick={() => navigate('/')} className='flex items-center gap-3 text-left group' aria-label='Go to home'>
                    <img className='h-11 w-11 rounded-2xl shadow-md' src={assets.homepage_logo} alt="Logo" />
                    <div className='leading-tight'>
                        <div className='text-lg sm:text-xl font-bold text-gray-900'>Medi<span className='text-indigo-600'>Queue</span></div>
                        <div className='flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-gray-500 group-hover:text-indigo-600 transition-colors'>
                            <HeartPulse size={12} /> Queue made elegant
                        </div>
                    </div>
                </button>

                {/* Desktop Menu */}
                <ul className='hidden lg:flex items-center gap-6 rounded-full border border-white/70 bg-white/70 px-5 py-3 shadow-sm backdrop-blur'>
                    <li
                        onClick={() => navigate('/')}
                        className='text-sm font-medium text-gray-600 hover:text-indigo-700 cursor-pointer transition-colors'
                    >
                        Home
                    </li>
                    <li className='text-sm font-medium text-gray-600 hover:text-indigo-700 cursor-pointer transition-colors'>How it Works</li>
                    <li className='text-sm font-medium text-gray-600 hover:text-indigo-700 cursor-pointer transition-colors'>Features</li>
                    <li
                        onClick={() => navigate('/contact-us')}
                        className='text-sm font-medium text-gray-600 hover:text-indigo-700 cursor-pointer transition-colors'
                    >
                        Contact Us
                    </li>
                </ul>

                {/* Desktop Buttons */}
                <div className='hidden lg:flex items-center gap-3'>
                    {isAuthenticated ? (
                        <>
                            <button
                                onClick={() => navigate('/')}
                                className='rounded-full border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50'
                            >
                                Home
                            </button>
                            <button
                                onClick={() => setShowLogoutModal(true)}
                                className='flex items-center gap-2 rounded-full bg-linear-to-r from-rose-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-rose-200 hover:scale-[1.01]'
                            >
                                <LogOut size={16} />
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={() => navigate('/login')}
                                className='rounded-full border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50'
                            >
                                Login
                            </button>
                            <button
                                onClick={() => navigate('/register')}
                                className='flex items-center gap-2 rounded-full bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-200 hover:scale-[1.01]'
                            >
                                Sign Up
                                <ChevronRight size={16} />
                            </button>
                        </>
                    )}
                </div>

                {/* Mobile Menu Toggle */}
                <button onClick={toggleMenu} className='lg:hidden rounded-full border border-white/70 bg-white/80 p-2.5 shadow-sm backdrop-blur' aria-label='Toggle menu'>
                    {isOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>
            </div>

            {/* Mobile Menu */}
            {isOpen && (
                <div className='lg:hidden border-t border-white/60 bg-white/90 backdrop-blur-xl'>
                    <div className='mq-page-shell py-4'>
                    <ul className='flex flex-col rounded-2xl border border-gray-100 bg-white p-3 shadow-sm'>
                        <li
                            onClick={() => navigate('/')}
                            className='rounded-xl px-3 py-3 text-sm font-medium text-gray-700 transition hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer'
                        >
                            Home
                        </li>
                        <li className='rounded-xl px-3 py-3 text-sm font-medium text-gray-700 transition hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer'>How it Works</li>
                        <li className='rounded-xl px-3 py-3 text-sm font-medium text-gray-700 transition hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer'>Features</li>
                        <li
                            onClick={() => navigate('/contact-us')}
                            className='rounded-xl px-3 py-3 text-sm font-medium text-gray-700 transition hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer'
                        >
                            Contact Us
                        </li>
                    </ul>

                    <div className='mt-3 flex flex-col gap-2 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm'>
                        {isAuthenticated ? (
                            <>
                                <button
                                    onClick={() => navigate('/')}
                                    className='w-full rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50'
                                >
                                    Home
                                </button>
                                <button
                                    onClick={() => setShowLogoutModal(true)}
                                    className='flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-rose-500 to-pink-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-200'
                                >
                                    <LogOut size={16} />
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={() => navigate('/login')}
                                    className='w-full rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50'
                                >
                                    Login
                                </button>
                                <button
                                    onClick={() => navigate('/register')}
                                    className='w-full rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200'
                                >
                                    Sign Up
                                </button>
                            </>
                        )}
                    </div>
                    </div>
                </div>
            )}

            {/* Logout Confirmation Modal */}
            {showLogoutModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-sm rounded-3xl border border-white/60 bg-white p-6 shadow-2xl">
                        <div className="flex items-center gap-3 mb-4">
                            <AlertTriangle className="text-rose-500" size={24} />
                            <h2 className="text-lg font-semibold text-gray-900">Logout?</h2>
                        </div>
                        <p className="mb-6 text-sm leading-6 text-gray-600">Are you sure you want to logout? You'll need to login again to access your account.</p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setShowLogoutModal(false)}
                                className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                                disabled={isLoggingOut}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleLogout}
                                className={`flex items-center gap-2 rounded-xl bg-linear-to-r from-rose-500 to-red-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-rose-200 ${
                                    isLoggingOut ? 'opacity-70 cursor-not-allowed' : ''
                                }`}
                                disabled={isLoggingOut}
                            >
                                <LogOut size={16} />
                                {isLoggingOut ? 'Logging out...' : 'Logout'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </header>
    )
}


export default Navbar
