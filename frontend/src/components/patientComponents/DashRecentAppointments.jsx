import React from 'react'
import { useNavigate } from 'react-router-dom'

const DashRecentAppointments = ({ item }) => {
    const navigate = useNavigate()
    const statusClasses =
        item.status === "Completed"
            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
            : item.status === "Pending" || item.status === "Upcoming" || item.status === "Confirmed"
                ? "bg-amber-50 text-amber-700 ring-amber-200"
                : item.status === "Cancelled"
                    ? "bg-rose-50 text-rose-700 ring-rose-200"
                    : "bg-slate-100 text-slate-700 ring-slate-200"

// ==========================================================================================================================================================================

    return (
        <tr className="border-b border-slate-100 text-xs transition-colors hover:bg-indigo-50/40 sm:text-sm">
            <td className="px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                <img
                    src={item.photo || 'https://via.placeholder.com/100'}
                    alt={item.doctorName}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover ring-2 ring-indigo-50"
                />
                <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900">{item.doctorName}</p>
                    <p className="mt-0.5 max-w-48 truncate text-[11px] text-gray-500">{item.hospital}</p>
                </div>
                </div>
            </td>

            <td className="hidden px-4 py-3 text-xs text-gray-600 sm:table-cell">{item.specialization}</td>

            <td className="hidden px-4 py-3 text-xs text-gray-700 md:table-cell">
                <span className="font-medium">{item.date}</span>
                <span className="mt-0.5 block text-gray-500">{item.time}</span>
            </td>

            <td className="px-4 py-3">
                <span className='inline-flex min-w-12 items-center justify-center rounded-xl bg-indigo-50 px-3 py-2 font-mono text-sm font-bold text-indigo-700'>
                    {item.token}
                </span>
            </td>

            <td className="px-4 py-3">
                <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset ${statusClasses}`}
                >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {item.status}
                </span>
            </td>

            <td className="px-4 py-3">
                <button
                    type="button"
                    onClick={() => navigate(`/patient/appointment/${item.id}`)}
                    className='rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-600 hover:bg-indigo-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
                >
                    View
                </button>
            </td>

        </tr>
    )
}

export default DashRecentAppointments
