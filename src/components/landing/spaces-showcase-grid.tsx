"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { clamp, lerp } from "./scroll-engine";

export interface SpaceCardItem {
  id: string;
  href?: string;
  actionQuery?: string;
  title: string;
  tags: string;
  subtitle: string;
  videoSrc: string;
  posterSrc: string;
  theme: "dark" | "light";
  tiltDir: -1 | 1;
}

interface SpacesShowcaseGridProps {
  /** Current eased viewport height */
  vh: number;
  /** Scroll Y trigger tick so cards smoothly parallax on scroll */
  scrollTick: number;
  reducedMotion: boolean;
  onPlayTrack: (query: string) => void;
}

const SPACES: SpaceCardItem[] = [
  {
    id: "studio",
    actionQuery: "Khatta Flow Seedhe Maut",
    title: "Bar Studio & AI Decode",
    tags: "SYNC • LRC • HINGLISH • RHYME MAP",
    subtitle: "Tap any bar for instant rhyme highlights, syllable flow arcs, and Hinglish breakdowns.",
    videoSrc: "/landing/card-studio.mp4",
    posterSrc: "/landing/card-studio-poster.jpg",
    theme: "dark",
    tiltDir: -1,
  },
  {
    id: "karaoke",
    actionQuery: "Big Dawgs Hanumankind",
    title: "Cinema Karaoke Stage",
    tags: "YOUTUBE • VIDEO + LYRICS • 56/44 • SYNC",
    subtitle: "Official music video paired seamlessly with kinetic word-highlighted lyrics.",
    videoSrc: "/landing/card-karaoke.mp4",
    posterSrc: "/landing/card-karaoke-poster.jpg",
    theme: "dark",
    tiltDir: 1,
  },
  {
    id: "shows",
    href: "/shows",
    title: "Shows & 64 Bars",
    tags: "LEGACY • MTV HUSTLE • S1–S5 • ARCHIVE",
    subtitle: "Curated live battle cyphers, show seasons, and iconic Desi hip-hop performances.",
    videoSrc: "/landing/card-shows.mp4",
    posterSrc: "/landing/card-shows-poster.jpg",
    theme: "dark",
    tiltDir: -1,
  },
  {
    id: "vault",
    href: "/vault",
    title: "Vinyl Bar Vault",
    tags: "SAVE • 2× TAP • 1080×1920 CARDS",
    subtitle: "Double-tap unforgettable lines to archive them and export crisp story posters.",
    videoSrc: "/landing/card-vault.mp4",
    posterSrc: "/landing/card-vault-poster.jpg",
    theme: "light",
    tiltDir: 1,
  },
  {
    id: "versus",
    href: "/artists",
    title: "Artist Versus & Stats",
    tags: "PROFILES • RHYME DENSITY • DISCOGRAPHY",
    subtitle: "Compare flow speed, rhyme schemes, and signature bars across top artists.",
    videoSrc: "/landing/card-versus.mp4",
    posterSrc: "/landing/card-versus-poster.jpg",
    theme: "dark",
    tiltDir: -1,
  },
  {
    id: "cypher",
    href: "/cypher",
    title: "Cypher Room & Slang",
    tags: "BEATS • WRITE • DICTIONARY • GAME",
    subtitle: "Test your ear, decode street slang in context, and spit over rhythmic studio loops.",
    videoSrc: "/landing/card-cypher.mp4",
    posterSrc: "/landing/card-cypher-poster.jpg",
    theme: "light",
    tiltDir: 1,
  },
];

function ShowcaseCard({
  item,
  vh,
  scrollTick,
  reducedMotion,
  onPlayTrack,
}: {
  item: SpaceCardItem;
  vh: number;
  scrollTick: number;
  reducedMotion: boolean;
  onPlayTrack: (query: string) => void;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = React.useState("none");
  const [inView, setInView] = React.useState(false);

  // Subtle Lusion-style perspective tilt + vertical offset driven by scroll position
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const visible = rect.bottom > -200 && rect.top < vh + 200;
    setInView(visible);
    if (reducedMotion || !visible) {
      setTransformStyle("none");
      return;
    }
    const center = rect.top + rect.height * 0.5;
    const norm = clamp((center - vh * 0.5) / (vh * 0.9), -1, 1);
    const rotate = norm * 2.1 * item.tiltDir;
    const translateY = norm * 22;
    const scale = lerp(1, 0.975, Math.abs(norm) * 0.65);
    setTransformStyle(
      `perspective(1200px) translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${rotate.toFixed(2)}deg) scale(${scale.toFixed(3)})`
    );
  }, [scrollTick, vh, reducedMotion, item.tiltDir]);

  const cardInner = (
    <div
      ref={ref}
      className="group block will-change-transform transition-[box-shadow] duration-300"
      style={{ transform: transformStyle }}
    >
      <div
        className={cn(
          "relative aspect-[16/10] w-full rounded-[22px] sm:rounded-[26px] overflow-hidden border shadow-[0_24px_64px_rgba(12,18,48,0.12)] group-hover:shadow-[0_32px_88px_rgba(31,59,255,0.22)] transition-shadow duration-300",
          item.theme === "dark"
            ? "bg-[#0A0B0F] border-black/10"
            : "bg-[#ECEFF6] border-black/10"
        )}
      >
        {inView && !reducedMotion ? (
          <video
            src={item.videoSrc}
            poster={item.posterSrc}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="w-full h-full object-cover group-hover:scale-[1.045] transition-transform duration-700 ease-out"
            aria-hidden="true"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.posterSrc}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-[1.045] transition-transform duration-700 ease-out"
          />
        )}

        {/* Corner floating pill trigger */}
        <div
          className={cn(
            "absolute top-4 right-4 h-10 w-10 rounded-full inline-flex items-center justify-center transition-all duration-300",
            item.theme === "dark"
              ? "bg-white/15 backdrop-blur-md text-white group-hover:bg-[#C8FF00] group-hover:text-[#0A0B0F]"
              : "bg-[#0A0B0F]/10 backdrop-blur-md text-[#0A0B0F] group-hover:bg-[#1F3BFF] group-hover:text-white"
          )}
        >
          {item.actionQuery ? (
            <Play className="h-4 w-4 fill-current ml-0.5" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
        </div>

        {/* Always-visible readable caption inside media (clear on both mobile & desktop) */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 px-3.5 sm:px-5 pb-3 sm:pb-4 pt-8 sm:pt-10 pointer-events-none",
            item.theme === "dark"
              ? "bg-gradient-to-t from-black/82 via-black/45 to-transparent"
              : "bg-gradient-to-t from-[#E8ECF4]/95 via-[#E8ECF4]/72 to-transparent"
          )}
        >
          <p
            className={cn(
              "text-[13px] sm:text-[15px] font-medium leading-snug max-w-lg",
              item.theme === "dark"
                ? "text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]"
                : "text-[#0D0F16]"
            )}
          >
            {item.subtitle}
          </p>
        </div>
      </div>

      {/* Editorial metadata footer directly matching Lusion Frame 9 */}
      <div className="mt-2.5 sm:mt-4 px-0.5 sm:px-1">
        <div className="font-mono text-[9.5px] sm:text-[11px] uppercase tracking-[0.12em] sm:tracking-[0.16em] text-[#555C70] truncate">
          {item.tags}
        </div>
        <div className="mt-1 sm:mt-1.5 flex items-center gap-2 sm:gap-2.5 text-[#0D0F16]">
          <ArrowRight className="h-4 w-4 sm:h-6 sm:w-6 -translate-x-1 opacity-70 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#1F3BFF] transition-all duration-300 shrink-0" />
          <h3 className="font-[family-name:var(--font-display)] text-lg sm:text-2xl lg:text-[30px] font-bold tracking-[-0.03em] leading-tight group-hover:text-[#1F3BFF] transition-colors truncate">
            {item.title}
          </h3>
        </div>
      </div>
    </div>
  );

  if (item.href) {
    return (
      <Link href={item.href} className="block focus:outline-none">
        {cardInner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => item.actionQuery && onPlayTrack(item.actionQuery)}
      className="block w-full text-left cursor-pointer focus:outline-none"
    >
      {cardInner}
    </button>
  );
}

export function SpacesShowcaseGrid({
  vh,
  scrollTick,
  reducedMotion,
  onPlayTrack,
}: SpacesShowcaseGridProps) {
  return (
    <section
      id="spaces"
      className="relative scroll-mt-[84px] bg-[#F0F2F7] text-[#0D0F16] pt-4 sm:pt-7 pb-5 sm:pb-8 px-3.5 sm:px-10 lg:px-14"
    >
      <div className="max-w-[1440px] mx-auto">
        {/* Giant Lusion-style editorial header (`SPACES` + count + diagonal arrow) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 pb-4 sm:pb-7 border-b border-black/10">
          <div className="flex items-start gap-2 sm:gap-5">
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(2.25rem,8.5vw,7.6rem)] font-bold tracking-[-0.045em] leading-[0.9] text-[#0D0F16]">
              Spaces
            </h2>
            <span className="font-mono text-xs sm:text-base font-medium text-[#1F3BFF] mt-1 sm:mt-4">
              06
            </span>
          </div>

          <div className="flex items-end justify-between sm:justify-end gap-4 sm:gap-6">
            <p className="max-w-xs text-xs sm:text-sm leading-relaxed text-[#4C5366]">
              Built for deep listeners, lyric nerds, and battle-rap fans. Every tool connects back
              to the same persistent player.
            </p>
            <ArrowDownRight className="h-8 w-8 sm:h-10 sm:w-10 text-[#0D0F16] shrink-0 hidden sm:block" />
          </div>
        </div>

        {/* 2-Column Scroll-Tilted Card Grid */}
        <div className="mt-5 sm:mt-9 grid grid-cols-1 sm:grid-cols-2 gap-x-6 lg:gap-x-10 gap-y-6 sm:gap-y-11">
          {SPACES.map((item) => (
            <ShowcaseCard
              key={item.id}
              item={item}
              vh={vh}
              scrollTick={scrollTick}
              reducedMotion={reducedMotion}
              onPlayTrack={onPlayTrack}
            />
          ))}
        </div>

        {/* Quick secondary route pills for Game & Slang */}
        <div className="mt-7 pt-5 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555C70]">
            More interactive rooms inside MUSIROC
          </span>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/game"
              className="h-10 px-5 rounded-full bg-white hover:bg-[#0A0B0F] text-[#0D0F16] hover:text-white border border-black/10 font-mono text-xs font-medium inline-flex items-center gap-2 transition-colors"
            >
              Lyric Quiz Game
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/slang"
              className="h-10 px-5 rounded-full bg-white hover:bg-[#1F3BFF] text-[#0D0F16] hover:text-white border border-black/10 font-mono text-xs font-medium inline-flex items-center gap-2 transition-colors"
            >
              Slang Dictionary
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
