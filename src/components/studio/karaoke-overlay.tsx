"use client";

import Link from "next/link";
import { ArtistCredits } from "@/components/artist-credits";
import * as React from "react";
import {
  X,
  ExternalLink,
  ListVideo,
  Loader2,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { AlbumVibePalette } from "@/lib/vibe/color-extractor";
import type { YouTubeVideoMetadata } from "@/types/analysis";
import {
  YouTubeWatchFallback,
  type YouTubePlayerErrorInfo,
} from "@/components/studio/youtube-audio-engine";
import { cn, formatSeconds } from "@/lib/utils";

export type KaraokeViewMode = "lyrics" | "video-lyrics" | "video";

interface KaraokeOverlayProps {
  songMenu: React.ReactNode;
  open: boolean;
  loadingLyrics?: boolean;
  songTitle: string;
  artist: string;
  artworkUrl?: string | null;
  bars: SyncedBarItem[];
  activeBarNumber: number;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isBuffering?: boolean;
  isMuted: boolean;
  volume: number;
  offsetSec: number;
  autoplayEnabled?: boolean;
  isLoadingNext?: boolean;
  palette: AlbumVibePalette;
  viewMode: KaraokeViewMode;
  hasYouTubeVideo: boolean;
  isYouTubeSource: boolean;
  videoMetadata?: YouTubeVideoMetadata | null;
  videoError?: YouTubePlayerErrorInfo | null;
  videoSlotRef: React.RefObject<HTMLDivElement | null>;
  onChangeViewMode: (mode: KaraokeViewMode) => void;
  onTogglePlay: () => void;
  onPlayNext?: () => void;
  onToggleAutoplay?: () => void;
  onSeekToSeconds: (seconds: number) => void;
  barAtTime: (seconds: number) => number;
  onToggleMute: () => void;
  onChangeVolume: (volume: number) => void;
  onAdjustOffset: (delta: number) => void;
  onSeekToBar: (barNumber: number) => void;
  onSelectBarAndExit: (barNumber: number) => void;
  onClose: () => void;
}

/**
 * Estimates word-by-word highlight progress inside a single LRC bar
 * weighted by word length so words glow kinetically as the rapper delivers them.
 */
function computeWordProgress(
  text: string,
  lineProgress: number
): { word: string; state: "sung" | "active" | "upcoming" }[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const weights = words.map((w) => Math.max(2, w.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cumulative = 0;
  return words.map((word, idx) => {
    const startFrac = cumulative / totalWeight;
    cumulative += weights[idx];
    const endFrac = cumulative / totalWeight;

    if (lineProgress >= endFrac) return { word, state: "sung" };
    if (lineProgress >= startFrac) return { word, state: "active" };
    return { word, state: "upcoming" };
  });
}

function formatVideoTypeLabel(type?: YouTubeVideoMetadata["videoType"]): string {
  switch (type) {
    case "official_music_video":
      return "Official Music Video";
    case "official_lyric_video":
      return "Official Lyric Video";
    case "official_audio":
      return "Official Audio";
    default:
      return "YouTube";
  }
}

export function KaraokeOverlay({
  songMenu,
  open,
  loadingLyrics,
  songTitle,
  artist,
  artworkUrl,
  bars,
  activeBarNumber,
  currentTime,
  duration,
  isPlaying,
  isBuffering = false,
  isMuted,
  volume,
  offsetSec,
  autoplayEnabled = true,
  isLoadingNext = false,
  palette,
  viewMode,
  hasYouTubeVideo,
  isYouTubeSource,
  videoMetadata,
  videoError,
  videoSlotRef,
  onChangeViewMode,
  onTogglePlay,
  onPlayNext,
  onToggleAutoplay,
  onSeekToSeconds,
  barAtTime,
  onToggleMute,
  onChangeVolume,
  onAdjustOffset,
  onSeekToBar,
  onSelectBarAndExit,
  onClose,
}: KaraokeOverlayProps) {
  const touchStartYRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const [scrubTime, setScrubTime] = React.useState<number | null>(null);
  const dragging = React.useRef(false);
  const hasLyrics = bars.length > 0;
  if (!open) return null;

  const displayTime = Math.min(duration, Math.max(0, scrubTime ?? currentTime));
  const displayBar = scrubTime === null ? activeBarNumber : barAtTime(displayTime);
  const activeIdx = hasLyrics
    ? Math.max(
      0,
      bars.findIndex((b) => b.barNumber === displayBar)
    )
    : 0;
  const currentBar = hasLyrics ? bars[activeIdx] : null;
  const prevBar = hasLyrics && activeIdx > 0 ? bars[activeIdx - 1] : null;
  const nextBar = hasLyrics && activeIdx < bars.length - 1 ? bars[activeIdx + 1] : null;
  const nextBar2 = hasLyrics && activeIdx < bars.length - 2 ? bars[activeIdx + 2] : null;

  // Estimate progress inside the current line (0..1); stay dimmed during instrumental intro
  let lineProgress = 0.5;
  if (currentBar && currentBar.startTimeSec !== null) {
    const start = currentBar.startTimeSec;
    const end =
      currentBar.endTimeSec && currentBar.endTimeSec > start
        ? currentBar.endTimeSec
        : start + 3.2;
    const adjustedTime = displayTime + offsetSec;
    lineProgress =
      adjustedTime < start - 0.1
        ? -0.01
        : Math.max(0, Math.min(1, (adjustedTime - start) / Math.max(0.4, end - start)));
  }

  const wordStates = currentBar ? computeWordProgress(currentBar.text, lineProgress) : [];
  const isSplitMode = hasLyrics && viewMode === "video-lyrics";
  const isVideoOnlyMode = viewMode === "video" && hasYouTubeVideo;
  const showVideoSlot = isSplitMode || isVideoOnlyMode;

  const handleLyricTap = (barNumber: number) => {
    if (hasYouTubeVideo) {
      onSeekToBar(barNumber);
      return;
    }
    onSelectBarAndExit(barNumber);
  };

  const modes: Array<{
    id: KaraokeViewMode;
    label: string;
    shortLabel: string;
    disabled: boolean;
    disabledReason?: string;
  }> = [
      {
        id: "lyrics",
        label: "Lyrics",
        shortLabel: "Lyrics",
        disabled: false,
      },
      {
        id: "video-lyrics",
        label: "Video + Lyrics",
        shortLabel: "Split",
        disabled: !hasYouTubeVideo || !hasLyrics,
        disabledReason: !hasYouTubeVideo
          ? "No YouTube video is available for this track."
          : "No lyrics are indexed for this track yet — click Exit to paste lyrics.",
      },
      {
        id: "video",
        label: "Video",
        shortLabel: "Video",
        disabled: !hasYouTubeVideo,
        disabledReason: "No YouTube video is available for this track.",
      },
    ];

  const subtitleLabel =
    isSplitMode && hasYouTubeVideo
      ? "KARAOKE LIVE · TAP ANY LINE TO SEEK"
      : isVideoOnlyMode
        ? hasLyrics
          ? "MUSIC VIDEO · SYNCED KARAOKE"
          : "MUSIC VIDEO · NO LYRICS INDEXED"
        : !hasLyrics ? "NOW PLAYING" : "KARAOKE LIVE · TAP ANY LINE TO DECODE";

  const videoCaptionMeta = (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-white/60">
      <div className="flex min-w-0 items-center gap-2">
        {isBuffering && (
          <span
            className="inline-flex items-center gap-1 shrink-0"
            style={{ color: palette.primary }}
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            Buffering
          </span>
        )}
        <span className="truncate">
          {videoMetadata?.channelName || artist}
          {videoMetadata?.videoType ? ` · ${formatVideoTypeLabel(videoMetadata.videoType)}` : ""}
        </span>
      </div>
      {(videoMetadata?.watchUrl || videoError?.watchUrl) && (
        <a
          href={videoError?.watchUrl || videoMetadata?.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-white/70 hover:text-white transition-colors shrink-0"
        >
          YouTube
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );

  const lyricsBlock = currentBar ? (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center w-full",
        isSplitMode
          ? "space-y-3.5 sm:space-y-5 lg:space-y-6 px-1 sm:px-3"
          : "space-y-6 sm:space-y-8 max-w-5xl mx-auto px-6 sm:px-12"
      )}
    >
      {/* Previous faded line */}
      {prevBar && (
        <button
          type="button"
          onClick={() => handleLyricTap(prevBar.barNumber)}
          className={cn(
            "font-bold text-white/30 hover:text-white/60 transition-colors cursor-pointer",
            isSplitMode
              ? "text-sm sm:text-lg lg:text-xl max-w-2xl"
              : "text-lg sm:text-2xl max-w-3xl"
          )}
        >
          {prevBar.text}
        </button>
      )}

      {/* Current word-by-word highlighted line */}
      <button
        type="button"
        onClick={() => handleLyricTap(currentBar.barNumber)}
        title={isSplitMode && hasYouTubeVideo ? "Tap to seek to this bar" : "Tap to decode this bar"}
        className="cursor-pointer focus:outline-none group max-w-full"
      >
        <p
          className={cn(
            "font-[family-name:var(--font-display)] font-extrabold leading-[1.16] tracking-[-0.03em] flex flex-wrap justify-center gap-y-1.5 break-words",
            isSplitMode
              ? "text-2xl sm:text-3xl lg:text-[32px] xl:text-[40px] gap-x-2.5 sm:gap-x-3"
              : "text-3xl sm:text-5xl lg:text-6xl gap-x-3"
          )}
        >
          {wordStates.map((w, i) => (
            <span
              key={`${currentBar.barNumber}-${i}`}
              className={cn(
                "transition-all duration-150 inline-block motion-reduce:transition-none",
                w.state === "active" && "scale-[1.06] motion-reduce:scale-100"
              )}
              style={{
                color:
                  w.state === "active"
                    ? palette.primary
                    : w.state === "sung"
                      ? "#FFFFFF"
                      : "rgba(255,255,255,0.42)",
                textShadow:
                  w.state === "active" ? `0 0 28px ${palette.primary}90` : "none",
              }}
            >
              {w.word}
            </span>
          ))}
        </p>
      </button>

      {/* Upcoming lines */}
      {nextBar && (
        <button
          type="button"
          onClick={() => handleLyricTap(nextBar.barNumber)}
          className={cn(
            "font-bold text-white/45 hover:text-white/80 transition-colors cursor-pointer",
            isSplitMode
              ? "text-base sm:text-xl lg:text-2xl max-w-2xl"
              : "text-xl sm:text-3xl max-w-3xl"
          )}
        >
          {nextBar.text}
        </button>
      )}
      {nextBar2 && (
        <button
          type="button"
          onClick={() => handleLyricTap(nextBar2.barNumber)}
          className={cn(
            "font-semibold text-white/22 hover:text-white/55 transition-colors cursor-pointer",
            isSplitMode
              ? "text-xs sm:text-base lg:text-lg max-w-xl"
              : "text-base sm:text-xl max-w-2xl"
          )}
        >
          {nextBar2.text}
        </button>
      )}

      {isSplitMode && hasYouTubeVideo && (
        <button
          type="button"
          onClick={() => onSelectBarAndExit(currentBar.barNumber)}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/70 hover:text-white transition-colors cursor-pointer"
        >
          <Sparkles className="h-3 w-3" style={{ color: palette.primary }} />
          Decode Bar
        </button>
      )}
    </div>
  ) : (
    <div className="flex size-full flex-col items-center justify-center gap-4">
      <div className="grid min-h-0 w-full flex-1 place-items-center [container-type:size]">
        <div
          aria-hidden="true"
          className="vinyl-spin relative grid aspect-square w-[min(100cqw,100cqh,22rem)] place-items-center overflow-hidden rounded-full border border-white/20"
          style={{
            animationPlayState: isPlaying ? "running" : "paused",
            boxShadow: `0 0 48px ${palette.primary}30, 0 16px 38px #0008`,
            background: `conic-gradient(from 15deg, #08080c, #38383f, #08080c 25%, #131318, ${palette.primary}80, #08080c 78%, #08080c)`,
          }}
        >
          <div className="absolute inset-0 rounded-full" style={{
            background: "repeating-radial-gradient(circle, #0008 0 1px, #ffffff12 2px, transparent 3px 4px)",
          }} />
          <div className="relative size-[70%] overflow-hidden rounded-full ring-4 ring-black/70"
            style={{ background: `conic-gradient(${palette.primary}, ${palette.secondary}, ${palette.accent}, ${palette.primary})` }}>
            {(artworkUrl || videoMetadata?.thumbnailUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" src={artworkUrl || videoMetadata?.thumbnailUrl || undefined} draggable={false}
                className="size-full object-cover" onError={e => { e.currentTarget.hidden = true; }} />
            )}
          </div>
          <div className="absolute size-[6%] rounded-full border-2 border-white/40 bg-black ring-4 ring-black/60" />
        </div>
      </div>
      <p role="status" className="pb-3 text-sm text-white/65">
        {loadingLyrics ? "Loading lyrics..." : "Lyrics unavailable for this song"}
      </p>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden animate-fade-in"
      style={{ backgroundColor: palette.bgTint, isolation: "isolate" }}
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        const startY = touchStartYRef.current;
        const endY = e.changedTouches[0]?.clientY ?? null;
        if (
          startY !== null &&
          endY !== null &&
          endY - startY > 90 &&
          !showVideoSlot
        ) {
          onClose();
        }
        touchStartYRef.current = null;
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen Karaoke Mode"
    >
      {/* Beat-pulsing ambient backdrop */}
      {artworkUrl && (
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 scale-125 bg-cover bg-center blur-3xl saturate-[1.9] opacity-42 transition-transform duration-500 motion-reduce:transition-none",
            isPlaying && "animate-pulse motion-reduce:animate-none"
          )}
          style={{ backgroundImage: `url(${artworkUrl})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: `radial-gradient(620px circle at 50% 45%, ${palette.primary}28, transparent 60%), linear-gradient(180deg, rgba(6,4,13,0.72) 0%, rgba(6,4,13,0.58) 50%, rgba(6,4,13,0.92) 100%)`,
        }}
      />

      {/* Top minimal karaoke strip */}
      <div
        className="relative z-[52] flex flex-wrap items-center justify-between gap-2.5 sm:gap-4"
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        <div className="min-w-0 basis-full sm:basis-auto sm:flex-1 sm:pl-3">
          <div
            className="font-mono text-[10px] uppercase tracking-[0.2em] truncate"
            style={{ color: palette.primary }}
          >
            {subtitleLabel}
          </div>
          <div className="font-[family-name:var(--font-display)] text-base sm:text-xl font-extrabold text-white truncate">
            {songTitle} <span className="text-white/55 font-normal">· <ArtistCredits artist={artist} /></span>
          </div>
        </div>

        <div className="flex w-full items-center justify-center gap-1 sm:w-auto sm:gap-2 sm:pr-3">
          <div
            role="group"
            aria-label="Karaoke viewing mode"
            className="inline-flex items-center gap-0.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 p-1"
          >
            {modes.map((m) => {
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={m.disabled}
                  aria-pressed={active}
                  aria-label={m.label}
                  title={m.disabled ? m.disabledReason : m.label}
                  onClick={() => {
                    if (!m.disabled) onChangeViewMode(m.id);
                  }}
                  className={cn(
                    "h-8 rounded-full px-1.5 sm:px-3 font-mono text-[10px] sm:text-[11px] font-bold transition-all duration-200 whitespace-nowrap motion-reduce:transition-none",
                    m.disabled
                      ? "text-white/30 cursor-not-allowed"
                      : active
                        ? "text-[#06040D] cursor-pointer"
                        : "text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  )}
                  style={
                    active && !m.disabled
                      ? {
                        backgroundColor: palette.primary,
                        boxShadow: `0 0 18px ${palette.primary}45`,
                      }
                      : undefined
                  }
                >
                  <span className="hidden sm:inline">{m.label}</span>
                  <span className="sm:hidden">{m.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/shows"
            title="Browse Shows and playlists"
            aria-label="Open Shows and playlists"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-[#C8FF00]/60 bg-[#C8FF00]/15 text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/30 focus-visible:ring-2 focus-visible:ring-[#C8FF00] active:scale-95"
          >
            <Music className="size-4" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Karaoke Mode"
            title="Exit Karaoke Mode (F)"
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Center Stage: Lyrics | Video + Lyrics (45/55) | Video */}
      <div
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center overflow-y-auto overflow-x-hidden py-3 sm:py-4"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        {isVideoOnlyMode ? (
          <div className="w-full max-w-[1280px] mx-auto flex flex-col justify-center px-0 sm:px-4 transition-all duration-300 ease-out motion-reduce:transition-none">
            <div
              ref={videoSlotRef}
              className="relative w-full aspect-video max-h-[74vh] min-h-[200px] min-w-[200px] mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border bg-black/80 shadow-[0_24px_80px_rgba(0,0,0,0.65)] transition-all duration-300 ease-out motion-reduce:transition-none"
              style={{ borderColor: `${palette.primary}40` }}
            >
              {videoError && (
                <YouTubeWatchFallback
                  title={videoMetadata?.title || songTitle}
                  channelName={videoMetadata?.channelName || artist}
                  thumbnailUrl={videoMetadata?.thumbnailUrl || artworkUrl}
                  watchUrl={videoError.watchUrl}
                  message={videoError.message}
                  accentColor={palette.primary}
                />
              )}
            </div>
            {videoCaptionMeta}
          </div>
        ) : isSplitMode ? (
          <div className="w-full max-w-[1720px] mx-auto grid grid-cols-1 lg:grid-cols-[minmax(200px,56fr)_minmax(0,44fr)] gap-5 lg:gap-7 xl:gap-8 items-center px-0 sm:px-4 lg:px-6 my-auto transition-all duration-300 ease-out motion-reduce:transition-none">
            <div className="w-full min-w-0 flex flex-col justify-center">
              <div
                ref={videoSlotRef}
                className="relative w-full aspect-video max-h-[70vh] min-h-[200px] min-w-[200px] rounded-2xl sm:rounded-3xl overflow-hidden border bg-black/80 shadow-[0_20px_64px_rgba(0,0,0,0.6)] transition-all duration-300 ease-out motion-reduce:transition-none"
                style={{ borderColor: `${palette.primary}40` }}
              >
                {videoError && (
                  <YouTubeWatchFallback
                    title={videoMetadata?.title || songTitle}
                    channelName={videoMetadata?.channelName || artist}
                    thumbnailUrl={videoMetadata?.thumbnailUrl || artworkUrl}
                    watchUrl={videoError.watchUrl}
                    message={videoError.message}
                    accentColor={palette.primary}
                  />
                )}
              </div>
              {videoCaptionMeta}
            </div>

            <div className="w-full min-w-0 flex items-center justify-center py-1 lg:py-0">
              {lyricsBlock}
            </div>
          </div>
        ) : (
          <div className={cn("relative flex h-full w-full min-w-0 flex-col items-center justify-center px-1", hasLyrics && "sm:px-50")}>
            {lyricsBlock}
          </div>
        )}
      </div>

      {/* Bottom minimalist transport + offset pill */}
      <div
        className="relative z-[52] flex flex-wrap items-center justify-center gap-2.5 sm:gap-4"
        style={{
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        <button
          type="button"
          onClick={onTogglePlay}
          className="h-11 sm:h-12 px-6 sm:px-7 rounded-full font-extrabold text-sm text-[#06040D] inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: palette.primary,
            boxShadow: `0 0 32px ${palette.primary}55`,
          }}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 fill-current ml-0.5" />
          )}
          {isPlaying ? "Pause" : "Play"}
        </button>

        {onPlayNext && (
          <button
            type="button"
            onClick={onPlayNext}
            disabled={isLoadingNext}
            aria-label="Play next related song"
            title="Skip to next best related song"
            className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 inline-flex items-center justify-center text-white cursor-pointer transition-colors disabled:opacity-60"
          >
            {isLoadingNext ? (
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: palette.primary }} />
            ) : (
              <SkipForward className="h-4 w-4" />
            )}
          </button>
        )}

        {onToggleAutoplay && (
          <button
            type="button"
            onClick={onToggleAutoplay}
            aria-pressed={autoplayEnabled}
            aria-label="Toggle autoplay related songs"
            title={autoplayEnabled ? "Autoplay ON" : "Autoplay OFF"}
            className="h-10 px-3 rounded-full bg-white/10 hover:bg-white/18 backdrop-blur-md border font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-all"
            style={{
              borderColor: autoplayEnabled ? `${palette.primary}85` : "rgba(255,255,255,0.15)",
              color: autoplayEnabled ? palette.primary : "rgba(255,255,255,0.6)",
            }}
          >
            <ListVideo className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Auto</span>
          </button>
        )}

        {songMenu}

        <div
          className="order-first flex basis-full items-center gap-3 sm:order-none sm:basis-auto"
          onTouchStart={e => e.stopPropagation()}
          onTouchEnd={e => e.stopPropagation()}
        >
          <input
            type="range"
            aria-label="Seek playback"
            aria-valuetext={`${formatSeconds(displayTime)} of ${formatSeconds(duration)}`}
            min={0}
            max={duration}
            step="any"
            disabled={duration <= 0}
            value={displayTime}
            className="h-11 min-w-0 flex-1 cursor-pointer touch-none sm:w-24 sm:flex-none md:w-32"
            style={{ accentColor: palette.primary }}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0) return;
              dragging.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onChange={e => {
              const seconds = e.currentTarget.valueAsNumber;
              if (dragging.current) setScrubTime(seconds);
              else onSeekToSeconds(seconds);
            }}
            onPointerUp={e => {
              if (!e.isPrimary || !dragging.current) return;
              dragging.current = false;
              onSeekToSeconds(e.currentTarget.valueAsNumber);
              setScrubTime(null);
            }}
            onLostPointerCapture={() => {
              dragging.current = false;
              setScrubTime(null);
            }}
            onKeyDown={e => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              onSeekToSeconds(Math.max(0, Math.min(duration, displayTime + (e.key === "ArrowRight" ? 5 : -5))));
            }}
          />
          <span className="whitespace-nowrap font-mono text-xs text-white/75 tabular-nums">
            {formatSeconds(displayTime)} / {formatSeconds(duration)}
          </span>
        </div>

        {/* Compact Mute + Volume control */}
        {(isYouTubeSource || hasYouTubeVideo || duration > 0) && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-2 py-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="h-6 w-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center text-white cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              aria-label="Volume"
              className="hidden sm:block w-14 h-1 cursor-pointer accent-[#C8FF00]"
              style={{ accentColor: palette.primary }}
            />
          </div>
        )}

        {/* Sync Offset control (+/- 0.5s) — shown when lyrics exist */}
        {hasLyrics && (
          <div className="inline-flex items-center gap-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-2 py-1 font-mono text-[11px] text-white">
            <button
              type="button"
              onClick={() => onAdjustOffset(-0.5)}
              aria-label="Delay lyrics by 0.5 seconds"
              className="h-6 w-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="px-1.5 tabular-nums">
              Sync {offsetSec >= 0 ? `+${offsetSec.toFixed(1)}s` : `${offsetSec.toFixed(1)}s`}
            </span>
            <button
              type="button"
              onClick={() => onAdjustOffset(0.5)}
              aria-label="Advance lyrics by 0.5 seconds"
              className="h-6 w-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
