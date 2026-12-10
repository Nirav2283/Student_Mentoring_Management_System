"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import {
  AlertCircle,
  ChevronDown,
  Loader2,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from "lucide-react";

const QUICK_PROMPTS = [
  "Give me an overview of college mentoring stats",
  "Which students currently have no assigned mentor?",
  "Show mentoring sessions with HIGH stress or ABSENT status",
  "Show mentors and their active mentee count",
];

function formatErrorMessage(error: Error | undefined): string | null {
  if (!error) return null;
  try {
    const parsed = JSON.parse(error.message);
    if (typeof parsed?.error === "string") return parsed.error;
  } catch {
    // Not JSON; fall through to raw message
  }
  return error.message || "Something went wrong while contacting the AI assistant.";
}

function sanitizeInternalRoutes(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(\/admin\/[^)\s]+\)/g, "$1")
    .replace(/\/admin\/[a-zA-Z0-9/_-]+/g, "");
}

function renderInlineSegments(text: string): React.ReactNode[] {
  const cleaned = sanitizeInternalRoutes(text);
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = cleaned.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1.5 py-0.5 text-[12px] font-mono text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = parseTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isTableLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.includes("|", 1);
}

type ContentBlock =
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "bullet"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "spacer" };

function parseContentBlocks(text: string): ContentBlock[] {
  const lines = text.split("\n");
  const blocks: ContentBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (
      isTableLine(line) &&
      i + 1 < lines.length &&
      isTableSeparatorRow(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableLine(lines[i])) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (!trimmed) {
      blocks.push({ type: "spacer" });
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      blocks.push({ type: "bullet", text: trimmed.slice(2) });
    } else {
      blocks.push({ type: "paragraph", text: line });
    }

    i++;
  }

  return blocks;
}

function FormattedMessageText({ text }: { text: string }) {
  const blocks = parseContentBlocks(text);

  return (
    <div className="space-y-2 text-sm leading-relaxed break-words">
      {blocks.map((block, i) => {
        if (block.type === "spacer") {
          return <div key={i} className="h-0.5" />;
        }

        if (block.type === "table") {
          return (
            <div
              key={i}
              className="w-full overflow-x-auto rounded-xl border border-border bg-background my-1"
            >
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-muted/70 border-b border-border">
                    {block.headers.map((header, hi) => (
                      <th
                        key={hi}
                        className="px-3 py-2 font-semibold text-foreground whitespace-nowrap"
                      >
                        {renderInlineSegments(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-muted/40 transition-colors">
                      {block.headers.map((_, ci) => (
                        <td
                          key={ci}
                          className="px-3 py-2 text-foreground/90 whitespace-nowrap"
                        >
                          {renderInlineSegments(row[ci] ?? "—")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "bullet") {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 size-1.5 rounded-full bg-primary shrink-0" />
              <div className="flex-1">{renderInlineSegments(block.text)}</div>
            </div>
          );
        }

        return <p key={i}>{renderInlineSegments(block.text)}</p>;
      })}
    </div>
  );
}

export default function AdminAiChat({ collegeName }: { collegeName?: string }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/admin/chat" }),
    []
  );

  const { messages, sendMessage, status, error, setMessages, stop, clearError } =
    useChat({ transport });

  const isBusy = status === "submitted" || status === "streaming";
  const friendlyError = formatErrorMessage(error);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status, open]);

  const handleSend = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isBusy) return;

    if (!textToSend) setInput("");
    if (error) clearError();

    await sendMessage({ text: trimmed });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSend();
  };

  return (
    <>
      {/* Curved Floating Popup */}
      {open && (
        <div
          role="dialog"
          aria-label="Mentora Admin AI Assistant"
          className={`fixed bottom-22 right-4 sm:right-6 z-50 flex flex-col rounded-3xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in-0 slide-in-from-bottom-4 duration-200 transition-[width,height] ${
            expanded
              ? "w-[calc(100vw-2rem)] sm:w-[640px] h-[min(680px,calc(100vh-7.5rem))]"
              : "w-[calc(100vw-2rem)] sm:w-[400px] h-[min(540px,calc(100vh-7.5rem))]"
          }`}
        >
          {/* Top Colored Curved Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-full bg-white p-1.5 flex items-center justify-center shrink-0 shadow-xs">
                <img
                  src="/Mentora_Logo.svg"
                  alt="Mentora AI"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold leading-tight truncate">
                  Mentora AI
                </h3>
                <p className="text-[11px] opacity-80 truncate">
                  {collegeName ? collegeName : "Admin Data Assistant"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stop();
                    clearError();
                    setMessages([]);
                  }}
                  className="p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                  title="Clear conversation"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="hidden sm:inline-flex p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                title={expanded ? "Compact view" : "Expand view"}
              >
                {expanded ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-background"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-2 py-6 space-y-4">
                <div className="size-11 rounded-2xl bg-primary/15 text-foreground flex items-center justify-center">
                  <Sparkles className="size-5" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h4 className="font-bold text-foreground text-sm">
                    Ask anything about your mentoring data
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Look up students, mentors, unassigned rosters, stress alerts,
                    and session attendance instantly.
                  </p>
                </div>

                <div className="w-full space-y-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="w-full text-left text-xs px-3.5 py-2.5 rounded-2xl border border-border bg-card hover:bg-muted/60 hover:border-primary/50 transition-colors text-foreground cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => {
                const isUser = message.role === "user";
                const hasVisibleText = message.parts.some(
                  (part) => part.type === "text" && part.text.trim().length > 0
                );
                if (!hasVisibleText) return null;

                return (
                  <div
                    key={message.id}
                    className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="size-7 rounded-full bg-card border border-border p-1 flex items-center justify-center shrink-0 mt-0.5">
                        <img
                          src="/Mentora_Logo.svg"
                          alt="Mentora AI"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}

                    <div
                      className={`rounded-2xl px-3.5 py-2.5 space-y-2 ${
                        isUser
                          ? "max-w-[82%] bg-primary text-primary-foreground rounded-br-sm"
                          : "max-w-[90%] bg-card border border-border text-foreground rounded-bl-sm shadow-xs overflow-hidden"
                      }`}
                    >
                      {message.parts.map((part, idx) => {
                        if (part.type === "text") {
                          if (!part.text) return null;
                          return isUser ? (
                            <p key={idx} className="text-sm whitespace-pre-wrap">
                              {part.text}
                            </p>
                          ) : (
                            <FormattedMessageText key={idx} text={part.text} />
                          );
                        }

                        return null;
                      })}
                    </div>

                    {isUser && (
                      <div className="size-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center shrink-0 mt-0.5">
                        <User className="size-3.5" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isBusy &&
              !(
                messages[messages.length - 1]?.role === "assistant" &&
                messages[messages.length - 1]?.parts.some(
                  (part) => part.type === "text" && part.text.trim().length > 0
                )
              ) && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground pl-9">
                  <Loader2 className="size-3.5 animate-spin text-foreground" />
                  <span>Thinking...</span>
                </div>
              )}

            {friendlyError && (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="font-semibold">Unable to complete request</p>
                  <p>{friendlyError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Rounded Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-border bg-card px-3 py-2.5 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 h-9 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              disabled={isBusy}
            />
            {isBusy ? (
              <button
                type="button"
                onClick={() => stop()}
                className="size-9 rounded-full border border-border bg-background hover:bg-muted text-foreground flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="Stop generating"
              >
                <Square className="size-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="size-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="Send message"
              >
                <Send className="size-4" />
              </button>
            )}
          </form>
        </div>
      )}

      {/* Bottom-Right Circular Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Minimize AI chat" : "Open AI chat"}
        title={open ? "Minimize AI chat (Esc)" : "Open Mentora AI (Ctrl+J)"}
        className="fixed bottom-5 right-4 sm:right-6 z-50 size-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer border border-black/10"
      >
        {open ? (
          <ChevronDown className="size-6" />
        ) : (
          <div className="size-10 rounded-full bg-white p-1.5 flex items-center justify-center shadow-xs">
            <img
              src="/Mentora_Logo.svg"
              alt="Mentora AI"
              className="w-full h-full object-contain"
            />
          </div>
        )}
      </button>
    </>
  );
}
