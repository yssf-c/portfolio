"use client";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { MapPin, RotateCcw } from "lucide-react";

// Positions are percentages of the scatter box, so the pile keeps its shape at every size.
const travelPhotos = [
  {
    src: "/travel/amsterdam.jpg",
    alt: "Amsterdam",
    location: "Amsterdam, NL",
    rotate: -6,
    x: "2%",
    y: "3%",
    z: 2,
    width: 160,
    height: 210,
  },
  {
    src: "/travel/barcelona.jpg",
    alt: "Barcelona",
    location: "Barcelona, ES",
    rotate: 4,
    x: "30%",
    y: "-2%",
    z: 3,
    width: 150,
    height: 200,
  },
  {
    src: "/travel/chelsea-cottage.jpg",
    alt: "Chelsea Cottage",
    location: "Chelsea, QC",
    rotate: -2,
    x: "16%",
    y: "27%",
    z: 7,
    width: 145,
    height: 190,
  },
  {
    src: "/travel/french-rivera.jpg",
    alt: "French Riviera",
    location: "Côte d'Azur, FR",
    rotate: 5,
    x: "58%",
    y: "4%",
    z: 4,
    width: 150,
    height: 200,
  },
  {
    src: "/travel/laarache.jpg",
    alt: "Laarache",
    location: "Larache, MA",
    rotate: -4,
    x: "0%",
    y: "55%",
    z: 5,
    width: 155,
    height: 205,
  },
  {
    src: "/travel/nerja.jpg",
    alt: "Nerja",
    location: "Nerja, ES",
    rotate: 7,
    x: "44%",
    y: "24%",
    z: 1,
    width: 140,
    height: 185,
  },
  {
    src: "/travel/nice.jpg",
    alt: "Nice",
    location: "Nice, FR",
    rotate: -3,
    x: "27%",
    y: "58%",
    z: 6,
    width: 155,
    height: 205,
  },
  {
    src: "/travel/ottawa-sunset.jpg",
    alt: "Ottawa Sunset",
    location: "Ottawa, CA",
    rotate: 3,
    x: "70%",
    y: "33%",
    z: 8,
    width: 148,
    height: 195,
  },
  {
    src: "/travel/victoria-islands.jpg",
    alt: "Victoria Islands",
    location: "Victoria, CA",
    rotate: -5,
    x: "53%",
    y: "60%",
    z: 9,
    width: 155,
    height: 200,
  },
];

/**
 * The pile of travel prints. Its own component, memoised, so the hover state
 * of the prints lives here and the music player's playback ticks never reach it.
 */
const TravelCollage = memo(function TravelCollage({ isInView }: { isInView: boolean }) {
  const [hoveredPhoto, setHoveredPhoto] = useState<number | null>(null);
  // The print last pointed at stays on top while it settles back, instead of dropping behind its neighbours at once.
  const [lastPhoto, setLastPhoto] = useState<number | null>(null);
  const leaveTimer = useRef(0);
  const enterPhoto = (index: number) => {
    window.clearTimeout(leaveTimer.current);
    setHoveredPhoto(index);
    setLastPhoto(index);
  };
  // Held for a moment, so crossing from one print to the next does not flash the whole pile bright.
  const leavePhoto = () => {
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHoveredPhoto(null), 90);
  };
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  return (
    <motion.div
      initial={{ opacity: 0, x: -40 }}
      animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -40 }}
      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      className="relative w-full lg:w-auto flex flex-col items-center"
    >
      {/* Label */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={
          isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: -20 }
        }
        transition={{ duration: 0.6, delay: 0.1 }}
        className="text-center mb-12"
      >
        <span className="bracket-label">Recent Travels</span>
      </motion.div>

      {/* Photo scatter container */}
      <div className="photo-album-container relative w-[320px] h-[460px] [--photo-scale:0.62] md:w-[480px] md:h-[520px] md:[--photo-scale:0.78] lg:w-[520px] lg:h-[540px] lg:[--photo-scale:0.85] xl:w-[600px] xl:h-[580px] xl:[--photo-scale:0.95]">
        {travelPhotos.map((photo, i) => (
          // The outer box only places the print and plays its entrance, so the area that
          // counts as "over this print" never moves; the inner one answers the pointer.
          // (One element doing both made a print slip out from under the pointer as it
          // straightened, and held each print's hover back by its entrance delay.)
          <motion.div
            key={i}
            initial={{
              opacity: 0,
              scale: 0.7,
              rotate: photo.rotate * 2,
              y: 40,
            }}
            animate={
              isInView
                ? { opacity: 1, scale: 1, rotate: photo.rotate, y: 0 }
                : { opacity: 0, scale: 0.7, rotate: photo.rotate * 2, y: 40 }
            }
            transition={{
              duration: 0.7,
              delay: 0.15 + i * 0.1,
              ease: [0.16, 1, 0.3, 1],
            }}
            onMouseEnter={() => enterPhoto(i)}
            onMouseLeave={leavePhoto}
            className="absolute cursor-pointer"
            style={{
              left: photo.x,
              top: photo.y,
              zIndex: hoveredPhoto === i ? 30 : lastPhoto === i ? 20 : photo.z,
              filter:
                hoveredPhoto !== null && hoveredPhoto !== i
                  ? "brightness(0.6)"
                  : "brightness(1)",
              transition: "filter 0.4s ease",
            }}
          >
            <motion.div
              initial={false}
              animate={{
                scale: hoveredPhoto === i ? 1.08 : 1,
                rotate: hoveredPhoto === i ? -photo.rotate : 0,
              }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
            {/* Polaroid-style photo card */}
            <div
              className="photo-card relative bg-[#f5f0e8] p-[6px] pb-[24px] md:p-[8px] md:pb-[28px] shadow-xl"
              style={{
                transition: "box-shadow 0.4s ease",
                boxShadow:
                  hoveredPhoto === i
                    ? "0 20px 50px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05)"
                    : "0 8px 30px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.03)",
              }}
            >
              <div
                className="relative overflow-hidden"
                style={{
                  width: `calc(${photo.width}px * var(--photo-scale))`,
                  height: `calc(${photo.height}px * var(--photo-scale))`,
                }}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  className="object-cover"
                  sizes="(min-width: 1280px) 152px, (min-width: 1024px) 136px, (min-width: 768px) 125px, 100px"
                />
                {/* Subtle film grain on each photo */}
                <div
                  className="grain-fine absolute inset-0 pointer-events-none opacity-[0.12] mix-blend-overlay"
                />
                {/* Warm vignette */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.15) 100%)",
                  }}
                />
              </div>

              {/* Tape strip decoration on some photos */}
              {(i === 0 || i === 4 || i === 7) && (
                <div
                  className="absolute -top-[8px] left-1/2 -translate-x-1/2 w-[40px] md:w-[48px] h-[14px] md:h-[16px]"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.12) 100%)",
                    backdropFilter: "blur(2px)",
                    transform: `translateX(-50%) rotate(${i === 4 ? 2 : i === 7 ? -1 : 0}deg)`,
                  }}
                />
              )}

              {/* Location indicator on hover */}
              <AnimatePresence>
                {hoveredPhoto === i && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.2 }}
                    className="absolute bottom-[3px] md:bottom-[4px] left-0 right-0 flex items-center justify-center gap-[3px] pointer-events-none"
                  >
                    <MapPin className="w-[9px] h-[9px] md:w-[10px] md:h-[10px] text-[#8a7a6a]" strokeWidth={2.5} />
                    <span className="text-[8px] md:text-[9px] font-mono tracking-[0.08em] uppercase text-[#8a7a6a]">
                      {photo.location}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            </motion.div>
          </motion.div>
        ))}

        {/* Decorative scattered elements */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 0.28 } : { opacity: 0 }}
          transition={{ duration: 1, delay: 1 }}
          className="absolute -bottom-9 right-2 font-script text-foreground text-2xl md:text-3xl select-none pointer-events-none"
          style={{ transform: "rotate(-8deg)" }}
        >
          memories
        </motion.div>
      </div>
    </motion.div>
  );
});

/* ─────────────────────────── Vinyl player ─────────────────────────── */

// Deezer track ID for "SOMETIMES" by Riles (from The 25th Hour)
const DEEZER_TRACK_ID = "3579493971";

// Platter: 33⅓ RPM is 200°/s, one turn every 1.8 s.
const PLATTER_DEG_PER_S = 200;
const SPIN_UP_RATE = 6.5; // ~95% of speed in ~450 ms
const COAST_RATE = 4.5; // momentum mostly gone in ~650 ms, then a gentle settle
const OMEGA_AT_REST = 0.15;

// Tonearm geometry, in units of the record's diameter, measured from the
// top-left corner of the record's box (the record's centre is at 0.5, 0.5).
const ARM_PIVOT_X = 0.93;
const ARM_PIVOT_Y = 0.07;
const ARM_LENGTH = 0.62;
const ARM_REST_DEG = 80.5; // parked on its post, clear of the rim
const GROOVE_LEAD_IN = 0.482; // radius where the stylus drops
const GROOVE_RUN_OUT = 0.258; // radius where the music ends
const ARM_SWING_RATE = 5.5;
const ARM_LIFT_RATE = 9;
const PIVOT_TO_CENTRE = Math.hypot(0.5 - ARM_PIVOT_X, 0.5 - ARM_PIVOT_Y);
const PIVOT_TO_CENTRE_DEG =
  (Math.atan2(0.5 - ARM_PIVOT_Y, 0.5 - ARM_PIVOT_X) * 180) / Math.PI;

/** The arm's angle that puts the stylus on the groove reached at `progress`. */
function armAngleAt(progress: number) {
  const r = GROOVE_LEAD_IN + (GROOVE_RUN_OUT - GROOVE_LEAD_IN) * progress;
  const cos =
    (PIVOT_TO_CENTRE ** 2 + ARM_LENGTH ** 2 - r * r) /
    (2 * PIVOT_TO_CENTRE * ARM_LENGTH);
  return (
    PIVOT_TO_CENTRE_DEG -
    (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI
  );
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Ramps `audio.volume` so play and pause never click. A plain volume ramp works
 * on any browser without routing Deezer's CDN through Web Audio (no CORS). It
 * finishes on a timer too, so a pause still lands in a background tab, where
 * animation frames stop. Returns a cancel function.
 */
function fadeVolume(
  audio: HTMLAudioElement,
  to: number,
  ms: number,
  done?: () => void
) {
  const from = audio.volume;
  if (document.hidden || from === to) {
    audio.volume = to;
    done?.();
    return () => {};
  }
  const start = performance.now();
  let raf = 0;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(timer);
    audio.volume = to;
    done?.();
  };
  const step = (now: number) => {
    const t = clamp01((now - start) / ms);
    const eased = t * t * (3 - 2 * t);
    audio.volume = clamp01(from + (to - from) * eased);
    if (t >= 1) finish();
    else raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  const timer = window.setTimeout(finish, ms + 80);
  return () => {
    finished = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(timer);
  };
}

const svgId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "");

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ marginLeft: "9%" }}>
      <path
        d="M7.2 5.4v13.2c0 .82.9 1.32 1.6.88l10.3-6.6a1.04 1.04 0 0 0 0-1.76L8.8 4.52c-.7-.44-1.6.06-1.6.88Z"
        fill="currentColor"
      />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.4" y="5" width="3.7" height="14" rx="1.1" fill="currentColor" />
      <rect x="13.9" y="5" width="3.7" height="14" rx="1.1" fill="currentColor" />
    </svg>
  );
}

/** The pressed paper label: type set around the spindle, in a 100×100 box. */
const LabelArt = memo(function LabelArt() {
  const id = svgId(useId());
  return (
    <svg viewBox="0 0 100 100" className="vp-label-art" aria-hidden="true">
      <defs>
        <path id={`${id}-arc`} d="M 7.5 50 A 42.5 42.5 0 0 0 92.5 50" />
        <radialGradient id={`${id}-bore`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#d9d4c8" />
          <stop offset="0.6" stopColor="#8d877b" />
          <stop offset="1" stopColor="#4a463f" />
        </radialGradient>
      </defs>
      {/* Pressing ridge stamped into the paper */}
      <circle cx="50" cy="50" r="31" className="vp-label-ridge-shadow" />
      <circle cx="50" cy="50" r="31.7" className="vp-label-ridge-light" />
      <text x="50" y="29.5" className="vp-label-artist">
        RILES
      </text>
      <line x1="43" y1="34.2" x2="57" y2="34.2" className="vp-label-rule" />
      <text x="50" y="73.4" className="vp-label-title">
        SOMETIMES
      </text>
      <text x="50" y="80" className="vp-label-meta">
        SIDE A · 33⅓ RPM
      </text>
      <text className="vp-label-arc">
        <textPath href={`#${id}-arc`} startOffset="50%">
          THE 25TH HOUR · STEREO
        </textPath>
      </text>
      {/* Spindle bore with a thin metal eyelet */}
      <circle cx="50" cy="50" r="3.1" fill={`url(#${id}-bore)`} />
      <circle cx="50" cy="50" r="2.3" fill="#070707" />
    </svg>
  );
});

/**
 * A slender tonearm drawn along +x from its pivot at (0, 0), stylus at
 * (620, 0): 1 unit is a thousandth of the record's diameter. The shadow copy
 * is the same silhouette in flat black, blurred in CSS.
 */
const Tonearm = memo(function Tonearm({ shadow = false }: { shadow?: boolean }) {
  const id = svgId(useId());
  const tube = shadow ? "#000" : `url(#${id}-tube)`;
  const weight = shadow ? "#000" : `url(#${id}-weight)`;
  const shell = shadow ? "#000" : `url(#${id}-shell)`;
  const gold = shadow ? "#000" : `url(#${id}-gold)`;
  return (
    <svg viewBox="-60 -30 700 60" aria-hidden="true">
      {!shadow && (
        <defs>
          <linearGradient id={`${id}-tube`} gradientUnits="userSpaceOnUse" x1="0" y1="-4" x2="0" y2="4">
            <stop offset="0" stopColor="#9a9aa0" />
            <stop offset="0.35" stopColor="#3d3d42" />
            <stop offset="1" stopColor="#111113" />
          </linearGradient>
          <linearGradient id={`${id}-weight`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#55555b" />
            <stop offset="0.45" stopColor="#1e1e21" />
            <stop offset="1" stopColor="#0b0b0c" />
          </linearGradient>
          <linearGradient id={`${id}-shell`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5c5c62" />
            <stop offset="1" stopColor="#18181b" />
          </linearGradient>
          <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4e5b9" />
            <stop offset="0.45" stopColor="#b28c4c" />
            <stop offset="0.7" stopColor="#e4cb8f" />
            <stop offset="1" stopColor="#7a5c2a" />
          </linearGradient>
        </defs>
      )}
      {/* Counterweight on its stub */}
      <rect x="-36" y="-3.4" width="36" height="6.8" fill={tube} />
      <rect x="-60" y="-15" width="28" height="30" rx="5" fill={weight} />
      {!shadow && <rect x="-47.5" y="-15" width="1.8" height="30" fill={gold} />}
      {/* Arm tube, a long gentle S toward the headshell */}
      <path d="M8 0 C 190 0 380 -13 548 -8.5" fill="none" stroke={tube} strokeWidth="8" strokeLinecap="round" />
      {!shadow && (
        <path d="M8 -2.2 C 190 -2.2 380 -15.2 548 -10.7" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.1" strokeLinecap="round" />
      )}
      {/* Headshell, finger lift, cartridge */}
      <path d="M538 -15.5 L612 -13.5 Q628 -13 628 -4 L628 7 Q628 11 622 11 L542 8 Q536 7.6 536 2 L536 -11 Q536 -15.6 538 -15.5 Z" fill={shell} />
      <path d="M596 -13 L606 -27 L616 -27" fill="none" stroke={gold} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="584" y="-9" width="38" height="15" rx="2" fill={shadow ? "#000" : "#0b0b0c"} />
      {!shadow && (
        <>
          <path d="M538 -15.5 L612 -13.5" stroke={gold} strokeWidth="1" opacity="0.7" />
          <rect x="590" y="-6" width="10" height="1.4" fill={gold} opacity="0.85" />
          <circle cx="620" cy="0" r="2" fill="#f6e8c2" />
        </>
      )}
      {/* Pivot gimbal */}
      <circle r="22" fill={shadow ? "#000" : "#18181b"} />
      {!shadow && (
        <>
          <circle r="20.5" fill="none" stroke={gold} strokeWidth="3" />
          <circle r="10" fill={gold} />
          <circle r="3" fill="#121214" />
        </>
      )}
    </svg>
  );
});

/**
 * The record and its sleeve. Its own component, memoised, so playback only
 * ever re-renders the player, never the travel prints. Everything that moves
 * every frame (the platter, the tonearm, the progress ring and seek fill) is
 * written straight to the DOM from one rAF loop; React hears about the time
 * once a second.
 */
const VinylPlayer = memo(function VinylPlayer({
  isInView,
  isNear,
}: {
  isInView: boolean;
  isNear: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sleeveRef = useRef<HTMLButtonElement>(null);
  const sleeveSlotRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const progressRingRef = useRef<SVGCircleElement>(null);
  const armRef = useRef<HTMLDivElement>(null);
  const armShadowRef = useRef<HTMLDivElement>(null);
  const seekRef = useRef<HTMLDivElement>(null);
  const seekFillRef = useRef<HTMLSpanElement>(null);
  const seekRailRef = useRef<HTMLSpanElement>(null);

  // Mutable physics + intent, read by the loop without re-rendering.
  const sim = useRef({
    angle: 0,
    omega: 0,
    arm: ARM_REST_DEG,
    lift: 1,
    playing: false,
    buffering: false,
    visible: true,
    reduced: false,
    second: 0,
  });
  const kickRef = useRef<() => void>(() => {});
  const paintRef = useRef<() => void>(() => {});
  const cancelFadeRef = useRef<(() => void) | null>(null);
  const pendingPlayRef = useRef(false);
  const audioRetriesRef = useRef(0);
  const settleTimerRef = useRef(0);
  const scrubRectRef = useRef<DOMRect | null>(null);
  const tiltRef = useRef({
    active: false,
    rect: null as DOMRect | null,
    raf: 0,
    x: 0,
    y: 0,
  });

  const [wantsPreview, setWantsPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentSecond, setCurrentSecond] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const setPlaying = useCallback((value: boolean) => {
    sim.current.playing = value;
    setIsPlaying(value);
  }, []);
  const setBuffering = useCallback((value: boolean) => {
    sim.current.buffering = value;
    setIsBuffering(value);
  }, []);

  // When a preview ends, the ring and seek fill glide home instead of snapping.
  const settleProgress = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    root.dataset.settle = "";
    window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      delete root.dataset.settle;
    }, 800);
  }, []);
  const unsettleProgress = useCallback(() => {
    window.clearTimeout(settleTimerRef.current);
    if (rootRef.current) delete rootRef.current.dataset.settle;
  }, []);

  // ── The platter / tonearm / progress loop ─────────────────────────────
  useEffect(() => {
    const s = sim.current;
    const root = rootRef.current;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    s.reduced = motionQuery.matches;
    let raf = 0;
    let last = 0;

    const progress = () => {
      const audio = audioRef.current;
      if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) {
        return 0;
      }
      return clamp01(audio.currentTime / audio.duration);
    };
    const armTarget = (p: number) => (s.playing ? armAngleAt(p) : ARM_REST_DEG);
    // The stylus only touches down once the music is actually running.
    const liftTarget = (target: number) =>
      s.playing && !s.buffering && Math.abs(target - s.arm) < 0.75 ? 0 : 1;

    const paint = () => {
      const p = progress();
      const ring = progressRingRef.current;
      if (ring) ring.style.strokeDashoffset = String(1 - p);
      if (seekFillRef.current) {
        seekFillRef.current.style.transform = `scaleX(${p})`;
      }
      if (seekRailRef.current) {
        seekRailRef.current.style.transform = `translateX(${p * 100}%)`;
      }
      if (discRef.current) {
        discRef.current.style.transform = `rotate(${s.angle}deg)`;
      }
      if (armRef.current) {
        armRef.current.style.transform = `translateY(-50%) rotate(${s.arm}deg) scale(${1 + s.lift * 0.018})`;
      }
      if (armShadowRef.current) {
        // Light from the upper left: a raised arm throws its shadow further.
        armShadowRef.current.style.transform = `translate(${0.5 + s.lift * 0.9}%, ${18 + s.lift * 40}%) translateY(-50%) rotate(${s.arm}deg)`;
      }
      const audio = audioRef.current;
      if (audio) {
        const second = Math.floor(audio.currentTime);
        if (second !== s.second) {
          s.second = second;
          setCurrentSecond(second);
        }
      }
    };

    const step = (dt: number) => {
      if (s.reduced) {
        s.omega = 0;
      } else {
        if (s.playing) {
          s.omega += (PLATTER_DEG_PER_S - s.omega) * (1 - Math.exp(-dt * SPIN_UP_RATE));
        } else {
          s.omega *= Math.exp(-dt * COAST_RATE);
          if (s.omega < OMEGA_AT_REST) s.omega = 0;
        }
        s.angle = (s.angle + s.omega * dt) % 360;
      }
      const target = armTarget(progress());
      if (s.reduced) {
        s.arm = target;
        s.lift = liftTarget(target);
      } else {
        s.arm += (target - s.arm) * (1 - Math.exp(-dt * ARM_SWING_RATE));
        s.lift += (liftTarget(target) - s.lift) * (1 - Math.exp(-dt * ARM_LIFT_RATE));
      }
    };

    const settled = () => {
      if (s.playing || s.omega > 0) return false;
      const target = armTarget(progress());
      if (Math.abs(target - s.arm) > 0.01) return false;
      if (Math.abs(liftTarget(target) - s.lift) > 0.004) return false;
      s.arm = target;
      s.lift = liftTarget(target);
      return true;
    };

    const needsFrame = () => s.visible && !document.hidden && !settled();

    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
      last = now;
      step(dt);
      paint();
      if (needsFrame()) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
        last = 0;
      }
    };

    const kick = () => {
      if (raf) return;
      if (needsFrame()) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else {
        paint();
      }
    };
    kickRef.current = kick;
    paintRef.current = paint;

    const observer = new IntersectionObserver(
      ([entry]) => {
        s.visible = entry.isIntersecting;
        kick();
      },
      { rootMargin: "200px 0px" }
    );
    if (root) observer.observe(root);
    const onMotionChange = () => {
      s.reduced = motionQuery.matches;
      kick();
    };
    motionQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", kick);
    kick();

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      kickRef.current = () => {};
      paintRef.current = () => {};
      observer.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", kick);
    };
  }, []);

  // ── Preview URL ───────────────────────────────────────────────────────
  // Fetched once the player is near the viewport or touched; again on retry.
  const shouldFetchPreview = isNear || wantsPreview;
  useEffect(() => {
    if (!shouldFetchPreview) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(
          `/api/music/preview?trackId=${DEEZER_TRACK_ID}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Preview lookup failed: ${response.status}`);
        const data: unknown = await response.json();
        const url =
          data && typeof data === "object" && "previewUrl" in data
            ? (data as { previewUrl: unknown }).previewUrl
            : null;
        if (typeof url !== "string" || !url) throw new Error("No preview URL");
        setPreviewUrl(url);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Failed to fetch preview:", error);
        setFetchFailed(true);
        if (pendingPlayRef.current) {
          pendingPlayRef.current = false;
          setPlaying(false);
          setBuffering(false);
          kickRef.current();
        }
      }
    })();
    return () => controller.abort();
  }, [shouldFetchPreview, fetchNonce, setPlaying, setBuffering]);

  const retryFetch = useCallback(() => {
    audioRetriesRef.current = 0;
    setFetchFailed(false);
    setWantsPreview(true);
    setFetchNonce((n) => n + 1);
  }, []);

  // ── Transport ─────────────────────────────────────────────────────────
  const beginAudio = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !audio.getAttribute("src")) {
      pendingPlayRef.current = true;
      return;
    }
    pendingPlayRef.current = false;
    cancelFadeRef.current?.();
    cancelFadeRef.current = null;
    // Mid-pause-fade the audio is still running: just ramp back up from here.
    if (audio.paused) audio.volume = 0;
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Playback failed:", error);
      audio.volume = 1;
      if (sim.current.playing) {
        setPlaying(false);
        setBuffering(false);
        kickRef.current();
      }
      return;
    }
    if (!sim.current.playing) return;
    cancelFadeRef.current = fadeVolume(audio, 1, 150);
  }, [setPlaying, setBuffering]);

  const startPlayback = useCallback(() => {
    unsettleProgress();
    setWantsPreview(true);
    setIsExpanded(true);
    setPlaying(true);
    const audio = audioRef.current;
    if (!previewUrl || !audio) {
      // Queue it: the platter spins up and the arm cues while the URL arrives.
      pendingPlayRef.current = true;
      setBuffering(true);
      if (fetchFailed) retryFetch();
    } else {
      if (audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) setBuffering(true);
      void beginAudio();
    }
    kickRef.current();
  }, [previewUrl, fetchFailed, beginAudio, retryFetch, setPlaying, setBuffering, unsettleProgress]);

  const pausePlayback = useCallback(() => {
    pendingPlayRef.current = false;
    setPlaying(false);
    setBuffering(false);
    kickRef.current();
    const audio = audioRef.current;
    if (!audio || audio.paused) return;
    cancelFadeRef.current?.();
    cancelFadeRef.current = fadeVolume(audio, 0, 120, () => {
      cancelFadeRef.current = null;
      audio.pause();
      audio.volume = 1;
    });
  }, [setPlaying, setBuffering]);

  const togglePlayback = useCallback(() => {
    if (sim.current.playing) pausePlayback();
    else startPlayback();
  }, [pausePlayback, startPlayback]);

  const collapse = useCallback(() => {
    if (sim.current.playing) pausePlayback();
    pendingPlayRef.current = false;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== sleeveRef.current &&
      rootRef.current?.contains(active)
    ) {
      sleeveRef.current?.focus({ preventScroll: true });
    }
    setIsExpanded(false);
  }, [pausePlayback]);

  // A new URL arrived (first load, retry or refresh): honour a queued click.
  useEffect(() => {
    if (!previewUrl || !pendingPlayRef.current) return;
    void beginAudio();
  }, [previewUrl, beginAudio]);

  // ── Audio element events ──────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const s = sim.current;

    const onDuration = () => {
      const d = audio.duration;
      setDuration(Number.isFinite(d) && d > 0 ? d : 0);
    };
    const onTime = () => paintRef.current();
    const onPlaying = () => {
      audioRetriesRef.current = 0;
      setBuffering(false);
      kickRef.current();
    };
    const onWaiting = () => {
      if (!s.playing) return;
      setBuffering(true);
      kickRef.current();
    };
    // Media keys / OS controls can start or stop the element directly.
    const onPlay = () => {
      if (s.playing) return;
      setPlaying(true);
      setIsExpanded(true);
      kickRef.current();
    };
    const onPause = () => {
      if (!s.playing || audio.ended) return;
      pendingPlayRef.current = false;
      setPlaying(false);
      setBuffering(false);
      kickRef.current();
    };
    const onEnded = () => {
      pendingPlayRef.current = false;
      setPlaying(false);
      setBuffering(false);
      settleProgress();
      audio.currentTime = 0;
      kickRef.current();
    };
    const onError = () => {
      if (!audio.getAttribute("src")) return;
      const resume = s.playing || pendingPlayRef.current;
      setPreviewUrl(null);
      setDuration(0);
      // Deezer signs preview links for ~15 minutes: fetch a fresh one once.
      if (audioRetriesRef.current < 1) {
        audioRetriesRef.current += 1;
        pendingPlayRef.current = resume;
        setFetchNonce((n) => n + 1);
        return;
      }
      pendingPlayRef.current = false;
      setFetchFailed(true);
      setPlaying(false);
      setBuffering(false);
      kickRef.current();
    };

    audio.addEventListener("loadedmetadata", onDuration);
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("seeked", onTime);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("loadedmetadata", onDuration);
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("seeked", onTime);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      cancelFadeRef.current?.();
      window.clearTimeout(settleTimerRef.current);
      audio.pause();
    };
  }, [setPlaying, setBuffering, settleProgress]);

  // The seek bar mounts on expand: paint it at the current position at once.
  useEffect(() => {
    paintRef.current();
  }, [isExpanded, duration]);

  // Paused and out: a click elsewhere or Escape slides the record home.
  useEffect(() => {
    if (!isExpanded || isPlaying) return;
    const onClick = (e: MouseEvent) => {
      const root = rootRef.current;
      // composedPath, not closest(): the clicked node may be gone by now.
      if (root && e.composedPath().includes(root)) return;
      collapse();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) collapse();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isExpanded, isPlaying, collapse]);

  // ── Pointer: sleeve, disc ─────────────────────────────────────────────
  const onSleeveClick = () => {
    tiltRef.current.rect = null;
    if (!isExpanded) startPlayback();
    else if (sim.current.playing) pausePlayback();
    else collapse();
  };

  const onRecordClick = (e: ReactMouseEvent) => {
    e.stopPropagation();
    if (isExpanded && sim.current.playing) pausePlayback();
    else startPlayback();
  };

  const applyTilt = () => {
    const t = tiltRef.current;
    t.raf = 0;
    const sleeve = sleeveRef.current;
    if (!t.active || !sleeve) return;
    if (!t.rect) t.rect = sleeveSlotRef.current?.getBoundingClientRect() ?? null;
    if (!t.rect) return;
    const nx = clamp01((t.x - t.rect.left) / t.rect.width);
    const ny = clamp01((t.y - t.rect.top) / t.rect.height);
    sleeve.style.setProperty("--vp-rx", `${((0.5 - ny) * 5).toFixed(2)}deg`);
    sleeve.style.setProperty("--vp-ry", `${((nx - 0.5) * 5).toFixed(2)}deg`);
    sleeve.style.setProperty("--vp-gx", `${(nx * 100).toFixed(1)}%`);
    sleeve.style.setProperty("--vp-gy", `${(ny * 100).toFixed(1)}%`);
    sleeve.dataset.tilt = "";
  };
  const invalidateTiltRect = useCallback(() => {
    tiltRef.current.rect = null;
  }, []);

  const onSleevePointerEnter = (e: ReactPointerEvent) => {
    setWantsPreview(true);
    if (e.pointerType !== "mouse" || sim.current.reduced) return;
    const t = tiltRef.current;
    t.active = true;
    t.rect = sleeveSlotRef.current?.getBoundingClientRect() ?? null;
    window.addEventListener("scroll", invalidateTiltRect, { passive: true });
  };
  const onSleevePointerMove = (e: ReactPointerEvent) => {
    const t = tiltRef.current;
    if (!t.active) return;
    t.x = e.clientX;
    t.y = e.clientY;
    if (!t.raf) t.raf = requestAnimationFrame(applyTilt);
  };
  const onSleevePointerLeave = () => {
    const t = tiltRef.current;
    t.active = false;
    t.rect = null;
    cancelAnimationFrame(t.raf);
    t.raf = 0;
    window.removeEventListener("scroll", invalidateTiltRect);
    const sleeve = sleeveRef.current;
    if (!sleeve) return;
    for (const prop of ["--vp-rx", "--vp-ry", "--vp-gx", "--vp-gy"]) {
      sleeve.style.removeProperty(prop);
    }
    delete sleeve.dataset.tilt;
  };
  useEffect(() => {
    const t = tiltRef.current;
    return () => {
      cancelAnimationFrame(t.raf);
      window.removeEventListener("scroll", invalidateTiltRect);
    };
  }, [invalidateTiltRect]);

  // ── Seek bar ──────────────────────────────────────────────────────────
  const seekTo = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    unsettleProgress();
    audio.currentTime = Math.min(audio.duration, Math.max(0, seconds));
    paintRef.current();
    kickRef.current();
  };
  const scrubTo = (clientX: number) => {
    const audio = audioRef.current;
    const rect = scrubRectRef.current;
    if (!audio || !rect || !(audio.duration > 0)) return;
    seekTo(clamp01((clientX - rect.left) / rect.width) * audio.duration);
  };
  const onSeekPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    scrubRectRef.current = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    scrubTo(e.clientX);
  };
  const onSeekPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    scrubTo(e.clientX);
  };
  const endScrub = () => {
    scrubRectRef.current = null;
    setIsScrubbing(false);
  };
  const onSeekKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    switch (e.key) {
      case "ArrowLeft":
      case "ArrowDown":
        seekTo(audio.currentTime - 5);
        break;
      case "ArrowRight":
      case "ArrowUp":
        seekTo(audio.currentTime + 5);
        break;
      case "Home":
        seekTo(0);
        break;
      case "End":
        seekTo(audio.duration);
        break;
      case " ":
      case "Enter":
        togglePlayback();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  // ── Render ────────────────────────────────────────────────────────────
  const status = previewUrl ? "ready" : fetchFailed ? "error" : "loading";
  const showSpinner = isPlaying && isBuffering;
  const isSpinning = isPlaying && !isBuffering;
  const roundedDuration = Math.round(duration);
  const shownSecond = Math.min(currentSecond, roundedDuration);

  const sleeveLabel = !isExpanded
    ? "Play SOMETIMES by Riles"
    : isPlaying
      ? "Pause SOMETIMES by Riles"
      : "Slide the record back into its sleeve";
  const controlLabel = isPlaying
    ? isBuffering
      ? "Loading preview, press to cancel"
      : "Pause preview"
    : status === "error"
      ? "Retry loading the preview"
      : "Play preview";

  return (
    <>
      <audio ref={audioRef} src={previewUrl ?? undefined} preload="metadata" />

      <motion.div
        initial={{ opacity: 0, x: 40 }}
        animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 40 }}
        transition={{
          duration: 1,
          ease: [0.16, 1, 0.3, 1],
          delay: 0.2,
        }}
        className="relative flex flex-col items-center lg:w-auto lg:pr-16 xl:pr-24"
      >
        <div ref={rootRef} className="vp vinyl-container relative">
          {/* Label */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={
              isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: -20 }
            }
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-center mb-8"
          >
            <span className="bracket-label">Currently On Repeat</span>
          </motion.div>

          <div
            className="vp-stage"
            data-expanded={isExpanded ? "" : undefined}
            data-playing={isSpinning ? "" : undefined}
          >
            {/* The record: everything here slides; only the disc turns. */}
            <div className="vp-record-slot" onClick={onRecordClick}>
              <div className="vp-record-halo" aria-hidden="true" />
              <div className="vp-record" aria-hidden="true">
                <div ref={discRef} className="vp-disc">
                  <div className="vp-grooves" />
                  <div className="vp-runout" />
                  <div className="vp-label">
                    <span className="vp-label-grain grain-fine" />
                    <LabelArt />
                  </div>
                </div>
                {/* Room light: fixed while the record turns beneath it */}
                <div className="vp-label-light" />
                <div className="vp-sheen" />
                <div className="vp-sheen-bands" />
                <div className="vp-prism" />
                <div className="vp-rim" />
                <div className="vp-lip">
                  <div className="vp-lip-strip" />
                </div>
                <svg className="vp-ring" viewBox="0 0 100 100">
                  <circle className="vp-ring-track" cx="50" cy="50" r="20.4" />
                  <circle
                    ref={progressRingRef}
                    className="vp-ring-fill"
                    cx="50"
                    cy="50"
                    r="20.4"
                    pathLength={1}
                    transform="rotate(-90 50 50)"
                  />
                </svg>
              </div>

              <div className="vp-arm-wrap" aria-hidden="true">
                <span className="vp-arm-rest" />
                <div ref={armShadowRef} className="vp-arm vp-arm-shadow">
                  <Tonearm shadow />
                </div>
                <div ref={armRef} className="vp-arm">
                  <Tonearm />
                </div>
              </div>

              <div className="vp-control" inert={!isExpanded}>
                <button
                  type="button"
                  className="vp-play"
                  aria-label={controlLabel}
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlayback();
                  }}
                >
                  {showSpinner ? (
                    <span className="vp-spinner" aria-hidden="true" />
                  ) : isPlaying ? (
                    <PauseGlyph />
                  ) : status === "error" ? (
                    <RotateCcw aria-hidden="true" strokeWidth={2.2} />
                  ) : (
                    <PlayGlyph />
                  )}
                </button>
              </div>
            </div>

            {/* The jacket: the keyboard-reachable trigger */}
            <div
              ref={sleeveSlotRef}
              className="vp-sleeve-slot"
              onTransitionEnd={invalidateTiltRect}
            >
              <span className="vp-sleeve-contact" aria-hidden="true" />
              <button
                ref={sleeveRef}
                type="button"
                className="vp-sleeve"
                aria-expanded={isExpanded}
                aria-label={sleeveLabel}
                onClick={onSleeveClick}
                onFocus={() => setWantsPreview(true)}
                onPointerEnter={onSleevePointerEnter}
                onPointerMove={onSleevePointerMove}
                onPointerLeave={onSleevePointerLeave}
              >
                <Image
                  src="/album-cover.jpg"
                  alt=""
                  fill
                  draggable={false}
                  className="object-cover"
                  sizes="(min-width: 1280px) 340px, (min-width: 768px) 280px, 200px"
                />
                <span className="vp-sleeve-light" />
                <span className="vp-sleeve-grain grain-fine" />
                <span className="vp-sleeve-wear" />
                <span className="vp-sleeve-glare" />
                <span className="vp-sleeve-spine" />
                <span className="vp-sleeve-slit" />
                <span className="vp-sleeve-edge" />
              </button>
            </div>
          </div>

          {/* Song Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={
              isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }
            }
            transition={{ duration: 0.6, delay: 0.5 }}
            className="mt-8 flex flex-col items-center text-center"
          >
            <span className="relative inline-flex">
              <span className="bracket-label">Riles - SOMETIMES</span>
              <span
                className="vp-eq"
                data-active={isSpinning ? "" : undefined}
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
              </span>
            </span>

            <div className="vp-meta">
              {status === "error" && !isPlaying ? (
                <button type="button" className="vp-retry" onClick={retryFetch}>
                  <RotateCcw aria-hidden="true" className="h-3 w-3" />
                  Preview unavailable · Retry
                </button>
              ) : isExpanded && duration > 0 ? (
                <div className="vp-seek-row">
                  <div
                    ref={seekRef}
                    className="vp-seek"
                    role="slider"
                    tabIndex={0}
                    aria-label="Seek within the preview"
                    aria-valuemin={0}
                    aria-valuemax={roundedDuration}
                    aria-valuenow={shownSecond}
                    aria-valuetext={`${formatTime(shownSecond)} of ${formatTime(roundedDuration)}`}
                    data-scrubbing={isScrubbing ? "" : undefined}
                    onPointerDown={onSeekPointerDown}
                    onPointerMove={onSeekPointerMove}
                    onPointerUp={endScrub}
                    onPointerCancel={endScrub}
                    onLostPointerCapture={endScrub}
                    onKeyDown={onSeekKeyDown}
                  >
                    <span className="vp-seek-track">
                      <span ref={seekFillRef} className="vp-seek-fill" />
                    </span>
                    <span ref={seekRailRef} className="vp-seek-rail">
                      <span className="vp-seek-thumb" />
                    </span>
                  </div>
                  <span className="vp-time">
                    {formatTime(shownSecond)} / {formatTime(roundedDuration)}
                  </span>
                </div>
              ) : (
                <p className="vp-hint">
                  {isExpanded ? "Loading preview…" : "Press the sleeve to play"}
                </p>
              )}
            </div>
            <span className="sr-only" role="status" aria-live="polite">
              {status === "error" ? "The preview couldn't be loaded." : ""}
            </span>
          </motion.div>
        </div>
      </motion.div>
    </>
  );
});

export function CurrentListen() {
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });
  // The player sits near the bottom of the page: look the preview up only once
  // the section is coming into view, or as soon as someone reaches for it.
  const isNear = useInView(sectionRef, { once: true, margin: "600px 0px" });

  return (
    <section
      ref={sectionRef}
      className="relative py-24 md:py-32 overflow-hidden"
    >
      {/* Static noise background with vertical fade */}
      <div
        className="grain-section absolute inset-0 pointer-events-none"
        style={{
          maskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          WebkitMaskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          opacity: 0.08,
        }}
      />

      <div className="container mx-auto px-6 md:px-12">
        {/* Section divider with Arabic text */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.8 }}
          className="flex items-center justify-center gap-4 mb-16 md:mb-24"
        >
          <div className="flex-1 h-px bg-foreground/20" />
          <div className="flex flex-col items-center px-4">
            <span className="text-foreground/40 text-sm mb-1">{"\u300C"}</span>
            <span className="font-arabic text-foreground/60 text-xl md:text-2xl leading-relaxed">
              {"موسيقى & سفر"}
            </span>
            <span className="text-foreground/40 text-sm mt-1">{"\u300D"}</span>
          </div>
          <div className="flex-1 h-px bg-foreground/20" />
        </motion.div>

        {/* ==================== */}
        {/* MAIN SIDE-BY-SIDE LAYOUT */}
        {/* ==================== */}
        <div className="flex flex-col lg:flex-row items-center justify-center gap-16 lg:gap-14 xl:gap-28">
          {/* ==================== */}
          {/* LEFT: Photo Album Collage */}
          {/* ==================== */}
          <TravelCollage isInView={isInView} />

          {/* ==================== */}
          {/* RIGHT: Vinyl / Music Player */}
          {/* ==================== */}
          <VinylPlayer isInView={isInView} isNear={isNear} />
        </div>
      </div>
    </section>
  );
}
