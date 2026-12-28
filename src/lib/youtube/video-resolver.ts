import yts, { type VideoSearchResult } from "yt-search";
import type { YouTubeVideoMetadata, YouTubeVideoType } from "@/types/analysis";

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const QUOTA_COOLDOWN_MS = 30 * 60 * 1000;

export interface ResolveYouTubeVideoOptions {
  title: string;
  artist?: string;
  targetDurationSec?: number | null;
  existingVideoId?: string | null;
}

export interface ResolvedYouTubeVideoResult {
  video: YouTubeVideoMetadata | null;
  fallbackVideos: YouTubeVideoMetadata[];
  fallbackIds: string[];
  quotaFallback: boolean;
  cached: boolean;
}

interface CacheEntry {
  result: ResolvedYouTubeVideoResult;
  expiresAt: number;
}

interface YouTubeDataSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
  }>;
  error?: {
    code?: number;
    errors?: Array<{ reason?: string }>;
  };
}

interface YouTubeDataVideosResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      channelId?: string;
      description?: string;
      publishedAt?: string;
      thumbnails?: {
        maxres?: { url?: string };
        standard?: { url?: string };
        high?: { url?: string };
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
    contentDetails?: {
      duration?: string;
      regionRestriction?: {
        blocked?: string[];
      };
    };
    status?: {
      embeddable?: boolean;
      privacyStatus?: string;
      uploadStatus?: string;
    };
  }>;
  error?: {
    code?: number;
    errors?: Array<{ reason?: string }>;
  };
}

const memoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<ResolvedYouTubeVideoResult>>();
let quotaCooldownUntilMs = 0;

export function isValidYouTubeVideoId(value: string | null | undefined): value is string {
  return typeof value === "string" && VIDEO_ID_REGEX.test(value.trim());
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function cleanTrackTitleForYouTube(title: string): string {
  return title
    .replace(
      /\s*\((?:feat\.?|ft\.?|with|from|official|audio|video|lyric(?:s)?|explicit|clean|red bull 64 bars|mtv hustle[^)]*|studio version|raw version|legacy[^)]*|prod\.?[^)]*)[^)]*\)/gi,
      ""
    )
    .replace(
      /\s*[-–|]\s*(?:red bull 64 bars|mtv hustle.*|legacy.*|official.*|studio version.*|raw version.*)$/gi,
      ""
    )
    .replace(/\s*\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractPrimaryArtist(artist: string): string {
  return artist
    .split(/,|&|×|\bx\b|\bfeat\.?\b|\bft\.?\b/i)[0]
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/\$/g, "s")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

function parseIsoDurationToSec(iso?: string | null): number | null {
  if (!iso) return null;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const mins = Number(match[2] ?? 0);
  const secs = Number(match[3] ?? 0);
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : null;
}

const CREDIT_LINE_REGEX =
  /\b(?:prod(?:uced)?\s*by|directed\s*by|lyrics\s*by|written\s*by|mixed\s*by|mastered\s*by|music\s*by|composer|vocals|cinematography|dop|starring|label|presented\s*by)\b/i;

const STREAMING_LINK_REGEX =
  /https?:\/\/(?:open\.spotify\.com|music\.apple\.com|itunes\.apple\.com|music\.youtube\.com|jiosaavn\.com|www\.jiosaavn\.com|gaana\.com|wynk\.in|soundcloud\.com|tidal\.com|song\.link|lnk\.to)\/[^\s)>"']+/gi;

function extractStructuredDescriptionData(description: string): {
  credits?: { rawLines: string[] };
  streamingLinks?: string[];
} {
  if (!description.trim()) return {};

  const rawLines = description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 6 && line.length <= 160 && CREDIT_LINE_REGEX.test(line))
    .slice(0, 14);

  const linkMatches = description.match(STREAMING_LINK_REGEX) ?? [];
  const streamingLinks = Array.from(new Set(linkMatches)).slice(0, 10);

  return {
    ...(rawLines.length > 0 ? { credits: { rawLines } } : {}),
    ...(streamingLinks.length > 0 ? { streamingLinks } : {}),
  };
}

function classifyVideoType(title: string, channelName: string): YouTubeVideoType {
  const combined = `${title} ${channelName}`.toLowerCase();
  if (
    /\b(official\s+(?:music\s+)?video|music\s+video|full\s+(?:music\s+)?video|4k\s+(?:official\s+)?video|m\/v|\bmv\b)\b/i.test(
      title
    )
  ) {
    return "official_music_video";
  }
  if (/\b(official\s+lyric(?:s)?\s+video|lyric(?:s)?\s+video|official\s+lyrics)\b/i.test(title)) {
    return "official_lyric_video";
  }
  if (
    /\b(official\s+audio|studio\s+version|visualizer|visualiser|audio)\b/i.test(title) ||
    combined.includes("- topic")
  ) {
    return "official_audio";
  }
  return "other";
}

const KNOWN_LABEL_PATTERN =
  /\b(vevo|t-series|sony\s*music|universal\s*music|warner\s*music|def\s*jam|mass\s*appeal|gully\s*gang|kalamkaar|azadi\s*records|saregama|zee\s*music|yrf|speed\s*records|desi\s*records|tips|republic\s*records|interscope|atlantic\s*records|columbia\s*records|rca\s*records|epic\s*records|red\s*bull|mtv|rehaan\s*records|vyrl|records|music|entertainment|official)\b/i;

function isOfficialChannel(channelName: string, primaryArtist: string): boolean {
  const cNorm = normalizeForMatch(channelName);
  const aNorm = normalizeForMatch(primaryArtist);
  if (!cNorm) return false;
  if (aNorm && cNorm.includes(aNorm)) return true;
  if (cNorm.endsWith("topic")) return true;
  return KNOWN_LABEL_PATTERN.test(channelName);
}

function scoreCandidate(
  video: YouTubeVideoMetadata,
  originalTitle: string,
  originalArtist: string,
  targetDurationSec: number | null
): number {
  if (!video.embeddable) return -2000;

  const cleanTitle = cleanTrackTitleForYouTube(originalTitle);
  const primaryArtist = extractPrimaryArtist(originalArtist);
  const tNorm = normalizeForMatch(cleanTitle);
  const aNorm = normalizeForMatch(primaryArtist);
  const vTitleNorm = normalizeForMatch(video.title);
  const vChannelNorm = normalizeForMatch(video.channelName);
  const requestedText = `${originalTitle} ${originalArtist}`;

  const secs = video.durationSec ?? 0;
  // Filter out clips, shorts, teasers, and multi-hour compilations unless duration demands it
  const minSec = targetDurationSec && targetDurationSec < 50 ? 20 : 45;
  const maxSec = targetDurationSec && targetDurationSec > 720 ? targetDurationSec + 180 : 900;
  if (secs > 0 && (secs < minSec || secs > maxSec)) {
    return -1500;
  }

  let score = 0;

  // Title relevance validation (required so unrelated uploads never win)
  const titleWords = tNorm.split(" ").filter((w) => w.length >= 2);
  const titleHits =
    titleWords.length > 0
      ? titleWords.filter((w) => vTitleNorm.includes(w)).length / titleWords.length
      : 0;

  if (tNorm && vTitleNorm.includes(tNorm)) {
    score += 75;
  } else if (titleHits >= 0.75) {
    score += Math.round(titleHits * 58);
  } else if (titleHits >= 0.5) {
    score += Math.round(titleHits * 34);
  } else {
    score -= 120;
  }

  // Artist / channel validation
  const artistWords = aNorm.split(" ").filter((w) => w.length >= 2);
  const artistInChannel = Boolean(
    aNorm &&
      (vChannelNorm.includes(aNorm) ||
        (artistWords.length > 0 && artistWords.every((w) => vChannelNorm.includes(w))))
  );
  const artistInTitle = Boolean(
    aNorm &&
      (vTitleNorm.includes(aNorm) ||
        (artistWords.length > 0 && artistWords.every((w) => vTitleNorm.includes(w))))
  );

  if (artistInChannel) score += 48;
  if (artistInTitle) score += 28;
  if (aNorm && !artistInChannel && !artistInTitle) {
    score -= 40;
  }

  if (isOfficialChannel(video.channelName, primaryArtist)) {
    score += 30;
  }

  // Preference tier:
  // 1) Official Music Video
  // 2) Official Lyric Video
  // 3) Official Audio / Topic
  const channelLooksOfficial = isOfficialChannel(video.channelName, primaryArtist);
  switch (video.videoType) {
    case "official_music_video":
      score += channelLooksOfficial ? 64 : 38;
      break;
    case "official_lyric_video":
      score += channelLooksOfficial ? 36 : 20;
      break;
    case "official_audio":
      score += channelLooksOfficial ? 24 : 12;
      break;
    default:
      break;
  }

  // Penalize non-matching versions unless the requested song specifies that version
  const penaltyChecks: Array<{ reqRe: RegExp; vidRe: RegExp; penalty: number }> = [
    { reqRe: /\b(reaction|reacts)\b/i, vidRe: /\b(reaction|reacts)\b/i, penalty: 140 },
    { reqRe: /\b(cover)\b/i, vidRe: /\b(cover|acoustic cover|piano cover|guitar cover)\b/i, penalty: 110 },
    { reqRe: /\b(remix|mashup|flip)\b/i, vidRe: /\b(remix|mashup|bootleg|flip)\b/i, penalty: 95 },
    { reqRe: /\b(slowed|reverb|sped\s*up|nightcore|lofi|lo-fi|8d)\b/i, vidRe: /\b(slowed|reverb|sped\s*up|nightcore|lofi|lo-fi|8d)\b/i, penalty: 120 },
    { reqRe: /\b(karaoke|instrumental|type\s*beat)\b/i, vidRe: /\b(karaoke|instrumental|type\s*beat)\b/i, penalty: 120 },
    { reqRe: /\b(live|concert|tour|session|unplugged|tiny\s*desk|hustle|festival)\b/i, vidRe: /\b(live\s+(?:at|in|from|performance|concert|session)|concert|tour\s+vlog|unplugged|festival)\b/i, penalty: 85 },
    { reqRe: /\b(teaser|trailer|promo|making|behind\s+the\s+scenes|bts|shorts|status|whatsapp|ringtone|explained|breakdown|review|interview)\b/i, vidRe: /\b(teaser|trailer|promo|making\s+of|behind\s+the\s+scenes|\bbts\b|#shorts|\bshorts\b|whatsapp\s*status|ringtone|explained|breakdown|reaction|review|interview)\b/i, penalty: 140 },
  ];

  for (const check of penaltyChecks) {
    if (!check.reqRe.test(requestedText) && check.vidRe.test(video.title)) {
      score -= check.penalty;
    }
  }

  // Prefer durations close to track/LRC timeline while allowing music video intros/outros
  if (targetDurationSec && secs > 0) {
    const diff = Math.abs(secs - targetDurationSec);
    if (diff <= 5) score += 32;
    else if (diff <= 15) score += 24;
    else if (diff <= 35) score += 16;
    else if (diff <= 60) score += video.videoType === "official_music_video" ? 8 : -10;
    else if (diff <= 105) score -= 24;
    else score -= 65;
  }

  // Prefer YouTube Data API entries slightly because embeddability & metadata are verified
  if (video.source === "youtube_data_api") {
    score += 8;
  }

  return score;
}

function getCachedEntry(key: string): ResolvedYouTubeVideoResult | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.result;
}

function setCachedEntry(key: string, result: ResolvedYouTubeVideoResult): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    result,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function isQuotaExceededError(status: number, body?: { error?: { errors?: Array<{ reason?: string }> } }): boolean {
  if (status === 429) return true;
  if (status === 403) {
    const reasons = body?.error?.errors?.map((e) => e.reason ?? "") ?? [];
    return reasons.some(
      (r) =>
        r === "quotaExceeded" ||
        r === "dailyLimitExceeded" ||
        r === "rateLimitExceeded" ||
        r === "userRateLimitExceeded"
    );
  }
  return false;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function mapDataApiItemToMetadata(
  item: NonNullable<YouTubeDataVideosResponse["items"]>[number]
): YouTubeVideoMetadata | null {
  const videoId = item.id?.trim();
  if (!isValidYouTubeVideoId(videoId)) return null;

  const snippet = item.snippet;
  const title = snippet?.title?.trim() ?? "";
  const channelName = snippet?.channelTitle?.trim() ?? "";
  const description = snippet?.description ?? "";
  const thumbs = snippet?.thumbnails;
  const thumbnailUrl =
    thumbs?.maxres?.url ||
    thumbs?.standard?.url ||
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const isPublic = !item.status?.privacyStatus || item.status.privacyStatus === "public";
  const isProcessed = !item.status?.uploadStatus || item.status.uploadStatus === "processed";
  const embeddable = Boolean(item.status?.embeddable !== false && isPublic && isProcessed);

  return {
    videoId,
    title,
    channelName,
    channelId: snippet?.channelId ?? null,
    thumbnailUrl,
    description,
    durationSec: parseIsoDurationToSec(item.contentDetails?.duration),
    publishedAt: snippet?.publishedAt ?? null,
    watchUrl: buildYouTubeWatchUrl(videoId),
    embeddable,
    videoType: classifyVideoType(title, channelName),
    source: "youtube_data_api",
    ...extractStructuredDescriptionData(description),
  };
}

function mapYtSearchVideoToMetadata(video: VideoSearchResult): YouTubeVideoMetadata | null {
  if (!isValidYouTubeVideoId(video.videoId)) return null;
  const title = video.title?.trim() ?? "";
  const channelName = video.author?.name?.trim() ?? "";
  const description = video.description ?? "";
  const durationSec = Number(video.seconds || video.duration?.seconds || 0) || null;
  const publishedAt = video.uploadDate
    ? (() => {
        const d = new Date(video.uploadDate);
        return Number.isNaN(d.getTime()) ? video.uploadDate : d.toISOString();
      })()
    : null;

  return {
    videoId: video.videoId,
    title,
    channelName,
    channelId: null,
    thumbnailUrl: video.thumbnail || `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`,
    description,
    durationSec,
    publishedAt,
    watchUrl: video.url || buildYouTubeWatchUrl(video.videoId),
    embeddable: true,
    videoType: classifyVideoType(title, channelName),
    source: "yt_search",
    ...extractStructuredDescriptionData(description),
  };
}

async function fetchVideosByIdsFromDataApi(
  videoIds: string[],
  apiKey: string
): Promise<{ items: YouTubeVideoMetadata[]; quotaExceeded: boolean }> {
  const validIds = Array.from(new Set(videoIds.filter(isValidYouTubeVideoId))).slice(0, 15);
  if (validIds.length === 0) return { items: [], quotaExceeded: false };

  const url =
    `https://www.googleapis.com/youtube/v3/videos` +
    `?part=snippet,contentDetails,status` +
    `&id=${encodeURIComponent(validIds.join(","))}` +
    `&key=${encodeURIComponent(apiKey)}`;

  const res = await fetchJsonWithTimeout<YouTubeDataVideosResponse>(url, 6500);
  if (!res.ok) {
    if (isQuotaExceededError(res.status, res.data ?? undefined)) {
      quotaCooldownUntilMs = Date.now() + QUOTA_COOLDOWN_MS;
      return { items: [], quotaExceeded: true };
    }
    return { items: [], quotaExceeded: false };
  }

  const mapped = (res.data?.items ?? [])
    .map(mapDataApiItemToMetadata)
    .filter((v): v is YouTubeVideoMetadata => v !== null);
  return { items: mapped, quotaExceeded: false };
}

async function searchWithYouTubeDataApi(
  cleanTitle: string,
  primaryArtist: string,
  apiKey: string
): Promise<{ items: YouTubeVideoMetadata[]; quotaExceeded: boolean }> {
  const query = `${cleanTitle} ${primaryArtist} official music video`.trim();
  const searchUrl =
    `https://www.googleapis.com/youtube/v3/search` +
    `?part=snippet&type=video&videoEmbeddable=true&videoCategoryId=10&maxResults=10` +
    `&q=${encodeURIComponent(query)}` +
    `&key=${encodeURIComponent(apiKey)}`;

  const searchRes = await fetchJsonWithTimeout<YouTubeDataSearchResponse>(searchUrl, 6500);
  if (!searchRes.ok) {
    if (isQuotaExceededError(searchRes.status, searchRes.data ?? undefined)) {
      quotaCooldownUntilMs = Date.now() + QUOTA_COOLDOWN_MS;
      return { items: [], quotaExceeded: true };
    }
    return { items: [], quotaExceeded: false };
  }

  const ids = (searchRes.data?.items ?? [])
    .map((item) => item.id?.videoId)
    .filter(isValidYouTubeVideoId);

  if (ids.length === 0) return { items: [], quotaExceeded: false };
  return fetchVideosByIdsFromDataApi(ids, apiKey);
}

async function fetchMetadataByIdWithYtSearch(videoId: string): Promise<YouTubeVideoMetadata | null> {
  try {
    const info = await Promise.race([
      yts({ videoId }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);
    if (!info || !info.videoId) return null;
    return mapYtSearchVideoToMetadata(info);
  } catch {
    return null;
  }
}

async function searchWithYtSearch(
  cleanTitle: string,
  primaryArtist: string,
  originalTitle: string,
  originalArtist: string,
  targetDurationSec: number | null
): Promise<YouTubeVideoMetadata[]> {
  const queries = Array.from(
    new Set([
      `${cleanTitle} ${primaryArtist} official music video`.trim(),
      `${cleanTitle} ${primaryArtist} official lyric video`.trim(),
      `${cleanTitle} ${primaryArtist} official audio`.trim(),
      `${cleanTitle} ${primaryArtist}`.trim(),
    ])
  ).filter(Boolean);

  const byId = new Map<string, YouTubeVideoMetadata>();

  for (const query of queries) {
    try {
      const result = await Promise.race([
        yts(query),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 6500)),
      ]);
      for (const v of result?.videos?.slice(0, 10) ?? []) {
        const mapped = mapYtSearchVideoToMetadata(v);
        if (mapped && !byId.has(mapped.videoId)) {
          byId.set(mapped.videoId, mapped);
        }
      }

      // Stop early if we already found a strong official music video match
      const hasStrongOfficialMv = Array.from(byId.values()).some(
        (candidate) =>
          candidate.videoType === "official_music_video" &&
          scoreCandidate(candidate, originalTitle, originalArtist, targetDurationSec) >= 165
      );
      if (hasStrongOfficialMv) break;
    } catch {
      // Try next query variant
    }
  }

  return Array.from(byId.values());
}

/**
 * Resolves the best embeddable YouTube video & structured metadata for a track.
 * Prefers official music videos → official lyric videos → official audio uploads.
 * Uses server-side YouTube Data API v3 when `YOUTUBE_API_KEY` is configured and
 * falls back gracefully to `yt-search` when unconfigured or quota-exhausted.
 */
export async function resolveYouTubeVideo(
  opts: ResolveYouTubeVideoOptions
): Promise<ResolvedYouTubeVideoResult> {
  const rawTitle = opts.title.trim().slice(0, 200);
  const rawArtist = (opts.artist ?? "").trim().slice(0, 200);
  const targetDurationSec =
    typeof opts.targetDurationSec === "number" && Number.isFinite(opts.targetDurationSec) && opts.targetDurationSec > 0
      ? Math.round(opts.targetDurationSec)
      : null;
  const existingVideoId = isValidYouTubeVideoId(opts.existingVideoId)
    ? opts.existingVideoId.trim()
    : null;

  const cleanTitle = cleanTrackTitleForYouTube(rawTitle) || rawTitle;
  const primaryArtist = extractPrimaryArtist(rawArtist);
  const cacheKey = existingVideoId
    ? `id:${existingVideoId}`
    : `q:${normalizeForMatch(cleanTitle)}::${normalizeForMatch(primaryArtist)}::${targetDurationSec ? Math.round(targetDurationSec / 5) : 0}`;

  const hit = getCachedEntry(cacheKey);
  if (hit) {
    return { ...hit, cached: true };
  }

  const inflight = inFlightRequests.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const promise = (async (): Promise<ResolvedYouTubeVideoResult> => {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim() ?? "";
    const canUseDataApi = apiKey.length > 0 && Date.now() >= quotaCooldownUntilMs;
    let quotaFallback = false;

    // 1. Reuse existing valid YouTube video ID whenever provided (still enrich & verify embeddability!)
    if (existingVideoId) {
      let existingMeta: YouTubeVideoMetadata | null = null;
      if (canUseDataApi) {
        const res = await fetchVideosByIdsFromDataApi([existingVideoId], apiKey);
        quotaFallback = res.quotaExceeded;
        existingMeta = res.items[0] ?? null;
      }
      if (!existingMeta) {
        existingMeta = await fetchMetadataByIdWithYtSearch(existingVideoId);
      }

      if (existingMeta && existingMeta.embeddable) {
        const result: ResolvedYouTubeVideoResult = {
          video: existingMeta,
          fallbackVideos: [],
          fallbackIds: [],
          quotaFallback,
          cached: false,
        };
        setCachedEntry(cacheKey, result);
        return result;
      }

      if (!existingMeta) {
        // Metadata lookup failed temporarily — still honor the provided valid video ID so playback isn't blocked.
        const fallbackMeta: YouTubeVideoMetadata = {
          videoId: existingVideoId,
          title: rawTitle,
          channelName: primaryArtist,
          channelId: null,
          thumbnailUrl: `https://i.ytimg.com/vi/${existingVideoId}/hqdefault.jpg`,
          description: "",
          durationSec: targetDurationSec,
          publishedAt: null,
          watchUrl: buildYouTubeWatchUrl(existingVideoId),
          embeddable: true,
          videoType: classifyVideoType(rawTitle, primaryArtist),
          source: "provided",
        };
        return {
          video: fallbackMeta,
          fallbackVideos: [],
          fallbackIds: [],
          quotaFallback,
          cached: false,
        };
      }
      // If Data API explicitly reported embeddable === false or non-public, fall through to discover an embeddable upload.
    }

    // 2. Discover candidates (official YouTube Data API v3 first when configured, yt-search fallback)
    let candidates: YouTubeVideoMetadata[] = [];
    if (canUseDataApi) {
      const apiRes = await searchWithYouTubeDataApi(cleanTitle, primaryArtist, apiKey);
      quotaFallback = apiRes.quotaExceeded;
      candidates = apiRes.items;
    }

    if (candidates.length === 0) {
      candidates = await searchWithYtSearch(
        cleanTitle,
        primaryArtist,
        rawTitle,
        rawArtist,
        targetDurationSec
      );
    }

    // Deduplicate & validate embeddability + score relevance/tier
    const rankCandidates = (list: YouTubeVideoMetadata[]) => {
      const unique = new Map<string, YouTubeVideoMetadata>();
      for (const c of list) {
        if (!unique.has(c.videoId) && c.videoId !== existingVideoId) {
          unique.set(c.videoId, c);
        }
      }
      return Array.from(unique.values())
        .map((video) => ({
          video,
          score: scoreCandidate(video, rawTitle, rawArtist, targetDurationSec),
        }))
        .filter((entry) => entry.video.embeddable && entry.score > -200)
        .sort((a, b) => b.score - a.score);
    };

    let ranked = rankCandidates(candidates);
    if (ranked.length === 0 && canUseDataApi && !quotaFallback) {
      // If Data API candidates were all filtered out/non-embeddable, try yt-search fallback
      const ytFallbackCandidates = await searchWithYtSearch(
        cleanTitle,
        primaryArtist,
        rawTitle,
        rawArtist,
        targetDurationSec
      );
      ranked = rankCandidates(ytFallbackCandidates);
    }

    const best = ranked[0]?.video ?? null;
    const fallbackVideos = ranked.slice(1, 5).map((entry) => entry.video);

    // Enrich top yt-search pick with full single-video metadata (full description, exact uploadDate)
    let finalVideo = best;
    if (best && best.source === "yt_search" && !best.publishedAt) {
      const enriched = await fetchMetadataByIdWithYtSearch(best.videoId);
      if (enriched) {
        finalVideo = {
          ...best,
          description: enriched.description || best.description,
          publishedAt: enriched.publishedAt || best.publishedAt,
          thumbnailUrl: enriched.thumbnailUrl || best.thumbnailUrl,
          durationSec: enriched.durationSec || best.durationSec,
          credits: enriched.credits ?? best.credits,
          streamingLinks: enriched.streamingLinks ?? best.streamingLinks,
        };
      }
    }

    const result: ResolvedYouTubeVideoResult = {
      video: finalVideo,
      fallbackVideos,
      fallbackIds: fallbackVideos.map((v) => v.videoId),
      quotaFallback,
      cached: false,
    };

    if (finalVideo) {
      setCachedEntry(cacheKey, result);
      setCachedEntry(`id:${finalVideo.videoId}`, {
        video: finalVideo,
        fallbackVideos,
        fallbackIds: result.fallbackIds,
        quotaFallback,
        cached: false,
      });
    }

    return result;
  })();

  inFlightRequests.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}
