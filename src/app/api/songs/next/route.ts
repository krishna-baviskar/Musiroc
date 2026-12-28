import { MUSIC_COLLECTIONS } from "@/lib/shows/music-collections";
import { inferMood, type Mood } from "@/lib/song-mood";
import { NextResponse } from "next/server";
import { z } from "zod";
import yts, { type VideoSearchResult } from "yt-search";
import type { PlayableSongResult } from "@/app/api/songs/search/route";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional().default(""),
  mood: z.enum(["heartbreak", "party", "romantic", "chill", "energetic", "devotional"]).nullish(),
  genre: z.string().trim().max(80).nullable().optional(),
  youtubeVideoId: z.string().max(40).nullable().optional(),
  excludeKeys: z.array(z.string().max(220)).max(60).optional().default([]),
});

interface Candidate {
  videoId: string;
  title: string;
  channelName: string;
  durationSec: number;
  views: number;
  thumbnailUrl: string | null;
  sourceQuery: string;
  sameArtistBoost: number;
}

interface YouTubeSearchResp {
  items?: Array<{ id?: { videoId?: string } }>;
  error?: { code?: number };
}

interface YouTubeVideosResp {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        maxres?: { url?: string };
        high?: { url?: string };
        medium?: { url?: string };
      };
    };
    contentDetails?: { duration?: string };
    statistics?: { viewCount?: string };
    status?: { embeddable?: boolean };
  }>;
}

interface ItunesSearchResp {
  results?: Array<{
    trackId?: number;
    trackName?: string;
    artistName?: string;
    collectionName?: string;
    releaseDate?: string;
    trackTimeMillis?: number;
    primaryGenreName?: string;
    artworkUrl100?: string;
    previewUrl?: string;
  }>;
}

const OFFICIAL_LABEL_HINTS = [
  "vevo",
  "t-series",
  "sony music",
  "saregama",
  "zee music",
  "yrf",
  "yash raj",
  "tips",
  "think music",
  "brown town",
  "speed records",
  "kalamkaar",
  "mass appeal",
  "def jam",
  "republic records",
  "interscope",
  "atlantic",
  "columbia",
  "warner",
  "universal music",
  "coke studio",
  "play dmf",
  "desi mel",
  "jass records",
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\$/g, "s")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, " ")
    .replace(
      /\((?:[^)]*(?:official|music\s*video|lyric|lyrics|audio|video|hd|4k|8k|full\s*song|from|feat\.?|ft\.?|visualizer|prod\.?)[^)]*)\)/gi,
      " "
    )
    .replace(/\s*\|.*$/g, "")
    .replace(/\s*-\s*(?:official|full\s*song|music\s*video|lyric|audio|4k|8k).*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function primaryArtistOf(raw: string): string {
  return (
    raw
      .split(/[,&\u00d7]|\s+x\s+|\bfeat\.?\b|\bft\.?\b/i)[0]
      ?.replace(/\|.*$/, "")
      .trim() || raw.trim()
  );
}

function parseIsoDurationSec(iso?: string): number {
  if (!iso) return 0;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

function isBadCandidateTitle(title: string, currentTitle: string): boolean {
  const lt = title.toLowerCase();
  const lcur = currentTitle.toLowerCase();
  if (/\b(?:covers?|mashups?|remix|compilation|playlist|medley|megamix|jukebox|reaction|karaoke|slowed|reverb)\b/i.test(title)) return true;
  const banned = [
    "reaction",
    "karaoke",
    "instrumental",
    "slowed",
    "reverb",
    "nightcore",
    "8d audio",
    "sped up",
    "1 hour",
    "one hour",
    "jukebox",
    "non stop",
    "nonstop",
    "full album",
    "mashup",
    "podcast",
    "interview",
    "trailer",
    "teaser",
    "shorts",
    "#shorts",
    "cover by",
    "guitar cover",
    "piano cover",
    "drum cover",
    "status",
    "whatsapp",
    "ringtone",
    "tutorial",
    "making of",
    "behind the scenes",
    "live concert",
  ];
  for (const term of banned) {
    if (!lcur.includes(term) && lt.includes(term)) return true;
  }
  return false;
}

function splitArtistAndSong(videoTitle: string, channelName: string, fallbackArtist: string) {
  const cleaned = cleanTitle(videoTitle);
  const dashSplit = cleaned.split(/\s+[–—-]\s+/);
  if (dashSplit.length >= 2) {
    const left = dashSplit[0].trim();
    const right = dashSplit.slice(1).join(" - ").trim();
    const chNorm = norm(channelName);
    if (norm(left) && chNorm.includes(norm(left).split(" ")[0] || "___")) {
      return { title: right || cleaned, artist: left };
    }
    return { title: left, artist: right || primaryArtistOf(channelName) || fallbackArtist };
  }
  return {
    title: cleaned || videoTitle.trim(),
    artist: primaryArtistOf(channelName) || fallbackArtist,
  };
}

const catalog = MUSIC_COLLECTIONS.flatMap(collection => collection.tracks.map(track => ({
  title: norm(track.title),
  artist: norm(primaryArtistOf(track.artist)),
  mood: inferMood(track.title, track.vibe) ?? inferMood(collection.moodTags.join(" ")),
  collection: collection.id,
})));

function contains(text: string, phrase: string) {
  return Boolean(phrase && (" " + text + " ").includes(" " + phrase + " "));
}

function scoreCandidate(c: Candidate, curTitleNorm: string, curArtistNorm: string, mood?: Mood, collection?: string): number {
  const lt = c.title.toLowerCase();
  const lc = c.channelName.toLowerCase();
  let score = c.sameArtistBoost;

  if (/\bofficial\s*(?:music\s*)?video\b/i.test(lt)) score += 26;
  else if (/\b(?:official\s*audio|lyric\s*video|official\s*visualizer)\b/i.test(lt)) score += 18;
  else if (/\bmusic\s*video\b/i.test(lt)) score += 12;

  if (OFFICIAL_LABEL_HINTS.some((h) => lc.includes(h))) score += 16;
  const text = norm(c.title + " " + c.channelName.replace(/vevo$/i, ""));
  const track = catalog.find(t => contains(text, t.title) && contains(text, t.artist));
  const candidateMood = track?.mood ?? inferMood(c.title);
  if (mood && candidateMood) score += mood === candidateMood ? 55 : -60;
  if (collection && track?.collection === collection) score += 18;
  if (contains(text, curArtistNorm)) score += 20;

  // High view count boosts genuinely beloved tracks (capped so relevance beats raw virality)
  if (c.views > 0) {
    score += Math.min(22, Math.log10(c.views + 1) * 2.8);
  }

  // Ideal single-track duration (2m - 5m30s)
  if (c.durationSec >= 120 && c.durationSec <= 330) score += 10;

  // Penalize overly similar title tokens (likely another upload of same song)
  const candNorm = norm(cleanTitle(c.title));
  if (curTitleNorm && (candNorm.includes(curTitleNorm) || curTitleNorm.includes(candNorm))) {
    score -= 100;
  }
  const curWords = new Set(curTitleNorm.split(" ").filter((w) => w.length >= 3));
  const candWords = candNorm.split(" ").filter((w) => w.length >= 3);
  if (curWords.size > 0 && candWords.length > 0) {
    const overlap = candWords.filter((w) => curWords.has(w)).length / curWords.size;
    if (overlap >= 0.75) score -= 90;
  }

  return score;
}

async function fetchYouTubeApiCandidates(
  queries: { q: string; boost: number }[],
  apiKey: string
): Promise<Candidate[]> {
  const seen = new Set<string>();
  const videoIds: { id: string; sourceQuery: string; boost: number }[] = [];

  for (const item of queries.slice(0, 2)) {
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("videoCategoryId", "10");
      url.searchParams.set("videoEmbeddable", "true");
      url.searchParams.set("maxResults", "12");
      url.searchParams.set("q", item.q);
      url.searchParams.set("key", apiKey);

      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(3200) });
      if (!res.ok) continue;
      const data = (await res.json()) as YouTubeSearchResp;
      if (data.error) continue;
      for (const hit of data.items ?? []) {
        const vid = hit.id?.videoId;
        if (!vid || seen.has(vid)) continue;
        seen.add(vid);
        videoIds.push({ id: vid, sourceQuery: item.q, boost: item.boost });
      }
    } catch {
      // Fall through to next query / yt-search fallback
    }
  }

  if (videoIds.length === 0) return [];

  try {
    const vUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
    vUrl.searchParams.set("part", "snippet,contentDetails,statistics,status");
    vUrl.searchParams.set("id", videoIds.slice(0, 20).map((v) => v.id).join(","));
    vUrl.searchParams.set("key", apiKey);

    const vRes = await fetch(vUrl.toString(), { signal: AbortSignal.timeout(3200) });
    if (!vRes.ok) return [];
    const vData = (await vRes.json()) as YouTubeVideosResp;
    const metaMap = new Map(videoIds.map((v) => [v.id, v]));

    return (vData.items ?? [])
      .filter((it) => it.id && it.status?.embeddable !== false)
      .map((it) => {
        const meta = metaMap.get(it.id as string);
        return {
          videoId: it.id as string,
          title: it.snippet?.title ?? "",
          channelName: it.snippet?.channelTitle ?? "",
          durationSec: parseIsoDurationSec(it.contentDetails?.duration),
          views: Number(it.statistics?.viewCount ?? 0),
          thumbnailUrl:
            it.snippet?.thumbnails?.maxres?.url ??
            it.snippet?.thumbnails?.high?.url ??
            it.snippet?.thumbnails?.medium?.url ??
            null,
          sourceQuery: meta?.sourceQuery ?? "",
          sameArtistBoost: meta?.boost ?? 0,
        };
      });
  } catch {
    return [];
  }
}

async function fetchYtSearchCandidates(
  queries: { q: string; boost: number }[]
): Promise<Candidate[]> {
  const seen = new Set<string>();
  const results = await Promise.allSettled(
    queries.map(async (item) => {
      const r = await yts(item.q);
      return { videos: r.videos.slice(0, 12), item };
    })
  );

  const out: Candidate[] = [];
  for (const res of results) {
    if (res.status !== "fulfilled") continue;
    for (const v of res.value.videos as VideoSearchResult[]) {
      if (!v.videoId || seen.has(v.videoId)) continue;
      seen.add(v.videoId);
      out.push({
        videoId: v.videoId,
        title: v.title ?? "",
        channelName: v.author?.name ?? "",
        durationSec: v.seconds ?? 0,
        views: v.views ?? 0,
        thumbnailUrl: v.thumbnail ?? v.image ?? null,
        sourceQuery: res.value.item.q,
        sameArtistBoost: res.value.item.boost,
      });
    }
  }
  return out;
}

async function enrichWithItunes(
  title: string,
  artist: string
): Promise<ItunesSearchResp["results"]> {
  try {
    const q = `${title} ${artist}`.trim();
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=1&country=IN`,
      { signal: AbortSignal.timeout(2200) }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as ItunesSearchResp;
    return data.results;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const { title, artist, genre, youtubeVideoId, excludeKeys } = parsed.data;
    const cleanedCurTitle = cleanTitle(title);
    const primaryArtist = primaryArtistOf(artist);
    const curTitleNorm = norm(cleanedCurTitle);
    const curArtistNorm = norm(primaryArtist);

    const excludedSet = new Set<string>();
    if (youtubeVideoId) excludedSet.add(youtubeVideoId.trim());
    if (curTitleNorm) excludedSet.add(curTitleNorm);
    for (const k of excludeKeys) {
      const trimmed = k.trim();
      if (!trimmed) continue;
      excludedSet.add(trimmed);
      excludedSet.add(norm(cleanTitle(trimmed)));
    }

    const seed = catalog.find(t => t.title === curTitleNorm && contains(norm(artist), t.artist));
    const mood = seed?.mood ?? parsed.data.mood ?? inferMood(title, genre ?? "");
    const style = genre && genre.toLowerCase() !== "music" ? genre : "";
    const queries = [];
    if (primaryArtist) {
      queries.push({ q: [primaryArtist, mood, "top songs official music video"].filter(Boolean).join(" "), boost: 4 });
    }
    queries.push({
      q: [mood, style, "songs like", cleanedCurTitle, primaryArtist, "official music video"].filter(Boolean).join(" "),
      boost: 0,
    });

    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    let candidates: Candidate[] = [];
    if (ytKey) {
      candidates = await fetchYouTubeApiCandidates(queries, ytKey);
    }
    if (candidates.length === 0) {
      candidates = await fetchYtSearchCandidates(queries);
    }

    const filtered = candidates
      .filter((c) => {
        if (!c.videoId || !c.title) return false;
        if (excludedSet.has(c.videoId)) return false;
        if (c.durationSec < 75 || c.durationSec > 540) return false;
        if (isBadCandidateTitle(c.title, title)) return false;
        const cNorm = norm(cleanTitle(c.title));
        const song = norm(splitArtistAndSong(c.title, c.channelName, primaryArtist).title);
        if (!cNorm || excludedSet.has(cNorm) || excludedSet.has(song)) return false;
        if (curTitleNorm && contains(cNorm, curTitleNorm) && contains(cNorm, curArtistNorm)) return false;
        return true;
      })
      .map((c) => ({
        candidate: c,
        score: scoreCandidate(c, curTitleNorm, curArtistNorm, mood, seed?.collection),
      }))
      .sort((a, b) => b.score - a.score);

    const best = filtered[0]?.candidate;
    if (!best) {
      return NextResponse.json({ nextSong: null, reason: "No related track found" });
    }

    const guess = splitArtistAndSong(best.title, best.channelName, primaryArtist);
    const itunesHits = await enrichWithItunes(guess.title, guess.artist);
    const hit = itunesHits?.find(item => item.trackName && contains(norm(best.title), norm(cleanTitle(item.trackName))) && !excludedSet.has(norm(cleanTitle(item.trackName))));

    const finalTitle = hit?.trackName ? cleanTitle(hit.trackName) || guess.title : guess.title;
    const finalArtist = hit?.artistName || guess.artist;
    const artwork = hit?.artworkUrl100
      ? hit.artworkUrl100.replace(/100x100bb\.(jpg|png|webp)$/i, "600x600bb.$1")
      : best.thumbnailUrl;
    const releaseYear = hit?.releaseDate ? Number(hit.releaseDate.slice(0, 4)) || null : null;

    const nextSong: PlayableSongResult = {
      id: hit?.trackId ? `itunes-${hit.trackId}` : `yt-${best.videoId}`,
      title: finalTitle,
      artist: finalArtist,
      album: hit?.collectionName ?? null,
      releaseYear,
      durationMs: hit?.trackTimeMillis ?? best.durationSec * 1000,
      genre: hit?.primaryGenreName ?? genre ?? null,
      artworkUrl: artwork,
      previewUrl: hit?.previewUrl ?? null,
      youtubeVideoId: best.videoId,
    };

    return NextResponse.json({
      nextSong,
      reason: `Up next from ${best.channelName || finalArtist}`,
    });
  } catch (err) {
    console.error("[songs/next]", err);
    return NextResponse.json({ nextSong: null, reason: "Autoplay lookup failed" }, { status: 200 });
  }
}
