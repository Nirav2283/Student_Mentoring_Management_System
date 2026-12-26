"use client";

import React, { useMemo, useState } from "react";
import { Star, Calendar, TrendingUp, BarChart2, Layers } from "lucide-react";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
} from "recharts";
import { Card, CardContent } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import {
    PrintDepartmentAuditButton,
    type DepartmentAuditRow,
} from "@/app/components/PrintDepartmentAudit";

export interface MonthlyStatPoint {
    monthIndex: number;
    month: string;
    total: number;
    present: number;
    absent: number;
    pending: number;
    highStress: number;
    uniqueStudents: number;
}

interface ReportsClientProps {
    collegeName: string;
    totalStudents: number;
    totalMentors: number;
    totalSessions: number;
    pendingSessions: number;
    presentSessions: number;
    absentSessions: number;
    avgRatingMentor: string;
    avgRatingStudent: string;
    monthlySessions: number;
    attendanceStats: number;
    highStressCases: number;
    departmentStats: DepartmentAuditRow[];
    availableYears: number[];
    yearlyMonthlyStats: Record<number, MonthlyStatPoint[]>;
    canPrintRecords?: boolean;
}

const FULL_MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const YEAR_PALETTE = [
    "#f59e0b", // Amber (Primary)
    "#0ea5e9", // Sky Blue
    "#10b981", // Emerald
    "#8b5cf6", // Violet
    "#f43f5e", // Rose
];

function CustomTrendTooltip({
    active,
    payload,
    activeYears,
    yearlyMonthlyStats,
}: {
    active?: boolean;
    payload?: Array<{ payload?: { monthIndex?: number; month?: string } }>;
    activeYears: number[];
    yearlyMonthlyStats: Record<number, MonthlyStatPoint[]>;
}) {
    if (!active || !payload || payload.length === 0) return null;
    const monthIndex = payload[0]?.payload?.monthIndex;
    if (monthIndex === undefined) return null;

    return (
        <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md p-3.5 shadow-xl min-w-[230px] text-xs">
            <p className="font-black text-sm text-foreground mb-2.5 pb-1.5 border-b border-border">
                {FULL_MONTH_NAMES[monthIndex]}
            </p>
            <div className="space-y-2.5">
                {activeYears.map((yr, idx) => {
                    const stat = yearlyMonthlyStats[yr]?.[monthIndex];
                    if (!stat) return null;
                    const color = YEAR_PALETTE[idx % YEAR_PALETTE.length];
                    const attendancePct =
                        stat.present + stat.absent > 0
                            ? Math.round((stat.present / (stat.present + stat.absent)) * 100)
                            : null;

                    return (
                        <div key={yr} className="space-y-1">
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2 font-bold text-foreground">
                                    <span
                                        className="size-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: color }}
                                    />
                                    <span>{yr}</span>
                                </div>
                                <span className="font-black text-foreground">
                                    {stat.total} {stat.total === 1 ? "session" : "sessions"}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pl-4 text-[11px] text-muted-foreground">
                                <span>
                                    Present: <strong className="text-emerald-600">{stat.present}</strong>
                                </span>
                                <span>
                                    Absent: <strong className="text-red-500">{stat.absent}</strong>
                                </span>
                                <span>
                                    Students: <strong className="text-foreground">{stat.uniqueStudents}</strong>
                                </span>
                                <span>
                                    High Stress: <strong className="text-amber-600">{stat.highStress}</strong>
                                </span>
                                {attendancePct !== null && (
                                    <span className="col-span-2">
                                        Attendance Rate:{" "}
                                        <strong className="text-foreground">{attendancePct}%</strong>
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function CustomMonthlyBarTooltip({
    active,
    payload,
    selectedYear,
}: {
    active?: boolean;
    payload?: Array<{ payload?: MonthlyStatPoint }>;
    selectedYear: number;
}) {
    if (!active || !payload || payload.length === 0) return null;
    const stat = payload[0]?.payload;
    if (!stat) return null;

    return (
        <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md p-3.5 shadow-xl min-w-[210px] text-xs">
            <p className="font-black text-sm text-foreground mb-2 pb-1.5 border-b border-border">
                {FULL_MONTH_NAMES[stat.monthIndex]} {selectedYear}
            </p>
            <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Sessions</span>
                    <span className="font-bold text-foreground">{stat.total}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Present</span>
                    <span className="font-bold text-emerald-600">{stat.present}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Absent</span>
                    <span className="font-bold text-red-500">{stat.absent}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Pending</span>
                    <span className="font-bold text-slate-500">{stat.pending}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">High Stress</span>
                    <span className="font-bold text-amber-600">{stat.highStress}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Unique Students</span>
                    <span className="font-bold text-foreground">{stat.uniqueStudents}</span>
                </div>
            </div>
        </div>
    );
}

const ReportsClient: React.FC<ReportsClientProps> = ({
    collegeName,
    totalStudents,
    totalMentors,
    totalSessions,
    pendingSessions,
    presentSessions,
    absentSessions,
    avgRatingMentor,
    avgRatingStudent,
    monthlySessions,
    attendanceStats,
    highStressCases,
    departmentStats,
    availableYears,
    yearlyMonthlyStats,
    canPrintRecords = true,
}) => {
    const defaultYear = availableYears[0] ?? new Date().getFullYear();

    const [viewMode, setViewMode] = useState<"yearly" | "monthly">("yearly");
    const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
    const [comparedYears, setComparedYears] = useState<number[]>([defaultYear]);
    const [selectedMonth, setSelectedMonth] = useState<string>("ALL");

    const handlePrimaryYearChange = (val: string) => {
        const yr = Number(val);
        setSelectedYear(yr);
        setComparedYears((prev) => (prev.includes(yr) ? prev : [yr, ...prev.slice(0, 3)]));
    };

    const toggleCompareYear = (yr: number) => {
        setComparedYears((prev) => {
            if (prev.includes(yr)) {
                if (prev.length === 1) return prev;
                const next = prev.filter((y) => y !== yr);
                if (!next.includes(selectedYear)) {
                    setSelectedYear(next[0]);
                }
                return next;
            }
            return [...prev, yr].sort((a, b) => b - a);
        });
    };

    const activeYearsForChart = useMemo(
        () => (comparedYears.length > 0 ? comparedYears : [selectedYear]),
        [comparedYears, selectedYear]
    );

    const trendChartData = useMemo(() => {
        return FULL_MONTH_NAMES.map((fullName, idx) => {
            const row: Record<string, string | number> = {
                monthIndex: idx,
                month: fullName.slice(0, 3),
            };
            for (const yr of activeYearsForChart) {
                const stat = yearlyMonthlyStats[yr]?.[idx];
                row[`y_${yr}`] = stat ? stat.total : 0;
            }
            return row;
        });
    }, [activeYearsForChart, yearlyMonthlyStats]);

    const selectedYearMonthlyRows = useMemo(
        () => yearlyMonthlyStats[selectedYear] ?? [],
        [yearlyMonthlyStats, selectedYear]
    );

    const selectedYearTotals = useMemo(() => {
        return selectedYearMonthlyRows.reduce(
            (acc, m) => ({
                total: acc.total + m.total,
                present: acc.present + m.present,
                absent: acc.absent + m.absent,
                highStress: acc.highStress + m.highStress,
            }),
            { total: 0, present: 0, absent: 0, highStress: 0 }
        );
    }, [selectedYearMonthlyRows]);

    const focusedMonthStat = useMemo(() => {
        if (selectedMonth === "ALL") return null;
        const idx = Number(selectedMonth);
        return selectedYearMonthlyRows[idx] ?? null;
    }, [selectedMonth, selectedYearMonthlyRows]);

    const attendanceDonutData = useMemo(() => {
        const items = [
            { name: "Present", value: presentSessions, color: "#f59e0b" },
            { name: "Absent", value: absentSessions, color: "#ef4444" },
            { name: "Pending", value: pendingSessions, color: "#cbd5e1" },
        ].filter((d) => d.value > 0);
        return items.length > 0
            ? items
            : [{ name: "No Data", value: 1, color: "#e2e8f0" }];
    }, [presentSessions, absentSessions, pendingSessions]);

    const yearSelectOptions = availableYears.map((yr) => ({
        value: String(yr),
        label: String(yr),
    }));

    const monthSelectOptions = [
        { value: "ALL", label: "All Months (12-Month View)" },
        ...FULL_MONTH_NAMES.map((name, idx) => ({
            value: String(idx),
            label: name,
        })),
    ];

    return (
        <div className="bg-background min-h-screen text-foreground">
            <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="print:hidden">
                        <h1 className="text-4xl font-black tracking-tight text-foreground">
                            Advanced Reports and Analytics
                        </h1>
                        <p className="text-muted-foreground mt-2 text-base">
                            Real-time performance metrics, year-over-year trends, and monthly breakdowns.
                        </p>
                    </div>
                    {canPrintRecords && (
                        <PrintDepartmentAuditButton
                            collegeName={collegeName}
                            overall={{
                                totalStudents,
                                totalMentors,
                                totalSessions,
                                attendanceRate: attendanceStats,
                                highStressCases,
                            }}
                            departments={departmentStats}
                        />
                    )}
                </div>

                {/* Primary Stats Grid */}
                <div className="print:hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: "Total students", value: totalStudents.toLocaleString(), trend: "+4.2%", trendColor: "text-green-600" },
                        { label: "Total mentors", value: totalMentors.toLocaleString(), trend: "Stable", trendColor: "text-muted-foreground" },
                        { label: "Total sessions", value: totalSessions.toLocaleString(), trend: "+12%", trendColor: "text-green-600" },
                        { label: "Pending students", value: pendingSessions.toLocaleString(), trend: "-5%", trendColor: "text-orange-600" },
                        { label: "Avg rating per mentor", value: avgRatingMentor, icon: true, trend: "Top Tier", trendColor: "text-muted-foreground" },
                        { label: "Avg rating per student", value: avgRatingStudent, icon: true, trend: "+0.3", trendColor: "text-green-600" },
                        { label: "Monthly sessions", value: monthlySessions.toLocaleString(), trend: "This Month", trendColor: "text-primary" },
                        { label: "Attendance stats", value: `${attendanceStats.toFixed(1)}%`, progress: attendanceStats },
                    ].map((stat, idx) => (
                        <Card key={idx}>
                            <CardContent className="p-6 flex flex-col justify-between h-32">
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                                    {stat.label}
                                </p>
                                <div className="flex items-end justify-between">
                                    <div className="flex items-center gap-1">
                                        <h3 className="text-2xl font-black">{stat.value}</h3>
                                        {stat.icon && <Star className="size-5 text-yellow-500 fill-yellow-500" />}
                                    </div>
                                    {stat.trend && (
                                        <span className={`text-xs font-bold ${stat.trendColor}`}>{stat.trend}</span>
                                    )}
                                    {stat.progress !== undefined && (
                                        <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                            <div className="bg-green-500 h-full" style={{ width: `${stat.progress}%` }} />
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Charts Section */}
                <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Interactive Mentoring Sessions Chart */}
                    <Card className="lg:col-span-8">
                        <CardContent className="p-6 sm:p-8 space-y-6">
                            {/* Chart Header & Mode Switcher */}
                            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-black">
                                            {viewMode === "yearly"
                                                ? "Mentoring Sessions per Month"
                                                : focusedMonthStat
                                                    ? `${FULL_MONTH_NAMES[focusedMonthStat.monthIndex]} ${selectedYear} Report`
                                                    : `${selectedYear} Monthly Breakdown`}
                                        </h2>
                                        <Badge variant="secondary" className="text-[10px]">
                                            {viewMode === "yearly"
                                                ? activeYearsForChart.length > 1
                                                    ? `Comparing ${activeYearsForChart.length} Years`
                                                    : `${selectedYear}`
                                                : "Monthly Report"}
                                        </Badge>
                                    </div>
                                    {/* <p className="text-sm text-muted-foreground mt-0.5">
                    {viewMode === "yearly"
                      ? "Hover any point to inspect monthly sessions, attendance, and stress metrics"
                      : "Inspect Present, Absent, and Pending session breakdown by month"}
                  </p> */}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {/* View Mode Toggle */}
                                    <div className="inline-flex rounded-xl bg-muted p-1">
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("yearly")}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === "yearly"
                                                    ? "bg-card text-foreground shadow-sm"
                                                    : "text-muted-foreground hover:text-foreground"
                                                }`}
                                        >
                                            <TrendingUp className="size-3.5" />
                                            Yearly Trend
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("monthly")}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === "monthly"
                                                    ? "bg-card text-foreground shadow-sm"
                                                    : "text-muted-foreground hover:text-foreground"
                                                }`}
                                        >
                                            <BarChart2 className="size-3.5" />
                                            Monthly Report
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Filter Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                                        <Calendar className="size-3.5" />
                                        <span>Year:</span>
                                    </div>
                                    <div className="w-28">
                                        <ThemedSelect
                                            ariaLabel="Select year"
                                            value={String(selectedYear)}
                                            onChange={handlePrimaryYearChange}
                                            options={yearSelectOptions}
                                            triggerClassName="bg-card h-9 text-xs font-bold"
                                        />
                                    </div>

                                    {viewMode === "monthly" && (
                                        <div className="w-52">
                                            <ThemedSelect
                                                ariaLabel="Select month"
                                                value={selectedMonth}
                                                onChange={setSelectedMonth}
                                                options={monthSelectOptions}
                                                triggerClassName="bg-card h-9 text-xs font-bold"
                                            />
                                        </div>
                                    )}
                                </div>

                                {viewMode === "yearly" && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground mr-1">
                                            <Layers className="size-3.5" />
                                            Compare:
                                        </span>
                                        {availableYears.map((yr) => {
                                            const activeIdx = activeYearsForChart.indexOf(yr);
                                            const isSelected = activeIdx !== -1;
                                            const color = isSelected
                                                ? YEAR_PALETTE[activeIdx % YEAR_PALETTE.length]
                                                : undefined;

                                            return (
                                                <button
                                                    key={yr}
                                                    type="button"
                                                    onClick={() => toggleCompareYear(yr)}
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${isSelected
                                                            ? "bg-card text-foreground border-border shadow-xs"
                                                            : "bg-transparent text-muted-foreground border-transparent hover:border-border hover:text-foreground"
                                                        }`}
                                                >
                                                    <span
                                                        className="size-2.5 rounded-full"
                                                        style={{
                                                            backgroundColor: color || "currentColor",
                                                            opacity: isSelected ? 1 : 0.35,
                                                        }}
                                                    />
                                                    {yr}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Chart Body */}
                            {viewMode === "yearly" ? (
                                <div className="h-[310px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        {activeYearsForChart.length === 1 ? (
                                            <AreaChart
                                                data={trendChartData}
                                                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                                            >
                                                <defs>
                                                    <linearGradient id="primaryAreaFill" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor={YEAR_PALETTE[0]} stopOpacity={0.28} />
                                                        <stop offset="95%" stopColor={YEAR_PALETTE[0]} stopOpacity={0.02} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                    stroke="hsl(var(--border))"
                                                />
                                                <XAxis
                                                    dataKey="month"
                                                    tick={{ fontSize: 11, fontWeight: 700 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11, fontWeight: 600 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip
                                                    content={
                                                        <CustomTrendTooltip
                                                            activeYears={activeYearsForChart}
                                                            yearlyMonthlyStats={yearlyMonthlyStats}
                                                        />
                                                    }
                                                />
                                                <Area
                                                    type="monotone"
                                                    dataKey={`y_${activeYearsForChart[0]}`}
                                                    name={String(activeYearsForChart[0])}
                                                    stroke={YEAR_PALETTE[0]}
                                                    strokeWidth={3}
                                                    fill="url(#primaryAreaFill)"
                                                    dot={{
                                                        r: 4,
                                                        fill: YEAR_PALETTE[0],
                                                        stroke: "#ffffff",
                                                        strokeWidth: 2,
                                                    }}
                                                    activeDot={{
                                                        r: 7,
                                                        fill: YEAR_PALETTE[0],
                                                        stroke: "#ffffff",
                                                        strokeWidth: 2.5,
                                                    }}
                                                />
                                            </AreaChart>
                                        ) : (
                                            <LineChart
                                                data={trendChartData}
                                                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                    stroke="hsl(var(--border))"
                                                />
                                                <XAxis
                                                    dataKey="month"
                                                    tick={{ fontSize: 11, fontWeight: 700 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11, fontWeight: 600 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip
                                                    content={
                                                        <CustomTrendTooltip
                                                            activeYears={activeYearsForChart}
                                                            yearlyMonthlyStats={yearlyMonthlyStats}
                                                        />
                                                    }
                                                />
                                                {activeYearsForChart.map((yr, idx) => {
                                                    const color = YEAR_PALETTE[idx % YEAR_PALETTE.length];
                                                    return (
                                                        <Line
                                                            key={yr}
                                                            type="monotone"
                                                            dataKey={`y_${yr}`}
                                                            name={String(yr)}
                                                            stroke={color}
                                                            strokeWidth={3}
                                                            dot={{
                                                                r: 4,
                                                                fill: color,
                                                                stroke: "#ffffff",
                                                                strokeWidth: 2,
                                                            }}
                                                            activeDot={{
                                                                r: 7,
                                                                fill: color,
                                                                stroke: "#ffffff",
                                                                strokeWidth: 2.5,
                                                            }}
                                                        />
                                                    );
                                                })}
                                            </LineChart>
                                        )}
                                    </ResponsiveContainer>
                                </div>
                            ) : focusedMonthStat ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                Sessions
                                            </p>
                                            <p className="text-2xl font-black mt-1">{focusedMonthStat.total}</p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                Present
                                            </p>
                                            <p className="text-2xl font-black text-emerald-600 mt-1">
                                                {focusedMonthStat.present}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                Absent
                                            </p>
                                            <p className="text-2xl font-black text-red-500 mt-1">
                                                {focusedMonthStat.absent}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                High Stress
                                            </p>
                                            <p className="text-2xl font-black text-amber-600 mt-1">
                                                {focusedMonthStat.highStress}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="h-[225px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                data={[
                                                    { metric: "Total", count: focusedMonthStat.total, fill: "#f59e0b" },
                                                    { metric: "Present", count: focusedMonthStat.present, fill: "#10b981" },
                                                    { metric: "Absent", count: focusedMonthStat.absent, fill: "#ef4444" },
                                                    { metric: "Pending", count: focusedMonthStat.pending, fill: "#94a3b8" },
                                                    { metric: "High Stress", count: focusedMonthStat.highStress, fill: "#f97316" },
                                                    { metric: "Students", count: focusedMonthStat.uniqueStudents, fill: "#0ea5e9" },
                                                ]}
                                                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                    stroke="hsl(var(--border))"
                                                />
                                                <XAxis
                                                    dataKey="metric"
                                                    tick={{ fontSize: 11, fontWeight: 700 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11, fontWeight: 600 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip
                                                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                                                    contentStyle={{
                                                        borderRadius: "0.75rem",
                                                        borderColor: "hsl(var(--border))",
                                                        backgroundColor: "hsl(var(--card))",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                    }}
                                                />
                                                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                                                    {[
                                                        "#f59e0b",
                                                        "#10b981",
                                                        "#ef4444",
                                                        "#94a3b8",
                                                        "#f97316",
                                                        "#0ea5e9",
                                                    ].map((c, idx) => (
                                                        <Cell key={idx} fill={c} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <div className="rounded-xl border border-border bg-muted/40 p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                {selectedYear} Total
                                            </p>
                                            <p className="text-xl font-black mt-0.5">{selectedYearTotals.total}</p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                Present
                                            </p>
                                            <p className="text-xl font-black text-emerald-600 mt-0.5">
                                                {selectedYearTotals.present}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                Absent
                                            </p>
                                            <p className="text-xl font-black text-red-500 mt-0.5">
                                                {selectedYearTotals.absent}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted/40 p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                High Stress
                                            </p>
                                            <p className="text-xl font-black text-amber-600 mt-0.5">
                                                {selectedYearTotals.highStress}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="h-[245px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                data={selectedYearMonthlyRows}
                                                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                    stroke="hsl(var(--border))"
                                                />
                                                <XAxis
                                                    dataKey="month"
                                                    tick={{ fontSize: 11, fontWeight: 700 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11, fontWeight: 600 }}
                                                    stroke="hsl(var(--muted-foreground))"
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip
                                                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                                                    content={
                                                        <CustomMonthlyBarTooltip selectedYear={selectedYear} />
                                                    }
                                                />
                                                <Bar dataKey="present" stackId="att" fill="#10b981" radius={[0, 0, 0, 0]} />
                                                <Bar dataKey="absent" stackId="att" fill="#ef4444" radius={[0, 0, 0, 0]} />
                                                <Bar dataKey="pending" stackId="att" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Attendance Donut Chart */}
                    <Card className="lg:col-span-4">
                        <CardContent className="p-6 sm:p-8 flex flex-col h-full">
                            <h2 className="text-xl font-black mb-1">Attendance</h2>
                            <p className="text-sm text-muted-foreground mb-6">Participation breakdown</p>
                            <div className="flex-1 flex flex-col items-center justify-center">
                                <div className="relative w-52 h-52">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={attendanceDonutData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={64}
                                                outerRadius={88}
                                                paddingAngle={attendanceDonutData.length > 1 ? 3 : 0}
                                                stroke="none"
                                            >
                                                {attendanceDonutData.map((entry, index) => (
                                                    <Cell key={index} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                contentStyle={{
                                                    borderRadius: "0.75rem",
                                                    borderColor: "hsl(var(--border))",
                                                    backgroundColor: "hsl(var(--card))",
                                                    fontSize: "12px",
                                                    fontWeight: 700,
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-3xl font-black">{attendanceStats.toFixed(0)}%</span>
                                        <span className="text-[10px] text-muted-foreground font-bold uppercase">
                                            Present Rate
                                        </span>
                                    </div>
                                </div>

                                <div className="w-full mt-6 space-y-2.5">
                                    <div className="flex items-center justify-between text-xs font-bold">
                                        <div className="flex items-center gap-2">
                                            <span className="size-2.5 rounded-full bg-amber-500" />
                                            <span className="text-muted-foreground">Present</span>
                                        </div>
                                        <span>
                                            {presentSessions} ({attendanceStats.toFixed(1)}%)
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-bold">
                                        <div className="flex items-center gap-2">
                                            <span className="size-2.5 rounded-full bg-red-500" />
                                            <span className="text-muted-foreground">Absent</span>
                                        </div>
                                        <span>
                                            {absentSessions} (
                                            {presentSessions + absentSessions > 0
                                                ? (100 - attendanceStats).toFixed(1)
                                                : "0.0"}
                                            %)
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-bold">
                                        <div className="flex items-center gap-2">
                                            <span className="size-2.5 rounded-full bg-slate-300" />
                                            <span className="text-muted-foreground">Pending</span>
                                        </div>
                                        <span>{pendingSessions}</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
};

export default ReportsClient;
