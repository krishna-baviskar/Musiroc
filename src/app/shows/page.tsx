"use client";

import { SongMenu } from "@/components/player/song-menu";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Crown,
  Disc3,
  Flame,
  ListMusic,
  Loader2,
  Mic2,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Tv,
  Users,
  X,
} from "lucide-react";
import { ArtistCredits } from "@/components/artist-credits";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  INDIAN_RAP_SHOW_SEASONS,
  type RapShowSeason,
  type ShowArtistEntry,
  type ShowFamily,
} from "@/lib/shows/indian-rap-shows";
import {
  COLLECTION_CATEGORIES,
  MUSIC_COLLECTIONS,
  type CollectionCategory,
  type MusicCollectionPlaylist,
} from "@/lib/shows/music-collections";
import type {
  TopIndiaResponse,
  TopIndiaTrack,
  TrendingMusicVideo,
} from "@/app/api/songs/top-india/route";
import type { ArtistProfileData } from "@/app/api/artists/profile/route";
import type { ArtistMatchResult, PlayableSongResult } from "@/app/api/songs/search/route";
import { cn } from "@/lib/utils";

const BADGE_TONE_CLASSES: Record<ShowArtistEntry["badgeTone"], string> = {
  acid: "bg-[#C8FF00] text-[#06040D]",
  pink: "bg-[#FF2E93] text-white",
  cyan: "bg-[#00F0FF] text-[#06040D]",
  violet: "bg-[#A855F7] text-white",
  amber: "bg-[#FF9500] text-[#06040D]",
};

function searchKey(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

function matchesSearch(text: string, query: string) {
  const key = searchKey(text);
  return searchKey(query).split(" ").every(word => key.includes(word));
}

function ShowsHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const seasonId = searchParams.get("season");
  const artistSlug = searchParams.get("artist");
  const playlistId = searchParams.get("playlist");

  const [hubFilter, setHubFilter] = React.useState<
    "ALL" | "PLAYLISTS" | "ARTISTS" | "SHOWS" | CollectionCategory
  >("ALL");
  const [familyFilter, setFamilyFilter] = React.useState<"ALL" | ShowFamily>("ALL");
  const [filterText, setFilterText] = React.useState("");
  const [filterOpen, setFilterOpen] = React.useState(false);
  const filterMenuRef = React.useRef<HTMLDivElement | null>(null);

  const hubFilterChips = React.useMemo(
    () =>
      [
        { id: "ALL", label: "All Collections" },
        { id: "ARTISTS", label: "Artist Mixes" },
        { id: "PLAYLISTS", label: "Playlists" },
        ...COLLECTION_CATEGORIES.map((c) => ({ id: c, label: c })),
        { id: "SHOWS", label: "Reality Shows" },
      ] as const,
    []
  );

  const activeFilterLabel = React.useMemo(
    () => hubFilterChips.find((c) => c.id === hubFilter)?.label ?? "Filter",
    [hubFilterChips, hubFilter]
  );

  React.useEffect(() => {
    if (!filterOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen]);

  // Live trending music charts & music videos shown inside the Collections hub
  const [liveTopIndia, setLiveTopIndia] = React.useState<TopIndiaTrack[]>([]);
  const [liveVideos, setLiveVideos] = React.useState<TrendingMusicVideo[]>([]);
  const [showAllTrending, setShowAllTrending] = React.useState(false);
  const trendingCount = liveVideos.length || liveTopIndia.length;
  const trendingLimit = showAllTrending ? trendingCount : 20;
  const [refreshingTrending, setRefreshingTrending] = React.useState(false);

  // Real song artwork lookup cache for playlist 2x2 collages & track rows
  const [artworkMap, setArtworkMap] = React.useState<Record<string, string | null>>({});

  const loadTrending = React.useCallback(async (force = false) => {
    if (force) setRefreshingTrending(true);
    try {
      const res = await fetch(
        force ? "/api/songs/top-india?refresh=1" : "/api/songs/top-india",
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as TopIndiaResponse;
      setLiveTopIndia(data.chartTracks ?? data.tracks ?? []);
      setLiveVideos(Array.isArray(data.trendingVideos) ? data.trendingVideos : []);
    } catch {
      // Preserve previously fetched trending items
    } finally {
      setRefreshingTrending(false);
    }
  }, []);

  React.useEffect(() => {
    void loadTrending(false);
  }, [loadTrending]);

  // Live catalog tracks loaded for Level 3 (when inspecting a specific artist inside a season)
  const [liveTracks, setLiveTracks] = React.useState<ArtistProfileData["topSongs"]>([]);
  const [loadingLiveTracks, setLoadingLiveTracks] = React.useState(false);

  const selectedPlaylist: MusicCollectionPlaylist | null = React.useMemo(
    () => MUSIC_COLLECTIONS.find((p) => p.id === playlistId) ?? null,
    [playlistId]
  );

  const selectedSeason: RapShowSeason | null = React.useMemo(
    () => INDIAN_RAP_SHOW_SEASONS.find((s) => s.id === seasonId) ?? null,
    [seasonId]
  );

  const selectedArtist: ShowArtistEntry | null = React.useMemo(() => {
    if (!selectedSeason || !artistSlug) return null;
    return selectedSeason.artists.find((a) => a.slug === artistSlug) ?? null;
  }, [selectedSeason, artistSlug]);

  // Fetch live multi-catalog tracks & albums when an artist album view opens (Level 3)
  React.useEffect(() => {
    if (!selectedArtist) {
      setLiveTracks([]);
      return;
    }
    let active = true;
    setLoadingLiveTracks(true);
    setLiveTracks([]);

    const queryName = selectedArtist.name.replace(/\s*\([^)]*\)/g, "").trim();
    const controller = new AbortController();
    fetch("/api/artists/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artist: queryName, catalogOnly: true }),
      signal: controller.signal,
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!active || !Array.isArray(data?.topSongs)) return;
        setLiveTracks(data.topSongs);
      })
      .catch(() => {
        // Keep curated season tracks visible even if live catalog fails
      })
      .finally(() => {
        if (active) setLoadingLiveTracks(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedArtist]);

  const openSeason = (id: string | null) => {
    setFilterText("");
    if (!id) router.push("/shows");
    else router.push(`/shows?season=${encodeURIComponent(id)}`);
  };

  const openPlaylist = (id: string | null) => {
    setFilterText("");
    if (!id) router.push("/shows");
    else router.push(`/shows?playlist=${encodeURIComponent(id)}`);
  };

  const playSongQuery = (q: string) => {
    router.push(`/?q=${encodeURIComponent(q)}`);
  };

  const openArtist = (season: string, slug: string) => {
    setFilterText("");
    router.push(`/shows?season=${encodeURIComponent(season)}&artist=${encodeURIComponent(slug)}`);
  };

  const qNorm = filterText.trim().toLowerCase();

  const catalogQuery = qNorm;
  const [suggestionsOpen, setSuggestionsOpen] = React.useState(false);
  const [catalog, setCatalog] = React.useState<{
    query: string;
    songs: PlayableSongResult[];
    artists: ArtistMatchResult[];
    failed: boolean;
  } | null>(null);
  const searching = Boolean(catalogQuery && catalog?.query !== catalogQuery);
  const searchFailed = catalog?.query === catalogQuery && catalog.failed;

  React.useEffect(() => {
    if (!catalogQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ query: catalogQuery }),
        });
        if (!res.ok) throw new Error("Catalog unavailable");
        const data = await res.json();
        if (!Array.isArray(data.songs)) throw new Error("Missing catalog results");
        if (!controller.signal.aborted) {
          setCatalog({ query: catalogQuery, songs: data.songs, artists: data.artists ?? [], failed: false });
        }
      } catch {
        if (!controller.signal.aborted) {
          setCatalog({ query: catalogQuery, songs: [], artists: [], failed: true });
        }
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [catalogQuery]);

  const filteredPlaylists = React.useMemo(() => {
    if (hubFilter === "SHOWS") return [];
    return MUSIC_COLLECTIONS.filter((p) => {
      if (hubFilter === "ARTISTS") {
        if (p.badge !== "ARTIST MIX") return false;
      } else if (hubFilter !== "ALL" && hubFilter !== "PLAYLISTS" && p.category !== hubFilter) {
        return false;
      }
      if (!qNorm) return true;
      const hay = [
        p.title,
        p.subtitle,
        p.category,
        p.badge,
        ...p.moodTags,
        ...p.tracks.map((t) => `${t.title} ${t.artist} ${t.vibe ?? ""}`),
      ]
        .join(" ")
        .toLowerCase();
      return matchesSearch(hay, qNorm);
    });
  }, [hubFilter, qNorm]);

  const [browse, setBrowse] = React.useState({ filter: "", page: 0 });
  const filter = hubFilter + "/" + qNorm;
  const page = browse.filter === filter ? browse.page : 0;
  const pageSize = 12;
  const visiblePlaylists = React.useMemo(
    () => filteredPlaylists.slice(page * pageSize, (page + 1) * pageSize),
    [filteredPlaylists, page]
  );
  const trackMatches = React.useMemo(() => {
    if (!catalogQuery) return [];
    const local = MUSIC_COLLECTIONS.flatMap(p => p.tracks);
    const chart = [
      ...liveTopIndia,
      ...liveVideos.map(v => ({ title: v.title, artist: v.channelName, query: v.query, youtubeVideoId: v.videoId, artworkUrl: v.thumbnailUrl })),
    ];
    const matches = [...local, ...chart]
      .filter(t => matchesSearch(t.title + " " + t.artist, catalogQuery));
    const remote = catalog?.query === catalogQuery ? catalog.songs.map(song => ({
      ...song,
      query: (song.title + " " + song.artist).trim().slice(0, 160),
    })) : [];
    const unique = new Map<string, { title: string; artist: string; query: string } & Partial<PlayableSongResult>>();
    for (const song of [...remote, ...matches]) {
      const key = searchKey(song.title + " " + song.artist);
      if (!unique.has(key)) unique.set(key, song);
    }
    const rank = (title: string) => {
      const name = searchKey(title);
      const term = searchKey(catalogQuery);
      return name === term ? 2 : Number(name.startsWith(term));
    };
    return Array.from(unique.values()).sort((a, b) => rank(b.title) - rank(a.title));
  }, [catalogQuery, catalog, liveVideos, liveTopIndia]);

  React.useEffect(() => {
    if (seasonId) return;
    const tracks = selectedPlaylist?.tracks ?? visiblePlaylists.flatMap(p => p.tracks.slice(0, 4));
    const queries = Array.from(new Set(tracks.map(t => t.query))).filter(q => !(q in artworkMap));
    if (!queries.length) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/shows/artwork", {
          method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ queries }),
        });
        if (!res.ok) return;
        const { artwork } = await res.json();
        if (!controller.signal.aborted && artwork && Object.keys(artwork).length) {
          setArtworkMap(prev => ({ ...prev, ...artwork }));
        }
      } catch {
        // Keep the disc placeholders when the artwork service is unavailable.
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [selectedPlaylist, visiblePlaylists, seasonId, artworkMap]);

  const filteredSeasons = React.useMemo(() => {
    if (hubFilter !== "ALL" && hubFilter !== "SHOWS") return [];
    return INDIAN_RAP_SHOW_SEASONS.filter((s) => {
      if (familyFilter !== "ALL" && s.showFamily !== familyFilter) return false;
      if (!qNorm) return true;
      const hay = [
        s.title,
        s.subtitle,
        s.year,
        s.winner ?? "",
        s.runnerUp ?? "",
        ...s.judges,
        ...(s.squadBosses ?? []),
        ...s.artists.map((a) => `${a.name} ${a.city} ${a.tracks.map((t) => t.title).join(" ")}`),
      ]
        .join(" ")
        .toLowerCase();
      return matchesSearch(hay, qNorm);
    });
  }, [hubFilter, familyFilter, qNorm]);

  const filteredPlaylistTracks = React.useMemo(() => {
    if (!selectedPlaylist) return [];
    if (!qNorm) return selectedPlaylist.tracks;
    return selectedPlaylist.tracks.filter((t) =>
      matchesSearch(`${t.title} ${t.artist} ${t.vibe ?? ""} ${t.year ?? ""}`, qNorm)
    );
  }, [selectedPlaylist, qNorm]);

  const filteredSeasonArtists = React.useMemo(() => {
    if (!selectedSeason) return [];
    if (!qNorm) return selectedSeason.artists;
    return selectedSeason.artists.filter((a) => {
      const hay = `${a.name} ${a.badge} ${a.city} ${a.squad ?? ""} ${a.style} ${a.tracks
        .map((t) => t.title)
        .join(" ")}`.toLowerCase();
      return matchesSearch(hay, qNorm);
    });
  }, [selectedSeason, qNorm]);

  const artistNames = React.useMemo(() => {
    if (!catalogQuery) return [];
    const names = new Map<string, string>();
    const remote = catalog?.query === catalogQuery ? catalog.artists : [];
    for (const { name } of remote) names.set(searchKey(name), name);
    for (const song of trackMatches) {
      for (const name of song.artist.split(/,|&|\bfeat\.?\s/i).map(s => s.trim())) {
        if (name && matchesSearch(name, catalogQuery)) names.set(searchKey(name), name);
      }
    }
    return [...names.values()].slice(0, 8);
  }, [catalog, catalogQuery, trackMatches]);

  React.useEffect(() => {
    if (!suggestionsOpen) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Element && !event.target.closest("[data-shows-search]")) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [suggestionsOpen]);

  const searchBox = (
    <div data-shows-search className="relative w-full" onKeyDown={e => {
      if (e.key === "Escape") setSuggestionsOpen(false);
    }}>
      <Search className="pointer-events-none absolute left-4 top-3 size-4 text-[#B4ADC9]" />
      <input
        type="text" maxLength={160} value={filterText} autoComplete="off"
        onClick={() => setSuggestionsOpen(true)}
        onFocus={() => { setSuggestionsOpen(true); setFilterOpen(false); }}
        onChange={e => { setFilterText(e.target.value); setSuggestionsOpen(true); }}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            if (trackMatches[0]) playSongQuery(trackMatches[0].query);
            else if (artistNames[0]) router.push("/artists?artist=" + encodeURIComponent(artistNames[0]));
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            e.currentTarget.parentElement?.querySelector<HTMLElement>("[data-suggestions] a, [data-suggestions] button")?.focus();
          }
        }}
        placeholder="Search songs, artists, playlists and shows"
        aria-label="Search songs, artists, playlists and shows"
        className="h-10 w-full rounded-full border border-white/15 bg-[#201c2d] pl-11 pr-9 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#C8FF00]"
      />
      {filterText && <button type="button" aria-label="Clear search" onClick={() => setFilterText("")} className="absolute right-2 top-2 grid size-6 place-items-center text-white/60 hover:text-white"><X className="size-4" /></button>}
      {suggestionsOpen && catalogQuery && (
        <div data-suggestions className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(65dvh,30rem)] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#100c1c]/95 p-2 shadow-2xl backdrop-blur-xl">
          {artistNames.length > 0 && (
            <div className="space-y-2 border-b border-white/10 px-2 pb-3 pt-1">
              <h3 className="font-mono text-[11px] uppercase tracking-widest text-[#60eeff]">Artists &middot; Open profiles &amp; stats</h3>
              <div className="flex flex-wrap gap-2">
                {artistNames.map(name => <Link key={name} href={`/artists?artist=${encodeURIComponent(name)}`} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold hover:border-[#C8FF00]"><Mic2 className="size-3 text-[#C8FF00]" />{name}</Link>)}
              </div>
            </div>
          )}
          {trackMatches.length > 0 && <h3 className="p-2 font-mono text-[11px] uppercase tracking-widest text-[#C8FF00]">Tracks ({trackMatches.length}) &middot; Tap to play</h3>}
          {trackMatches.map(track => {
            const art = track.artworkUrl || artworkMap[track.query];
            return (
              <div key={searchKey(track.title + " " + track.artist)} className="group flex items-center gap-3 rounded-xl p-2 hover:bg-white/10">
                <button type="button" aria-label={`Play ${track.title}`} onClick={() => playSongQuery(track.query)} className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/10">
                  {art ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" loading="lazy" src={art} className="size-full object-cover" />
                  ) : <Disc3 className="size-5 text-[#C8FF00]" />}
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => playSongQuery(track.query)} className="flex w-full items-center gap-2 text-left text-sm font-bold">
                    <span className="truncate">{track.title}</span>
                    {track.hasSyncedLyrics && <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-[9px] text-cyan-300">SYNCED</span>}
                  </button>
                  <div className="truncate text-xs text-white/60">
                    <ArtistCredits artist={track.artist} />
                    {track.album && " · " + track.album}
                  </div>
                </div>
                <button type="button" aria-label={`Play ${track.title} by ${track.artist}`} onClick={() => playSongQuery(track.query)} className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 group-hover:bg-[#C8FF00] group-hover:text-black"><Play className="size-3 fill-current" /></button>
                <SongMenu song={{ ...track, artworkUrl: art }} />
              </div>
            );
          })}
          {searching && <p role="status" className="p-3 text-xs text-white/60">Searching...</p>}
          {!searching && !trackMatches.length && !artistNames.length && <p role="status" className="p-3 text-xs text-white/60">{searchFailed ? "Catalog unavailable" : "No matching tracks or artists"}</p>}
        </div>
      )}
    </div>
  );

  return (
    <div className="relative min-h-screen text-[#F7F6FF] overflow-x-clip pb-28">
      <VibeBackdrop palette={DEFAULT_VIBE_PALETTE} isPlaying={false} energyLevel={0.5} />

      {/* FLOATING TOP BAR (with integrated search bar & filter button) */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-2.5 pb-1">
        <div ref={filterMenuRef} className="max-w-[1220px] mx-auto relative space-y-2">
          <div className="rounded-full liquid-glass px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2.5 sm:gap-3">
            <Link href="/" aria-label="Back to MUSIROC Studio" className="shrink-0">
              <MusirocLogo />
            </Link>

            <div className="hidden min-w-0 flex-1 md:block md:max-w-xl">{searchBox}</div>

            {/* Right controls: Filter Section Button + Compact Breadcrumb */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                aria-expanded={filterOpen}
                aria-haspopup="true"
                aria-controls="shows-filter-panel"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full h-9 px-3 sm:px-3.5 border font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0",
                  filterOpen || hubFilter !== "ALL"
                    ? "bg-[#C8FF00] border-[#C8FF00] text-[#06040D]"
                    : "bg-white/[0.08] border-white/14 text-[#F7F6FF] hover:bg-white/[0.14]"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="truncate max-w-[100px] sm:max-w-[130px]">
                  {hubFilter === "ALL" ? "Filter" : activeFilterLabel}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    filterOpen && "rotate-180"
                  )}
                />
              </button>

              {/* Breadcrumb Trail */}
              <nav
                aria-label="Shows Breadcrumb"
                className="hidden sm:flex items-center gap-1.5 font-mono text-[11px] text-[#B4ADC9] min-w-0"
              >
                <button
                  type="button"
                  onClick={() => openSeason(null)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 h-9 transition-colors cursor-pointer shrink-0",
                    !selectedSeason && !selectedPlaylist
                      ? "bg-white/[0.08] border border-white/12 text-white hover:bg-white/[0.14]"
                      : "hover:text-white hover:bg-white/10"
                  )}
                >
                  <ListMusic className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Explore</span>
                </button>

                {selectedPlaylist && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-[#766F8E] shrink-0 hidden lg:inline" />
                    <span className="hidden lg:inline rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold px-2.5 py-1 truncate max-w-[160px]">
                      {selectedPlaylist.title}
                    </span>
                  </>
                )}

                {selectedSeason && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-[#766F8E] shrink-0 hidden lg:inline" />
                    <button
                      type="button"
                      onClick={() => openSeason(selectedSeason.id)}
                      className={cn(
                        "hidden lg:inline rounded-full px-2.5 py-1 truncate max-w-[140px] transition-colors cursor-pointer",
                        !selectedArtist
                          ? "bg-[#FF2E93] text-white font-extrabold"
                          : "hover:text-white hover:bg-white/10"
                      )}
                    >
                      {selectedSeason.seasonNumber}
                    </button>
                  </>
                )}

                {selectedArtist && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-[#766F8E] shrink-0 hidden xl:inline" />
                    <span className="hidden xl:inline rounded-full bg-[#00F0FF] text-[#06040D] font-extrabold px-2.5 py-1 truncate max-w-[130px]">
                      {selectedArtist.name}
                    </span>
                  </>
                )}
              </nav>
            </div>
          </div>

          <div className="md:hidden">{searchBox}</div>

          {/* Filter Section Dropdown Panel */}
          {filterOpen && (
            <div
              id="shows-filter-panel"
              role="region"
              aria-label="Collection category filters"
              className="md:absolute md:right-0 md:top-full md:mt-2 md:w-[540px] rounded-2xl liquid-glass border border-white/18 bg-[#0C0818]/92 backdrop-blur-2xl p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.65)] animate-fade-in z-50"
            >
              <div className="flex items-center justify-between mb-2.5 px-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B4ADC9]">
                  Filter Collections &amp; Genres
                </span>
                {hubFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => {
                      setHubFilter("ALL");
                      setFilterOpen(false);
                      if (selectedPlaylist || selectedSeason) router.push("/shows");
                    }}
                    className="font-mono text-[10px] text-[#C8FF00] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {hubFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setHubFilter(chip.id);
                      setFilterOpen(false);
                      if (selectedPlaylist || selectedSeason) {
                        router.push("/shows");
                      }
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                      hubFilter === chip.id
                        ? "bg-[#C8FF00] border-[#C8FF00] text-[#06040D]"
                        : "bg-white/[0.06] border-white/12 text-[#D6D0E8] hover:text-white hover:bg-white/[0.14]"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 pt-2 sm:pt-3 space-y-5 animate-fade-in">
        {/* ================================================================= */}
        {/* PLAYLIST DETAIL VIEW (?playlist=<id>)                             */}
        {/* ================================================================= */}
        {selectedPlaylist && (
          <div className="space-y-6 animate-fade-in">
            <button
              type="button"
              onClick={() => openPlaylist(null)}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3.5 py-1.5 font-mono text-xs text-[#D6D0E8] hover:text-[#C8FF00] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Playlists, Collections &amp; Shows
            </button>

            <section
              className={cn(
                "rounded-3xl border border-white/15 bg-gradient-to-br p-6 sm:p-9 backdrop-blur-xl flex flex-col md:flex-row md:items-end justify-between gap-6",
                selectedPlaylist.accentGradient
              )}
            >
              <div className="flex items-start gap-5">
                <div
                  className="hidden sm:grid grid-cols-2 grid-rows-2 h-32 w-32 rounded-2xl overflow-hidden border border-white/20 bg-black/45 shrink-0 shadow-2xl gap-0.5 p-0.5"
                  style={{ boxShadow: `0 18px 48px ${selectedPlaylist.coverAccent}33` }}
                >
                  {selectedPlaylist.tracks.slice(0, 4).map((t) => {
                    const art = artworkMap[t.query];
                    return art ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={t.query}
                        src={art}
                        alt={t.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        key={t.query}
                        className="h-full w-full flex items-center justify-center bg-white/[0.08]"
                      >
                        <Disc3 className="h-5 w-5 opacity-60" style={{ color: selectedPlaylist.coverAccent }} />
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider",
                        selectedPlaylist.pillClass
                      )}
                    >
                      {selectedPlaylist.badge}
                    </span>
                    <span className="font-mono text-[11px] text-[#D6D0E8]">
                      {selectedPlaylist.category} · {selectedPlaylist.tracks.length} tracks
                    </span>
                  </div>
                  <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-5xl font-extrabold tracking-[-0.04em] text-white leading-[1.02]">
                    {selectedPlaylist.title}
                  </h1>
                  <p className="text-sm sm:text-base text-[#E2DCF2] max-w-xl">
                    {selectedPlaylist.subtitle}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedPlaylist.moodTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-black/35 border border-white/15 px-2.5 py-0.5 font-mono text-[10px] text-white/90"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {selectedPlaylist.tracks[0] && (
                <button
                  type="button"
                  onClick={() => playSongQuery(selectedPlaylist.tracks[0].query)}
                  className="h-12 px-7 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shrink-0 self-start md:self-auto acid-shadow"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Play First Track
                </button>
              )}
            </section>

            <div className="flex items-center justify-between gap-3 px-1">
              <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#B4ADC9]">
                Tracklist ({filteredPlaylistTracks.length})
              </div>
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText("")}
                  className="font-mono text-[11px] text-[#C8FF00] hover:underline cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>

            <div className="rounded-3xl liquid-glass p-2 sm:p-3 divide-y divide-white/[0.07]">
              {filteredPlaylistTracks.map((track, idx) => (
                <div
                  key={`${track.title}-${track.artist}`}
                  className="group flex items-center gap-3 sm:gap-4 px-3 py-3 rounded-2xl hover:bg-white/[0.08] transition-colors"
                >
                  <span className="w-6 text-center font-mono text-xs font-bold text-[#766F8E] group-hover:text-[#C8FF00] shrink-0">
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="h-10 w-10 rounded-lg overflow-hidden bg-white/10 border border-white/12 shrink-0 flex items-center justify-center">
                    {artworkMap[track.query] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={artworkMap[track.query] as string}
                        alt={track.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Disc3 className="h-4 w-4 text-[#C8FF00]/75" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => playSongQuery(track.query)} className="block w-full truncate text-left text-sm font-bold hover:text-[#C8FF00] sm:text-base">{track.title}</button>
                    <div className="truncate text-xs text-[#B4ADC9]">
                      <ArtistCredits artist={track.artist} />
                      {track.year && " · " + track.year}
                    </div>
                  </div>

                  {track.vibe && (
                    <span className="hidden sm:inline rounded-full bg-white/[0.07] border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-[#D6D0E8] shrink-0">
                      {track.vibe}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => playSongQuery(track.query)}
                    aria-label={`Play ${track.title}`}
                    className="h-9 w-9 rounded-full bg-white/10 group-hover:bg-[#C8FF00] text-white group-hover:text-[#06040D] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                  </button>
                  <SongMenu song={{ ...track, artworkUrl: artworkMap[track.query] }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* LEVEL 1: PLAYLISTS, COLLECTIONS, LIVE CHARTS & REALITY SHOWS      */}
        {/* ================================================================= */}
        {!selectedSeason && !selectedPlaylist && (
          <>
            <section className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-8 px-0.5 sm:px-1">
              <div className="space-y-1.5 sm:space-y-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93] text-white px-2.5 sm:px-3 py-0.5 sm:py-1 font-mono text-[8.5px] sm:text-[10px] font-bold uppercase tracking-[0.08em] sm:tracking-[0.13em] -rotate-1 pink-shadow">
                  <ListMusic className="h-3 w-3 shrink-0" />
                  <span className="sm:hidden">Playlists · Charts · Shows</span>
                  <span className="hidden sm:inline">Playlists · Moods · Languages · Live Charts · Shows</span>
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-[22px] sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.04em] leading-[0.98] text-white break-words">
                  PLAYLISTS &amp;{" "}
                  <span className="text-[#C8FF00] drop-shadow-[0_0_24px_rgba(200,255,0,0.3)]">
                    COLLECTIONS.
                  </span>
                </h1>
              </div>

              <p className="text-[11px] sm:text-sm text-[#B4ADC9] max-w-md md:text-right leading-relaxed">
                Browse {MUSIC_COLLECTIONS.length} playlists, explore live charts or search for a song to open it in Studio.
              </p>
            </section>

            <nav aria-label="Browse music" className="flex gap-2 overflow-x-auto pb-2">
              {hubFilterChips.map(chip => (
                <button key={chip.id} type="button" aria-pressed={hubFilter === chip.id}
                  onClick={() => setHubFilter(chip.id)}
                  className={cn("shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
                    hubFilter === chip.id ? "border-[#C8FF00] bg-[#C8FF00] text-black" : "border-white/10 bg-white/5 hover:bg-white/15")}>
                  {chip.label}
                </button>
              ))}
            </nav>

            {searching && (
              <p role="status" className="flex items-center gap-2 text-sm text-white/70">
                <Loader2 className="size-4 animate-spin" /> Searching the song catalog...
              </p>
            )}
            {searchFailed && (
              <div role="alert" className="flex items-center gap-3 text-sm text-white/75">
                Song search is temporarily unavailable.
                <button type="button" className="text-[#C8FF00]" onClick={() => setFilterText("")}>Clear search</button>
              </div>
            )}
            {trackMatches.length > 0 && (
              <section aria-label="Matching songs" className="space-y-3">
                <h2 className="text-lg font-bold">Songs ({trackMatches.length})</h2>
                <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {trackMatches.map(track => (
                    <div key={searchKey(track.title + " " + track.artist)}
                      className="group flex min-w-0 items-center gap-3 rounded-xl bg-white/5 p-3 text-left hover:bg-white/10">
                      <button type="button" aria-label={`Play ${track.title}`} onClick={() => playSongQuery(track.query)} className="grid size-9 shrink-0 place-items-center rounded-full bg-[#C8FF00]/10 text-[#C8FF00] group-hover:bg-[#C8FF00] group-hover:text-black">
                        <Play className="size-4 fill-current" />
                      </button>
                      <div className="min-w-0">
                        <button type="button" onClick={() => playSongQuery(track.query)} className="block max-w-full truncate text-sm font-bold">{track.title}</button>
                        <div className="truncate text-xs text-white/60"><ArtistCredits artist={track.artist} /></div>
                      </div>
                      <SongMenu song={track} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* LIVE TRENDING IN INDIA VIDEO SONGS */}
            {hubFilter === "ALL" && !qNorm && (liveVideos.length > 0 || liveTopIndia.length > 0) && (
              <section className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#C8FF00]">
                    <TrendingUp className="h-4 w-4" />
                    {liveVideos.length ? "Trending Live Video Songs" : "India Top Songs"} ({trendingCount})
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadTrending(true)}
                    disabled={refreshingTrending}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-[#C8FF00] hover:text-[#06040D] border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6D0E8] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={cn("h-3 w-3", refreshingTrending && "animate-spin")} />
                    {refreshingTrending ? "Updating" : "Refresh"}
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {(liveVideos.length > 0
                    ? liveVideos.slice(0, trendingLimit).map((v) => ({
                        key: v.videoId,
                        song: { title: v.title, artist: v.channelName, youtubeVideoId: v.videoId, artworkUrl: v.thumbnailUrl },
                        title: v.title,
                        sub: `${v.channelName} · ${v.viewsLabel}`,
                        img: v.thumbnailUrl,
                        dur: v.duration,
                        query: v.query,
                        tag: `#${String(v.rank).padStart(2, "0")}`,
                      }))
                    : liveTopIndia.slice(0, trendingLimit).map((t) => ({
                        key: t.id,
                        song: t,
                        title: t.title,
                        sub: t.artist,
                        img: t.artworkUrl,
                        dur: null as string | null,
                        query: t.query,
                        tag: `#${String(t.rank).padStart(2, "0")}`,
                      }))
                  ).map((item) => (
                    <div key={item.key} className="relative min-w-0">
                      <button
                        type="button"
                        onClick={() => playSongQuery(item.query)}
                        className="group h-full w-full min-w-0 rounded-2xl liquid-glass overflow-hidden text-left border border-white/12 hover:border-[#C8FF00]/65 transition-all cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-video w-full bg-black/50 overflow-hidden">
                          {item.img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              loading="lazy"
                              src={item.img}
                              alt={item.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center">
                              <Disc3 className="h-7 w-7 text-[#C8FF00]" />
                            </div>
                          )}
                          <span className="absolute top-1.5 left-1.5 rounded-full bg-[#E30613] text-white px-1.5 py-0.5 font-mono text-[9px] font-bold">
                            {item.tag}
                          </span>
                          {item.dur && (
                            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-white">
                              {item.dur}
                            </span>
                          )}
                        </div>
                        <div className="p-2 sm:p-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
                          <div className="min-w-0">
                            <div className="text-[11.5px] sm:text-[13px] font-bold text-white group-hover:text-[#C8FF00] truncate">
                              {item.title}
                            </div>
                            <div className="text-[9.5px] sm:text-[10.5px] text-[#B4ADC9] truncate mt-0.5">
                              {item.sub}
                            </div>
                          </div>
                          <span className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-white/10 group-hover:bg-[#C8FF00] text-white group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                            <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                          </span>
                        </div>
                      </button>
                      <div className="absolute right-2 top-2"><SongMenu song={item.song} /></div>
                    </div>
                  ))}
                </div>
                {trendingCount > 20 && (
                  <button
                    type="button"
                    aria-expanded={showAllTrending}
                    onClick={() => setShowAllTrending(value => !value)}
                    className="mx-auto flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2 text-sm font-semibold hover:border-[#C8FF00] hover:text-[#C8FF00]"
                  >
                    {showAllTrending ? "Show fewer songs" : `Show all ${trendingCount} songs`}
                    <ChevronDown className={cn("size-4", showAllTrending && "rotate-180")} />
                  </button>
                )}
              </section>
            )}

            {/* DENSE SPOTIFY-STYLE CURATED PLAYLIST COLLECTIONS (4-col 2x2 cover collages!) */}
            {filteredPlaylists.length > 0 && (
              <section id="collections" className="scroll-mt-40 space-y-3.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#B4ADC9]">
                    <ListMusic className="h-4 w-4 text-[#00F0FF]" />
                    Curated Playlists &amp; Collections ({filteredPlaylists.length})
                  </div>
                  <span className="font-mono text-[10px] text-[#766F8E]">
                    {filteredPlaylists.reduce((sum, p) => sum + p.tracks.length, 0)} playlist tracks
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                  {visiblePlaylists.map((playlist) => (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() => openPlaylist(playlist.id)}
                      className={cn(
                        "group relative rounded-2xl border border-white/14 bg-gradient-to-br p-3 text-left transition-all duration-200 cursor-pointer overflow-hidden backdrop-blur-xl flex flex-col",
                        "hover:-translate-y-1 hover:border-[#C8FF00]/70 active:scale-[0.99]",
                        playlist.accentGradient
                      )}
                    >
                      {/* Real 2x2 Spotify-style Album Cover Collage */}
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black/45 grid grid-cols-2 grid-rows-2 gap-0.5 p-0.5 border border-white/10">
                        {playlist.tracks.slice(0, 4).map((t) => {
                          const art = artworkMap[t.query];
                          return art ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={t.query}
                              src={art}
                              alt={t.title}
                              className="h-full w-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                            />
                          ) : (
                            <div
                              key={t.query}
                              className="h-full w-full flex items-center justify-center bg-white/[0.06]"
                            >
                              <Disc3
                                className="h-5 w-5 opacity-55"
                                style={{ color: playlist.coverAccent }}
                              />
                            </div>
                          );
                        })}

                        <span
                          className={cn(
                            "absolute top-2 left-2 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-extrabold uppercase tracking-wider shadow",
                            playlist.pillClass
                          )}
                        >
                          {playlist.badge}
                        </span>

                        <span className="absolute bottom-2 right-2 h-9 w-9 rounded-full bg-[#C8FF00] text-[#06040D] inline-flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all">
                          <Play className="h-4 w-4 fill-current ml-0.5" />
                        </span>
                      </div>

                      <div className="mt-2.5 px-0.5 min-w-0 flex-1 flex flex-col">
                        <h2 className="font-[family-name:var(--font-display)] text-[13px] sm:text-[13.5px] leading-snug font-extrabold text-white tracking-tight group-hover:text-[#C8FF00] transition-colors line-clamp-2">
                          {playlist.title}
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#D6D0E8]/85 leading-snug line-clamp-1">
                          {Array.from(
                            new Set(
                              playlist.tracks
                                .map((t) => t.artist.split(/[,&]/)[0]?.trim())
                                .filter((name): name is string => Boolean(name))
                            )
                          )
                            .slice(0, 3)
                            .join(", ")}
                        </p>
                        <div className="mt-auto pt-2 flex items-center justify-between font-mono text-[9.5px] text-[#B4ADC9]">
                          <span>{playlist.category}</span>
                          <span className="text-white/90">{playlist.tracks.length} songs</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                {filteredPlaylists.length > pageSize && (
                  <nav aria-label="Playlist pages" className="flex justify-center gap-2">
                    {Array.from({ length: Math.ceil(filteredPlaylists.length / pageSize) }, (_, index) => (
                      <button key={index} type="button" aria-label={`Playlist page ${index + 1}`}
                        aria-current={index === page ? "page" : undefined}
                        onClick={() => {
                          setBrowse({ filter, page: index });
                          document.getElementById("collections")?.scrollIntoView();
                        }}
                        className={cn("size-10 rounded-full text-sm font-bold", index === page ? "bg-[#C8FF00] text-black" : "bg-white/5 hover:bg-white/15")}>
                        {index + 1}
                      </button>
                    ))}
                  </nav>
                )}
              </section>
            )}

            {/* EXISTING INDIAN RAP REALITY SHOWS & SEASONS (100% preserved!) */}
            {filteredSeasons.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#B4ADC9]">
                    <Tv className="h-4 w-4 text-[#FF2E93]" />
                    Reality Shows &amp; Seasons ({filteredSeasons.length})
                  </div>
                  <div className="inline-flex flex-wrap justify-center rounded-full liquid-glass p-1">
                    {(["ALL", "Legacy", "MTV Hustle", "Red Bull 64 Bars"] as const).map((fam) => (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => setFamilyFilter(fam)}
                        className={cn(
                          "px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer",
                          familyFilter === fam
                            ? "bg-[#C8FF00] text-[#06040D]"
                            : "text-[#B4ADC9] hover:text-white"
                        )}
                      >
                        {fam === "ALL" ? "All Shows" : fam}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSeasons.map((season) => (
                <button
                  key={season.id}
                  type="button"
                  onClick={() => openSeason(season.id)}
                  className={cn(
                    "group relative rounded-3xl border border-white/14 bg-gradient-to-br p-6 text-left transition-all duration-200 cursor-pointer overflow-hidden backdrop-blur-xl",
                    "hover:-translate-y-1 hover:border-[#C8FF00]/70 active:scale-[0.99]",
                    season.accentGradient
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider -rotate-1 inline-block",
                        season.pillClass
                      )}
                    >
                      {season.seasonNumber} · {season.year}
                    </span>
                    <span className="font-mono text-[10px] text-[#D6D0E8]">
                      {season.artists.length} Artists →
                    </span>
                  </div>

                  <h2 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-extrabold text-white tracking-tight group-hover:text-[#C8FF00] transition-colors">
                    {season.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#D6D0E8] leading-relaxed line-clamp-2">
                    {season.subtitle}
                  </p>

                  {/* Winner & Judges strip */}
                  <div className="mt-4 pt-3.5 border-t border-white/12 space-y-2">
                    {season.winner && (
                      <div className="flex items-center gap-2 text-xs">
                        <Crown className="h-3.5 w-3.5 text-[#C8FF00] shrink-0" />
                        <span className="text-[#B4ADC9]">Winner:</span>
                        <span className="font-bold text-white truncate">{season.winner}</span>
                        {season.runnerUp && (
                          <span className="text-[#766F8E] truncate">· 2nd: {season.runnerUp}</span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-[#B4ADC9]">
                      <Users className="h-3.5 w-3.5 text-[#00F0FF] shrink-0" />
                      <span className="truncate">
                        {season.judges.join(", ")}
                        {season.squadBosses?.length
                          ? ` · Bosses: ${season.squadBosses.join(", ")}`
                          : ""}
                      </span>
                    </div>
                  </div>

                  {/* Artist Preview Chips */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {season.artists.slice(0, 5).map((a) => (
                      <span
                        key={a.slug}
                        className="rounded-full bg-black/40 border border-white/12 px-2.5 py-0.5 font-mono text-[10px] text-[#E8E4F8]"
                      >
                        {a.name.split(" (")[0]}
                      </span>
                    ))}
                    {season.artists.length > 5 && (
                      <span className="rounded-full bg-black/30 px-2 py-0.5 font-mono text-[10px] text-[#B4ADC9]">
                        +{season.artists.length - 5}
                      </span>
                    )}
                  </div>
                </button>
              ))}
                </div>
              </section>
            )}

            {!searching && !searchFailed && !trackMatches.length && !artistNames.length && !filteredPlaylists.length && !filteredSeasons.length && (
              <div className="rounded-3xl liquid-glass p-10 text-center space-y-2">
                <p className="text-sm text-[#B4ADC9]">
                  No song, playlist, or show matched &ldquo;{filterText}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilterText("");
                    setHubFilter("ALL");
                    setFamilyFilter("ALL");
                  }}
                  className="rounded-full bg-[#C8FF00] text-[#06040D] px-4 py-1.5 font-mono text-xs font-extrabold cursor-pointer"
                >
                  Show All Collections
                </button>
              </div>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* LEVEL 2: INSIDE A SEASON — ANTHEMS + EVERY ARTIST IN THIS SEASON  */}
        {/* ================================================================= */}
        {selectedSeason && !selectedArtist && (
          <div className="space-y-7 animate-fade-in">
            <button
              type="button"
              onClick={() => openSeason(null)}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3.5 py-1.5 font-mono text-xs text-[#D6D0E8] hover:text-[#C8FF00] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Shows &amp; Seasons
            </button>

            {/* Season Album Banner */}
            <section
              className={cn(
                "rounded-3xl border border-white/15 bg-gradient-to-br p-6 sm:p-8 backdrop-blur-xl",
                selectedSeason.accentGradient
              )}
            >
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={cn(
                    "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider",
                    selectedSeason.pillClass
                  )}
                >
                  {selectedSeason.seasonNumber} · {selectedSeason.year}
                </span>
                <span className="rounded-full bg-black/40 border border-white/15 px-3 py-0.5 font-mono text-[10px] text-[#D6D0E8]">
                  {selectedSeason.network}
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                {selectedSeason.title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#E8E4F8] max-w-3xl leading-relaxed">
                {selectedSeason.description}
              </p>

              <div className="mt-5 flex flex-wrap gap-3 font-mono text-xs">
                {selectedSeason.winner && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 border border-[#C8FF00]/45 px-3.5 py-1.5 text-[#C8FF00]">
                    <Crown className="h-3.5 w-3.5" />
                    Winner: {selectedSeason.winner}
                  </span>
                )}
                {selectedSeason.runnerUp && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 border border-[#FF2E93]/45 px-3.5 py-1.5 text-[#FF8AC2]">
                    Runner-Up: {selectedSeason.runnerUp}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 border border-white/12 px-3.5 py-1.5 text-[#D6D0E8]">
                  Judges: {selectedSeason.judges.join(", ")}
                </span>
                {selectedSeason.squadBosses && selectedSeason.squadBosses.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 border border-white/12 px-3.5 py-1.5 text-[#7CF7FF]">
                    Squad Bosses: {selectedSeason.squadBosses.join(", ")}
                  </span>
                )}
              </div>

              {/* Season Anthems — Instant 1-Click Play & Decode */}
              <div className="mt-6 pt-5 border-t border-white/12">
                <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00] mb-3">
                  <Flame className="h-3.5 w-3.5 text-[#FF2E93]" />
                  Top Season Anthems — Tap to Play &amp; Decode Live
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {selectedSeason.anthems.map((anthem) => (
                    <Link
                      key={anthem.query}
                      href={`/?q=${encodeURIComponent(anthem.query)}`}
                      className="group flex items-center justify-between gap-3 rounded-2xl bg-black/45 hover:bg-black/65 border border-white/12 hover:border-[#C8FF00]/65 px-3.5 py-3 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-white group-hover:text-[#C8FF00] truncate">
                          {anthem.title}
                        </div>
                        {anthem.tag && (
                          <div className="text-[11px] text-[#B4ADC9] truncate">{anthem.tag}</div>
                        )}
                      </div>
                      <span className="h-8 w-8 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* EVERY ARTIST IN THIS SEASON */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    In-Season Roster ({filteredSeasonArtists.length} Artists)
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
                    Pick an Artist to Open Their Season Album
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-[#766F8E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={160}
                value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Filter artists or songs..."
                    aria-label="Filter contestants in season"
                    className="w-full h-9 rounded-full liquid-glass pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#00F0FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSeasonArtists.map((artist) => (
                  <button
                    key={artist.slug}
                    type="button"
                    onClick={() => openArtist(selectedSeason.id, artist.slug)}
                    className="group rounded-3xl liquid-glass p-5 text-left border border-white/12 hover:border-[#00F0FF]/65 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider",
                            BADGE_TONE_CLASSES[artist.badgeTone]
                          )}
                        >
                          {artist.badge}
                        </span>
                        <span className="font-mono text-[10px] text-[#B4ADC9]">
                          {artist.tracks.length} Show Tracks →
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-3">
                        <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#FF2E93]/30 to-[#00F0FF]/25 border border-white/15 flex items-center justify-center shrink-0">
                          <Mic2 className="h-5 w-5 text-[#C8FF00]" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                            {artist.name}
                          </h3>
                          <div className="text-xs text-[#B4ADC9] truncate">
                            {artist.city}
                            {artist.squad ? ` · ${artist.squad}` : ""}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-[#D6D0E8]">{artist.style}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                      {artist.tracks.slice(0, 3).map((t) => (
                        <span
                          key={t.title}
                          className="rounded-full bg-white/[0.07] border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-[#E8E4F8] truncate max-w-[160px]"
                        >
                          ♪ {t.title}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* LEVEL 3: INSIDE AN ARTIST — SEASON ALBUM + LIVE DISCOGRAPHY       */}
        {/* ================================================================= */}
        {selectedSeason && selectedArtist && (
          <div className="space-y-7 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => openSeason(selectedSeason.id)}
                className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3.5 py-1.5 font-mono text-xs text-[#D6D0E8] hover:text-[#C8FF00] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to {selectedSeason.title}
              </button>

              <Link
                href={`/artists?artist=${encodeURIComponent(
                  selectedArtist.name.replace(/\s*\([^)]*\)/g, "").trim()
                )}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#00F0FF]/15 hover:bg-[#00F0FF] text-[#7CF7FF] hover:text-[#06040D] border border-[#00F0FF]/50 px-4 py-1.5 font-mono text-xs font-extrabold transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                All songs &amp; artist stats →
              </Link>
            </div>

            {/* Artist Season Album Header */}
            <section
              className={cn(
                "rounded-3xl border border-white/15 bg-gradient-to-br p-6 sm:p-8 backdrop-blur-xl",
                selectedSeason.accentGradient
              )}
            >
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={cn(
                    "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider",
                    BADGE_TONE_CLASSES[selectedArtist.badgeTone]
                  )}
                >
                  {selectedArtist.badge}
                </span>
                <span className="rounded-full bg-black/45 border border-white/15 px-3 py-0.5 font-mono text-[10px] text-[#E8E4F8]">
                  {selectedSeason.title} ({selectedSeason.year})
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                <ArtistCredits artist={selectedArtist.name.replace(/\s*\([^)]*\)/g, "").trim()} />
              </h1>
              <p className="mt-2 text-sm text-[#E8E4F8]">
                {selectedArtist.style} · {selectedArtist.city}
                {selectedArtist.squad ? ` · ${selectedArtist.squad}` : ""}
              </p>
            </section>

            {/* SECTION A: CURATED SEASON SHOW ALBUM TRACKS */}
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
                    {selectedSeason.seasonNumber} Show Album
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    Signature Show Tracks — Tap to Play &amp; Decode
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#B4ADC9]">
                  {selectedArtist.tracks.length} Tracks
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedArtist.tracks.map((track, idx) => (
                  <Link
                    key={track.query}
                    href={`/?q=${encodeURIComponent(track.query)}`}
                    className="group flex items-center gap-3.5 rounded-2xl bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-[#C8FF00]/65 p-3.5 transition-all"
                  >
                    <span className="font-mono text-xs font-bold text-[#766F8E] w-6 text-center shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#C8FF00]/20 to-[#FF2E93]/20 border border-white/12 flex items-center justify-center shrink-0">
                      <Disc3 className="h-5 w-5 text-[#C8FF00]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-base font-extrabold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                        {track.title}
                      </div>
                      <div className="text-xs text-[#B4ADC9] truncate">
                        {selectedArtist.name}
                        {track.tag ? ` · ${track.tag}` : ""}
                      </div>
                    </div>
                    <span className="h-9 w-9 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-all">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* SECTION B: LIVE MULTI-CATALOG ALBUMS & FULL DISCOGRAPHY */}
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    Live Multi-Catalog Feed
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    Songs by {selectedArtist.name.split(" (")[0]}
                  </h2>
                </div>
                {loadingLiveTracks && <Loader2 className="h-4 w-4 text-[#00F0FF] animate-spin" />}
              </div>

              {loadingLiveTracks ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="h-16 rounded-2xl shimmer-bar" />
                  <div className="h-16 rounded-2xl shimmer-bar" />
                  <div className="h-16 rounded-2xl shimmer-bar" />
                </div>
              ) : liveTracks.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {liveTracks.map((song) => (
                    <div key={song.id} className="flex min-w-0 items-center gap-1">
                      <Link
                        href={`/?q=${encodeURIComponent(`${song.title} ${song.artist}`)}`}
                        className="group min-w-0 flex-1 flex items-center gap-3 rounded-2xl bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-[#00F0FF]/60 p-3 transition-all"
                      >
                        {song.artworkUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            loading="lazy"
                            src={song.artworkUrl}
                            alt={song.title}
                            className="h-12 w-12 rounded-xl object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                            <Disc3 className="h-5 w-5 text-[#00F0FF]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-white group-hover:text-[#00F0FF] truncate">
                              {song.title}
                            </span>
                            {song.releaseYear && <span className="text-xs text-white/50">{song.releaseYear}</span>}
                          </div>
                          <div className="text-[11px] text-[#B4ADC9] truncate">
                            {song.album || song.artist}
                          </div>
                        </div>
                        <span className="h-8 w-8 rounded-full bg-white/10 group-hover:bg-[#00F0FF] text-white group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        </span>
                      </Link>
                      <SongMenu song={song} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#B4ADC9]">
                  Tap any of the curated show tracks above to play full audio &amp; decode bars
                  live in MUSIROC Studio.
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      <FloatingDock />
    </div>
  );
}

export default function ShowsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#06040D] flex items-center justify-center font-mono text-xs text-[#C8FF00]">
          Loading Indian Rap Shows…
        </div>
      }
    >
      <ShowsHubContent />
    </React.Suspense>
  );
}
