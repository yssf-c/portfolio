"use client";

import type React from "react";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, Send, Trash2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { AssistantMessage } from "@/components/assistant-message";
import { followCitation } from "@/components/citation-focus";
import type { CitationSource } from "@/lib/citations";

// Utility function for combining class names
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Message Type Definition ---
interface Message {
  id: number;
  text: string;
  type: "question" | "answer";
}

// --- API History Item Type Definition ---
interface ApiHistoryItem {
  role: "user" | "assistant";
  content: string;
}

// Pixel sampled from the input text rendered to canvas
interface PixelSample {
  x: number;
  y: number;
  originX: number;
  originY: number;
  color: number[];
}

// Animated particle in the vanish effect
interface Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  r: number;
  vx: number;
  vy: number;
  opacity: number;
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const newDataRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number | null>(null);

  // --- Load/Save Messages & Visibility Checks ---
  useEffect(() => {
    const savedMessages = localStorage.getItem("chatMessages");
    const savedNextId = localStorage.getItem("chatNextId");
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
        setIsTyping(false);
      } catch (e) {
        console.error("Failed to parse saved messages", e);
        localStorage.removeItem("chatMessages");
      }
    }
    if (savedNextId) {
      try {
        setNextId(JSON.parse(savedNextId));
      } catch (e) {
        console.error("Failed to parse saved nextId", e);
        localStorage.removeItem("chatNextId");
      }
    }
  }, []);

  useEffect(() => {
    const messagesToSave = messages.filter(
      (msg) => msg.text || msg.type === "question",
    );
    if (messagesToSave.length > 0)
      localStorage.setItem("chatMessages", JSON.stringify(messagesToSave));
    else localStorage.removeItem("chatMessages");
    localStorage.setItem("chatNextId", JSON.stringify(nextId));
  }, [messages, nextId]);

  useEffect(() => {
    const checkFooterVisibility = () => {
      const footer = document.querySelector("footer");
      if (footer) {
        const footerRect = footer.getBoundingClientRect();
        const mobileOffset = window.innerWidth < 640 ? 150 : 100;
        setIsVisible(!(footerRect.top < window.innerHeight + mobileOffset));
      }
    };
    window.addEventListener("scroll", checkFooterVisibility);
    window.addEventListener("resize", checkFooterVisibility);
    checkFooterVisibility();
    return () => {
      window.removeEventListener("scroll", checkFooterVisibility);
      window.removeEventListener("resize", checkFooterVisibility);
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

  // Clean implementation to prevent scroll-to-top on mobile input focus
  useEffect(() => {
    const preventScrollOnFocus = () => {
      const scrollPosition = window.pageYOffset;
      setTimeout(() => {
        window.scrollTo(0, scrollPosition);
      }, 0);
    };

    if (inputRef.current) {
      inputRef.current.addEventListener("focus", preventScrollOnFocus);
    }

    return () => {
      if (inputRef.current) {
        inputRef.current.removeEventListener("focus", preventScrollOnFocus);
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isExpanded &&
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
  }, [isExpanded, inputRef, submitButtonRef, chatContainerRef]);

  // Cleanup intervals and animation frame on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current)
        cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  // --- Vanishing Animation Functions ---

  const draw = useCallback(() => {
    if (!inputRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = inputRef.current.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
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
    ctx.fillText(inputValue, paddingLeft, paddingTop + fontSize * 0.75);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixelData = imageData.data;
    const newData: PixelSample[] = [];

    for (let y = 0; y < canvas.height; y += 2) {
      for (let x = 0; x < canvas.width; x += 2) {
        const index = (y * canvas.width + x) * 4;
        if (pixelData[index + 3]! > 128) {
          newData.push({
            x: x / dpr,
            y: y / dpr,
            originX: x / dpr,
            originY: y / dpr,
            color: [
              pixelData[index],
              pixelData[index + 1],
              pixelData[index + 2],
              pixelData[index + 3],
            ],
          });
        }
      }
    }

    newDataRef.current = newData.map(({ x, y, color, originX, originY }) => ({
      x,
      y,
      originX,
      originY,
      r: Math.random() * 1.5 + 0.5,
      vx: Math.random() * 2 - 1,
      vy: Math.random() * 2 - 1,
      opacity: 1,
      color: `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3] / 255})`,
    }));
  }, [inputValue]);

  const animate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let particlesRemaining = false;
    for (let i = newDataRef.current.length - 1; i >= 0; i--) {
      const p = newDataRef.current[i];
      if (!p || p.opacity <= 0) continue;

      particlesRemaining = true;
      p.x += p.vx;
      p.y += p.vy;
      p.opacity -= 0.008;
      p.r = Math.max(0, p.r - 0.01);
      p.vx *= 0.99;
      p.vy *= 0.99;

      const rgb = p.color.match(/(\d+),\s*(\d+),\s*(\d+)/);
      if (rgb) {
        ctx.fillStyle = `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${Math.max(0, p.opacity)})`;
        ctx.beginPath();
        ctx.arc(p.x * dpr, p.y * dpr, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.opacity <= 0 || p.r <= 0) {
        newDataRef.current.splice(i, 1);
      }
    }

    if (particlesRemaining) {
      animationFrameRef.current = requestAnimationFrame(animate);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      animationFrameRef.current = null;
      setAnimating(false);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 0);
    }
  };

  // Redraw canvas when input value changes (only if not animating)
  useEffect(() => {
    if (!animating && !reduceMotion) {
      draw();
    }
  }, [inputValue, draw, animating, reduceMotion]);

  // --- Core Logic Functions ---

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!inputValue.trim() || isStreamingRef.current || animating) return;

      const currentInput = inputValue;
      followAnswerRef.current = true;

      setAnimating(!reduceMotion);
      if (!reduceMotion) draw();

      setInputValue("");

      if (reduceMotion) {
        newDataRef.current = [];
      } else if (newDataRef.current.length === 0) {
        setTimeout(() => {
          setAnimating(false);
          if (inputRef.current) inputRef.current.focus();
        }, 100);
      } else {
        if (animationFrameRef.current)
          cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = requestAnimationFrame(animate);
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
      // server appends it itself. Keep the last 10 turns to stay well under
      // URL length limits on the streaming GET endpoint.
      const history: ApiHistoryItem[] = messages
        .filter((msg) => msg.text)
        .map(
          (msg): ApiHistoryItem => ({
            role: msg.type === "question" ? "user" : "assistant",
            content: msg.text,
          }),
        )
        .slice(-10);

      setIsTyping(true);
      isStreamingRef.current = true;

      // --- API Call (SSE streaming) ---
      try {
        const response = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: currentInput, history, stream: true }),
        });

        if (!response.ok || !response.body) {
          throw new Error(`API Error (${response.status})`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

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
                const text = accumulated;
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === answerId ? { ...msg, text } : msg,
                  ),
                );
              }
            } catch {
              // Incomplete JSON chunk - wait for the rest
            }
          }
        }

        if (!accumulated) {
          throw new Error("Empty response from AI.");
        }

        setIsTyping(false);
        isStreamingRef.current = false;
      } catch (error) {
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
        setIsTyping(false);
        isStreamingRef.current = false;
        setTimeout(() => {
          if (inputRef.current && document.activeElement !== inputRef.current)
            inputRef.current.focus();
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
      animate,
      setMessages,
      setNextId,
      setIsExpanded,
      setApiError,
      setIsTyping,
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
    setMessages([]);
    localStorage.removeItem("chatMessages");
    localStorage.removeItem("chatNextId");
    setNextId(0);
    setApiError(null);
    setIsTyping(false);
    isStreamingRef.current = false;
    setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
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
          className="relative h-14 w-full min-w-0 overflow-hidden bg-card text-card-foreground border border-[hsl(var(--border))] rounded-lg flex items-center pointer-events-auto transition-all duration-300 shadow-lg hover:border-[hsl(var(--gold))/0.3]"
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
              if (!isExpanded) setIsExpanded(true);
              e.preventDefault();
              e.currentTarget.focus({ preventScroll: true });
            }}
            aria-label="Ask Youssef’s AI a question"
            placeholder="Ask me anything..."
            className={cn(
              "relative z-10 w-full min-w-0 h-full pl-7 pr-12 sm:pl-8 sm:pr-14",
              "bg-transparent border-none focus:outline-none focus:ring-0",
              "text-[16px] sm:text-sm font-mono placeholder:text-[hsl(var(--muted-foreground))] placeholder:font-mono placeholder:text-[11px] sm:placeholder:text-xs placeholder:uppercase placeholder:tracking-wider",
              animating && newDataRef.current.length > 0
                ? "text-transparent caret-transparent"
                : "text-card-foreground",
              "transition-colors duration-100",
            )}
            disabled={isStreamingRef.current}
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
            disabled={!inputValue.trim() || isStreamingRef.current || animating}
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
