import { NextResponse } from "next/server";
import { MUSIC_COLLECTIONS } from "@/lib/shows/music-collections";
import { z } from "zod";
import { detectLanguage } from "@/lib/analysis/language";
import { tokenizeBarPhonetically } from "@/lib/analysis/phonetics";
import { analyzeRhymes } from "@/lib/analysis/rhymes";

const artistSchema = z.object({
  catalogOnly: z.boolean().optional(),
  artist: z.string().trim().min(1).max(120),
});

interface ITunesSong {
  artistId?: number;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
}

interface LrcItem {
  trackName?: string;
  artistName?: string;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

export interface ArtistProfileData {
  artist: string;
  artworkUrl: string | null;
  topSongs: {
    id: string;
    title: string;
    artist: string;
    album: string | null;
    artworkUrl: string | null;
    releaseYear: number | null;
  }[];
  stats: {
    analyzedTrackCount: number;
    totalBarsAnalyzed: number;
    avgRhymeDensity: number;
    multisyllabicRhymes: number;
    wordplaySignals: number;
    avgSyllablesPerBar: number;
    mostUsedWords: { word: string; count: number }[];
  };
}

const WORD_STOPWORDS = new Set([
  "the", "and", "you", "that", "with", "this", "from", "they", "have", "what", "your",
  "just", "like", "know", "when", "into", "been", "dont", "cant", "wont", "im", "its",
  "hai", "hain", "mein", "nahi", "kya", "mera", "meri", "mere", "tera", "teri", "tere",
  "aur", "par", "bhi", "woh", "yeh", "kar", "karo", "raha", "rahi", "rahe", "hum", "tum",
  "sab", "har", "jab", "tab", "abhi", "toh", "fir", "phir", "sirf", "bas", "ek", "koi",
  "main", "mai", "hun", "hoon", "tha", "thi", "the", "liye", "wala", "wali", "jaise",
  "lekin", "magar", "aise", "waise", "kuch", "apne", "apna", "apni", "uska", "unki",
  "dekh", "bola", "bole", "kare", "kiya", "kiye", "hota", "hoti", "hote", "bana", "bane",
  "yeah", "yea", "uh", "aye", "ayo", "ooh", "woh", "bro",
]);

function stripLrcTimestamps(lrc: string): string[] {
  return lrc
    .split(/\r?\n/)
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, "").trim())
    .filter((line) => line.length > 0 && !/^\[[^\]]+\]$/.test(line))
    .slice(0, 64);
}

async function fetchSongLines(title: string, artist: string): Promise<string[]> {
  const cleanTitle = title.replace(/\s*\([^)]*\)/g, "").trim();
  const primaryArtist = artist.split(/,|&|feat\.?/i)[0].trim();
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${primaryArtist}`)}`,
      {
        signal: controller.signal,
        headers: { "User-Agent": "MUSIROC-Studio/1.0" },
      }
    );
    if (!res.ok) return [];
    const list = (await res.json()) as LrcItem[];
    if (!Array.isArray(list)) return [];
    const valid = list.find(
      (i) => !i.instrumental && ((i.syncedLyrics && i.syncedLyrics.length > 80) || (i.plainLyrics && i.plainLyrics.length > 80))
    );
    if (!valid) return [];
    return stripLrcTimestamps(valid.syncedLyrics || valid.plainLyrics || "");
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

export async function POST(request: Request) {
  try {
    const { artist, catalogOnly } = artistSchema.parse(await request.json());

    // Query BOTH iTunes India (Desi Hip-Hop!) + iTunes US + Artist entity lookup in parallel
    const fetchSafe = async (url: string) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, { signal: controller.signal, next: { revalidate: 600 } });
        if (!res.ok) return [];
        const data = (await res.json()) as { results?: ITunesSong[] };
        return data.results ?? [];
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    };

    const enc = encodeURIComponent(artist);
    const [inRes, usRes, artistEntities] = await Promise.all([
      fetchSafe(`https://itunes.apple.com/search?term=${enc}&country=IN&entity=song&limit=200`),
      fetchSafe(`https://itunes.apple.com/search?term=${enc}&country=US&entity=song&limit=200`),
      fetchSafe(`https://itunes.apple.com/search?term=${enc}&country=IN&entity=musicArtist&limit=10`),
    ]);

    const normArtist = (name: string) => name.toLowerCase().replace(/\$/g, "s")
      .normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
    const lowerArtist = normArtist(artist);
    const exactArtistEntity = artistEntities.find(a =>
      a.artistId && a.artistName && normArtist(a.artistName) === lowerArtist
    );
    const lookupTracks = exactArtistEntity?.artistId
      ? await fetchSafe(
          `https://itunes.apple.com/lookup?id=${exactArtistEntity.artistId}&country=IN&entity=song&limit=200`
        )
      : [];

    const local = MUSIC_COLLECTIONS.flatMap(p => p.tracks.map(t => ({
      trackName: t.title, artistName: t.artist, releaseDate: t.year,
    })));
    const rawSongs: ITunesSong[] = [...lookupTracks, ...inRes, ...usRes, ...local];
    const seen = new Set<string>();
    const filtered = rawSongs
      .filter(s => {
        if (!s.trackName || !s.artistName || /\b(instrumental|karaoke)\b/i.test(s.trackName)) return false;
        const names = [s.artistName, ...s.artistName.split(/,|&|\s+x\s+|\bfeat\.?\s+/i)];
        if (!names.some(n => normArtist(n) === lowerArtist)) return false;
        const key = normArtist(s.trackName.replace(/\s*\((?:from|feat\.?|ft\.?)\s+[^)]*\)/gi, ""));
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => {
        const aName = normArtist(a.artistName ?? "");
        const bName = normArtist(b.artistName ?? "");
        const score = (n: string) =>
          n === lowerArtist ? 3 : n.startsWith(lowerArtist) ? 2 : n.includes(lowerArtist) ? 1 : 0;
        return score(bName) - score(aName);
      });

    const topSongs = filtered
      .filter((s) => s.trackName && s.artistName)
      .map((s, i) => ({
        id: String(s.trackId ?? `song-${i}`),
        title: s.trackName!,
        artist: s.artistName!,
        album: s.collectionName ?? null,
        artworkUrl: s.artworkUrl100
          ? s.artworkUrl100.replace(/100x100bb\.(jpg|png|webp)$/i, "600x600bb.$1")
          : null,
        releaseYear: s.releaseDate ? new Date(s.releaseDate).getUTCFullYear() : null,
      }));

    // Resolve canonical artist display name matching the user's query (never a featured collaborator)
    const exactMatchSong = topSongs.find(
      (s) => normArtist(s.artist) === lowerArtist
    );
    const matchingSegment = topSongs
      .flatMap((s) => s.artist.split(/,|&|\bx\b/i).map((part) => part.trim()))
      .find(
        (part) =>
          normArtist(part) === lowerArtist || normArtist(part).includes(lowerArtist)
      );
    const resolvedArtistName =
      exactMatchSong?.artist || exactArtistEntity?.artistName || matchingSegment || artist;

    if (catalogOnly) return NextResponse.json({ artist: resolvedArtistName, topSongs });

    // Analyze up to 3 top songs in parallel using our real phonetic & rhyme engine
    const sampleTracks = topSongs.slice(0, 3);
    const trackLineSets = await Promise.all(
      sampleTracks.map((s) => fetchSongLines(s.title, s.artist))
    );

    let analyzedTrackCount = 0;
    let totalBarsAnalyzed = 0;
    let densitySum = 0;
    let multisyllabicRhymes = 0;
    let wordplaySignals = 0;
    let totalSyllables = 0;
    const wordFreq = new Map<string, number>();

    for (const lines of trackLineSets) {
      if (lines.length < 4) continue;
      analyzedTrackCount += 1;
      const joined = lines.join("\n");
      const lang = detectLanguage(joined, "Auto-detect");
      const preferHindi =
        lang.detectedLanguage.includes("Hindi") ||
        lang.detectedLanguage.includes("Hinglish");

      const tokenized = lines.map((text, idx) => ({
        barIndex: idx,
        text,
        tokens: tokenizeBarPhonetically(text, preferHindi),
      }));

      const rhymes = analyzeRhymes(tokenized);
      totalBarsAnalyzed += lines.length;
      densitySum += rhymes.rhymeDensity;
      multisyllabicRhymes += rhymes.multisyllabicRhymeCount;
      wordplaySignals +=
        rhymes.internalRhymeCount +
        rhymes.compoundRhymeCount * 2 +
        rhymes.detectedHomophones.length * 3;

      for (const bar of tokenized) {
        for (const tok of bar.tokens) {
          totalSyllables += tok.syllableCount;
          const w = tok.normalized;
          if (w.length >= 4 && !WORD_STOPWORDS.has(w)) {
            wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
          }
        }
      }
    }

    const mostUsedWords = Array.from(wordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([word, count]) => ({ word, count }));

    const profile: ArtistProfileData = {
      artist: resolvedArtistName,
      artworkUrl: exactMatchSong?.artworkUrl ?? topSongs[0]?.artworkUrl ?? null,
      topSongs,
      stats: {
        analyzedTrackCount,
        totalBarsAnalyzed,
        avgRhymeDensity:
          analyzedTrackCount > 0 ? Number((densitySum / analyzedTrackCount).toFixed(1)) : 0,
        multisyllabicRhymes,
        wordplaySignals,
        avgSyllablesPerBar:
          totalBarsAnalyzed > 0 ? Number((totalSyllables / totalBarsAnalyzed).toFixed(1)) : 0,
        mostUsedWords,
      },
    };

    return NextResponse.json(profile);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Enter a valid artist name." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not compute artist stats." }, { status: 500 });
  }
}
