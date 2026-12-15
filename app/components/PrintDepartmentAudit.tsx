"use client";

import React from "react";
import { Printer } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export interface DepartmentAuditRow {
  departmentSid: string;
  departmentName: string;
  departmentCode: string | null;
  totalStudents: number;
  totalMentors: number;
  totalSessions: number;
  highStressCases: number;
  attendanceRate: number;
}

export interface PrintDepartmentAuditProps {
  collegeName: string;
  overall: {
    totalStudents: number;
    totalMentors: number;
    totalSessions: number;
    attendanceRate: number;
    highStressCases: number;
  };
  departments: DepartmentAuditRow[];
}

export function PrintDepartmentAuditButton({
  collegeName,
  overall,
  departments,
}: PrintDepartmentAuditProps) {
  return (
    <>
      <div className="print:hidden">
        <Button
          type="button"
          variant="outline"
          onClick={() => window.print()}
          className="gap-2"
        >
          <Printer className="size-4" />
          Print Department Audit
        </Button>
      </div>

      {/* Print-only 1-page Department Audit Summary */}
      <div className="hidden print:block text-black bg-white font-sans text-[12px] leading-snug">
        {/* Header */}
        <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-5">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-neutral-600 font-semibold">
              Department-Wise Mentoring Audit Summary
            </p>
            <h1 className="text-xl font-bold tracking-tight mt-0.5">
              {collegeName}
            </h1>
            <p className="text-xs text-neutral-700 mt-0.5">
              HOD &amp; IQAC Review Summary
            </p>
          </div>
          <div className="text-right">
            <img
              src="/Mentora.png"
              alt="Mentora"
              className="h-7 w-auto object-contain ml-auto mb-1"
            />
            <p className="text-[10px] text-neutral-600">
              Generated:{" "}
              {new Date().toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        {/* Institutional Totals */}
        <table className="w-full border-collapse border border-neutral-400 mb-5 text-[11px]">
          <tbody>
            <tr>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                Active Students
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {overall.totalStudents}
              </td>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                Total Mentors
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {overall.totalMentors}
              </td>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                Sessions Conducted
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {overall.totalSessions}
              </td>
            </tr>
            <tr>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                Overall Attendance Rate
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {overall.attendanceRate.toFixed(1)}%
              </td>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                High-Stress Cases
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {overall.highStressCases}
              </td>
              <td className="border border-neutral-400 px-3 py-2 bg-neutral-100 font-semibold">
                Departments Covered
              </td>
              <td className="border border-neutral-400 px-3 py-2 font-bold">
                {departments.length}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Department Breakdown Table */}
        <h2 className="text-xs font-bold uppercase tracking-wider mb-2">
          Department Breakdown
        </h2>
        <table className="w-full border-collapse border border-neutral-400 text-[11px]">
          <thead>
            <tr className="bg-neutral-100">
              <th className="border border-neutral-400 px-2.5 py-2 text-left">
                Department
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-left w-20">
                Code
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-right w-22">
                Students
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-right w-20">
                Mentors
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-right w-22">
                Sessions
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-right w-24">
                High Stress
              </th>
              <th className="border border-neutral-400 px-2.5 py-2 text-right w-24">
                Attendance
              </th>
            </tr>
          </thead>
          <tbody>
            {departments.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="border border-neutral-400 px-3 py-4 text-center text-neutral-600"
                >
                  No department data available.
                </td>
              </tr>
            ) : (
              departments.map((dept) => (
                <tr key={dept.departmentSid} className="break-inside-avoid">
                  <td className="border border-neutral-400 px-2.5 py-2 font-semibold">
                    {dept.departmentName}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 font-mono">
                    {dept.departmentCode || "—"}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 text-right">
                    {dept.totalStudents}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 text-right">
                    {dept.totalMentors}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 text-right">
                    {dept.totalSessions}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 text-right font-semibold">
                    {dept.highStressCases}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-2 text-right">
                    {dept.totalSessions > 0
                      ? `${dept.attendanceRate.toFixed(1)}%`
                      : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Signature Block */}
        <div className="grid grid-cols-2 gap-16 mt-16 pt-4 break-inside-avoid text-[11px]">
          <div className="text-center">
            <div className="border-t border-black pt-1.5 font-semibold">
              Mentoring Coordinator / IQAC
            </div>
            <p className="text-[10px] text-neutral-600 mt-0.5">
              Signature &amp; Date
            </p>
          </div>
          <div className="text-center">
            <div className="border-t border-black pt-1.5 font-semibold">
              Principal / Dean
            </div>
            <p className="text-[10px] text-neutral-600 mt-0.5">
              Institution Seal &amp; Date
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
