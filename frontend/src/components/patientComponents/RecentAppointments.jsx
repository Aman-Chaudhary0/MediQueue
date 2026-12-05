import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock3, MapPin, Star, Stethoscope } from 'lucide-react'

const getStatusClasses = (status) => {
    if (status === 'Completed') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    if (status === 'Upcoming' || status === 'Pending') return 'bg-amber-50 text-amber-700 ring-amber-200'
    if (status === 'No Show') return 'bg-orange-50 text-orange-700 ring-orange-200'
    if (status === 'Cancelled') return 'bg-rose-50 text-rose-700 ring-rose-200'
    return 'bg-slate-100 text-slate-700 ring-slate-200'
}

const DoctorAvatar = ({ photo, className }) => (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 ${className}`}>
        {photo ? (
            <img src={photo} alt="" aria-hidden="true" className="h-full w-full object-cover" />
        ) : (
            <Stethoscope size={19} aria-hidden="true" />
        )}
    </div>
)

const StatusBadge = ({ status }) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset ${getStatusClasses(status)}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {status}
    </span>
)

const StarRating = ({ rating }) => (
    <div className="mt-1 flex items-center gap-0.5" role="img" aria-label={`Rated ${rating} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => (
            <Star
                key={star}
                size={12}
                aria-hidden="true"
                className={star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}
            />
        ))}
    </div>
)

const RecentAppointments = ({ item, isTableRow = true }) => {
    const navigate = useNavigate()
    const openDetails = () => navigate(`/patient/appointment/${item.id}`)

    if (!isTableRow) {
        return (
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-5">
                <div className="flex items-start gap-3">
                    <DoctorAvatar photo={item.photo} className="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                                <h3 className="truncate font-semibold text-slate-900">{item.doctorName}</h3>
                                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                                    <MapPin size={12} className="shrink-0" />
                                    {item.hospital}
                                </p>
                            </div>
                            <StatusBadge status={item.status} />
                        </div>
                    </div>
                </div>

                <div className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Specialization</p>
                        <p className="mt-1 truncate text-sm font-medium text-slate-700">{item.specialization}</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Appointment</p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                            <CalendarDays size={13} className="text-indigo-500" />
                            {item.date}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                            <Clock3 size={12} />
                            {item.time}
                        </p>
                    </div>
                    <div className="col-span-2 flex items-center justify-between border-t border-slate-200 pt-3">
                        <span className="text-xs font-medium text-slate-500">Token number</span>
                        <span className="rounded-lg bg-indigo-100 px-2.5 py-1 font-mono text-sm font-bold text-indigo-700">
                            {item.token}
                        </span>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                    {item.rating != null ? (
                        <StarRating rating={item.rating} />
                    ) : (
                        <span className="text-xs text-slate-400">No rating yet</span>
                    )}
                    <button
                        type="button"
                        onClick={openDetails}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                        View details
                        <ArrowRight size={15} />
                    </button>
                </div>
            </article>
        )
    }

    return (
        <tr className="group transition-colors hover:bg-indigo-50/40">
            <td className="px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                    <DoctorAvatar photo={item.photo} className="h-10 w-10" />
                    <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{item.doctorName}</p>
                        <p className="mt-0.5 flex max-w-48 items-center gap-1 truncate text-xs text-slate-500">
                            <MapPin size={11} className="shrink-0" />
                            {item.hospital}
                        </p>
                    </div>
                </div>
            </td>
            <td className="px-5 py-4 text-sm text-slate-600">{item.specialization}</td>
            <td className="px-5 py-4">
                <p className="font-medium text-slate-800">{item.date}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock3 size={12} />
                    {item.time}
                </p>
            </td>
            <td className="px-5 py-4">
                <span className="inline-flex min-w-12 items-center justify-center rounded-lg bg-indigo-50 px-3 py-1.5 font-mono text-sm font-bold text-indigo-700">
                    {item.token}
                </span>
            </td>
            <td className="px-5 py-4">
                <StatusBadge status={item.status} />
                {item.rating != null && <StarRating rating={item.rating} />}
            </td>
            <td className="px-5 py-4 text-right">
                <button
                    type="button"
                    onClick={openDetails}
                    aria-label={`View appointment details for ${item.doctorName}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:border-indigo-600 hover:bg-indigo-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                    Details
                    <ArrowRight size={13} />
                </button>
            </td>
        </tr>
    )
}

export default RecentAppointments
