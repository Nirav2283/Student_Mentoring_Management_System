"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, AlertCircle, Smile, Meh, Frown, BadgeInfo, ClipboardList, User, Calendar, FileText, Upload, ChevronRight, Search, ChevronDown, BarChart4, UserCheck, MessageSquare, CalendarRange, Info, Save, ChevronsUpDown, Mic, Sparkles, RotateCcw } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { toast } from 'sonner';
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import { NotifyParentWhatsAppButton } from "@/app/components/NotifyParentWhatsApp";
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import {
  DESCRIPTION_MAX_LENGTH,
  MentoringSessionSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";

interface Student {
  StudentSID: string;
  StudentName: string;
  Department: string;
  ParentMobileNo?: string | null;
  StudentMentorSID: string;
  ToDate?: string | null;
}

interface TranscriptEntry {
  role: 'user' | 'assistant';
  speaker: string;
  text: string;
}

interface PreMentoringIntake {
  IntakeSID: string;
  Transcript: TranscriptEntry[] | string;
  MentoringMeetingAgenda: string | null;
  IssuesDiscussed: string | null;
  StudentSummary: string | null;
  StressLevel: string | null;
  LearnerType: string | null;
  CreatedAt: string;
}

function normalizeTranscript(raw: PreMentoringIntake['Transcript']): TranscriptEntry[] {
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && typeof item.text === 'string');
  }
  if (typeof raw === 'string') {
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const colonIdx = line.indexOf(':');
        const speaker = colonIdx > 0 ? line.slice(0, colonIdx).trim() : 'Speaker';
        const text = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line.trim();
        return {
          role: speaker === 'Mentora AI' ? 'assistant' : 'user',
          speaker,
          text,
        };
      });
  }
  return [];
}

const SessionRecordForm = () => {
  const router = useRouter();
  const { navigate } = useNavProgress();
  const entitlements = usePlanEntitlements();
  const canUseVoiceCheckIn = entitlements?.features.aiVoiceCheckIn ?? true;
  const canPolishFeedback = entitlements?.features.aiFeedbackPolish ?? true;
  const canUseWhatsapp = entitlements?.features.aiWhatsappUpdates ?? true;
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingStudents, setFetchingStudents] = useState(true);
  const [fetchingIntake, setFetchingIntake] = useState(false);
  const [loadedIntake, setLoadedIntake] = useState<PreMentoringIntake | null>(null);
  const [intakeChecked, setIntakeChecked] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [polishingField, setPolishingField] = useState<'Description' | 'AbsentRemarks' | null>(null);
  const [undoDrafts, setUndoDrafts] = useState<{ Description?: string; AbsentRemarks?: string }>({});
  const [savedSummary, setSavedSummary] = useState<{
    studentSid?: string;
    studentName: string;
    parentMobileNo: string;
    attendanceStatus: string;
    stressLevel: string;
    dateOfMentoring: string;
    nextMentoringDate: string;
    agenda: string;
    issuesDiscussed: string;
    description: string;
    absentRemarks: string;
  } | null>(null);

  const [formData, setFormData] = useState({
    StudentMentorSID: '',
    DateOfMentoring: new Date().toISOString().split('T')[0],
    ScheduledMeetingDate: '',
    MentoringMeetingAgenda: '',
    IssuesDiscussed: '',
    AttendanceStatus: 'PRESENT',
    AbsentRemarks: '',
    IsParentPresent: false,
    ParentName: '',
    ParentsOpinion: '',
    LearnerType: 'AVERAGE',
    Description: '',
    StaffOpinion: '',
    StressLevel: 'MEDIUM',
    NextMentoringDate: '',
  });

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await trackedFetch('/api/mentor/students');
        const data = await res.json();
        if (data.success) {
          setStudents(data.students);
        } else {
          setMessage({ type: 'error', text: data.message || 'Failed to fetch students' });
          toast.error(data.message || 'Failed to fetch students');
        }
      } catch (error) {
        setMessage({ type: 'error', text: 'Error fetching students' });
        toast.error('Error fetching students. Please refresh the page.');
      } finally {
        setFetchingStudents(false);
      }
    };
    fetchStudents();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    const studentMentorSid = formData.StudentMentorSID;
    if (!studentMentorSid || !canUseVoiceCheckIn) {
      setLoadedIntake(null);
      setIntakeChecked(false);
      return;
    }

    let cancelled = false;
    const loadPreMentoring = async () => {
      setFetchingIntake(true);
      setIntakeChecked(false);
      try {
        const res = await fetch(
          `/api/mentor/pre-mentoring?studentMentorSid=${encodeURIComponent(studentMentorSid)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (cancelled) return;

        if (res.ok && data.success && data.intake) {
          const intake: PreMentoringIntake = data.intake;
          setLoadedIntake(intake);
          setFormData(prev => ({
            ...prev,
            MentoringMeetingAgenda: intake.MentoringMeetingAgenda || '',
            IssuesDiscussed: intake.IssuesDiscussed || '',
            StressLevel: intake.StressLevel || 'MEDIUM',
            LearnerType: intake.LearnerType || 'AVERAGE',
            Description: intake.StudentSummary || '',
          }));
          toast.info('Pre-recorded AI voice mentoring details loaded for review.');
        } else {
          setLoadedIntake(null);
          setFormData(prev => ({
            ...prev,
            MentoringMeetingAgenda: '',
            IssuesDiscussed: '',
            StressLevel: 'MEDIUM',
            LearnerType: 'AVERAGE',
            Description: '',
          }));
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load pre-mentoring intake:', err);
          setLoadedIntake(null);
        }
      } finally {
        if (!cancelled) {
          setFetchingIntake(false);
          setIntakeChecked(true);
        }
      }
    };

    loadPreMentoring();
    return () => {
      cancelled = true;
    };
  }, [formData.StudentMentorSID, canUseVoiceCheckIn]);

  const handlePolishFeedback = async (field: 'Description' | 'AbsentRemarks') => {
    const rawText = formData[field].trim();
    if (rawText.length < 3) {
      toast.warning('Type a rough note first (at least 3 characters) to polish it.');
      return;
    }

    const selectedStudent = students.find(
      (s) => s.StudentMentorSID === formData.StudentMentorSID
    );

    setPolishingField(field);
    try {
      const res = await trackedFetch('/api/mentor/polish-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          field,
          text: rawText,
          studentName: selectedStudent?.StudentName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || 'Could not polish feedback.');
        return;
      }

      setUndoDrafts((prev) => ({ ...prev, [field]: formData[field] }));
      setFormData((prev) => ({ ...prev, [field]: data.polishedText }));
      toast.success('Feedback rewritten into constructive, supportive language.');
    } catch {
      toast.error('Network error while polishing feedback.');
    } finally {
      setPolishingField(null);
    }
  };

  const handleUndoPolish = (field: 'Description' | 'AbsentRemarks') => {
    const previous = undoDrafts[field];
    if (previous === undefined) return;
    setFormData((prev) => ({ ...prev, [field]: previous }));
    setUndoDrafts((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const setAttendance = (status: string) => {
    setFormData(prev => ({
      ...prev,
      AttendanceStatus: status,
      // Clear absent remarks if becoming present
      AbsentRemarks: status === 'PRESENT' ? '' : prev.AbsentRemarks
    }));
  };

  const setParentPresent = (isPresent: boolean) => {
    setFormData(prev => ({
      ...prev,
      IsParentPresent: isPresent,
      // Clear parent details if parent not present
      ParentName: !isPresent ? '' : prev.ParentName,
      ParentsOpinion: !isPresent ? '' : prev.ParentsOpinion
    }));
  };

  const setStress = (level: string) => {
    setFormData(prev => ({ ...prev, StressLevel: level }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setFieldErrors({});

    const parsed = MentoringSessionSchema.safeParse({
      ...formData,
      IntakeSID: loadedIntake?.IntakeSID ?? null,
    });

    if (!parsed.success) {
      const errs = getZodFieldErrors(parsed.error);
      setFieldErrors(errs);
      const firstErr = Object.values(errs)[0] || 'Please fix the highlighted fields';
      setMessage({ type: 'error', text: firstErr });
      toast.warning(firstErr);
      return;
    }

    const activeStudentForCheck = students.find(
      (s) => s.StudentMentorSID === formData.StudentMentorSID
    );
    if (
      formData.NextMentoringDate &&
      activeStudentForCheck?.ToDate &&
      formData.NextMentoringDate > activeStudentForCheck.ToDate
    ) {
      const endMsg = `Next mentoring date cannot be after pairing end date (${activeStudentForCheck.ToDate}).`;
      setFieldErrors({ NextMentoringDate: endMsg });
      setMessage({ type: 'error', text: endMsg });
      toast.warning(endMsg);
      return;
    }

    setLoading(true);

    try {
      const res = await trackedFetch('/api/mentor/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (data.success) {
        const selectedStudent = students.find(
          (s) => s.StudentMentorSID === formData.StudentMentorSID
        );
        setMessage({ type: 'success', text: 'Session recorded successfully!' });
        toast.success('Session recorded successfully!');
        router.refresh();

        const parentPhone = (selectedStudent?.ParentMobileNo || '').trim();
        if (parentPhone) {
          setSavedSummary({
            studentSid: selectedStudent?.StudentSID,
            studentName: selectedStudent?.StudentName || 'Student',
            parentMobileNo: parentPhone,
            attendanceStatus: formData.AttendanceStatus,
            stressLevel: formData.StressLevel,
            dateOfMentoring: formData.DateOfMentoring,
            nextMentoringDate: formData.NextMentoringDate,
            agenda: formData.MentoringMeetingAgenda,
            issuesDiscussed: formData.IssuesDiscussed,
            description: formData.Description,
            absentRemarks: formData.AbsentRemarks,
          });
        } else {
          setTimeout(() => {
            if (selectedStudent?.StudentSID) {
              navigate(`/mentor/students/${selectedStudent.StudentSID}`);
            }
          }, 2000);
        }
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to record session' });
        toast.error(data.message || 'Failed to record session');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 md:px-8 font-sans text-foreground">

      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="hover:text-primary cursor-pointer transition-colors" onClick={() => navigate('/mentor/dashboard')}>Dashboard</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-primary">Detailed Session Record</span>
        </div>

        {/* Page Header */}
        <div className="flex flex-col gap-1 mb-2">
          <h2 className="text-3xl font-black tracking-tight text-foreground">Record Mentoring Session</h2>
          <p className="text-muted-foreground text-sm font-medium">Capture session outcomes and detailed mentor evaluation of student progress.</p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8 pb-12">

          {/* 1. Student Identification */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border flex items-center gap-3">
              <User className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-lg">Student Identification</h3>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-foreground">
                  Select Student<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </label>
                <ThemedSelect
                  name="StudentMentorSID"
                  value={formData.StudentMentorSID}
                  onChange={(val) =>
                    setFormData((prev) => ({ ...prev, StudentMentorSID: val }))
                  }
                  placeholder={fetchingStudents ? 'Loading students...' : 'Select a mentee...'}
                  searchable
                  searchPlaceholder="Search student by name or department..."
                  emptyText="No matching students"
                  error={Boolean(fieldErrors.StudentMentorSID)}
                  leadingIcon={<Search className="w-4 h-4" />}
                  triggerClassName="bg-muted py-3 border-transparent"
                  options={[
                    {
                      value: "",
                      label: fetchingStudents ? 'Loading students...' : 'Select a mentee...',
                    },
                    ...students.map((student) => ({
                      value: student.StudentMentorSID,
                      label: `${student.StudentName} (${student.Department})`,
                    })),
                  ]}
                />
                {fieldErrors.StudentMentorSID && <p className="text-xs font-medium text-red-600">{fieldErrors.StudentMentorSID}</p>}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-foreground">Scheduled Date</label>
                <div className="relative flex items-center">
                  <CalendarRange className="absolute left-3 w-5 h-5 text-primary pointer-events-none" />
                  <input
                    name="ScheduledMeetingDate"
                    value={formData.ScheduledMeetingDate}
                    onChange={handleChange}
                    className="w-full bg-muted border-none rounded-lg py-3 pl-11 pr-4 focus:ring-2 focus:ring-primary/20 cursor-pointer text-sm font-medium"
                    type="date"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-foreground">
                  Session Date (Conducted)<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </label>
                <div className="relative flex items-center">
                  <Calendar className="absolute left-3 w-5 h-5 text-primary pointer-events-none" />
                  <input
                    name="DateOfMentoring"
                    value={formData.DateOfMentoring}
                    onChange={handleChange}
                    className={`w-full bg-muted rounded-lg py-3 pl-11 pr-4 focus:ring-2 focus:ring-primary/20 cursor-pointer text-sm font-medium ${fieldErrors.DateOfMentoring ? 'border border-red-500' : 'border-none'}`}
                    type="date"
                  />
                </div>
                {fieldErrors.DateOfMentoring && <p className="text-xs font-medium text-red-600">{fieldErrors.DateOfMentoring}</p>}
              </div>
            </div>
          </div>

          {/* Pre-Mentoring AI Voice Brief Card */}
          {canUseVoiceCheckIn && fetchingIntake && (
            <div className="bg-card rounded-xl border border-border shadow-sm p-6 flex items-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin text-primary shrink-0" />
              <span className="font-medium">Checking for AI voice pre-mentoring details...</span>
            </div>
          )}

          {canUseVoiceCheckIn && !fetchingIntake && loadedIntake && (
            <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden animate-in fade-in duration-200">
              <div className="p-6 border-b border-border flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <h3 className="font-bold text-lg text-foreground">
                      AI Voice Pre-Mentoring Brief
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Recorded {new Date(loadedIntake.CreatedAt).toLocaleString()} · Pre-filled below for review and editing
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {loadedIntake.StressLevel && (
                    <Badge
                      variant={
                        loadedIntake.StressLevel === 'HIGH'
                          ? 'destructive'
                          : loadedIntake.StressLevel === 'MEDIUM'
                            ? 'warning'
                            : 'success'
                      }
                      className="whitespace-nowrap px-3 py-1 rounded-full"
                    >
                      Stress: {loadedIntake.StressLevel}
                    </Badge>
                  )}
                  {loadedIntake.LearnerType && (
                    <Badge
                      variant="secondary"
                      className="whitespace-nowrap px-3 py-1 rounded-full"
                    >
                      Learner: {loadedIntake.LearnerType}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="p-6 space-y-4">
                {loadedIntake.StudentSummary && (
                  <div className="bg-muted/60 rounded-lg p-4 border border-border">
                    <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                      AI Summary
                    </p>
                    <p className="text-sm text-foreground leading-relaxed">
                      {loadedIntake.StudentSummary}
                    </p>
                  </div>
                )}

                <details className="rounded-lg border border-border bg-muted/30 overflow-hidden group">
                  <summary className="px-4 py-3 text-xs font-bold text-foreground uppercase tracking-wider cursor-pointer flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <span className="flex items-center gap-2">
                      <Mic className="w-4 h-4 text-primary" />
                      Student Voice Transcript
                    </span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-4 py-3 border-t border-border bg-card space-y-2.5 max-h-60 overflow-y-auto">
                    {normalizeTranscript(loadedIntake.Transcript).map((entry, idx) => {
                      const isBot = entry.role === 'assistant' || entry.speaker === 'Mentora AI';
                      return (
                        <div key={idx} className="text-xs leading-relaxed">
                          {entry.speaker && (
                            <span
                              className={`font-bold mr-1.5 ${isBot ? 'text-primary' : 'text-foreground'
                                }`}
                            >
                              {entry.speaker}:
                            </span>
                          )}
                          <span className="text-muted-foreground">{entry.text}</span>
                        </div>
                      );
                    })}
                  </div>
                </details>
              </div>
            </div>
          )}

          {canUseVoiceCheckIn && !fetchingIntake && intakeChecked && !loadedIntake && formData.StudentMentorSID && (
            <div className="bg-card rounded-xl border border-border shadow-sm p-5 flex items-center gap-3 text-sm text-muted-foreground">
              <Info className="w-5 h-5 text-primary shrink-0" />
              <span>
                No AI voice pre-mentoring round recorded for this student yet. You can conduct and save the physical mentoring session normally below.
              </span>
            </div>
          )}

          {/* 2. Discussion Details */}
          <div className="bg-card rounded-xl border border-border shadow-sm">
            <div className="p-6 border-b border-border flex items-center gap-3">
              <ClipboardList className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-lg">Discussion Details</h3>
            </div>
            <div className="p-6 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold">
                    Session Agenda<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <span className="text-[11px] text-muted-foreground">{formData.MentoringMeetingAgenda.length} / 500</span>
                </div>
                <input
                  name="MentoringMeetingAgenda"
                  value={formData.MentoringMeetingAgenda}
                  onChange={handleChange}
                  maxLength={500}
                  required
                  className={`w-full bg-muted rounded-lg py-3 px-4 focus:ring-2 focus:ring-primary/20 text-sm font-medium ${fieldErrors.MentoringMeetingAgenda ? 'border border-red-500' : 'border-none'}`}
                  placeholder="E.g., Academic progress review and internship planning"
                  type="text"
                />
                {fieldErrors.MentoringMeetingAgenda && <p className="text-xs font-medium text-red-600">{fieldErrors.MentoringMeetingAgenda}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold">Issues Discussed & Key Outcomes</label>
                  <span className="text-[11px] text-muted-foreground">{formData.IssuesDiscussed.length} / {DESCRIPTION_MAX_LENGTH}</span>
                </div>
                <textarea
                  name="IssuesDiscussed"
                  value={formData.IssuesDiscussed}
                  onChange={handleChange}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  className={`w-full bg-muted rounded-lg py-3 px-4 focus:ring-2 focus:ring-primary/20 resize-none text-sm font-medium ${fieldErrors.IssuesDiscussed ? 'border border-red-500' : 'border-none'}`}
                  placeholder="Provide a detailed summary of the conversation..."
                  rows={4}
                ></textarea>
                {fieldErrors.IssuesDiscussed && <p className="text-xs font-medium text-red-600">{fieldErrors.IssuesDiscussed}</p>}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold">
                    Attendance Status<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <div className="flex bg-muted p-1 rounded-lg w-fit">
                    <button
                      type="button"
                      onClick={() => setAttendance('PRESENT')}
                      className={`px-6 py-2 rounded-md text-xs font-bold transition-all ${formData.AttendanceStatus === 'PRESENT' ? 'bg-card shadow-sm text-primary' : 'text-muted-foreground'}`}
                    >
                      Present
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendance('ABSENT')}
                      className={`px-6 py-2 rounded-md text-xs font-bold transition-all ${formData.AttendanceStatus === 'ABSENT' ? 'bg-card shadow-sm text-red-600' : 'text-muted-foreground'}`}
                    >
                      Absent
                    </button>
                  </div>
                </div>

                {formData.AttendanceStatus === 'ABSENT' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-sm font-bold text-red-600">
                        Absent Remarks<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                      </label>
                      <div className="flex items-center gap-2">
                        {canPolishFeedback && undoDrafts.AbsentRemarks !== undefined && (
                          <button
                            type="button"
                            onClick={() => handleUndoPolish('AbsentRemarks')}
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Undo
                          </button>
                        )}
                        {canPolishFeedback && (
                          <button
                            type="button"
                            disabled={polishingField !== null || formData.AbsentRemarks.trim().length < 3}
                            onClick={() => handlePolishFeedback('AbsentRemarks')}
                            className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Rewrite rough notes into supportive, student-visible language"
                          >
                            {polishingField === 'AbsentRemarks' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Sparkles className="w-3 h-3 text-primary" />
                            )}
                            Make Constructive
                          </button>
                        )}
                        <span className="text-[11px] text-muted-foreground">{formData.AbsentRemarks.length} / {DESCRIPTION_MAX_LENGTH}</span>
                      </div>
                    </div>
                    <textarea
                      name="AbsentRemarks"
                      value={formData.AbsentRemarks}
                      onChange={handleChange}
                      maxLength={DESCRIPTION_MAX_LENGTH}
                      className={`w-full bg-red-50/50 border rounded-lg py-3 px-4 focus:ring-2 focus:ring-red-200 resize-none text-sm font-medium ${fieldErrors.AbsentRemarks ? 'border-red-500' : 'border-red-100'}`}
                      placeholder="Reason for absence..."
                      rows={2}
                    ></textarea>
                    {fieldErrors.AbsentRemarks && <p className="text-xs font-medium text-red-600">{fieldErrors.AbsentRemarks}</p>}
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold">
                    Learner Type<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <ThemedSelect
                    name="LearnerType"
                    value={formData.LearnerType}
                    onChange={(val) =>
                      setFormData((prev) => ({ ...prev, LearnerType: val }))
                    }
                    triggerClassName="bg-muted py-3 border-transparent"
                    options={[
                      { value: "AVERAGE", label: "Average" },
                      { value: "FAST", label: "Fast" },
                      { value: "ADVANCED", label: "Advanced" },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Parent Details */}
          <div className="bg-card rounded-xl border border-border shadow-sm">
            <div className="p-6 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <UserCheck className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">Parent Details</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">Parent Present?</span>
                <button
                  type="button"
                  onClick={() => setParentPresent(!formData.IsParentPresent)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${formData.IsParentPresent ? 'bg-primary' : 'bg-muted'}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-card transition-transform ${formData.IsParentPresent ? 'translate-x-6' : 'translate-x-1'}`}
                  />
                </button>
              </div>
            </div>

            {formData.IsParentPresent && (
              <div className="p-6 flex flex-col gap-6 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold">
                    Parent Name<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <input
                    name="ParentName"
                    value={formData.ParentName}
                    onChange={handleChange}
                    maxLength={100}
                    className={`w-full bg-muted rounded-lg py-3 px-4 focus:ring-2 focus:ring-primary/20 text-sm font-medium ${fieldErrors.ParentName ? 'border border-red-500' : 'border-none'}`}
                    placeholder="Enter parent's name..."
                    type="text"
                  />
                  {fieldErrors.ParentName && <p className="text-xs font-medium text-red-600">{fieldErrors.ParentName}</p>}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold">Parent&apos;s Opinion / Feedback</label>
                    <span className="text-[11px] text-muted-foreground">{formData.ParentsOpinion.length} / {DESCRIPTION_MAX_LENGTH}</span>
                  </div>
                  <textarea
                    name="ParentsOpinion"
                    value={formData.ParentsOpinion}
                    onChange={handleChange}
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    className={`w-full bg-muted rounded-lg py-3 px-4 focus:ring-2 focus:ring-primary/20 resize-none text-sm font-medium ${fieldErrors.ParentsOpinion ? 'border border-red-500' : 'border-none'}`}
                    placeholder="Capture parent's perspective or concerns..."
                    rows={3}
                  ></textarea>
                  {fieldErrors.ParentsOpinion && <p className="text-xs font-medium text-red-600">{fieldErrors.ParentsOpinion}</p>}
                </div>
              </div>
            )}
            {!formData.IsParentPresent && (
              <div className="p-8 text-center bg-muted/50">
                <p className="text-sm text-muted-foreground font-medium italic">Parental presence not recorded for this session.</p>
              </div>
            )}
          </div>

          {/* 4. Evaluation & Internal Feedback */}
          <div className="bg-card rounded-xl border border-border shadow-sm">
            <div className="p-6 border-b border-border flex items-center gap-3">
              <BarChart4 className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-lg">Evaluation & Feedback</h3>
            </div>
            <div className="p-6 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-sm font-bold">
                    Mentor Feedback on Progress (Description)<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {canPolishFeedback && undoDrafts.Description !== undefined && (
                      <button
                        type="button"
                        onClick={() => handleUndoPolish('Description')}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Undo
                      </button>
                    )}
                    {canPolishFeedback && (
                      <button
                        type="button"
                        disabled={polishingField !== null || formData.Description.trim().length < 3}
                        onClick={() => handlePolishFeedback('Description')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Rewrite rough notes into firm, supportive, actionable feedback"
                      >
                        {polishingField === 'Description' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3 text-primary" />
                        )}
                        Make Constructive
                      </button>
                    )}
                    <span className="text-[11px] text-muted-foreground">{formData.Description.length} / {DESCRIPTION_MAX_LENGTH}</span>
                  </div>
                </div>
                <textarea
                  name="Description"
                  value={formData.Description}
                  onChange={handleChange}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  required
                  className={`w-full bg-muted rounded-lg py-3 px-4 focus:ring-2 focus:ring-primary/20 resize-none text-sm font-medium ${fieldErrors.Description ? 'border border-red-500' : 'border-none'}`}
                  placeholder="Assess achievements since last session..."
                  rows={3}
                ></textarea>
                {fieldErrors.Description && <p className="text-xs font-medium text-red-600">{fieldErrors.Description}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-primary flex items-center gap-2">
                    <UserCheck className="w-5 h-5" />
                    Staff Opinion (Internal Remarks)
                  </label>
                  <span className="text-[11px] text-muted-foreground">{formData.StaffOpinion.length} / {DESCRIPTION_MAX_LENGTH}</span>
                </div>
                <div className="relative">
                  <textarea
                    name="StaffOpinion"
                    value={formData.StaffOpinion}
                    onChange={handleChange}
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    className={`w-full bg-primary/5 border-2 rounded-xl py-3 px-4 focus:ring-2 focus:ring-primary/20 focus:border-primary/30 outline-none transition-all resize-none text-sm font-medium ${fieldErrors.StaffOpinion ? 'border-red-500' : 'border-primary/10'}`}
                    placeholder="Restricted verdict for department review..."
                    rows={4}
                  ></textarea>
                  <div className="absolute top-2 right-3 opacity-10 pointer-events-none">
                    <MessageSquare className="w-12 h-12" />
                  </div>
                </div>
                {fieldErrors.StaffOpinion && <p className="text-xs font-medium text-red-600">{fieldErrors.StaffOpinion}</p>}
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1 italic">Internal staff field - confidential.</p>
              </div>
            </div>
          </div>

          {/* 5. Assessment & Attachments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-card rounded-xl border border-border shadow-sm p-6">
              <div className="flex items-center gap-2 mb-6">
                <Smile className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">Stress Level</h3>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-foreground">
                  Student Stress Evaluation<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </label>
                <ThemedSelect
                  name="StressLevel"
                  value={formData.StressLevel}
                  onChange={(val) =>
                    setFormData((prev) => ({ ...prev, StressLevel: val }))
                  }
                  triggerClassName="bg-muted py-3 border-transparent"
                  options={[
                    { value: "LOW", label: "Low (Stable / Minimal Stress)" },
                    { value: "MEDIUM", label: "Medium (Moderate / Manageable)" },
                    { value: "HIGH", label: "High (Slightly Overwhelmed / High Stress)" },
                  ]}
                />
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">
                  Select the student&apos;s observed stress state.
                </p>
              </div>
            </div>

            {/* <div className="bg-card rounded-xl border border-border shadow-sm p-6">
              <div className="flex items-center gap-2 mb-6">
                <Upload className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">Documents</h3>
              </div>
              <div className="border-2 border-dashed border-[#e0e0e0] rounded-xl p-8 flex flex-col items-center justify-center gap-3 text-center bg-muted/50 hover:bg-primary/5 hover:border-primary transition-all cursor-not-allowed opacity-60">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                 
                </div>
                <p className="text-sm font-bold">Upload supporting files</p>
                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Feature coming soon</p>
              </div>
            </div> */}
          </div>

          {/* 6. Follow Up & Scheduling */}
          <div className="bg-card rounded-xl border border-border shadow-sm p-6 flex flex-col md:flex-row gap-8 items-center">
            <div className="flex flex-col gap-2 w-full md:w-1/2">
              <label className="text-sm font-bold">Schedule Next Session</label>
              <div className="relative flex items-center">
                <CalendarRange className="absolute left-3 w-5 h-5 text-primary pointer-events-none" />
                <input
                  name="NextMentoringDate"
                  value={formData.NextMentoringDate}
                  onChange={handleChange}
                  min={formData.DateOfMentoring || undefined}
                  max={
                    students.find(
                      (s) => s.StudentMentorSID === formData.StudentMentorSID
                    )?.ToDate || undefined
                  }
                  className={`w-full bg-muted rounded-lg py-3 pl-11 focus:ring-2 focus:ring-primary/20 cursor-pointer text-sm font-medium ${fieldErrors.NextMentoringDate ? 'border border-red-500' : 'border-none'}`}
                  type="date"
                />
              </div>
              {students.find(
                (s) => s.StudentMentorSID === formData.StudentMentorSID
              )?.ToDate && (
                  <p className="text-xs text-muted-foreground">
                    Pairing ends on{" "}
                    <span className="font-semibold text-foreground">
                      {new Date(
                        students.find(
                          (s) => s.StudentMentorSID === formData.StudentMentorSID
                        )!.ToDate!
                      ).toLocaleDateString()}
                    </span>
                    . Next mentoring date must be on or before this date.
                  </p>
                )}
              {fieldErrors.NextMentoringDate && <p className="text-xs font-medium text-red-600">{fieldErrors.NextMentoringDate}</p>}
            </div>
            {/* <div className="p-4 bg-primary/5 rounded-xl flex gap-4 w-full md:w-1/2">
              <Info className="w-6 h-6 text-primary" />
              <div>
                <p className="text-xs font-bold text-primary">Auto-Update Trigger</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground font-medium">Saving this record notifies the department head and syncs with the student's personal portal.</p>
              </div>
            </div> */}
          </div>

          {message && (
            <div className={`p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
              <div className="flex items-center gap-3">
                {message.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
                <p className="text-sm font-bold">{message.text}</p>
              </div>
              {savedSummary && message.type === 'success' && (
                <div className="flex flex-wrap items-center gap-2">
                  {canUseWhatsapp && (
                    <NotifyParentWhatsAppButton
                      parentMobileNo={savedSummary.parentMobileNo}
                      studentName={savedSummary.studentName}
                      attendanceStatus={savedSummary.attendanceStatus}
                      stressLevel={savedSummary.stressLevel}
                      dateOfMentoring={savedSummary.dateOfMentoring}
                      nextMentoringDate={savedSummary.nextMentoringDate}
                      agenda={savedSummary.agenda}
                      issuesDiscussed={savedSummary.issuesDiscussed}
                      description={savedSummary.description}
                      absentRemarks={savedSummary.absentRemarks}
                    />
                  )}
                  {savedSummary.studentSid && (
                    <button
                      type="button"
                      onClick={() => navigate(`/mentor/students/${savedSummary.studentSid}`)}
                      className="px-3 py-1.5 rounded-md border border-green-300 bg-white text-xs font-bold text-green-800 hover:bg-green-100 transition-colors"
                    >
                      View Student Profile
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-4 mt-2">
            <button
              className="px-6 py-3 rounded-lg text-sm font-bold text-muted-foreground hover:bg-card transition-colors"
              type="button"
              onClick={() => router.back()}
            >
              Discard
            </button>
            <button
              disabled={loading}
              className="bg-primary hover:bg-primary/90 text-gray px-10 py-3.5 rounded-lg text-sm font-bold shadow-xl shadow-primary/20 flex items-center gap-2 transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              type="submit"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Detailed Record
                </>
              )}
            </button>
          </div>
        </form>
      </div >
    </div >
  );
};

export default SessionRecordForm;
