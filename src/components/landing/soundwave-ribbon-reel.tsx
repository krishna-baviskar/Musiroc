"use client";

import * as React from "react";
import { Play, Pause, Sparkles } from "lucide-react";
import { clamp, lerp, smoothstep } from "./scroll-engine";

interface SoundwaveRibbonReelProps {
  /** Normalized 0..1 progress through the sticky ribbon + showreel section */
  progress: number;
  reducedMotion: boolean;
  crimsonPoster: string;
  crimsonVideo: string;
  studioVideo: string;
  karaokeVideo: string;
  cypherVideo: string;
  onPlayTrack: (query: string) => void;
}

const REEL_SLIDES = [
  {
    id: "studio",
    badge: "AI BAR DECODE",
    title: "Hinglish breakdowns on every line",
    sub: "Tap any bar · 4 languages · Rhyme maps",
    query: "Makasam KR$NA",
  },
  {
    id: "karaoke",
    badge: "VIDEO + LYRICS",
    title: "Official music video in perfect sync",
    sub: "56 / 44 cinema stage · Frame-tight LRC",
    query: "Big Dawgs Hanumankind",
  },
  {
    id: "cypher",
    badge: "STORY CARDS",
    title: "Turn bars into 1080×1920 posters",
    sub: "Long-press any lyric · Instant export",
    query: "Khatta Flow Seedhe Maut",
  },
];

export function SoundwaveRibbonReel({
  progress,
  reducedMotion,
  crimsonPoster,
  crimsonVideo,
  studioVideo,
  karaokeVideo,
  cypherVideo,
  onPlayTrack,
}: SoundwaveRibbonReelProps) {
  const [reelPlaying, setReelPlaying] = React.useState(true);
  const pathLength = 2600;

  // Curve progress for the cobalt ribbon winding across the alabaster canvas
  const drawT = smoothstep(0.0, 0.56, progress);
  const dashOffset = reducedMotion ? 0 : pathLength * (1 - drawT);

  // Reel card morphs from warped curved cobalt tile -> full-bleed crimson cinema stage!
  const expandT = smoothstep(0.26, 0.68, progress);
  const cardScale = reducedMotion ? 1 : lerp(0.56, 1, expandT);
  const cardRotate = reducedMotion ? 0 : lerp(-4.5, 0, expandT);
  const cardSkewX = reducedMotion ? 0 : lerp(-8, 0, expandT);
  const cardRadius = reducedMotion ? 28 : Math.round(lerp(42, 26, expandT));
  const cardX = reducedMotion ? 0 : lerp(-16, 0, expandT);

  // Showreel color shifts from electric cobalt wash into iconic crimson showreel
  const crimsonBlend = smoothstep(0.38, 0.65, progress);
  const marqueeOpacity = smoothstep(0.56, 0.72, progress);
  const phoneParallax = reducedMotion ? 0 : lerp(40, 0, expandT);

  const slideVideos = [studioVideo, karaokeVideo, cypherVideo];

  return (
    <div className="relative h-[168svh] sm:h-[182svh] bg-[#F0F2F7]">
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-center pt-10">
        {/* Lusion-inspired thick electric cobalt organic ribbon drawn frame-by-frame on scroll */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path
            d="M 480 -40 C 460 180, 120 120, 70 320 C 10 550, 420 620, 560 400 C 710 160, 890 120, 990 360 C 1070 550, 1180 390, 1340 460 C 1490 525, 1410 830, 1520 960"
            fill="none"
            stroke="#2440FF"
            strokeWidth="44"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathLength}
            strokeDashoffset={dashOffset}
            opacity={clamp(0.28 + expandT * 0.62, 0.28, 0.92)}
          />
          <path
            d="M -60 760 C 210 690, 380 860, 640 720 C 890 590, 1160 800, 1500 660"
            fill="none"
            stroke="#1F3BFF"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={1800}
            strokeDashoffset={reducedMotion ? 0 : 1800 * (1 - smoothstep(0.18, 0.78, progress))}
            opacity={0.22}
          />
        </svg>

        {/* Top floating eyebrow & editorial copy (fades out gracefully as showreel takes center stage) */}
        <div
          className="absolute top-[9.5svh] sm:top-[11svh] left-0 right-0 z-20 px-4 sm:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 sm:gap-4 pointer-events-none"
          style={{
            opacity: 1 - smoothstep(0.55, 0.72, progress),
            transform: `translateY(${reducedMotion ? 0 : -smoothstep(0.45, 0.72, progress) * 26}px)`,
          }}
        >
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-white/95 px-3 sm:px-4 py-1 sm:py-1.5 shadow-[0_8px_28px_rgba(16,24,64,0.08)] font-mono text-[9.5px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.14em] uppercase text-[#11131A]">
              <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-[#1F3BFF]" />
              How Musiroc Works
            </span>
            <h2 className="mt-2.5 sm:mt-4 font-[family-name:var(--font-display)] text-[clamp(1.28rem,3.3vw,3rem)] font-bold tracking-[-0.035em] leading-[1.05] text-[#0D0F16]">
              Every track becomes a living visual stage.
            </h2>
          </div>

          <p className="max-w-sm text-xs sm:text-[15px] leading-relaxed text-[#3F4556]">
            Official YouTube music video, frame-synced lyrics, multi-syllable rhyme maps, and
            Hinglish meaning breakdowns unified in one fluid studio.
          </p>
        </div>

        {/* Top Marquee strip — Lusion Frame 3 (`▶▶▶ PLAY REEL`) */}
        <div
          className="relative z-20 overflow-hidden whitespace-nowrap select-none mb-3"
          style={{ opacity: marqueeOpacity }}
        >
          <div className={cn("inline-flex gap-10 font-mono text-[11px] font-medium tracking-[0.18em] uppercase text-[#11131A]", !reducedMotion && "musiroc-marquee")}>
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="inline-flex items-center gap-2">
                <span className="text-[#1F3BFF]">▶▶▶</span>
                PLAY REEL · MUSIROC
              </span>
            ))}
          </div>
        </div>

        {/* Morphing warped cobalt -> full-bleed crimson Showreel Stage */}
        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-10">
          <div
            className="relative mx-auto max-w-[1440px] h-[48svh] sm:h-[66svh] overflow-hidden will-change-transform origin-center shadow-[0_36px_110px_rgba(12,18,48,0.24)]"
            style={{
              transform: `translateX(${cardX}%) scale(${cardScale}) rotate(${cardRotate}deg) skewX(${cardSkewX}deg)`,
              borderRadius: `${cardRadius}px`,
              backgroundColor: "#1F3BFF",
            }}
          >
            {/* Crimson cinema video background fading in over cobalt */}
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ opacity: clamp(0.18 + crimsonBlend * 0.82, 0.18, 1) }}
            >
              {!reducedMotion && reelPlaying ? (
                <video
                  src={crimsonVideo}
                  poster={crimsonPoster}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  className="w-full h-full object-cover"
                  aria-hidden="true"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={crimsonPoster}
                  alt="Musiroc crimson studio showreel"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Cobalt wash before crimson transition completes */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(135deg, rgba(31,59,255,0.92), rgba(78,96,255,0.72))",
                opacity: 1 - crimsonBlend,
              }}
            />

            {/* 3 Vertical Mobile/Stage Mockup Reels — real animated component videos! */}
            <div
              className="relative z-10 h-full w-full grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 p-5 sm:p-8 lg:p-10 items-center"
              style={{
                opacity: smoothstep(0.34, 0.58, progress),
              }}
            >
              {REEL_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => onPlayTrack(slide.query)}
                  className={cn(
                    "group relative h-full min-h-[200px] max-h-[430px] w-full rounded-[20px] overflow-hidden border border-white/25 bg-[#0A0B0F] text-left shadow-[0_24px_60px_rgba(0,0,0,0.4)] transition-transform duration-300 hover:-translate-y-1.5 cursor-pointer",
                    idx > 0 && "hidden md:block"
                  )}
                  style={{
                    transform: `translateY(${(idx === 1 ? -1 : 1) * phoneParallax}px)`,
                  }}
                >
                  {!reducedMotion && reelPlaying ? (
                    <video
                      src={slideVideos[idx]}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="auto"
                      className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#1F3BFF]/60 via-[#0A0B0F] to-[#FF2E93]/40" />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/25 to-black/35" />

                  <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-2.5 py-1 font-mono text-[9.5px] font-bold tracking-[0.16em] text-white">
                        {slide.badge}
                      </span>
                      <span className="h-8 w-8 rounded-full bg-white/20 backdrop-blur-md inline-flex items-center justify-center text-white group-hover:bg-[#C8FF00] group-hover:text-[#0A0B0F] transition-colors">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </div>

                    <div className="pt-10">
                      <div className="font-[family-name:var(--font-display)] text-base lg:text-[18px] font-extrabold text-white leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                        {slide.title}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-white/80 tracking-wide">
                        {slide.sub}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Iconic centered Lusion `PLAY [▶] REEL` kinetic wordmark overlay */}
            <div className="absolute inset-x-0 top-[42%] -translate-y-1/2 z-20 pointer-events-none flex items-center justify-center gap-2.5 sm:gap-8 lg:gap-12 px-3">
              <span
                className="font-[family-name:var(--font-display)] text-[clamp(1.5rem,7vw,6.2rem)] font-bold tracking-[0.02em] text-white/95 drop-shadow-[0_10px_40px_rgba(0,0,0,0.35)]"
                style={{
                  transform: reducedMotion
                    ? undefined
                    : `translateX(${lerp(-24, 0, expandT)}px)`,
                }}
              >
                PLAY
              </span>

              <button
                type="button"
                onClick={() => setReelPlaying((p) => !p)}
                aria-label={reelPlaying ? "Pause ambient showreel" : "Play ambient showreel"}
                className="pointer-events-auto h-11 w-16 sm:h-20 sm:w-28 rounded-full bg-[#1F3BFF] hover:bg-[#0A0B0F] text-white inline-flex items-center justify-center shadow-[0_16px_50px_rgba(0,0,0,0.42)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                {reelPlaying ? (
                  <Pause className="h-5 w-5 sm:h-8 sm:w-8 fill-current" />
                ) : (
                  <Play className="h-5 w-5 sm:h-8 sm:w-8 fill-current ml-0.5 sm:ml-1" />
                )}
              </button>

              <span
                className="font-[family-name:var(--font-display)] text-[clamp(1.5rem,7vw,6.2rem)] font-bold tracking-[0.02em] text-white/95 drop-shadow-[0_10px_40px_rgba(0,0,0,0.35)]"
                style={{
                  transform: reducedMotion
                    ? undefined
                    : `translateX(${lerp(24, 0, expandT)}px)`,
                }}
              >
                REEL
              </span>
            </div>

            {/* Subtle top-right pill indicating live component video mode */}
            <div className="hidden sm:inline-flex items-center gap-1.5 absolute top-4 right-4 z-30 rounded-full bg-black/45 backdrop-blur-md border border-white/20 px-3 py-1 font-mono text-[10px] text-white/90 pointer-events-none">
              <Sparkles className="h-3 w-3 text-[#C8FF00]" />
              Tap any card to play track
            </div>
          </div>
        </div>

        {/* Bottom Marquee strip */}
        <div
          className="relative z-20 overflow-hidden whitespace-nowrap select-none mt-3"
          style={{ opacity: marqueeOpacity }}
        >
          <div className={cn("inline-flex gap-10 font-mono text-[11px] font-medium tracking-[0.18em] uppercase text-[#11131A]", !reducedMotion && "musiroc-marquee-reverse")}>
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="inline-flex items-center gap-2">
                <span className="text-[#E30613]">▶▶▶</span>
                SYNCED LYRICS · VIDEO · AI DECODE
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
