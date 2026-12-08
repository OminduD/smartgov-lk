"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Camera, Loader2, Mic, Paperclip, ScanLine, Send, Square } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { SupportedLanguage } from "@/src/types";

export type GlyphMoundVariant = "glyph" | "dots";
export type GlyphMoundPhase = "idle" | "listening" | "thinking" | "done" | "clearing";

export interface GlyphMoundVoiceInputProps {
  /** "glyph": shimmering monospace characters. "dots": dot matrix whose dot size follows the level. */
  variant?: GlyphMoundVariant;
  /** Controlled text value when used as the single chat composer box. */
  value?: string;
  /** Called when the user edits the text box directly. */
  onChange?: (value: string) => void;
  /** Called on Enter (without Shift) or Send button click. */
  onSubmit?: () => void;
  /** Forwarded ref to the underlying textarea. */
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  /** Number of leading words already present before dictation started (kept solid without re-flying). */
  lockedWordCount?: number;
  /** Demo phrase when running in standalone/autoPlay mode. */
  phrase?: string;
  /** Live phrase shown in controlled real-time mode when `livePhase` is active. */
  liveText?: string;
  /** Controlled live phase from the voice input hook. */
  livePhase?: Exclude<GlyphMoundPhase, "clearing">;
  /** Real-time microphone level in [0, 1] used to drive the mound amplitude while listening. */
  audioLevel?: number;
  /** Elapsed recording seconds in controlled mode. */
  elapsedSeconds?: number;
  /** Language code for the input & transcript text (e.g. 'si', 'ta', 'en'). */
  language?: SupportedLanguage;
  /** Accessible label for the text input. */
  inputAriaLabel?: string;
  /** Shown while the field is empty. */
  placeholder?: string;
  /** Shown from tap until the first word lands. */
  listeningLabel?: string;
  /** Label shown in the status pill while transcribing. */
  thinkingLabel?: string;
  /** Accessible button labels. */
  startLabel?: string;
  stopLabel?: string;
  sendLabel?: string;
  stopSendLabel?: string;
  /** Disable typing/mic while chat reply is in flight. */
  disabled?: boolean;
  /** Whether the assistant is currently streaming/sending (shows Stop button instead of Send). */
  sending?: boolean;
  /** Whether voice input is supported in this browser. */
  voiceSupported?: boolean;
  /** Optional image upload callback for attaching an image in chat. */
  onImageSelect?: (file: File) => void;
  /** Accessible label for the image upload button. */
  attachImageLabel?: string;
  /** Disables attachment upload button while sending. */
  imageDisabled?: boolean;
  /** Optional callback to open camera capture. */
  onCameraClick?: () => void;
  /** Accessible label for the camera button. */
  cameraLabel?: string;
  /** Disables camera button while sending. */
  cameraDisabled?: boolean;
  /** Optional callback to open live document scan + live voice mode. */
  onLiveClick?: () => void;
  /** Accessible label for the live scan button. */
  liveLabel?: string;
  /** Accepted file types for the attachment file input. */
  attachmentAccept?: string;
  /** Optional attachment preview rendered inside the composer box. */
  attachmentPreview?: ReactNode;
  /** Enables Send button even if text is empty when an image is attached. */
  hasAttachment?: boolean;
  maxLength?: number;
  /** Loop the demo take without interaction (ignored when `livePhase` is provided). */
  autoPlay?: boolean;
  /** Height of the stage when rendered in standalone demo mode. */
  height?: string | number;
  className?: string;
  /** Called once a demo take finishes. */
  onTranscript?: (text: string) => void;
  /** Called when the Mic/Stop voice button is pressed in controlled mode. */
  onVoiceToggle?: () => void;
  /** Called when the Stop-reply button is pressed while `sending` is true. */
  onStopSending?: () => void;
}

export const T = {
  firstWord: 1.4,
  perWord: 0.3,
  flight: 0.48,
  resolve: 0.38,
  thinkAfter: 0.3,
  think: 2.3,
  hold: 3.1,
  clearStagger: 0.02,
  clearDur: 0.4,
  emptyGap: 0.45,
  restBeforeTap: 1.0,
};

export interface Timeline {
  preClear: boolean;
  tap: number;
  spawns: number[];
  fall: number;
  think: number;
  done: number;
  clear: number;
  placeholder: number;
  next: number;
}

export function clearSpan(words: number) {
  return Math.max(0, words - 1) * T.clearStagger + T.clearDur;
}

export function makeTimeline(
  words: number,
  tap: number,
  preClear: boolean,
  loop: boolean
): Timeline {
  const spawns = Array.from(
    { length: words },
    (_, i) => tap + T.firstWord + i * T.perWord
  );
  const last = spawns[spawns.length - 1] ?? tap + T.firstWord;
  const think = last + T.thinkAfter;
  const done = think + T.think;
  const clear = loop ? done + T.hold : Infinity;
  const placeholder = clear + clearSpan(words) + T.emptyGap;
  return {
    preClear,
    tap,
    spawns,
    fall: think - 0.9,
    think,
    done,
    clear,
    placeholder,
    next: placeholder + T.restBeforeTap,
  };
}

export function phaseAt(tl: Timeline, t: number): GlyphMoundPhase {
  if (t < tl.tap) return tl.preClear ? "clearing" : "idle";
  if (t < tl.think) return "listening";
  if (t < tl.done) return "thinking";
  if (t < tl.clear) return "done";
  if (t < tl.placeholder) return "clearing";
  return "idle";
}

export function stopEarly(tl: Timeline, t: number, loop: boolean): Timeline {
  if (t < tl.tap || t >= tl.think) return tl;
  const spawns = tl.spawns.map((s, i) => {
    if (s <= t) return s;
    const k = tl.spawns.slice(0, i).filter((x) => x > t).length;
    return t + 0.05 + k * 0.07;
  });
  const last = spawns[spawns.length - 1] ?? t;
  const think = Math.max(t + 0.05, last + 0.15);
  const done = think + T.think;
  const clear = loop ? done + T.hold : Infinity;
  const placeholder = clear + clearSpan(spawns.length) + T.emptyGap;
  return {
    ...tl,
    spawns,
    fall: Math.min(tl.fall, t),
    think,
    done,
    clear,
    placeholder,
    next: placeholder + T.restBeforeTap,
  };
}

const hn = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

const TIER_FAINT = ".,:;~-=+'";
const TIER_LOW = "()/|1?ijltfrxvnuczj";
const TIER_MID = "JUYXCLQ0Zmwqpdbkhao";
const TIER_HIGH = "*#%&8$BMW@";

function pickChar(v: number) {
  const tier =
    v < 0.12 ? TIER_FAINT : v < 0.38 ? TIER_LOW : v < 0.62 ? TIER_MID : TIER_HIGH;
  return tier[(Math.random() * tier.length) | 0];
}

function resolveThemeRgb(el: HTMLElement): { rgb: string; isDark: boolean } {
  const isDark =
    el.closest(".dark") !== null || document.documentElement.classList.contains("dark");
  const raw = getComputedStyle(el)
    .getPropertyValue(isDark ? "--color-brand-400" : "--color-brand-700")
    .trim();

  if (raw) {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const pctx = probe.getContext("2d");
    if (pctx) {
      pctx.fillStyle = raw;
      pctx.fillRect(0, 0, 1, 1);
      const data = pctx.getImageData(0, 0, 1, 1).data;
      if (data[3] > 0) {
        return { rgb: `${data[0]},${data[1]},${data[2]}`, isDark };
      }
    }
  }
  return { rgb: isDark ? "205,130,157" : "122,36,59", isDark };
}

interface Particle {
  word: number;
  born: number;
  dur: number;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  size: number;
}

export default function GlyphMoundVoiceInput({
  variant = "glyph",
  value,
  onChange,
  onSubmit,
  inputRef,
  lockedWordCount = 0,
  phrase = "Remind me to send Client\u00a01 the case study, then book a quiet call with Client\u00a02 on Friday.",
  liveText,
  livePhase,
  audioLevel = 0,
  elapsedSeconds = 0,
  language,
  inputAriaLabel = "Ask AI Assistant",
  placeholder = "Tap the key and speak",
  listeningLabel = "Listening…",
  thinkingLabel = "Transcribing",
  startLabel = "Voice type",
  stopLabel = "Stop recording",
  sendLabel = "Send",
  stopSendLabel = "Stop",
  disabled = false,
  sending = false,
  voiceSupported = true,
  onImageSelect,
  attachImageLabel = "Attach image or document",
  imageDisabled = false,
  onCameraClick,
  cameraLabel = "Take photo",
  cameraDisabled = false,
  onLiveClick,
  liveLabel = "Live Scan",
  attachmentAccept = "image/jpeg,image/png,image/webp,application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,text/plain,.txt,text/csv,.csv,.md",
  attachmentPreview,
  hasAttachment = false,
  maxLength = 1200,
  autoPlay = false,
  height = "100svh",
  className = "",
  onTranscript,
  onVoiceToggle,
  onStopSending,
}: GlyphMoundVoiceInputProps) {
  const isComposer = value !== undefined && onChange !== undefined;
  const controlled = livePhase !== undefined;
  const showAnimatedOverlay = controlled && livePhase !== "idle";
  const activeSource = controlled ? liveText ?? value ?? "" : phrase;
  const words = useMemo(
    () => activeSource.trim().split(/[ \t\r\n]+/).filter(Boolean),
    [activeSource]
  );

  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const idlePhRef = useRef<HTMLSpanElement>(null);
  const listenPhRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [demoPhase, setDemoPhase] = useState<GlyphMoundPhase>("idle");
  const [demoSeconds, setDemoSeconds] = useState(0);

  const setTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      localTextareaRef.current = node;
      if (inputRef) {
        inputRef.current = node;
      }
    },
    [inputRef]
  );

  // Auto-size the single textarea smoothly when typing manually.
  useEffect(() => {
    if (!isComposer || showAnimatedOverlay) return;
    const el = localTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(132, Math.max(24, el.scrollHeight))}px`;
  }, [isComposer, showAnimatedOverlay, value]);

  const eng = useRef({
    clock: 0,
    tl: null as Timeline | null,
    t0: 0,
    spawned: 0,
    liveSpawns: [] as number[],
    prevLivePhase: "idle" as GlyphMoundPhase,
    liveEnv: 0,
    particles: [] as Particle[],
    chars: [] as string[],
    color: "122,36,59",
    dark: false,
    phase: "idle" as GlyphMoundPhase,
    seconds: -1,
    reported: false,
    reduced: false,
  });

  const propsRef = useRef({
    autoPlay,
    onTranscript,
    words,
    variant,
    controlled,
    livePhase: livePhase ?? "idle",
    audioLevel,
    lockedWordCount,
  });
  propsRef.current = {
    autoPlay,
    onTranscript,
    words,
    variant,
    controlled,
    livePhase: livePhase ?? "idle",
    audioLevel,
    lockedWordCount,
  };

  const begin = useCallback((preClear: boolean, tap: number) => {
    const e = eng.current;
    e.t0 = e.clock;
    e.tl = makeTimeline(
      propsRef.current.words.length,
      tap,
      preClear,
      propsRef.current.autoPlay
    );
    e.spawned = 0;
    e.particles = [];
    e.reported = false;
  }, []);

  useEffect(() => {
    if (controlled) {
      eng.current.tl = null;
      return;
    }
    if (autoPlay) begin(false, 0.55);
    else eng.current.tl = null;
  }, [autoPlay, begin, controlled, words]);

  // Schedule fly-out particles whenever new dictated words arrive in controlled mode.
  useEffect(() => {
    if (!controlled) return;
    const e = eng.current;
    const locked = Math.min(lockedWordCount, words.length);
    if (e.liveSpawns.length === 0 && locked > 0) {
      e.liveSpawns = Array.from({ length: locked }, () => -10);
      e.spawned = locked;
    }
    if (words.length < e.liveSpawns.length) {
      e.liveSpawns = e.liveSpawns.slice(0, words.length);
      e.spawned = Math.min(e.spawned, words.length);
    }
    if (words.length > e.liveSpawns.length) {
      const now = e.clock;
      const startIndex = e.liveSpawns.length;
      const added = words.length - startIndex;
      for (let i = 0; i < added; i += 1) {
        const isLocked = startIndex + i < locked;
        e.liveSpawns.push(isLocked ? -10 : now + i * 0.055);
      }
      if (e.spawned < locked) e.spawned = locked;
    }
  }, [controlled, lockedWordCount, words]);

  useEffect(() => {
    if (!controlled) return;
    const e = eng.current;
    const next = livePhase ?? "idle";
    if (next !== e.prevLivePhase) {
      e.prevLivePhase = next;
      if (next === "idle") {
        e.liveSpawns = [];
        e.spawned = 0;
        e.particles = [];
        e.liveEnv = 0;
      }
    }
  }, [controlled, livePhase]);

  const onPress = () => {
    if (controlled) {
      onVoiceToggle?.();
      return;
    }
    const e = eng.current;
    const t = e.clock - e.t0;
    const p = e.tl ? phaseAt(e.tl, t) : "idle";
    if (p === "listening" && e.tl) {
      e.tl = stopEarly(e.tl, t, propsRef.current.autoPlay);
      return;
    }
    if (p === "thinking") return;
    const hasText = p === "done" || p === "clearing";
    begin(hasText, hasText ? clearSpan(propsRef.current.words.length) + 0.25 : 0.12);
  };

  useEffect(() => {
    const card = cardRef.current;
    const canvas = canvasRef.current;
    if (!card || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const e = eng.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    e.reduced = mq.matches;
    const onMq = () => (e.reduced = mq.matches);
    mq.addEventListener?.("change", onMq);

    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      const r = card.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(card);

    const readColor = () => {
      const resolved = resolveThemeRgb(card);
      e.color = resolved.rgb;
      e.dark = resolved.isDark;
    };
    readColor();

    const mo = new MutationObserver(readColor);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(card);

    let raf = 0;
    let last = performance.now();
    let frame = 0;

    const moundCentre = (t: number) =>
      w * (0.5 + 0.04 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3 + 1));

    const shape = (x: number, t: number, still: boolean, levelBoost: number) => {
      const c = still ? w * 0.5 : moundCentre(t);
      const dx = Math.abs(x - c) / (w * 0.34);
      const tri = dx < 1 ? (1 - dx) ** 1.15 : 0;
      const gau = Math.exp(-(((x - c) / (w * 0.16)) ** 2));
      const so = still ? w * 0.08 : w * 0.1 * Math.sin(t * 1.3 + 1);
      const sec = 0.3 * Math.exp(-(((x - c - so) / (w * 0.06)) ** 2));
      const so2 = still ? -w * 0.12 : -w * 0.14 * Math.sin(t * 0.7 + 2);
      const third = still
        ? 0
        : 0.22 *
          Math.max(0, Math.sin(t * 1.9)) *
          Math.exp(-(((x - c - so2) / (w * 0.05)) ** 2));
      const loud = still
        ? 1
        : 0.58 +
          0.38 * levelBoost +
          0.18 * (0.5 + 0.5 * Math.sin(t * 8.3)) * (0.5 + 0.5 * Math.sin(t * 2.9 + 1)) +
          0.07 * Math.sin(t * 11.3 + x * 0.035);
      return ((0.6 * tri + 0.4 * gau + sec + third) / 1.05) * loud;
    };

    const spawnWordParticles = (
      wordIndex: number,
      wordText: string,
      bornAt: number,
      t: number,
      env: number,
      base: number,
      v: GlyphMoundVariant,
      levelBoost: number
    ) => {
      const el = wordRefs.current[wordIndex];
      if (!el) return;
      const cr = card.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const tx = r.left - cr.left;
      const ty = r.top - cr.top + r.height / 2;
      const n = Math.min(26, 10 + Math.round(wordText.length * 1.8));
      const c = moundCentre(t);
      for (let k = 0; k < n; k += 1) {
        const sx = c + (Math.random() - 0.5) * w * 0.14;
        const sy = base - env * 52 * shape(sx, t, false, levelBoost) + 4;
        const x1 = tx + Math.random() * Math.max(8, r.width);
        const y1 = ty + (Math.random() - 0.5) * r.height * 0.7;
        e.particles.push({
          word: wordIndex,
          born: bornAt + Math.random() * 0.16,
          dur: 0.34 + Math.random() * 0.18,
          x0: sx,
          y0: sy,
          cx: (sx + x1) / 2 + (Math.random() - 0.3) * 44,
          cy: Math.min(sy, y1) - 6 - Math.random() * 24,
          x1,
          y1,
          size: v === "glyph" ? 1.5 + Math.random() * 1.1 : 0.9 + Math.random() * 0.8,
        });
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      e.clock += dt;
      frame += 1;
      if (frame % 45 === 1) readColor();

      const {
        autoPlay: loop,
        words: ws,
        variant: v,
        onTranscript: report,
        controlled: isControlled,
        livePhase: livePh,
        audioLevel: micLevel,
        lockedWordCount: lockedCount,
      } = propsRef.current;

      const reduced = e.reduced;
      let env = 0;
      let t = e.clock;
      const base = h - 5;
      const levelBoost = isControlled ? clamp01(micLevel) : 0.45;

      if (isControlled) {
        const targetEnv =
          livePh === "listening"
            ? 0.56 + 0.44 * levelBoost
            : livePh === "thinking"
            ? 0.24
            : 0;
        const rate = livePh === "listening" ? 7.5 : 5.0;
        e.liveEnv += (targetEnv - e.liveEnv) * Math.min(1, dt * rate);
        env = e.liveEnv;

        const hasWords = ws.length > 0;
        if (idlePhRef.current) {
          idlePhRef.current.style.opacity = livePh === "idle" && !hasWords ? "1" : "0";
        }
        if (listenPhRef.current) {
          listenPhRef.current.style.opacity =
            livePh === "listening" && !hasWords ? "1" : "0";
        }

        for (let i = 0; i < ws.length; i += 1) {
          const el = wordRefs.current[i];
          if (!el) continue;
          if (i < lockedCount) {
            el.style.opacity = "1";
            el.style.filter = "none";
            el.style.transform = "";
            continue;
          }
          const spawnAt = e.liveSpawns[i] ?? e.clock;
          const land = spawnAt + (reduced ? 0 : T.flight * 0.72);
          const p = clamp01((e.clock - land + 0.08) / T.resolve);
          const op = reduced ? 1 : p <= 0 ? 0 : 0.35 + 0.65 * smooth(p);
          const blur = reduced ? 0 : 6 * (1 - smooth(p));
          el.style.opacity = op.toFixed(3);
          el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
          el.style.transform = "";
        }

        if (!reduced && (env > 0.02 || livePh === "done")) {
          while (e.spawned < ws.length && e.clock >= (e.liveSpawns[e.spawned] ?? e.clock)) {
            const idx = e.spawned++;
            if (idx < lockedCount) continue;
            spawnWordParticles(
              idx,
              ws[idx],
              e.liveSpawns[idx] ?? e.clock,
              t,
              Math.max(0.28, env),
              base,
              v,
              levelBoost
            );
          }
        }
      } else {
        let tl = e.tl;
        t = e.clock - e.t0;
        if (tl && loop && t >= tl.next) {
          begin(false, 0);
          tl = e.tl;
          t = 0;
        }

        const ph: GlyphMoundPhase = tl ? phaseAt(tl, t) : "idle";
        if (ph !== e.phase) {
          e.phase = ph;
          setDemoPhase(ph);
          if (ph === "done" && !e.reported) {
            e.reported = true;
            report?.(ws.join(" "));
          }
        }
        const secs = tl && ph === "listening" ? Math.floor(Math.max(0, t - tl.tap)) : 0;
        if (secs !== e.seconds) {
          e.seconds = secs;
          setDemoSeconds(secs);
        }

        const idleOp = !tl
          ? 1
          : t < tl.tap
          ? tl.preClear
            ? 0
            : 1 - smooth((t - (tl.tap - 0.12)) / 0.12)
          : smooth((t - tl.placeholder) / 0.4);
        const firstSpawn = tl ? tl.spawns[0] ?? tl.think : 0;
        const listenOp =
          tl && t >= tl.tap && t < tl.think + 0.3
            ? smooth((t - tl.tap - 0.12) / 0.15) *
              (1 - smooth((t - firstSpawn - 0.05) / 0.3))
            : 0;
        if (idlePhRef.current) idlePhRef.current.style.opacity = String(idleOp);
        if (listenPhRef.current) listenPhRef.current.style.opacity = String(listenOp);

        for (let i = 0; i < ws.length; i += 1) {
          const el = wordRefs.current[i];
          if (!el) continue;
          let op = 0;
          let blur = 0;
          let lift = 0;
          if (tl) {
            if (t < tl.tap) {
              if (tl.preClear) {
                const c = clamp01((t - i * T.clearStagger) / T.clearDur);
                op = 1 - c;
                blur = 6 * c;
              }
            } else if (t >= tl.clear) {
              const c = clamp01((t - tl.clear - i * T.clearStagger) / T.clearDur);
              op = 1 - smooth(c);
              blur = 6 * c;
              lift = -3 * smooth(c);
            } else {
              const land = tl.spawns[i] + (reduced ? 0 : T.flight);
              const p = clamp01((t - land + 0.1) / T.resolve);
              op = reduced ? smooth(p * 2) : p <= 0 ? 0 : 0.3 + 0.7 * smooth(p);
              blur = reduced ? 0 : 7 * (1 - smooth(p));
            }
          }
          el.style.opacity = op.toFixed(3);
          el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
          el.style.transform = lift < -0.05 ? `translateY(${lift.toFixed(2)}px)` : "";
        }

        if (buttonRef.current && tl && !reduced) {
          const k = Math.exp(-(((t - tl.tap) / 0.07) ** 2));
          buttonRef.current.style.transform =
            k > 0.01 ? `scale(${(1 - 0.08 * k).toFixed(3)})` : "";
        }

        if (tl) {
          if (t >= tl.tap && t < tl.done) {
            env =
              smooth((t - tl.tap - 0.05) / 1.0) *
              (1 - 0.76 * smooth((t - tl.fall) / 1.1));
          } else if (t >= tl.done) {
            env = 0.24 * (1 - smooth((t - tl.done) / 0.6));
          }

          if (!reduced) {
            while (e.spawned < ws.length && t >= tl.spawns[e.spawned]) {
              const idx = e.spawned++;
              spawnWordParticles(
                idx,
                ws[idx],
                tl.spawns[idx],
                t,
                env,
                base,
                v,
                levelBoost
              );
            }
          }
        }
      }

      // ---- Canvas ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (w === 0 || (env <= 0.005 && e.particles.length === 0)) return;

      const col = e.color;
      const still = reduced;

      if (env > 0.005) {
        if (v === "glyph") {
          const cw = 5.0;
          const rh = 7.4;
          const cols = Math.floor((w - 12) / cw);
          const x0 = (w - cols * cw) / 2;
          const rows = 10;
          if (e.chars.length !== cols * rows) e.chars = new Array(cols * rows).fill("");
          ctx.font = "500 7.6px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const c = still ? w * 0.5 : moundCentre(t);
          for (let ci = 0; ci < cols; ci += 1) {
            const x = x0 + (ci + 0.5) * cw;
            const hp = env * 50 * shape(x, t, still, levelBoost);
            const floor = env * Math.exp(-(((x - c) / (w * 0.34)) ** 8));
            for (let r = 0; r < rows; r += 1) {
              const yc = r * rh + rh / 2;
              const d = hp - yc;
              let lv = d > 0 ? clamp01(d / (28 * Math.max(0.45, env)) + 0.3) : -1;
              if (r === 0 && floor > 0.2) lv = Math.max(lv, 0.18 + 0.3 * floor);
              let alpha: number;
              if (lv < 0) {
                if (d < -14 || still || Math.abs(x - c) > w * 0.35) continue;
                const idx = ci * rows + r;
                const seed =
                  Math.sin(idx * 12.9898 + Math.floor(t * 9) * 78.233) * 43758.5453;
                if (seed - Math.floor(seed) > 0.1 * env) continue;
                lv = 0.05;
                alpha = (e.dark ? 0.32 : 0.44) * env;
              } else {
                const n = still ? 0.7 : hn(ci, r, Math.floor(t * 12));
                if (r > 0 && n < 0.1 * (1 - lv)) continue;
                lv = clamp01(lv * (0.75 + 0.4 * n));
                alpha = (0.28 + 0.72 * lv) * Math.min(1, env * 3);
              }
              const idx = ci * rows + r;
              if (!e.chars[idx] || (!still && Math.random() < 0.32)) {
                e.chars[idx] = pickChar(lv);
              }
              ctx.fillStyle = `rgba(${col},${alpha.toFixed(3)})`;
              ctx.fillText(e.chars[idx], x, base - yc + 2);
            }
          }
        } else {
          const pitch = 4.8;
          const cols = Math.floor((w - 12) / pitch);
          const x0 = (w - cols * pitch) / 2;
          const rows = 15;
          const c = still ? w * 0.5 : moundCentre(t);
          for (let ci = 0; ci < cols; ci += 1) {
            const x = x0 + (ci + 0.5) * pitch;
            const hp = env * 50 * shape(x, t, still, levelBoost);
            const floor = env * Math.exp(-(((x - c) / (w * 0.34)) ** 8));
            for (let r = 0; r < rows; r += 1) {
              const yc = r * pitch + pitch / 2;
              const d = hp - yc;
              let lv = d > 0 ? clamp01(d / (28 * Math.max(0.45, env)) + 0.12) : -1;
              if (r === 0 && floor > 0.2) {
                lv = Math.max(
                  lv,
                  0.1 + 0.35 * floor * (0.6 + 0.4 * Math.sin(ci * 1.7 + t * 6))
                );
              }
              let rad: number;
              let alpha: number;
              if (lv < 0) {
                if (d < -10 || still || Math.abs(x - c) > w * 0.35) continue;
                const seed =
                  Math.sin((ci * rows + r) * 12.9898 + Math.floor(t * 9) * 78.233) *
                  43758.5453;
                if (seed - Math.floor(seed) > 0.12 * env) continue;
                rad = 0.5;
                alpha = 0.35 * env;
              } else {
                const n = still ? 0.7 : hn(ci, r, Math.floor(t * 12));
                if (r > 0 && n < 0.34 * (1 - lv)) continue;
                const q = clamp01(lv * (0.3 + 0.95 * n));
                rad = 0.45 + 1.75 * q ** 1.25;
                alpha = (0.3 + 0.7 * q) * Math.min(1, env * 3);
              }
              ctx.fillStyle = `rgba(${col},${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(x, base - yc + 2, rad, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (!reduced && e.particles.length > 0) {
        const at = (p: Particle, u: number) => {
          const q = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
          const a = 1 - q;
          return [
            a * a * p.x0 + 2 * a * q * p.cx + q * q * p.x1,
            a * a * p.y0 + 2 * a * q * p.cy + q * q * p.y1,
          ];
        };
        const keep: Particle[] = [];
        for (const p of e.particles) {
          const age = t - p.born;
          if (age < 0) {
            keep.push(p);
            continue;
          }
          const u = age / p.dur;
          if (u > 1.45) continue;
          keep.push(p);
          const fade = u <= 1 ? 1 : 1 - (u - 1) / 0.45;
          const [x, y] = at(p, Math.min(1, u));
          const jx = u > 1 ? (Math.random() - 0.5) * 1.6 : 0;
          const jy = u > 1 ? (Math.random() - 0.5) * 1.6 : 0;
          if (u > 0.04 && u < 1) {
            const [bx, by] = at(p, Math.max(0, u - 0.07));
            const g = ctx.createLinearGradient(bx, by, x, y);
            g.addColorStop(0, `rgba(${col},0)`);
            g.addColorStop(1, `rgba(${col},${(0.42 * fade).toFixed(3)})`);
            ctx.strokeStyle = g;
            ctx.lineWidth = p.size * 0.7;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          ctx.fillStyle = `rgba(${col},${(0.95 * fade).toFixed(3)})`;
          if (v === "glyph") {
            ctx.fillRect(x + jx - p.size / 2, y + jy - p.size / 2, p.size, p.size);
          } else {
            ctx.beginPath();
            ctx.arc(x + jx, y + jy, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        e.particles = keep;
      }

      if ("filter" in ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = e.dark ? "lighter" : "source-over";
        ctx.globalAlpha = e.dark ? 0.65 : 0.24;
        ctx.filter = `blur(${(2.4 * dpr).toFixed(1)}px)`;
        ctx.drawImage(canvas, 0, 0);
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      io.disconnect();
      mq.removeEventListener?.("change", onMq);
    };
  }, [begin]);

  const activePhase = controlled ? livePhase ?? "idle" : demoPhase;
  const activeSeconds = controlled ? elapsedSeconds : demoSeconds;
  const live = activePhase === "listening" || activePhase === "thinking";
  const isVoiceLocked = live;

  const statusRef = useRef("0:00");
  if (!controlled && activePhase === "thinking") statusRef.current = thinkingLabel;
  else if (activePhase === "listening") {
    const mins = Math.floor(activeSeconds / 60);
    const secs = activeSeconds % 60;
    statusRef.current = `${mins}:${String(secs).padStart(2, "0")}`;
  }
  const status = statusRef.current;
  const voiceButtonLabel =
    activePhase === "listening"
      ? stopLabel
      : activePhase === "thinking"
      ? thinkingLabel
      : startLabel;

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isVoiceLocked) {
      if (event.key === "Enter") {
        event.preventDefault();
      }
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!disabled && ((value ?? "").trim() || hasAttachment)) {
        onSubmit?.();
      }
    }
  };

  if (isComposer) {
    return (
      <div
        ref={cardRef}
        className={cn(
          "relative w-full overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90 shadow-xs transition-[min-height,box-shadow] duration-200 focus-within:ring-2 focus-within:ring-brand-700 motion-reduce:transition-none dark:bg-neutral-900 dark:ring-neutral-800 dark:focus-within:ring-brand-400",
          showAnimatedOverlay ? "min-h-[124px]" : "min-h-[52px]",
          className
        )}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        />

        <div
          className={cn(
            "relative z-10 flex w-full flex-col gap-2 py-2 pr-2 pl-4",
            showAnimatedOverlay && "min-h-[124px] justify-between"
          )}
        >
          {attachmentPreview && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {attachmentPreview}
            </div>
          )}
          <div className={cn("flex w-full gap-2", showAnimatedOverlay ? "flex-1 flex-col justify-between" : "items-center")}>
          <div className={cn("relative min-w-0 flex-1", showAnimatedOverlay && "pr-24 pb-9")}>
            <textarea
              ref={setTextareaRef}
              rows={1}
              lang={language}
              aria-label={inputAriaLabel}
              aria-readonly={isVoiceLocked || undefined}
              value={showAnimatedOverlay ? activeSource : value}
              onChange={(e) => {
                if (!isVoiceLocked) {
                  onChange(e.target.value);
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={showAnimatedOverlay ? "" : placeholder}
              readOnly={isVoiceLocked}
              disabled={disabled}
              maxLength={maxLength}
              className={cn(
                "relative z-20 block min-h-[24px] w-full resize-none bg-transparent py-1.5 text-sm leading-6 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                showAnimatedOverlay
                  ? isVoiceLocked
                    ? "max-h-[76px] cursor-default text-transparent caret-transparent selection:bg-brand-100 dark:selection:bg-brand-900/50"
                    : "max-h-[76px] text-transparent caret-neutral-900 selection:bg-brand-100 dark:caret-neutral-100 dark:selection:bg-brand-900/50"
                  : isVoiceLocked
                  ? "max-h-[132px] cursor-default text-neutral-900 caret-transparent placeholder:text-neutral-500 dark:text-neutral-100 dark:placeholder:text-neutral-400"
                  : "max-h-[132px] text-neutral-900 placeholder:text-neutral-500 dark:text-neutral-100 dark:placeholder:text-neutral-400"
              )}
            />
            {showAnimatedOverlay && (
              <div
                lang={language}
                aria-live="polite"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 max-h-[76px] select-none overflow-hidden py-1.5 text-sm leading-6"
              >
                <span
                  ref={idlePhRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-1.5 whitespace-nowrap text-neutral-500 dark:text-neutral-400"
                  style={{ opacity: 0 }}
                >
                  {placeholder}
                </span>
                <span
                  ref={listenPhRef}
                  aria-hidden={words.length > 0}
                  className="pointer-events-none absolute left-0 top-1.5 whitespace-nowrap text-neutral-500 dark:text-neutral-400"
                  style={{ opacity: words.length === 0 ? 1 : 0 }}
                >
                  {listeningLabel}
                </span>
                <p className="relative m-0 text-neutral-900 dark:text-neutral-100">
                  {words.map((wd, i) => (
                    <Fragment key={`${i}-${wd}`}>
                      <span
                        ref={(el) => {
                          wordRefs.current[i] = el;
                        }}
                        className="inline-block"
                        style={{ opacity: i < lockedWordCount ? 1 : 0 }}
                      >
                        {wd}
                      </span>
                      {i < words.length - 1 ? " " : null}
                    </Fragment>
                  ))}
                </p>
              </div>
            )}
          </div>

          {activePhase === "listening" && (
            <div
              className="pointer-events-none absolute right-3.5 top-3 flex items-center gap-[5px] text-[11px] font-medium tabular-nums text-neutral-600 dark:text-neutral-300"
              aria-hidden="true"
            >
              <span className="block h-[6px] w-[6px] rounded-full bg-brand-700 dark:bg-brand-400" />
              <span>{status}</span>
            </div>
          )}

          <div
            className={cn(
              "flex shrink-0 items-center gap-1.5",
              showAnimatedOverlay && "self-end"
            )}
          >
            {onImageSelect && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={attachmentAccept}
                  className="sr-only"
                  aria-hidden="true"
                  tabIndex={-1}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) onImageSelect(file);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={sending || imageDisabled || activePhase === "listening" || activePhase === "thinking"}
                  aria-label={attachImageLabel}
                  title={attachImageLabel}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 w-9 shrink-0 rounded-xl"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </Button>
              </>
            )}

            {onCameraClick && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={sending || cameraDisabled || activePhase === "listening" || activePhase === "thinking"}
                aria-label={cameraLabel}
                title={cameraLabel}
                onClick={onCameraClick}
                className="h-9 w-9 shrink-0 rounded-xl"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}

            {onLiveClick && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={sending || cameraDisabled || activePhase === "listening" || activePhase === "thinking"}
                aria-label={liveLabel}
                title={liveLabel}
                onClick={onLiveClick}
                className="h-9 shrink-0 gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 hover:text-brand-800 dark:text-brand-300 dark:hover:bg-brand-950/60 dark:hover:text-brand-200"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>{liveLabel}</span>
              </Button>
            )}

            {voiceSupported && (
              <Button
                ref={buttonRef}
                type="button"
                size="icon"
                variant={activePhase === "listening" ? "default" : "ghost"}
                disabled={sending || activePhase === "thinking"}
                aria-label={voiceButtonLabel}
                onClick={onPress}
                className={cn(
                  "h-9 w-9 shrink-0 rounded-xl",
                  activePhase === "listening" &&
                    "bg-brand-700 text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
                )}
              >
                {activePhase === "thinking" ? (
                  <Loader2
                    className="h-4 w-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : activePhase === "listening" ? (
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            )}

            {sending ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onStopSending}
                className="h-9 shrink-0 rounded-xl px-3.5"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{stopSendLabel}</span>
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={(!value.trim() && !hasAttachment) || activePhase === "listening" || activePhase === "thinking"}
                className="h-9 shrink-0 rounded-xl px-3.5"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{sendLabel}</span>
              </Button>
            )}
          </div>
          </div>
        </div>

        <style>{`
          @keyframes gmv-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }
          @media (prefers-reduced-motion: no-preference) {
            .gmv-pulse { animation: gmv-pulse 1.1s ease-in-out infinite; }
          }
        `}</style>
      </div>
    );
  }

  // Standalone demo fallback mode
  const iconClass = (on: boolean) =>
    cn(
      "absolute inset-0 grid place-items-center transition-[opacity,transform] motion-reduce:transition-none",
      on
        ? "scale-100 opacity-100 duration-200 delay-[120ms]"
        : "scale-75 opacity-0 duration-[140ms] delay-0"
    );

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950",
        className
      )}
      style={{ width: "100%", height, minHeight: 200 } as CSSProperties}
    >
      <div
        ref={cardRef}
        className="relative h-[136px] w-full max-w-[440px] overflow-hidden rounded-[22px] bg-sand/85 text-neutral-900 ring-1 ring-neutral-200/90 shadow-lg shadow-neutral-900/5 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-neutral-800 dark:shadow-black/40"
      >
        <div
          lang={language}
          className="absolute select-none overflow-hidden text-sm leading-[19.5px]"
          style={{ left: 18, top: 15, right: 110, maxHeight: 74 }}
          aria-live="polite"
        >
          <span
            ref={idlePhRef}
            aria-hidden={activePhase !== "idle"}
            className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-neutral-500 dark:text-neutral-400"
            style={{ opacity: 1 }}
          >
            {placeholder}
          </span>
          <span
            ref={listenPhRef}
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-neutral-600 dark:text-neutral-300"
            style={{ opacity: 0 }}
          >
            {listeningLabel}
          </span>
          <p className="relative m-0 text-neutral-900 dark:text-neutral-100">
            {words.map((wd, i) => (
              <Fragment key={`${i}-${wd}`}>
                <span
                  ref={(el) => {
                    wordRefs.current[i] = el;
                  }}
                  className="inline-block"
                  style={{ opacity: 0 }}
                >
                  {wd}
                </span>
                {i < words.length - 1 ? " " : null}
              </Fragment>
            ))}
          </p>
        </div>

        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0"
        />

        <div
          className={cn(
            "absolute flex items-center gap-[5px] text-[11px] font-medium tabular-nums text-neutral-600 transition-opacity duration-300 motion-reduce:transition-none dark:text-neutral-300",
            live ? "opacity-100" : "opacity-0"
          )}
          style={{ right: 18, top: 15, height: 19.5 }}
          aria-hidden={!live}
        >
          <span
            className={cn(
              "block h-[6px] w-[6px] rounded-full bg-brand-700 dark:bg-brand-400",
              activePhase === "thinking" && "gmv-pulse"
            )}
          />
          <span>{status}</span>
        </div>

        <button
          ref={buttonRef}
          type="button"
          onClick={onPress}
          disabled={activePhase === "thinking"}
          aria-label={voiceButtonLabel}
          className={cn(
            "absolute grid h-10 w-10 cursor-pointer place-items-center rounded-full outline-none transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-wait active:scale-95 motion-reduce:transition-none",
            activePhase === "listening"
              ? "bg-brand-700 text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
              : "bg-white/90 text-neutral-900 ring-1 ring-neutral-200/80 hover:bg-white dark:bg-neutral-800 dark:text-neutral-100 dark:ring-neutral-700 dark:hover:bg-neutral-700"
          )}
          style={{ right: 14, bottom: 18 }}
        >
          <span className={iconClass(!live)}>
            <Mic className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className={iconClass(activePhase === "listening")}>
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
          </span>
          <span className={iconClass(activePhase === "thinking")}>
            <span className="flex gap-[3px]">
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className="block h-[3.5px] w-[3.5px] rounded-full bg-current"
                />
              ))}
            </span>
          </span>
        </button>

        <style>{`
          @keyframes gmv-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }
          @media (prefers-reduced-motion: no-preference) {
            .gmv-pulse { animation: gmv-pulse 1.1s ease-in-out infinite; }
          }
        `}</style>
      </div>
    </div>
  );
}
