"use client";

import { SongMenu } from "@/components/player/song-menu";
import * as React from "react";
import { useGlobalPlayer } from "@/components/player/global-player-provider";
import { useLibrary, UP_NEXT, sameTrack, readLibrary, saveLibrary } from "@/lib/storage/playlists";
import Link from "next/link";
import {
  Clock,
  Disc3,
  Heart,
  History,
  ListMusic,
  Play,
  Search,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { BarCardModal, type BarCardPayload } from "@/components/studio/bar-card-modal";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  clearPlayHistory,
  loadLikedSongs,
  loadPlayHistory,
  loadVaultBars,
  removeLikedSong,
  removePlayHistoryItem,
  removeVaultBar,
  toggleLikedSong,
  type LikedSongEntry,
  type PlayHistoryEntry,
  type SavedVaultBar,
} from "@/lib/storage/musiroc-store";
import { cn, padBarNumber } from "@/lib/utils";

type VaultTab = "playlists" | "bars" | "liked" | "history";

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function VaultPage() {
  const library = useLibrary();
  const { playPlaylist, session, isLoadingNext, showToast } = useGlobalPlayer();
  const [activeTab, setActiveTab] = React.useState<VaultTab>("bars");
  const [bars, setBars] = React.useState<SavedVaultBar[]>([]);
  const [likedSongs, setLikedSongs] = React.useState<LikedSongEntry[]>([]);
  const [history, setHistory] = React.useState<PlayHistoryEntry[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [artistFilter, setArtistFilter] = React.useState("ALL");
  const [wordplayFilter, setWordplayFilter] = React.useState("ALL");
  const [cardPayload, setCardPayload] = React.useState<BarCardPayload | null>(null);

  React.useEffect(() => {
    if (readLibrary().lists.length) setActiveTab("playlists");
    setBars(loadVaultBars());
    setLikedSongs(loadLikedSongs());
    setHistory(loadPlayHistory());
    setHydrated(true);
  }, []);

  const likedIdSet = React.useMemo(
    () => new Set(likedSongs.map((s) => s.id)),
    [likedSongs]
  );

  const likedNormSet = React.useMemo(
    () =>
      new Set(
        likedSongs.map(
          (s) => `${s.title.toLowerCase().trim()}::${s.artist.toLowerCase().trim()}`
        )
      ),
    [likedSongs]
  );

  const artists = React.useMemo(() => {
    return Array.from(new Set(bars.map((b) => b.artist).filter(Boolean)));
  }, [bars]);

  const wordplayTypes = React.useMemo(() => {
    return Array.from(
      new Set(bars.map((b) => b.wordplayType || b.vibeTag).filter(Boolean) as string[])
    );
  }, [bars]);

  const qNorm = search.trim().toLowerCase();

  const filteredBars = React.useMemo(() => {
    return bars.filter((b) => {
      if (artistFilter !== "ALL" && b.artist !== artistFilter) return false;
      if (
        wordplayFilter !== "ALL" &&
        b.wordplayType !== wordplayFilter &&
        b.vibeTag !== wordplayFilter
      ) {
        return false;
      }
      if (!qNorm) return true;
      return (
        b.barText.toLowerCase().includes(qNorm) ||
        b.songTitle.toLowerCase().includes(qNorm) ||
        b.artist.toLowerCase().includes(qNorm) ||
        (b.meaning ?? "").toLowerCase().includes(qNorm)
      );
    });
  }, [bars, artistFilter, wordplayFilter, qNorm]);

  const filteredLiked = React.useMemo(() => {
    if (!qNorm) return likedSongs;
    return likedSongs.filter(
      (s) =>
        s.title.toLowerCase().includes(qNorm) ||
        s.artist.toLowerCase().includes(qNorm) ||
        (s.album ?? "").toLowerCase().includes(qNorm) ||
        (s.genre ?? "").toLowerCase().includes(qNorm)
    );
  }, [likedSongs, qNorm]);

  const filteredHistory = React.useMemo(() => {
    if (!qNorm) return history;
    return history.filter(
      (s) =>
        s.title.toLowerCase().includes(qNorm) ||
        s.artist.toLowerCase().includes(qNorm) ||
        (s.album ?? "").toLowerCase().includes(qNorm) ||
        (s.genre ?? "").toLowerCase().includes(qNorm)
    );
  }, [history, qNorm]);

  const handleToggleLike = (entry: Omit<LikedSongEntry, "likedAt">) => {
    const res = toggleLikedSong(entry);
    setLikedSongs(res.items);
  };

  const totalCount = library.lists.length + bars.length + likedSongs.length + history.length;

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-28">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#FF2E93",
          secondary: "#C8FF00",
          accent: "#A855F7",
          vibeName: "The Vault",
        }}
        isPlaying={false}
      />

      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3 pb-1.5 sm:pb-2">
        <div className="max-w-[1220px] mx-auto rounded-full liquid-glass px-3.5 sm:px-5 h-13 sm:h-14 flex items-center justify-between gap-2 sm:gap-3">
          <Link href="/" aria-label="MUSIROC Studio" className="shrink-0">
            <span className="sm:hidden inline-flex">
              <MusirocLogo compact />
            </span>
            <span className="hidden sm:inline-flex">
              <MusirocLogo />
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 font-mono text-[10px] sm:text-xs">
            <span className="hidden md:inline-flex items-center gap-1 text-[#C8FF00]">
              <Sparkles className="h-3.5 w-3.5" />
              {hydrated ? bars.length : "—"} Bars
            </span>
            <span className="inline-flex items-center gap-1 text-[#FF8AC2]">
              <Heart className="h-3.5 w-3.5 fill-current" />
              {hydrated ? likedSongs.length : "—"} Liked
            </span>
            <span className="inline-flex items-center gap-1 text-[#7CF7FF]">
              <History className="h-3.5 w-3.5" />
              {hydrated ? history.length : "—"} Played
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-[1220px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 sm:gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93] text-white px-2.5 sm:px-3 py-0.5 sm:py-1 font-mono text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest -rotate-1 mb-2.5">
              <Heart className="h-3 w-3 fill-current" />
              Personal Stash · {hydrated ? totalCount : "—"} Items
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-5xl font-extrabold tracking-tight text-white">
              THE VAULT.
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#B4ADC9]">
              Your playlists, saved bars, liked songs and play history — stored privately on this
              device.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "playlists" ? "Search playlists, songs or artists..." : activeTab === "bars"
                  ? "Filter bars, songs, artists..."
                  : activeTab === "liked"
                    ? "Search liked songs..."
                    : "Search play history..."
              }
              className="w-full h-10 rounded-full bg-white/[0.07] border border-white/15 pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#FF2E93] focus:outline-none"
            />
          </div>
        </div>

        {/* Vault sections */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Vault sections"
            className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto items-center rounded-3xl liquid-glass p-1 border border-white/12 gap-1"
          >
            {(
              [
                { id: "playlists", label: "Playlists", short: "Playlists", count: library.lists.length, icon: ListMusic, activeClass: "bg-[#C8FF00] text-[#06040D]" },
                { id: "bars", label: "Saved Bars", short: "Bars", count: bars.length, icon: Sparkles, activeClass: "bg-[#C8FF00] text-[#06040D]" },
                { id: "liked", label: "Liked Songs", short: "Liked", count: likedSongs.length, icon: Heart, activeClass: "bg-[#FF2E93] text-white" },
                { id: "history", label: "Play History", short: "History", count: history.length, icon: History, activeClass: "bg-[#00F0FF] text-[#06040D]" },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "h-9 px-2.5 sm:px-4 rounded-full font-mono text-[10px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap",
                    isActive
                      ? tab.activeClass
                      : "text-[#B4ADC9] hover:text-white hover:bg-white/[0.08]"
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", tab.id === "liked" && isActive && "fill-current")} />
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="opacity-75">({hydrated ? tab.count : "—"})</span>
                </button>
              );
            })}
          </div>

          {activeTab === "history" && history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory(clearPlayHistory())}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/[0.07] hover:bg-[#FF2E93]/25 border border-white/14 font-mono text-[10.5px] font-bold text-[#D6D0E8] hover:text-[#FF8AC2] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>

        {/* ================================================================= */}
        {activeTab === "playlists" && (
          <div className="space-y-4">
            {!library.lists.length && (
              <div className="rounded-3xl liquid-glass p-8 text-center">
                <ListMusic className="mx-auto mb-3 size-8 text-[#C8FF00]" />
                <p>Use the three dots on a song to create your first playlist.</p>
                <Link href="/shows" className="mt-3 inline-block text-[#C8FF00]">Explore Shows</Link>
              </div>
            )}
            {library.lists.map(list => {
              const active = list.id === library.active;
              const rows = list.songs.map((song, i) => ({ song, i })).filter(({ song }) =>
                [list.name, song.title, song.artist].join(" ").toLowerCase().includes(qNorm));
              if (!rows.length) return null;
              return (
                <section key={list.id} className="rounded-3xl liquid-glass p-4 sm:p-6">
                  <header className="mb-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-extrabold">{list.name}</h2>
                      <p className="text-xs text-white/60">{list.songs.length} {list.songs.length === 1 ? "song" : "songs"}{list.id === UP_NEXT && " / Automatic playlist"}</p>
                    </div>
                    <button disabled={isLoadingNext} onClick={() => void playPlaylist(list.id, 0)}
                      className="flex shrink-0 items-center gap-2 rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-bold text-black disabled:opacity-50">
                      <Play className="size-4 fill-current" />Play all
                    </button>
                  </header>
                  {rows.map(({ song, i }) => {
                    const current = active && library.index === i && session && sameTrack(session.song, song);
                    const next = active && library.index + 1 === i;
                    return (
                      <div key={i} className="flex items-center gap-2 border-t border-white/10 py-2">
                        <button disabled={isLoadingNext} onClick={() => void playPlaylist(list.id, i)}
                          className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                          {song.artworkUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img alt="" loading="lazy" src={song.artworkUrl} className="size-11 rounded-lg object-cover" />
                          ) : <Disc3 className="size-10 shrink-0 text-white/40" />}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold group-hover:text-[#C8FF00]">{song.title}</span>
                            <span className="block truncate text-xs text-white/60">{song.artist}</span>
                          </span>
                          {(current || next) && <span className="text-xs text-[#C8FF00]">{current ? "Current" : "Next"}</span>}
                          <Play className="size-4 shrink-0" />
                        </button>
                        <SongMenu song={song} />
                        <button aria-label={`Remove ${song.title} from ${list.name}`} className="rounded-full p-2 text-white/60 hover:text-pink-400"
                          onClick={() => {
                            const songs = list.songs.filter((_, pos) => i !== pos);
                            const lists = library.lists.map(p => p === list ? { ...p, songs } : p).filter(p => p.songs.length);
                            try {
                              saveLibrary({ lists, active: active && !songs.length ? null : library.active,
                                index: active && i <= library.index ? library.index - 1 : library.index });
                            } catch { showToast("Could not update playlist"); }
                          }}><Trash2 className="size-4" /></button>
                      </div>
                    );
                  })}
                </section>
              );
            })}
            {qNorm && library.lists.length > 0 && !library.lists.some(p => p.songs.some(song =>
              [p.name, song.title, song.artist].join(" ").toLowerCase().includes(qNorm))) && <p>No matching playlists or songs.</p>}
          </div>
        )}

        {/* TAB 1: SAVED BARS (preserved masonry wall!)                       */}
        {/* ================================================================= */}
        {activeTab === "bars" && (
          <>
            {(artists.length > 0 || wordplayTypes.length > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setArtistFilter("ALL");
                    setWordplayFilter("ALL");
                  }}
                  className={cn(
                    "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                    artistFilter === "ALL" && wordplayFilter === "ALL"
                      ? "bg-[#C8FF00] text-[#06040D] border-[#C8FF00]"
                      : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
                  )}
                >
                  All ({bars.length})
                </button>
                {artists.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setArtistFilter((prev) => (prev === a ? "ALL" : a))}
                    className={cn(
                      "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                      artistFilter === a
                        ? "bg-[#FF2E93] text-white border-[#FF2E93]"
                        : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
                    )}
                  >
                    {a}
                  </button>
                ))}
                {wordplayTypes.map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => setWordplayFilter((prev) => (prev === wt ? "ALL" : wt))}
                    className={cn(
                      "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                      wordplayFilter === wt
                        ? "bg-[#00F0FF] text-[#06040D] border-[#00F0FF]"
                        : "bg-white/[0.06] text-[#7CF7FF] border-[#00F0FF]/30 hover:bg-[#00F0FF]/15"
                    )}
                  >
                    #{wt.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
            )}

            {hydrated && filteredBars.length === 0 ? (
              <div className="rounded-3xl liquid-glass p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto mt-6">
                <Sparkles className="h-9 w-9 text-[#C8FF00] mx-auto opacity-80" />
                <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white">
                  {bars.length === 0 ? "No saved bars yet" : "No bars matched your filter"}
                </h2>
                <p className="text-xs sm:text-sm text-[#B4ADC9]">
                  Play any track in MUSIROC Studio and double-tap a line (or press{" "}
                  <kbd className="text-[#C8FF00] font-mono">L</kbd>) to pin it here.
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-xs sm:text-sm acid-shadow"
                >
                  <Sparkles className="h-4 w-4" />
                  Find Bars to Save
                </Link>
              </div>
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
                {filteredBars.map((item) => (
                  <article
                    key={item.id}
                    className="break-inside-avoid rounded-3xl liquid-glass p-5 space-y-3.5 border border-white/12 hover:border-[#FF2E93]/55 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#C8FF00]/15 border border-[#C8FF00]/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#C8FF00]">
                        BAR {padBarNumber(item.barNumber)}
                      </span>
                      {item.vibeTag && (
                        <span className="font-mono text-[10px] uppercase text-[#FF8AC2] truncate">
                          {item.vibeTag}
                        </span>
                      )}
                    </div>

                    <p className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white leading-snug">
                      &ldquo;{item.barText}&rdquo;
                    </p>

                    {item.meaning && (
                      <p className="text-xs text-[#D6D0E8] leading-relaxed bg-black/35 rounded-2xl p-3 border border-white/10">
                        {item.meaning}
                      </p>
                    )}

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <Link
                        href={`/?q=${encodeURIComponent(`${item.songTitle} ${item.artist}`)}`}
                        className="min-w-0 hover:underline"
                      >
                        <div className="text-xs font-bold text-white truncate">{item.songTitle}</div>
                        <div className="font-mono text-[10px] text-[#B4ADC9] truncate">
                          {item.artist}
                        </div>
                      </Link>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setCardPayload({
                              barNumber: item.barNumber,
                              barText: item.barText,
                              meaningOneLine:
                                item.meaning ?? "Decoded & archived in MUSIROC Vault.",
                              songTitle: item.songTitle,
                              artist: item.artist,
                              artworkUrl: item.artworkUrl,
                              vibeTag: item.vibeTag ?? "VAULT BAR",
                            })
                          }
                          aria-label="Share as Bar Card"
                          className="h-8 w-8 rounded-full bg-white/[0.08] hover:bg-[#C8FF00] text-white hover:text-[#06040D] inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBars(removeVaultBar(item.id))}
                          aria-label="Remove from Vault"
                          className="h-8 w-8 rounded-full bg-white/[0.08] hover:bg-[#FF2E93]/25 text-[#B4ADC9] hover:text-[#FF8AC2] inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 2: LIKED SONGS                                                */}
        {/* ================================================================= */}
        {activeTab === "liked" &&
          (hydrated && filteredLiked.length === 0 ? (
            <div className="rounded-3xl liquid-glass p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto mt-6">
              <Heart className="h-9 w-9 text-[#FF2E93] mx-auto opacity-80" />
              <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white">
                {likedSongs.length === 0 ? "No liked songs yet" : "No liked songs matched"}
              </h2>
              <p className="text-xs sm:text-sm text-[#B4ADC9]">
                Tap the Heart button next to any song title in MUSIROC Studio to build your Liked
                Songs collection.
              </p>
              <Link
                href="/shows"
                className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#FF2E93] text-white font-extrabold text-xs sm:text-sm"
              >
                Explore Music
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLiked.map((song) => (
                <article
                  key={song.id}
                  className="group rounded-2xl liquid-glass p-3 border border-white/12 hover:border-[#FF2E93]/55 transition-colors flex items-center gap-3"
                >
                  <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl overflow-hidden bg-white/10 border border-white/12 shrink-0 flex items-center justify-center">
                    {song.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={song.artworkUrl}
                        alt={song.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Disc3 className="h-5 w-5 text-[#FF2E93]" />
                    )}
                  </div>

                  <Link
                    href={`/?q=${encodeURIComponent(`${song.title} ${song.artist}`)}`}
                    className="flex-1 min-w-0"
                  >
                    <div className="text-sm font-bold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                      {song.title}
                    </div>
                    <div className="text-xs text-[#B4ADC9] truncate">{song.artist}</div>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[9.5px] text-[#766F8E]">
                      {song.genre && <span className="truncate max-w-[110px]">{song.genre}</span>}
                      <span>Liked {formatRelativeTime(song.likedAt)}</span>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1 shrink-0">
                    <Link
                      href={`/?q=${encodeURIComponent(`${song.title} ${song.artist}`)}`}
                      aria-label={`Play ${song.title}`}
                      className="h-8 w-8 rounded-full bg-white/10 hover:bg-[#C8FF00] text-white hover:text-[#06040D] inline-flex items-center justify-center transition-colors"
                    >
                      <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                    </Link>
                    <SongMenu song={song} />
                    <button
                      type="button"
                      onClick={() => setLikedSongs(removeLikedSong(song.id))}
                      aria-label={`Unlike ${song.title}`}
                      className="h-8 w-8 rounded-full bg-[#FF2E93]/20 hover:bg-[#FF2E93]/40 text-[#FF2E93] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ))}

        {/* ================================================================= */}
        {/* TAB 3: PLAYED MUSIC HISTORY                                       */}
        {/* ================================================================= */}
        {activeTab === "history" &&
          (hydrated && filteredHistory.length === 0 ? (
            <div className="rounded-3xl liquid-glass p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto mt-6">
              <History className="h-9 w-9 text-[#00F0FF] mx-auto opacity-80" />
              <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white">
                {history.length === 0 ? "No play history yet" : "No history matched"}
              </h2>
              <p className="text-xs sm:text-sm text-[#B4ADC9]">
                Every song you play in MUSIROC Studio or via autoplay is logged here automatically.
              </p>
              <Link
                href="/shows"
                className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#00F0FF] text-[#06040D] font-extrabold text-xs sm:text-sm"
              >
                Browse Music
              </Link>
            </div>
          ) : (
            <div className="rounded-3xl liquid-glass p-2 sm:p-3 divide-y divide-white/[0.07] border border-white/12">
              {filteredHistory.map((item, idx) => {
                const normKey = `${item.title.toLowerCase().trim()}::${item.artist
                  .toLowerCase()
                  .trim()}`;
                const isLiked = likedIdSet.has(item.id) || likedNormSet.has(normKey);
                return (
                  <div
                    key={item.id}
                    className="group flex items-center gap-2.5 sm:gap-4 px-2.5 sm:px-3 py-2.5 sm:py-3 rounded-2xl hover:bg-white/[0.07] transition-colors"
                  >
                    <span className="hidden sm:inline w-6 text-center font-mono text-xs font-bold text-[#766F8E] group-hover:text-[#00F0FF] shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="h-11 w-11 rounded-xl overflow-hidden bg-white/10 border border-white/12 shrink-0 flex items-center justify-center">
                      {item.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.artworkUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Disc3 className="h-4 w-4 text-[#00F0FF]" />
                      )}
                    </div>

                    <Link
                      href={`/?q=${encodeURIComponent(`${item.title} ${item.artist}`)}`}
                      className="flex-1 min-w-0"
                    >
                      <div className="text-xs sm:text-sm font-bold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                        {item.title}
                      </div>
                      <div className="text-[10.5px] sm:text-xs text-[#B4ADC9] truncate">
                        {item.artist}
                      </div>
                      <div className="sm:hidden mt-0.5 flex items-center gap-2 font-mono text-[9px] text-[#766F8E]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          {formatRelativeTime(item.lastPlayedAt)}
                        </span>
                        {item.playCount > 1 && (
                          <span className="text-[#00F0FF]">×{item.playCount}</span>
                        )}
                      </div>
                    </Link>

                    <div className="hidden sm:flex items-center gap-2 shrink-0 font-mono text-[10px] text-[#B4ADC9]">
                      {item.playCount > 1 && (
                        <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/35 px-2 py-0.5 text-[#7CF7FF]">
                          ×{item.playCount}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 w-20 justify-end text-[#8E87A8]">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(item.lastPlayedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <SongMenu song={item} />
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleLike({
                            id: item.id,
                            title: item.title,
                            artist: item.artist,
                            album: item.album,
                            genre: item.genre,
                            artworkUrl: item.artworkUrl,
                            youtubeVideoId: item.youtubeVideoId,
                            durationMs: item.durationMs,
                          })
                        }
                        aria-label={isLiked ? `Unlike ${item.title}` : `Like ${item.title}`}
                        aria-pressed={isLiked}
                        className={cn(
                          "h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer",
                          isLiked
                            ? "bg-[#FF2E93]/20 text-[#FF2E93]"
                            : "bg-white/[0.06] hover:bg-[#FF2E93]/20 text-[#B4ADC9] hover:text-[#FF2E93]"
                        )}
                      >
                        <Heart className={cn("h-3.5 w-3.5", isLiked && "fill-current")} />
                      </button>
                      <Link
                        href={`/?q=${encodeURIComponent(`${item.title} ${item.artist}`)}`}
                        aria-label={`Play ${item.title}`}
                        className="h-8 w-8 rounded-full bg-white/10 hover:bg-[#C8FF00] text-white hover:text-[#06040D] inline-flex items-center justify-center transition-colors"
                      >
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setHistory(removePlayHistoryItem(item.id))}
                        aria-label={`Remove ${item.title} from history`}
                        className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-[#FF2E93]/25 text-[#B4ADC9] hover:text-[#FF8AC2] inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
      </main>

      <BarCardModal
        open={Boolean(cardPayload)}
        payload={cardPayload}
        palette={DEFAULT_VIBE_PALETTE}
        onClose={() => setCardPayload(null)}
      />

      <FloatingDock />
    </div>
  );
}
