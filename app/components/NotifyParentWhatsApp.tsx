"use client";

import React, { useState } from "react";
import { MessageCircle, Loader2, ExternalLink, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { buildWhatsAppUrl, formatWhatsAppNumber } from "@/app/lib/whatsapp";
import { Button } from "@/app/components/ui/button";
import { Textarea } from "@/app/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/app/components/ui/alert-dialog";

export type WhatsAppLanguage = "English" | "Hindi" | "Gujarati";

export interface NotifyParentWhatsAppProps {
  parentMobileNo: string | null | undefined;
  studentName: string;
  mentorName?: string;
  collegeName?: string;
  dateOfMentoring?: string | null;
  nextMentoringDate?: string | null;
  attendanceStatus?: "PRESENT" | "ABSENT" | string | null;
  stressLevel?: "LOW" | "MEDIUM" | "HIGH" | string | null;
  agenda?: string | null;
  issuesDiscussed?: string | null;
  description?: string | null;
  absentRemarks?: string | null;
  compact?: boolean;
}

export function NotifyParentWhatsAppButton({
  parentMobileNo,
  studentName,
  mentorName,
  collegeName,
  dateOfMentoring,
  nextMentoringDate,
  attendanceStatus,
  stressLevel,
  agenda,
  issuesDiscussed,
  description,
  absentRemarks,
  compact = false,
}: NotifyParentWhatsAppProps) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<WhatsAppLanguage>("English");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);

  const normalizedNumber = formatWhatsAppNumber(parentMobileNo);
  const isDisabled = !normalizedNumber;

  const generateDraft = async (selectedLang: WhatsAppLanguage) => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/mentor/whatsapp-parent-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName,
          mentorName,
          collegeName,
          dateOfMentoring,
          nextMentoringDate,
          attendanceStatus:
            attendanceStatus === "PRESENT" || attendanceStatus === "ABSENT"
              ? attendanceStatus
              : null,
          stressLevel:
            stressLevel === "LOW" ||
            stressLevel === "MEDIUM" ||
            stressLevel === "HIGH"
              ? stressLevel
              : null,
          agenda,
          issuesDiscussed,
          description,
          absentRemarks,
          language: selectedLang,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to generate WhatsApp draft.");
        return;
      }
      setDraft(data.messageText);
    } catch {
      toast.error("Network error while drafting message.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen && !draft) {
      void generateDraft(language);
    }
  };

  const handleLanguageChange = (nextLang: WhatsAppLanguage) => {
    setLanguage(nextLang);
    void generateDraft(nextLang);
  };

  const handleSendWhatsApp = () => {
    const textToSend = draft.trim();
    if (!textToSend) {
      toast.warning("Please generate or enter a message first.");
      return;
    }
    const url = buildWhatsAppUrl(parentMobileNo, textToSend);
    if (!url) {
      toast.error("Valid 10-digit parent mobile number is required.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  if (isDisabled) {
    return (
      <span
        className="text-[11px] text-muted-foreground"
        title="No parent mobile number recorded for this student"
      >
        No parent phone
      </span>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant={compact ? "outline" : "default"}
          size="sm"
          className={
            compact
              ? "gap-1.5 text-xs border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
              : "gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
          }
        >
          <MessageCircle className="size-3.5" />
          Notify Parent on WhatsApp
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5 text-emerald-600" />
            Notify Parent on WhatsApp
          </AlertDialogTitle>
          <AlertDialogDescription>
            Sending to <strong>{parentMobileNo}</strong> for{" "}
            <strong>{studentName}</strong>. Confidential Staff Remarks are never
            included.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Message Language
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
              {(["English", "Hindi", "Gujarati"] as WhatsAppLanguage[]).map(
                (lang) => (
                  <button
                    key={lang}
                    type="button"
                    disabled={loading}
                    onClick={() => handleLanguageChange(lang)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                      language === lang
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lang}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="relative">
            <Textarea
              rows={5}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                loading
                  ? `Drafting supportive ${language} message...`
                  : "Review or edit your WhatsApp message..."
              }
              disabled={loading}
              className="text-sm leading-relaxed"
            />
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-md bg-background/70">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Preparing {language} summary...
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void generateDraft(language)}
              className="gap-1.5 text-xs text-muted-foreground"
            >
              <Sparkles className="size-3.5" />
              Regenerate in {language}
            </Button>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            type="button"
            disabled={loading || !draft.trim()}
            onClick={handleSendWhatsApp}
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <ExternalLink className="size-4" />
            Open WhatsApp
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
