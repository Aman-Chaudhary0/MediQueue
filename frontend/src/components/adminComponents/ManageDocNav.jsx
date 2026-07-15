
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../../assets/assets'

const ManageDocNav = () => {
    const navigate = useNavigate()

// ==========================================================================================================================================================================

    return (
        <nav className="rounded-3xl border border-white/60 bg-white/75 p-4 shadow-lg backdrop-blur-xl sm:p-6">

            <div className='flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between'>

            {/* Left Section */}
            <div>
                <div className='mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-indigo-700'>Doctor management</div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    Manage Doctors
                </h1>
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
                                Aman Chaudhary
                            </h3>
                            <p className="text-xs font-medium text-gray-500">
                                Admin
                            </p>
                        </div>
                    </div>
                </div>

            </div>
            </div>
        </nav>

    )
}

export default ManageDocNav
