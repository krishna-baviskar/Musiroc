"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, AudioLines, Disc3, LayoutGrid, Search, Shuffle, Trophy } from "lucide-react";
import { MUSIC_COLLECTIONS } from "@/lib/shows/music-collections";
import { useChartSongs } from "@/lib/shows/use-chart-songs";
import { useGlobalPlayer } from "@/components/player/global-player-provider";
import { cn } from "@/lib/utils";

type Song = { title: string; artist: string };
const library = MUSIC_COLLECTIONS.flatMap(p => p.tracks);
const modes = [
  { title: "Who sings it?", hint: "Match five songs to their artists.", Icon: AudioLines, color: "#C8FF00" },
  { title: "Title shuffle", hint: "Put the title back together.", Icon: Shuffle, color: "#65EDFF" },
  { title: "Song pairs", hint: "Remember six hidden song pairs.", Icon: LayoutGrid, color: "#FF84BD" },
];

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function distinct(songs: Song[]) {
  const seen = new Set<string>();
  return songs.filter(song => {
    const key = song.title.toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function makeRound(mode: number, pool: Song[], seed?: Song) {
  const songs = distinct([...(seed ? [seed] : []), ...shuffle(pool), ...shuffle(library)]).slice(0, 6);
  const choices = songs.map(song => {
    const wrong = new Set(library.map(t => t.artist.split(",")[0]).filter(a => !song.artist.includes(a)));
    return shuffle([song.artist, ...shuffle([...wrong]).slice(0, 3)]);
  });
  const tiles = songs.map(song => {
    const title = song.title.trim();
    const words = title.split(/\s+/);
    const parts = words.length >= 3 ? words : Array.from(new Intl.Segmenter().segment(title), s => s.segment);
    const join = words.length >= 3 ? " " : "";
    const tokens = shuffle(parts);
    if (tokens.join(join) === title) {
      const i = tokens.findIndex(x => x !== tokens[0]);
      if (i > 0) [tokens[i], tokens[0]] = [tokens[0], tokens[i]];
    }
    return { tokens, join, title };
  });
  return { mode, songs, choices, tiles, cards: shuffle([...songs, ...songs]) };
}

const control = "rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold hover:border-white/50 disabled:opacity-40";
const action = "rounded-full bg-[#C8FF00] px-5 py-2.5 text-sm font-extrabold text-black hover:bg-lime-200 disabled:opacity-40";

export function SongArcade() {
  const chart = useChartSongs();
  const { session } = useGlobalPlayer();
  const [query, setQuery] = React.useState("");
  const [seed, setSeed] = React.useState<Song>();
  const [hits, setHits] = React.useState<{query: string; songs: Song[]; failed: boolean}>();
  const [game, setGame] = React.useState<ReturnType<typeof makeRound>>();
  const [run, setRun] = React.useState(0);
  const term = query.toLowerCase().trim();
  const popular = [...(chart?.tracks ?? []), ...(chart?.mostPlayed ?? [])];
  React.useEffect(() => {
    if (!term) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: term }), signal: abort.signal,
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!abort.signal.aborted) setHits({ query: term, songs: data.songs, failed: false });
      } catch {
        if (!abort.signal.aborted) setHits({ query: term, songs: [], failed: true });
      }
    }, 300);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [term]);

  const results = term ? [...(hits?.query === term ? hits.songs : []), ...library.filter(t =>
    (t.title + " " + t.artist).toLowerCase().includes(term))] : [];
  function start(mode: number) {
    setGame(makeRound(mode, popular.length ? popular : library, seed));
    setRun(n => n + 1);
  }
  if (game) return <Round key={run} game={game} exit={() => setGame(undefined)} replay={() => start(game.mode)} />;
  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-black tracking-tight sm:text-5xl">Song arcade<span className="text-[#C8FF00]">.</span></h1>
        <a className={control} href="#daily">Daily quiz</a>
      </div>
      <div className="space-y-3 rounded-3xl border border-white/10 bg-gradient-to-br from-violet-500/20 to-black/30 p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#65EDFF]"><Disc3 className="size-4" />{seed ? "First song" : popular.length ? "India chart mix" : "Playlist mix"}</div>
        {seed && <div className="flex items-center justify-between gap-2"><strong>{seed.title} · {seed.artist}</strong><button className={control} onClick={() => setSeed(undefined)}>Clear</button></div>}
        <label className="flex items-center gap-3 rounded-full border border-white/15 bg-black/40 px-4 focus-within:border-[#C8FF00]">
          <Search className="size-4" /><input value={query} maxLength={160} onChange={e => setQuery(e.target.value)} aria-label="Pick a song" placeholder="Search any song to start a round" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        {term ? <div className="max-h-52 overflow-auto">
          {results.slice(0, 10).map((t, i) => <button key={i} className="block w-full rounded-lg p-2 text-left text-sm hover:bg-white/10" onClick={() => { setSeed(t); setQuery(""); }}>{t.title} · <span className="text-white/60">{t.artist}</span></button>)}
          {!results.length && <p role="status">{hits?.query !== term ? "Searching..." : hits.failed ? "Catalog unavailable. Try a playlist song." : "No songs found"}</p>}
        </div> : <div className="flex gap-2 overflow-x-auto pb-1">
          {session && <button className={cn(control, "shrink-0 text-[#C8FF00]")} onClick={() => setSeed(session.song)}>Now playing / {session.song.title}</button>}
          {(popular.length ? popular : library).slice(0, 10).map((t, i) => <button key={i} className={cn(control, "shrink-0")} onClick={() => setSeed(t)}>{t.title}</button>)}
        </div>}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {modes.map(({title, hint, Icon, color}, i) => <button key={title} onClick={() => start(i)}
          style={{background: `radial-gradient(circle at 95% 0%, ${color}30, transparent 75%), #141121`}}
          className="group relative flex items-center gap-4 overflow-hidden rounded-3xl border border-white/15 p-5 text-left transition hover:-translate-y-1 hover:border-white/40 sm:flex-col sm:items-start">
          <Icon className="size-9 shrink-0" style={{color}} />
          <span><strong className="block text-lg">{title}</strong><span className="text-sm text-white/60">{hint}</span></span>
          <span className="ml-auto font-mono text-xs font-bold sm:ml-0 sm:mt-auto" style={{color}}>PLAY ↗</span>
        </button>)}
      </div>
    </section>
  );
}

function Round({game, exit, replay}: {game: ReturnType<typeof makeRound>; exit: () => void; replay: () => void}) {
  const [index, setIndex] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [answer, setAnswer] = React.useState<boolean>();
  const [picked, setPicked] = React.useState<number[]>([]);
  const [matched, setMatched] = React.useState<number[]>([]);
  const [moves, setMoves] = React.useState(0);
  const {mode, songs, cards} = game;
  const memory = mode === 2;
  const done = memory ? matched.length === cards.length : index === 5;
  const song = songs[index];
  const tiles = game.tiles[index];
  const guess = picked.map(i => tiles.tokens[i]).join(tiles.join);
  const locked = answer !== undefined;
  const color = modes[mode].color;
  function submit(correct: boolean) {
    if (locked) return;
    if (correct) setScore(n => n + 1);
    setAnswer(correct);
  }
  function flip(i: number) {
    if (picked.includes(i) || matched.includes(i)) return;
    if (picked.length !== 1) { setPicked([i]); return; }
    setMoves(n => n + 1);
    if (cards[picked[0]] === cards[i]) {
      setMatched([...matched, ...picked, i]);
      setPicked([]);
    } else setPicked([...picked, i]);
  }
  return (
    <section className="space-y-5 rounded-3xl border border-white/15 bg-[#110e20]/95 p-5 sm:p-7">
      <div className="flex items-center justify-between gap-2 text-sm">
        <button onClick={exit} className="flex items-center gap-1"><ArrowLeft className="size-4"/> Arcade</button>
        <strong style={{color}}>{modes[mode].title}</strong>
        <span className="font-mono">{memory ? `${moves} tries` : `${score} / 5`}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full transition-all" style={{background:color,width:`${memory ? matched.length / 12 * 100 : (index + Number(locked)) * 20}%`}}/></div>
      {done ? <div className="space-y-4 text-center" role="status">
        <Trophy className="mx-auto size-12" style={{color}}/>
        <h2 className="text-3xl font-black">{memory ? `Six pairs in ${moves} tries` : `${score} out of 5`}</h2>
        <button className={action} onClick={replay}>Play again</button>
        <div className="grid gap-1">{songs.slice(0, memory ? 6 : 5).map(t => <Link key={t.title} className="truncate text-sm text-white/70 hover:text-white" href={`/?q=${encodeURIComponent(t.title+" "+t.artist)}`}>▶ {t.title} · {t.artist}</Link>)}</div>
      </div> : memory ? <>
        <p className="text-center text-sm text-white/70">Find both copies of each song. {matched.length / 2} of 6 pairs found.</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{cards.map((t,i) => {
          const open = picked.includes(i) || matched.includes(i);
          return <button key={i} disabled={open} onClick={() => flip(i)} aria-label={open ? t.title : `Card ${i+1}`}
            className={cn("grid min-h-24 place-items-center break-words rounded-2xl border p-2 text-xs font-bold [overflow-wrap:anywhere]", matched.includes(i) ? "border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]" : open ? "border-pink-300 bg-pink-300 text-black" : "border-white/10 bg-gradient-to-br from-purple-500/25 to-pink-500/10 hover:border-pink-300")}>
            {open ? t.title : <Disc3 className="size-7 text-pink-300"/>}
          </button>;
        })}</div>
      </> : <>
        <h2 className="text-center text-2xl font-bold">{mode === 0 ? song.title : song.artist}</h2>
        {mode === 0 ? <div className="grid gap-3 sm:grid-cols-2">{game.choices[index].map(name =>
          <button className={cn(control, "min-h-14",locked && name === song.artist && "bg-[#C8FF00] text-black disabled:opacity-100")} disabled={locked} key={name} onClick={() => submit(name === song.artist)}>{name}</button>)}</div> : <>
          <div className="min-h-14 rounded-xl border border-dashed border-white/25 p-3 text-center text-lg whitespace-pre-wrap">{guess || "Tap the tiles in order"}</div>
          <div className="flex flex-wrap justify-center gap-2">{tiles.tokens.map((t,i) => <button className={cn(control,"min-w-10 rounded-xl")} key={i} disabled={locked || picked.includes(i)} onClick={() => setPicked([...picked,i])}>{t.trim() || "␣"}</button>)}</div>
          {!locked && <div className="flex justify-center gap-2"><button className={control} onClick={() => setPicked(picked.slice(0,-1))}>Undo</button><button className={control} onClick={() => submit(false)}>Reveal</button><button className={action} disabled={picked.length !== tiles.tokens.length} onClick={() => submit(guess === tiles.title)}>Check</button></div>}
        </>}
        {locked && <div role="status" className="flex items-center justify-between gap-3"><p>{answer ? "Correct!" : "Answer"} {song.title} · {song.artist}</p><button className={action} onClick={() => { setIndex(index+1); setPicked([]); setAnswer(undefined); }}>{index === 4 ? "Results" : "Next"}</button></div>}
      </>}
    </section>
  );
}
