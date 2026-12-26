"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Captions,
  CaptionsOff,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Send,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { FeatureLockedNotice } from "@/app/components/LimitReachedModal";

interface Turn {
  role: "user" | "assistant";
  text: string;
}

interface TranscriptEntry {
  role: "user" | "assistant";
  speaker: string;
  text: string;
}

interface SavedIntake {
  IntakeSID: string;
  Transcript: TranscriptEntry[] | string;
  MentoringMeetingAgenda: string | null;
  IssuesDiscussed: string | null;
  StudentSummary: string | null;
  StressLevel: "LOW" | "MEDIUM" | "HIGH" | null;
  LearnerType: "FAST" | "AVERAGE" | "ADVANCED" | null;
  CreatedAt: string;
}

function normalizeTranscript(raw: SavedIntake["Transcript"]): TranscriptEntry[] {
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && typeof item.text === "string");
  }
  if (typeof raw === "string") {
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const colonIdx = line.indexOf(":");
        const speaker = colonIdx > 0 ? line.slice(0, colonIdx).trim() : "Speaker";
        const text = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line.trim();
        return {
          role: speaker === "Mentora AI" ? "assistant" : "user",
          speaker,
          text,
        };
      });
  }
  return [];
}

type CallStatus = "idle" | "ai_speaking" | "listening" | "processing" | "saving";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

const SILENCE_WAIT_SECONDS = 3;

function isEndCallCommand(text: string): boolean {
  const normalized = text.toLowerCase().trim();
  if (!normalized) return false;
  return (
    /\b(cut|end|stop|close|finish|disconnect|leave|exit|quit|drop|cancel)\s+(this|the|my|our)?\s*(call|session|meeting|chat|mentoring)\b/i.test(
      normalized
    ) ||
    /\b(hang\s*up|cut\s+it\s+now|end\s+it\s+now|stop\s+the\s+call|end\s+this\s+now)\b/i.test(
      normalized
    )
  );
}

export default function PreMentoringVoicePage() {
  const entitlements = usePlanEntitlements();
  if (entitlements && !entitlements.features.aiVoiceCheckIn) {
    return (
      <FeatureLockedNotice
        featureName="AI Voice Pre-Mentoring"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
        showUpgradeLink={false}
      />
    );
  }
  return <PreMentoringVoicePageInner />;
}

function PreMentoringVoicePageInner() {
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [savedIntake, setSavedIntake] = useState<SavedIntake | null>(null);

  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [messages, setMessages] = useState<Turn[]>([]);
  const [callSeconds, setCallSeconds] = useState(0);

  const [voiceMuted, setVoiceMuted] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [showTranscriptPanel, setShowTranscriptPanel] = useState(false);

  const [activeSubtitle, setActiveSubtitle] = useState<{
    speaker: "Mentora AI" | "You";
    text: string;
  } | null>(null);
  const [silenceCountdown, setSilenceCountdown] = useState<number | null>(null);
  const [typedFallback, setTypedFallback] = useState("");

  // Mutable refs for reliable callbacks inside timers & browser speech events
  const callStatusRef = useRef<CallStatus>("idle");
  const messagesRef = useRef<Turn[]>([]);
  const voiceMutedRef = useRef(false);
  const isMountedRef = useRef(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const ignoreRecognitionEndRef = useRef(false);
  const committedBufferRef = useRef("");
  const currentSessionFinalRef = useRef("");
  const liveAnswerRef = useRef("");

  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speechWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // MediaRecorder + AudioContext fallback refs (for browsers without SpeechRecognition)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const updateCallStatus = (status: CallStatus) => {
    callStatusRef.current = status;
    if (isMountedRef.current) setCallStatus(status);
  };

  const clearSilenceTimers = useCallback(() => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (isMountedRef.current) setSilenceCountdown(null);
  }, []);

  const stopListeningHardware = useCallback(() => {
    clearSilenceTimers();
    ignoreRecognitionEndRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore if already stopped
    }
    recognitionRef.current = null;

    if (vadRafRef.current !== null) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => { });
      audioContextRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, [clearSilenceTimers]);

  const stopAllAudioAndTimers = useCallback(() => {
    stopListeningHardware();
    if (speechWatchdogRef.current) {
      clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [stopListeningHardware]);

  useEffect(() => {
    isMountedRef.current = true;
    const loadExisting = async () => {
      try {
        const res = await fetch("/api/student/pre-mentoring/complete", {
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok && data.pendingIntake && isMountedRef.current) {
          setSavedIntake(data.pendingIntake);
        }
      } catch (err) {
        console.error("Failed to load pre-mentoring status:", err);
      } finally {
        if (isMountedRef.current) setLoadingInitial(false);
      }
    };
    loadExisting();

    return () => {
      isMountedRef.current = false;
      stopAllAudioAndTimers();
    };
  }, [stopAllAudioAndTimers]);

  // Call duration timer
  useEffect(() => {
    if (callStatus === "idle") {
      setCallSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [callStatus]);

  const completeAndSaveCall = useCallback(
    async (finalMessages: Turn[]) => {
      stopAllAudioAndTimers();
      const studentTurns = finalMessages.filter(
        (m) => m.role === "user" && m.text.trim().length > 0
      );

      if (studentTurns.length === 0) {
        updateCallStatus("idle");
        setActiveSubtitle(null);
        return;
      }

      updateCallStatus("saving");
      try {
        const res = await fetch("/api/student/pre-mentoring/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: finalMessages }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          toast.error(data.message || "Could not save pre-mentoring brief.");
          updateCallStatus("idle");
          return;
        }

        if (isMountedRef.current) {
          setSavedIntake(data.intake);
          setActiveSubtitle(null);
          updateCallStatus("idle");
          toast.success(
            "Pre-mentoring voice session saved! Your mentor can now see it."
          );
        }
      } catch (err) {
        console.error("Error saving pre-mentoring session:", err);
        toast.error("Network error while saving pre-mentoring brief.");
        updateCallStatus("idle");
      }
    },
    [stopAllAudioAndTimers]
  );

  const startListeningLoopRef = useRef<() => void>(() => { });

  const speakThenContinue = useCallback(
    (text: string, updatedMessages: Turn[], intakeDone: boolean) => {
      stopListeningHardware();
      updateCallStatus("ai_speaking");
      setActiveSubtitle({ speaker: "Mentora AI", text });

      const finishSpeaking = () => {
        if (speechWatchdogRef.current) {
          clearTimeout(speechWatchdogRef.current);
          speechWatchdogRef.current = null;
        }
        if (!isMountedRef.current || callStatusRef.current !== "ai_speaking") return;

        if (intakeDone) {
          completeAndSaveCall(updatedMessages);
        } else {
          startListeningLoopRef.current();
        }
      };

      if (
        voiceMutedRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        // Leave subtitle visible briefly when muted so student can read it
        speechWatchdogRef.current = setTimeout(finishSpeaking, 2800);
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      utterance.pitch = 1.0;
      utterance.onend = finishSpeaking;
      utterance.onerror = finishSpeaking;

      // Safety fallback in case a browser fails to fire utterance.onend
      const fallbackMs = Math.max(5000, text.length * 95);
      speechWatchdogRef.current = setTimeout(finishSpeaking, fallbackMs);

      window.speechSynthesis.speak(utterance);
    },
    [completeAndSaveCall, stopListeningHardware]
  );

  const sendStudentAnswerAndGetNext = useCallback(
    async (answerText: string) => {
      const cleaned = answerText.trim();
      if (!cleaned) return;

      stopListeningHardware();
      updateCallStatus("processing");
      setActiveSubtitle({ speaker: "You", text: cleaned });

      const updatedWithUser: Turn[] = [
        ...messagesRef.current,
        { role: "user", text: cleaned },
      ];
      messagesRef.current = updatedWithUser;
      setMessages(updatedWithUser);

      if (isEndCallCommand(cleaned)) {
        await completeAndSaveCall(updatedWithUser);
        return;
      }

      try {
        const res = await fetch("/api/student/pre-mentoring/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: updatedWithUser }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          toast.error(data.message || "AI could not respond. Listening again...");
          startListeningLoopRef.current();
          return;
        }

        if (data.shouldEndCall) {
          await completeAndSaveCall(updatedWithUser);
          return;
        }

        const updatedWithAi: Turn[] = [
          ...updatedWithUser,
          { role: "assistant", text: data.reply },
        ];
        messagesRef.current = updatedWithAi;
        setMessages(updatedWithAi);

        speakThenContinue(data.reply, updatedWithAi, Boolean(data.isIntakeComplete));
      } catch (err) {
        console.error("Failed to get next question:", err);
        toast.error("Connection issue. Please speak again.");
        startListeningLoopRef.current();
      }
    },
    [completeAndSaveCall, speakThenContinue, stopListeningHardware]
  );

  const resetSilenceTimer = useCallback(
    (onTimeout: () => void) => {
      clearSilenceTimers();

      let remaining = SILENCE_WAIT_SECONDS;
      setSilenceCountdown(remaining);

      countdownIntervalRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining >= 1 && isMountedRef.current) {
          setSilenceCountdown(remaining);
        }
      }, 1000);

      silenceTimeoutRef.current = setTimeout(() => {
        clearSilenceTimers();
        onTimeout();
      }, SILENCE_WAIT_SECONDS * 1000);
    },
    [clearSilenceTimers]
  );

  const startAudioFallbackLoop = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (callStatusRef.current !== "listening") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      let speechDetected = false;

      recorder.onstop = async () => {
        if (callStatusRef.current !== "listening") return;
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        stopListeningHardware();

        if (!speechDetected || audioBlob.size < 800) {
          startListeningLoopRef.current();
          return;
        }

        updateCallStatus("processing");
        try {
          const formData = new FormData();
          formData.append("messages", JSON.stringify(messagesRef.current));
          formData.append("audio", audioBlob, "answer.webm");

          const res = await fetch("/api/student/pre-mentoring/chat", {
            method: "POST",
            body: formData,
          });
          const data = await res.json();

          if (!res.ok || !data.success) {
            toast.error(data.message || "Could not hear clearly. Please speak again.");
            startListeningLoopRef.current();
            return;
          }

          const userText = data.transcribedUserText || "(Voice answer)";
          const updatedWithUser: Turn[] = [
            ...messagesRef.current,
            { role: "user", text: userText },
          ];
          messagesRef.current = updatedWithUser;
          setMessages(updatedWithUser);

          if (data.shouldEndCall || isEndCallCommand(userText)) {
            await completeAndSaveCall(updatedWithUser);
            return;
          }

          const updated: Turn[] = [
            ...updatedWithUser,
            { role: "assistant", text: data.reply },
          ];
          messagesRef.current = updated;
          setMessages(updated);
          speakThenContinue(data.reply, updated, Boolean(data.isIntakeComplete));
        } catch (err) {
          console.error("Audio upload error:", err);
          startListeningLoopRef.current();
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();

      // Simple Web Audio silence detection (7s silence after speaking)
      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastSpeechAt = 0;

      const checkVolume = () => {
        if (callStatusRef.current !== "listening") return;
        analyser.getByteTimeDomainData(dataArray);
        let peak = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = Math.abs(dataArray[i] - 128);
          if (v > peak) peak = v;
        }

        const now = Date.now();
        if (peak > 12) {
          speechDetected = true;
          lastSpeechAt = now;
          setActiveSubtitle({
            speaker: "You",
            text: "Listening to your voice...",
          });
          resetSilenceTimer(() => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
              mediaRecorderRef.current.stop();
            }
          });
        } else if (speechDetected && now - lastSpeechAt >= SILENCE_WAIT_SECONDS * 1000) {
          return;
        }

        vadRafRef.current = requestAnimationFrame(checkVolume);
      };

      vadRafRef.current = requestAnimationFrame(checkVolume);
    } catch (err) {
      console.error("Microphone error:", err);
      toast.error("Microphone access blocked. You can type your reply below.");
    }
  }, [completeAndSaveCall, resetSilenceTimer, speakThenContinue, stopListeningHardware]);

  const startListeningLoop = useCallback(() => {
    if (!isMountedRef.current || callStatusRef.current === "idle") return;

    stopListeningHardware();
    updateCallStatus("listening");
    committedBufferRef.current = "";
    currentSessionFinalRef.current = "";
    liveAnswerRef.current = "";

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      startAudioFallbackLoop();
      return;
    }

    const launchRecognition = () => {
      if (callStatusRef.current !== "listening") return;

      ignoreRecognitionEndRef.current = false;
      currentSessionFinalRef.current = "";

      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const segment = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalText += segment + " ";
          } else {
            interimText += segment;
          }
        }

        currentSessionFinalRef.current = finalText.trim();
        const combined = [committedBufferRef.current, finalText.trim(), interimText.trim()]
          .filter(Boolean)
          .join(" ")
          .trim();

        liveAnswerRef.current = combined;
        if (combined) {
          setActiveSubtitle({ speaker: "You", text: combined });

          // Cut the call immediately if a finalized voice phrase requests ending the call
          if (finalText.trim() && isEndCallCommand(combined)) {
            const answerToCommit = combined;
            if (callStatusRef.current === "listening") {
              sendStudentAnswerAndGetNext(answerToCommit);
            }
            return;
          }

          resetSilenceTimer(() => {
            const answerToCommit = liveAnswerRef.current.trim();
            if (answerToCommit && callStatusRef.current === "listening") {
              sendStudentAnswerAndGetNext(answerToCommit);
            }
          });
        }
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed") {
          toast.error("Microphone permission blocked. Allow mic access or type below.");
          ignoreRecognitionEndRef.current = true;
        } else if (event.error === "audio-capture" || event.error === "service-not-allowed") {
          ignoreRecognitionEndRef.current = true;
          startAudioFallbackLoop();
        }
      };

      recognition.onend = () => {
        if (
          !ignoreRecognitionEndRef.current &&
          callStatusRef.current === "listening"
        ) {
          if (currentSessionFinalRef.current) {
            committedBufferRef.current = [
              committedBufferRef.current,
              currentSessionFinalRef.current,
            ]
              .filter(Boolean)
              .join(" ")
              .trim();
          }
          try {
            launchRecognition();
          } catch {
            // Ignore rapid restart error
          }
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        // Ignore if already started
      }
    };

    launchRecognition();
  }, [
    resetSilenceTimer,
    sendStudentAnswerAndGetNext,
    startAudioFallbackLoop,
    stopListeningHardware,
  ]);

  useEffect(() => {
    startListeningLoopRef.current = startListeningLoop;
  }, [startListeningLoop]);

  const handleJoinCall = async () => {
    setSavedIntake(null);
    messagesRef.current = [];
    setMessages([]);
    updateCallStatus("processing");
    setActiveSubtitle({ speaker: "Mentora AI", text: "Connecting voice session..." });

    try {
      const res = await fetch("/api/student/pre-mentoring/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [] }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error(data.message || "Could not start voice call.");
        updateCallStatus("idle");
        setActiveSubtitle(null);
        return;
      }

      const initialMessages: Turn[] = [{ role: "assistant", text: data.reply }];
      messagesRef.current = initialMessages;
      setMessages(initialMessages);

      speakThenContinue(data.reply, initialMessages, false);
    } catch (err) {
      console.error("Failed to start call:", err);
      toast.error("Network error starting voice call.");
      updateCallStatus("idle");
      setActiveSubtitle(null);
    }
  };

  const handleToggleVoiceMute = () => {
    const nextMuted = !voiceMuted;
    setVoiceMuted(nextMuted);
    voiceMutedRef.current = nextMuted;
    if (nextMuted && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleEndCall = async () => {
    const pendingLive = liveAnswerRef.current.trim();
    const allMessages =
      pendingLive && callStatusRef.current === "listening"
        ? [...messagesRef.current, { role: "user" as const, text: pendingLive }]
        : messagesRef.current;

    await completeAndSaveCall(allMessages);
  };

  const studentAnswerCount = messages.filter((m) => m.role === "user").length;

  if (loadingInitial) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading pre-mentoring voice room...</span>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Pre-Mentoring AI Voice Meeting
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Hands-free initial check-in call.
          </p>
        </div>
      </div>

      {/* Saved Brief View (When idle and savedIntake exists) */}
      {savedIntake && callStatus === "idle" && (
        <Card className="border-border shadow-sm">
          <CardHeader className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <CardTitle className="text-base">
                  Pre-Mentoring Voice Brief Saved
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Recorded {new Date(savedIntake.CreatedAt).toLocaleString()} · Ready for your physical mentoring session
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleJoinCall}
              className="gap-2 shrink-0"
            >
              <RefreshCw className="size-4" />
              Start New Voice Call
            </Button>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge
                variant={
                  savedIntake.StressLevel === "HIGH"
                    ? "destructive"
                    : savedIntake.StressLevel === "MEDIUM"
                      ? "warning"
                      : "success"
                }
                className="whitespace-nowrap px-3 py-1 rounded-full"
              >
                Stress: {savedIntake.StressLevel || "N/A"}
              </Badge>
              <Badge
                variant="secondary"
                className="whitespace-nowrap px-3 py-1 rounded-full"
              >
                Learner: {savedIntake.LearnerType || "N/A"}
              </Badge>
            </div>

            {savedIntake.MentoringMeetingAgenda && (
              <div className="rounded-xl bg-muted/50 border border-border p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Suggested Session Agenda
                </p>
                <p className="text-sm font-medium text-foreground">
                  {savedIntake.MentoringMeetingAgenda}
                </p>
              </div>
            )}

            {savedIntake.IssuesDiscussed && (
              <div className="rounded-xl bg-muted/50 border border-border p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Key Topics Extracted
                </p>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {savedIntake.IssuesDiscussed}
                </p>
              </div>
            )}

            <details className="rounded-xl border border-border bg-muted/30 overflow-hidden">
              <summary className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-foreground cursor-pointer hover:bg-muted/50 transition-colors">
                View Full Voice Transcript
              </summary>
              <div className="px-4 py-3 border-t border-border bg-card space-y-2.5 max-h-64 overflow-y-auto">
                {normalizeTranscript(savedIntake.Transcript).length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    No transcript entries recorded.
                  </p>
                ) : (
                  normalizeTranscript(savedIntake.Transcript).map((entry, idx) => {
                    const isBot = entry.role === "assistant" || entry.speaker === "Mentora AI";
                    return (
                      <div key={idx} className="text-xs leading-relaxed">
                        {entry.speaker && (
                          <span
                            className={`font-bold mr-1.5 ${isBot ? "text-primary" : "text-foreground"
                              }`}
                          >
                            {entry.speaker}:
                          </span>
                        )}
                        <span className="text-muted-foreground">{entry.text}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </details>
          </CardContent>
        </Card>
      )}

      {/* Pre-Join Lobby Card */}
      {!savedIntake && callStatus === "idle" && (
        <div className="rounded-3xl bg-zinc-950 text-white border border-zinc-800 shadow-2xl overflow-hidden">
          <div className="p-8 sm:p-14 flex flex-col items-center text-center space-y-6">
            <div className="size-24 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/25 ring-8 ring-primary/15">
              <PhoneCall className="size-10" />
            </div>

            <div className="space-y-2 max-w-lg">
              {/* <Badge className="bg-primary/20 text-primary border-primary/30 hover:bg-primary/20">
                Hands-Free Voice Call · Live Subtitles Enabled
              </Badge> */}
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight pt-1">
                Join Initial Pre-Mentoring Call
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Mentora AI will greet you and ask a few brief voice questions about your
                academics, stress, and goals. Simply speak naturally.
              </p>
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleJoinCall}
              className="gap-2.5 px-8 h-12 rounded-full text-base font-bold shadow-lg shadow-primary/25"
            >
              <Mic className="size-5" />
              Join Voice Call Now
            </Button>
          </div>
        </div>
      )}

      {/* Active Meeting / Call Stage */}
      {callStatus !== "idle" && (
        <div className="rounded-3xl bg-zinc-950 text-white border border-zinc-800 shadow-2xl overflow-hidden flex flex-col">
          {/* Top Meeting Bar */}
          <div className="px-5 py-3.5 border-b border-zinc-800/80 bg-zinc-900/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <span className="size-2.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Voice Call
              </span>
              <span className="text-zinc-600">|</span>
              <span className="text-xs font-mono text-zinc-300">
                {formatCallDuration(callSeconds)}
              </span>
              <span className="text-zinc-600 hidden sm:inline">|</span>
              <span className="text-xs text-zinc-400 hidden sm:inline">
                Answered: {studentAnswerCount}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubtitlesOn((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${subtitlesOn
                  ? "bg-primary text-primary-foreground"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  }`}
              >
                {subtitlesOn ? <Captions className="size-3.5" /> : <CaptionsOff className="size-3.5" />}
                <span>Subtitles {subtitlesOn ? "ON" : "OFF"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTranscriptPanel((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${showTranscriptPanel
                  ? "bg-zinc-700 text-white"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  }`}
              >
                <MessageSquareText className="size-3.5" />
                <span>History ({messages.length})</span>
              </button>
            </div>
          </div>

          {/* Center Video/Audio Call Grid + Optional Side History */}
          <div className="flex flex-col lg:flex-row min-h-[380px]">
            <div className="flex-1 p-6 flex flex-col justify-between relative">
              {/* Two Participant Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-auto py-4">
                {/* Mentora AI Tile */}
                <div
                  className={`rounded-2xl bg-zinc-900 border p-6 flex flex-col items-center justify-center gap-4 min-h-[200px] transition-all ${callStatus === "ai_speaking"
                    ? "border-primary ring-2 ring-primary/40 shadow-lg shadow-primary/10"
                    : "border-zinc-800"
                    }`}
                >
                  <div
                    className={`size-20 rounded-full flex items-center justify-center transition-all ${callStatus === "ai_speaking"
                      ? "bg-white scale-105 ring-8 ring-primary/35"
                      : (callStatus === "processing" && messages.length === 0) ||
                          callStatus === "saving"
                        ? "bg-zinc-800 text-primary"
                        : "bg-white/95"
                      }`}
                  >
                    {(callStatus === "processing" && messages.length === 0) ||
                      callStatus === "saving" ? (
                      <Loader2 className="size-9 animate-spin" />
                    ) : (
                      <img
                        src="/Mentora_Logo.svg"
                        alt="Mentora AI"
                        className="size-12 object-contain"
                      />
                    )}
                  </div>
                  <div className="text-center space-y-1">
                    <p className="font-bold text-sm text-white flex items-center justify-center gap-1.5">
                      Mentora AI
                      {callStatus === "ai_speaking" && (
                        <AudioLines className="size-4 text-primary animate-pulse" />
                      )}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {callStatus === "ai_speaking"
                        ? "Speaking..."
                        : callStatus === "processing" && messages.length === 0
                          ? "Connecting..."
                          : callStatus === "saving"
                            ? "Saving brief to database..."
                            : "Connected"}
                    </p>
                  </div>
                </div>

                {/* Student Tile */}
                <div
                  className={`rounded-2xl bg-zinc-900 border p-6 flex flex-col items-center justify-center gap-4 min-h-[200px] transition-all ${callStatus === "listening"
                    ? "border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-500/10"
                    : "border-zinc-800"
                    }`}
                >
                  <div
                    className={`size-20 rounded-full flex items-center justify-center relative transition-all ${callStatus === "listening"
                      ? "bg-emerald-500/20 text-emerald-400 ring-8 ring-emerald-500/15"
                      : "bg-zinc-800 text-zinc-300"
                      }`}
                  >
                    <User className="size-9" />
                    <span
                      className={`absolute -bottom-1 -right-1 size-7 rounded-full flex items-center justify-center border-2 border-zinc-900 ${callStatus === "listening"
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-700 text-zinc-300"
                        }`}
                    >
                      {callStatus === "listening" ? (
                        <Mic className="size-3.5" />
                      ) : (
                        <MicOff className="size-3.5" />
                      )}
                    </span>
                  </div>
                  <div className="text-center space-y-1">
                    <p className="font-bold text-sm text-white">You (Student)</p>
                    <p className="text-xs text-zinc-400">
                      {callStatus === "listening"
                        ? silenceCountdown !== null
                          ? `Pause detected · next in ${silenceCountdown}s`
                          : "Mic live — speak naturally"
                        : "Waiting for Mentora AI"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Live Subtitles Box */}
              {subtitlesOn && activeSubtitle && (
                <div className="mt-2 rounded-2xl bg-black/80 backdrop-blur-md border border-zinc-800 px-4 py-3 text-center space-y-1.5">
                  <div className="flex items-center justify-center gap-2">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${activeSubtitle.speaker === "Mentora AI"
                        ? "bg-primary/20 text-primary"
                        : "bg-emerald-500/20 text-emerald-400"
                        }`}
                    >
                      {activeSubtitle.speaker}
                    </span>
                    {callStatus === "listening" && silenceCountdown !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          const text = liveAnswerRef.current.trim();
                          if (text) sendStudentAnswerAndGetNext(text);
                        }}
                        className="text-[11px] font-semibold text-zinc-300 hover:text-white bg-zinc-800 px-2.5 py-0.5 rounded-full cursor-pointer"
                      >
                        Auto-next in {silenceCountdown}s · Send now
                      </button>
                    )}
                  </div>
                  <p className="text-sm sm:text-base text-white leading-relaxed">
                    {activeSubtitle.text}
                  </p>
                </div>
              )}
            </div>

            {/* Optional Collapsible Transcript Side Panel */}
            {showTranscriptPanel && (
              <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-zinc-900/50 p-4 flex flex-col max-h-[380px]">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
                  Call Transcript
                </p>
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {messages.map((m, idx) => (
                    <div key={idx} className="text-xs leading-relaxed">
                      <span
                        className={`font-bold mr-1.5 ${m.role === "assistant" ? "text-primary" : "text-emerald-400"
                          }`}
                      >
                        {m.role === "assistant" ? "Mentora AI:" : "You:"}
                      </span>
                      <span className="text-zinc-300">{m.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Meeting Control Bar */}
          <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-900/80 flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Optional quick text input if student has no working mic */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!typedFallback.trim() || callStatus !== "listening") return;
                const val = typedFallback.trim();
                setTypedFallback("");
                sendStudentAnswerAndGetNext(val);
              }}
              className="flex items-center gap-2 w-full sm:max-w-xs order-2 sm:order-1"
            >
              <input
                type="text"
                value={typedFallback}
                onChange={(e) => setTypedFallback(e.target.value)}
                disabled={callStatus !== "listening"}
                placeholder={
                  callStatus === "listening"
                    ? "No mic? Type answer..."
                    : "Wait for Mentora..."
                }
                className="flex-1 h-9 rounded-full bg-zinc-800 border border-zinc-700 px-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!typedFallback.trim() || callStatus !== "listening"}
                className="size-9 rounded-full bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                title="Send typed answer"
              >
                <Send className="size-3.5" />
              </button>
            </form>

            {/* Primary Circular Meeting Controls */}
            <div className="flex items-center gap-3 order-1 sm:order-2">
              <button
                type="button"
                onClick={handleToggleVoiceMute}
                disabled={callStatus === "saving"}
                title={voiceMuted ? "Unmute AI voice" : "Mute AI voice"}
                className={`size-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${voiceMuted
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30"
                  : "bg-zinc-800 text-white hover:bg-zinc-700 border border-zinc-700"
                  }`}
              >
                {voiceMuted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
              </button>

              <button
                type="button"
                onClick={handleEndCall}
                disabled={callStatus === "saving"}
                title={
                  studentAnswerCount > 0
                    ? "End call & save pre-mentoring brief"
                    : "Leave call"
                }
                className="h-12 px-5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-red-600/25 disabled:opacity-50"
              >
                {callStatus === "saving" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <PhoneOff className="size-4" />
                    <span>{studentAnswerCount > 0 ? "End & Save" : "End Call"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
