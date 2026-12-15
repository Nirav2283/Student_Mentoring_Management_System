"use client";

import React, { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export interface PrintableSession {
  StudentMentoringSID: string;
  DateOfMentoring: string | null;
  NextMentoringDate: string | null;
  MentoringMeetingAgenda: string | null;
  IssuesDiscussed: string | null;
  AttendanceStatus: string | null;
  IsParentPresent: boolean | null;
  StressLevel: string | null;
  StaffOpinion: string | null;
}

export interface PrintStudentDossierProps {
  collegeName: string;
  student: {
    StudentName: string;
    EnrollmentNo: string;
    DepartmentName: string;
    CurrentSem: number | null;
    MobileNo: string | null;
    EmailAddress: string | null;
    MentorName: string | null;
  };
  attendancePercentage: number;
  sessions: PrintableSession[];
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function PrintStudentDossierControls({
  collegeName,
  student,
  attendancePercentage,
  sessions,
}: PrintStudentDossierProps) {
  const [includeStaffOpinion, setIncludeStaffOpinion] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* Screen-only Print Controls */}
      <div className="print:hidden flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeStaffOpinion}
            onChange={(e) => setIncludeStaffOpinion(e.target.checked)}
            className="size-3.5 rounded border-border accent-amber-500 cursor-pointer"
          />
          Include Confidential Staff Remarks
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrint}
          className="gap-2"
        >
          <Printer className="size-4" />
          Print Mentoring Record
        </Button>
      </div>

      {/* Print-only Institutional Dossier */}
      <div className="hidden print:block text-black bg-white font-sans text-[12px] leading-snug">
        {/* Document Header */}
        <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-neutral-600 font-semibold">
              Official Student Mentoring Record
            </p>
            <h1 className="text-xl font-bold tracking-tight mt-0.5">
              {collegeName}
            </h1>
            <p className="text-xs text-neutral-700 mt-0.5">
              Department of {student.DepartmentName}
            </p>
          </div>
          <div className="text-right">
            <img
              src="/Mentora.png"
              alt="Mentora"
              className="h-7 w-auto object-contain ml-auto mb-1"
            />
            <p className="text-[10px] text-neutral-600">
              Generated: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
            </p>
          </div>
        </div>

        {/* Student & Mentor Metadata Grid */}
        <table className="w-full border-collapse border border-neutral-400 mb-5 text-[11px]">
          <tbody>
            <tr>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100 w-[18%]">
                Student Name
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 w-[32%]">
                {student.StudentName}
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100 w-[18%]">
                Enrollment No.
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-mono w-[32%]">
                {student.EnrollmentNo}
              </td>
            </tr>
            <tr>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Department
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {student.DepartmentName}
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Current Semester
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {student.CurrentSem ? `Semester ${student.CurrentSem}` : "—"}
              </td>
            </tr>
            <tr>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Email Address
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {student.EmailAddress || "—"}
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Mobile No.
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {student.MobileNo || "—"}
              </td>
            </tr>
            <tr>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Assigned Mentor
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {student.MentorName || "Unassigned"}
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold bg-neutral-100">
                Session Attendance
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">
                {attendancePercentage}% ({sessions.length} total session{sessions.length === 1 ? "" : "s"})
              </td>
            </tr>
          </tbody>
        </table>

        {/* Session Log Table */}
        <h2 className="text-xs font-bold uppercase tracking-wider mb-2">
          Mentoring Session Log
        </h2>
        <table className="w-full border-collapse border border-neutral-400 text-[11px]">
          <thead>
            <tr className="bg-neutral-100">
              <th className="border border-neutral-400 px-2 py-1.5 text-left w-7">#</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left w-22">Date</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left">Agenda</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left">Issues Discussed</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left w-14">Parent</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left w-18">Attendance</th>
              <th className="border border-neutral-400 px-2 py-1.5 text-left w-22">Next Date</th>
              {includeStaffOpinion && (
                <th className="border border-neutral-400 px-2 py-1.5 text-left">
                  Staff Remarks (Internal)
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td
                  colSpan={includeStaffOpinion ? 8 : 7}
                  className="border border-neutral-400 px-3 py-4 text-center text-neutral-600"
                >
                  No mentoring sessions recorded yet.
                </td>
              </tr>
            ) : (
              sessions.map((s, idx) => (
                <tr key={s.StudentMentoringSID} className="break-inside-avoid">
                  <td className="border border-neutral-400 px-2 py-1.5 align-top">
                    {idx + 1}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top whitespace-nowrap">
                    {formatDate(s.DateOfMentoring)}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top">
                    {s.MentoringMeetingAgenda || "—"}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top">
                    {s.IssuesDiscussed || "—"}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top">
                    {s.IsParentPresent ? "Yes" : "No"}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top font-semibold">
                    {s.AttendanceStatus || "—"}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1.5 align-top whitespace-nowrap">
                    {formatDate(s.NextMentoringDate)}
                  </td>
                  {includeStaffOpinion && (
                    <td className="border border-neutral-400 px-2 py-1.5 align-top">
                      {s.StaffOpinion || "—"}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Signature Blocks */}
        <div className="grid grid-cols-3 gap-10 mt-14 pt-4 break-inside-avoid text-[11px]">
          <div className="text-center">
            <div className="border-t border-black pt-1.5 font-semibold">
              Student Signature
            </div>
            <p className="text-[10px] text-neutral-600 mt-0.5">
              {student.StudentName}
            </p>
          </div>
          <div className="text-center">
            <div className="border-t border-black pt-1.5 font-semibold">
              Mentor Signature
            </div>
            <p className="text-[10px] text-neutral-600 mt-0.5">
              {student.MentorName || "Faculty Mentor"}
            </p>
          </div>
          <div className="text-center">
            <div className="border-t border-black pt-1.5 font-semibold">
              HOD / Dean Signature
            </div>
            <p className="text-[10px] text-neutral-600 mt-0.5">
              Department Seal &amp; Date
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
