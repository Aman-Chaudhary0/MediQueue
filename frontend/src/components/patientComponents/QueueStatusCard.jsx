import React from 'react'

const QueueStatusCard = ({ item, getStatusStyle }) => {

// ==========================================================================================================================================================================

    return (
        <div
            className="grid gap-2 py-4 transition-colors hover:bg-indigo-50/30 sm:grid-cols-3 sm:items-center"
        >
            <div className="break-words font-bold text-gray-900">
                <span className='mr-2 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:hidden'>Token</span>
                {item.token}
            </div>
            <div className="break-words text-sm font-medium text-gray-700">
                <span className='mr-2 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:hidden'>Patient</span>
                {item.name}
            </div>
            <div>
                <span className='mr-2 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:hidden'>Status</span>
                <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getStatusStyle(
                        item.status
                    )}`}
                >
                    {item.status}
                </span>
            </div>
        </div>
    )
}

export default QueueStatusCard
