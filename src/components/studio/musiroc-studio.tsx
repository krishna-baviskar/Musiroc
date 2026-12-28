"use client";

import { loadYouTubeIframeApi } from "./youtube-audio-engine";
import type { ResolvedYouTubeVideoResult } from "@/lib/youtube/video-resolver";
import { SongMenu } from "@/components/player/song-menu";
import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Disc3,
  ExternalLink,
  GitBranch,
  Heart,
  Layers,
  ListVideo,
  Loader2,
  Mic2,
  Minus,
  Pause,
  PenLine,
  Play,
  Plus,
  Radio,
  Search,
  Share2,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { BarCardModal, type BarCardPayload } from "@/components/studio/bar-card-modal";
import { KaraokeOverlay } from "@/components/studio/karaoke-overlay";
import { SlangPopover } from "@/components/studio/slang-popover";
import { FlowMapStrip } from "@/components/studio/flow-map-strip";
import { YouTubeWatchFallback } from "@/components/studio/youtube-audio-engine";
import { MusirocLanding } from "@/components/landing/musiroc-landing";
import {
  STUDIO_UI_STATE_KEY,
  useGlobalPlayer,
  type LoadedSongSession,
} from "@/components/player/global-player-provider";
import {
  buildYouTubeCacheKey,
  cacheAnalyzedSong,
  getBarOfTheDay,
  loadBarDecodeCache,
  loadCachedYouTubeVideo,
  loadCustomTrackLyrics,
  loadSlangDictionary,
  loadSongOffset,
  loadVaultBars,
  lookupLocalSlang,
  saveBarDecodeToCache,
  saveCachedYouTubeVideo,
  saveCustomTrackLyrics,
  saveSlangEntry,
  toggleVaultBar,
  type BarOfTheDayItem,
  type DecodeLanguage,
  type SlangDictionaryEntry,
} from "@/lib/storage/musiroc-store";
import { getRhymeColorStyle } from "@/lib/rhyme-colors";
import { cn, formatSeconds, padBarNumber } from "@/lib/utils";
import type {
  ArtistMatchResult,
  PlayableSongResult,
} from "@/app/api/songs/search/route";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { SingleBarBreakdown } from "@/app/api/analyze/bar/route";
import type { SongInfoResponse } from "@/app/api/songs/info/route";
import type { RhymeGroup, YouTubeVideoMetadata } from "@/types/analysis";

const HOT_DROPS = [
  {
    query: "Big Dawgs Hanumankind",
    title: "Big Dawgs",
    artist: "Hanumankind & Kalmi",
    tag: "ANTHEM",
    accent: "from-[#C8FF00]/25 to-[#00F0FF]/15",
    pill: "bg-[#C8FF00] text-[#06040D]",
  },
  {
    query: "Khatta Flow Seedhe Maut",
    title: "Khatta Flow",
    artist: "Seedhe Maut × KR$NA",
    tag: "DHH COLLAB",
    accent: "from-[#FF2E93]/25 to-[#A855F7]/15",
    pill: "bg-[#FF2E93] text-white",
  },
  {
    query: "Departure Lane Talha Anjum",
    title: "Departure Lane",
    artist: "Talha Anjum & Umair",
    tag: "POETIC",
    accent: "from-[#00F0FF]/25 to-[#A855F7]/15",
    pill: "bg-[#00F0FF] text-[#06040D]",
  },
  {
    query: "Makasam KR$NA",
    title: "Makasam",
    artist: "KR$NA",
    tag: "DISS GOAT",
    accent: "from-[#FF9500]/25 to-[#FF2E93]/15",
    pill: "bg-[#FF9500] text-[#06040D]",
  },
  {
    query: "Winning Speech Karan Aujla",
    title: "Winning Speech",
    artist: "Karan Aujla",
    tag: "PUNJABI",
    accent: "from-[#A855F7]/25 to-[#C8FF00]/15",
    pill: "bg-[#A855F7] text-white",
  },
  {
    query: "tv off Kendrick Lamar",
    title: "tv off",
    artist: "Kendrick Lamar",
    tag: "GLOBAL",
    accent: "from-[#34D399]/25 to-[#00F0FF]/15",
    pill: "bg-[#34D399] text-[#06040D]",
  },
];

const DECODE_LANGUAGES: { id: DecodeLanguage; short: string }[] = [
  { id: "Hinglish", short: "Hinglish" },
  { id: "English", short: "EN" },
  { id: "Hindi", short: "हिन्दी" },
  { id: "Marathi", short: "मराठी" },
];

function renderInteractiveBarTokens(
  bar: SyncedBarItem,
  rhymeGroups: RhymeGroup[],
  rhymeEnabled: boolean,
  slangSet: Set<string>,
  onTapSlang: (term: string, barText: string) => void
) {
  // Build color highlight lookup by character offset
  const spans = rhymeEnabled
    ? rhymeGroups
        .flatMap((g) =>
          g.spans
            .filter((s) => s.barIndex === bar.index)
            .map((s) => ({ ...s, colorKey: g.colorKey }))
        )
        .sort((a, b) => a.startIndex - b.startIndex || b.endIndex - a.endIndex)
    : [];

  // Tokenize preserving whitespace so individual words can carry dotted slang underlines cleanly
  const regex = /(\S+|\s+)/g;
  const tokens: { text: string; start: number; end: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bar.text)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return tokens.map((tok, i) => {
    if (/^\s+$/.test(tok.text)) {
      return <React.Fragment key={i}>{tok.text}</React.Fragment>;
    }

    const cleanWord = tok.text
      .toLowerCase()
      .replace(/^[^a-z0-9\u0900-\u097f]+|[^a-z0-9\u0900-\u097f]+$/gi, "");
    const isSlang = cleanWord.length >= 2 && slangSet.has(cleanWord);

    const matchingSpan = spans.find(
      (sp) => !(tok.end <= sp.startIndex || sp.endIndex <= tok.start)
    );
    const rhymeStyle = matchingSpan ? getRhymeColorStyle(matchingSpan.colorKey) : null;

    if (isSlang) {
      return (
        <span
          key={i}
          role="button"
          tabIndex={0}
          title={`Tap to decode slang: ${cleanWord}`}
          onClick={(e) => {
            e.stopPropagation();
            onTapSlang(cleanWord, bar.text);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation();
              onTapSlang(cleanWord, bar.text);
            }
          }}
          className={cn(
            "inline underline decoration-dotted decoration-2 underline-offset-4 decoration-[#00F0FF] hover:text-[#00F0FF] transition-colors cursor-help",
            rhymeStyle && cn("rounded-md px-1 py-0.5 border", rhymeStyle.bg, rhymeStyle.border, rhymeStyle.text)
          )}
        >
          {tok.text}
        </span>
      );
    }

    if (rhymeStyle) {
      return (
        <span
          key={i}
          className={cn(
            "rounded-md px-1 py-0.5 border transition-colors",
            rhymeStyle.bg,
            rhymeStyle.border,
            rhymeStyle.text
          )}
        >
          {tok.text}
        </span>
      );
    }

    return <React.Fragment key={i}>{tok.text}</React.Fragment>;
  });
}

export function MusirocStudio({ initialQuery }: { initialQuery?: string }) {
  const prevInitialQueryRef = React.useRef<string | undefined>(initialQuery);
  const {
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
    ytError,
    setYtError,
    setYtFailed,
    setActiveYtVideoId,
    karaokeOpen,
    setKaraokeOpen,
    setKaraokeViewMode,
    effectiveKaraokeViewMode,
    hasYouTubeVideo,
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
    isCurrentSongLiked,
    toggleLikeCurrentSong,
    showToast,
  } = useGlobalPlayer();

  // Search state
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [searchResults, setSearchResults] = React.useState<PlayableSongResult[]>([]);
  const [artistResults, setArtistResults] = React.useState<ArtistMatchResult[]>([]);
  const [searchDropdownOpen, setSearchDropdownOpen] = React.useState(false);
  const [searchError, setSearchError] = React.useState("");

  // Active song UI state
  const [loadingSongTitle, setLoadingSongTitle] = React.useState<string | null>(initialQuery || null);
  const [stageMode, setStageMode] = React.useState<"decode" | "rhymes" | "flow">("decode");
  const [detailTab, setDetailTab] = React.useState<"info" | "breakdown" | "flow">("info");
  const [songInfo, setSongInfo] = React.useState<SongInfoResponse | null>(null);
  const [songInfoLoading, setSongInfoLoading] = React.useState(false);
  const [songInfoError, setSongInfoError] = React.useState("");
  const songInfoCacheRef = React.useRef<Record<string, SongInfoResponse>>({});
  const [rhymeGlow, setRhymeGlow] = React.useState(true);
  const [selectedRhymeGroupId, setSelectedRhymeGroupId] = React.useState<string | null>(null);

  // Selected bar, decode language, & persistent bar decode cache
  const [activeBarNumber, setActiveBarNumber] = React.useState<number>(1);
  const [decodeLang, setDecodeLang] = React.useState<DecodeLanguage>("Hinglish");
  const [autoSync, setAutoSync] = React.useState<boolean>(true);
  const uiStateHydratedRef = React.useRef(false);
  const [barCache, setBarCache] = React.useState<Record<string, SingleBarBreakdown>>({});
  const [decodingBarKey, setDecodingBarKey] = React.useState<string | null>(null);
  const [barDecodeError, setBarDecodeError] = React.useState<string>("");

  // Feature 1: Bar Card modal
  const [barCardPayload, setBarCardPayload] = React.useState<BarCardPayload | null>(null);

  const playerSwipeStartYRef = React.useRef<number | null>(null);

  // Feature 4: Vault saved bar IDs & heart burst animation + Bar of the Day
  const [vaultKeys, setVaultKeys] = React.useState<Set<string>>(() => new Set());
  const [heartBurstBar, setHeartBurstBar] = React.useState<number | null>(null);
  const [barOfTheDay, setBarOfTheDay] = React.useState<BarOfTheDayItem | null>(null);

  // Feature 5: Slang dictionary & contextual pop-over
  const [slangSet, setSlangSet] = React.useState<Set<string>>(() => new Set());
  const [activeSlangTerm, setActiveSlangTerm] = React.useState<string | null>(null);
  const [activeSlangEntry, setActiveSlangEntry] = React.useState<SlangDictionaryEntry | null>(null);
  const [slangLoading, setSlangLoading] = React.useState(false);
  const [slangError, setSlangError] = React.useState("");

  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);

  // Optional minimal "Paste Custom Lyrics" modal
  const [pasteModalOpen, setPasteModalOpen] = React.useState(false);
  const [customTitle, setCustomTitle] = React.useState("");
  const [customArtist, setCustomArtist] = React.useState("");
  const [customLyrics, setCustomLyrics] = React.useState("");
  const [fallbackLyrics, setFallbackLyrics] = React.useState("");

  // Gesture refs (long-press for Bar Card, double-tap for Vault Heart, tap-seek lock)
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = React.useRef(false);
  const lastTapRef = React.useRef<{ barNumber: number; time: number } | null>(null);
  const manualTapLockUntilRef = React.useRef<number>(0);

  const searchContainerRef = React.useRef<HTMLDivElement | null>(null);
  const lyricRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});
  const lyricsScrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const manualScrollPauseUntilRef = React.useRef<number>(0);

  // Scroll ONLY the inner lyrics container — NEVER moves the outer website/window scroll!
  const scrollActiveBarInBoxOnly = React.useCallback(
    (barNum: number, behavior: ScrollBehavior = "smooth") => {
      const container = lyricsScrollContainerRef.current;
      const el = lyricRefs.current[barNum];
      if (!container || !el) return;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const delta =
        eRect.top - cRect.top - container.clientHeight * 0.5 + el.offsetHeight * 0.5;
      const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
      const nextTop = Math.max(0, Math.min(maxTop, container.scrollTop + delta));
      container.scrollTo({ top: nextTop, behavior });
    },
    []
  );

  // Hydrate persistent caches, Vault, Slang Dictionary, & Bar of the Day on client
  React.useEffect(() => {
    setBarCache(loadBarDecodeCache());
    const vault = loadVaultBars();
    setVaultKeys(new Set(vault.map((v) => `${v.songId}:${v.barNumber}`)));
    const dict = loadSlangDictionary();
    setSlangSet(new Set(dict.map((d) => d.normalized)));
    setBarOfTheDay(getBarOfTheDay());

    // Restore Studio tabs/language/selected bar across page reloads
    if (!uiStateHydratedRef.current) {
      uiStateHydratedRef.current = true;
      try {
        const params = new URLSearchParams(window.location.search);
        if (!params.has("q")) {
          const raw = window.localStorage.getItem(STUDIO_UI_STATE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              stageMode?: string;
              detailTab?: string;
              activeBarNumber?: number;
              decodeLang?: string;
            };
            if (
              parsed.stageMode === "decode" ||
              parsed.stageMode === "rhymes" ||
              parsed.stageMode === "flow"
            ) {
              setStageMode(parsed.stageMode);
            }
            if (
              parsed.detailTab === "info" ||
              parsed.detailTab === "breakdown" ||
              parsed.detailTab === "flow"
            ) {
              setDetailTab(parsed.detailTab);
            }
            if (
              typeof parsed.activeBarNumber === "number" &&
              Number.isInteger(parsed.activeBarNumber) &&
              parsed.activeBarNumber >= 1
            ) {
              setActiveBarNumber(parsed.activeBarNumber);
            }
            if (
              parsed.decodeLang === "Hinglish" ||
              parsed.decodeLang === "English" ||
              parsed.decodeLang === "Hindi" ||
              parsed.decodeLang === "Marathi"
            ) {
              setDecodeLang(parsed.decodeLang);
            }
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  React.useEffect(() => {
    if (!uiStateHydratedRef.current || !session) return;
    try {
      window.localStorage.setItem(
        STUDIO_UI_STATE_KEY,
        JSON.stringify({ stageMode, detailTab, activeBarNumber, decodeLang })
      );
    } catch {
      // Ignore storage errors
    }
  }, [session, stageMode, detailTab, activeBarNumber, decodeLang]);

  // Close search dropdown on outside click
  React.useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, []);

  // Debounced live song & artist search
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setArtistResults([]);
      setSearchError("");
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Search failed");
        const nextSongs: PlayableSongResult[] = Array.isArray(data.songs) ? data.songs : [];
        const nextArtists: ArtistMatchResult[] = Array.isArray(data.artists) ? data.artists : [];
        setSearchResults(nextSongs);
        setArtistResults(nextArtists);
        if (nextSongs.length > 0 || nextArtists.length > 0) {
          setSearchDropdownOpen(true);
        } else {
          setSearchError(`No tracks or artists found for "${q}". Try another spelling or Paste Bars.`);
        }
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Could not search songs.");
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  // Decode a specific bar in the active decodeLanguage (with persistent localStorage cache!)
  const decodeBar = React.useCallback(
    async (sess: LoadedSongSession, barNumber: number, lang: DecodeLanguage) => {
      const bar = sess.bars.find((b) => b.barNumber === barNumber);
      if (!bar) return;
      const cacheKey = `${sess.song.id}:${barNumber}:${lang}`;
      if (barCache[cacheKey]) {
        setBarDecodeError("");
        return;
      }

      setDecodingBarKey(cacheKey);
      setBarDecodeError("");

      const prevBars = sess.bars
        .slice(Math.max(0, bar.index - 2), bar.index)
        .map((b) => b.text);
      const nextBars = sess.bars
        .slice(bar.index + 1, bar.index + 3)
        .map((b) => b.text);
      const rhymeHints = bar.rhymeConnections.map(
        (c) => `Group ${c.groupLabel}: "${c.phrase}" ${c.phoneticPattern} (${c.categories.join(", ")})`
      );

      try {
        const res = await fetch("/api/analyze/bar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: sess.song.title,
            artist: sess.song.artist,
            language: sess.language?.detectedLanguage ?? "Hinglish",
            targetLanguage: lang,
            barNumber: bar.barNumber,
            barText: bar.text,
            prevBars,
            nextBars,
            syllableCount: bar.syllableCount,
            rhymeHints,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Free AI model momentarily busy — tap Retry.");
        }
        const decoded = data as SingleBarBreakdown;
        saveBarDecodeToCache(cacheKey, decoded);
        setBarCache((prev) => ({ ...prev, [cacheKey]: decoded }));
      } catch (err) {
        setBarDecodeError(
          err instanceof Error
            ? err.message
            : "AI free-model limit reached momentarily — tap Retry to try the next fallback."
        );
      } finally {
        setDecodingBarKey((curr) => (curr === cacheKey ? null : curr));
      }
    },
    [barCache]
  );

  // Trigger AI decode ONLY on explicit bar selection / language change / initial Bar 01
  React.useEffect(() => {
    if (!session || !session.foundLyrics || session.bars.length === 0) return;
    if (autoSync && activeBarNumber !== 1) return;
    void decodeBar(session, activeBarNumber, decodeLang);
  }, [session, activeBarNumber, autoSync, decodeLang, decodeBar]);

  // Fetch song description, singer info, credits & links lazily when Song Info tab is active
  const fetchSongInfo = React.useCallback(async (sess: LoadedSongSession) => {
    const cacheId = `${sess.song.id}:${sess.youtubeVideoId ?? ""}`;
    const cached = songInfoCacheRef.current[cacheId];
    if (cached) {
      setSongInfo(cached);
      setSongInfoError("");
      return;
    }

    setSongInfoLoading(true);
    setSongInfoError("");
    try {
      const meta = sess.youtubeVideoMetadata;
      const res = await fetch("/api/songs/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: sess.song.title,
          artist: sess.song.artist,
          album: sess.song.album,
          releaseYear: sess.song.releaseYear,
          genre: sess.song.genre,
          durationSec:
            sess.youtubeDurationSec ??
            (sess.song.durationMs ? Math.round(sess.song.durationMs / 1000) : null),
          channelName: meta?.channelName ?? null,
          publishedAt: meta?.publishedAt ?? null,
          watchUrl: meta?.watchUrl ?? null,
          youtubeDescription: meta?.description ?? null,
          lyricsSnippet: sess.bars.slice(0, 12).map((b) => b.text).join("\n"),
          credits: meta?.credits?.rawLines ?? [],
          streamingLinks: meta?.streamingLinks ?? [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not fetch song details.");
      const info = data as SongInfoResponse;
      songInfoCacheRef.current[cacheId] = info;
      setSongInfo(info);
    } catch (err) {
      setSongInfoError(err instanceof Error ? err.message : "Could not load song info.");
    } finally {
      setSongInfoLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!session) return;
    if (detailTab !== "info" && session.foundLyrics) return;
    const cacheId = `${session.song.id}:${session.youtubeVideoId ?? ""}`;
    if (songInfoCacheRef.current[cacheId]) {
      setSongInfo(songInfoCacheRef.current[cacheId]);
      return;
    }
    void fetchSongInfo(session);
  }, [session, detailTab, fetchSongInfo]);

  // Open a song: load synced lyrics + full YouTube video + cache for Guess the Bar & Artist Stats
  const pendingSong = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    void loadYouTubeIframeApi().catch(() => {});
    return () => pendingSong.current?.abort();
  }, []);

  const openSong = React.useCallback(
    async (song: PlayableSongResult, pastedLyrics?: string) => {
      setSearchDropdownOpen(false);
      pendingSong.current?.abort();
      const request = new AbortController();
      pendingSong.current = request;
      const { signal } = request;
      setLoadingSongTitle(`${song.title} — ${song.artist}`);
      setSearchError("");
      setBarDecodeError("");
      setSongInfo(null);
      setSongInfoError("");
      setFallbackLyrics("");
      setStageMode("decode");
      setDetailTab("info");
      setSelectedRhymeGroupId(null);
      setActiveBarNumber(1);
      setAutoSync(true);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
      setIsBuffering(false);
      setAutoplayBlocked(false);
      setYtFailed(false);
      setYtError(null);
      savedYtResumeRef.current = null;
      setOffsetSec(loadSongOffset(song.id));

      try {
        ytControllerRef.current?.pause();
      } catch {
        // Ignore
      }
      try {
        audioRef.current?.pause();
      } catch {
        // Ignore
      }

      const customKey = `${song.title.toLowerCase().trim()}::${song.artist
        .toLowerCase()
        .split(/,|&|×|\bx\b/i)[0]
        .trim()}`;
      if (pastedLyrics && pastedLyrics.trim()) {
        saveCustomTrackLyrics(customKey, pastedLyrics);
      }
      const effectiveCustomLyrics =
        pastedLyrics?.trim() || loadCustomTrackLyrics(customKey) || undefined;

      const ytCacheKey = buildYouTubeCacheKey(song.title, song.artist);
      const cachedYt =
        !song.youtubeVideoId && !effectiveCustomLyrics
          ? loadCachedYouTubeVideo(ytCacheKey)
          : null;

      try {
        const knownId = song.youtubeVideoId || cachedYt?.video.videoId || null;
        const payload = {
          title: song.title, artist: song.artist, album: song.album,
          durationMs: song.durationMs, youtubeVideoId: knownId,
        };
        const resolveSeparately = !knownId && !effectiveCustomLyrics;
        const post = async (url: string, body: object) => {
          const res = await fetch(url, {
            method: "POST", signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error || "Could not load track.");
          return result;
        };
        const load = post("/api/songs/load", {
          ...payload, customLyrics: effectiveCustomLyrics, lyricsOnly: resolveSeparately,
        }).catch((error: unknown) => ({ error }));
        const resolved: ResolvedYouTubeVideoResult | null = resolveSeparately
          ? await post("/api/youtube/resolve", payload).catch(() => null)
          : null;
        if (signal.aborted) return;
        const startId = knownId || resolved?.video?.videoId || null;
        const earlySong = { ...song, artworkUrl: song.artworkUrl ?? resolved?.video?.thumbnailUrl ?? null };
        if (startId || song.previewUrl) {
          // Use the click directly when a player and source are already ready.
          if (startId) ytControllerRef.current?.loadVideoById(startId);
          setActiveYtVideoId(startId);
          setIsBuffering(Boolean(startId));
          setKaraokeViewMode("lyrics");
          setKaraokeOpen(true);
          setSession({
            loadingLyrics: true,
            song: earlySong, youtubeVideoId: startId,
            youtubeFallbackIds: resolved?.fallbackIds ?? cachedYt?.fallbackIds ?? [],
            youtubeFallbackVideos: resolved?.fallbackVideos ?? cachedYt?.fallbackVideos ?? [],
            youtubeVideoMetadata: resolved?.video ?? cachedYt?.video ?? null,
            youtubeDurationSec: resolved?.video?.durationSec ?? null,
            foundLyrics: false, synced: false, lyricsSource: "Loading",
            language: null, bars: [], rhymeGroups: [], metrics: null,
          });
          setLoadingSongTitle(null);
        }

        const data = await load;
        if (signal.aborted) return;
        if (data.error) throw data.error;
        if (resolved) {
          data.youtubeVideoMetadata = resolved.video;
          data.youtubeFallbackVideos = resolved.fallbackVideos;
          data.youtubeFallbackIds = resolved.fallbackIds;
        }

        const resolvedYtMeta: YouTubeVideoMetadata | null =
          data.youtubeVideoMetadata ?? cachedYt?.video ?? null;
        const resolvedFallbackVideos: YouTubeVideoMetadata[] =
          Array.isArray(data.youtubeFallbackVideos) && data.youtubeFallbackVideos.length > 0
            ? data.youtubeFallbackVideos
            : cachedYt?.fallbackVideos ?? [];
        const resolvedFallbackIds: string[] =
          Array.isArray(data.youtubeFallbackIds) && data.youtubeFallbackIds.length > 0
            ? data.youtubeFallbackIds
            : cachedYt?.fallbackIds ?? [];
        const resolvedVideoId: string | null =
          data.youtubeVideoId ?? resolvedYtMeta?.videoId ?? startId;

        if (resolvedYtMeta && resolvedYtMeta.embeddable) {
          saveCachedYouTubeVideo(
            ytCacheKey,
            resolvedYtMeta,
            resolvedFallbackIds,
            resolvedFallbackVideos
          );
        }

        const resolvedArtwork =
          song.artworkUrl ??
          resolvedYtMeta?.thumbnailUrl ??
          (resolvedVideoId
            ? `https://i.ytimg.com/vi/${resolvedVideoId}/hqdefault.jpg`
            : null);

        const nextSession: LoadedSongSession = {
          song: !startId && song.previewUrl ? earlySong : { ...song, artworkUrl: resolvedArtwork },
          foundLyrics: Boolean(data.foundLyrics),
          synced: Boolean(data.synced),
          lyricsSource: data.lyricsSource ?? "none",
          youtubeVideoId: resolvedVideoId,
          youtubeFallbackIds: resolvedFallbackIds,
          youtubeDurationSec: data.youtubeDurationSec ?? resolvedYtMeta?.durationSec ?? null,
          youtubeVideoMetadata: resolvedYtMeta,
          youtubeFallbackVideos: resolvedFallbackVideos,
          language: data.language ?? null,
          bars: Array.isArray(data.bars) ? data.bars : [],
          rhymeGroups: Array.isArray(data.rhymeGroups) ? data.rhymeGroups : [],
          metrics: data.metrics ?? null,
        };

        const hasLyrics = nextSession.foundLyrics && nextSession.bars.length > 0;
        const hasYt = Boolean(nextSession.youtubeVideoId);
        if (nextSession.youtubeVideoId !== startId) {
          setActiveYtVideoId(nextSession.youtubeVideoId);
          setIsBuffering(hasYt);
        }
        if (!startId && !song.previewUrl) {
          setKaraokeViewMode("lyrics");
          setKaraokeOpen(hasLyrics || hasYt);
        } else if (!hasLyrics && !hasYt && !song.previewUrl) {
          setKaraokeOpen(false);
        }
        setSession(current => current?.loadingLyrics && current.song === earlySong
          ? nextSession
          : startId || song.previewUrl ? current : nextSession);
        if (nextSession.foundLyrics) {
          cacheAnalyzedSong(nextSession);
          setBarOfTheDay(getBarOfTheDay());
        }
        if (nextSession.youtubeDurationSec) {
          setDuration(nextSession.youtubeDurationSec);
        }
      } catch (err) {
        if (signal.aborted) return;
        setSession(current => current?.loadingLyrics ? { ...current, loadingLyrics: false } : current);
        setSearchError(err instanceof Error ? err.message : "Could not load this song.");
      } finally {
        if (!signal.aborted) setLoadingSongTitle(null);
      }
    },
    [
      setActiveYtVideoId,
      setAutoplayBlocked,
      setCurrentTime,
      setDuration,
      setIsBuffering,
      setIsPlaying,
      setKaraokeOpen,
      setKaraokeViewMode,
      setOffsetSec,
      setSession,
      setYtError,
      setYtFailed,
      audioRef,
      savedYtResumeRef,
      ytControllerRef,
    ]
  );

  // Quick-launch helper
  const launchByQuery = React.useCallback(
    async (dropQuery: string, fallbackTitle?: string, fallbackArtist?: string) => {
      pendingSong.current?.abort();
      const request = new AbortController();
      pendingSong.current = request;
      setLoadingSongTitle(
        fallbackTitle ? `${fallbackTitle}${fallbackArtist ? ` — ${fallbackArtist}` : ""}` : dropQuery
      );
      setSearchError("");
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST",
          signal: request.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: dropQuery }),
        });
        const data = await res.json();
        if (request.signal.aborted) return;
        const first: PlayableSongResult | undefined = data.songs?.[0];
        if (first) {
          await openSong(first);
          if (typeof window !== "undefined" && window.location.search) {
            window.history.replaceState(null, "", "/");
          }
        } else if (fallbackTitle) {
          await openSong({
            id: `manual-${Date.now()}`,
            title: fallbackTitle,
            artist: fallbackArtist || "",
            album: null,
            releaseYear: null,
            durationMs: null,
            genre: "Hip-Hop/Rap",
            artworkUrl: null,
            previewUrl: null,
          });
          if (typeof window !== "undefined" && window.location.search) {
            window.history.replaceState(null, "", "/");
          }
        } else {
          setSearchError("No matching track found. Try another title or artist.");
          setLoadingSongTitle(null);
        }
      } catch {
        if (request.signal.aborted) return;
        setSearchError("Could not reach song catalog right now.");
        setLoadingSongTitle(null);
      }
    },
    [openSong]
  );

  const goHome = React.useCallback(() => {
    pendingSong.current?.abort();
    setLoadingSongTitle(null);
    prevInitialQueryRef.current = undefined;
    clearSession();
    setQuery("");
    setSearchResults([]);
    setArtistResults([]);
    setSearchDropdownOpen(false);
    setSearchError("");
    if (typeof window !== "undefined") {
      if (window.location.search) {
        window.history.replaceState(null, "", "/");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [clearSession]);

  // Auto-open track if navigated via `?q=...` — and reset to Home when `?q` clears!
  React.useLayoutEffect(() => {
    const prev = prevInitialQueryRef.current;
    prevInitialQueryRef.current = initialQuery;
    if (!initialQuery) {
      if (prev) {
        pendingSong.current?.abort();
        setLoadingSongTitle(null);
        clearSession();
        setQuery("");
        setSearchResults([]);
        setArtistResults([]);
      }
      return;
    }
    void launchByQuery(initialQuery);
  }, [initialQuery, launchByQuery, clearSession]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (searchResults.length > 0 || artistResults.length > 0) {
      if (!searchDropdownOpen) {
        setSearchDropdownOpen(true);
        return;
      }
      if (searchResults.length > 0) {
        await openSong(searchResults[0]);
        return;
      }
    }
    setSearching(true);
    setSearchError("");
    try {
      const res = await fetch("/api/songs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      const songs: PlayableSongResult[] = Array.isArray(data.songs) ? data.songs : [];
      const artists: ArtistMatchResult[] = Array.isArray(data.artists) ? data.artists : [];
      setSearchResults(songs);
      setArtistResults(artists);
      if (songs.length > 0 || artists.length > 0) {
        setSearchDropdownOpen(true);
      } else {
        setSearchError(`No tracks or artists found for "${q}". Try adding song or artist name.`);
      }
    } catch {
      setSearchError("Song search unavailable right now.");
    } finally {
      setSearching(false);
    }
  };

  // Compute exact vocal start time & whether we are currently in an instrumental intro (no vocals yet!)
  const firstTimedSec = React.useMemo(() => {
    if (!session?.synced) return 0;
    return session.bars.find((b) => b.startTimeSec !== null)?.startTimeSec ?? 0;
  }, [session]);

  const previewOffsetSec = !useFullYouTube && firstTimedSec > 8 ? firstTimedSec - 1.5 : 0;
  const effectiveAudioTime = currentTime + previewOffsetSec + offsetSec;
  const isBeforeVocals = Boolean(
    session?.synced &&
      autoSync &&
      firstTimedSec > 0.6 &&
      effectiveAudioTime < firstTimedSec - 0.08
  );

  const findBarForTime = React.useCallback(
    (sess: LoadedSongSession, timeSec: number, durSec: number): number | null => {
      const bars = sess.bars;
      if (bars.length === 0) return null;
      if (sess.synced) {
        let matched: number | null = null;
        for (const b of bars) {
          if (b.startTimeSec !== null && b.startTimeSec <= timeSec + 0.08) {
            matched = b.barNumber;
          }
        }
        return matched;
      }
      if (durSec > 0) {
        const ratio = Math.min(0.999, Math.max(0, timeSec / durSec));
        return Math.floor(ratio * bars.length) + 1;
      }
      return bars[0].barNumber;
    },
    []
  );

  // 1:1 LRC Lyric Sync Engine — waits through instrumental intros & stays locked to vocals!
  React.useEffect(() => {
    if (!session || !autoSync || session.bars.length === 0) return;
    if (isBuffering) return;
    if (!isPlaying && currentTime <= 0.05) return;
    if (Date.now() < manualTapLockUntilRef.current) return;

    const matchedBarNum = findBarForTime(session, effectiveAudioTime, duration);
    // Still in instrumental intro before first vocal arrives — don't jump ahead!
    if (matchedBarNum === null) return;

    if (matchedBarNum !== activeBarNumber) {
      setActiveBarNumber(matchedBarNum);
    }
  }, [
    currentTime,
    effectiveAudioTime,
    duration,
    isPlaying,
    isBuffering,
    autoSync,
    session,
    activeBarNumber,
    findBarForTime,
  ]);

  // Keep the synced lyric actively centered INSIDE its own scroll box without moving page scroll
  React.useEffect(() => {
    if (!session || !autoSync || !isPlaying || isBeforeVocals) return;
    if (Date.now() < manualScrollPauseUntilRef.current) return;
    scrollActiveBarInBoxOnly(activeBarNumber, "smooth");
  }, [activeBarNumber, autoSync, isPlaying, isBeforeVocals, session, scrollActiveBarInBoxOnly]);

  // Feature 4: Save / unsave a bar to The Vault with neon heart burst
  const handleSaveBarToVault = React.useCallback(
    (bar: SyncedBarItem) => {
      if (!session) return;
      const cacheKey = `${session.song.id}:${bar.barNumber}:${decodeLang}`;
      const decoded =
        barCache[cacheKey] ?? barCache[`${session.song.id}:${bar.barNumber}:Hinglish`];

      const { saved, items } = toggleVaultBar({
        songId: session.song.id,
        songTitle: session.song.title,
        artist: session.song.artist,
        artworkUrl: session.song.artworkUrl,
        barNumber: bar.barNumber,
        barText: bar.text,
        meaning: decoded?.literalMeaning,
        deeperMeaning: decoded?.deeperMeaning,
        vibeTag: decoded?.vibeTag,
        wordplayType: decoded?.wordplay?.[0]?.category,
        rhymeDensity: session.metrics?.rhymeDensity,
      });

      setVaultKeys(new Set(items.map((v) => `${v.songId}:${v.barNumber}`)));
      if (saved) {
        setHeartBurstBar(bar.barNumber);
        setTimeout(() => setHeartBurstBar((c) => (c === bar.barNumber ? null : c)), 700);
        showToast(`Saved Bar ${padBarNumber(bar.barNumber)} to Vault`);
      } else {
        showToast(`Removed Bar ${padBarNumber(bar.barNumber)} from Vault`);
      }
    },
    [session, decodeLang, barCache, showToast]
  );

  // Feature 1: Open 1080x1920 Bar Card Studio for a specific bar
  const openBarCardForBar = React.useCallback(
    (bar: SyncedBarItem) => {
      if (!session) return;
      const decoded =
        barCache[`${session.song.id}:${bar.barNumber}:${decodeLang}`] ??
        barCache[`${session.song.id}:${bar.barNumber}:Hinglish`];

      setBarCardPayload({
        barNumber: bar.barNumber,
        barText: bar.text,
        meaningOneLine:
          decoded?.literalMeaning ??
          `${bar.syllableCount} syllables · ${bar.rhymeConnections.length} phonetic rhyme links — decoded on MUSIROC.`,
        songTitle: session.song.title,
        artist: session.song.artist,
        artworkUrl: session.song.artworkUrl,
        vibeTag: decoded?.vibeTag ?? "MUSIROC",
      });
    },
    [session, decodeLang, barCache]
  );

  // Feature 5: Slang & Reference Pop-up lookup (checks local cache first, AI only once!)
  const handleTapSlang = React.useCallback(
    async (term: string, contextBar: string) => {
      setActiveSlangTerm(term);
      setSlangError("");
      const local = lookupLocalSlang(term);
      if (local) {
        setActiveSlangEntry(local);
        setSlangLoading(false);
        return;
      }

      setActiveSlangEntry(null);
      setSlangLoading(true);
      try {
        const res = await fetch("/api/slang/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            term,
            contextBar,
            artist: session?.song.artist ?? "",
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not look up term.");
        const entry = data as SlangDictionaryEntry;
        const updatedDict = saveSlangEntry(entry);
        setSlangSet(new Set(updatedDict.map((d) => d.normalized)));
        setActiveSlangEntry(entry);
      } catch (err) {
        setSlangError(err instanceof Error ? err.message : "Lookup unavailable.");
      } finally {
        setSlangLoading(false);
      }
    },
    [session?.song.artist]
  );

  const activeBar =
    session?.bars.find((b) => b.barNumber === activeBarNumber) ?? session?.bars[0] ?? null;

  // Feature 11: Full Keyboard Shortcuts
  // Space = play/pause, J/K = next/prev bar, L = save bar, F = karaoke, S = share card, [/] = offset
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((p) => !p);
        return;
      }
      if (!session) return;

      const lower = e.key.toLowerCase();
      if (e.code === "Space" && (useFullYouTube || session.song.previewUrl)) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === "ArrowDown" || lower === "j") {
        e.preventDefault();
        setAutoSync(false);
        setActiveBarNumber((prev) => Math.min(session.bars.length, prev + 1));
      } else if (e.key === "ArrowUp" || lower === "k") {
        e.preventDefault();
        setAutoSync(false);
        setActiveBarNumber((prev) => Math.max(1, prev - 1));
      } else if (lower === "f" && (session.foundLyrics || hasYouTubeVideo)) {
        e.preventDefault();
        setKaraokeOpen((p) => !p);
      } else if (lower === "l" && activeBar) {
        e.preventDefault();
        handleSaveBarToVault(activeBar);
      } else if (lower === "s" && activeBar && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openBarCardForBar(activeBar);
      } else if (e.key === "[") {
        e.preventDefault();
        adjustOffset(-0.5);
      } else if (e.key === "]") {
        e.preventDefault();
        adjustOffset(0.5);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    session,
    togglePlayPause,
    useFullYouTube,
    hasYouTubeVideo,
    setKaraokeOpen,
    activeBar,
    handleSaveBarToVault,
    openBarCardForBar,
    adjustOffset,
  ]);

  // Unified lyric interaction: Tap = Select/Decode, Double-Tap = Save to Vault, Long-Press = Bar Card!
  const handleLyricPointerDown = (bar: SyncedBarItem) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      openBarCardForBar(bar);
    }, 480);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const toggleAutoSync = React.useCallback(() => {
    if (!session) return;
    const next = !autoSync;
    setAutoSync(next);
    if (next) {
      manualTapLockUntilRef.current = 0;
      const matched = findBarForTime(session, effectiveAudioTime, duration);
      if (matched !== null) {
        manualScrollPauseUntilRef.current = 0;
        setActiveBarNumber(matched);
        setTimeout(() => {
          scrollActiveBarInBoxOnly(matched, "smooth");
        }, 40);
      }
      showToast("Lyric Sync ON — locked to song");
    } else {
      showToast("Lyric Sync OFF — tap any bar to jump song");
    }
  }, [
    autoSync,
    session,
    findBarForTime,
    effectiveAudioTime,
    duration,
    showToast,
    scrollActiveBarInBoxOnly,
  ]);

  const jumpToBar = React.useCallback(
    (bar: SyncedBarItem, shouldDecode = true) => {
      if (!session) return;
      manualTapLockUntilRef.current = Date.now() + 750;
      setActiveBarNumber(bar.barNumber);

      // Always seek the song to that lyric's exact duration (works both playing & paused, Sync ON or OFF!)
      const hasAudio = Boolean(useFullYouTube || session.song.previewUrl);
      if (hasAudio) {
        let targetSec: number | null = null;
        if (bar.startTimeSec !== null) {
          targetSec = Math.max(0, bar.startTimeSec - previewOffsetSec - offsetSec);
        } else if (duration > 0 && session.bars.length > 0) {
          targetSec = Math.max(0, (bar.index / session.bars.length) * duration);
        }
        if (targetSec !== null) {
          seekToSeconds(targetSec);
          showToast(`Synced to ${formatSeconds(targetSec)} · Bar ${padBarNumber(bar.barNumber)}`);
        }
      }

      if (shouldDecode) {
        void decodeBar(session, bar.barNumber, decodeLang);
      }
    },
    [
      session,
      useFullYouTube,
      previewOffsetSec,
      offsetSec,
      duration,
      seekToSeconds,
      showToast,
      decodeBar,
      decodeLang,
    ]
  );

  const handleLyricClick = (bar: SyncedBarItem) => {
    cancelLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    const now = Date.now();
    if (
      lastTapRef.current &&
      lastTapRef.current.barNumber === bar.barNumber &&
      now - lastTapRef.current.time < 320
    ) {
      // Double-tap -> Save to Vault with neon heart burst!
      lastTapRef.current = null;
      handleSaveBarToVault(bar);
      return;
    }

    lastTapRef.current = { barNumber: bar.barNumber, time: now };
    jumpToBar(bar, true);
  };

  const handleOpenCustomPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLyrics.trim()) return;
    setPasteModalOpen(false);
    await openSong(
      {
        id: `custom-${Date.now()}`,
        title: customTitle.trim() || "Custom Verse",
        artist: customArtist.trim() || "Your Bars",
        album: null,
        releaseYear: null,
        durationMs: null,
        genre: "Custom",
        artworkUrl: null,
        previewUrl: null,
      },
      customLyrics
    );
  };

  const activeCacheKey =
    session && activeBar ? `${session.song.id}:${activeBar.barNumber}:${decodeLang}` : "";
  const activeBreakdown = activeCacheKey ? barCache[activeCacheKey] : undefined;
  const isDecodingCurrent = activeCacheKey !== "" && decodingBarKey === activeCacheKey;
  const isCurrentBarSaved =
    session && activeBar ? vaultKeys.has(`${session.song.id}:${activeBar.barNumber}`) : false;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const songInfoPanelContent = session ? (
    <div key={`tab-info-${session.song.id}`} className="space-y-3 animate-fade-in">
      {songInfoLoading ? (
        <div className="space-y-2.5 py-1">
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#FF8AC2]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Fetching song details &amp; background…
          </div>
          <div className="h-16 rounded-2xl shimmer-bar" />
          <div className="h-24 rounded-2xl shimmer-bar" />
        </div>
      ) : songInfoError ? (
        <div className="rounded-2xl bg-[#FF2E93]/10 border border-[#FF2E93]/35 p-3.5 text-xs text-[#FF8AC2] space-y-2">
          <p>{songInfoError}</p>
          <button
            type="button"
            onClick={() => void fetchSongInfo(session)}
            className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 font-mono text-[11px] text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        (() => {
          const info = songInfo;
          const artistsList =
            info?.artists && info.artists.length > 0
              ? info.artists
              : [session.song.artist].filter(Boolean);
          const album = info?.album ?? session.song.album;
          const releaseYear = info?.releaseYear ?? session.song.releaseYear;
          const genre = info?.genre ?? session.song.genre;
          const durSec =
            info?.durationSec ??
            session.youtubeDurationSec ??
            (session.song.durationMs ? Math.round(session.song.durationMs / 1000) : null);
          const watchUrl = info?.watchUrl ?? activeVideoMetadata?.watchUrl ?? null;
          const channelName = info?.youtubeChannel ?? activeVideoMetadata?.channelName ?? null;
          const description =
            info?.youtubeDescription ?? (activeVideoMetadata?.description?.trim() || null);
          const credits = info?.credits ?? [];
          const links = info?.streamingLinks ?? [];

          return (
            <>
              {/* Singer, Album & Release Meta */}
              <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8AC2]">
                      Track &amp; Singer
                    </div>
                    <div className="text-base font-extrabold text-white leading-snug">
                      {session.song.title}
                    </div>
                  </div>
                  {genre && (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] text-[#E8E4F8] shrink-0">
                      {genre}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {artistsList.map((a) => (
                    <Link
                      key={a}
                      href={`/artists?artist=${encodeURIComponent(a)}`}
                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] hover:bg-[#00F0FF]/20 border border-white/12 hover:border-[#00F0FF]/50 px-2.5 py-0.5 text-xs font-semibold text-[#F7F6FF] hover:text-[#00F0FF] transition-colors"
                    >
                      <Mic2 className="h-3 w-3 text-[#00F0FF]" />
                      {a}
                    </Link>
                  ))}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] text-[#B4ADC9]">
                  {album && (
                    <span>
                      Album: <strong className="text-white/90 font-medium">{album}</strong>
                    </span>
                  )}
                  {releaseYear && (
                    <span>
                      Year: <strong className="text-white/90 font-medium">{releaseYear}</strong>
                    </span>
                  )}
                  {durSec && (
                    <span>
                      Length:{" "}
                      <strong className="text-white/90 font-medium">{formatSeconds(durSec)}</strong>
                    </span>
                  )}
                  {channelName && (
                    <span>
                      Channel: <strong className="text-white/90 font-medium">{channelName}</strong>
                    </span>
                  )}
                  {info?.publishedDate && (
                    <span>
                      Uploaded:{" "}
                      <strong className="text-white/90 font-medium">{info.publishedDate}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* About the Song */}
              <div className="rounded-2xl bg-gradient-to-br from-[#FF2E93]/10 to-[#A855F7]/10 border border-[#FF2E93]/30 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8AC2]">
                    About This Song
                  </span>
                  {info?.aboutSourceLabel &&
                    (info.aboutSourceUrl ? (
                      <a
                        href={info.aboutSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-[#7CF7FF] hover:underline"
                      >
                        {info.aboutSourceLabel}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : (
                      <span className="font-mono text-[10px] text-[#B4ADC9]">
                        {info.aboutSourceLabel}
                      </span>
                    ))}
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#F7F6FF]">
                  {info?.aboutSummary ||
                    "No published background summary was found for this track yet."}
                </p>
              </div>

              {/* Credits extracted from YouTube description */}
              {credits.length > 0 && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8B4FE]">
                    Credits &amp; Production
                  </div>
                  <ul className="space-y-1 text-xs text-[#D6D0E8]">
                    {credits.map((line, i) => (
                      <li key={i} className="leading-snug break-words">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Full YouTube Video Description (when distinct from Wikipedia/AI summary) */}
              {description && info?.aboutSource !== "youtube" && (
                <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    YouTube Description
                  </div>
                  <p className="text-xs leading-relaxed text-[#D6D0E8] whitespace-pre-line break-words max-h-40 overflow-y-auto pr-1">
                    {description}
                  </p>
                </div>
              )}

              {/* Links */}
              {(watchUrl || links.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {watchUrl && (
                    <a
                      href={watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#06040D]"
                      style={{
                        backgroundColor: palette.primary,
                        borderColor: palette.primary,
                      }}
                    >
                      Watch on YouTube
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 px-2.5 py-1 font-mono text-[10.5px] text-white transition-colors"
                    >
                      {link.label}
                      <ExternalLink className="h-3 w-3 opacity-75" />
                    </a>
                  ))}
                </div>
              )}
            </>
          );
        })()
      )}
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "relative min-h-screen overflow-x-clip",
        session
          ? "text-[#F7F6FF] lg:h-[100dvh] lg:overflow-hidden lg:pb-0 pb-24"
          : "bg-[#F0F2F7] text-[#0D0F16]"
      )}
    >
      {/* FUNKY DYNAMIC MUSIC-VIBE BACKGROUND (Active Song Studio only) */}
      {session && (
        <VibeBackdrop
          palette={palette}
          artworkUrl={session?.song.artworkUrl}
          isPlaying={isPlaying}
          energyLevel={
            session?.metrics ? Math.min(1, session.metrics.rhymeDensity / 70) : 0.45
          }
        />
      )}

      {/* MINIMAL FLOATING TOP DOCK (Active Song Studio only; landing renders its own header) */}
      {session && (
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3 pb-1.5 sm:pb-2">
        <div className="max-w-[1320px] mx-auto rounded-full liquid-glass px-2.5 sm:px-5 h-13 sm:h-14 flex items-center justify-between gap-2 sm:gap-3">
          <Link
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goHome();
            }}
            className="cursor-pointer focus:outline-none shrink-0"
            aria-label="MUSIROC Home"
          >
            <span className="sm:hidden inline-flex">
              <MusirocLogo compact animated={isPlaying} />
            </span>
            <span className="hidden sm:inline-flex">
              <MusirocLogo animated={isPlaying} />
            </span>
          </Link>

          {session && (
            <div ref={searchContainerRef} className="relative flex-1 min-w-0 max-w-md mx-auto">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3 pointer-events-none z-10" />
                <input
                  type="text"
                  value={query}
                  onFocus={() =>
                    (searchResults.length > 0 || artistResults.length > 0) &&
                    setSearchDropdownOpen(true)
                  }
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Switch song or artist..."
                  aria-label="Search another song or artist"
                  className="w-full h-9 rounded-full bg-white/[0.06] border border-white/12 pl-9 pr-8 text-xs sm:text-sm text-[#F7F6FF] placeholder:text-[#8E87A8] focus:border-[var(--vibe-1,#C8FF00)] focus:outline-none transition-colors"
                />
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 text-[#C8FF00] animate-spin absolute right-3" />
                ) : (
                  query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setSearchResults([]);
                        setArtistResults([]);
                      }}
                      className="absolute right-2.5 text-[#766F8E] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )
                )}
              </form>

              {searchDropdownOpen && (searchResults.length > 0 || artistResults.length > 0) && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl liquid-glass p-2 z-50 max-h-96 overflow-y-auto animate-fade-in">
                  {artistResults.length > 0 && (
                    <div className="px-2 pt-1 pb-2 mb-1.5 border-b border-white/10">
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#00F0FF] mb-1.5">
                        Artists
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {artistResults.map((a) => (
                          <Link
                            key={a.id}
                            href={`/artists?artist=${encodeURIComponent(a.name)}`}
                            onClick={() => setSearchDropdownOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-[#00F0FF]/20 border border-white/12 hover:border-[#00F0FF]/50 px-2.5 py-1 text-xs font-bold text-[#F7F6FF] hover:text-[#00F0FF] transition-colors"
                          >
                            <Mic2 className="h-3 w-3 text-[#00F0FF]" />
                            {a.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {searchResults.map((song) => (
                    <div key={song.id} className="flex min-w-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void openSong(song)}
                        className="min-w-0 flex-1 flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.08] transition-colors text-left cursor-pointer"
                      >
                        {song.artworkUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={song.artworkUrl}
                            alt={song.title}
                            className="h-10 w-10 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                            <Disc3 className="h-5 w-5 text-[#C8FF00]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-[#F7F6FF] truncate">
                              {song.title}
                            </span>
                            {song.hasSyncedLyrics && (
                              <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-1.5 py-0.2 font-mono text-[8px] font-bold uppercase text-[#00F0FF] shrink-0">
                                Synced
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#B4ADC9] truncate">{song.artist}</div>
                        </div>
                        <span className="h-7 w-7 rounded-full bg-[#C8FF00] text-[#06040D] inline-flex items-center justify-center shrink-0">
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        </span>
                      </button>
                      <SongMenu song={song} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            aria-label="Paste Bars"
            className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3.5 rounded-full border border-white/14 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-[#F7F6FF] transition-all cursor-pointer shrink-0 active:scale-95"
          >
            <PenLine className="h-3.5 w-3.5" style={{ color: palette.primary }} />
            <span className="hidden sm:inline">Paste Bars</span>
          </button>
        </div>
      </header>
      )}

      {/* SKELETON LOADING OVERLAY WHEN SWITCHING TRACKS (No blank screen!) */}
      {loadingSongTitle && (
        <div role="status" className="fixed inset-0 z-[60] bg-[#06040D] text-white flex flex-col items-center justify-center gap-5 px-6 text-center">
          <div className="h-16 w-16 rounded-full bg-[#C8FF00]/15 border border-[#C8FF00]/50 flex items-center justify-center acid-shadow">
            <Disc3 className="h-8 w-8 text-[#C8FF00] vinyl-spin" />
          </div>
          <div className="space-y-2 w-full max-w-sm">
            <div className="font-mono text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.16em] text-[#C8FF00]">
              Loading song
            </div>
            <div className="font-[family-name:var(--font-display)] text-sm sm:text-base font-bold leading-snug text-white line-clamp-2">
              {loadingSongTitle}
            </div>
            <div className="h-2.5 w-full rounded-full shimmer-bar mt-3" />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STATE 1: LUSION-INSPIRED ANIMATED MUSIROC LANDING PAGE              */}
      {/* =================================================================== */}
      {!session && !loadingSongTitle && (
        <MusirocLanding
          query={query}
          setQuery={setQuery}
          searching={searching}
          searchError={searchError}
          searchResults={searchResults}
          artistResults={artistResults}
          searchDropdownOpen={searchDropdownOpen}
          setSearchDropdownOpen={setSearchDropdownOpen}
          handleSearchSubmit={handleSearchSubmit}
          openSong={openSong}
          launchByQuery={launchByQuery}
          barOfTheDay={barOfTheDay}
          hotDrops={HOT_DROPS}
          onOpenPasteModal={() => setPasteModalOpen(true)}
          onGoHome={goHome}
        />
      )}

      {/* =================================================================== */}
      {/* STATE 2: ACTIVE SONG STAGE (SWIPE DOWN = KARAOKE · GESTURE POWERED!) */}
      {/* =================================================================== */}
      {session && (
        <main className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6 pt-1 pb-12 lg:pb-[74px] space-y-4 lg:space-y-3 lg:h-[calc(100dvh-76px)] lg:flex lg:flex-col lg:min-h-0 animate-fade-in">
          {/* FLOATING AUTO-THEMED NOW-PLAYING BAR (Swipe down for Karaoke!) */}
          <section
            onTouchStart={(e) => {
              playerSwipeStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const startY = playerSwipeStartYRef.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              if (
                startY !== null &&
                endY !== null &&
                endY - startY > 45 &&
                (session.foundLyrics || hasYouTubeVideo)
              ) {
                setKaraokeOpen(true);
              }
              playerSwipeStartYRef.current = null;
            }}
            className="rounded-3xl liquid-glass p-3 sm:p-3.5 shrink-0 transition-colors duration-500"
            style={{ borderColor: `${palette.primary}38` }}
          >
            {/* Subtle swipe-down Karaoke / Video pull handle (gesture affordance, zero clutter) */}
            {(session.foundLyrics || hasYouTubeVideo) && (
              <button
                type="button"
                onClick={() => setKaraokeOpen(true)}
                onPointerDown={(e) => {
                  playerSwipeStartYRef.current = e.clientY;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors
                  }
                }}
                onPointerUp={(e) => {
                  const startY = playerSwipeStartYRef.current;
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors
                  }
                  if (startY !== null && e.clientY - startY > 28) {
                    setKaraokeOpen(true);
                  }
                  playerSwipeStartYRef.current = null;
                }}
                title={
                  session.foundLyrics
                    ? "Swipe down or press F for Fullscreen Karaoke"
                    : "Swipe down or press F for Fullscreen Video"
                }
                className="mx-auto mb-1.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-white/45 hover:text-white/85 transition-colors cursor-pointer touch-none"
              >
                <ChevronDown className="h-3 w-3 shrink-0" />
                Swipe down or press F for {session.foundLyrics ? "Karaoke" : "Video"} · {palette.vibeName}
              </button>
            )}

            <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 lg:gap-5">
              {/* Compliant Official Full-Song YouTube Player Slot (fits cleanly inside desktop viewport) */}
              {useFullYouTube && session.youtubeVideoId ? (
                <div
                  ref={studioPlayerSlotRef}
                  className="relative w-full sm:w-[356px] lg:w-auto h-[200px] lg:h-[clamp(200px,24vh,236px)] aspect-video min-h-[200px] min-w-[200px] max-w-full rounded-2xl overflow-hidden border bg-black shrink-0 shadow-xl"
                  style={{ borderColor: `${palette.primary}38` }}
                  aria-label="YouTube music video player container"
                />
              ) : ytError ? (
                <div
                  className="relative w-full sm:w-[356px] lg:w-auto h-[200px] lg:h-[clamp(200px,24vh,236px)] aspect-video min-h-[200px] min-w-[200px] max-w-full rounded-2xl overflow-hidden border shrink-0 shadow-xl"
                  style={{ borderColor: `${palette.primary}38` }}
                >
                  <YouTubeWatchFallback
                    title={activeVideoMetadata?.title || session.song.title}
                    channelName={activeVideoMetadata?.channelName || session.song.artist}
                    thumbnailUrl={activeVideoMetadata?.thumbnailUrl || session.song.artworkUrl}
                    watchUrl={ytError.watchUrl}
                    message={ytError.message}
                    accentColor={palette.primary}
                  />
                </div>
              ) : null}

              <div className="flex-1 min-w-0 flex flex-col justify-center gap-2.5">
                <div className="flex items-center gap-3.5 min-w-0">
                  {!useFullYouTube && !ytError && (
                    <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden border border-white/15 bg-white/10 shrink-0 shadow-xl">
                      {session.song.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={session.song.artworkUrl}
                          alt={session.song.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#FF2E93]/30 to-[#A855F7]/30">
                          <Disc3 className={cn("h-8 w-8 text-[#C8FF00]", isPlaying && "vinyl-spin")} />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-[28px] font-extrabold text-white tracking-tight truncate">
                        {session.song.title}
                      </h1>
                      <button
                        type="button"
                        onClick={toggleLikeCurrentSong}
                        aria-pressed={isCurrentSongLiked}
                        aria-label={isCurrentSongLiked ? "Unlike song" : "Like song and save to Vault"}
                        title={isCurrentSongLiked ? "Liked in Vault — click to remove" : "Like song (save to Vault)"}
                        className={cn(
                          "h-8 w-8 sm:h-9 sm:w-9 rounded-full border inline-flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90",
                          isCurrentSongLiked
                            ? "bg-[#FF2E93]/25 border-[#FF2E93] text-[#FF2E93] shadow-[0_0_16px_rgba(255,46,147,0.35)]"
                            : "bg-white/[0.06] border-white/14 text-[#B4ADC9] hover:text-[#FF2E93] hover:border-[#FF2E93]/50"
                        )}
                      >
                        <Heart
                          className={cn("h-4 w-4", isCurrentSongLiked && "fill-current")}
                        />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#B4ADC9]">
                      <Link
                        href={`/artists?artist=${encodeURIComponent(
                          session.song.artist.split(/[,&×]|feat\.?|ft\.?/i)[0]?.trim() ||
                            session.song.artist
                        )}`}
                        className="font-semibold text-[#E8E4F8] hover:text-[#C8FF00] transition-colors truncate"
                        title="Open Artist Intelligence Profile"
                      >
                        {session.song.artist}
                      </Link>
                      {useFullYouTube && (
                        <span
                          className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider border"
                          style={{
                            backgroundColor: `${palette.secondary}28`,
                            borderColor: `${palette.secondary}66`,
                            color: "#FFF",
                          }}
                        >
                          Full Song
                        </span>
                      )}
                      {session.metrics && (
                        <span className="font-mono text-[11px]" style={{ color: palette.primary }}>
                          {session.metrics.rhymeDensity}% density
                        </span>
                      )}
                      {session.synced && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white/80">
                          Synced LRC
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* PLAY / PAUSE + AUTO-THEMED PROGRESS BAR + 3-WAY PILL (DECODE | RHYMES | FLOW) */}
                <div className="flex flex-wrap items-center gap-3">
                {useFullYouTube || session.song.previewUrl ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto sm:flex-initial min-w-0">
                    {/* Mobile Row 1: Play/Pause + full-width seek bar (desktop unwraps cleanly via sm:contents) */}
                    <div className="flex items-center gap-3 w-full sm:contents">
                      <button
                        type="button"
                        onClick={togglePlayPause}
                        aria-label={isPlaying ? "Pause song" : "Play song"}
                        className="h-11 sm:h-12 px-4 sm:px-5 rounded-full text-[#06040D] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shrink-0"
                        style={{
                          backgroundColor: palette.primary,
                          boxShadow: `0 0 28px ${palette.primary}55`,
                        }}
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-4 w-4 fill-current" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 fill-current ml-0.5" />
                            Play
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-0 sm:w-36 md:w-44 space-y-1">
                        <div
                          onClick={(e) => {
                            if (!duration) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const ratio = Math.max(
                              0,
                              Math.min(1, (e.clientX - rect.left) / rect.width)
                            );
                            seekToSeconds(ratio * duration);
                          }}
                          className="h-2 rounded-full bg-white/15 overflow-hidden cursor-pointer"
                          role="slider"
                          aria-label="Full song audio progress"
                          aria-valuemin={0}
                          aria-valuemax={Math.round(duration)}
                          aria-valuenow={Math.round(currentTime)}
                          tabIndex={0}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-150"
                            style={{
                              width: `${progressPct}%`,
                              background: `linear-gradient(90deg, ${palette.primary}, ${palette.accent}, ${palette.secondary})`,
                            }}
                          />
                        </div>
                        <div className="flex justify-between font-mono text-[10px] text-[#B4ADC9] tabular-nums">
                          <span>{formatSeconds(currentTime)}</span>
                          <span>{formatSeconds(duration || session.youtubeDurationSec || 30)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Mobile Row 2: Next + Auto + Volume + Sync ON (desktop unwraps cleanly via sm:contents) */}
                    <div className="flex items-center gap-2 flex-wrap w-full sm:contents">
                      <button
                        type="button"
                        onClick={() => void playNextRelated()}
                        disabled={isLoadingNext}
                        title="Play best related next song"
                        aria-label="Play next related song"
                        className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] text-[#F7F6FF] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-60"
                      >
                        {isLoadingNext ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#C8FF00]" />
                        ) : (
                          <SkipForward className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={toggleAutoplay}
                        title={
                          autoplayEnabled
                            ? "Autoplay related songs is ON — click to turn off"
                            : "Autoplay related songs is OFF — click to turn on"
                        }
                        aria-pressed={autoplayEnabled}
                        aria-label="Toggle autoplay related songs"
                        className={cn(
                          "h-9 sm:h-10 px-2.5 sm:px-3 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0",
                          autoplayEnabled
                            ? "bg-white/[0.09] border-white/25 text-white"
                            : "bg-white/[0.03] border-white/10 text-[#766F8E] hover:text-white"
                        )}
                        style={
                          autoplayEnabled
                            ? { borderColor: `${palette.primary}85`, color: palette.primary }
                            : undefined
                        }
                      >
                        <ListVideo className="h-3.5 w-3.5 shrink-0" />
                        <span>Auto</span>
                      </button>

                      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2 h-9 sm:h-10 shrink-0">
                        <button
                          type="button"
                          onClick={() => setIsMuted((m) => !m)}
                          aria-label={isMuted ? "Unmute" : "Mute"}
                          className="h-7 w-7 rounded-full hover:bg-white/[0.12] inline-flex items-center justify-center text-[#F7F6FF] cursor-pointer shrink-0"
                        >
                          {isMuted || volume === 0 ? (
                            <VolumeX className="h-4 w-4" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={isMuted ? 0 : volume}
                          onChange={(e) => handleChangeVolume(Number(e.target.value))}
                          aria-label="Volume"
                          className="hidden sm:block w-16 h-1 cursor-pointer accent-[#C8FF00]"
                          style={{ accentColor: palette.primary }}
                        />
                      </div>

                      {session.foundLyrics && (
                        <button
                          type="button"
                          onClick={toggleAutoSync}
                          aria-pressed={autoSync}
                          title={
                            autoSync
                              ? "Sync ON: lyrics follow the song. Click to turn Sync OFF."
                              : "Sync OFF: tap to lock lyrics back to the playing song."
                          }
                          className={cn(
                            "h-9 sm:h-10 px-3 sm:px-3.5 rounded-full border font-mono text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 active:scale-95 ml-auto sm:ml-0",
                            autoSync
                              ? "text-[#06040D] border-transparent"
                              : "border-white/15 bg-white/[0.06] text-[#B4ADC9] hover:text-white hover:bg-white/[0.12]"
                          )}
                          style={
                            autoSync
                              ? {
                                  backgroundColor: palette.accent,
                                  boxShadow: `0 0 20px ${palette.accent}55`,
                                }
                              : undefined
                          }
                        >
                          <Radio className={cn("h-3.5 w-3.5", autoSync && isPlaying && "animate-pulse")} />
                          <span>{autoSync ? "Sync ON" : "Sync OFF"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <span className="font-mono text-[11px] text-[#B4ADC9] px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/10">
                    Lyrics-only session
                  </span>
                )}

                {/* Existing Segmented Pill cleanly hosts Decode | Rhymes | Flow (Feature 8 — no new button clutter!) */}
                {session.foundLyrics && (
                  <div className="inline-flex rounded-full bg-black/40 border border-white/12 p-1 shrink-0">
                    {(
                      [
                        { id: "decode", label: "Decode" },
                        { id: "rhymes", label: `Rhymes` },
                        { id: "flow", label: "Flow" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setStageMode(m.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                          stageMode === m.id
                            ? "text-[#06040D]"
                            : "text-[#B4ADC9] hover:text-white"
                        )}
                        style={
                          stageMode === m.id
                            ? {
                                backgroundColor:
                                  m.id === "decode"
                                    ? palette.secondary
                                    : m.id === "rhymes"
                                    ? palette.accent
                                    : palette.primary,
                                color: m.id === "decode" ? "#FFFFFF" : "#06040D",
                              }
                            : undefined
                        }
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
                </div>
              </div>
            </div>

            {autoplayBlocked && !isPlaying && !isBuffering && (useFullYouTube || session.song.previewUrl) && (
              <p className="mt-2.5 font-mono text-[11px]" style={{ color: palette.primary }}>
                Browser paused autoplay — tap Play above to start synced track audio.
              </p>
            )}
          </section>

          {/* FALLBACK IF NO PUBLIC LYRICS: SONG INFO + PASTE LYRICS SIDE-BY-SIDE */}
          {!session.foundLyrics ? (
            <section className="grid grid-cols-1 md:grid-cols-12 gap-3.5 lg:gap-4 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
              <div className="md:col-span-7 rounded-3xl liquid-glass overflow-hidden lg:h-full lg:flex lg:flex-col lg:min-h-0">
                <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-2 shrink-0">
                  <span className="rounded-full bg-[#FF2E93] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                    Song Info
                  </span>
                  <span className="font-mono text-[10px] text-[#B4ADC9] uppercase tracking-wider">
                    Details &amp; Description
                  </span>
                </div>
                <div className="p-3.5 sm:p-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                  {songInfoPanelContent}
                </div>
              </div>

              <div className="md:col-span-5 rounded-3xl liquid-glass p-4 sm:p-5 flex flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-y-auto">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold text-white leading-snug">
                      No public lyrics indexed yet.
                    </h2>
                    <p className="mt-1 text-xs text-[#B4ADC9] leading-relaxed">
                      Full song plays above — paste the lyrics once to save &amp; unlock sync next time!
                    </p>
                  </div>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      `${session.song.title} ${session.song.artist} lyrics`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-[#00F0FF]/15 hover:bg-[#00F0FF] text-[#7CF7FF] hover:text-[#06040D] border border-[#00F0FF]/50 px-3 py-1 font-mono text-[11px] font-extrabold transition-colors shrink-0"
                  >
                    Find Lyrics ↗
                  </a>
                </div>
                <textarea
                  value={fallbackLyrics}
                  onChange={(e) => setFallbackLyrics(e.target.value)}
                  rows={5}
                  placeholder="Paste the lyrics for this song here (saved automatically for future plays)..."
                  className="w-full lg:flex-1 lg:min-h-[110px] rounded-2xl bg-black/45 border border-white/15 p-3.5 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none resize-none"
                />
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!fallbackLyrics.trim()}
                    onClick={() => void openSong(session.song, fallbackLyrics)}
                    className="h-10 px-5 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-40"
                  >
                    Load Lyrics &amp; Decode
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const clip = await navigator.clipboard.readText();
                        if (clip.trim()) {
                          setFallbackLyrics(clip);
                          showToast("Pasted lyrics from clipboard");
                        }
                      } catch {
                        showToast("Press Ctrl+V inside the box to paste");
                      }
                    }}
                    className="h-10 px-3.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-[#E8E4F8] cursor-pointer"
                  >
                    Paste from Clipboard
                  </button>
                </div>
              </div>
            </section>
          ) : stageMode === "decode" ? (
            /* ============================================================= */
            /* SPLIT STAGE: LEFT = BREAKDOWN + LANG SWITCH + FLOW STRIP      */
            /*              RIGHT = LIVE SYNCED LYRICS + GESTURES + SLANG    */
            /* ============================================================= */
            <section className="grid grid-cols-1 md:grid-cols-12 gap-3.5 lg:gap-4 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
              {/* LEFT PANE: STICKY BAR BREAKDOWN CARD */}
              <div className="md:col-span-7 md:sticky md:top-20 lg:static order-2 md:order-1 lg:h-full lg:min-h-0 flex flex-col">
                {activeBar && (
                  <div
                    className="rounded-3xl liquid-glass overflow-hidden animate-fade-in lg:h-full lg:flex lg:flex-col lg:min-h-0"
                  >
                    {/* Header: stacked cleanly on mobile, single row on sm+ desktop */}
                    <div className="px-3.5 sm:px-5 py-2.5 border-b border-white/10 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                        <div
                          className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center rounded-full bg-black/45 border border-white/10 p-0.5 shrink-0"
                          role="tablist"
                          aria-label="Bar detail section"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={detailTab === "info"}
                            onClick={() => setDetailTab("info")}
                            className={cn(
                              "px-1.5 sm:px-2.5 py-1.5 sm:py-1 rounded-full font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap text-center",
                              detailTab === "info"
                                ? "bg-[#FF2E93] text-white"
                                : "text-[#B4ADC9] hover:text-white"
                            )}
                          >
                            Song Info
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={detailTab === "breakdown"}
                            onClick={() => setDetailTab("breakdown")}
                            className={cn(
                              "px-1.5 sm:px-2.5 py-1.5 sm:py-1 rounded-full font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap text-center",
                              detailTab === "breakdown"
                                ? "text-[#06040D]"
                                : "text-[#B4ADC9] hover:text-white"
                            )}
                            style={
                              detailTab === "breakdown"
                                ? { backgroundColor: palette.primary }
                                : undefined
                            }
                          >
                            AI Decode
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={detailTab === "flow"}
                            onClick={() => setDetailTab("flow")}
                            className={cn(
                              "px-1.5 sm:px-2.5 py-1.5 sm:py-1 rounded-full font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap text-center",
                              detailTab === "flow"
                                ? "bg-[#00F0FF] text-[#06040D]"
                                : "text-[#B4ADC9] hover:text-white"
                            )}
                          >
                            Flow Map
                          </button>
                        </div>
                        {activeBreakdown?.vibeTag && detailTab === "breakdown" && (
                          <span className="hidden lg:inline-flex rounded-full bg-[#FF2E93]/20 border border-[#FF2E93]/50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF8AC2] truncate">
                            {activeBreakdown.vibeTag}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#06040D] shrink-0 sm:mr-0.5"
                          style={{ backgroundColor: palette.primary }}
                        >
                          BAR {padBarNumber(activeBar.barNumber)}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSaveBarToVault(activeBar)}
                          title="Save to Vault (L or double-tap bar)"
                          aria-label="Save bar to Vault"
                          className={cn(
                            "h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors",
                            isCurrentBarSaved
                              ? "bg-[#FF2E93]/25 text-[#FF2E93]"
                              : "bg-white/[0.06] hover:bg-white/[0.14] text-[#B4ADC9] hover:text-white"
                          )}
                        >
                          <Heart className={cn("h-3.5 w-3.5", isCurrentBarSaved && "fill-current")} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openBarCardForBar(activeBar)}
                          title="Create 1080×1920 Bar Card (S or long-press bar)"
                          aria-label="Share Bar Card"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-[#B4ADC9] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={activeBar.barNumber <= 1}
                          onClick={() => {
                            setAutoSync(false);
                            setActiveBarNumber((n) => Math.max(1, n - 1));
                          }}
                          aria-label="Previous bar (K)"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={activeBar.barNumber >= session.bars.length}
                          onClick={() => {
                            setAutoSync(false);
                            setActiveBarNumber((n) => Math.min(session.bars.length, n + 1));
                          }}
                          aria-label="Next bar (J)"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 space-y-2.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                      {/* Bar Meta + Feature 6 Tiny Language Switch */}
                      {detailTab !== "info" && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#B4ADC9]">
                            <span>{activeBar.syllableCount} syl</span>
                            {activeBar.endRime && (
                              <span style={{ color: palette.accent }}>{activeBar.endRime}</span>
                            )}
                            {activeBar.startTimeSec !== null && (
                              <button
                                type="button"
                                onClick={() => seekToSeconds(activeBar.startTimeSec!)}
                                className="hover:underline cursor-pointer"
                                style={{ color: palette.primary }}
                              >
                                ▶ @{formatSeconds(activeBar.startTimeSec)}
                              </button>
                            )}
                          </div>

                          {/* FEATURE 6: TINY LANGUAGE SWITCH INSIDE BREAKDOWN TAB */}
                          {detailTab === "breakdown" && (
                            <div
                              className="inline-flex items-center rounded-full bg-black/45 border border-white/10 p-0.5"
                              role="group"
                              aria-label="Decode language"
                            >
                              {DECODE_LANGUAGES.map((l) => (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => {
                                    setDecodeLang(l.id);
                                    if (activeBar) {
                                      void decodeBar(session, activeBar.barNumber, l.id);
                                    }
                                  }}
                                  className={cn(
                                    "px-2 py-0.5 rounded-full font-mono text-[9.5px] font-bold transition-colors cursor-pointer",
                                    decodeLang === l.id
                                      ? "bg-white text-[#06040D]"
                                      : "text-[#B4ADC9] hover:text-white"
                                  )}
                                >
                                  {l.short}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {detailTab === "breakdown" ? (
                        <div key={`tab-breakdown-${activeBar.barNumber}-${decodeLang}`} className="animate-fade-in">
                          {/* AI Breakdown Body */}
                          {isDecodingCurrent ? (
                        <div className="space-y-2.5 py-1">
                          <div
                            className="flex items-center gap-2 font-mono text-[11px]"
                            style={{ color: palette.primary }}
                          >
                            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                            Decoding in {decodeLang}…
                          </div>
                          <div className="h-14 rounded-2xl shimmer-bar" />
                          <div className="h-16 rounded-2xl shimmer-bar" />
                        </div>
                      ) : activeBreakdown ? (
                        <div className="space-y-3">
                          <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5">
                            <div
                              className="font-mono text-[10px] uppercase tracking-[0.16em] mb-1"
                              style={{ color: palette.accent }}
                            >
                              Meaning ({decodeLang})
                            </div>
                            <p className="text-[14px] leading-relaxed text-[#F7F6FF]">
                              {activeBreakdown.literalMeaning}
                            </p>
                          </div>

                          {activeBreakdown.deeperMeaning && (
                            <div className="rounded-2xl bg-gradient-to-br from-[#FF2E93]/14 to-[#A855F7]/14 border border-[#FF2E93]/35 p-3.5">
                              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8AC2] mb-1">
                                Asli Matlab (Deep Layer)
                              </div>
                              <p className="text-[13.5px] leading-relaxed text-[#F7F6FF]">
                                {activeBreakdown.deeperMeaning}
                              </p>
                            </div>
                          )}

                          {activeBreakdown.wordplay.length > 0 && (
                            <div className="space-y-2">
                              <div
                                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em]"
                                style={{ color: palette.primary }}
                              >
                                <GitBranch className="h-3.5 w-3.5" />
                                Wordplay Hit
                              </div>
                              {activeBreakdown.wordplay.map((wp, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-2xl bg-white/[0.05] border border-white/15 p-3.5 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold text-white">
                                      &ldquo;{wp.phrase}&rdquo;
                                    </span>
                                    <span
                                      className="rounded-full px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#06040D]"
                                      style={{ backgroundColor: palette.primary }}
                                    >
                                      {wp.category.replace(/_/g, " ")}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    <div className="rounded-xl bg-black/45 p-2 border border-white/10">
                                      <span className="font-mono text-[9px] uppercase text-[#00F0FF] block">
                                        Layer 1
                                      </span>
                                      <span className="text-[#F7F6FF]">{wp.meaning1}</span>
                                    </div>
                                    <div className="rounded-xl bg-black/45 p-2 border border-[#FF2E93]/35">
                                      <span className="font-mono text-[9px] uppercase text-[#FF8AC2] block">
                                        Layer 2
                                      </span>
                                      <span className="text-[#F7F6FF]">{wp.meaning2}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {activeBreakdown.flowAndCraft && (
                            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8B4FE] mb-1">
                                <Layers className="h-3.5 w-3.5" />
                                Flow &amp; Rhyme Craft
                              </div>
                              <p className="text-xs text-[#D6D0E8] leading-relaxed">
                                {activeBreakdown.flowAndCraft}
                              </p>
                            </div>
                          )}

                          {activeBreakdown.references.length > 0 && (
                            <div className="space-y-1.5">
                              {activeBreakdown.references.map((r, i) => (
                                <div
                                  key={i}
                                  className="rounded-xl bg-black/35 border border-white/10 px-3 py-2 text-xs"
                                >
                                  <strong style={{ color: palette.primary }}>{r.term}:</strong>{" "}
                                  <span className="text-[#D6D0E8]">{r.explanation}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : barDecodeError ? (
                        <div className="rounded-2xl bg-[#FF2E93]/10 border border-[#FF2E93]/35 p-3.5 text-xs text-[#FF8AC2] space-y-2">
                          <p>Free AI models are momentarily busy ({barDecodeError}).</p>
                          <button
                            type="button"
                            onClick={() => void decodeBar(session, activeBar.barNumber, decodeLang)}
                            className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 font-mono text-[11px] text-white cursor-pointer"
                          >
                            Retry Next Model
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center justify-between gap-3">
                          <p className="text-xs text-[#B4ADC9] leading-relaxed">
                            Syncing live. Tap any bar on the right to decode in {decodeLang}.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setAutoSync(false);
                              void decodeBar(session, activeBar.barNumber, decodeLang);
                            }}
                            className="rounded-full px-3 py-1.5 font-mono text-[11px] font-extrabold text-[#06040D] cursor-pointer shrink-0"
                            style={{ backgroundColor: palette.primary }}
                          >
                            Decode
                          </button>
                        </div>
                      )}

                        </div>
                      ) : detailTab === "flow" ? (
                        <div key={`tab-flow-${activeBar.barNumber}`} className="space-y-3 animate-fade-in">
                          {/* FEATURE 8: DEDICATED FLOW MAP SECTION */}
                          <FlowMapStrip
                            bars={session.bars}
                            activeBarNumber={activeBar.barNumber}
                            rhymeGroups={session.rhymeGroups}
                            compact
                            onSelectBar={(num) => {
                              const found = session.bars.find((b) => b.barNumber === num);
                              if (found) jumpToBar(found, true);
                            }}
                          />

                          {/* Connected Rhyme Pockets */}
                          {activeBar.rhymeConnections.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {activeBar.rhymeConnections.map((conn, idx) => {
                                const style = getRhymeColorStyle(conn.colorKey);
                                return (
                                  <button
                                    key={`${conn.groupId}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                      setSelectedRhymeGroupId(conn.groupId);
                                      setStageMode("rhymes");
                                    }}
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
                                      style.bg,
                                      style.border,
                                      style.text
                                    )}
                                  >
                                    <span className={cn("h-2 w-2 rounded-full", style.dot)} />
                                    <span>&ldquo;{conn.phrase}&rdquo;</span>
                                    <span className="font-mono text-[10px] opacity-80">
                                      {conn.phoneticPattern}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        songInfoPanelContent
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT PANE: LIVE AUTO-SYNCED KINETIC LYRICS SHEET */}
              <div className="md:col-span-5 order-1 md:order-2 rounded-3xl liquid-glass overflow-hidden lg:h-full lg:flex lg:flex-col lg:min-h-0">
                {/* Minimal Offset + Rhyme Glow Header */}
                <div className="sticky top-0 z-10 px-4 py-2 border-b border-white/10 bg-[#0D091A]/90 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    {/* Feature 11: Compact Lyric Offset (+/- 0.5s, also [ / ] shortcuts) */}
                    {session.synced ? (
                      <div
                        className="inline-flex items-center gap-0.5 rounded-full bg-white/[0.06] border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#B4ADC9]"
                        title="Adjust lyric timing offset (shortcuts: [ and ])"
                      >
                        <button
                          type="button"
                          onClick={() => adjustOffset(-0.5)}
                          aria-label="Delay lyrics by 0.5s"
                          className="h-5 w-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="px-1 tabular-nums">
                          {offsetSec === 0
                            ? "0.0s"
                            : offsetSec > 0
                            ? `+${offsetSec.toFixed(1)}s`
                            : `${offsetSec.toFixed(1)}s`}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustOffset(0.5)}
                          aria-label="Advance lyrics by 0.5s"
                          className="h-5 w-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B4ADC9]">
                        Lyrics · Tap any bar to jump
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden xl:inline font-mono text-[10px] text-[#766F8E]">
                      2× tap = save · hold = card
                    </span>
                    <button
                      type="button"
                      onClick={() => setRhymeGlow((g) => !g)}
                      className={cn(
                        "rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer",
                        rhymeGlow
                          ? "bg-[#00F0FF]/15 border-[#00F0FF]/50 text-[#7CF7FF]"
                          : "bg-white/[0.05] border-white/12 text-[#B4ADC9]"
                      )}
                    >
                      Rhyme {rhymeGlow ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>

                {/* Scrollable Kinetic Lyrics Stream (Single-tap = Seek + Decode · Double-tap = Vault · Long-press = Bar Card) */}
                <div
                  ref={lyricsScrollContainerRef}
                  onWheel={() => {
                    manualScrollPauseUntilRef.current = Date.now() + 3500;
                  }}
                  onTouchMove={() => {
                    manualScrollPauseUntilRef.current = Date.now() + 3500;
                  }}
                  className="p-2.5 space-y-1 max-h-[52vh] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto select-none"
                >
                  {/* Instrumental Intro Indicator — prevents Bar 01 glowing before vocals actually begin! */}
                  {isBeforeVocals && (
                    <div
                      className="mb-2 rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 animate-fade-in"
                      style={{
                        backgroundColor: `${palette.primary}14`,
                        borderColor: `${palette.primary}45`,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full animate-ping shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-white truncate">
                          Instrumental Intro · Vocals in{" "}
                          {Math.max(0.1, firstTimedSec - effectiveAudioTime).toFixed(1)}s
                        </span>
                      </div>
                      <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white/15 overflow-hidden shrink-0">
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, (effectiveAudioTime / Math.max(0.5, firstTimedSec)) * 100)
                            )}%`,
                            backgroundColor: palette.primary,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {session.bars.map((bar) => {
                    const isSelected = !isBeforeVocals && bar.barNumber === activeBarNumber;
                    const isDecoded = Boolean(
                      barCache[`${session.song.id}:${bar.barNumber}:${decodeLang}`]
                    );
                    const isSaved = vaultKeys.has(`${session.song.id}:${bar.barNumber}`);
                    const isBursting = heartBurstBar === bar.barNumber;

                    return (
                      <button
                        key={bar.barNumber}
                        ref={(el) => {
                          lyricRefs.current[bar.barNumber] = el;
                        }}
                        type="button"
                        onPointerDown={() => handleLyricPointerDown(bar)}
                        onPointerUp={cancelLongPress}
                        onPointerLeave={cancelLongPress}
                        onPointerCancel={cancelLongPress}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openBarCardForBar(bar);
                        }}
                        onClick={() => handleLyricClick(bar)}
                        aria-current={isSelected ? "true" : undefined}
                        className={cn(
                          "group relative w-full text-left rounded-2xl px-3.5 py-2.5 border transition-all duration-200 cursor-pointer flex items-start gap-3",
                          isSelected
                            ? "scale-[1.005]"
                            : "border-transparent hover:bg-white/[0.06]"
                        )}
                        style={
                          isSelected
                            ? {
                                background: `linear-gradient(95deg, ${palette.primary}26 0%, ${palette.secondary}18 65%, transparent 100%)`,
                                borderColor: `${palette.primary}75`,
                                boxShadow: `inset 4px 0 0 ${palette.primary}, 0 10px 28px rgba(0,0,0,0.35)`,
                              }
                            : undefined
                        }
                      >
                        {/* Floating Neon Heart Burst Animation on Double-Tap Save! */}
                        {isBursting && (
                          <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 z-20 animate-ping">
                            <Heart className="h-8 w-8 text-[#FF2E93] fill-[#FF2E93]" />
                          </span>
                        )}

                        <div className="w-9 shrink-0 pt-1 flex flex-col items-start gap-1">
                          <span
                            className="font-mono text-[11px] font-bold"
                            style={{ color: isSelected ? palette.primary : "#766F8E" }}
                          >
                            {padBarNumber(bar.barNumber)}
                          </span>
                          {bar.startTimeSec !== null && (
                            <span className="font-mono text-[9px] text-[#766F8E]">
                              {formatSeconds(bar.startTimeSec)}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-[15px] sm:text-[17px] leading-snug tracking-[-0.015em] transition-colors break-words",
                              isSelected
                                ? "font-extrabold text-white"
                                : "font-bold text-white/60 group-hover:text-white/95"
                            )}
                          >
                            {renderInteractiveBarTokens(
                              bar,
                              session.rhymeGroups,
                              rhymeGlow,
                              slangSet,
                              handleTapSlang
                            )}
                          </p>
                        </div>

                        <div className="shrink-0 pt-1.5 flex items-center gap-1.5">
                          {isSaved && (
                            <Heart
                              aria-label="Saved in Vault"
                              className="h-3.5 w-3.5 text-[#FF2E93] fill-[#FF2E93]"
                            />
                          )}
                          {isDecoded && (
                            <span
                              title="Decoded"
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: palette.primary }}
                            />
                          )}
                          {bar.endRhymeSchemeLabel && (
                            <span
                              className="font-mono text-[10px] px-1.5 py-0.5 rounded-md border"
                              style={
                                isSelected
                                  ? {
                                      borderColor: `${palette.primary}88`,
                                      backgroundColor: `${palette.primary}20`,
                                      color: palette.primary,
                                    }
                                  : {
                                      borderColor: "rgba(255,255,255,0.1)",
                                      backgroundColor: "rgba(0,0,0,0.3)",
                                      color: "#766F8E",
                                    }
                              }
                            >
                              {bar.endRhymeSchemeLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : stageMode === "rhymes" ? (
            /* ============================================================= */
            /* MODE 2: NEON RHYME MAP                                         */
            /* ============================================================= */
            <section className="rounded-3xl liquid-glass p-4 sm:p-5 space-y-4 animate-fade-in lg:flex-1 lg:min-h-0 lg:flex lg:flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    Phonetic Rhyme Architecture
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white mt-0.5">
                    {session.rhymeGroups.length} Rhyme Groups · {session.metrics?.rhymeDensity ?? 0}% Density
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRhymeGroupId(null)}
                  className="rounded-full px-3.5 py-1.5 bg-white/10 hover:bg-white/15 font-mono text-xs text-white cursor-pointer"
                >
                  Show All Groups
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {session.rhymeGroups.map((group) => {
                  const style = getRhymeColorStyle(group.colorKey);
                  const isSel = selectedRhymeGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() =>
                        setSelectedRhymeGroupId((curr) => (curr === group.id ? null : group.id))
                      }
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                        isSel
                          ? cn(style.bgActive, style.border, style.text, "scale-105")
                          : "bg-black/35 border-white/12 text-[#D6D0E8] hover:border-white/30"
                      )}
                    >
                      <span className={cn("h-2.5 w-2.5 rounded-full", style.dot)} />
                      <span>Group {group.label}</span>
                      <span className="font-mono text-[11px] opacity-85">
                        {group.phoneticPattern}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedRhymeGroupId && (() => {
                const grp = session.rhymeGroups.find((g) => g.id === selectedRhymeGroupId);
                if (!grp) return null;
                return (
                  <div className="rounded-2xl bg-black/45 border border-[#C8FF00]/35 p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#C8FF00]">
                        GROUP {grp.label} · {grp.phoneticPattern}
                      </span>
                      {grp.categories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase text-[#F7F6FF]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                    <p className="text-sm text-[#E8E4F8] leading-relaxed">
                      {grp.explanationHinglish}
                    </p>
                  </div>
                );
              })()}

              <div className="space-y-1.5 max-h-[60vh] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto pr-1">
                {session.bars.map((bar) => {
                  const visibleGroups = selectedRhymeGroupId
                    ? session.rhymeGroups.filter((g) => g.id === selectedRhymeGroupId)
                    : session.rhymeGroups;
                  const belongs =
                    !selectedRhymeGroupId ||
                    visibleGroups.some((g) => g.spans.some((s) => s.barIndex === bar.index));

                  return (
                    <button
                      key={bar.barNumber}
                      type="button"
                      onClick={() => {
                        setStageMode("decode");
                        jumpToBar(bar, true);
                      }}
                      className={cn(
                        "w-full text-left rounded-xl px-4 py-3 transition-all flex items-start gap-3 cursor-pointer hover:bg-white/[0.06]",
                        !belongs && "opacity-30"
                      )}
                    >
                      <span className="font-mono text-xs text-[#766F8E] pt-1 w-7 shrink-0">
                        {padBarNumber(bar.barNumber)}
                      </span>
                      <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                        {renderInteractiveBarTokens(
                          bar,
                          visibleGroups,
                          true,
                          slangSet,
                          handleTapSlang
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            /* ============================================================= */
            /* MODE 3: FEATURE 8 — FULL FLOW MAP VISUALIZER                   */
            /* ============================================================= */
            <section className="rounded-3xl liquid-glass p-4 sm:p-5 space-y-3 animate-fade-in lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C8FF00]">
                  Cadence &amp; Rhyme Arc Map
                </div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white mt-0.5">
                  Flow Visualizer · Avg {session.metrics?.avgSyllablesPerBar ?? 0} Syllables / Bar
                </h2>
              </div>
              <FlowMapStrip
                bars={session.bars}
                activeBarNumber={activeBarNumber}
                rhymeGroups={session.rhymeGroups}
                onSelectBar={(num) => {
                  setStageMode("decode");
                  const found = session.bars.find((b) => b.barNumber === num);
                  if (found) jumpToBar(found, true);
                }}
              />
            </section>
          )}
        </main>
      )}

      {/* FEATURE 1: 1080×1920 SHAREABLE BAR CARD MODAL */}
      <BarCardModal
        open={Boolean(barCardPayload)}
        payload={barCardPayload}
        palette={palette}
        onClose={() => setBarCardPayload(null)}
      />

      {/* FEATURE 2: FULLSCREEN KARAOKE OVERLAY (single YouTube player lives in GlobalPlayerProvider!) */}
      {session && (
        <KaraokeOverlay
          songMenu={
            <SongMenu song={{
              ...session.song,
              youtubeVideoId: activeVideoMetadata?.videoId ?? session.youtubeVideoId ?? session.song.youtubeVideoId,
            }} />
          }
          open={karaokeOpen}
          loadingLyrics={session.loadingLyrics}
          songTitle={session.song.title}
          artist={session.song.artist}
          artworkUrl={session.song.artworkUrl}
          bars={session.bars}
          activeBarNumber={activeBarNumber}
          currentTime={currentTime}
          duration={duration || session.youtubeDurationSec || 30}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          isMuted={isMuted}
          volume={volume}
          offsetSec={offsetSec}
          autoplayEnabled={autoplayEnabled}
          isLoadingNext={isLoadingNext}
          palette={palette}
          viewMode={effectiveKaraokeViewMode}
          hasYouTubeVideo={hasYouTubeVideo}
          isYouTubeSource={useFullYouTube}
          videoMetadata={activeVideoMetadata}
          videoError={ytError}
          videoSlotRef={karaokePlayerSlotRef}
          onChangeViewMode={changeKaraokeViewMode}
          onTogglePlay={togglePlayPause}
          onPlayNext={() => void playNextRelated()}
          onToggleAutoplay={toggleAutoplay}
          barAtTime={seconds => findBarForTime(session, seconds + previewOffsetSec + offsetSec, duration) ?? 1}
          onSeekToSeconds={seconds => {
            manualTapLockUntilRef.current = 0;
            setAutoSync(true);
            setActiveBarNumber(findBarForTime(session, seconds + previewOffsetSec + offsetSec, duration) ?? 1);
            seekToSeconds(seconds);
          }}
          onToggleMute={() => setIsMuted((m) => !m)}
          onChangeVolume={handleChangeVolume}
          onAdjustOffset={adjustOffset}
          onSeekToBar={(barNum) => {
            const found = session.bars.find((b) => b.barNumber === barNum);
            if (found) jumpToBar(found, false);
          }}
          onSelectBarAndExit={(barNum) => {
            setKaraokeOpen(false);
            setDetailTab("breakdown");
            const found = session.bars.find((b) => b.barNumber === barNum);
            if (found) jumpToBar(found, true);
          }}
          onClose={() => setKaraokeOpen(false)}
        />
      )}

      {/* FEATURE 5: CONTEXTUAL SLANG POP-OVER */}
      <SlangPopover
        term={activeSlangTerm}
        entry={activeSlangEntry}
        loading={slangLoading}
        error={slangError}
        onClose={() => setActiveSlangTerm(null)}
      />

      {/* KEYBOARD SHORTCUT CHEAT SHEET (Press ?) */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl liquid-glass p-6 space-y-3 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white">
                Shortcuts &amp; Gestures
              </h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="h-7 w-7 rounded-full bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2 font-mono text-xs text-[#D6D0E8]">
              <div className="flex justify-between"><span>Play / Pause</span><kbd className="text-[#C8FF00]">Space</kbd></div>
              <div className="flex justify-between"><span>Next / Prev Bar</span><kbd className="text-[#C8FF00]">J / K</kbd></div>
              <div className="flex justify-between"><span>Save Bar to Vault</span><kbd className="text-[#FF2E93]">L or 2× Tap</kbd></div>
              <div className="flex justify-between"><span>Share Bar Card</span><kbd className="text-[#00F0FF]">S or Long-Press</kbd></div>
              <div className="flex justify-between"><span>Fullscreen Karaoke</span><kbd className="text-[#C8FF00]">F or Swipe Down</kbd></div>
              <div className="flex justify-between"><span>Lyric Offset ±0.5s</span><kbd className="text-[#00F0FF]">[ / ]</kbd></div>
            </div>
          </div>
        </div>
      )}

      {/* PASTE CUSTOM LYRICS MODAL */}
      {pasteModalOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPasteModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Paste custom lyrics"
        >
          <form
            onSubmit={handleOpenCustomPaste}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl liquid-glass p-6 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                Paste Your Own Bars
              </h2>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="h-8 w-8 rounded-full bg-white/10 inline-flex items-center justify-center text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Track title (optional)"
                className="h-10 rounded-xl bg-black/45 border border-white/15 px-3.5 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
              />
              <input
                type="text"
                value={customArtist}
                onChange={(e) => setCustomArtist(e.target.value)}
                placeholder="Artist (optional)"
                className="h-10 rounded-xl bg-black/45 border border-white/15 px-3.5 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
              />
            </div>

            <textarea
              value={customLyrics}
              onChange={(e) => setCustomLyrics(e.target.value)}
              rows={8}
              placeholder="Paste Hindi, Hinglish, or English bars here..."
              className="w-full rounded-2xl bg-black/45 border border-white/15 p-4 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!customLyrics.trim()}
              className="w-full h-11 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm cursor-pointer disabled:opacity-40 acid-shadow"
            >
              Decode Bars
            </button>
          </form>
        </div>
      )}

      {/* MINIMAL FLOATING BOTTOM DOCK (Active Song Studio only; landing uses Menu drawer) */}
      <FloatingDock hidden={karaokeOpen || !session} />
    </div>
  );
}
