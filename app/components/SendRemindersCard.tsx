"use client";

import React, { useState } from "react";
import { BellRing, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { ThemedSelect } from "@/app/components/ui/themed-select";

export default function SendRemindersCard({
  upcomingCountTwoDays,
  upcomingCountSevenDays,
}: {
  upcomingCountTwoDays: number;
  upcomingCountSevenDays: number;
}) {
  const [daysAhead, setDaysAhead] = useState<number>(2);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{
    matchedMeetings: number;
    emailsSent: number;
  } | null>(null);

  const handleSendReminders = async () => {
    setSending(true);
    try {
      const res = await fetch("/api/reminders/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysAhead }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to send reminders.");
        return;
      }

      setLastResult({
        matchedMeetings: data.matchedMeetings,
        emailsSent: data.emailsSent,
      });

      if (data.matchedMeetings === 0) {
        toast.info(`No upcoming mentoring meetings in the next ${daysAhead} day(s).`);
      } else {
        toast.success(
          `Sent ${data.emailsSent} reminder email(s) for ${data.matchedMeetings} upcoming meeting(s).`
        );
      }
    } catch (error) {
      console.error("Failed to send reminders:", error);
      toast.error("Network error while sending reminders.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/15 text-foreground">
            <BellRing className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base">
              Upcoming Mentoring Reminders
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Email students and mentors before Scheduled or Next Mentoring dates
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="text-xs shrink-0">
          {upcomingCountTwoDays} in 48h · {upcomingCountSevenDays} in 7d
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Window:</span>
          <div className="w-44">
            <ThemedSelect
              ariaLabel="Reminder window"
              value={String(daysAhead)}
              onChange={(val) => setDaysAhead(Number(val))}
              disabled={sending}
              triggerClassName="h-9 bg-background py-1.5 text-xs font-medium"
              options={[
                { value: "0", label: "Today only" },
                { value: "2", label: "Next 2 days (48h)" },
                { value: "7", label: "Next 7 days" },
              ]}
            />
          </div>

          {lastResult && (
            <span className="inline-flex items-center gap-1 text-foreground font-medium ml-1">
              <MailCheck className="size-3.5 text-primary" />
              {lastResult.emailsSent} sent ({lastResult.matchedMeetings} meeting
              {lastResult.matchedMeetings === 1 ? "" : "s"})
            </span>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleSendReminders}
          disabled={sending}
          className="gap-2"
        >
          {sending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <BellRing className="size-4" />
              Send Reminder Emails
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
