import { NextRequest, NextResponse } from "next/server";
import ytSearch from "yt-search";

export const dynamic = "force-dynamic";

export interface TopIndiaTrack {
  rank: number;
  id: string;
  title: string;
  artist: string;
  artworkUrl: string | null;
  genre: string | null;
  query: string;
}

export interface TrendingMusicVideo {
  rank: number;
  videoId: string;
  title: string;
  channelName: string;
  views: number;
  viewsLabel: string;
  ago: string | null;
  duration: string | null;
  thumbnailUrl: string;
  query: string;
}

export interface TopIndiaResponse {
  source: string;
  videosSource: "youtube-api" | "youtube-live" | "fallback";
  updatedAt: string;
  chartTracks?: TopIndiaTrack[];
  tracks: TopIndiaTrack[];
  mostPlayed: TopIndiaTrack[];
  trendingVideos: TrendingMusicVideo[];
}

interface AppleRssSong {
  id?: string;
  name?: string;
  artistName?: string;
  artworkUrl100?: string;
  genres?: { name?: string }[];
}

interface AppleRssPayload {
  feed?: {
    updated?: string;
    results?: AppleRssSong[];
  };
}

interface YtApiVideoItem {
  id?: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
  statistics?: {
    viewCount?: string;
  };
  contentDetails?: {
    duration?: string;
  };
}

const TRENDING_LIMIT = 50;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 min short TTL for fresh live updates
let cache: { expiresAt: number; payload: TopIndiaResponse } | null = null;

function formatViews(views: number): string {
  if (!Number.isFinite(views) || views <= 0) return "Trending";
  if (views >= 1_000_000_000) return `${(views / 1_000_000_000).toFixed(1)}B views`;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K views`;
  return `${views} views`;
}

function parseIsoDuration(iso?: string): string | null {
  if (!iso) return null;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return null;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function cleanVideoQuery(title: string, channel: string): string {
  const head = title.split(/\s*[|•]\s*/)[0] || title;
  const stripped = head
    .replace(/\([^)]*(official|video|lyric|audio|4k|8k|hd|full|visualizer|teaser)[^)]*\)/gi, "")
    .replace(/\[[^\]]*(official|video|lyric|audio|4k|8k|hd|full)[^\]]*\]/gi, "")
    .replace(/\b(official music video|official video song|official video|video song|full video|8k|4k|hd)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = stripped.length >= 3 ? stripped : head.trim();
  return channel && !base.toLowerCase().includes(channel.toLowerCase().split(" ")[0] || "___")
    ? `${base} ${channel}`
    : base;
}

const EXCLUDE_TITLE_RE =
  /\b(jukebox|playlist|mashup|nonstop|non-stop|compilation|back to back|status|ringtone|reaction|making of|behind the scenes|teaser|trailer|shorts|#shorts|slowed|reverb|lofi flip|chipmunk|karaoke)\b/i;

async function fetchTrendingVideosFromApi(apiKey: string): Promise<TrendingMusicVideo[]> {
  const url =
    "https://www.googleapis.com/youtube/v3/videos" +
    `?part=snippet,statistics,contentDetails&chart=mostPopular&videoCategoryId=10&regionCode=IN&maxResults=${TRENDING_LIMIT}&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) throw new Error(`YouTube Data API HTTP ${res.status}`);
  const data = (await res.json()) as { items?: YtApiVideoItem[] };
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .filter((it) => it.id && it.snippet?.title && !EXCLUDE_TITLE_RE.test(it.snippet.title))
    .slice(0, TRENDING_LIMIT)
    .map((it, idx) => {
      const videoId = String(it.id);
      const title = String(it.snippet?.title || "").trim();
      const channelName = String(it.snippet?.channelTitle || "YouTube").trim();
      const views = Number(it.statistics?.viewCount || 0);
      const thumb =
        it.snippet?.thumbnails?.medium?.url ||
        it.snippet?.thumbnails?.high?.url ||
        it.snippet?.thumbnails?.default?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      return {
        rank: idx + 1,
        videoId,
        title,
        channelName,
        views,
        viewsLabel: formatViews(views),
        ago: it.snippet?.publishedAt ? it.snippet.publishedAt.slice(0, 10) : null,
        duration: parseIsoDuration(it.contentDetails?.duration),
        thumbnailUrl: thumb,
        query: cleanVideoQuery(title, channelName),
      };
    });
}

async function fetchTrendingVideosFallback(
  topTracks: TopIndiaTrack[]
): Promise<TrendingMusicVideo[]> {
  const seedQueries = [
    "trending official music video india 2026",
    "new hindi bollywood official video song trending",
    "new punjabi official music video trending",
    "trending tamil telugu official video song 2026",
  ];
  // Mix in top 4 live India songs for guaranteed fresh relevance
  for (const t of topTracks.slice(0, 4)) {
    seedQueries.push(`${t.query} official video`);
  }

  const settled = await Promise.allSettled(seedQueries.map((q) => ytSearch(q)));
  const seen = new Set<string>();
  const collected: TrendingMusicVideo[] = [];

  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const list = Array.isArray(s.value?.videos) ? s.value.videos : [];
    for (const v of list.slice(0, 20)) {
      if (!v.videoId || seen.has(v.videoId)) continue;
      if (EXCLUDE_TITLE_RE.test(v.title)) continue;
      const secs = v.seconds ?? v.duration?.seconds ?? 0;
      if (secs > 0 && (secs < 95 || secs > 480)) continue;
      const ago = (v.ago || "").toLowerCase();
      // Prefer fresh trending uploads (days / weeks / months, skip multi-year old reuploads)
      if (/\b(2|3|4|5|6|7|8|9|10)\s*y\b/.test(ago) || /years? ago/.test(ago)) continue;
      seen.add(v.videoId);
      const views = Number(v.views || 0);
      collected.push({
        rank: 0,
        videoId: v.videoId,
        title: v.title,
        channelName: v.author?.name || "YouTube",
        views,
        viewsLabel: formatViews(views),
        ago: v.ago || null,
        duration: v.timestamp || v.duration?.timestamp || null,
        thumbnailUrl: v.thumbnail || v.image || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        query: cleanVideoQuery(v.title, v.author?.name || ""),
      });
    }
  }

  // Deduplicate similar titles (e.g. Telugu/Hindi dupes of same release) & sort by real view count
  collected.sort((a, b) => b.views - a.views);
  const picked: TrendingMusicVideo[] = [];
  const usedKeys = new Set<string>();
  for (const item of collected) {
    const norm = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .slice(0, 3)
      .join(" ");
    if (usedKeys.has(norm)) continue;
    usedKeys.add(norm);
    picked.push({ ...item, rank: picked.length + 1 });
    if (picked.length >= TRENDING_LIMIT) break;
  }
  return picked;
}

export async function GET(req: NextRequest) {
  const bypassCache = req.nextUrl.searchParams.get("refresh") === "1";
  const now = Date.now();
  if (!bypassCache && cache && cache.expiresAt > now) {
    return NextResponse.json(cache.payload, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  let chartTracks: TopIndiaTrack[] = [];
  let tracks: TopIndiaTrack[] = [];
  let mostPlayed: TopIndiaTrack[] = [];
  let updatedAt = new Date().toISOString();

  try {
    const res = await fetch(
      "https://rss.applemarketingtools.com/api/v2/in/music/most-played/50/songs.json",
      {
        cache: "no-store",
        signal: AbortSignal.timeout(6500),
        headers: { Accept: "application/json" },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as AppleRssPayload;
      const rawList = Array.isArray(data.feed?.results) ? data.feed.results : [];
      const mapped: TopIndiaTrack[] = rawList
        .filter((item) => Boolean(item.name && item.artistName))
        .slice(0, TRENDING_LIMIT)
        .map((item, idx) => {
          const title = String(item.name || "").trim();
          const artist = String(item.artistName || "").trim();
          const cleanTitle = title.replace(/\s*\(From\s+"[^"]+"\)/i, "").trim() || title;
          const primaryArtist = artist.split(/[,&×]|feat\.?|ft\.?/i)[0]?.trim() || artist;
          const artworkUrl = item.artworkUrl100
            ? item.artworkUrl100.replace(/\/100x100bb\./, "/200x200bb.")
            : null;
          const genre = item.genres?.[0]?.name?.trim() || null;

          return {
            rank: idx + 1,
            id: String(item.id || `${idx + 1}`),
            title,
            artist,
            artworkUrl,
            genre: genre && genre !== "Music" ? genre : null,
            query: `${cleanTitle} ${primaryArtist}`,
          };
        });
      chartTracks = mapped;
      tracks = mapped.slice(0, 8);
      mostPlayed = mapped.slice(8, 16);
      updatedAt = new Date().toISOString();
    }
  } catch {
    if (cache) {
      tracks = cache.payload.tracks;
      mostPlayed = cache.payload.mostPlayed;
    }
  }

  let trendingVideos: TrendingMusicVideo[] = [];
  let videosSource: TopIndiaResponse["videosSource"] = "fallback";
  const ytKey = process.env.YOUTUBE_API_KEY?.trim();

  if (ytKey) {
    try {
      trendingVideos = await fetchTrendingVideosFromApi(ytKey);
      if (trendingVideos.length > 0) videosSource = "youtube-api";
    } catch {
      // Fall through cleanly to live yt-search
    }
  }

  if (trendingVideos.length === 0) {
    try {
      trendingVideos = await fetchTrendingVideosFallback(tracks);
      if (trendingVideos.length > 0) videosSource = "youtube-live";
    } catch {
      trendingVideos = cache?.payload.trendingVideos ?? [];
    }
  }

  const payload: TopIndiaResponse = {
    source: "Apple Music India",
    videosSource,
    updatedAt,
    tracks,
    chartTracks: trendingVideos.length ? undefined : chartTracks,
    mostPlayed,
    trendingVideos,
  };

  if (tracks.length > 0 || trendingVideos.length > 0) {
    cache = { expiresAt: now + CACHE_TTL_MS, payload };
  }

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
