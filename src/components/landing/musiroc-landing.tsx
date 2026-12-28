"use client";

import { LEGAL_LINKS, CONTACT, YOUTUBE_TERMS, GOOGLE_PRIVACY } from "@/lib/legal";
import { SongMenu } from "@/components/player/song-menu";
import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Disc3,
  Flame,
  Loader2,
  Mic2,
  Music,
  PenLine,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  TopIndiaResponse,
  TopIndiaTrack,
  TrendingMusicVideo,
} from "@/app/api/songs/top-india/route";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import {
  createScrollEngine,
  getStickySectionProgress,
  useReducedMotionPref,
} from "./scroll-engine";
import { HeroSculptureCanvas } from "./hero-sculpture-canvas";
import { SoundwaveRibbonReel } from "./soundwave-ribbon-reel";
import { SpacesShowcaseGrid } from "./spaces-showcase-grid";
import { AudioTunnelPortal } from "./audio-tunnel-portal";
import { cn } from "@/lib/utils";
import type {
  ArtistMatchResult,
  PlayableSongResult,
} from "@/app/api/songs/search/route";
import type { BarOfTheDayItem } from "@/lib/storage/musiroc-store";

export interface HotDropItem {
  query: string;
  title: string;
  artist: string;
  tag: string;
  accent?: string;
  pill?: string;
}

export interface MusirocLandingProps {
  query: string;
  setQuery: (q: string) => void;
  searching: boolean;
  searchError: string;
  searchResults: PlayableSongResult[];
  artistResults: ArtistMatchResult[];
  searchDropdownOpen: boolean;
  setSearchDropdownOpen: (open: boolean) => void;
  handleSearchSubmit: (e: React.FormEvent) => void;
  openSong: (song: PlayableSongResult) => Promise<void> | void;
  launchByQuery: (query: string, title?: string, artist?: string) => Promise<void> | void;
  barOfTheDay: BarOfTheDayItem | null;
  hotDrops: HotDropItem[];
  onOpenPasteModal: () => void;
  onGoHome: () => void;
}

const MENU_ROUTES = [
  { href: "/shows", label: "Shows & 64 Bars", tag: "ARCHIVE" },
  { href: "/vault", label: "Vinyl Bar Vault", tag: "SAVED" },
  { href: "/game", label: "Lyric Quiz Game", tag: "PLAY" },
  { href: "/artists", label: "Artist Versus", tag: "STATS" },
  { href: "/cypher", label: "Cypher Room", tag: "BEATS" },
  { href: "/slang", label: "Slang Dictionary", tag: "DECODE" },
];

const LANDING_SECTIONS = [
  { id: "charts", label: "Music" },
  { id: "reel", label: "Reel" },
  { id: "spaces", label: "Spaces" },
  { id: "explore", label: "Explore" },
] as const;

type LandingSectionId = "hero" | (typeof LANDING_SECTIONS)[number]["id"];

export function MusirocLanding({
  query,
  setQuery,
  searching,
  searchError,
  searchResults,
  artistResults,
  searchDropdownOpen,
  setSearchDropdownOpen,
  handleSearchSubmit,
  openSong,
  launchByQuery,
  barOfTheDay,
  hotDrops,
  onOpenPasteModal,
  onGoHome,
}: MusirocLandingProps) {
  const reducedMotion = useReducedMotionPref();

  // Refs for scroll-driven sections
  const heroWrapRef = React.useRef<HTMLDivElement | null>(null);
  const ribbonWrapRef = React.useRef<HTMLDivElement | null>(null);
  const chartsWrapRef = React.useRef<HTMLElement | null>(null);
  const portalWrapRef = React.useRef<HTMLDivElement | null>(null);
  const headerSearchInputRef = React.useRef<HTMLInputElement | null>(null);
  const modalInputRef = React.useRef<HTMLInputElement | null>(null);
  const headerSearchBoxRef = React.useRef<HTMLDivElement | null>(null);

  // Smooth eased scroll progress values driven by a single shared RAF loop
  const [heroProgress, setHeroProgress] = React.useState(0);
  const [ribbonProgress, setRibbonProgress] = React.useState(0);
  const [portalProgress, setPortalProgress] = React.useState(0);
  const [activeSection, setActiveSection] = React.useState<LandingSectionId>("hero");
  const [scrollTick, setScrollTick] = React.useState(0);
  const [vh, setVh] = React.useState(800);

  // UI overlays
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [searchModalOpen, setSearchModalOpen] = React.useState(false);
  const [heroChartTab, setHeroChartTab] = React.useState<"top" | "most">("top");

  // Live Top Music, Most Played & Trending Music Videos (auto-refreshed every 5 min)
  const [topIndia, setTopIndia] = React.useState<TopIndiaTrack[]>([]);
  const [mostPlayed, setMostPlayed] = React.useState<TopIndiaTrack[]>([]);
  const [trendingVideos, setTrendingVideos] = React.useState<TrendingMusicVideo[]>([]);
  const [topIndiaLoading, setTopIndiaLoading] = React.useState(true);
  const [refreshingCharts, setRefreshingCharts] = React.useState(false);

  const loadLiveCharts = React.useCallback(async (force = false) => {
    if (force) setRefreshingCharts(true);
    try {
      const res = await fetch(
        force ? "/api/songs/top-india?refresh=1" : "/api/songs/top-india",
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as TopIndiaResponse;
      setTopIndia(Array.isArray(data.tracks) ? data.tracks : []);
      setMostPlayed(Array.isArray(data.mostPlayed) ? data.mostPlayed : []);
      setTrendingVideos(Array.isArray(data.trendingVideos) ? data.trendingVideos : []);
    } catch {
      // Keep previously loaded live charts gracefully
    } finally {
      setTopIndiaLoading(false);
      setRefreshingCharts(false);
    }
  }, []);

  React.useEffect(() => {
    void loadLiveCharts(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadLiveCharts(false);
      }
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [loadLiveCharts]);

  // Single shared eased scroll loop
  React.useEffect(() => {
    const engine = createScrollEngine();
    let frameCounter = 0;

    const unsub = engine.subscribe((s) => {
      setVh(s.vh);

      if (heroWrapRef.current) {
        const rect = heroWrapRef.current.getBoundingClientRect();
        const hp = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
        setHeroProgress((prev) => (Math.abs(prev - hp) > 0.0012 ? hp : prev));
      }

      if (ribbonWrapRef.current) {
        const rp = getStickySectionProgress(ribbonWrapRef.current, s.vh);
        setRibbonProgress((prev) => (Math.abs(prev - rp) > 0.0012 ? rp : prev));
      }

      if (portalWrapRef.current) {
        const pp = getStickySectionProgress(portalWrapRef.current, s.vh);
        setPortalProgress((prev) => (Math.abs(prev - pp) > 0.0012 ? pp : prev));
      }

      // Live scroll-spy maps the currently visible landing section to the navbar
      const probeY = 140;
      const spacesEl = document.getElementById("spaces");
      let nextSection: LandingSectionId = "hero";
      if (portalWrapRef.current && portalWrapRef.current.getBoundingClientRect().top <= probeY) {
        nextSection = "explore";
      } else if (
        chartsWrapRef.current &&
        chartsWrapRef.current.getBoundingClientRect().top <= probeY
      ) {
        nextSection = "charts";
      } else if (spacesEl && spacesEl.getBoundingClientRect().top <= probeY) {
        nextSection = "spaces";
      } else if (
        ribbonWrapRef.current &&
        ribbonWrapRef.current.getBoundingClientRect().top <= probeY
      ) {
        nextSection = "reel";
      }
      setActiveSection((prev) => (prev === nextSection ? prev : nextSection));

      frameCounter = (frameCounter + 1) % 2;
      if (frameCounter === 0) {
        setScrollTick((t) => (t + 1) % 100000);
      }
    });

    return () => {
      unsub();
    };
  }, []);

  // Close inline dropdown when clicking outside navbar search bar
  React.useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (headerSearchBoxRef.current && !headerSearchBoxRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [setSearchDropdownOpen]);

  // Escape closes overlays
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchModalOpen(false);
        setSearchDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearchDropdownOpen]);

  const openSearchOverlay = React.useCallback(() => {
    setMenuOpen(false);
    setSearchModalOpen(true);
    setTimeout(() => modalInputRef.current?.focus(), 60);
  }, []);

  const scrollToSection = React.useCallback((id: string) => {
    setMenuOpen(false);
    setSearchDropdownOpen(false);
    const el = document.getElementById(id);
    if (!el) return;
    const navOffset = 76;
    const top = el.getBoundingClientRect().top + window.scrollY - navOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [setSearchDropdownOpen]);

  const handlePlayFromLanding = React.useCallback(
    (q: string, title?: string, artist?: string) => {
      setSearchModalOpen(false);
      setMenuOpen(false);
      void launchByQuery(q, title, artist);
    },
    [launchByQuery]
  );

  const renderSearchResultsList = (onPicked?: () => void) => (
    <div className="space-y-1.5">
      {artistResults.length > 0 && (
        <div className="px-2 pt-1 pb-2.5 mb-1 border-b border-white/10">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7CEEFF] mb-2">
            Artists — Open Profiles &amp; Stats
          </div>
          <div className="flex flex-wrap gap-1.5">
            {artistResults.map((a) => (
              <Link
                key={a.id}
                href={`/artists?artist=${encodeURIComponent(a.name)}`}
                onClick={() => {
                  setSearchDropdownOpen(false);
                  onPicked?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-[#1F3BFF] border border-white/15 px-3 py-1 text-xs font-bold text-white transition-colors"
              >
                <Mic2 className="h-3 w-3 text-[#C8FF00]" />
                {a.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {searchResults.length > 0 && (
        <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
          Tracks ({searchResults.length}) — Tap to Play
        </div>
      )}

      {searchResults.map((song) => (
        <div key={song.id} className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setSearchDropdownOpen(false);
              onPicked?.();
              void openSong(song);
            }}
            className="group min-w-0 flex-1 flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <div className="h-11 w-11 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center">
              {song.artworkUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={song.artworkUrl}
                  alt={song.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3 className="h-5 w-5 text-[#C8FF00]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                  {song.title}
                </span>
                {song.hasSyncedLyrics && (
                  <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#7CEEFF] shrink-0">
                    Synced
                  </span>
                )}
              </div>
              <div className="text-xs text-white/65 truncate">
                {song.artist}
                {song.album ? ` · ${song.album}` : ""}
              </div>
            </div>
            <span className="h-8 w-8 rounded-full bg-white/15 group-hover:bg-[#C8FF00] text-white group-hover:text-[#0A0B0F] inline-flex items-center justify-center transition-colors shrink-0">
              <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
            </span>
          </button>
          <SongMenu song={song} />
        </div>
      ))}
    </div>
  );

  return (
    <div className="musiroc-landing relative min-h-screen w-full bg-[#F0F2F7] text-[#0D0F16] overflow-x-clip">
      {/* FLOATING FROSTED-GLASS PILL NAVBAR (matching Studio header) */}
      <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <div className="pointer-events-auto max-w-[1320px] mx-auto rounded-full px-3 sm:px-5 h-14 flex items-center justify-between gap-2.5 sm:gap-3 bg-gradient-to-br from-[#140E26]/92 to-[#0A0716]/94 backdrop-blur-[22px] border border-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.11),0_20px_54px_rgba(0,0,0,0.42)]">
          <button
            type="button"
            onClick={onGoHome}
            className="cursor-pointer focus:outline-none shrink-0"
            aria-label="MUSIROC Home"
          >
            <span className="sm:hidden inline-flex">
              <MusirocLogo compact />
            </span>
            <span className="hidden sm:inline-flex">
              <MusirocLogo />
            </span>
          </button>

          <div ref={headerSearchBoxRef} className="relative flex-1 max-w-sm lg:max-w-md mx-auto min-w-0">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3.5 pointer-events-none" />
              <input
                ref={headerSearchInputRef}
                type="text"
                value={query}
                onFocus={() => {
                  if (searchResults.length > 0 || artistResults.length > 0) {
                    setSearchDropdownOpen(true);
                  }
                }}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Switch song..."
                aria-label="Search song or artist"
                className="w-full h-8 sm:h-9 rounded-full bg-white/[0.06] border border-white/[0.12] pl-8 sm:pl-9 pr-7 sm:pr-8 text-[11.5px] sm:text-sm text-[#F7F6FF] placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none transition-colors"
              />
              {searching ? (
                <Loader2 className="h-3.5 w-3.5 text-[#C8FF00] animate-spin absolute right-3" />
              ) : (
                query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSearchDropdownOpen(false);
                    }}
                    className="absolute right-2.5 text-[#766F8E] hover:text-white cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </form>

            {searchError && (
              <p className="absolute left-0 right-0 mt-2 text-center font-mono text-[11px] text-[#FF8AC2] bg-[#100C1D]/92 rounded-full px-3 py-1 backdrop-blur border border-white/10">
                {searchError}
              </p>
            )}

            {searchDropdownOpen && (searchResults.length > 0 || artistResults.length > 0) && (
              <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#100C1D]/95 backdrop-blur-2xl border border-white/[0.13] p-2 z-50 max-h-96 overflow-y-auto shadow-[0_24px_64px_rgba(0,0,0,0.58)] animate-fade-in">
                {renderSearchResultsList()}
              </div>
            )}
          </div>

          {/* Scroll-mapped section jump links (desktop) */}
          <nav
            aria-label="Landing sections"
            className="hidden lg:flex items-center gap-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] p-1 shrink-0"
          >
            {LANDING_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className={cn(
                    "h-7 px-3 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] transition-all cursor-pointer whitespace-nowrap",
                    isActive
                      ? "bg-[#C8FF00] text-[#0A0B0F] font-bold"
                      : "text-[#B4ADC9] hover:text-white hover:bg-white/[0.08]"
                  )}
                >
                  {sec.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/shows"
              title="Browse Shows, Playlists & Collections"
              aria-label="Open Shows & Playlists"
              className="h-9 w-9 rounded-full inline-flex items-center justify-center border border-[#C8FF00]/60 bg-[#C8FF00]/15 hover:bg-[#C8FF00]/28 text-[#C8FF00] transition-all active:scale-95 shrink-0"
            >
              <Music className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={onOpenPasteModal}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full border border-white/[0.14] bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-[#F7F6FF] transition-all cursor-pointer shrink-0 active:scale-95"
              aria-label="Paste Bars"
            >
              <PenLine className="h-3.5 w-3.5 text-[#C8FF00]" />
              <span className="hidden sm:inline">Paste Bars</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full border border-white/[0.14] bg-white/[0.06] hover:bg-white/[0.12] text-[10.5px] sm:text-xs font-mono font-medium uppercase tracking-[0.08em] text-[#F7F6FF] transition-all cursor-pointer shrink-0 active:scale-95"
              aria-expanded={menuOpen}
              aria-label="Toggle navigation menu"
            >
              <span className="hidden sm:inline">{menuOpen ? "Close" : "Menu"}</span>
              <span className="inline-flex gap-0.5 shrink-0">
                <span className="h-1 w-1 rounded-full bg-current" />
                <span className="h-1 w-1 rounded-full bg-current" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* SCENE 1: HERO — EDITORIAL STATEMENT + 3D INTERACTIVE MUSIC STAGE */}
      {/* ================================================================ */}
      <section
        ref={heroWrapRef}
        className="relative h-[100svh] min-h-[580px] sm:min-h-[640px] max-h-[1080px] pt-[82px] sm:pt-[88px] pb-2.5 sm:pb-4 flex flex-col justify-between bg-[#0A0B0F] overflow-hidden"
      >
        {/* Full-bleed interactive 3D music background spanning the entire hero section */}
        <div className="absolute inset-0 z-0">
          <HeroSculptureCanvas
            scrollProgress={heroProgress}
            audioActive={false}
            reducedMotion={reducedMotion}
            videoSrc="/landing/hero-loop.mp4"
            posterSrc="/landing/hero-loop-poster.jpg"
          />
        </div>
        {/* Subtle readability scrim (pointer-events-none so 3D mouse interactions work everywhere) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#0A0B0F]/68 via-[#0A0B0F]/18 to-[#0A0B0F]/60"
        />

        {/* Top Centered Editorial Statement */}
        <div className="relative z-10 pointer-events-none max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 items-end gap-2 sm:gap-4 pb-2 sm:pb-4 shrink-0">
          <div className="lg:col-span-3 hidden lg:block">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/75">
              Music Intelligence Studio
            </div>
          </div>

          <h1 className="lg:col-span-6 font-[family-name:var(--font-display)] text-[clamp(1.52rem,3.15vw,2.75rem)] font-semibold tracking-[-0.032em] leading-[1.09] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
            We turn every song into synced lyrics, official video, and instant bar breakdowns
          </h1>

          <div className="lg:col-span-3 flex lg:justify-end">
            <button
              type="button"
              onClick={onOpenPasteModal}
              className="pointer-events-auto inline-flex items-center gap-1.5 font-mono text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white/85 hover:text-[#C8FF00] transition-colors cursor-pointer"
            >
              <PenLine className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Paste Custom Bars
            </button>
          </div>
        </div>

        {/* Floating Frosted Chart Board over full-bleed 3D stage */}
        <div className="relative z-10 pointer-events-none max-w-[1440px] w-full mx-auto px-3 sm:px-8 lg:px-10 flex-1 min-h-[260px] flex flex-col justify-end">
          {/* Frosted/Blurred Glass Panel: compact on mobile so 3D hero background shines through, full-height on desktop */}
          <aside
            aria-label="Top music and most played music in India"
            className="pointer-events-auto w-full max-h-[42svh] sm:max-h-[46svh] md:max-h-none md:flex-1 min-h-0 md:self-end md:w-[min(740px,calc(100%-16px))] lg:w-[min(780px,62%)] flex flex-col rounded-[18px] sm:rounded-[22px] bg-[#0A0B0F]/38 md:bg-[#0A0B0F]/46 backdrop-blur-xl md:backdrop-blur-2xl border border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_60px_rgba(0,0,0,0.52)] overflow-hidden"
          >
              {/* Mobile compact tab switcher */}
              <div className="md:hidden px-2.5 py-2 border-b border-white/[0.1] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] p-0.5">
                  <button
                    type="button"
                    onClick={() => setHeroChartTab("top")}
                    className={cn(
                      "h-6 px-2.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer",
                      heroChartTab === "top"
                        ? "bg-[#C8FF00] text-[#0A0B0F] font-bold"
                        : "text-white/75 hover:text-white"
                    )}
                  >
                    Top Music
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroChartTab("most")}
                    className={cn(
                      "h-6 px-2.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer",
                      heroChartTab === "most"
                        ? "bg-[#C8FF00] text-[#0A0B0F] font-bold"
                        : "text-white/75 hover:text-white"
                    )}
                  >
                    Most Played
                  </button>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] border border-white/[0.12] px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/85">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E30613]" />
                  Live
                </span>
              </div>

              {/* Extended 2-column frosted board (Desktop: both side-by-side full height!) */}
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-white/[0.1] overflow-hidden">
                {/* Column 1: Top Music · India (01–08) */}
                <div
                  className={cn(
                    "min-h-0 flex flex-col overflow-hidden",
                    heroChartTab !== "top" && "hidden md:flex"
                  )}
                >
                  <div className="hidden md:flex px-4 py-2.5 border-b border-white/[0.1] items-center justify-between gap-2 shrink-0">
                    <div className="inline-flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-white/95">
                      <TrendingUp className="h-3.5 w-3.5 text-[#C8FF00]" />
                      Top Music · India
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] border border-white/[0.12] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/85">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E30613]" />
                      Live
                    </span>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1.5 divide-y divide-white/[0.07]">
                    {topIndiaLoading ? (
                      <div className="space-y-1.5 p-1">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div key={idx} className="h-11 rounded-xl bg-white/[0.08] animate-pulse" />
                        ))}
                      </div>
                    ) : topIndia.length > 0 ? (
                      topIndia.map((track) => (
                        <div key={track.id} className="flex min-w-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePlayFromLanding(track.query, track.title, track.artist)
                            }
                            className="group min-w-0 flex-1 flex items-center gap-2 sm:gap-2.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-xl hover:bg-white/[0.14] transition-colors text-left cursor-pointer"
                          >
                            <span className="w-4 sm:w-5 text-center font-mono text-[10px] sm:text-[10.5px] font-bold text-[#C8FF00] shrink-0">
                              {String(track.rank).padStart(2, "0")}
                            </span>
                            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg overflow-hidden bg-white/10 border border-white/15 shrink-0 flex items-center justify-center">
                              {track.artworkUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={track.artworkUrl}
                                  alt={track.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Disc3 className="h-4 w-4 text-[#C8FF00]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11.5px] sm:text-[12.5px] font-bold text-white group-hover:text-[#C8FF00] transition-colors truncate leading-snug">
                                {track.title}
                              </div>
                              <div className="text-[9.5px] sm:text-[10.5px] text-white/65 truncate leading-tight">
                                {track.artist}
                              </div>
                            </div>
                            <span className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-white/[0.1] group-hover:bg-[#C8FF00] text-white group-hover:text-[#0A0B0F] inline-flex items-center justify-center transition-colors shrink-0">
                              <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                            </span>
                          </button>
                          <SongMenu song={track} />
                        </div>
                      ))
                    ) : (
                      <div className="py-6 text-center font-mono text-[10.5px] text-white/60">
                        Top tracks unavailable right now.
                      </div>
                    )}
                  </div>
                </div>

                {/* Column 2: Most Played Music (09–16) */}
                <div
                  className={cn(
                    "min-h-0 flex flex-col overflow-hidden",
                    heroChartTab !== "most" && "hidden md:flex"
                  )}
                >
                  <div className="hidden md:flex px-4 py-2.5 border-b border-white/[0.1] items-center justify-between gap-2 shrink-0">
                    <div className="inline-flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-white/95">
                      <Flame className="h-3.5 w-3.5 text-[#FF2E93]" />
                      Most Played Music
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/60">
                      09–16
                    </span>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1.5 divide-y divide-white/[0.07]">
                    {topIndiaLoading ? (
                      <div className="space-y-1.5 p-1">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div key={idx} className="h-11 rounded-xl bg-white/[0.08] animate-pulse" />
                        ))}
                      </div>
                    ) : mostPlayed.length > 0 ? (
                      mostPlayed.map((track) => (
                        <div key={track.id} className="flex min-w-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePlayFromLanding(track.query, track.title, track.artist)
                            }
                            className="group min-w-0 flex-1 flex items-center gap-2 sm:gap-2.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-xl hover:bg-white/[0.14] transition-colors text-left cursor-pointer"
                          >
                            <span className="w-4 sm:w-5 text-center font-mono text-[10px] sm:text-[10.5px] font-bold text-[#7CEEFF] shrink-0">
                              {String(track.rank).padStart(2, "0")}
                            </span>
                            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg overflow-hidden bg-white/10 border border-white/15 shrink-0 flex items-center justify-center">
                              {track.artworkUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={track.artworkUrl}
                                  alt={track.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Disc3 className="h-4 w-4 text-[#7CEEFF]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11.5px] sm:text-[12.5px] font-bold text-white group-hover:text-[#C8FF00] transition-colors truncate leading-snug">
                                {track.title}
                              </div>
                              <div className="text-[9.5px] sm:text-[10.5px] text-white/65 truncate leading-tight">
                                {track.artist}
                              </div>
                            </div>
                            <span className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-white/[0.1] group-hover:bg-[#C8FF00] text-white group-hover:text-[#0A0B0F] inline-flex items-center justify-center transition-colors shrink-0">
                              <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                            </span>
                          </button>
                          <SongMenu song={track} />
                        </div>
                      ))
                    ) : (
                      <div className="py-6 text-center font-mono text-[10.5px] text-white/60">
                        Most played list unavailable right now.
                      </div>
                    )}
                  </div>
                </div>
              </div>
          </aside>
        </div>

        {/* Bottom Lusion Ruler Bar with `+` crosshair ticks */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-10 pt-3 flex items-center justify-between font-mono text-[10px] sm:text-[11px] text-white/75 select-none shrink-0">
          <span className="text-base leading-none">+</span>
          <span className="hidden sm:inline text-base leading-none">+</span>
          <a
            href="#reel"
            className="uppercase tracking-[0.2em] hover:text-[#C8FF00] transition-colors font-medium"
          >
            Scroll To Explore
          </a>
          <span className="hidden sm:inline text-base leading-none">+</span>
          <span className="text-base leading-none">+</span>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SCENE 2: SCROLL-DRAWN COBALT RIBBON + MORPHING PLAY REEL STAGE   */}
      {/* ================================================================ */}
      <section id="reel" ref={ribbonWrapRef} className="scroll-mt-[84px]">
        <SoundwaveRibbonReel
          progress={ribbonProgress}
          reducedMotion={reducedMotion}
          crimsonPoster="/landing/reel-crimson-poster.jpg"
          crimsonVideo="/landing/reel-crimson.mp4"
          studioVideo="/landing/card-studio.mp4"
          karaokeVideo="/landing/card-karaoke.mp4"
          cypherVideo="/landing/card-cypher.mp4"
          onPlayTrack={(q) => handlePlayFromLanding(q)}
        />
      </section>

      {/* ================================================================ */}
      {/* SCENE 3: GIANT EDITORIAL `SPACES` + 2-COL SCROLL-TILTED CARDS    */}
      {/* ================================================================ */}
      <SpacesShowcaseGrid
        vh={vh}
        scrollTick={scrollTick}
        reducedMotion={reducedMotion}
        onPlayTrack={(q) => handlePlayFromLanding(q)}
      />

      {/* ================================================================ */}
      {/* SCENE 4: LIVE TRENDING MUSIC VIDEOS + TOP IN INDIA + BAR OF DAY  */}
      {/* ================================================================ */}
      <section
        id="charts"
        ref={chartsWrapRef}
        className="relative scroll-mt-[84px] bg-[#E6EAF2] text-[#0D0F16] pt-4 sm:pt-6 pb-7 sm:pb-10 px-3.5 sm:px-10 lg:px-14 border-t border-black/10"
      >
        <div className="max-w-[1440px] mx-auto space-y-5 sm:space-y-6">
          {barOfTheDay && (
            <button
              type="button"
              onClick={() =>
                handlePlayFromLanding(
                  barOfTheDay.query,
                  barOfTheDay.songTitle,
                  barOfTheDay.artist
                )
              }
              className="group w-full text-left rounded-[22px] sm:rounded-[28px] bg-[#0A0B0F] text-white p-4 sm:p-9 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-8 shadow-[0_28px_80px_rgba(10,15,40,0.18)] hover:bg-[#101320] transition-colors cursor-pointer"
            >
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 mb-2.5 sm:mb-4">
                  <span className="rounded-full bg-[#E30613] text-white px-2.5 sm:px-3 py-0.5 sm:py-1 font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] sm:tracking-[0.14em]">
                    Bar of the Day
                  </span>
                  <span className="font-mono text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.12em] sm:tracking-[0.16em] text-[#7CEEFF]">
                    {barOfTheDay.techniqueTag}
                  </span>
                </div>
                <p className="font-[family-name:var(--font-display)] text-[clamp(1.12rem,2.8vw,2.35rem)] font-bold leading-[1.16] tracking-[-0.025em] group-hover:text-[#C8FF00] transition-colors">
                  &ldquo;{barOfTheDay.barText}&rdquo;
                </p>
                <p className="mt-2 sm:mt-3 text-xs sm:text-[15px] text-white/75 leading-relaxed max-w-2xl">
                  {barOfTheDay.meaningHinglish}
                </p>
                <div className="mt-2.5 sm:mt-4 font-mono text-[10.5px] sm:text-xs text-white/60">
                  {barOfTheDay.songTitle} · <span className="text-white">{barOfTheDay.artist}</span>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2.5 sm:gap-3 self-start lg:self-center">
                <span className="h-11 w-11 sm:h-16 sm:w-16 rounded-full bg-[#1F3BFF] group-hover:bg-[#C8FF00] text-white group-hover:text-[#0A0B0F] inline-flex items-center justify-center transition-colors">
                  <Play className="h-4.5 w-4.5 sm:h-6 sm:w-6 fill-current ml-0.5" />
                </span>
                <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white/80">
                  {barOfTheDay.rhymeDensityLabel}
                </span>
              </div>
            </button>
          )}

          {/* Side-by-side: Live Trending Most Played Videos (Left) + Most Played & Top in India (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 lg:gap-9 items-stretch">
            {/* LEFT: LIVE TRENDING MOST PLAYED MUSIC VIDEOS */}
            <div className="lg:col-span-6 space-y-3 sm:space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#454C60]">
                  <Flame className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#E30613]" />
                  Trending Most Played Videos
                </div>
                <button
                  type="button"
                  onClick={() => void loadLiveCharts(true)}
                  disabled={refreshingCharts}
                  className="inline-flex items-center gap-1 rounded-full bg-white hover:bg-[#0A0B0F] text-[#1F3BFF] hover:text-[#C8FF00] border border-black/8 px-2.5 sm:px-3 py-1 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={cn("h-3 w-3", refreshingCharts && "animate-spin")} />
                  {refreshingCharts ? "Updating" : "Refresh"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                {topIndiaLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-[146px] sm:h-[196px] rounded-[16px] sm:rounded-[22px] bg-white border border-black/8 animate-pulse"
                    />
                  ))
                ) : trendingVideos.length > 0 ? (
                  trendingVideos.slice(0, 6).map((video) => (
                    <div key={video.videoId} className="relative min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          handlePlayFromLanding(video.query, video.title, video.channelName)
                        }
                        className="group h-full w-full min-w-0 rounded-[16px] sm:rounded-[22px] bg-white hover:bg-[#0A0B0F] text-[#0D0F16] hover:text-white border border-black/8 overflow-hidden text-left transition-all duration-300 cursor-pointer shadow-[0_8px_30px_rgba(12,18,48,0.05)] hover:-translate-y-0.5 flex flex-col"
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-[#0A0B0F]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <span className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 rounded-full bg-[#E30613] text-white px-1.5 sm:px-2 py-0.5 font-mono text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.06em] sm:tracking-[0.1em]">
                            #{String(video.rank).padStart(2, "0")} · {video.viewsLabel}
                          </span>
                          {video.duration && (
                            <span className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 rounded-md bg-black/75 backdrop-blur px-1 sm:px-1.5 py-0.5 font-mono text-[8.5px] sm:text-[9.5px] text-white">
                              {video.duration}
                            </span>
                          )}
                        </div>
                        <div className="p-2 sm:p-3.5 flex items-center justify-between gap-1.5 sm:gap-2.5 flex-1">
                          <div className="min-w-0">
                            <div className="font-[family-name:var(--font-display)] text-[11.5px] sm:text-sm font-bold tracking-[-0.02em] truncate">
                              {video.title}
                            </div>
                            <div className="text-[9.5px] sm:text-[11px] text-[#555C70] group-hover:text-white/70 truncate mt-0.5">
                              {video.channelName}
                              {video.ago ? ` · ${video.ago}` : ""}
                            </div>
                          </div>
                          <span className="h-6 w-6 sm:h-8 sm:w-8 rounded-full bg-[#F0F2F7] group-hover:bg-[#C8FF00] text-[#0D0F16] inline-flex items-center justify-center transition-colors shrink-0">
                            <Play className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </button>
                      <div className="absolute right-2 top-2"><SongMenu song={{ title: video.title, artist: video.channelName, youtubeVideoId: video.videoId, artworkUrl: video.thumbnailUrl }} /></div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 rounded-[18px] sm:rounded-[22px] bg-white border border-black/8 py-10 text-center font-mono text-xs text-[#555C70]">
                    Trending music videos are refreshing — tap Refresh.
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: MOST PLAYED FIRST, THEN TOP IN INDIA (equal height with left grid!) */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#454C60]">
                  <TrendingUp className="h-4 w-4 text-[#1F3BFF]" />
                  Most Played &amp; Top in India
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-black/8 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#1F3BFF]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E30613]" />
                  Auto-Updates Live
                </span>
              </div>

              <div className="flex-1 rounded-[20px] sm:rounded-[24px] bg-white border border-black/8 p-2.5 sm:p-4 shadow-[0_8px_30px_rgba(12,18,48,0.05)] flex flex-col justify-between gap-3 sm:gap-4">
                {topIndiaLoading ? (
                  <div className="space-y-2.5 p-1">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-13 rounded-2xl bg-[#EEF1F7] animate-pulse"
                      />
                    ))}
                  </div>
                ) : mostPlayed.length > 0 || topIndia.length > 0 ? (
                  <>
                    {/* Section 1: Most Played Music (First!) */}
                    <div>
                      <div className="px-2 pb-2 flex items-center justify-between border-b border-black/6">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#E30613]">
                          <Flame className="h-3 w-3" />
                          Most Played Music
                        </span>
                        <span className="font-mono text-[9.5px] text-[#555C70]">09–13</span>
                      </div>
                      <div className="divide-y divide-black/6 pt-1">
                        {mostPlayed.slice(0, 5).map((track) => (
                          <div key={track.id} className="flex min-w-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handlePlayFromLanding(track.query, track.title, track.artist)
                              }
                              className="group min-w-0 flex-1 flex items-center gap-2 sm:gap-3 px-1.5 sm:px-2 py-1.5 sm:py-2 rounded-2xl hover:bg-[#0A0B0F] hover:text-white transition-all text-left cursor-pointer"
                            >
                              <span className="w-5 sm:w-6 text-center font-mono text-[10.5px] sm:text-xs font-bold text-[#E30613] group-hover:text-[#C8FF00] shrink-0">
                                {String(track.rank).padStart(2, "0")}
                              </span>
                              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl overflow-hidden bg-[#ECEFF6] shrink-0 flex items-center justify-center border border-black/6">
                                {track.artworkUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={track.artworkUrl}
                                    alt={track.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Disc3 className="h-4 w-4 text-[#E30613]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-[family-name:var(--font-display)] text-[12px] sm:text-sm font-bold tracking-[-0.02em] truncate">
                                  {track.title}
                                </div>
                                <div className="text-[10px] sm:text-[11px] text-[#555C70] group-hover:text-white/70 truncate">
                                  {track.artist}
                                  {track.genre ? ` · ${track.genre}` : ""}
                                </div>
                              </div>
                              <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-[#F0F2F7] group-hover:bg-[#C8FF00] text-[#0D0F16] inline-flex items-center justify-center transition-colors shrink-0">
                                <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                              </span>
                            </button>
                            <SongMenu song={track} />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Section 2: Top in India (Second!) */}
                    <div>
                      <div className="px-2 pb-2 flex items-center justify-between border-b border-black/6">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#1F3BFF]">
                          <TrendingUp className="h-3 w-3" />
                          Top in India — Trending Now
                        </span>
                        <span className="font-mono text-[9.5px] text-[#555C70]">01–05</span>
                      </div>
                      <div className="divide-y divide-black/6 pt-1">
                        {topIndia.slice(0, 5).map((track) => (
                          <div key={track.id} className="flex min-w-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handlePlayFromLanding(track.query, track.title, track.artist)
                              }
                              className="group min-w-0 flex-1 flex items-center gap-2 sm:gap-3 px-1.5 sm:px-2 py-1.5 sm:py-2 rounded-2xl hover:bg-[#0A0B0F] hover:text-white transition-all text-left cursor-pointer"
                            >
                              <span className="w-5 sm:w-6 text-center font-mono text-[10.5px] sm:text-xs font-bold text-[#1F3BFF] group-hover:text-[#C8FF00] shrink-0">
                                {String(track.rank).padStart(2, "0")}
                              </span>
                              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl overflow-hidden bg-[#ECEFF6] shrink-0 flex items-center justify-center border border-black/6">
                                {track.artworkUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={track.artworkUrl}
                                    alt={track.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Disc3 className="h-4 w-4 text-[#1F3BFF]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-[family-name:var(--font-display)] text-[12px] sm:text-sm font-bold tracking-[-0.02em] truncate">
                                  {track.title}
                                </div>
                                <div className="text-[10px] sm:text-[11px] text-[#555C70] group-hover:text-white/70 truncate">
                                  {track.artist}
                                  {track.genre ? ` · ${track.genre}` : ""}
                                </div>
                              </div>
                              <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-[#F0F2F7] group-hover:bg-[#C8FF00] text-[#0D0F16] inline-flex items-center justify-center transition-colors shrink-0">
                                <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                              </span>
                            </button>
                            <SongMenu song={track} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-black/6 flex justify-end">
                      <Link
                        href="/shows"
                        className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#1F3BFF] hover:text-[#0A0B0F] transition-colors"
                      >
                        Explore Shows &amp; 64 Bars →
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center font-mono text-xs text-[#555C70]">
                    India live charts are temporarily unavailable.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SCENE 5: 3D PORTAL DIVE -> PRISMATIC FREQUENCY TUNNEL FINALE     */}
      {/* ================================================================ */}
      <section id="explore" ref={portalWrapRef} className="scroll-mt-[84px]">
        <AudioTunnelPortal
          progress={portalProgress}
          reducedMotion={reducedMotion}
          explorerPoster="/landing/portal-explorer-poster.jpg"
          explorerVideo="/landing/portal-explorer.mp4"
          tunnelPoster="/landing/tunnel-prism-poster.jpg"
          tunnelVideo="/landing/tunnel-prism.mp4"
          onLaunchSearch={openSearchOverlay}
          onQuickPlay={(q) => handlePlayFromLanding(q)}
        />
      </section>

      {/* ================================================================ */}
      {/* SCENE 6: MINIMAL OBSIDIAN FOOTER                                 */}
      {/* ================================================================ */}
      <footer className="bg-[#06070B] text-white px-4 sm:px-10 lg:px-14 py-9 sm:py-16 border-t border-white/10">
        <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6 sm:gap-10">
          <div>
            <div className="font-[family-name:var(--font-display)] text-2xl sm:text-5xl font-extrabold tracking-[0.04em]">
              MUSIROC
            </div>
            <p className="mt-2 sm:mt-3 text-xs sm:text-sm text-white/60 max-w-md">
              Interactive music studio for synced lyrics, official video playback, rhyme geometry,
              and Hinglish bar breakdowns.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-4 sm:gap-x-6 gap-y-2 sm:gap-y-3 font-mono text-[10.5px] sm:text-xs uppercase tracking-[0.1em] sm:tracking-[0.12em]">
            {MENU_ROUTES.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-white/70 hover:text-[#C8FF00] transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={onOpenPasteModal}
              className="text-white/70 hover:text-[#C8FF00] transition-colors cursor-pointer uppercase"
            >
              Paste Bars
            </button>
          </div>
        </div>
        <div className="mx-auto mt-8 flex max-w-[1440px] flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-xs text-white/65">
          <span>&copy; 2026 Krishna Baviskar &middot; MUSIROC</span>
          <nav aria-label="Legal and contact" className="flex flex-wrap gap-x-5 gap-y-3">
            {LEGAL_LINKS.map(item => <Link key={item.href} href={item.href} className="font-bold text-white hover:text-[#C8FF00]">{item.label}</Link>)}
            <a href={YOUTUBE_TERMS} className="hover:text-white">YouTube Terms</a>
            <a href={GOOGLE_PRIVACY} className="hover:text-white">Google Privacy</a>
            <a href={`mailto:${CONTACT}`} className="hover:text-white">Contact</a>
          </nav>
        </div>
      </footer>

      {/* SLIDE-OVER `MENU ••` DRAWER */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex justify-end animate-fade-in"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="MUSIROC Navigation Menu"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#0A0B0F] text-white p-7 sm:p-10 flex flex-col justify-between shadow-2xl overflow-y-auto"
          >
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/10">
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/60">
                  Navigate MUSIROC
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 pb-5 border-b border-white/10">
                {LANDING_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={cn(
                      "h-8 px-3.5 rounded-full font-mono text-[10.5px] uppercase tracking-[0.12em] border transition-colors cursor-pointer",
                      activeSection === sec.id
                        ? "bg-[#C8FF00] border-[#C8FF00] text-[#0A0B0F] font-bold"
                        : "bg-white/[0.06] border-white/15 text-white/80 hover:text-white hover:bg-white/[0.12]"
                    )}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              <nav className="mt-4 divide-y divide-white/10">
                <button
                  type="button"
                  onClick={openSearchOverlay}
                  className="w-full py-4 flex items-center justify-between text-left group cursor-pointer"
                >
                  <span className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold group-hover:text-[#C8FF00] transition-colors">
                    Open Studio
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.16em] text-[#C8FF00]">
                    SEARCH
                  </span>
                </button>

                {MENU_ROUTES.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="w-full py-4 flex items-center justify-between group"
                  >
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold group-hover:text-[#1F3BFF] transition-colors">
                      {item.label}
                    </span>
                    <ArrowRight className="h-5 w-5 text-white/40 group-hover:text-[#C8FF00] group-hover:translate-x-1 transition-all" />
                  </Link>
                ))}
              </nav>
            </div>

            <div className="pt-8 space-y-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPasteModal();
                }}
                className="w-full h-12 rounded-full bg-white hover:bg-[#C8FF00] text-[#0A0B0F] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <PenLine className="h-4 w-4" />
                Paste Custom Bars
              </button>
              <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-white/80">
                {LEGAL_LINKS.map(item => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="hover:text-[#C8FF00]">{item.label}</Link>)}
              </nav>
              <div className="font-mono text-[10px] text-white/45 text-center">
                Playback keeps running across every page via floating vinyl disc
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SPOTLIGHT COMMAND SEARCH OVERLAY (`Search Any Song` CTA) */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-[75] bg-[#06070B]/80 backdrop-blur-xl flex items-start justify-center pt-[12svh] px-4 animate-fade-in"
          onClick={() => setSearchModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search any song in MUSIROC Studio"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[28px] bg-[#0D0F16] border border-white/15 p-5 sm:p-6 shadow-[0_36px_120px_rgba(0,0,0,0.75)] space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#C8FF00]">
                <Sparkles className="h-3.5 w-3.5" />
                Launch Any Track Into MUSIROC Studio
              </div>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                handleSearchSubmit(e);
              }}
              className="flex items-center gap-2.5 rounded-full bg-white/[0.06] border border-white/15 focus-within:border-[#C8FF00] pl-4 pr-1.5 h-13"
            >
              <Search className="h-5 w-5 text-[#C8FF00] shrink-0" />
              <input
                ref={modalInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search song, lyric, or artist..."
                className="flex-1 min-w-0 bg-transparent text-base text-white placeholder:text-white/45 focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="h-10 px-5 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#0A0B0F] font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                Go
              </button>
            </form>

            {searchError && (
              <p className="font-mono text-xs text-[#FF8AC2] text-center">{searchError}</p>
            )}

            <div className="max-h-[360px] overflow-y-auto pr-1">
              {searchResults.length > 0 || artistResults.length > 0 ? (
                renderSearchResultsList(() => setSearchModalOpen(false))
              ) : (
                <div className="pt-2">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45 mb-2.5 px-1">
                    Instant Plays
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hotDrops.map((d) => (
                      <button
                        key={d.query}
                        type="button"
                        onClick={() => handlePlayFromLanding(d.query, d.title, d.artist)}
                        className="h-9 px-3.5 rounded-full bg-white/[0.07] hover:bg-[#1F3BFF] border border-white/12 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        {d.title} · <span className="text-white/65">{d.artist}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
