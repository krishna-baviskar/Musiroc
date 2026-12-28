import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface ItunesSearchResult {
  results?: { artworkUrl100?: string }[];
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const artworkCache = new Map<string, { url: string | null; expiresAt: number }>();

async function lookupArtwork(query: string): Promise<string | null> {
  const key = query.trim().toLowerCase();
  if (!key) return null;
  const cached = artworkCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1&country=IN`,
        {
          signal: AbortSignal.timeout(6500),
          headers: { Accept: "application/json" },
        }
      );
      if (res.status === 429 || res.status >= 500) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw new Error(`iTunes HTTP ${res.status}`);
      }
      if (!res.ok) throw new Error(`iTunes HTTP ${res.status}`);
      const data = (await res.json()) as ItunesSearchResult;
      const raw = data.results?.[0]?.artworkUrl100 ?? null;
      const hiRes = raw ? raw.replace(/\/100x100bb\./, "/200x200bb.") : null;
      artworkCache.set(key, {
        url: hiRes,
        expiresAt: Date.now() + (hiRes ? CACHE_TTL_MS : 60 * 1000),
      });
      return hiRes;
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      // Short negative TTL for transient network/rate-limit errors so reload heals
      artworkCache.set(key, { url: null, expiresAt: Date.now() + 10 * 1000 });
      return null;
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { queries?: unknown };
    const list = Array.isArray(body?.queries)
      ? Array.from(
          new Set(
            body.queries
              .filter((q): q is string => typeof q === "string" && q.trim().length >= 2)
              .map((q) => q.trim())
          )
        ).slice(0, 64)
      : [];

    const map: Record<string, string | null> = {};
    const CONCURRENCY = 4;
    let cursor = 0;

    async function worker() {
      while (cursor < list.length) {
        const idx = cursor++;
        const q = list[idx];
        map[q] = await lookupArtwork(q);
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, list.length) }, () => worker())
    );

    return NextResponse.json(
      { artwork: map },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch {
    return NextResponse.json({ artwork: {} }, { status: 200 });
  }
}
