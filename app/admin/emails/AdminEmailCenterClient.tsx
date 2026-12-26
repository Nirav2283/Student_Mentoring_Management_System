"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Bold,
  ChevronDown,
  Eye,
  GraduationCap,
  History,
  Italic,
  List,
  Loader2,
  RotateCcw,
  Send,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { Textarea } from "@/app/components/ui/textarea";
import { trackedFetch } from "@/app/lib/trackedFetch";

type Audience = "MENTORS" | "STUDENTS" | "CUSTOM";

interface DepartmentOption {
  DepartmentSID: string;
  DepartmentName: string;
}

interface MentorOption {
  sid: string;
  name: string;
  email: string;
  departmentSid: string;
  departmentName: string;
}

interface StudentOption {
  sid: string;
  name: string;
  email: string;
  enrollmentNo: string;
  currentSem: number | null;
  departmentSid: string;
  departmentName: string;
}

const PLACEHOLDER_CHIPS = [
  "{ Name }",
  "{ Email }",
  "{ College name }",
  "{ Department }",
  "{ System name }",
  "{ Support email }",
  "{ Website }",
];

const TEMPLATES = [
  {
    id: "announcement",
    label: "General Announcement",
    subject: "Important Notice from { College name }",
    body: `<p>Dear <strong>{ Name }</strong>,</p>
<p>This is an important announcement for the <strong>{ Department }</strong> department at <strong>{ College name }</strong>.</p>
<p>[Write your message here]</p>
<p>For any queries, please contact us at { Support email }.</p>
<p>Warm regards,<br/><strong>{ College name } Admin</strong></p>`,
  },
  {
    id: "session",
    label: "Session Reminder",
    subject: "Upcoming Mentoring Session Reminder — { College name }",
    body: `<p>Dear <strong>{ Name }</strong>,</p>
<p>This is a friendly reminder regarding your upcoming mentoring session on <strong>{ System name }</strong> for the <strong>{ Department }</strong> department.</p>
<p>Please ensure your mentoring updates and attendance are recorded on time.</p>
<p>Regards,<br/><strong>{ College name } Admin</strong></p>`,
  },
  {
    id: "meeting",
    label: "Meeting Invite",
    subject: "Meeting Invitation — { Department }, { College name }",
    body: `<p>Dear <strong>{ Name }</strong>,</p>
<p>You are invited to attend a meeting scheduled by <strong>{ College name }</strong>.</p>
<ul>
<li><strong>Date:</strong> [DD/MM/YYYY]</li>
<li><strong>Time:</strong> [HH:MM AM/PM]</li>
<li><strong>Venue / Link:</strong> [Room or Meeting URL]</li>
</ul>
<p>Regards,<br/><strong>{ College name } Admin</strong></p>`,
  },
  {
    id: "blank",
    label: "Blank",
    subject: "",
    body: "<p></p>",
  },
];

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

interface MultiSelectOption {
  value: string;
  label: string;
  sublabel: string;
}

function MultiSelectDropdown({
  placeholder,
  options,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  emptyText,
}: {
  placeholder: string;
  options: MultiSelectOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onSelectAll: (values: string[]) => void;
  onClear: () => void;
  emptyText: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.sublabel.toLowerCase().includes(q)
    );
  }, [options, query]);

  const selectedOptions = useMemo(
    () => options.filter((o) => selected.includes(o.value)),
    [options, selected]
  );

  return (
    <div ref={containerRef} className="relative space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background transition-colors hover:bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        <span
          className={
            selected.length === 0 ? "text-muted-foreground" : "font-medium"
          }
        >
          {selected.length === 0
            ? placeholder
            : `${selected.length} of ${options.length} selected`}
        </span>
        <ChevronDown
          className={`size-4 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border bg-background shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 p-2.5">
            <Input
              placeholder="Search recipients..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 max-w-xs text-xs"
            />
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() =>
                  onSelectAll(filteredOptions.map((o) => o.value))
                }
              >
                Select All
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={onClear}
              >
                Clear
              </Button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                      checked ? "bg-primary/5" : "hover:bg-muted/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(opt.value)}
                      className="size-4 shrink-0 accent-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-foreground truncate">
                        {opt.label}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {opt.sublabel}
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {selectedOptions.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedOptions.map((opt) => (
            <span
              key={opt.value}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-foreground"
            >
              <span className="max-w-[200px] truncate">{opt.label}</span>
              <button
                type="button"
                onClick={() => onToggle(opt.value)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Remove ${opt.label}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const AUDIENCE_TABS: Array<{
  id: Audience;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "MENTORS", label: "Mentors", icon: UserCheck },
  { id: "STUDENTS", label: "Students", icon: GraduationCap },
  { id: "CUSTOM", label: "Custom Emails", icon: Users },
];

export function AdminEmailCenterClient() {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [collegeName, setCollegeName] = useState("College");
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);

  const [audience, setAudience] = useState<Audience>("MENTORS");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [selectedMentorSids, setSelectedMentorSids] = useState<string[]>([]);
  const [selectedStudentSids, setSelectedStudentSids] = useState<string[]>([]);
  const [customEmails, setCustomEmails] = useState("");

  const [subject, setSubject] = useState(TEMPLATES[0].subject);
  const [bodyHtml, setBodyHtml] = useState(TEMPLATES[0].body);
  const [previewMode, setPreviewMode] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/admin/emails");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load recipients");
        return;
      }
      setDepartments(data.departments || []);
      setMentors(data.mentors || []);
      setStudents(data.students || []);
      setCollegeName(data.collegeName || "College");
    } catch {
      toast.error("Failed to load recipients");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (
      editorRef.current &&
      !previewMode &&
      editorRef.current.innerHTML !== bodyHtml
    ) {
      editorRef.current.innerHTML = bodyHtml;
    }
  }, [previewMode, bodyHtml]);

  const filteredMentors = useMemo(
    () =>
      mentors.filter(
        (m) =>
          departmentFilter === "ALL" || m.departmentSid === departmentFilter
      ),
    [mentors, departmentFilter]
  );

  const filteredStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          departmentFilter === "ALL" || s.departmentSid === departmentFilter
      ),
    [students, departmentFilter]
  );

  const applyTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setSubject(tpl.subject);
    setBodyHtml(tpl.body);
    if (editorRef.current) {
      editorRef.current.innerHTML = tpl.body;
    }
  };

  const execFormat = (command: string) => {
    if (previewMode) return;
    document.execCommand(command, false);
    if (editorRef.current) {
      setBodyHtml(editorRef.current.innerHTML);
    }
  };

  const insertPlaceholder = (chip: string) => {
    if (previewMode) {
      setBodyHtml((prev) => `${prev} ${chip}`);
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const inserted = document.execCommand("insertText", false, ` ${chip} `);
    if (!inserted) {
      el.innerHTML = `${el.innerHTML} ${chip}`;
    }
    setBodyHtml(el.innerHTML);
  };

  const toggleMentor = (sid: string) => {
    setSelectedMentorSids((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const toggleStudent = (sid: string) => {
    setSelectedStudentSids((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const currentBody = editorRef.current
        ? editorRef.current.innerHTML
        : bodyHtml;
      const res = await trackedFetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          mentorSids: selectedMentorSids,
          studentSids: selectedStudentSids,
          customEmails: customEmails || null,
          subject,
          bodyHtml: currentBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to send email");
        return;
      }
      if (data.failedCount > 0) {
        toast.warning(
          `Sent ${data.sentCount} email(s), ${data.failedCount} failed.`
        );
      } else {
        toast.success(`Sent ${data.sentCount} email(s) successfully.`);
      }
    } catch {
      toast.error("Failed to send email");
    } finally {
      setSending(false);
    }
  };

  const previewHtml = useMemo(() => {
    return bodyHtml
      .replace(/\{\s*Name\s*\}/gi, audience === "MENTORS" ? "Prof. Mentor" : "Student Name")
      .replace(/\{\s*Email\s*\}/gi, "user@college.edu.in")
      .replace(/\{\s*College name\s*\}/gi, collegeName)
      .replace(/\{\s*Department\s*\}/gi, "Computer Engineering")
      .replace(/\{\s*System name\s*\}/gi, "Mentora")
      .replace(/\{\s*Support email\s*\}/gi, "admin@college.edu.in")
      .replace(
        /\{\s*Website\s*\}/gi,
        typeof window !== "undefined" ? window.location.origin : ""
      );
  }, [bodyHtml, audience, collegeName]);

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Email Center
          </h1>
          <p className="text-sm text-muted-foreground">
            Send announcements, mentoring session reminders, meeting invites, or notices to your mentors and students.
          </p>
        </div>
        <Link href="/admin/email-history">
          <Button variant="outline" className="gap-2">
            <History className="size-4" />
            Email History
          </Button>
        </Link>
      </div>

      <Card className="rounded-2xl">
        <CardContent className="p-6">
          <form onSubmit={handleSend} className="space-y-6">
            {/* Audience Tabs */}
            <div className="space-y-2">
              <Label>
                Select Recipients <RequiredStar />
              </Label>
              <div className="flex flex-wrap gap-2">
                {AUDIENCE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = audience === tab.id;
                  return (
                    <Button
                      key={tab.id}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() => setAudience(tab.id)}
                      className="gap-2"
                    >
                      <Icon className="size-4" />
                      {tab.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Recipient Dropdowns */}
            {loading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Loading recipients...
              </div>
            ) : audience === "MENTORS" ? (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/70 bg-muted/20 p-4 md:grid-cols-[240px_1fr]">
                <div className="space-y-1.5">
                  <Label>Filter by Department</Label>
                  <ThemedSelect
                    value={departmentFilter}
                    onChange={setDepartmentFilter}
                    options={[
                      { value: "ALL", label: "All Departments" },
                      ...departments.map((d) => ({
                        value: d.DepartmentSID,
                        label: d.DepartmentName,
                      })),
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Select Mentors <RequiredStar />
                  </Label>
                  <MultiSelectDropdown
                    placeholder="Select one or more mentors..."
                    options={filteredMentors.map((m) => ({
                      value: m.sid,
                      label: m.name,
                      sublabel: `${m.departmentName} · ${m.email}`,
                    }))}
                    selected={selectedMentorSids}
                    onToggle={toggleMentor}
                    onSelectAll={(vals) => setSelectedMentorSids(vals)}
                    onClear={() => setSelectedMentorSids([])}
                    emptyText="No mentors found in the selected department."
                  />
                </div>
              </div>
            ) : audience === "STUDENTS" ? (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/70 bg-muted/20 p-4 md:grid-cols-[240px_1fr]">
                <div className="space-y-1.5">
                  <Label>Filter by Department</Label>
                  <ThemedSelect
                    value={departmentFilter}
                    onChange={setDepartmentFilter}
                    options={[
                      { value: "ALL", label: "All Departments" },
                      ...departments.map((d) => ({
                        value: d.DepartmentSID,
                        label: d.DepartmentName,
                      })),
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Select Students <RequiredStar />
                  </Label>
                  <MultiSelectDropdown
                    placeholder="Select one or more students..."
                    options={filteredStudents.map((s) => ({
                      value: s.sid,
                      label: `${s.name}${s.enrollmentNo ? ` (${s.enrollmentNo})` : ""}`,
                      sublabel: `${s.departmentName}${s.currentSem ? ` · Sem ${s.currentSem}` : ""} · ${s.email}`,
                    }))}
                    selected={selectedStudentSids}
                    onToggle={toggleStudent}
                    onSelectAll={(vals) => setSelectedStudentSids(vals)}
                    onClear={() => setSelectedStudentSids([])}
                    emptyText="No students found in the selected department."
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5 rounded-xl border border-border/70 bg-muted/20 p-4">
                <Label>
                  Custom Recipient Emails (comma or new line separated){" "}
                  <RequiredStar />
                </Label>
                <Textarea
                  rows={2}
                  value={customEmails}
                  onChange={(e) => setCustomEmails(e.target.value)}
                  placeholder="mentor@college.edu.in, student@college.edu.in"
                />
              </div>
            )}

            {/* Ready-made Templates */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Ready-made Templates
              </Label>
              <div className="flex flex-wrap gap-2">
                {TEMPLATES.map((tpl) => (
                  <Button
                    key={tpl.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => applyTemplate(tpl.id)}
                  >
                    {tpl.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div className="space-y-1.5">
              <Label>
                Subject <RequiredStar />
              </Label>
              <Input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject..."
              />
            </div>

            {/* Rich Editor */}
            <div className="space-y-2">
              <Label>
                Description / Email Body <RequiredStar />
              </Label>
              <div className="overflow-hidden rounded-xl border border-input bg-background">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => execFormat("bold")}
                      title="Bold"
                    >
                      <Bold className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => execFormat("italic")}
                      title="Italic"
                    >
                      <Italic className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => execFormat("insertUnorderedList")}
                      title="Bullet List"
                    >
                      <List className="size-4" />
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewMode ? "default" : "outline"}
                    onClick={() => setPreviewMode((v) => !v)}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <Eye className="size-3.5" />
                    {previewMode ? "Edit Body" : "Preview"}
                  </Button>
                </div>

                {previewMode ? (
                  <div
                    className="min-h-[220px] p-4 text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                ) : (
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={(e) => setBodyHtml(e.currentTarget.innerHTML)}
                    className="min-h-[220px] p-4 text-sm leading-relaxed focus:outline-none"
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {PLACEHOLDER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => insertPlaceholder(chip)}
                    className="cursor-pointer rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => applyTemplate("blank")}
                className="gap-1.5"
              >
                <RotateCcw className="size-4" />
                Reset
              </Button>
              <Button type="submit" disabled={sending} className="gap-1.5">
                {sending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    Send Email
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
