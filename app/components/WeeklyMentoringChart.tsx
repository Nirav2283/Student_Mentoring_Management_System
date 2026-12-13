"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";

export interface WeeklyDayPoint {
  dayShort: string;
  dayFull: string;
  dateLabel: string;
  studentsMentored: number;
  sessionsCount: number;
  isToday: boolean;
}

interface WeeklyMentoringChartProps {
  data: WeeklyDayPoint[];
}

export default function WeeklyMentoringChart({
  data,
}: WeeklyMentoringChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxCount = Math.max(...data.map((d) => d.studentsMentored), 1);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Weekly Mentoring Activity</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Hover over a day tile to view how many students were mentored on that day.
          </p>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between h-52 gap-2 sm:gap-4 pt-8">
          {data.map((day, idx) => {
            const barHeight =
              day.studentsMentored > 0
                ? Math.max((day.studentsMentored / maxCount) * 100, 14)
                : 0;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={day.dayShort}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                tabIndex={0}
                aria-label={`${day.dayFull} (${day.dateLabel}): ${day.studentsMentored} students mentored`}
                className="group relative flex-1 flex flex-col items-center gap-2 h-full outline-none cursor-pointer"
              >
                {/* Low-opacity black hover tile */}
                <div
                  className={`pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg bg-black/75 backdrop-blur-xs px-2.5 py-1.5 text-center text-white shadow-lg transition-all duration-150 ${
                    isHovered
                      ? "opacity-100 translate-y-0"
                      : "opacity-0 translate-y-1"
                  }`}
                >
                  <p className="text-[11px] font-bold leading-tight">
                    {day.studentsMentored}{" "}
                    {day.studentsMentored === 1 ? "student" : "students"} mentored
                  </p>
                  <p className="text-[10px] text-white/75 leading-tight mt-0.5">
                    {day.dayFull} · {day.dateLabel}
                  </p>
                </div>

                {/* Day Bar Tile */}
                <div
                  className={`w-full bg-muted rounded-t-lg relative h-full overflow-hidden transition-all ${
                    isHovered ? "ring-2 ring-primary/50 bg-muted/80" : ""
                  }`}
                >
                  {barHeight > 0 && (
                    <div
                      className="absolute bottom-0 w-full bg-primary rounded-t-lg transition-all duration-300 group-hover:bg-primary/85 flex items-start justify-center pt-1.5"
                      style={{ height: `${barHeight}%` }}
                    >
                      {barHeight >= 22 && (
                        <span className="text-[10px] font-bold text-primary-foreground">
                          {day.studentsMentored}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Day Label */}
                <div className="flex flex-col items-center leading-tight">
                  <span
                    className={`text-[11px] font-bold ${
                      day.isToday ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {day.dayShort}
                  </span>
                  <span className="text-[10px] text-muted-foreground/70 hidden sm:inline">
                    {day.dateLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
