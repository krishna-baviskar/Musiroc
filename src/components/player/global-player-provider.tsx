"use client";

import { SongMenus } from "./song-menu";
import { asTrack, nextSong, queueNext, readLibrary, saveLibrary, useLibrary, type Track, UP_NEXT } from "@/lib/storage/playlists";
import { inferMood } from "@/lib/song-mood";
import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Pause, Play, X } from "lucide-react";
import {
  YouTubeAudioEngine,
  type YouTubePlayerController,
  type YouTubePlayerErrorInfo,
} from "@/components/studio/youtube-audio-engine";
import type { KaraokeViewMode } from "@/components/studio/karaoke-overlay";
import {
  DEFAULT_VIBE_PALETTE,
  extractAlbumPalette,
  type AlbumVibePalette,
} from "@/lib/vibe/color-extractor";
import {
  isSongLiked,
  recordPlayedSong,
  saveSongOffset,
  toggleLikedSong,
} from "@/lib/storage/musiroc-store";
import { cn } from "@/lib/utils";
import type { PlayableSongResult } from "@/app/api/songs/search/route";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type {
  LanguageDetectionResult,
  RhymeGroup,
  YouTubeVideoMetadata,
} from "@/types/analysis";

export interface LoadedSongSession {
  loadingLyrics?: boolean;
  song: PlayableSongResult;
  foundLyrics: boolean;
  synced: boolean;
  lyricsSource: string;
  youtubeVideoId: string | null;
  youtubeFallbackIds: string[];
  youtubeDurationSec: number | null;
  youtubeVideoMetadata: YouTubeVideoMetadata | null;
  youtubeFallbackVideos: YouTubeVideoMetadata[];
  language: LanguageDetectionResult | null;
  bars: SyncedBarItem[];
  rhymeGroups: RhymeGroup[];
  metrics: {
    totalBars: number;
    rhymeDensity: number;
    internalRhymeCount: number;
    multisyllabicRhymeCount: number;
    avgSyllablesPerBar: number;
    rhymeGroupCount: number;
    endRhymeScheme: string;
  } | null;
}

async function loadPlaylistTrack(song: Track): Promise<LoadedSongSession> {
  const response = await fetch("/api/songs/load", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: song.title.slice(0, 200), artist: song.artist.slice(0, 200),
      album: song.album?.slice(0, 200), durationMs: song.durationMs,
      youtubeVideoId: song.youtubeVideoId,
    }),
  });
  if (!response.ok) throw new Error("Track lookup failed");
  const data = await response.json();
  const youtubeVideoId = song.youtubeVideoId || data.youtubeVideoId || null;
  if (!youtubeVideoId && !song.previewUrl) throw new Error("No playable source");
  return {
    ...data, song: { ...song, youtubeVideoId }, youtubeVideoId,
    youtubeFallbackIds: data.youtubeFallbackIds ?? [],
    youtubeFallbackVideos: data.youtubeFallbackVideos ?? [],
    bars: data.bars ?? [], rhymeGroups: data.rhymeGroups ?? [],
  };
}

interface FloatingPos {
  x: number;
  y: number;
}

const FLOATING_POS_KEY = "musiroc_floating_player_pos_v1";
const PLAYER_SNAPSHOT_KEY = "musiroc_active_player_snapshot_v1";
const AUTOPLAY_ENABLED_KEY = "musiroc_autoplay_enabled_v1";
export const STUDIO_UI_STATE_KEY = "musiroc_studio_ui_state_v1";

interface PersistedPlayerSnapshot {
  session: LoadedSongSession;
  currentTime: number;
  duration: number;
  offsetSec: number;
  volume: number;
  isMuted: boolean;
  karaokeOpen: boolean;
  karaokeViewMode: KaraokeViewMode;
  activeYtVideoId: string | null;
}

function readPlayerSnapshot(): PersistedPlayerSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAYER_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPlayerSnapshot>;
    if (!parsed?.session?.song?.id) return null;
    return {
      session: parsed.session,
      currentTime:
        typeof parsed.currentTime === "number" && Number.isFinite(parsed.currentTime)
          ? Math.max(0, parsed.currentTime)
          : 0,
      duration:
        typeof parsed.duration === "number" && Number.isFinite(parsed.duration)
          ? Math.max(0, parsed.duration)
          : 0,
      offsetSec:
        typeof parsed.offsetSec === "number" && Number.isFinite(parsed.offsetSec)
          ? parsed.offsetSec
          : 0,
      volume:
        typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
          : 80,
      isMuted: Boolean(parsed.isMuted),
      karaokeOpen: Boolean(parsed.karaokeOpen),
      karaokeViewMode:
        parsed.karaokeViewMode === "lyrics" ||
          parsed.karaokeViewMode === "video-lyrics" ||
          parsed.karaokeViewMode === "video"
          ? parsed.karaokeViewMode
          : "video-lyrics",
      activeYtVideoId:
        typeof parsed.activeYtVideoId === "string" ? parsed.activeYtVideoId : null,
    };
  } catch {
    return null;
  }
}

function writePlayerSnapshot(snapshot: PersistedPlayerSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PLAYER_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore quota errors
  }
}

function clearPersistedPlayerState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PLAYER_SNAPSHOT_KEY);
    window.localStorage.removeItem(STUDIO_UI_STATE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function readSavedPos(): FloatingPos | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FLOATING_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FloatingPos>;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedPos(pos: FloatingPos): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FLOATING_POS_KEY, JSON.stringify(pos));
  } catch {
    // Ignore quota errors
  }
}

type DiscAction = "toggle" | "close" | "studio";

function clampToViewport(
  pos: FloatingPos,
  width: number,
  height: number,
  bottomPad?: number
): FloatingPos {
  if (typeof window === "undefined") return pos;
  const pad = window.innerWidth < 640 ? 8 : 12;
  const bottomMargin = bottomPad ?? pad;
  const maxX = Math.max(pad, window.innerWidth - width - pad);
  const maxY = Math.max(pad, window.innerHeight - height - bottomMargin);
  return {
    x: Math.round(Math.max(pad, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(pad, Math.min(maxY, pos.y))),
  };
}

interface GlobalPlayerContextValue {
  session: LoadedSongSession | null;
  setSession: React.Dispatch<React.SetStateAction<LoadedSongSession | null>>;
  palette: AlbumVibePalette;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  isBuffering: boolean;
  setIsBuffering: React.Dispatch<React.SetStateAction<boolean>>;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  volume: number;
  currentTime: number;
  setCurrentTime: React.Dispatch<React.SetStateAction<number>>;
  duration: number;
  setDuration: React.Dispatch<React.SetStateAction<number>>;
  autoplayBlocked: boolean;
  setAutoplayBlocked: React.Dispatch<React.SetStateAction<boolean>>;
  offsetSec: number;
  setOffsetSec: React.Dispatch<React.SetStateAction<number>>;
  ytFailed: boolean;
  setYtFailed: React.Dispatch<React.SetStateAction<boolean>>;
  ytError: YouTubePlayerErrorInfo | null;
  setYtError: React.Dispatch<React.SetStateAction<YouTubePlayerErrorInfo | null>>;
  activeYtVideoId: string | null;
  setActiveYtVideoId: React.Dispatch<React.SetStateAction<string | null>>;
  karaokeOpen: boolean;
  setKaraokeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  karaokeViewMode: KaraokeViewMode;
  setKaraokeViewMode: React.Dispatch<React.SetStateAction<KaraokeViewMode>>;
  effectiveKaraokeViewMode: KaraokeViewMode;
  hasYouTubeVideo: boolean;
  hasLyricsLoaded: boolean;
  isPureLyricsMode: boolean;
  useFullYouTube: boolean;
  activeVideoMetadata: YouTubeVideoMetadata | null;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  ytControllerRef: React.RefObject<YouTubePlayerController | null>;
  savedYtResumeRef: React.MutableRefObject<{
    videoId: string;
    timeSec: number;
    wasPlaying: boolean;
  } | null>;
  studioPlayerSlotRef: React.RefObject<HTMLDivElement | null>;
  karaokePlayerSlotRef: React.RefObject<HTMLDivElement | null>;
  togglePlayPause: () => void;
  seekToSeconds: (sec: number) => void;
  handleChangeVolume: (nextVol: number) => void;
  adjustOffset: (delta: number) => number | null;
  changeKaraokeViewMode: (mode: KaraokeViewMode) => void;
  clearSession: () => void;
  autoplayEnabled: boolean;
  toggleAutoplay: () => void;
  isLoadingNext: boolean;
  playPlaylist: (id: string, index: number) => Promise<void>;
  playNextRelated: (overrideSeed?: { title: string; artist: string; genre?: string | null; videoId?: string | null }) => Promise<void>;
  isCurrentSongLiked: boolean;
  toggleLikeCurrentSong: () => void;
  toastMsg: string | null;
  showToast: (msg: string) => void;
}

const GlobalPlayerContext = React.createContext<GlobalPlayerContextValue | null>(null);

export function useGlobalPlayer(): GlobalPlayerContextValue {
  const ctx = React.useContext(GlobalPlayerContext);
  if (!ctx) {
    throw new Error("useGlobalPlayer must be used inside GlobalPlayerProvider");
  }
  return ctx;
}

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isOnStudio = pathname === "/";

  const [session, setSession] = React.useState<LoadedSongSession | null>(null);
  const [palette, setPalette] = React.useState<AlbumVibePalette>(DEFAULT_VIBE_PALETTE);

  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const ytControllerRef = React.useRef<YouTubePlayerController | null>(null);
  const savedYtResumeRef = React.useRef<{
    videoId: string;
    timeSec: number;
    wasPlaying: boolean;
  } | null>(null);

  const [ytFailed, setYtFailed] = React.useState(false);
  const [ytError, setYtError] = React.useState<YouTubePlayerErrorInfo | null>(null);
  const [activeYtVideoId, setActiveYtVideoId] = React.useState<string | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(false);
  const [volume, setVolume] = React.useState(80);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = React.useState(false);
  const [offsetSec, setOffsetSec] = React.useState(0);

  const [karaokeOpen, setKaraokeOpen] = React.useState(false);
  const [karaokeViewMode, setKaraokeViewMode] = React.useState<KaraokeViewMode>("lyrics");
  const [autoplayEnabled, setAutoplayEnabled] = React.useState(true);
  const [isLoadingNext, setIsLoadingNext] = React.useState(false);
  const [isCurrentSongLiked, setIsCurrentSongLiked] = React.useState(false);
  const [isLayoutTransitioning, setIsLayoutTransitioning] = React.useState(false);
  const [isDraggingFloating, setIsDraggingFloating] = React.useState(false);

  const library = useLibrary();
  const queued = nextSong(library);
  const sessionRef = React.useRef(session);
  sessionRef.current = session;
  const prepared = React.useRef<{ song: Track; result: Promise<LoadedSongSession | null> } | null>(null);
  React.useEffect(() => {
    if (!queued) {
      prepared.current = null;
    } else if (prepared.current?.song !== queued) {
      prepared.current = { song: queued, result: loadPlaylistTrack(queued).catch(() => null) };
    }
  }, [queued]);

  const autoplayEnabledRef = React.useRef(true);
  const isLoadingNextRef = React.useRef(false);
  const playedHistoryRef = React.useRef<string[]>([]);
  const lastRecordedHistoryKeyRef = React.useRef<string | null>(null);
  const restoredSongRef = React.useRef<LoadedSongSession["song"] | null>(null);
  const restoredFromSnapshotRef = React.useRef(false);
  const prefetchedNextRef = React.useRef<{ seedKey: string; session: LoadedSongSession } | null>(null);
  const prefetchInFlightRef = React.useRef<string | null>(null);
  autoplayEnabledRef.current = autoplayEnabled;

  // Preload YouTube IFrame API script quietly on initial mount so first song plays faster
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) return;
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  }, []);

  const [toastMsg, setToastMsg] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const studioPlayerSlotRef = React.useRef<HTMLDivElement | null>(null);
  const karaokePlayerSlotRef = React.useRef<HTMLDivElement | null>(null);
  const floatingWidgetRef = React.useRef<HTMLDivElement | null>(null);
  const persistentPlayerFrameRef = React.useRef<HTMLDivElement | null>(null);

  const [floatingPos, setFloatingPos] = React.useState<FloatingPos | null>(null);
  const snapshotHydratedRef = React.useRef(false);
  const lastSnapshotSaveMsRef = React.useRef(0);
  const latestSnapshotRef = React.useRef<PersistedPlayerSnapshot | null>(null);
  const dragStateRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    clickAction: DiscAction;
  } | null>(null);

  const showToast = React.useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load saved autoplay preference once on mount (defaults ON!)
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AUTOPLAY_ENABLED_KEY);
      if (saved === "0" || saved === "false") {
        setAutoplayEnabled(false);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Track played songs in autoplay dedup ref, Vault Play History, and Liked status
  React.useEffect(() => {
    if (!session) {
      setIsCurrentSongLiked(false);
      lastRecordedHistoryKeyRef.current = null;
      return;
    }

    setIsCurrentSongLiked(isSongLiked(session.song.id));

    const keys = [session.youtubeVideoId, session.song.title].filter(
      (x): x is string => Boolean(x && x.trim())
    );
    const next = [...playedHistoryRef.current];
    for (const k of keys) {
      if (!next.includes(k)) next.push(k);
    }
    playedHistoryRef.current = next.slice(-40);

    const recordKey = `${session.song.id}::${session.song.title}`;
    if (restoredFromSnapshotRef.current) {
      // Avoid incrementing playCount solely because of a full page reload
      restoredFromSnapshotRef.current = false;
      lastRecordedHistoryKeyRef.current = recordKey;
      return;
    }
    if (lastRecordedHistoryKeyRef.current === recordKey) return;
    lastRecordedHistoryKeyRef.current = recordKey;

    recordPlayedSong({
      id: session.song.id,
      title: session.song.title,
      artist: session.song.artist,
      album: session.song.album,
      genre: session.song.genre,
      artworkUrl: session.song.artworkUrl,
      youtubeVideoId: session.youtubeVideoId ?? session.song.youtubeVideoId ?? null,
      durationMs: session.song.durationMs,
    });
  }, [session]);

  const toggleLikeCurrentSong = React.useCallback(() => {
    if (!session) return;
    const result = toggleLikedSong({
      id: session.song.id,
      title: session.song.title,
      artist: session.song.artist,
      album: session.song.album,
      genre: session.song.genre,
      artworkUrl: session.song.artworkUrl,
      youtubeVideoId: session.youtubeVideoId ?? session.song.youtubeVideoId ?? null,
      durationMs: session.song.durationMs,
    });
    setIsCurrentSongLiked(result.liked);
    showToast(
      result.liked
        ? `Liked · Saved "${session.song.title}" to Vault`
        : `Removed "${session.song.title}" from Liked Songs`
    );
  }, [session, showToast]);

  const toggleAutoplay = React.useCallback(() => {
    const next = !autoplayEnabled;
    setAutoplayEnabled(next);
    try {
      window.localStorage.setItem(AUTOPLAY_ENABLED_KEY, next ? "1" : "0");
    } catch {
      // Ignore
    }
    showToast(next ? "Autoplay related songs: ON" : "Autoplay related songs: OFF");
  }, [autoplayEnabled, showToast]);

  const applyLoadedSession = React.useCallback(
    (loadedSession: LoadedSongSession) => {
      const nextYtId = loadedSession.youtubeVideoId ?? loadedSession.song.youtubeVideoId ?? null;
      savedYtResumeRef.current = null;
      setYtFailed(false);
      setYtError(null);
      setCurrentTime(0);
      setDuration(
        loadedSession.youtubeDurationSec ??
        (loadedSession.song.durationMs ? Math.round(loadedSession.song.durationMs / 1000) : 0)
      );
      setActiveYtVideoId(nextYtId);
      setIsPlaying(Boolean(nextYtId || loadedSession.song.previewUrl));
      setAutoplayBlocked(false);
      setKaraokeViewMode("lyrics");
      setSession(loadedSession);
      showToast(`Up Next · ${loadedSession.song.title} — ${loadedSession.song.artist}`);
    },
    [showToast]
  );

  const playPlaylist = React.useCallback(async (id: string, index: number) => {
    if (isLoadingNextRef.current) return;
    const before = sessionRef.current;
    const song = readLibrary().lists.find(p => p.id === id)?.songs[index];
    if (!song) return;
    isLoadingNextRef.current = true;
    setIsLoadingNext(true);
    try {
      const ready = prepared.current?.song === song ? await prepared.current.result : null;
      const loaded = ready ?? await loadPlaylistTrack(song);
      if (sessionRef.current?.song.id !== before?.song.id) return;
      const data = readLibrary();
      if (data.lists.find(p => p.id === id)?.songs[index] !== song) {
        showToast("Queue changed. Choose the next song again.");
        return;
      }
      saveLibrary({ ...data, active: id, index });
      prefetchedNextRef.current = null;
      if (loaded.youtubeVideoId && loaded.youtubeVideoId === activeYtVideoId) {
        ytControllerRef.current?.loadVideoById(loaded.youtubeVideoId);
      }
      applyLoadedSession(loaded);
    } catch {
      showToast("Could not start this song. Retry from Vault.");
    } finally {
      isLoadingNextRef.current = false;
      setIsLoadingNext(false);
    }
  }, [activeYtVideoId, applyLoadedSession, showToast]);

  const queueSong = React.useCallback((song: Track) => {
    const current = sessionRef.current;
    const now = current ? asTrack({ ...current.song, youtubeVideoId: activeYtVideoId || current.youtubeVideoId }) : null;
    saveLibrary(queueNext(readLibrary(), now, song));
    showToast("Saved to Up Next in Vault");
    if (!current) void playPlaylist(UP_NEXT, 0);
  }, [activeYtVideoId, playPlaylist, showToast]);

  const songMood = React.useMemo(() => session && inferMood(
    session.song.title,
    [session.song.album, session.song.genre].join(" "),
    session.bars.map(bar => bar.text).join(" ")
  ), [session]);

  // Silently prefetch the next best related song & full lyrics in the background for instant <0.5s autoplay!
  React.useEffect(() => {
    if (!session || session.loadingLyrics || queued || !autoplayEnabled) return;
    const seedKey = `${session.song.id}::${activeYtVideoId ?? session.youtubeVideoId ?? ""}`;
    if (
      prefetchedNextRef.current?.seedKey === seedKey ||
      prefetchInFlightRef.current === seedKey
    ) {
      return;
    }

    const timer = setTimeout(async () => {
      if (prefetchInFlightRef.current === seedKey) return;
      prefetchInFlightRef.current = seedKey;
      try {
        const nextRes = await fetch("/api/songs/next", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: session.song.title,
            artist: session.song.artist,
            genre: session.song.genre,
            mood: songMood,
            youtubeVideoId: activeYtVideoId ?? session.youtubeVideoId ?? null,
            excludeKeys: playedHistoryRef.current.slice(-40),
          }),
        });
        const nextData = (await nextRes.json()) as {
          nextSong?: PlayableSongResult | null;
        };
        if (!nextData?.nextSong) return;

        const picked = nextData.nextSong;
        const loadRes = await fetch("/api/songs/load", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: picked.title,
            artist: picked.artist,
            album: picked.album,
            durationMs: picked.durationMs,
            youtubeVideoId: picked.youtubeVideoId ?? null,
          }),
        });
        const loadData = (await loadRes.json()) as Partial<LoadedSongSession>;
        const nextYtId = loadData.youtubeVideoId ?? picked.youtubeVideoId ?? null;

        prefetchedNextRef.current = {
          seedKey,
          session: {
            song: { ...picked, youtubeVideoId: nextYtId },
            foundLyrics: Boolean(loadData.foundLyrics),
            synced: Boolean(loadData.synced),
            lyricsSource: loadData.lyricsSource ?? "Autoplay",
            youtubeVideoId: nextYtId,
            youtubeFallbackIds: loadData.youtubeFallbackIds ?? [],
            youtubeDurationSec: loadData.youtubeDurationSec ?? null,
            youtubeVideoMetadata: loadData.youtubeVideoMetadata ?? null,
            youtubeFallbackVideos: loadData.youtubeFallbackVideos ?? [],
            language: loadData.language ?? null,
            bars: loadData.bars ?? [],
            rhymeGroups: loadData.rhymeGroups ?? [],
            metrics: loadData.metrics ?? null,
          },
        };
      } catch {
        // Silent background prefetch; onEnded/Skip will retry on demand
      } finally {
        if (prefetchInFlightRef.current === seedKey) {
          prefetchInFlightRef.current = null;
        }
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [session, activeYtVideoId, autoplayEnabled, songMood, queued]);

  const playNextRelated = React.useCallback(
    async (overrideSeed?: {
      title: string;
      artist: string;
      genre?: string | null;
      videoId?: string | null;
    }) => {
      if (isLoadingNextRef.current) return;
      const data = readLibrary();
      if (data.active && nextSong(data)) {
        return playPlaylist(data.active, data.index + 1);
      }
      const seedTitle = overrideSeed?.title ?? session?.song.title;
      const seedArtist = overrideSeed?.artist ?? session?.song.artist ?? "";
      const seedGenre = overrideSeed?.genre ?? session?.song.genre ?? null;
      const seedVideoId =
        overrideSeed?.videoId ?? activeYtVideoId ?? session?.youtubeVideoId ?? null;

      if (!seedTitle) return;

      // Instant zero-wait swap when the next track is already prefetched!
      const currentSeedKey = session
        ? `${session.song.id}::${activeYtVideoId ?? session.youtubeVideoId ?? ""}`
        : "";
      if (
        !overrideSeed &&
        prefetchedNextRef.current &&
        prefetchedNextRef.current.seedKey === currentSeedKey
      ) {
        const ready = prefetchedNextRef.current.session;
        prefetchedNextRef.current = null;
        applyLoadedSession(ready);
        return;
      }

      isLoadingNextRef.current = true;
      setIsLoadingNext(true);
      showToast("Finding best related song...");

      try {
        const nextRes = await fetch("/api/songs/next", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: seedTitle,
            artist: seedArtist,
            genre: seedGenre,
            mood: overrideSeed ? inferMood(seedTitle, seedGenre ?? "") : songMood,
            youtubeVideoId: seedVideoId,
            excludeKeys: playedHistoryRef.current.slice(-40),
          }),
        });
        const nextData = (await nextRes.json()) as {
          nextSong?: PlayableSongResult | null;
          reason?: string;
        };

        if (!nextData?.nextSong) {
          showToast("Couldn't find another related track");
          return;
        }

        const picked = nextData.nextSong;
        const loadRes = await fetch("/api/songs/load", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: picked.title,
            artist: picked.artist,
            album: picked.album,
            durationMs: picked.durationMs,
            youtubeVideoId: picked.youtubeVideoId ?? null,
          }),
        });
        const loadData = (await loadRes.json()) as Partial<LoadedSongSession>;
        const nextYtId = loadData.youtubeVideoId ?? picked.youtubeVideoId ?? null;

        const loadedSession: LoadedSongSession = {
          song: { ...picked, youtubeVideoId: nextYtId },
          foundLyrics: Boolean(loadData.foundLyrics),
          synced: Boolean(loadData.synced),
          lyricsSource: loadData.lyricsSource ?? "Autoplay",
          youtubeVideoId: nextYtId,
          youtubeFallbackIds: loadData.youtubeFallbackIds ?? [],
          youtubeDurationSec: loadData.youtubeDurationSec ?? null,
          youtubeVideoMetadata: loadData.youtubeVideoMetadata ?? null,
          youtubeFallbackVideos: loadData.youtubeFallbackVideos ?? [],
          language: loadData.language ?? null,
          bars: loadData.bars ?? [],
          rhymeGroups: loadData.rhymeGroups ?? [],
          metrics: loadData.metrics ?? null,
        };
        if (sessionRef.current?.song.id !== session?.song.id) return;
        const latest = readLibrary();
        if (latest.active && nextSong(latest)) {
          isLoadingNextRef.current = false;
          await playPlaylist(latest.active, latest.index + 1);
        } else applyLoadedSession(loadedSession);
      } catch {
        showToast("Autoplay lookup failed — try again");
      } finally {
        isLoadingNextRef.current = false;
        setIsLoadingNext(false);
      }
    },
    [session, activeYtVideoId, showToast, applyLoadedSession, songMood, playPlaylist]
  );

  // Restore last active song/view/timestamp across full page reloads (never jumps back to Home until user wants it!)
  React.useEffect(() => {
    if (snapshotHydratedRef.current) return;
    snapshotHydratedRef.current = true;
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    if (pathname === "/" && params.has("q")) return;

    const snap = readPlayerSnapshot();
    if (!snap) return;

    const resumeId = snap.activeYtVideoId || snap.session.youtubeVideoId;
    if (resumeId) {
      savedYtResumeRef.current = {
        videoId: resumeId,
        timeSec: snap.currentTime,
        wasPlaying: false,
      };
    }

    setVolume(snap.volume);
    setIsMuted(snap.isMuted);
    setOffsetSec(snap.offsetSec);
    setCurrentTime(snap.currentTime);
    setDuration(snap.duration);
    setActiveYtVideoId(resumeId ?? null);
    setKaraokeViewMode(snap.session.bars.length ? snap.karaokeViewMode : "lyrics");
    if (pathname === "/") {
      setKaraokeOpen(snap.karaokeOpen);
    }
    restoredFromSnapshotRef.current = true;
    restoredSongRef.current = snap.session.song;
    setSession(snap.session);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep latest snapshot ref fresh for synchronous save on reload/unload
  React.useEffect(() => {
    if (!snapshotHydratedRef.current) return;
    if (!session) {
      latestSnapshotRef.current = null;
      return;
    }
    const snap: PersistedPlayerSnapshot = {
      session: session.loadingLyrics ? { ...session, loadingLyrics: false } : session,
      currentTime,
      duration,
      offsetSec,
      volume,
      isMuted,
      karaokeOpen,
      karaokeViewMode,
      activeYtVideoId,
    };
    latestSnapshotRef.current = snap;
  }, [
    session,
    currentTime,
    duration,
    offsetSec,
    volume,
    isMuted,
    karaokeOpen,
    karaokeViewMode,
    activeYtVideoId,
  ]);

  // Persist immediately on structural state changes (song, view mode, karaoke, offset, volume, mute)
  React.useEffect(() => {
    if (!snapshotHydratedRef.current || !session || !latestSnapshotRef.current) return;
    lastSnapshotSaveMsRef.current = Date.now();
    writePlayerSnapshot(latestSnapshotRef.current);
  }, [session, karaokeOpen, karaokeViewMode, offsetSec, volume, isMuted, activeYtVideoId]);

  // Persist playback timestamp periodically (throttled) and right before page reload
  React.useEffect(() => {
    if (!snapshotHydratedRef.current || !session || !latestSnapshotRef.current) return;
    const now = Date.now();
    if (now - lastSnapshotSaveMsRef.current >= 2000) {
      lastSnapshotSaveMsRef.current = now;
      writePlayerSnapshot(latestSnapshotRef.current);
    }
  }, [currentTime, duration, session]);

  React.useEffect(() => {
    const flushSnapshot = () => {
      const snap = latestSnapshotRef.current;
      if (!snap) return;
      const liveTime = ytControllerRef.current?.getCurrentTime();
      const liveDur = ytControllerRef.current?.getDuration();
      writePlayerSnapshot({
        ...snap,
        currentTime:
          typeof liveTime === "number" && Number.isFinite(liveTime) && liveTime >= 0
            ? liveTime
            : snap.currentTime,
        duration:
          typeof liveDur === "number" && Number.isFinite(liveDur) && liveDur > 0
            ? liveDur
            : snap.duration,
      });
    };
    window.addEventListener("beforeunload", flushSnapshot);
    window.addEventListener("pagehide", flushSnapshot);
    return () => {
      window.removeEventListener("beforeunload", flushSnapshot);
      window.removeEventListener("pagehide", flushSnapshot);
    };
  }, []);

  // Extract 3 dominant album colors whenever active song artwork changes
  React.useEffect(() => {
    let active = true;
    if (!session?.song.artworkUrl) {
      setPalette(DEFAULT_VIBE_PALETTE);
      return;
    }
    extractAlbumPalette(session.song.artworkUrl).then((pal) => {
      if (active) setPalette(pal);
    });
    return () => {
      active = false;
    };
  }, [session?.song.artworkUrl]);

  // When leaving Studio route, close fullscreen Karaoke so the draggable floating player takes over smoothly
  React.useEffect(() => {
    if (!isOnStudio && karaokeOpen) {
      setKaraokeOpen(false);
    }
  }, [isOnStudio, karaokeOpen]);

  const hasYouTubeVideo = Boolean(session?.youtubeVideoId && !ytFailed);
  const hasLyricsLoaded = Boolean(session?.foundLyrics && session.bars.length > 0);
  const effectiveKaraokeViewMode: KaraokeViewMode =
    !hasYouTubeVideo || (karaokeViewMode === "video-lyrics" && !hasLyricsLoaded)
      ? "lyrics"
      : karaokeViewMode;
  const isPureLyricsMode = false;
  const useFullYouTube = Boolean(hasYouTubeVideo);
  const mountYouTubePlayer = Boolean(
    useFullYouTube && session?.youtubeVideoId
  );

  const activeVideoMetadata = React.useMemo<YouTubeVideoMetadata | null>(() => {
    if (!session) return null;
    if (activeYtVideoId) {
      if (session.youtubeVideoMetadata?.videoId === activeYtVideoId) {
        return session.youtubeVideoMetadata;
      }
      const fb = session.youtubeFallbackVideos.find((v) => v.videoId === activeYtVideoId);
      if (fb) return fb;
    }
    return session.youtubeVideoMetadata ?? null;
  }, [session, activeYtVideoId]);

  const showFloatingWidget = Boolean(
    !isOnStudio && session && (useFullYouTube || ytError || session.song.previewUrl)
  );

  const discSize = useFullYouTube || ytError ? 100 : 56;

  // Sync standalone <audio> preview volume
  React.useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume, useFullYouTube, session?.song.previewUrl]);

  const reportBlockedPlayback = React.useCallback(() => {
    setAutoplayBlocked(true);
    showToast("Tap Play to start the song");
  }, [showToast]);

  // Start previews after React attaches the correct audio element, including automatic skips.
  React.useEffect(() => {
    const audio = audioRef.current;
    if (useFullYouTube || !audio || !session?.song.previewUrl || session.song === restoredSongRef.current) return;
    let active = true;
    audio.currentTime = 0;
    audio.play().catch((error: unknown) => {
      if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
      setIsPlaying(false);
      if (error instanceof DOMException && error.name === "NotAllowedError") reportBlockedPlayback();
      else showToast("Could not play this preview");
    });
    return () => { active = false; };
  }, [session?.song, useFullYouTube, reportBlockedPlayback, showToast]);

  // Synchronize the single persistent YouTube player frame over the active slot (Studio or Karaoke)
  const syncPlayerFrameNow = React.useCallback(() => {
    const frame = persistentPlayerFrameRef.current;
    if (!frame || !isOnStudio) return;
    const target = karaokeOpen ? karaokePlayerSlotRef.current : studioPlayerSlotRef.current;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const computedRadius = !isOnStudio
      ? "9999px"
      : window.getComputedStyle(target).borderRadius || "16px";
    frame.style.left = `${Math.round(rect.left)}px`;
    frame.style.top = `${Math.round(rect.top)}px`;
    frame.style.width = `${Math.max(100, Math.round(rect.width))}px`;
    frame.style.height = `${Math.max(100, Math.round(rect.height))}px`;
    frame.style.borderRadius = computedRadius;
    frame.style.borderWidth = !isOnStudio ? "0px" : "1px";
    frame.style.zIndex = !isOnStudio ? "46" : karaokeOpen ? "51" : "35";
  }, [isOnStudio, karaokeOpen]);

  // Smoothly animate slot changes when toggling Karaoke, viewing modes, or switching routes
  React.useEffect(() => {
    if (!mountYouTubePlayer || isDraggingFloating) return;
    setIsLayoutTransitioning(true);
    const timer = setTimeout(() => setIsLayoutTransitioning(false), 340);
    return () => clearTimeout(timer);
  }, [isOnStudio, karaokeOpen, effectiveKaraokeViewMode, mountYouTubePlayer, isDraggingFloating]);

  // Initialize & re-clamp floating widget position on mount / resize / mode switch (always above bottom dock)
  React.useEffect(() => {
    if (!showFloatingWidget) return;
    const measureAndClamp = () => {
      const isMobile = window.innerWidth < 640;
      const bottomDockMargin = isMobile ? 84 : 90;
      const size = discSize;
      setFloatingPos((prev) => {
        const base =
          prev ??
          readSavedPos() ?? {
            x: window.innerWidth - size - (isMobile ? 10 : 20),
            y: window.innerHeight - size - bottomDockMargin,
          };
        return clampToViewport(base, size, size);
      });
    };
    const raf = requestAnimationFrame(measureAndClamp);
    window.addEventListener("resize", measureAndClamp, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureAndClamp);
    };
  }, [showFloatingWidget, discSize]);

  useIsomorphicLayoutEffect(() => {
    if (!mountYouTubePlayer) return;
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncPlayerFrameNow);
    };

    syncPlayerFrameNow();
    const followTimer = setTimeout(scheduleUpdate, 60);
    const settleTimer = setTimeout(scheduleUpdate, 360);

    const observer = new ResizeObserver(scheduleUpdate);
    if (studioPlayerSlotRef.current) observer.observe(studioPlayerSlotRef.current);
    if (karaokePlayerSlotRef.current) observer.observe(karaokePlayerSlotRef.current);

    window.addEventListener("scroll", scheduleUpdate, { passive: true, capture: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(followTimer);
      clearTimeout(settleTimer);
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate, { capture: true });
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [mountYouTubePlayer, isOnStudio, karaokeOpen, effectiveKaraokeViewMode, session?.song.id, floatingPos, syncPlayerFrameNow]);

  const togglePlayPause = React.useCallback(() => {
    if (useFullYouTube && ytControllerRef.current) {
      if (isPlaying) {
        ytControllerRef.current.pause();
        setIsPlaying(false);
      } else {
        ytControllerRef.current.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
      }
      return;
    }

    const el = audioRef.current;
    if (!el || !session?.song.previewUrl) {
      if (isPureLyricsMode && hasYouTubeVideo) {
        showToast("Switch to Video + Lyrics to resume full playback");
      }
      return;
    }
    if (el.paused) {
      el.play()
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        })
        .catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [session, useFullYouTube, isPlaying, isPureLyricsMode, hasYouTubeVideo, showToast]);

  const handleChangeVolume = React.useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
      setVolume(clamped);
      if (clamped === 0) {
        setIsMuted(true);
      } else if (isMuted) {
        setIsMuted(false);
      }
      if (useFullYouTube && ytControllerRef.current) {
        ytControllerRef.current.setVolume(clamped);
        ytControllerRef.current.setMuted(clamped === 0);
      }
      if (audioRef.current) {
        audioRef.current.volume = clamped / 100;
      }
    },
    [isMuted, useFullYouTube]
  );

  const seekToSeconds = React.useCallback(
    (sec: number) => {
      const clamped = Math.max(0, duration > 0 ? Math.min(duration, sec) : sec);
      if (useFullYouTube && ytControllerRef.current) {
        ytControllerRef.current.seekTo(clamped);
        setCurrentTime(clamped);
        return;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = clamped;
        setCurrentTime(clamped);
      }
    },
    [duration, useFullYouTube]
  );

  const adjustOffset = React.useCallback(
    (delta: number): number | null => {
      if (!session) return null;
      const nextVal = Number(Math.max(-10, Math.min(10, offsetSec + delta)).toFixed(1));
      setOffsetSec(nextVal);
      saveSongOffset(session.song.id, nextVal);
      showToast(`Lyric sync offset ${nextVal >= 0 ? `+${nextVal}s` : `${nextVal}s`}`);
      return nextVal;
    },
    [session, offsetSec, showToast]
  );

  const changeKaraokeViewMode = React.useCallback(
    (mode: KaraokeViewMode) => {
      if (!session) return;
      // Keep the single persistent YouTube player alive across ALL 3 modes (Lyrics, Video + Lyrics, Video)
      // so switching modes is instantaneous with zero reload, zero pause, and identical controls!
      setKaraokeViewMode(mode);
    },
    [session]
  );

  const clearSession = React.useCallback(() => {
    try {
      ytControllerRef.current?.pause();
    } catch {
      // Ignore cleanup errors
    }
    ytControllerRef.current = null;
    try {
      audioRef.current?.pause();
    } catch {
      // Ignore
    }
    savedYtResumeRef.current = null;
    latestSnapshotRef.current = null;
    clearPersistedPlayerState();
    setIsPlaying(false);
    setIsBuffering(false);
    setYtFailed(false);
    setYtError(null);
    setActiveYtVideoId(null);
    setCurrentTime(0);
    setDuration(0);
    setAutoplayBlocked(false);
    setKaraokeOpen(false);
    setSession(null);
  }, []);

  const runDiscAction = (action: DiscAction) => {
    if (action === "close") clearSession();
    else if (action === "studio") router.push("/");
    else togglePlayPause();
  };

  const handleDiscPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    clickAction: DiscAction = "toggle"
  ) => {
    if (!e.isPrimary || e.button !== 0) return;
    const widget = floatingWidgetRef.current;
    if (!widget) return;
    const rect = widget.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
      clickAction,
    };
    widget.setPointerCapture(e.pointerId);
  };

  const handleDiscPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      setIsDraggingFloating(true);
    }
    if (!drag.moved) return;

    const widget = floatingWidgetRef.current;
    if (!widget) return;
    const rect = widget.getBoundingClientRect();
    const clamped = clampToViewport(
      { x: drag.originX + dx, y: drag.originY + dy },
      rect.width,
      rect.height
    );
    widget.style.left = `${clamped.x}px`;
    widget.style.top = `${clamped.y}px`;
  };

  const handleDiscPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (!drag.moved) {
      if (e.type === "pointerup") runDiscAction(drag.clickAction);
      return;
    }

    setIsDraggingFloating(false);
    const widget = floatingWidgetRef.current;
    if (!widget) return;
    const rect = widget.getBoundingClientRect();
    const finalPos = clampToViewport(
      { x: rect.left, y: rect.top },
      rect.width,
      rect.height
    );
    setFloatingPos(finalPos);
    writeSavedPos(finalPos);
  };

  const value = React.useMemo<GlobalPlayerContextValue>(
    () => ({
      session,
      setSession,
      palette,
      isPlaying,
      setIsPlaying,
      isBuffering,
      setIsBuffering,
      isMuted,
      setIsMuted,
      volume,
      currentTime,
      setCurrentTime,
      duration,
      setDuration,
      autoplayBlocked,
      setAutoplayBlocked,
      offsetSec,
      setOffsetSec,
      ytFailed,
      setYtFailed,
      ytError,
      setYtError,
      activeYtVideoId,
      setActiveYtVideoId,
      karaokeOpen,
      setKaraokeOpen,
      karaokeViewMode,
      setKaraokeViewMode,
      effectiveKaraokeViewMode,
      hasYouTubeVideo,
      hasLyricsLoaded,
      isPureLyricsMode,
      useFullYouTube,
      activeVideoMetadata,
      audioRef,
      ytControllerRef,
      savedYtResumeRef,
      studioPlayerSlotRef,
      karaokePlayerSlotRef,
      togglePlayPause,
      seekToSeconds,
      handleChangeVolume,
      adjustOffset,
      changeKaraokeViewMode,
      clearSession,
      autoplayEnabled,
      toggleAutoplay,
      isLoadingNext,
      playNextRelated,
      playPlaylist,
      isCurrentSongLiked,
      toggleLikeCurrentSong,
      toastMsg,
      showToast,
    }),
    [
      session,
      palette,
      isPlaying,
      isBuffering,
      isMuted,
      volume,
      currentTime,
      duration,
      autoplayBlocked,
      offsetSec,
      ytFailed,
      ytError,
      activeYtVideoId,
      karaokeOpen,
      karaokeViewMode,
      effectiveKaraokeViewMode,
      hasYouTubeVideo,
      hasLyricsLoaded,
      isPureLyricsMode,
      useFullYouTube,
      activeVideoMetadata,
      togglePlayPause,
      seekToSeconds,
      handleChangeVolume,
      adjustOffset,
      changeKaraokeViewMode,
      clearSession,
      autoplayEnabled,
      toggleAutoplay,
      isLoadingNext,
      playNextRelated,
      playPlaylist,
      isCurrentSongLiked,
      toggleLikeCurrentSong,
      toastMsg,
      showToast,
    ]
  );

  const discArtwork = session?.song.artworkUrl || activeVideoMetadata?.thumbnailUrl;

  return (
    <GlobalPlayerContext.Provider value={value}>
      <SongMenus onQueue={queueSong} notify={showToast}>{children}</SongMenus>

      {/* Fallback HTML5 Audio Element (lives globally across all routes when YouTube isn't active) */}
      {!useFullYouTube && session?.song.previewUrl && (
        <audio
          ref={audioRef}
          src={session.song.previewUrl}
          muted={isMuted}
          loop={!autoplayEnabled && !queued}
          onPlay={() => { setIsPlaying(true); setAutoplayBlocked(false); }}
          onPause={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 30)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            if (autoplayEnabledRef.current || nextSong(readLibrary())) {
              void playNextRelated();
            }
          }}
        />
      )}

      {showFloatingWidget && session && (
        <div
          ref={floatingWidgetRef}
          className="fixed z-[48] select-none rounded-full touch-none"
          style={{
            width: discSize,
            height: discSize,
            left: floatingPos?.x,
            top: floatingPos?.y,
            right: floatingPos ? undefined : 12,
            bottom: floatingPos ? undefined : 84,
          }}
          onPointerMove={handleDiscPointerMove}
          onPointerUp={handleDiscPointerUp}
          onPointerCancel={handleDiscPointerUp}
        >
          <button
            type="button"
            onPointerDown={(e) => handleDiscPointerDown(e, "toggle")}
            onClick={(e) => { if (e.detail === 0) togglePlayPause(); }}
            title={`${session.song.title} ? Drag to move ? Tap to ${isPlaying ? "pause" : "play"}`}
            aria-label={`${isPlaying ? "Pause" : "Play"} ${session.song.title}`}
            className="group relative block h-full w-full cursor-grab rounded-full active:cursor-grabbing"
            style={{ boxShadow: `0 0 0 2px ${palette.primary}90, 0 8px 28px #0009` }}
          >
            <span
              className="vinyl-spin pointer-events-none relative block h-full w-full overflow-hidden rounded-full"
              style={{
                animationPlayState: isPlaying ? "running" : "paused",
                background: `conic-gradient(${palette.primary}, ${palette.secondary}, ${palette.accent}, ${palette.primary})`,
              }}
            >
              {discArtwork && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={discArtwork} alt="" draggable={false} className="h-full w-full object-cover" />
              )}
              <span className="absolute inset-0 rounded-full bg-[repeating-radial-gradient(circle,#0003_0px,transparent_1px,transparent_4px)] ring-1 ring-inset ring-white/25" />
              <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black" style={{ backgroundColor: palette.primary }} />
            </span>
            <span className={cn("pointer-events-none absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white", isPlaying && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>
              {isPlaying ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
            </span>
          </button>
          {(["close", "studio"] as const).map((action) => (
            <button
              key={action}
              type="button"
              onPointerDown={(e) => handleDiscPointerDown(e, action)}
              onClick={(e) => { if (e.detail === 0) runDiscAction(action); }}
              title={action === "close" ? "Stop and close" : "Expand in Studio"}
              aria-label={action === "close" ? "Stop and close" : "Expand in Studio"}
              className={cn(
                "absolute -right-1 grid size-6 cursor-grab place-items-center rounded-full border border-white/30 bg-[#120D22] text-white shadow-md active:cursor-grabbing",
                action === "close" ? "-top-1 hover:bg-pink-600" : "-bottom-1 hover:bg-violet-700"
              )}
            >
              {action === "close" ? <X className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
            </button>
          ))}
        </div>
      )}

      {/* SINGLE PERSISTENT YOUTUBE IFRAME PLAYER (Never unmounts across pages, never reparents, zero duplicate audio!) */}
      {mountYouTubePlayer && session?.youtubeVideoId && (
        <div
          ref={persistentPlayerFrameRef}
          className={cn(
            "fixed overflow-hidden bg-black min-h-[100px] min-w-[100px]",
            (!isOnStudio || (karaokeOpen && effectiveKaraokeViewMode === "lyrics")) && "hidden",
            isOnStudio && "border shadow-xl",
            isLayoutTransitioning && !isDraggingFloating
              ? "transition-[top,left,width,height,border-radius] duration-300 ease-out motion-reduce:transition-none"
              : "transition-none"
          )}
          style={{
            borderColor: !isOnStudio ? "transparent" : `${palette.primary}40`,
            borderWidth: !isOnStudio ? 0 : 1,
            zIndex: !isOnStudio ? 46 : karaokeOpen ? 51 : 35,
            left: 0,
            top: 0,
            width: !isOnStudio ? 100 : 156,
            height: 100,
            borderRadius: !isOnStudio ? "9999px" : "16px",
          }}
        >
          <YouTubeAudioEngine
            videoId={session.youtubeVideoId}
            fallbackVideoIds={session.youtubeFallbackIds}
            isMuted={isMuted}
            volume={volume}
            autoPlay
            className="h-full w-full"
            ariaLabel={`${activeVideoMetadata?.title || session.song.title} — Official YouTube Player`}
            onReady={(ctrl, dur) => {
              ytControllerRef.current = ctrl;
              if (dur > 0) setDuration(dur);
              const resume = savedYtResumeRef.current;
              if (resume && resume.videoId === (activeYtVideoId || session.youtubeVideoId)) {
                savedYtResumeRef.current = null;
                if (resume.timeSec > 0.5) {
                  ctrl.seekTo(resume.timeSec);
                  setCurrentTime(resume.timeSec);
                }
                if (!resume.wasPlaying) {
                  ctrl.pause();
                  setIsPlaying(false);
                }
              }
            }}
            onAutoplayBlocked={reportBlockedPlayback}
            onPlayStateChange={(playing) => {
              setIsPlaying(playing);
              if (playing) setAutoplayBlocked(false);
            }}
            onBufferingChange={(buffering) => setIsBuffering(buffering)}
            onTimeUpdate={(t, d) => {
              setCurrentTime(t);
              if (d > 0) setDuration(d);
            }}
            onActiveVideoChange={(vid) => setActiveYtVideoId(vid)}
            onVideoError={(err) => {
              setYtError(err);
              showToast(err.message);
            }}
            onEnded={() => {
              if (autoplayEnabledRef.current || nextSong(readLibrary())) {
                void playNextRelated();
              }
            }}
            onErrorFallback={() => {
              setYtFailed(true);
              setIsPlaying(false);
              setIsBuffering(false);
              ytControllerRef.current = null;
            }}
          />
        </div>
      )}

      {/* SUBTLE GLOBAL CONTEXTUAL TOAST */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#06040D]/90 border border-[#C8FF00]/55 px-4 py-2 font-mono text-xs text-[#C8FF00] shadow-2xl animate-fade-in"
        >
          {toastMsg}
        </div>
      )}
    </GlobalPlayerContext.Provider>
  );
}
