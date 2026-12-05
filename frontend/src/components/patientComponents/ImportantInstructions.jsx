import { Clock, AlertCircle,Bell, FileText } from 'lucide-react';
import React from 'react'


const ImportantInstructions = () => {

    // array for general instructions 
    const instructions = [
        {
            icon: <Clock className="h-5 w-5 text-indigo-600" />,
            title: "Be On Time",
            subtitle: "Arrive at least 10 minutes before your slot",
        },
        {
            icon: <Bell className="h-5 w-5 text-emerald-600" />,
            title: "Stay Alert",
            subtitle: "Keep checking your queue status regularly",
        },
        {
            icon: <FileText className="h-5 w-5 text-violet-600" />,
            title: "Carry Documents",
            subtitle: "Bring all required medical records",
        },
        {
            icon: <AlertCircle className="h-5 w-5 text-rose-600" />,
            title: "Follow Guidelines",
            subtitle: "Wear mask and follow clinic rules",
        },
    ];



// ==========================================================================================================================================================================

    return (
        <section className="glass-card mb-8 w-full rounded-3xl p-4 sm:p-6 lg:p-8">

            {/* ðŸ”¹ Heading */}
            <h2 className="text-lg font-bold tracking-tight text-gray-900 sm:text-xl">
                Important Instructions
            </h2>
            <p className="mt-1 mb-5 text-sm text-gray-500">A few reminders to help your visit go smoothly.</p>

            {/* ðŸ”¹ 4 Boxes Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                {instructions.map((item, index) => (
                    <div
                        key={index}
                        className="flex flex-col items-start gap-3 rounded-2xl border border-slate-100 bg-white/70 p-4 transition hover:-translate-y-0.5 hover:border-indigo-100 hover:shadow-md"
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50">
                            {item.icon}
                        </div>

                        <h3 className="text-sm font-bold text-gray-900">
                            {item.title}
                        </h3>

                        <p className="text-sm leading-5 text-gray-500">
                            {item.subtitle}
                        </p>
                    </div>
                ))}
            </div>
        </section>


    )
}

export default ImportantInstructions