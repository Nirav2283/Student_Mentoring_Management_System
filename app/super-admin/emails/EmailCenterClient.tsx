"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Bold,
  Building2,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  History,
  Italic,
  List,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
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
import type { PlanSnapshotData } from "@/app/lib/billingSchema";

type Audience = "COLLEGES" | "DEMO_INQUIRIES" | "ACTIVATION_ORDER" | "CUSTOM";

interface PaidOrderOption {
  OrderSID: string;
  InvoiceNumber: string;
  BuyerName: string;
  BuyerInstitution: string;
  BuyerEmailNormalized: string;
  AmountDueMinor: number;
  PlanSnapshot: PlanSnapshotData;
  Colleges: {
    CollegeSID: string;
    CollegeName: string;
    Email: string | null;
  } | null;
}

interface CollegeOption {
  CollegeID: number;
  CollegeSID: string;
  CollegeName: string;
  Email: string | null;
  SubscriptionStatus: string;
}

interface InquiryOption {
  DemoInquirySID: string;
  Name: string;
  Institution: string;
  Email: string;
  RequestedPlan: string | null;
  Status: string;
}

const PLACEHOLDER_CHIPS = [
  "{ College name }",
  "{ Admin name }",
  "{ College email }",
  "{ Plan name }",
  "{ Billing cycle }",
  "{ Amount }",
  "{ Invoice number }",
  "{ Activation link }",
  "{ System name }",
  "{ Support email }",
  "{ Website }",
];

const TEMPLATES = [
  {
    id: "activation",
    label: "Account Activation",
    eventType: "OWNER_ACTIVATION_INVITE",
    subject:
      "Welcome to { System name } — Activate your { Plan name } account for { College name }",
    body: `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>Thank you for choosing <strong>{ System name }</strong> for <strong>{ College name }</strong>. Your payment for Invoice <strong>{ Invoice number }</strong> ({ Plan name } · { Billing cycle } · { Amount }) has been verified.</p>
<p>Please click the button below to complete your college onboarding form and activate your admin account:</p>
<p>{ Activation link }</p>
<p>If you need any assistance, reach out to us at { Support email } or visit { Website }.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`,
  },
  {
    id: "reactivation",
    label: "Plan Change / Reactivation",
    eventType: "COLLEGE_PLAN_UPDATED",
    subject:
      "Your { Plan name } plan is now active — { College name } ({ System name })",
    body: `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>Your payment for Invoice <strong>{ Invoice number }</strong> (<strong>{ Plan name }</strong> · { Billing cycle } · { Amount }) has been verified, and your <strong>{ College name }</strong> workspace on <strong>{ System name }</strong> is now active.</p>
<p>There is <strong>no need to set up a new account</strong> — simply sign in using your existing administrator credentials. All your mentors, students, and mentoring records remain intact.</p>
<p>{ Activation link }</p>
<p>If you have any questions, reach out to us at { Support email }.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`,
  },
  {
    id: "demo",
    label: "Demo Follow-up",
    eventType: "DEMO_FOLLOWUP",
    subject: "Thank you for your demo interest — { System name } for { College name }",
    body: `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>Thank you for reaching out about <strong>{ System name }</strong> for <strong>{ College name }</strong> ({ Plan name }).</p>
<p>We would love to share a quick walkthrough and customized quotation for your campus. Please reply to this email with a convenient time slot.</p>
<p>For any questions, contact us at { Support email }.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`,
  },
  {
    id: "announcement",
    label: "Announcement",
    eventType: "COLLEGE_ANNOUNCEMENT",
    subject: "Important Update from { System name }",
    body: `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>We are writing to share an important update for <strong>{ College name }</strong> on { System name }.</p>
<p>[Write your announcement or maintenance notice here]</p>
<p>If you have any questions, please reach out at { Support email }.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`,
  },
  {
    id: "renewal",
    label: "Renewal Reminder",
    eventType: "RENEWAL_REMINDER",
    subject: "Subscription Renewal Reminder — { College name }",
    body: `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>This is a friendly reminder regarding the upcoming renewal of your <strong>{ System name }</strong> subscription for <strong>{ College name }</strong>.</p>
<p>Please contact us at { Support email } to confirm your renewal and keep your campus workspace running without interruption.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`,
  },
  {
    id: "blank",
    label: "Blank",
    eventType: "CUSTOM_EMAIL",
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
  { id: "COLLEGES", label: "Running Colleges", icon: Building2 },
  { id: "DEMO_INQUIRIES", label: "Demo Inquiries", icon: MessageSquareText },
  { id: "ACTIVATION_ORDER", label: "Account Activation", icon: ShieldCheck },
  { id: "CUSTOM", label: "Custom Emails", icon: Users },
];

export function EmailCenterClient() {
  const searchParams = useSearchParams();
  const orderParam = searchParams.get("order");
  const audienceParam = searchParams.get("audience") as Audience | null;

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [paidOrders, setPaidOrders] = useState<PaidOrderOption[]>([]);
  const [colleges, setColleges] = useState<CollegeOption[]>([]);
  const [inquiries, setInquiries] = useState<InquiryOption[]>([]);

  const [audience, setAudience] = useState<Audience>(
    orderParam || audienceParam === "ACTIVATION_ORDER"
      ? "ACTIVATION_ORDER"
      : audienceParam === "DEMO_INQUIRIES"
        ? "DEMO_INQUIRIES"
        : audienceParam === "CUSTOM"
          ? "CUSTOM"
          : "COLLEGES"
  );
  const [eventType, setEventType] = useState("COLLEGE_ANNOUNCEMENT");

  // Selection state per audience
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>([]);
  const [selectedInquirySids, setSelectedInquirySids] = useState<string[]>([]);
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<string>("ALL");
  const [selectedOrderSid, setSelectedOrderSid] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [customEmails, setCustomEmails] = useState("");

  // Email composer state
  const [subject, setSubject] = useState(TEMPLATES[2].subject);
  const [bodyHtml, setBodyHtml] = useState(TEMPLATES[2].body);
  const [previewMode, setPreviewMode] = useState(false);
  const [lastActivationUrl, setLastActivationUrl] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/emails");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load email center");
        return;
      }
      const loadedOrders: PaidOrderOption[] = data.paidOrders || [];
      setPaidOrders(loadedOrders);
      setColleges(data.colleges || []);
      setInquiries(data.inquiries || []);

      if (orderParam) {
        const match = loadedOrders.find((o) => o.OrderSID === orderParam);
        if (match) {
          setAudience("ACTIVATION_ORDER");
          setEventType("OWNER_ACTIVATION_INVITE");
          setSelectedOrderSid(match.OrderSID);
          setRecipientEmail(
            match.Colleges?.Email || match.BuyerEmailNormalized || ""
          );
          setSubject(TEMPLATES[0].subject);
          setBodyHtml(TEMPLATES[0].body);
        }
      }
    } catch {
      toast.error("Failed to load email center");
    } finally {
      setLoading(false);
    }
  }, [orderParam]);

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

  const collegesWithEmail = useMemo(
    () => colleges.filter((c) => Boolean(c.Email)),
    [colleges]
  );

  const filteredInquiries = useMemo(
    () =>
      inquiries.filter(
        (i) => inquiryStatusFilter === "ALL" || i.Status === inquiryStatusFilter
      ),
    [inquiries, inquiryStatusFilter]
  );

  const applyTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setEventType(tpl.eventType);
    setSubject(tpl.subject);
    setBodyHtml(tpl.body);
    if (editorRef.current) {
      editorRef.current.innerHTML = tpl.body;
    }
  };

  const handleSelectOrder = (orderSid: string) => {
    setSelectedOrderSid(orderSid);
    const match = paidOrders.find((o) => o.OrderSID === orderSid);
    if (match) {
      setRecipientEmail(
        match.Colleges?.Email || match.BuyerEmailNormalized || ""
      );
      if (match.Colleges) {
        applyTemplate("reactivation");
      } else {
        applyTemplate("activation");
      }
    } else {
      setRecipientEmail("");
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

  const toggleCollege = (id: number) => {
    setSelectedCollegeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleInquiry = (sid: string) => {
    setSelectedInquirySids((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setLastActivationUrl(null);
    try {
      const currentBody = editorRef.current
        ? editorRef.current.innerHTML
        : bodyHtml;
      const res = await trackedFetch("/api/super-admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          eventType,
          orderSid: selectedOrderSid || null,
          recipientEmail: recipientEmail || null,
          collegeIds: selectedCollegeIds,
          inquirySids: selectedInquirySids,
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

      if (data.activationUrl) {
        setLastActivationUrl(data.activationUrl);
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
    const selectedOrder = paidOrders.find((o) => o.OrderSID === selectedOrderSid);
    const snap = selectedOrder?.PlanSnapshot;
    const collegeLabel =
      selectedOrder?.Colleges?.CollegeName ||
      selectedOrder?.BuyerInstitution ||
      "Sample College";
    const adminLabel = selectedOrder?.BuyerName || "College Admin";
    const emailLabel = recipientEmail || "admin@college.edu.in";
    const planLabel = snap?.planName || "Standard";
    const cycleLabel = snap?.billingCycle || "Yearly";
    const amountLabel = selectedOrder
      ? `₹${Math.round(selectedOrder.AmountDueMinor / 100).toLocaleString("en-IN")}`
      : "₹9,000";
    const invoiceLabel = selectedOrder?.InvoiceNumber || "INV-202612-0001";

    return bodyHtml
      .replace(/\{\s*College name\s*\}/gi, collegeLabel)
      .replace(/\{\s*Admin name\s*\}/gi, adminLabel)
      .replace(/\{\s*College email\s*\}/gi, emailLabel)
      .replace(/\{\s*Plan name\s*\}/gi, planLabel)
      .replace(/\{\s*Billing cycle\s*\}/gi, cycleLabel)
      .replace(/\{\s*Amount\s*\}/gi, amountLabel)
      .replace(/\{\s*Invoice number\s*\}/gi, invoiceLabel)
      .replace(
        /\{\s*Activation link\s*\}/gi,
        selectedOrder?.Colleges
          ? `<span style="display:inline-block;padding:8px 16px;background:#111827;color:#fff;border-radius:6px;font-weight:600;">Sign In to Mentora</span>`
          : `<span style="display:inline-block;padding:8px 16px;background:#111827;color:#fff;border-radius:6px;font-weight:600;">Activate Mentora Account</span>`
      )
      .replace(/\{\s*System name\s*\}/gi, "Mentora")
      .replace(/\{\s*Support email\s*\}/gi, "support@mentora.app")
      .replace(
        /\{\s*Website\s*\}/gi,
        typeof window !== "undefined" ? window.location.origin : ""
      );
  }, [bodyHtml, paidOrders, selectedOrderSid, recipientEmail]);

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Email Center
          </h1>
          <p className="text-sm text-muted-foreground">
            Send announcements, demo follow-ups, renewal reminders, or account activation emails to running colleges, demo inquiries, or custom addresses.
          </p>
        </div>
        <Link href="/super-admin/email-history">
          <Button variant="outline" className="gap-2">
            <History className="size-4" />
            Email History
          </Button>
        </Link>
      </div>

      <Card className="rounded-2xl">
        <CardContent className="p-6">
          <form onSubmit={handleSend} className="space-y-6">
            {/* Audience Selector */}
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
                      onClick={() => {
                        setAudience(tab.id);
                        if (tab.id === "ACTIVATION_ORDER") {
                          applyTemplate("activation");
                        } else if (tab.id === "DEMO_INQUIRIES") {
                          applyTemplate("demo");
                        } else if (tab.id === "COLLEGES") {
                          applyTemplate("announcement");
                        }
                      }}
                      className="gap-2"
                    >
                      <Icon className="size-4" />
                      {tab.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Audience Picker */}
            {loading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Loading recipients...
              </div>
            ) : audience === "COLLEGES" ? (
              <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-4">
                <Label>
                  Select Running Colleges <RequiredStar />
                </Label>
                <MultiSelectDropdown
                  placeholder="Select one or more running colleges..."
                  options={collegesWithEmail.map((col) => ({
                    value: String(col.CollegeID),
                    label: col.CollegeName,
                    sublabel: col.Email || "",
                  }))}
                  selected={selectedCollegeIds.map(String)}
                  onToggle={(val) => toggleCollege(Number(val))}
                  onSelectAll={(vals) => setSelectedCollegeIds(vals.map(Number))}
                  onClear={() => setSelectedCollegeIds([])}
                  emptyText="No active colleges with an email address found."
                />
              </div>
            ) : audience === "DEMO_INQUIRIES" ? (
              <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_1fr]">
                  <div className="space-y-1.5">
                    <Label>Inquiry Status</Label>
                    <ThemedSelect
                      value={inquiryStatusFilter}
                      onChange={setInquiryStatusFilter}
                      options={[
                        { value: "ALL", label: "All Statuses" },
                        { value: "NEW", label: "New" },
                        { value: "CONTACTED", label: "Contacted" },
                        { value: "CLOSED", label: "Closed" },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Select Demo Inquiries <RequiredStar />
                    </Label>
                    <MultiSelectDropdown
                      placeholder="Select one or more demo inquiries..."
                      options={filteredInquiries.map((inq) => ({
                        value: inq.DemoInquirySID,
                        label: inq.Institution,
                        sublabel: `${inq.Name} · ${inq.Email}`,
                      }))}
                      selected={selectedInquirySids}
                      onToggle={toggleInquiry}
                      onSelectAll={(vals) => setSelectedInquirySids(vals)}
                      onClear={() => setSelectedInquirySids([])}
                      emptyText="No matching demo inquiries found."
                    />
                  </div>
                </div>
              </div>
            ) : audience === "ACTIVATION_ORDER" ? (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/70 bg-muted/20 p-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>
                    Paid Order / College <RequiredStar />
                  </Label>
                  <ThemedSelect
                    value={selectedOrderSid}
                    onChange={handleSelectOrder}
                    options={paidOrders.map((o) => ({
                      value: o.OrderSID,
                      label: `${o.Colleges?.CollegeName || o.BuyerInstitution} — ${o.InvoiceNumber} (${o.PlanSnapshot?.planName})`,
                    }))}
                    placeholder="Select paid order..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Recipient Email (Auto-fetched) <RequiredStar />
                  </Label>
                  <Input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="college-admin@institution.edu"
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
                  placeholder="principal@college1.edu.in, hod@college2.edu.in"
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

            {lastActivationUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>
                    Activation email sent! Link:{" "}
                    <span className="font-mono underline break-all">
                      {lastActivationUrl}
                    </span>
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(lastActivationUrl);
                    toast.success("Activation link copied");
                  }}
                  className="h-7 gap-1.5"
                >
                  <Copy className="size-3.5" />
                  Copy Link
                </Button>
              </div>
            ) : null}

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
