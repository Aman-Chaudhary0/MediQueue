import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const axisStyle = { fill: "#64748b", fontSize: 11 };

const ChartCard = ({ title, description, hasData, children, emptyMessage }) => (
  <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-6">
    <div className="mb-5">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
    </div>
    {hasData ? (
      <div className="h-[270px] w-full min-w-0 sm:h-[300px]">{children}</div>
    ) : (
      <div className="flex h-[270px] flex-col items-center justify-center rounded-xl bg-slate-50 px-5 text-center sm:h-[300px]">
        <p className="text-sm font-semibold text-slate-700">No data to display yet</p>
        <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{emptyMessage}</p>
      </div>
    )}
  </section>
);

const AnalyticsCharts = ({ analytics, loading = false }) => {
  const weeklyAppointments = useMemo(() => {
    const list = Array.isArray(analytics?.weeklyAppointments)
      ? analytics.weeklyAppointments
      : [];
    return list.map((item) => ({
      name: item.name || "—",
      appointments: Number(item.appointments) || 0,
    }));
  }, [analytics]);

  const doctorPerformance = useMemo(() => {
    const list = Array.isArray(analytics?.doctorPerformance)
      ? analytics.doctorPerformance
      : [];
    return list.map((item) => ({
      name: item.name || "Unknown",
      appointments: Number(item.appointments) || 0,
    }));
  }, [analytics]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 sm:gap-6">
        {[0, 1].map((item) => (
          <div key={item} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="h-5 w-44 rounded bg-slate-100" />
            <div className="mt-2 h-3 w-64 max-w-full rounded bg-slate-100" />
            <div className="mt-6 h-[250px] rounded-xl bg-slate-50" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 sm:gap-6">
      <ChartCard
        title="Appointments over the last 7 days"
        description="Daily appointment activity across the platform."
        hasData={weeklyAppointments.some((item) => item.appointments > 0)}
        emptyMessage="New appointments will appear here as activity is recorded."
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={250}
          initialDimension={{ width: 480, height: 270 }}
        >
          <LineChart data={weeklyAppointments} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="name"
              tick={axisStyle}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
            />
            <YAxis
              allowDecimals={false}
              tick={axisStyle}
              axisLine={false}
              tickLine={false}
              width={32}
            />
            <Tooltip
              contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", boxShadow: "0 8px 24px rgba(15, 23, 42, .08)" }}
              labelStyle={{ color: "#0f172a", fontWeight: 600 }}
              formatter={(value) => [value, "Appointments"]}
            />
            <Line
              type="monotone"
              dataKey="appointments"
              stroke="#4f46e5"
              strokeWidth={3}
              dot={{ r: 4, fill: "#4f46e5", strokeWidth: 2, stroke: "#fff" }}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Appointments by doctor"
        description="Doctors with the most appointments recorded, all time."
        hasData={doctorPerformance.length > 0}
        emptyMessage="Doctor appointment counts will appear here once visits are booked."
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={250}
          initialDimension={{ width: 480, height: 270 }}
        >
          <BarChart data={doctorPerformance} margin={{ top: 8, right: 12, bottom: 34, left: -12 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="name"
              tick={axisStyle}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              interval={0}
              angle={-18}
              textAnchor="end"
              height={52}
            />
            <YAxis
              allowDecimals={false}
              tick={axisStyle}
              axisLine={false}
              tickLine={false}
              width={32}
            />
            <Tooltip
              contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", boxShadow: "0 8px 24px rgba(15, 23, 42, .08)" }}
              labelStyle={{ color: "#0f172a", fontWeight: 600 }}
              formatter={(value) => [value, "Appointments"]}
            />
            <Bar dataKey="appointments" fill="#0891b2" radius={[6, 6, 0, 0]} maxBarSize={44} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};

export default AnalyticsCharts;
