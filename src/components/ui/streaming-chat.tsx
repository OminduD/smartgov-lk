"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ExternalLink, Loader2, Volume2, VolumeX } from "lucide-react";
import { MarkdownPreview } from "@/src/components/ui/markdown-preview";
import { tokenizeStreamingWords } from "@/src/lib/markdown/parseMarkdown";
import { cn } from "@/src/lib/utils";
import type { SourceReference, SupportedLanguage } from "@/src/types";

type Phase = "thinking" | "streaming" | "done" | "stopped";

export function StreamingChat({
  question = "Why did my build get slower this week?",
  answer = "Two things changed this week. A new dependency pulled in a second copy of the date library, which added about 900 modules to the client bundle. And the image step now runs before the cache is restored, so every build starts cold. Pin the date library to one version and move the restore step first.",
  thoughts = [
    "Comparing this week's build logs with last week's",
    "Bundle grew by 900 modules after one install",
    "Cache restore runs after the image step",
  ],
  sources = ["Build log #4821", "package-lock diff", "CI config"],
  className,
}: {
  question?: string;
  answer?: string;
  thoughts?: string[];
  sources?: string[];
  className?: string;
}) {
  const words = useMemo(() => tokenizeStreamingWords(answer), [answer]);
  const [phase, setPhase] = useState<Phase>("thinking");
  const [count, setCount] = useState(0);
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase !== "thinking") return;
    const t = setTimeout(() => setPhase("streaming"), 1800);
    return () => clearTimeout(t);
  }, [phase, round]);

  useEffect(() => {
    if (phase !== "streaming") return;
    const t = setInterval(() => {
      setCount((c) => {
        if (c + 1 >= words.length) {
          setPhase("done");
          return words.length;
        }
        return c + 1;
      });
    }, 55);
    return () => clearInterval(t);
  }, [phase, words.length]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  function again() {
    setCount(0);
    setOpen(false);
    setPhase("thinking");
    setRound((r) => r + 1);
  }

  const thinking = phase === "thinking";

  return (
    <div className={cn("w-full max-w-xl text-foreground", className)}>
      <div className="space-y-6">
        <div className="flex justify-end">
          <p className="max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-background">
            {question}
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="group flex items-center gap-2 rounded-md text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn(
                "size-3.5 transition-transform duration-200",
                open && "rotate-90"
              )}
            />
            <span className={cn(thinking && "animate-pulse motion-reduce:animate-none")}>
              {thinking ? "Thinking..." : "Thought for 2 seconds"}
            </span>
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none",
              open || thinking ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <ul className="overflow-hidden pl-4 text-sm text-muted-foreground">
              {thoughts.map((t, i) => (
                <li key={t} className="py-1" style={{ opacity: thinking ? 0.35 + i * 0.3 : 1 }}>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <MarkdownPreview
            content={words.slice(0, count).join("")}
            showCursor={phase === "streaming"}
            cursorClassName="bg-foreground"
            className="min-h-[7rem] text-[15px] leading-7"
          />

          <div
            className={cn(
              "flex flex-wrap gap-2 transition-opacity duration-500",
              phase === "done" ? "opacity-100" : "opacity-0"
            )}
          >
            {sources.map((s, i) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs text-muted-foreground"
              >
                <span className="grid size-4 place-items-center rounded-full bg-muted text-[10px] font-medium text-foreground">
                  {i + 1}
                </span>
                {s}
              </span>
            ))}
          </div>
          <div ref={bottom} />
        </div>
      </div>

      <div className="mt-6 flex items-center gap-2 rounded-2xl bg-card p-2 pl-4">
        <span className="flex-1 truncate text-sm text-muted-foreground">Ask a follow-up</span>
        {phase === "thinking" || phase === "streaming" ? (
          <button
            type="button"
            onClick={() => setPhase("stopped")}
            className="inline-flex items-center gap-2 rounded-xl bg-foreground px-3.5 py-2 text-sm font-medium text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98]"
          >
            <span className="size-2.5 rounded-[3px] bg-background" aria-hidden="true" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={again}
            className="rounded-xl bg-muted px-3.5 py-2 text-sm font-medium outline-none transition-colors hover:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
          >
            Replay answer
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {phase === "streaming"
          ? "Answering"
          : phase === "done"
          ? "Answer complete"
          : phase === "stopped"
          ? "Stopped"
          : "Thinking"}
      </p>
    </div>
  );
}

export interface StreamingSegment {
  text: string;
  sourceIds?: string[];
}

export interface StreamingAssistantReplyProps {
  segments: StreamingSegment[];
  sources?: SourceReference[];
  thoughts?: string[];
  thoughtDurationLabel?: string;
  animate: boolean;
  stopped?: boolean;
  onComplete?: () => void;
  onProgress?: () => void;
  translatedNotice?: string;
  sourcesTitle?: string;
  extraContent?: React.ReactNode;
  messageLanguage?: SupportedLanguage;
  speakState?: "idle" | "loading" | "playing";
  onToggleSpeak?: () => void;
  speakLabels?: {
    listen: string;
    loading: string;
    stop: string;
  };
}

export function StreamingAssistantReply({
  segments,
  sources = [],
  thoughts = [],
  thoughtDurationLabel = "Thought for 2 seconds",
  animate,
  stopped = false,
  onComplete,
  onProgress,
  translatedNotice,
  sourcesTitle = "Reference sources",
  extraContent,
  messageLanguage,
  speakState = "idle",
  onToggleSpeak,
  speakLabels = {
    listen: "Listen",
    loading: "Preparing audio...",
    stop: "Stop",
  },
}: StreamingAssistantReplyProps) {
  const prepared = useMemo(
    () =>
      segments
        .filter((seg) => seg.text.trim().length > 0)
        .map((seg) => ({
          ...seg,
          words: tokenizeStreamingWords(seg.text),
        })),
    [segments]
  );

  const totalWords = useMemo(
    () => prepared.reduce((sum, seg) => sum + seg.words.length, 0),
    [prepared]
  );

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const shouldAnimate = animate && !reducedMotion && totalWords > 0;
  const [count, setCount] = useState<number>(() => (shouldAnimate ? 0 : totalWords));
  const [open, setOpen] = useState(false);
  const completedRef = useRef(false);
  const prevAnimateRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    if (!animate) {
      prevAnimateRef.current = false;
      completedRef.current = false;
      setCount(totalWords);
      return;
    }

    const justStartedAnimating = !prevAnimateRef.current;
    prevAnimateRef.current = true;
    if (justStartedAnimating) {
      completedRef.current = false;
      if (shouldAnimate && count !== 0) {
        setCount(0);
        return;
      }
    }

    if (!shouldAnimate || stopped || count >= totalWords) {
      setCount(totalWords);
      if (!completedRef.current) {
        completedRef.current = true;
        window.setTimeout(() => onCompleteRef.current?.(), 0);
      }
      return;
    }

    const timer = window.setInterval(() => {
      setCount((prev) => {
        const next = Math.min(totalWords, prev + 1);
        if (next >= totalWords && !completedRef.current) {
          completedRef.current = true;
          window.setTimeout(() => onCompleteRef.current?.(), 0);
        }
        return next;
      });
    }, 42);

    return () => window.clearInterval(timer);
  }, [animate, shouldAnimate, stopped, count, totalWords]);

  useEffect(() => {
    if (shouldAnimate && count > 0) {
      onProgressRef.current?.();
    }
  }, [shouldAnimate, count]);

  const isStreaming = shouldAnimate && !stopped && count < totalWords;
  const isFinished = !isStreaming;

  let remaining = count;

  return (
    <div className="flex w-full flex-col items-start gap-2.5">
      {thoughts.length > 0 && (
        <div className="w-full max-w-2xl">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="group inline-flex cursor-pointer items-center gap-1.5 rounded-md text-xs text-neutral-500 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-brand-700 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn(
                "size-3.5 transition-transform duration-200",
                open && "rotate-90"
              )}
            />
            <span>{thoughtDurationLabel}</span>
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <ul className="mt-1.5 overflow-hidden pl-4 text-xs text-neutral-500 dark:text-neutral-400">
              {thoughts.map((thought) => (
                <li key={thought} className="py-0.5">
                  {thought}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div
        lang={messageLanguage}
        className="w-fit max-w-full rounded-2xl bg-sand px-4 py-3 text-sm leading-relaxed text-neutral-900 [overflow-wrap:anywhere] sm:max-w-2xl dark:bg-neutral-800 dark:text-neutral-100"
      >
        {prepared.map((seg, idx) => {
          const take = Math.max(0, Math.min(seg.words.length, remaining));
          remaining -= take;
          if (take === 0 && idx > 0) return null;
          const segFinished = take >= seg.words.length;
          const isLastActiveSeg =
            isStreaming &&
            (remaining === 0 || idx === prepared.length - 1);

          return (
            <div key={idx} className="mb-2.5 last:mb-0">
              <MarkdownPreview
                content={seg.words.slice(0, take).join("")}
                showCursor={isLastActiveSeg}
              />
              {segFinished && seg.sourceIds && seg.sourceIds.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                  {sources
                    .map((source, index) => ({ source, num: index + 1 }))
                    .filter(({ source }) => seg.sourceIds!.includes(source.id))
                    .map(({ source, num }) => (
                      <a
                        key={source.id}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        title={source.title}
                        aria-label={`Source ${num}: ${source.title}`}
                        className="inline-flex h-5 items-center gap-1 rounded-full bg-white/80 px-2 text-[11px] font-medium text-brand-700 no-underline transition-colors hover:bg-white dark:bg-neutral-700 dark:text-brand-300 dark:hover:bg-neutral-600"
                      >
                        <span>{num}</span>
                      </a>
                    ))}
                </div>
              )}
            </div>
          );
        })}

        {isFinished && translatedNotice && (
          <p className="mt-2 text-xs opacity-70">{translatedNotice}</p>
        )}
      </div>

      {isFinished && onToggleSpeak && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSpeak}
            aria-pressed={speakState === "playing" || speakState === "loading"}
            className={cn(
              "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700",
              speakState === "playing" || speakState === "loading"
                ? "bg-brand-700 text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
                : "bg-neutral-100 text-neutral-700 hover:bg-brand-50 hover:text-brand-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            )}
          >
            {speakState === "loading" ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : speakState === "playing" ? (
              <VolumeX className="size-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="size-3.5" aria-hidden="true" />
            )}
            <span>
              {speakState === "loading"
                ? speakLabels.loading
                : speakState === "playing"
                ? speakLabels.stop
                : speakLabels.listen}
            </span>
          </button>
        </div>
      )}

      {sources.length > 0 && (
        <div
          className={cn(
            "flex w-full max-w-2xl flex-wrap gap-2 transition-opacity duration-500",
            isFinished ? "opacity-100" : "pointer-events-none opacity-0"
          )}
        >
          {sources.map((src, i) => (
            <a
              key={src.id}
              href={src.url}
              target="_blank"
              rel="noreferrer"
              title={`${src.title} · ${src.department}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-brand-950/60 dark:hover:text-brand-300"
            >
              <span className="grid size-4 place-items-center rounded-full bg-white text-[10px] font-medium text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100">
                {i + 1}
              </span>
              <span className="truncate max-w-[220px]">{src.title}</span>
              <ExternalLink className="size-3 shrink-0 opacity-70" aria-hidden="true" />
            </a>
          ))}
          <span className="sr-only">{sourcesTitle}</span>
        </div>
      )}

      {isFinished && extraContent}
    </div>
  );
}
