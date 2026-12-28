"use client";

import * as React from "react";
import { Check, ListPlus, MoreHorizontal, Plus, SkipForward, X } from "lucide-react";
import { addToPlaylist, asTrack, sameTrack, UP_NEXT, useLibrary, type Track } from "@/lib/storage/playlists";

const MenuContext = React.createContext<(track: Track) => void>(() => {});

export function SongMenu({ song }: { song: Parameters<typeof asTrack>[0] }) {
  const open = React.useContext(MenuContext);
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`More options for ${song.title}`}
      title="Play next or add to playlist"
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-white/15 bg-[#110d20]/90 text-white shadow-sm hover:bg-[#C8FF00] hover:text-black focus-visible:ring-2 focus-visible:ring-[#C8FF00]"
      onClick={() => open(asTrack(song))}>
      <MoreHorizontal className="size-5" />
    </button>
  );
}

export function SongMenus({ children, onQueue, notify }: {
  children: React.ReactNode;
  onQueue: (track: Track) => void;
  notify: (message: string) => void;
}) {
  const [song, setSong] = React.useState<Track | null>(null);
  return (
    <MenuContext.Provider value={setSong}>
      {children}
      {song && <Actions song={song} close={() => setSong(null)} notify={notify} onQueue={onQueue} />}
    </MenuContext.Provider>
  );
}

function Actions({ song, close, notify, onQueue }: {
  song: Track;
  close: () => void;
  notify: (message: string) => void;
  onQueue: (track: Track) => void;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const [choose, setChoose] = React.useState(false);
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState("");
  const { lists } = useLibrary();
  React.useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function commit(save: () => void) {
    try {
      save();
      close();
    } catch (err) {
      setError(err instanceof Error && !(err instanceof DOMException) ? err.message : "Could not save. Check browser storage.");
    }
  }
  const row = "flex w-full items-center gap-3 rounded-xl p-3 text-left text-sm font-bold hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-lime-300";
  return (
    <dialog ref={ref} aria-labelledby="song-actions" onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={e => e.stopPropagation()}
      className="fixed inset-0 m-auto max-h-[80dvh] w-[min(92vw,390px)] overflow-auto rounded-3xl border border-white/15 bg-[#151123] p-0 text-white shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <div className="space-y-2 p-4">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4">
          {song.artworkUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={song.artworkUrl} alt="" className="size-12 rounded-xl object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <h2 id="song-actions" className="truncate font-bold">{song.title}</h2>
            <p className="truncate text-xs text-white/60">{song.artist}</p>
          </div>
          <button aria-label="Close song options" className="rounded-full bg-white/10 p-2" onClick={close}><X className="size-4" /></button>
        </div>
        <button className={row} onClick={() => commit(() => onQueue(song))}>
          <SkipForward className="size-5 text-[#C8FF00]" />Play Next
        </button>
        <button className={row} aria-expanded={choose} onClick={() => { setChoose(!choose); setError(""); }}>
          <ListPlus className="size-5 text-cyan-300" />Add to Playlist
        </button>
        {choose && <>
          <form onSubmit={e => {
            e.preventDefault();
            commit(() => notify(`Created ${addToPlaylist(song, name)} in Vault`));
          }} className="flex gap-2 py-2">
            <input autoFocus aria-label="New playlist name" placeholder="New playlist name" value={name} maxLength={64}
              onChange={e => setName(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/20 bg-black/30 px-3 text-sm" />
            <button disabled={!name.trim()} className="flex items-center gap-1 rounded-xl bg-[#C8FF00] px-3 py-3 text-xs font-bold text-black disabled:opacity-50"><Plus className="size-4" />Create</button>
          </form>
          {lists.filter(p => p.id !== UP_NEXT).map(list => {
            const saved = list.songs.some(t => sameTrack(t, song));
            return <button key={list.id} disabled={saved} className={row} onClick={() => commit(() =>
              notify(`Added to ${addToPlaylist(song, list.name, list.id)} in Vault`))}>
              <span className="min-w-0 flex-1 truncate">{list.name}</span>
              {saved ? <Check className="size-4 text-[#C8FF00]" /> : <Plus className="size-4" />}
            </button>;
          })}
        </>}
        {error && <p role="alert" className="text-sm text-pink-300">{error}</p>}
      </div>
    </dialog>
  );
}
