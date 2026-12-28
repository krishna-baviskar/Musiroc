import { NextResponse } from "next/server";
import { z } from "zod";
import { getLlmConfig } from "@/lib/analysis/llm";
import { callTaskLlmJson } from "@/lib/analysis/openrouter-free";
import {
  cleanTrackTitleForYouTube,
  extractPrimaryArtist,
} from "@/lib/youtube/video-resolver";

const songInfoSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional().default(""),
  album: z.string().trim().max(200).nullable().optional(),
  releaseYear: z.number().int().min(1900).max(2100).nullable().optional(),
  genre: z.string().trim().max(100).nullable().optional(),
  durationSec: z.number().finite().positive().max(7200).nullable().optional(),
  channelName: z.string().trim().max(200).nullable().optional(),
  publishedAt: z.string().trim().max(80).nullable().optional(),
  watchUrl: z.string().trim().max(400).nullable().optional(),
  youtubeDescription: z.string().max(12000).nullable().optional(),
  lyricsSnippet: z.string().max(1800).nullable().optional(),
  credits: z.array(z.string().max(200)).max(16).optional(),
  streamingLinks: z.array(z.string().max(400)).max(12).optional(),
});

export interface SongInfoResponse {
  title: string;
  artist: string;
  artists: string[];
  album: string | null;
  releaseYear: number | null;
  genre: string | null;
  durationSec: number | null;
  aboutSummary: string | null;
  aboutSource: "wikipedia" | "ai" | "youtube" | null;
  aboutSourceUrl: string | null;
  aboutSourceLabel: string | null;
  youtubeChannel: string | null;
  publishedDate: string | null;
  youtubeDescription: string | null;
  watchUrl: string | null;
  credits: string[];
  streamingLinks: Array<{ label: string; url: string }>;
}

interface WikiSummaryResponse {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  content_urls?: {
    desktop?: { page?: string };
  };
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
      snippet?: string;
    }>;
  };
}

const infoCache = new Map<string, { data: SongInfoResponse; expiresAt: number }>();
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\$/g, "s")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

function splitArtists(artistRaw: string): string[] {
  return Array.from(
    new Set(
      artistRaw
        .split(/,|&|×|\bfeat\.?\b|\bft\.?\b|\band\b/i)
        .map((a) => a.trim())
        .filter((a) => a.length > 0)
    )
  );
}

function labelStreamingUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("open.spotify.com")) return "Spotify";
  if (lower.includes("music.apple.com") || lower.includes("itunes.apple.com")) return "Apple Music";
  if (lower.includes("music.youtube.com")) return "YouTube Music";
  if (lower.includes("jiosaavn.com")) return "JioSaavn";
  if (lower.includes("gaana.com")) return "Gaana";
  if (lower.includes("wynk.in")) return "Wynk";
  if (lower.includes("soundcloud.com")) return "SoundCloud";
  if (lower.includes("tidal.com")) return "Tidal";
  if (lower.includes("song.link") || lower.includes("lnk.to")) return "Smart Link";
  return "Stream";
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function cleanDescriptionForDisplay(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length < 12) return null;
  return cleaned.slice(0, 1800);
}

function looksLikeSongWikiArticle(
  summary: WikiSummaryResponse,
  cleanTitle: string,
  primaryArtist: string
): boolean {
  if (!summary.extract || summary.extract.trim().length < 40) return false;
  if (summary.type === "disambiguation") return false;

  const desc = (summary.description ?? "").toLowerCase();
  const extract = summary.extract.toLowerCase();
  const wTitle = normalizeText(summary.title ?? "");
  const tNorm = normalizeText(cleanTitle);
  const aNorm = normalizeText(primaryArtist);

  const isMusicArticle =
    /\b(song|single|track|recording|composition|anthem|ballad|diss|hip hop|rap)\b/.test(
      `${desc} ${extract.slice(0, 260)}`
    );
  if (!isMusicArticle) return false;

  const titleMatches =
    Boolean(tNorm) &&
    (wTitle.includes(tNorm) ||
      tNorm
        .split(" ")
        .filter((w) => w.length >= 3)
        .every((w) => wTitle.includes(w) || extract.slice(0, 220).includes(w)));

  const artistMatches =
    !aNorm ||
    extract.slice(0, 320).includes(aNorm) ||
    aNorm
      .split(" ")
      .filter((w) => w.length >= 3)
      .some((w) => extract.slice(0, 320).includes(w));

  return titleMatches && artistMatches;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "MUSIROC-Studio/1.0 (https://musiroc.local)",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikipediaSongSummary(
  cleanTitle: string,
  primaryArtist: string
): Promise<{ summary: string; url: string; label: string } | null> {
  const directCandidates = Array.from(
    new Set([
      primaryArtist ? `${cleanTitle} (${primaryArtist} song)` : "",
      `${cleanTitle} (song)`,
      cleanTitle,
    ])
  ).filter(Boolean);

  for (const pageTitle of directCandidates) {
    const data = await fetchJsonWithTimeout<WikiSummaryResponse>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        pageTitle.replace(/\s+/g, "_")
      )}`,
      4500
    );
    if (data && looksLikeSongWikiArticle(data, cleanTitle, primaryArtist)) {
      const pageUrl = data.content_urls?.desktop?.page;
      if (pageUrl && data.extract) {
        return {
          summary: data.extract.trim(),
          url: pageUrl,
          label: data.title ? `Wikipedia · ${data.title}` : "Wikipedia",
        };
      }
    }
  }

  // Fallback Wikipedia search for exact song article
  const searchQuery = `${cleanTitle} ${primaryArtist} song`.trim();
  const searchRes = await fetchJsonWithTimeout<WikiSearchResponse>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      searchQuery
    )}&srlimit=4&format=json`,
    4500
  );

  for (const hit of searchRes?.query?.search ?? []) {
    if (!hit.title) continue;
    const data = await fetchJsonWithTimeout<WikiSummaryResponse>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        hit.title.replace(/\s+/g, "_")
      )}`,
      4000
    );
    if (data && looksLikeSongWikiArticle(data, cleanTitle, primaryArtist)) {
      const pageUrl = data.content_urls?.desktop?.page;
      if (pageUrl && data.extract) {
        return {
          summary: data.extract.trim(),
          url: pageUrl,
          label: data.title ? `Wikipedia · ${data.title}` : "Wikipedia",
        };
      }
    }
  }

  return null;
}

function formatPublishedDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export async function POST(request: Request) {
  try {
    const body = songInfoSchema.parse(await request.json());
    const cleanTitle = cleanTrackTitleForYouTube(body.title) || body.title;
    const primaryArtist = extractPrimaryArtist(body.artist);
    const cacheKey = `${normalizeText(cleanTitle)}::${normalizeText(primaryArtist)}::${body.watchUrl ?? ""}`;

    const cached = infoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const wiki = await fetchWikipediaSongSummary(cleanTitle, primaryArtist);
    const cleanDesc = cleanDescriptionForDisplay(body.youtubeDescription);
    let aboutSummary: string | null = wiki?.summary ?? null;
    let aboutSource: SongInfoResponse["aboutSource"] = wiki ? "wikipedia" : null;
    let aboutSourceUrl: string | null = wiki?.url ?? null;
    let aboutSourceLabel: string | null = wiki?.label ?? null;

    // Optional AI song overview only when Wikipedia has no article and a server LLM key is configured
    if (!aboutSummary && getLlmConfig().configured) {
      try {
        const aiRes = await callTaskLlmJson({
          task: "bar_decode",
          cacheKey: `song_info:${normalizeText(cleanTitle)}:${normalizeText(primaryArtist)}`,
          systemPrompt:
            "You are a concise music encyclopedia. Summarize what this song is about (theme, vibe, and notable facts only if well-known; never invent release dates, producers, or fake facts). Return ONLY valid JSON with key: about (2-3 clear sentences in English).",
          userPrompt: JSON.stringify({
            title: body.title,
            artist: body.artist,
            album: body.album ?? null,
            releaseYear: body.releaseYear ?? null,
            lyricsExcerpt: body.lyricsSnippet?.slice(0, 900) ?? null,
          }),
          maxTokens: 240,
          temperature: 0.25,
        });
        const maybeAbout = typeof aiRes.json.about === "string" ? aiRes.json.about.trim() : "";
        if (maybeAbout.length >= 20) {
          aboutSummary = maybeAbout;
          aboutSource = "ai";
          aboutSourceLabel = "AI Overview";
        }
      } catch {
        // Fall through to YouTube description fallback cleanly
      }
    }

    if (!aboutSummary && cleanDesc) {
      aboutSummary = cleanDesc.slice(0, 460) + (cleanDesc.length > 460 ? "…" : "");
      aboutSource = "youtube";
      aboutSourceUrl = body.watchUrl && isSafeHttpUrl(body.watchUrl) ? body.watchUrl : null;
      aboutSourceLabel = body.channelName ? `YouTube · ${body.channelName}` : "YouTube Description";
    }

    const streamingLinks = Array.from(new Set(body.streamingLinks ?? []))
      .filter(isSafeHttpUrl)
      .slice(0, 10)
      .map((url) => ({ label: labelStreamingUrl(url), url }));

    const result: SongInfoResponse = {
      title: body.title,
      artist: body.artist || "Unknown Artist",
      artists: splitArtists(body.artist),
      album: body.album ?? null,
      releaseYear: body.releaseYear ?? null,
      genre: body.genre ?? null,
      durationSec: body.durationSec ?? null,
      aboutSummary,
      aboutSource,
      aboutSourceUrl,
      aboutSourceLabel,
      youtubeChannel: body.channelName ?? null,
      publishedDate: formatPublishedDate(body.publishedAt),
      youtubeDescription: cleanDesc,
      watchUrl: body.watchUrl && isSafeHttpUrl(body.watchUrl) ? body.watchUrl : null,
      credits: (body.credits ?? []).slice(0, 14),
      streamingLinks,
    };

    if (infoCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = infoCache.keys().next().value;
      if (oldest) infoCache.delete(oldest);
    }
    infoCache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Invalid song info request." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Could not load song details right now." },
      { status: 500 }
    );
  }
}
