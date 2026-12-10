"use client";

import type React from "react";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, Send, Trash2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { followCitation } from "@/components/citation-focus";
import type { CitationSource } from "@/lib/citations";

// The answer renderer (react-markdown and the thinking orb) stays out of the
// home page bundle until someone reaches for the chat.
const loadAssistantMessage = () =>
  import("@/components/assistant-message").then((mod) => mod.AssistantMessage);
const AssistantMessage = dynamic(loadAssistantMessage, { ssr: false });
const preloadAssistantMessage = () => {
  void loadAssistantMessage();
};

// Utility function for combining class names
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Matches MAX_MESSAGE_LENGTH in app/api/ask/route.ts.
const MAX_QUESTION_LENGTH = 2000;

// --- Message Type Definition ---
interface Message {
  id: number;
  text: string;
  type: "question" | "answer";
}

function isValidMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "number" &&
    Number.isFinite(candidate.id) &&
    typeof candidate.text === "string" &&
    (candidate.type === "question" || candidate.type === "answer")
  );
}

// --- API History Item Type Definition ---
interface ApiHistoryItem {
  role: "user" | "assistant";
  content: string;
}

// Animated particle in the vanish effect
interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  opacity: number;
  /** Its `rgb()` fill, built once here rather than as a new string every frame. */
  color: string;
}

// --- Main AskInput Component ---
export function AskInput({ sources }: { sources: CitationSource[] }) {
  const reduceMotion = useReducedMotion();
  const sourcesById = useMemo(
    () => new Map(sources.map((source) => [source.id, source])),
    [sources],
  );
  // States
  const [isVisible, setIsVisible] = useState(true);
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextId, setNextId] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);

  // Refs
  const messagesViewportRef = useRef<HTMLDivElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const followAnswerRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const isStreamingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const tokenFlushFrameRef = useRef<number | null>(null);
  const focusScrollTimerRef = useRef<number | null>(null);
  const hasHydratedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const newDataRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number | null>(null);

  // --- Load/Save Messages & Visibility Checks ---
  useEffect(() => {
    try {
      const savedMessages = localStorage.getItem("chatMessages");
      const savedNextId = localStorage.getItem("chatNextId");
      let loadedMessages: Message[] = [];

      if (savedMessages) {
        try {
          const parsed: unknown = JSON.parse(savedMessages);
          if (Array.isArray(parsed) && parsed.every(isValidMessage)) {
            loadedMessages = parsed;
            if (parsed.length > 0) preloadAssistantMessage();
            setMessages(parsed);
            setIsTyping(false);
          } else {
            localStorage.removeItem("chatMessages");
          }
        } catch (e) {
          console.error("Failed to parse saved messages", e);
          try {
            localStorage.removeItem("chatMessages");
          } catch {
            // Ignore storage errors (private mode / quota)
          }
        }
      }

      if (savedNextId) {
        try {
          const parsed: unknown = JSON.parse(savedNextId);
          if (typeof parsed === "number" && Number.isInteger(parsed) && parsed >= 0) {
            setNextId(parsed);
          } else {
            const fallbackId = loadedMessages.reduce((max, m) => Math.max(max, m.id + 1), 0);
            setNextId(fallbackId);
            localStorage.removeItem("chatNextId");
          }
        } catch (e) {
          console.error("Failed to parse saved nextId", e);
          setNextId(loadedMessages.reduce((max, m) => Math.max(max, m.id + 1), 0));
          try {
            localStorage.removeItem("chatNextId");
          } catch {
            // Ignore storage errors
          }
        }
      } else if (loadedMessages.length > 0) {
        setNextId(loadedMessages.reduce((max, m) => Math.max(max, m.id + 1), 0));
      }
    } catch {
      // Ignore storage access errors (e.g. disabled storage / restricted iframe)
    }

    return () => {
      hasHydratedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return;
    }
    try {
      const messagesToSave = messages.filter(
        (msg) => msg.text || msg.type === "question",
      );
      if (messagesToSave.length > 0) {
        localStorage.setItem("chatMessages", JSON.stringify(messagesToSave));
      } else {
        localStorage.removeItem("chatMessages");
      }
      localStorage.setItem("chatNextId", JSON.stringify(nextId));
    } catch {
      // Ignore storage errors (private mode / quota exceeded)
    }
  }, [messages, nextId]);

  useEffect(() => {
    // The site footer specifically: the diplomas above it have <footer>s too.
    const footer = document.querySelector("footer.site-footer");
    if (!footer) return;

    const media = window.matchMedia("(max-width: 639px)");
    let observer: IntersectionObserver | undefined;

    const observe = () => {
      observer?.disconnect();
      const offset = media.matches ? 150 : 100;
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return;
          setIsVisible(!entry.isIntersecting);
        },
        { rootMargin: `0px 0px ${offset}px 0px`, threshold: 0 },
      );
      observer.observe(footer);
    };

    observe();
    media.addEventListener("change", observe);
    return () => {
      media.removeEventListener("change", observe);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const viewport = messagesViewportRef.current;
    const list = messageListRef.current;
    if (!viewport || !list) return;
    followAnswerRef.current = true;
    const follow = () => {
      if (followAnswerRef.current) viewport.scrollTop = viewport.scrollHeight;
    };
    follow();
    // Follow the actual expanding bubble, including its animation, while
    // allowing the reader to scroll up without being pulled back down.
    const observer = new ResizeObserver(follow);
    observer.observe(list);
    return () => observer.disconnect();
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        chatContainerRef.current &&
        !chatContainerRef.current.contains(target) &&
        inputRef.current &&
        !inputRef.current.contains(target) &&
        submitButtonRef.current &&
        !submitButtonRef.current.contains(target)
      ) {
        setIsExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isExpanded]);

  // Cleanup active streams, timers, and animation frames on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (tokenFlushFrameRef.current !== null) {
        cancelAnimationFrame(tokenFlushFrameRef.current);
      }
      if (focusScrollTimerRef.current !== null) {
        window.clearTimeout(focusScrollTimerRef.current);
      }
    };
  }, []);

  // --- Vanishing Animation Functions ---

  const draw = useCallback((text: string): number => {
    if (!inputRef.current) return 0;
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext("2d");
    if (!ctx) return 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = inputRef.current.getBoundingClientRect();
    const pixelWidth = Math.floor(rect.width * dpr);
    const pixelHeight = Math.floor(rect.height * dpr);
    if (pixelWidth <= 0 || pixelHeight <= 0) {
      newDataRef.current = [];
      return 0;
    }

    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const computedStyles = getComputedStyle(inputRef.current);
    const fontSize = Number.parseFloat(computedStyles.fontSize);
    const fontFamily = computedStyles.fontFamily;
    const color = computedStyles.color;
    const paddingLeft = Number.parseFloat(computedStyles.paddingLeft);
    const paddingTop = Number.parseFloat(computedStyles.paddingTop);

    ctx.font = `${fontSize}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.fillText(text, paddingLeft, paddingTop + fontSize * 0.75);

    const imageData = ctx.getImageData(0, 0, pixelWidth, pixelHeight);
    const pixelData = imageData.data;
    const particles: Particle[] = [];

    for (let y = 0; y < pixelHeight; y += 2) {
      for (let x = 0; x < pixelWidth; x += 2) {
        const index = (y * pixelWidth + x) * 4;
        if (pixelData[index + 3]! > 128) {
          particles.push({
            x: x / dpr,
            y: y / dpr,
            r: Math.random() * 1.5 + 0.5,
            vx: Math.random() * 2 - 1,
            vy: Math.random() * 2 - 1,
            opacity: 1,
            color: `rgb(${pixelData[index]!}, ${pixelData[index + 1]!}, ${pixelData[index + 2]!})`,
          });
        }
      }
    }

    newDataRef.current = particles;
    return particles.length;
  }, []);

  const startParticleAnimation = useCallback(() => {
    // Steps are scaled by the time since the last frame, in 60Hz frames, so
    // the vanish drifts and fades at the same pace on any refresh rate.
    let last = 0;
    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animationFrameRef.current = null;
        setAnimating(false);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        animationFrameRef.current = null;
        setAnimating(false);
        return;
      }

      const step = last ? Math.min(Math.max(now - last, 0) / (1000 / 60), 2.5) : 1;
      last = now;
      const drag = step === 1 ? 0.99 : Math.pow(0.99, step);
      const fade = 0.008 * step;
      const shrink = 0.01 * step;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Every particle comes from the same text, so they share a colour and,
      // fading in step, an opacity: the fill and alpha are set only when they
      // change, rather than a new rgba() string parsed per particle. Each
      // circle is still filled on its own, so overlaps build up as before.
      let fill = "";
      let alpha = -1;
      let particlesRemaining = false;
      const particles = newDataRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (!p || p.opacity <= 0) continue;

        particlesRemaining = true;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.opacity -= fade;
        p.r = Math.max(0, p.r - shrink);
        p.vx *= drag;
        p.vy *= drag;

        const opacity = Math.max(0, p.opacity);
        if (p.color !== fill) {
          fill = p.color;
          ctx.fillStyle = fill;
        }
        if (opacity !== alpha) {
          alpha = opacity;
          ctx.globalAlpha = alpha;
        }
        ctx.beginPath();
        ctx.arc(p.x * dpr, p.y * dpr, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();

        if (p.opacity <= 0 || p.r <= 0) {
          // Swap with the last (already drawn this frame) and pop: O(1), not a splice.
          particles[i] = particles[particles.length - 1]!;
          particles.pop();
        }
      }
      ctx.globalAlpha = 1;

      if (particlesRemaining) {
        animationFrameRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        animationFrameRef.current = null;
        setAnimating(false);
        setTimeout(() => {
          inputRef.current?.focus({ preventScroll: true });
        }, 0);
      }
    };

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(tick);
  }, []);

  // --- Core Logic Functions ---

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!inputValue.trim() || isStreamingRef.current || animating) return;

      const currentInput = inputValue;
      followAnswerRef.current = true;

      if (reduceMotion) {
        newDataRef.current = [];
        setInputValue("");
      } else {
        const count = draw(currentInput);
        setInputValue("");
        if (count > 0) {
          setAnimating(true);
          startParticleAnimation();
        }
      }

      // --- Chat Logic (runs concurrently) ---
      setApiError(null);

      const questionId = nextId;
      const newUserMessage: Message = {
        id: questionId,
        text: currentInput,
        type: "question",
      };
      const answerId = nextId + 1;
      const placeholderAnswer: Message = {
        id: answerId,
        text: "",
        type: "answer",
      };

      setMessages((prev) => [...prev, newUserMessage, placeholderAnswer]);
      setNextId((prev) => prev + 2);

      if (!isExpanded) setIsExpanded(true);

      // Prior turns only - the current question goes in `message`, the
      // server appends it itself. Keep the last 10 turns so each request
      // stays small.
      const history: ApiHistoryItem[] = messages
        .filter((msg) => msg.text)
        .map(
          (msg): ApiHistoryItem => ({
            role: msg.type === "question" ? "user" : "assistant",
            content: msg.text,
          }),
        )
        .slice(-10);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsTyping(true);
      setIsStreaming(true);
      isStreamingRef.current = true;

      // --- API Call (SSE streaming) ---
      try {
        const response = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: currentInput, history, stream: true }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          void response.body?.cancel().catch(() => {});
          return;
        }
        if (!response.ok || !response.body) {
          throw new Error(`API Error (${response.status})`);
        }

        const reader = response.body.getReader();
        // Clearing the chat or unmounting cancels the stream, which ends the
        // read loop below instead of leaving it running in the background.
        const cancelRead = () => void reader.cancel().catch(() => {});
        controller.signal.addEventListener("abort", cancelRead, { once: true });
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        const flushAnswer = () => {
          tokenFlushFrameRef.current = null;
          if (controller.signal.aborted) return;
          const text = accumulated;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === answerId ? { ...msg, text } : msg,
            ),
          );
        };

        const scheduleFlush = () => {
          if (tokenFlushFrameRef.current !== null) return;
          tokenFlushFrameRef.current = requestAnimationFrame(flushAnswer);
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === "metrics") continue;
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                accumulated += delta;
                scheduleFlush();
              }
            } catch {
              // Incomplete JSON chunk - wait for the rest
            }
          }
        }

        if (controller.signal.aborted) return;
        if (tokenFlushFrameRef.current !== null) {
          cancelAnimationFrame(tokenFlushFrameRef.current);
          tokenFlushFrameRef.current = null;
        }

        if (!accumulated) {
          throw new Error("Empty response from AI.");
        }

        flushAnswer();

        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsTyping(false);
          setIsStreaming(false);
          isStreamingRef.current = false;
        }
      } catch (error) {
        if (abortControllerRef.current === controller && tokenFlushFrameRef.current !== null) {
          cancelAnimationFrame(tokenFlushFrameRef.current);
          tokenFlushFrameRef.current = null;
        }
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
            setIsTyping(false);
            setIsStreaming(false);
            isStreamingRef.current = false;
          }
          return;
        }

        console.error("API call or typing effect failed:", error);
        const errorMessage =
          error instanceof Error ? error.message : "An unknown error occurred.";
        setApiError(`Failed to get response: ${errorMessage}`);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === answerId
              ? { ...msg, text: "Sorry, an error occurred." }
              : msg,
          ),
        );
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsTyping(false);
        setIsStreaming(false);
        isStreamingRef.current = false;
        setTimeout(() => {
          if (inputRef.current && document.activeElement !== inputRef.current) {
            inputRef.current.focus({ preventScroll: true });
          }
        }, 0);
      }
    },
    [
      inputValue,
      messages,
      nextId,
      isExpanded,
      animating,
      reduceMotion,
      draw,
      startParticleAnimation,
    ],
  );

  // Fold the conversation away so the cited part of the page is in view; it
  // is still there when the input is focused again.
  const handleCite = useCallback((source: CitationSource) => {
    setIsExpanded(false);
    inputRef.current?.blur();
    followCitation({ href: source.href, projectId: source.projectId });
  }, []);

  const clearMessages = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (tokenFlushFrameRef.current !== null) {
      cancelAnimationFrame(tokenFlushFrameRef.current);
      tokenFlushFrameRef.current = null;
    }
    setMessages([]);
    try {
      localStorage.removeItem("chatMessages");
      localStorage.removeItem("chatNextId");
    } catch {
      // Ignore storage errors
    }
    setNextId(0);
    setApiError(null);
    setIsTyping(false);
    setIsStreaming(false);
    isStreamingRef.current = false;
    setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 0);
  };

  if (!isVisible) return null;

  // --- JSX Rendering ---
  return (
    <motion.div
      className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-40 flex justify-center px-3 pointer-events-none sm:bottom-8 sm:px-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="w-full max-w-lg">
        {/* Messages container */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              ref={chatContainerRef}
              className="relative mb-2.5 max-h-[calc(100dvh-8.5rem)] overflow-hidden bg-card text-card-foreground border border-[hsl(var(--border))] rounded-lg pointer-events-auto shadow-lg sm:mb-4 sm:max-h-[400px]"
              initial={reduceMotion ? false : { opacity: 0, y: 24, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : 12, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 p-3 border-b border-[hsl(var(--border))] sm:p-4">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <span className="truncate font-mono text-[11px] text-[hsl(var(--muted-foreground))] uppercase tracking-wider sm:text-xs">
                    Conversation
                  </span>
                  <span className="hidden text-[hsl(var(--gold))] opacity-50 min-[360px]:inline">
                    「
                  </span>
                  <span className="hidden text-[hsl(var(--gold))] font-arabic text-sm min-[360px]:inline sm:text-base">
                    محادثة
                  </span>
                  <span className="hidden text-[hsl(var(--gold))] opacity-50 min-[360px]:inline">
                    」
                  </span>
                </div>
                <div className="flex shrink-0 gap-1 sm:gap-2">
                  <button
                    onClick={clearMessages}
                    className="flex h-9 w-9 items-center justify-center text-[hsl(var(--muted-foreground))] hover:text-foreground hover:bg-[hsl(var(--muted))] transition-all duration-300 active:scale-95"
                    aria-label="Clear conversation"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setIsExpanded(false)}
                    className="flex h-9 w-9 items-center justify-center text-[hsl(var(--muted-foreground))] hover:text-foreground hover:bg-[hsl(var(--muted))] transition-all duration-300 active:scale-95"
                    aria-label="Close conversation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div
                ref={messagesViewportRef}
                onScroll={(event) => {
                  const viewport = event.currentTarget;
                  followAnswerRef.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 64;
                }}
                className="overflow-y-auto max-h-[calc(100dvh-14rem)] sm:max-h-[300px] p-3 sm:p-4 scrollbar-thin [overflow-anchor:none]"
              >
                <div ref={messageListRef} className="space-y-3 sm:space-y-4">
                  {apiError && (
                    <motion.div
                      className="text-center text-red-400 text-xs font-mono p-3 bg-red-900/20 border border-red-900/50"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {apiError}
                    </motion.div>
                  )}
                  <AnimatePresence initial={false}>
                    {messages.map((message, index) => {
                      const isActiveAnswer =
                        message.type === "answer" &&
                        index === messages.length - 1 &&
                        isTyping;

                      return (
                        <motion.div
                          key={message.id}
                          className={`flex ${message.type === "question" ? "justify-end" : "justify-start"}`}
                          initial={{ opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                        >
                          {message.type === "question" ? (
                            <div className="relative max-w-[92%] whitespace-pre-wrap break-words rounded-[16px] rounded-br-[4px] bg-[hsl(var(--gold))] px-3 py-2.5 text-[13px] leading-relaxed text-[hsl(var(--accent-foreground))] sm:max-w-[80%] sm:rounded-[20px] sm:rounded-br-[4px] sm:px-4 sm:py-3 sm:text-sm">
                              <p className="chat-message-text text-[13px] sm:text-sm">
                                {message.text}
                              </p>
                            </div>
                          ) : (
                            <AssistantMessage
                              text={message.text}
                              active={isActiveAnswer}
                              sources={sourcesById}
                              onCite={handleCite}
                            />
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input form */}
        <form
          onSubmit={handleSubmit}
          onPointerEnter={preloadAssistantMessage}
          className="relative h-14 w-full min-w-0 overflow-hidden bg-card text-card-foreground border border-[hsl(var(--border))] rounded-lg flex items-center pointer-events-auto transition-colors duration-300 shadow-lg hover:border-[hsl(var(--gold))/0.3]"
        >
          {/* Canvas for vanishing effect */}
          <canvas
            ref={canvasRef}
            className={cn(
              "absolute inset-0 w-full h-full pointer-events-none z-[5]",
              animating ? "opacity-100" : "opacity-0",
              "transition-opacity duration-100 ease-out",
            )}
            aria-hidden="true"
          />

          {/* Arabic decoration */}
          <div className="absolute left-3 sm:left-4 text-[hsl(var(--gold))] opacity-40 font-arabic text-sm pointer-events-none">
            「
          </div>

          {/* Input Field */}
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => {
              if (!animating) setInputValue(e.target.value);
            }}
            onFocus={(e) => {
              preloadAssistantMessage();
              if (!isExpanded) setIsExpanded(true);
              // Keep mobile browsers from scrolling the page to the input.
              // (Handled here rather than by a listener added on mount, which
              // was lost whenever the input unmounted near the footer.)
              const scrollPosition = window.scrollY;
              if (focusScrollTimerRef.current !== null) {
                window.clearTimeout(focusScrollTimerRef.current);
              }
              focusScrollTimerRef.current = window.setTimeout(() => {
                focusScrollTimerRef.current = null;
                window.scrollTo(0, scrollPosition);
              }, 0);
              e.preventDefault();
              e.currentTarget.focus({ preventScroll: true });
            }}
            aria-label="Ask Youssef’s AI a question"
            placeholder="Ask me anything..."
            className={cn(
              "relative z-10 w-full min-w-0 h-full pl-7 pr-12 sm:pl-8 sm:pr-14",
              "bg-transparent border-none focus:outline-none focus:ring-0",
              "text-[16px] sm:text-sm font-mono placeholder:text-[hsl(var(--muted-foreground))] placeholder:font-mono placeholder:text-[11px] sm:placeholder:text-xs placeholder:uppercase placeholder:tracking-wider",
              animating
                ? "text-transparent caret-transparent"
                : "text-card-foreground",
              "transition-colors duration-100",
            )}
            disabled={isStreaming}
            // The API turns away questions longer than this.
            maxLength={MAX_QUESTION_LENGTH}
            autoComplete="off"
            enterKeyHint="send"
            spellCheck="true"
          />

          {/* Arabic decoration */}
          <div className="absolute right-12 sm:right-14 text-[hsl(var(--gold))] opacity-40 font-arabic text-sm pointer-events-none">
            」
          </div>

          {/* Submit Button */}
          <button
            ref={submitButtonRef}
            type="submit"
            disabled={!inputValue.trim() || isStreaming || animating}
            className={cn(
              "absolute right-0 top-0 bottom-0 z-20",
              "w-12 sm:w-14 border-l border-[hsl(var(--border))]",
              "bg-transparent hover:bg-[hsl(var(--gold))]",
              "transition-all duration-300 flex items-center justify-center group",
              "active:scale-95",
              "disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent",
            )}
            aria-label="Send message"
          >
            <Send className="h-4 w-4 text-[hsl(var(--muted-foreground))] group-hover:text-[hsl(var(--accent-foreground))] transition-colors duration-300" />
          </button>
        </form>

        {/* Hint text */}
        <motion.p
          className="text-center mt-2 px-2 text-[9px] sm:text-[10px] leading-tight font-mono text-[hsl(var(--muted-foreground))] uppercase tracking-widest sm:mt-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          Ask Youssef&apos;s AI anything
        </motion.p>

        {/* CSS for scrollbar styling */}
        <style jsx>{`
          .scrollbar-thin::-webkit-scrollbar {
            width: 4px;
          }
          .scrollbar-thin::-webkit-scrollbar-track {
            background: transparent;
          }
          .scrollbar-thin::-webkit-scrollbar-thumb {
            background-color: hsl(var(--muted));
            border-radius: 0;
          }
          .scrollbar-thin::-webkit-scrollbar-thumb:hover {
            background-color: hsl(var(--gold));
          }
          .scrollbar-thin {
            scrollbar-width: thin;
            scrollbar-color: hsl(var(--muted)) transparent;
          }
          .break-words {
            word-break: break-word;
            overflow-wrap: break-word;
          }

          /* iOS-specific fixes */
          @supports (-webkit-touch-callout: none) {
            input[type="text"],
            input,
            textarea,
            select {
              font-size: 16px;
              -webkit-user-select: text;
              user-select: text;
            }
            * {
              overflow-anchor: none;
            }
          }
        `}</style>
      </div>
    </motion.div>
  );
}
