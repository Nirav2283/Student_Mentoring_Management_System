"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Bold,
  CheckCircle2,
  Copy,
  Eye,
  Italic,
  List,
  Loader2,
  Mail,
  RotateCcw,
  Send,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { trackedFetch } from "@/app/lib/trackedFetch";
import type { PlanSnapshotData } from "@/app/lib/billingSchema";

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

interface InviteHistoryRow {
  InviteSID: string;
  RecipientEmailNormalized: string;
  ExpiresAt: string;
  ConsumedAt: string | null;
  RevokedAt: string | null;
  CreatedAt: string;
  BillingOrders: {
    OrderSID: string;
    InvoiceNumber: string;
    BuyerInstitution: string;
    BuyerName: string;
    PlanSnapshot: PlanSnapshotData;
  };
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

const DEFAULT_SUBJECT =
  "Welcome to { System name } — Activate your { Plan name } account for { College name }";

const DEFAULT_BODY = `<p>Dear <strong>{ Admin name }</strong>,</p>
<p>Thank you for choosing <strong>{ System name }</strong> for <strong>{ College name }</strong>. Your payment for Invoice <strong>{ Invoice number }</strong> ({ Plan name } · { Billing cycle } · { Amount }) has been verified.</p>
<p>Please click the button below to complete your college onboarding form and activate your admin account:</p>
<p>{ Activation link }</p>
<p>If you need any assistance, reach out to us at { Support email } or visit { Website }.</p>
<p>Warm regards,<br/><strong>{ System name } Team</strong></p>`;

export function ActivationEmailClient() {
  const searchParams = useSearchParams();
  const orderParam = searchParams.get("order");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [orders, setOrders] = useState<PaidOrderOption[]>([]);
  const [invites, setInvites] = useState<InviteHistoryRow[]>([]);

  const [selectedOrderSid, setSelectedOrderSid] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [bodyHtml, setBodyHtml] = useState(DEFAULT_BODY);
  const [previewMode, setPreviewMode] = useState(false);
  const [lastSentUrl, setLastSentUrl] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/activation-email");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load activation email data");
        return;
      }
      const paidOrders: PaidOrderOption[] = data.orders || [];
      setOrders(paidOrders);
      setInvites(data.invites || []);

      if (orderParam) {
        const match = paidOrders.find((o) => o.OrderSID === orderParam);
        if (match) {
          setSelectedOrderSid(match.OrderSID);
          setRecipientEmail(
            match.Colleges?.Email || match.BuyerEmailNormalized || ""
          );
        }
      }
    } catch {
      toast.error("Failed to load activation email data");
    } finally {
      setLoading(false);
    }
  }, [orderParam]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (editorRef.current && !previewMode && editorRef.current.innerHTML !== bodyHtml) {
      editorRef.current.innerHTML = bodyHtml;
    }
  }, [previewMode, bodyHtml]);

  const handleSelectOrder = (orderSid: string) => {
    setSelectedOrderSid(orderSid);
    const match = orders.find((o) => o.OrderSID === orderSid);
    if (match) {
      setRecipientEmail(match.Colleges?.Email || match.BuyerEmailNormalized || "");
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

  const handleReset = () => {
    setSubject(DEFAULT_SUBJECT);
    setBodyHtml(DEFAULT_BODY);
    if (editorRef.current) {
      editorRef.current.innerHTML = DEFAULT_BODY;
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderSid) {
      toast.error("Please select a college / paid order");
      return;
    }
    setSending(true);
    setLastSentUrl(null);
    try {
      const currentBody = editorRef.current ? editorRef.current.innerHTML : bodyHtml;
      const res = await trackedFetch("/api/super-admin/activation-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderSid: selectedOrderSid,
          recipientEmail,
          subject,
          bodyHtml: currentBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to send activation email");
        return;
      }
      toast.success(`Activation email sent to ${data.recipientEmail}`);
      setLastSentUrl(data.activationUrl);
      await loadData();
    } catch {
      toast.error("Failed to send activation email");
    } finally {
      setSending(false);
    }
  };

  const selectedOrder = orders.find((o) => o.OrderSID === selectedOrderSid);

  const previewHtml = React.useMemo(() => {
    if (!selectedOrder) return bodyHtml;
    const snap = selectedOrder.PlanSnapshot;
    const amt = `₹${Math.round(selectedOrder.AmountDueMinor / 100).toLocaleString("en-IN")}`;
    return bodyHtml
      .replace(/\{\s*College name\s*\}/gi, selectedOrder.Colleges?.CollegeName || selectedOrder.BuyerInstitution)
      .replace(/\{\s*Admin name\s*\}/gi, selectedOrder.BuyerName)
      .replace(/\{\s*College email\s*\}/gi, recipientEmail || selectedOrder.BuyerEmailNormalized)
      .replace(/\{\s*Plan name\s*\}/gi, snap?.planName || "Standard")
      .replace(/\{\s*Billing cycle\s*\}/gi, snap?.billingCycle || "Yearly")
      .replace(/\{\s*Amount\s*\}/gi, amt)
      .replace(/\{\s*Invoice number\s*\}/gi, selectedOrder.InvoiceNumber)
      .replace(
        /\{\s*Activation link\s*\}/gi,
        `<span style="display:inline-block;padding:8px 16px;background:#111827;color:#fff;border-radius:6px;font-weight:600;">Activate Mentora Account</span>`
      )
      .replace(/\{\s*System name\s*\}/gi, "Mentora")
      .replace(/\{\s*Support email\s*\}/gi, "support@mentora.app")
      .replace(/\{\s*Website\s*\}/gi, typeof window !== "undefined" ? window.location.origin : "");
  }, [bodyHtml, selectedOrder, recipientEmail]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Send Activation Email
        </h1>
        <p className="text-sm text-muted-foreground">
          Select a paid college deal, customize the activation email template with dynamic placeholders, and send the onboarding link.
        </p>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSend} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>
                  College / Paid Deal <span className="text-red-600">*</span>
                </Label>
                <ThemedSelect
                  value={selectedOrderSid}
                  onChange={handleSelectOrder}
                  options={orders.map((o) => ({
                    value: o.OrderSID,
                    label: `${o.Colleges?.CollegeName || o.BuyerInstitution} — ${o.InvoiceNumber} (${o.PlanSnapshot?.planName})`,
                  }))}
                  placeholder={loading ? "Loading paid colleges..." : "Select college..."}
                />
              </div>

              <div className="space-y-1.5">
                <Label>
                  College Email (Auto-fetched) <span className="text-red-600">*</span>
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

            <div className="space-y-1.5">
              <Label>
                Subject <span className="text-red-600">*</span>
              </Label>
              <Input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject..."
              />
            </div>

            <div className="space-y-2">
              <Label>
                Description / Email Body <span className="text-red-600">*</span>
              </Label>
              <div className="overflow-hidden rounded-lg border border-input bg-background">
                {/* Editor Toolbar */}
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

              {/* Clickable Placeholder Chips */}
              <div className="flex flex-wrap gap-2 pt-2">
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

            {lastSentUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>
                    Email sent! Activation URL:{" "}
                    <span className="font-mono underline break-all">{lastSentUrl}</span>
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(lastSentUrl);
                    toast.success("Activation link copied");
                  }}
                  className="h-7 gap-1.5"
                >
                  <Copy className="size-3.5" />
                  Copy Link
                </Button>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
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
                    Submit & Send Email
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Sent Invites History */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Mail className="size-4 text-primary" />
            Activation Invite History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {invites.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No activation emails sent yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>College & Invoice</TableHead>
                  <TableHead>Recipient Email</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Sent At</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((inv) => {
                  const isConsumed = Boolean(inv.ConsumedAt);
                  const isRevoked = Boolean(inv.RevokedAt);
                  const isExpired = new Date(inv.ExpiresAt) < new Date();
                  return (
                    <TableRow key={inv.InviteSID}>
                      <TableCell>
                        <div className="font-medium text-sm">
                          {inv.BillingOrders.BuyerInstitution}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {inv.BillingOrders.InvoiceNumber}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        {inv.RecipientEmailNormalized}
                      </TableCell>
                      <TableCell className="text-xs">
                        {inv.BillingOrders.PlanSnapshot?.planName} (
                        {inv.BillingOrders.PlanSnapshot?.billingCycle})
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(inv.CreatedAt).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        {isConsumed ? (
                          <Badge variant="success">Activated</Badge>
                        ) : isRevoked ? (
                          <Badge variant="secondary">Superseded</Badge>
                        ) : isExpired ? (
                          <Badge variant="destructive">Expired</Badge>
                        ) : (
                          <Badge variant="warning">Pending Activation</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
