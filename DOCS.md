# MUSIROC — Complete Technical & Feature Documentation

> Full architectural, API, configuration, deployment, and compliance reference for **MUSIROC** (`musiroc` v0.1.0) — built with **Next.js 15 App Router**, **React 19**, **TypeScript 5.7**, **Tailwind CSS 4.3**, and **Three.js**.

---

## Table of Contents

1. [Product Overview & Ad-Free Experience](#1-product-overview--ad-free-experience)
2. [Application Routes & Views](#2-application-routes--views)
3. [Landing Page & 3D Scroll Engine](#3-landing-page--3d-scroll-engine)
4. [Active Song Studio, Karaoke & Video Sync](#4-active-song-studio-karaoke--video-sync)
5. [Persistent Cross-Page Player & Floating Vinyl Widget](#5-persistent-cross-page-player--floating-vinyl-widget)
6. [Smart Related Autoplay Engine](#6-smart-related-autoplay-engine)
7. [Playlists, Collections & Reality Shows Hub](#7-playlists-collections--reality-shows-hub)
8. [Phonetic, Rhyme & AI Analysis Pipeline](#8-phonetic-rhyme--ai-analysis-pipeline)
9. [Complete API Route Reference (13 Endpoints)](#9-complete-api-route-reference-13-endpoints)
10. [Environment Variables & Configuration](#10-environment-variables--configuration)
11. [Client-Side Persistence (`localStorage` Keys)](#11-client-side-persistence-localstorage-keys)
12. [Mobile-First Responsive Design](#12-mobile-first-responsive-design)
13. [Keyboard Shortcuts & Touch Gestures](#13-keyboard-shortcuts--touch-gestures)
14. [Project Structure & Media Assets](#14-project-structure--media-assets)
15. [Local Development, Quality Checks & Vercel Deployment](#15-local-development-quality-checks--vercel-deployment)
16. [YouTube & Third-Party Compliance Notes](#16-youtube--third-party-compliance-notes)
17. [Known Limitations & Notes](#17-known-limitations--notes)

---

## 1. Product Overview & Ad-Free Experience

**MUSIROC** is an interactive music listening, synced-lyrics karaoke, video, playlist discovery, and AI lyrical breakdown studio built for **Desi Hip-Hop, Bollywood, Punjabi, South Indian, Global Pop, R&B, Rock, Lo-Fi, Devotional, and Global Rap**.

### Ad-Free Listening Interface
- **No MUSIROC Ads**: MUSIROC contains **zero banner ads, popups, interstitials, sponsor overlays, or third-party display ad networks** anywhere across its routes.
- **No Tracking Clutter**: Listening history, saved Vault bars, sync offsets, slang cache, and autoplay preferences are stored locally in the browser (`localStorage`), with no mandatory user login.
- **YouTube Ad & Branding Compliance**: When playback runs through the official embedded **YouTube IFrame Player API**, YouTube's own player UI, branding, playback restrictions, and advertisements are **fully preserved and never blocked, stripped, or bypassed**. Viewers signed into **YouTube Premium** experience ad-free embedded YouTube playback governed by their account.

---

## 2. Application Routes & Views

| Route | Component | Rendering | Description |
| :--- | :--- | :--- | :--- |
| `/` | `src/app/page.tsx` → `musiroc-studio.tsx` | Dynamic (`ƒ`) | Renders **Scroll-Driven Animated Landing Page** when no song is active, or **Active Song Studio** (with fullscreen **Karaoke Overlay**) when a song is loaded or `?q=<query>` is supplied. |
| `/shows` | `src/app/shows/page.tsx` | Static (`○`) | Spotify-style hub with navbar search + `Filter` dropdown (11 category chips), **12 live trending videos** (`4×3`), **15 curated playlists / 125 songs** with 2×2 album cover collages, and **10 Indian Rap Show seasons / 63 artists / 196 tracks** (`Legacy`, `MTV Hustle S1–S5`, `Red Bull 64 Bars India S1–S4`). Supports `?playlist=<id>`, `?season=<id>`, and `?artist=<slug>`. |
| `/vault` | `src/app/vault/page.tsx` | Static (`○`) | Personal masonry wall of double-tap / `L`-saved bars, filterable by artist, song, or wordplay, with 1080×1920 Story Bar Card export. |
| `/game` | `src/app/game/page.tsx` | Static (`○`) | Daily 3-round **Guess the Bar** challenge (`Fill the Blank`, `Who Said It?`, `Decode It`) with daily streak tracking and copyable share grid. |
| `/artists` | `src/app/artists/page.tsx` | Static (`○`) | Deep-linkable Artist Profiles (`/artists?artist=KR%24NA`) and **Head-to-Head Versus** comparing rhyme density, multisyllabics, wordplay score, and syllables/bar. |
| `/cypher` | `src/app/cypher/page.tsx` | Static (`○`) | Freestyle pad with looping **Boom Bap**, **Dark Trap**, and **Hard Drill** beats, live rhyme highlighting, **AI Punchline Score**, and Bar Card export. |
| `/slang` | `src/app/slang/page.tsx` | Static (`○`) | Cached Desi Hip-Hop, Hindi, pop-culture, and global rap slang dictionary populated inline from Studio lyric taps and local seed terms. |

All secondary pages share the bottom floating navigation dock (`src/components/navigation/floating-dock.tsx`).

---

## 3. Landing Page & 3D Scroll Engine

Displayed at `/` when `session === null` (`src/components/landing/musiroc-landing.tsx`):

- **Floating Pill Navbar**: Compact `MusirocLogo`, live song/artist search dropdown, scroll-mapped section jumps (`Music` → `Reel` → `Spaces` → `Explore`), circular lime **Music button** navigating directly to `/shows`, `Paste Bars` modal trigger, and `MENU ••` slide-over drawer covering all 7 routes.
- **Scene 1 — Full-Bleed 3D Hero (`hero-sculpture-canvas.tsx`)**:
  - Edge-to-edge dark WebGL stage (`Three.js` `MeshPhysicalMaterial` + synthetic softbox PMREM environment reflections) with **34 beveled 3D music sculptures** (audio jacks, vinyl discs, speakers, mic capsules) on a stratified honeycomb grid.
  - Supports moving 3D mouse/touch collision scattering, body–body rebounds, and click shockwave impulses.
  - Layered readability scrim (`pointer-events-none`) preserving mouse interactivity everywhere behind the white headline, `Paste Custom Bars`, and `SCROLL TO EXPLORE` ruler.
  - **Frosted Live Chart Board**: Desktop shows 2 full-height side-by-side columns (**`TOP MUSIC · INDIA`** `01–08` and **`MOST PLAYED MUSIC`** `09–16`); mobile shows a compact tab switcher (`max-h-[42svh]`) keeping over half the screen open to the glossy 3D scene.
- **Scene 2 — Soundwave Ribbon & Showreel (`#reel`, `soundwave-ribbon-reel.tsx`)**:
  - Scroll-drawn electric cobalt SVG ribbon (`smoothstep` stroke dashoffset) paired with a morphing cobalt → crimson **`PLAY [❚❚] REEL`** stage featuring 3 live H.264 component video cards.
- **Scene 3 — `Spaces 06` (`#spaces`, `spaces-showcase-grid.tsx`)**:
  - 2-column scroll-tilted showcase cards (**Bar Studio & AI Decode**, **Cinema Karaoke Stage**, **Shows & 64 Bars**, **Vinyl Bar Vault**, **Artist Versus & Stats**, **Cypher Room & Slang**) with always-visible enlarged captions and dark/light contrast scrims, plus quick links to `/game` and `/slang`.
- **Scene 4 — Live Charts & Videos (`#charts`)**:
  - **Bar of the Day** spotlight card.
  - Left: **6 live Trending Most Played Music Videos** (`2×3` desktop, `2-column` mobile) with rank, view counts, durations, and manual `Refresh` (auto-updates every 5 minutes).
  - Right: Equal-height card ordered **Most Played Music (`09–13`) first**, then **Top in India (`01–05`) second**.
- **Scene 5 — 3D Audio Tunnel Portal (`#explore`, `audio-tunnel-portal.tsx`)**:
  - Tilted dark music explorer frame orbited by **10 glossy 3D music sculptures** (`HeroSculptureCanvas` `variant="portal"`, transparent WebGL canvas keeping center orb and side copy clear).
  - Crossfades into a real-time 60fps wireframe frequency lattice tunnel and **`DROP A SONG. / DECODE IT.`** finale with search & quick-play CTAs.
- **Shared Scroll Loop (`scroll-engine.ts`)**: Exponentially eased `requestAnimationFrame` loop respecting `prefers-reduced-motion`.

---

## 4. Active Song Studio, Karaoke & Video Sync

- **Single Authoritative Playback Source**: When YouTube is active, `YouTubeAudioEngine` drives `getCurrentTime()`, `getDuration()`, `playVideo()`, `pauseVideo()`, `seekTo()`, `getPlayerState()`, and `setVolume()`. Polling runs only during active playback and stops on pause/unmount.
- **Left Card Tabbed Panel (`Song Info | AI Decode | Flow Map`)**:
  - **`Song Info`** (shown first): Track & singers, album/year/length/channel/upload date, **"About This Song"** summary fetched via Wikipedia → AI → YouTube description fallback (`POST /api/songs/info`), production credits, and streaming links.
  - **`AI Decode`**: On-demand 4-language bar breakdown (**Hinglish**, **English**, **Hindi**, **Marathi**) covering vibe tag, literal meaning, deeper meaning, flow/craft notes, wordplay, cultural references, and confidence badges.
  - **`Flow Map`**: Syllable density & rhyme arc strip (`flow-map-strip.tsx`).
- **Inner-Box Active Lyric Auto-Sync**: Active line smoothly scrolls inside `lyricsScrollContainerRef` only (never hijacking the outer page with `scrollIntoView`), automatically pausing auto-follow for `3.5s` when the user manually scrolls or swipes.
- **Controls**: Play/Pause, scrubbable seek bar, Mute/Volume, **`Skip Next (⏭)`**, **`Auto` (related autoplay toggle)**, `±0.5s` manual LRC sync offset (persisted per song), `Decode / Rhymes / Flow` toggles, `Save to Vault (Heart / L / 2× tap)`, `Share / Bar Card (S)`, and `↑ / ↓` bar navigation.
- **Fullscreen Karaoke Overlay (`karaoke-overlay.tsx`, `F` or Swipe Up)**:
  - Three viewing modes in top-right before `Exit`:
    - **`Lyrics`**: Pure lyrics-only fullscreen stage when lyrics are loaded (no hidden `<200×200px` YouTube iframe is used).
    - **`Video + Lyrics`**: Default mode when YouTube & lyrics are available (~45% / 55% desktop split; stacked mobile layout).
    - **`Video`**: Large centered video player (default automatically when a song has no lyrics).
  - Click any lyric line to seek immediately; manual sync offset carries across modes; switching modes preserves exact playback timestamp.
- **Story Bar Cards (`bar-card-modal.tsx`)**: Exports `1080×1920` PNG cards in **Neon**, **Sticker**, or **Newspaper-Cut** styles auto-tinted from the song's album art palette (extracted via CORS-safe `/api/artwork` proxy).
- **Custom Lyrics Paste**: Paste any custom lyrics/bars directly via `Paste Bars` for immediate local phonetic analysis and storage (`musiroc_custom_track_lyrics_v1`).

---

## 5. Persistent Cross-Page Player & Floating Vinyl Widget

Managed globally by `src/components/player/global-player-provider.tsx`:

- **Single Persistent YouTube Frame**: The YouTube IFrame player never unmounts when switching between Studio, Karaoke, `/shows`, `/vault`, `/artists`, `/cypher`, `/game`, or `/slang` — preventing iframe reloads and duplicate audio.
- **Draggable Floating Spinning Vinyl Disc**: Appears on every non-Studio route while a track is loaded.
  - **Drag anywhere** across the viewport (position saved in `localStorage` and clamped cleanly on resize).
  - **Tap/click the disc** to play/pause immediately.
  - **Ultra-compact mobile size**: `210×246px` (`28px` spinning disc + title + icon-only `↗` / `×` in a single `32px` top strip directly over the compliant minimum `200×200px` YouTube frame). Desktop (`sm+`) renders a side-by-side compact pill. Preview-only (non-YouTube) tracks render as a tiny `48px` spinning vinyl disc.
- **Reload Persistence**: `musiroc_active_player_snapshot_v1` saves the loaded song, playback timestamp, duration, offset, volume, mute state, active YouTube video ID, Karaoke state, and viewing mode (`beforeunload` / `pagehide` flush + throttled saves every 2s). Reloading stays on the exact same song and view until the user clicks Home or closes the player.

---

## 6. Smart Related Autoplay Engine

Powered by `POST /api/songs/next` and wired globally inside `GlobalPlayerProvider`:

- **Triggers Automatically**: Fires on `YT.PlayerState.ENDED` (or fallback `<audio>` `ended`) whenever **`Auto`** is enabled (defaults **ON**, persisted in `musiroc_autoplay_enabled_v1`), across Studio, Karaoke, and the floating vinyl player.
- **Manual Skip**: Click **`⏭`** (`SkipForward`) beside Play/Pause at any time to jump straight to the next related track.
- **Discovery & Ranking**:
  - Uses YouTube Data API v3 (`videoCategoryId=10`, `videoEmbeddable=true`) when `YOUTUBE_API_KEY` is configured, falling back automatically to `yt-search`.
  - Generates dynamic queries from the active song's primary artist, cleaned title, and genre.
  - Strictly excludes the active song plus the last **40** played video IDs/titles (`playedHistoryRef`), clips `< 75s` or `> 540s`, reactions, covers, slowed/reverb, karaoke, instrumental, jukeboxes, full albums, mashups, podcasts, interviews, trailers, and shorts.
  - Scores official music video labels/channels (`VEVO`, `T-Series`, `Sony Music`, `Saregama`, `Zee Music`, `YRF`, `Think Music`, `Brown Town`, `Kalamkaar`, `Mass Appeal`, `Def Jam`, `Republic`, `Universal`, `Coke Studio`, etc.), artist relevance, view count, and single-track length.
  - Enriches the winning song with `600×600` iTunes artwork, album, release year, and preview audio, then loads synced lyrics via `POST /api/songs/load` and displays an `Up Next · <Title> — <Artist>` toast.

---

## 7. Playlists, Collections & Reality Shows Hub

Available at `/shows` (`src/app/shows/page.tsx`):

- **Navbar Search & Filter Controls**: Sticky floating glass pill navbar contains a live search bar (inline on `md+`, stacked row on `< md`) and a **`Filter`** dropdown button with 11 category chips: `All Collections`, `Playlists`, `Bollywood`, `Punjabi`, `Global Pop`, `South Indian`, `Moods`, `Rock & Indie`, `Hip-Hop`, `Devotional`, and `Reality Shows`.
- **12 Live Trending Video Songs**: Dense `4×3` desktop (`2-column` mobile) grid with rank pills, durations, view counts, channel names, and manual `Refresh`.
- **15 Curated Multi-Genre Playlists (125 tracks, `src/lib/shows/music-collections.ts`)**:
  - Dense 4-column desktop (`2-column` mobile) cards featuring **Spotify-style 2×2 real album cover collages** fetched in batches via `POST /api/shows/artwork`, deduplicated artist subtitles, and 2-line readable titles.
  - Playlist Detail view (`?playlist=<id>`) renders a 2×2 banner collage, mood tags, `Play First Track`, and square `h-10 w-10` artwork on every row.
  - Genres covered: Bollywood Soul & Heartbreaks, Bollywood Dance Floor, 90s & 2000s Bollywood Gold, A.R. Rahman Essentials, Punjabi Heat & Drive, Indie India & Coke Studio, Global Pop Essentials, Late Night R&B & Velvet, South Indian Viral Hits, Rock & Alternative Icons, Gym Beast & Workout Energy, 2AM Focus/Study/Lo-Fi, Morning Bhakti & Spiritual Calm, Desi Hip-Hop Essentials, and Global Rap Heavyweights.
- **10 Indian Rap Reality Show Seasons (63 artists, 196 tracks, `src/lib/shows/indian-rap-shows.ts`)**:
  - 3-level drill-down across **Legacy (Raftaar & KR$NA · 2026)**, **MTV Hustle S1–S5 (2019–2026)**, and **Red Bull 64 Bars India S1–S4 (2022–2026)**.

---

## 8. Phonetic, Rhyme & AI Analysis Pipeline

- **Deterministic Local Engine (`src/lib/analysis/`)**: Runs in `< 5ms` with zero API calls or keys required.
  - `language.ts`: Script & language detection (English, Hindi Devanagari, Romanized Hindi, Hinglish).
  - `phonetics.ts`: English G2P + phonetic lexicon, Devanagari Unicode mapping, Romanized Hindi normalizer, IPA output, syllable counts.
  - `rhymes.ts`: Computes end-rhyme schemes, internal rhymes, multisyllabic chains, slant rhymes, and rhyme groups.
- **Multi-Provider LLM Config (`src/lib/analysis/llm.ts`)**:
  - Key priority order: `OPENROUTER_API_KEY` → `LLM_API_KEY` → `OPENAI_API_KEY` → `GEMINI_API_KEY` → `ANTHROPIC_API_KEY`.
  - Default models: OpenRouter `nvidia/nemotron-3.5-lightning:free`, OpenAI `gpt-4o-mini`, Gemini `gemini-3.5-flash-lite`, Anthropic `claude-3-5-sonnet-latest`, `openai-compatible` `gpt-4o-mini`.
- **Task-Aware OpenRouter Free-Model Router (`src/lib/analysis/openrouter-free.ts`)**: Dynamically discovers active `:free` text models from OpenRouter's `/api/v1/models`, routes per task (`bar_decode`, `slang_lookup`, `cypher_score`), caches results, and fails over automatically on rate limits/cooldowns.

---

## 9. Complete API Route Reference (13 Endpoints)

All keys are read strictly inside server-side route handlers and are never exposed to the browser.

| Endpoint | Method | Purpose & Key Behavior |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Returns runtime health, supported phonetic scripts, AI router status, and catalog flags. |
| `/api/songs/search` | `POST` | Searches iTunes IN + US, Artist Discography, LRCLIB, and YouTube (`yt-search`), deduplicates and scores results. Body: `{ query }`. |
| `/api/songs/load` | `POST` | Loads synced LRC/plain lyrics (or `customLyrics`), runs deterministic language/phonetics/rhyme analysis, and resolves YouTube video + metadata. Body: `{ title, artist?, album?, durationMs?, youtubeVideoId?, customLyrics? }`. |
| `/api/songs/info` | `POST` | Fetches song description ("About This Song" via Wikipedia → AI → YouTube description fallback), artist split, credits, and streaming links. 12h server cache. |
| `/api/songs/next` | `POST` | Finds the next best related official YouTube track for autoplay (excludes last played IDs/titles, rejects bad uploads, enriches with iTunes cover art). |
| `/api/songs/top-india` | `GET` | Live India charts from Apple Marketing Tools RSS (`tracks` `01–08`, `mostPlayed` `09–16`) + up to **12 trending live music videos** (`YOUTUBE_API_KEY` → `yt-search`). 5-minute TTL; `?refresh=1` bypasses cache. |
| `/api/youtube/resolve` | `POST` | Resolves/validates an official embeddable YouTube video ID + fallback videos + full `YouTubeVideoMetadata`. 6h cache, quota cooldown. |
| `/api/artwork` | `GET` | CORS-safe HTTPS image proxy (`?url=...`) allowlisted to `mzstatic.com`, `ytimg.com`, `googleusercontent.com`, `scdn.co` (24h cache) for album palette extraction and Story Bar Card canvas export. |
| `/api/shows/artwork` | `POST` | Batch cover-art resolver (max 64 unique `{ queries: string[] }`) via iTunes Search (`country=IN`, `200x200bb`, concurrency `4`, 24h positive cache, 10s transient negative cache with retry). |
| `/api/analyze/bar` | `POST` | On-demand 4-language (`Hinglish`, `English`, `Hindi`, `Marathi`) AI bar breakdown with structured JSON validation (`zod`). |
| `/api/artists/profile` | `POST` | Fetches artist artwork, discography, and rhyme/syllable metrics for Artist Profiles & Versus comparisons. |
| `/api/cypher/score` | `POST` | AI punchline coach scoring freestyle verses (`1–10`) in Hinglish with best bar and improvement tip. |
| `/api/slang/lookup` | `POST` | Contextual Hinglish meaning, origin, example, and category lookup for inline slang words. |

---

## 10. Environment Variables & Configuration

Copy `.env.example` to `.env.local` for local development, or configure variables under **Vercel Project Settings → Environment Variables**.

| Variable | Required? | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `OPENROUTER_API_KEY` | Optional (pick 1 AI key) | — | Checked 1st. Enables free-model router + OpenRouter LLMs. |
| `LLM_API_KEY` | Optional (pick 1 AI key) | — | Checked 2nd. Generic key paired with `LLM_PROVIDER` / `LLM_BASE_URL`. |
| `OPENAI_API_KEY` | Optional (pick 1 AI key) | — | Checked 3rd. Default model: `gpt-4o-mini`. |
| `GEMINI_API_KEY` | Optional (pick 1 AI key) | — | Checked 4th. Default model: `gemini-3.5-flash-lite`. |
| `ANTHROPIC_API_KEY` | Optional (pick 1 AI key) | — | Checked 5th. Default model: `claude-3-5-sonnet-latest`. |
| `LLM_PROVIDER` | Optional | Auto-detected | `openrouter` \| `openai` \| `gemini` \| `anthropic` \| `openai-compatible`. |
| `LLM_MODEL` | Optional | Provider default | Overrides default model ID (e.g., `gemini-2.5-flash`). |
| `LLM_BASE_URL` | Optional | OpenRouter URL if OpenRouter | Custom OpenAI-compatible endpoint URL. |
| `YOUTUBE_API_KEY` | Optional | — | Server-side YouTube Data API v3 key upgrading video resolution, live India trending videos, and related autoplay. Falls back cleanly to `yt-search` when unset or quota-limited. |

> **Zero-key mode works out of the box**: search, synced lyrics, phonetic/rhyme engine, full YouTube video playback, live India charts, trending videos, playlists, artwork collages, and related autoplay all function without setting any API key. AI keys are only needed for **AI Decode**, **AI Punchline Score**, **AI Slang Lookup**, and AI summary fallback.

---

## 11. Client-Side Persistence (`localStorage` Keys)

| Key | Stores |
| :--- | :--- |
| `musiroc_active_player_snapshot_v1` | Last active song, timestamp, duration, offset, volume, mute, Karaoke state, view mode, active YouTube ID. |
| `musiroc_studio_ui_state_v1` | Studio UI preferences (active tab, view toggles). |
| `musiroc_floating_player_pos_v1` | Saved `{ x, y }` position of the draggable floating vinyl player. |
| `musiroc_autoplay_enabled_v1` | Related-song autoplay preference (`"1"` / `"0"`, defaults ON). |
| `musiroc_lrc_offsets_v1` | Per-song manual lyric sync offset (`±10s`). |
| `musiroc_bar_decodes_v2` | Cached 4-language AI bar breakdowns. |
| `musiroc_custom_track_lyrics_v1` | User-pasted custom lyrics per track. |
| `musiroc_youtube_videos_v1` | Cached resolved YouTube video IDs & metadata. |
| `musiroc_analyzed_songs_v1` | Analyzed track pool powering `/game` and artist stats. |
| `musiroc_vault_bars_v1` | Saved Vault bars & metadata. |
| `musiroc_liked_songs_v1` | Liked songs collection displayed in `/vault` (`Liked Songs` tab, max 200). |
| `musiroc_play_history_v1` | Chronological played music history with `playCount` & `lastPlayedAt` displayed in `/vault` (`Play History` tab, max 100). |
| `musiroc_daily_game_v1` | Daily Guess the Bar state & streak counter. |
| `musiroc_slang_dict_v1` | Saved inline slang & pop-culture definitions. |

---

## 12. Mobile-First Responsive Design

Tested down to **`360×780`**, **`390×844`**, and desktop **`1280×800` / `1440px+`** with zero horizontal overflow:

- **Landing Hero**: Edge-to-edge full-bleed dark 3D background; mobile shortens the frosted chart panel (`max-h-[42svh]`) so over half the viewport showcases the 3D scene while `TOP MUSIC | MOST PLAYED` remains scrollable internally.
- **Landing `#charts`**: Compact `2-column` Trending Videos grid on mobile (`grid-cols-2`), tighter padding/typography across Bar of the Day, right chart card, `Spaces`, `#reel`, `#explore`, and footer.
- **Active Song Studio**: Compact `MusirocLogo` icon on `< sm` widens the mobile navbar search bar to **`252px`** (`390px` phone); left card header stacks `SONG INFO | AI DECODE | FLOW MAP` full-width on row 1 and `BAR XX` + actions on row 2; loading overlay title caps at 2 compact lines (`line-clamp-2`).
- **`/shows` Hub**: Single-row pill navbar (`MUSIROC` + `Filter`) with stacked search bar on `< md`, single-line mobile eyebrow pill, compact `2-column` video and playlist grids.
- **Floating Vinyl Player**: Ultra-compact `210×246px` anchored above the dock (`right: 10px, bottom: 76px`).

---

## 13. Keyboard Shortcuts & Touch Gestures

| Input | Action |
| :--- | :--- |
| `Space` | Play / Pause active track |
| `F` or Swipe Up (Studio) | Open Fullscreen Karaoke Overlay |
| `ArrowDown` / `J` | Next lyric bar (pauses auto-sync) |
| `ArrowUp` / `K` | Previous lyric bar |
| `L` or Double-Tap Bar | Save / unsave active bar to `/vault` (with heart burst) |
| `S` or Long-Press Bar | Open 1080×1920 Story Bar Card generator |
| `Escape` | Close overlays, filter dropdown, or modals |
| Click Lyric Line | Seek video/audio directly to that timestamp |
| Drag Floating Disc / Strip | Reposition persistent player anywhere on screen |
| Tap Floating Disc | Play / Pause while browsing other pages |

---

## 14. Project Structure & Media Assets

```text
musiroc/
├── .env.example                        # Safe template for optional AI & YouTube keys
├── .env.local                          # Local secrets (gitignored via .env*)
├── DOCS.md                             # This complete technical reference
├── README.md                           # Visual showcase & quick start
├── public/
│   ├── bg/musiroc-studio-bg.jpg        # Studio soundstage background
│   ├── landing/                        # 10 H.264 +faststart MP4 loops & 10 JPG posters
│   ├── readme/                         # 37 animated SVG banners, mockups & icons
│   ├── favicon.ico
│   ├── manifest.json                   # PWA manifest
│   └── sw.js                           # Service worker
└── src/
    ├── app/
    │   ├── api/                        # 13 server-side Next.js Route Handlers
    │   ├── artists/page.tsx
    │   ├── cypher/page.tsx
    │   ├── game/page.tsx
    │   ├── shows/page.tsx
    │   ├── slang/page.tsx
    │   ├── vault/page.tsx
    │   ├── globals.css                 # Tailwind v4 theme, fonts, liquid-glass & animations
    │   ├── icon.svg
    │   ├── layout.tsx                  # Google Fonts <link>, PWA & GlobalPlayerProvider
    │   └── page.tsx
    ├── components/
    │   ├── brand/musiroc-logo.tsx
    │   ├── landing/                    # musiroc-landing · hero-sculpture-canvas · soundwave-ribbon-reel · spaces-showcase-grid · audio-tunnel-portal · scroll-engine
    │   ├── navigation/floating-dock.tsx
    │   ├── player/global-player-provider.tsx
    │   ├── pwa/pwa-register.tsx
    │   └── studio/                     # musiroc-studio · karaoke-overlay · youtube-audio-engine · bar-card-modal · flow-map-strip · slang-popover · vibe-backdrop
    ├── lib/
    │   ├── analysis/                   # language · phonetics · rhymes · llm · openrouter-free
    │   ├── shows/                      # music-collections (15 / 125) · indian-rap-shows (10 / 63 / 196)
    │   ├── storage/musiroc-store.ts
    │   ├── vibe/color-extractor.ts
    │   ├── youtube/video-resolver.ts
    │   ├── rhyme-colors.ts
    │   └── utils.ts
    └── types/                          # analysis.ts · yt-search.d.ts
```

---

## 15. Local Development, Quality Checks & Vercel Deployment

### Local Commands
```bash
npm install
cp .env.example .env.local   # Optional: add GEMINI_API_KEY / OPENROUTER_API_KEY / YOUTUBE_API_KEY
npm run dev                  # Start dev server on http://localhost:3000

npx tsc --noEmit             # TypeScript validation
npm run lint                 # ESLint check
npm run build                # Production Next.js build
npm run start                # Serve production build
```

### Vercel Deployment Notes
- **Font Loader Fix**: `src/app/layout.tsx` loads **Bricolage Grotesque**, **Syne**, and **DM Mono** directly via Google Fonts `<link rel="stylesheet">` (with CSS variables defined in `src/app/globals.css`) rather than `next/font/google`, preventing the `loader.js:122` `TypeError: Cannot read properties of null (reading '1')` webpack failure on Next.js 15.5.29 / Vercel.
- **Environment Variables**: Add your chosen AI key (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, etc.) and optional `YOUTUBE_API_KEY` inside **Vercel → Project Settings → Environment Variables** (`.env.local` is never committed).
- **Verified Production Build**: `npx tsc --noEmit` (`0`), `npm run lint` (`0`, 0 warnings), and `npm run build` (`0`, all `21/21` routes compiled cleanly).

---

## 16. YouTube & Third-Party Compliance Notes

- No audio extraction or downloading from YouTube is performed.
- No hidden, transparent, offscreen, or `< 200×200px` playing YouTube iframe is used.
- Pure `Lyrics` Karaoke mode unmounts/pauses the YouTube iframe unless an independently authorized audio preview source is available.
- Official YouTube branding, player controls, advertisements, region/embedding restrictions, and `Watch on YouTube` fallbacks are preserved intact.
- Artwork proxying (`/api/artwork`) strictly enforces HTTPS and an explicit host allowlist (`mzstatic.com`, `ytimg.com`, `googleusercontent.com`, `scdn.co`).

---

## 17. Known Limitations & Notes

- Different music video uploads (e.g., cinematic intros or edited versions) may shift lyric alignment relative to album audio; use the `±0.5s` manual offset control to lock sync.
- Without `YOUTUBE_API_KEY`, live video discovery relies on `yt-search`, which can occasionally vary in view-count formatting or availability.
- In `/shows`, cover art lookups rely on iTunes Search (`country=IN`); rare tracks without a matching IN catalog entry display a styled vinyl fallback icon (e.g., `"Blinding Lights The Weeknd"` tile in `Global Pop Essentials` showed the fallback icon during verification, while `59/60` collage tiles loaded artwork).
- `localStorage` data (Vault, offsets, slang cache, game streak, autoplay preference) is stored per browser/device and does not sync across accounts.
