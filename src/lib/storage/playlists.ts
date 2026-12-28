"use client";

import { useSyncExternalStore } from "react";
import type { PlayableSongResult } from "@/app/api/songs/search/route";

export type Track = PlayableSongResult;
export type Playlist = { id: string; name: string; songs: Track[] };
export type Library = { lists: Playlist[]; active: string | null; index: number };
export const UP_NEXT = "up-next";
const key = "musiroc_playlists_v1";
const changed = "musiroc-playlists-changed";
const empty: Library = { lists: [], active: null, index: -1 };
let cached = empty;
let last: string | null = null;

export function asTrack(song: Pick<Track, "title" | "artist"> & Partial<Track>): Track {
  return {
    id: song.id || song.youtubeVideoId || song.title + "::" + song.artist,
    title: song.title, artist: song.artist, album: song.album ?? null,
    durationMs: song.durationMs ?? null, releaseYear: song.releaseYear ?? null,
    genre: song.genre ?? null, artworkUrl: song.artworkUrl ?? null,
    previewUrl: song.previewUrl ?? null, youtubeVideoId: song.youtubeVideoId ?? null,
    hasSyncedLyrics: song.hasSyncedLyrics,
  };
}

export function sameTrack(a: Track, b: Track) {
  return a.id === b.id || (!!a.youtubeVideoId && a.youtubeVideoId === b.youtubeVideoId) ||
    (a.title.trim().toLowerCase() === b.title.trim().toLowerCase() &&
      a.artist.trim().toLowerCase() === b.artist.trim().toLowerCase());
}

export function readLibrary(): Library {
  if (typeof window === "undefined") return empty;
  try {
    const raw = localStorage.getItem(key);
    if (last !== raw) {
      const parsed = raw ? JSON.parse(raw) : empty;
      cached = Array.isArray(parsed?.lists) && parsed.lists.every((p: Playlist) =>
        typeof p?.name === "string" && Array.isArray(p.songs) && p.songs.every(t =>
          typeof t?.title === "string" && typeof t.artist === "string")) ? parsed : empty;
      last = raw;
    }
    return cached;
  } catch {
    return empty;
  }
}

export function saveLibrary(data: Library) {
  const raw = JSON.stringify(data);
  localStorage.setItem(key, raw);
  cached = data;
  last = raw;
  window.dispatchEvent(new Event(changed));
}

function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener(changed, fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener(changed, fn);
  };
}

export function useLibrary() {
  return useSyncExternalStore(subscribe, readLibrary, () => empty);
}

export function nextSong(data: Library) {
  return data.lists.find(p => p.id === data.active)?.songs[data.index + 1];
}

export function queueNext(data: Library, current: Track | null, song: Track): Library {
  const active = data.lists.find(p => p.id === data.active);
  const pending = active?.songs.slice(data.index + 1) ?? [];
  const previous = active?.id === UP_NEXT && current && active.songs[data.index] &&
    sameTrack(active.songs[data.index], current) ? active.songs.slice(0, data.index) : [];
  const songs = [...previous, ...(current ? [current] : []), song,
    ...pending.filter(t => !sameTrack(t, song) && (!current || !sameTrack(t, current)))];
  const list = { id: UP_NEXT, name: "Up Next", songs };
  return { lists: [list, ...data.lists.filter(p => p.id !== UP_NEXT)],
    active: UP_NEXT, index: current ? previous.length : -1 };
}

export function addToPlaylist(song: Track, name: string, id?: string) {
  const data = readLibrary();
  const clean = name.trim();
  if (!clean) throw new Error("Enter a playlist name.");
  if (!id && (clean.toLowerCase() === "up next" ||
    data.lists.some(p => p.name.toLowerCase() === clean.toLowerCase()))) {
    throw new Error("That name is already in use. Choose the existing playlist or another name.");
  }
  const list = id ? data.lists.find(p => p.id === id && id !== UP_NEXT) :
    { id: crypto.randomUUID?.() ?? "list-" + Date.now(), name: clean, songs: [] as Track[] };
  if (!list) throw new Error("Playlist unavailable.");
  if (list.songs.some(t => sameTrack(t, song))) throw new Error("Already in this playlist.");
  const updated = { ...list, songs: [...list.songs, song] };
  saveLibrary({ ...data, lists: id ? data.lists.map(p => p.id === id ? updated : p) : [...data.lists, updated] });
  return updated.name;
}
