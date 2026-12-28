<div align="center">

![MUSIROC — Drop a song. Decode the bars.](./public/readme/hero-banner.svg)

<br/>

![MUSIROC Live Typing Highlights](./public/readme/typing-tagline.svg)

<br/>

![MUSIROC Core Tech Stack Icons](./public/readme/hero-tech-strip.svg)

<br/>

<a href="https://nextjs.org/"><img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,nodejs,html,css,vercel&theme=dark" alt="Next.js, React, TypeScript, Tailwind CSS, Node.js, HTML5, CSS3, Vercel" height="44"/></a>

<br/><br/>

<p>
  <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Headphone.png" width="24" height="24" alt="Headphones" align="absmiddle"/>
  &nbsp;<strong>MUSIROC</strong> is a clean, <strong>ad-free interface</strong> music streaming companion, synced-lyrics karaoke stage, and AI bar-breakdown studio for <strong>Bollywood, Punjabi, South Indian, Global Pop, R&amp;B, Rock, Lo-Fi, Devotional, Desi Hip-Hop &amp; Global Rap</strong>.<br/>
  Search any track, watch the <strong>official music video</strong>, follow <strong>frame-synced LRC lyrics</strong>, let <strong>smart related autoplay</strong> queue the next best song, tap any bar to <strong>decode in Hinglish · EN · हिन्दी · मराठी</strong>, keep music playing via a <strong>draggable floating vinyl disc</strong>, and export <strong>1080×1920 Story Bar Cards</strong>.
</p>

<br/>

![MUSIROC Key Metrics](./public/readme/stats-strip.svg)

<br/>

![MUSIROC Floating Glass Dock](./public/readme/dock.svg)

<br/>

<p>
  <strong>Documentation:</strong> <a href="./DOCS.md"><strong>Complete Technical Reference (DOCS.md)</strong></a> ·
  <a href="#features-overview">Features</a> ·
  <a href="#ad-free-music">Ad-Free Music</a> ·
  <a href="#api-endpoints">API Routes</a> ·
  <a href="#environment-variables">Environment Variables</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#author">Author</a>
</p>

</div>

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<a id="ad-free-music"></a>
## Ad-Free Music Experience

- **100% Ad-Free MUSIROC Interface**: Zero banner ads, zero popups, zero interstitials, zero sponsored clutter, and zero third-party ad networks anywhere in the app.
- **Zero Forced Sign-Up**: Open and play immediately — your Vault, sync offsets, slang dictionary, autoplay toggle, and last active track persist locally in `localStorage`.
- **Respecting YouTube Player Compliance**: When streaming through the official embedded **YouTube IFrame Player**, YouTube's branding, playback policies, and advertisements (or your YouTube Premium ad-free status) are respected and **never bypassed, stripped, or blocked**.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<a id="features-overview"></a>
## Complete Feature Overview

### 1. Scroll-Driven Animated 3D Landing Page (`/` when idle)
- **Floating Frosted Pill Navbar**: Live song/artist search, scroll-mapped section links (**`Music` → `Reel` → `Spaces` → `Explore`**), circular lime **Music button** opening `/shows`, `Paste Bars`, and `MENU ••` slide-over drawer with all 7 routes.
- **Full-Bleed Interactive 3D Hero**: Edge-to-edge **Three.js WebGL PBR** stage with **34 beveled clearcoat music sculptures** (audio jacks, vinyl discs, speakers, mic capsules), moving mouse/touch collider physics, click shockwave, and a translucent **2-column live chart board** (**`TOP MUSIC · INDIA`** `01–08` + **`MOST PLAYED MUSIC`** `09–16`). On mobile, the panel caps at `42svh` so over half the viewport showcases the 3D scene.
- **Soundwave Ribbon & Showreel (`#reel`)**: Scroll-drawn electric cobalt SVG ribbon morphing into a crimson **`PLAY [❚❚] REEL`** stage backed by locally rendered H.264 component videos.
- **`Spaces 06` (`#spaces`)**: 2-column scroll-tilted cards with **always-visible enlarged captions** (dark & light contrast scrims) linking directly to Studio, Karaoke, Shows, Vault, Artist Versus, Cypher, Game & Slang.
- **Live Trending Videos & Charts (`#charts`)**: **Bar of the Day** spotlight, **6 live Trending Most Played Videos** (`2×3` desktop, `2-col` mobile, 5-min auto-refresh + manual `Refresh`), and an equal-height right card ordered **Most Played Music (`09–13`) → Top in India (`01–05`)**.
- **3D Audio Tunnel Portal (`#explore`)**: Tilted explorer frame orbited by **10 glossy 3D music sculptures** (`variant="portal"`), crossfading into a 60fps wireframe frequency lattice tunnel and **`DROP A SONG. / DECODE IT.`** finale.

<br/>

<div align="center">

<a id="the-studio"></a>
![The Studio — Live Stage](./public/readme/header-studio.svg)

<br/>

![MUSIROC Studio Live UI — Synced Lyrics, Full Audio & AI Decode](./public/readme/ui-studio.svg)

</div>

<br/>

### 2. Active Song Studio (`/` with active song)
- **5-Catalog Search**: Simultaneously queries **iTunes IN + US**, **Artist Discography**, **LRCLIB**, and **YouTube (`yt-search` / Data API v3)** alongside **Hot Drops** & **Bar of the Day**.
- **Tabbed Left Stage (`Song Info | AI Decode | Flow Map`)**:
  - **`Song Info`** *(default first tab)*: Track & singers, album/year/length/channel/upload date, **"About This Song"** summary (Wikipedia → AI → YouTube description fallback via `POST /api/songs/info`), production credits, and streaming links.
  - **`AI Decode`**: On-demand 4-language breakdowns (**Hinglish**, **English**, **Hindi**, **Marathi**) with vibe tags, wordplay, references, flow notes, and confidence badges.
  - **`Flow Map`**: Syllable density and rhyme arc visualizer.
- **Inner-Box Auto-Sync Lyrics**: Only the lyrics pane scrolls automatically (never hijacking the outer page), pausing auto-follow for `3.5s` on manual wheel/touch. Tap any bar to seek immediately; tune alignment with `±0.5s` per-song offset.
- **Official YouTube Playback & Smart Autoplay**: Single persistent `YouTubeAudioEngine` with **`Skip Next (⏭)`**, **`Auto` toggle** (ON by default, persisted), Watch-on-YouTube fallback, and zero duplicate audio.
- **Auto-Vibe Theme**: Extracts 3 dominant colors from the active track's album cover via the allowlisted `/api/artwork` proxy and morphs the entire studio palette live.

<br/>

<div align="center">

![MUSIROC 4-Language AI Bar Breakdown — Hinglish, English, Hindi, Marathi](./public/readme/ui-decode-languages.svg)

</div>

<br/>

### 3. Persistent Cross-Page Playback & Draggable Floating Vinyl Player
- Keep your song playing smoothly while browsing `/shows`, `/vault`, `/artists`, `/cypher`, `/game`, or `/slang` via **`GlobalPlayerProvider`**.
- **Draggable Spinning Vinyl Widget**: Drag anywhere (position persisted & clamped to viewport), tap the disc to play/pause, jump back with **`Studio ↗`**, or close with **`×`**.
- **Ultra-Compact Mobile Size**: `210×246px` (`32px` top strip with `28px` spinning disc + title + icon-only `↗` / `×` directly above the compliant minimum **`200×200px`** YouTube frame). Preview-only tracks shrink to a **`48px`** floating vinyl disc.
- **Reload Persistence**: Full song, timestamp, offset, volume, mute, Karaoke state, and view mode survive browser reloads automatically until you return Home or close playback.

### 4. Smart Related Autoplay (`POST /api/songs/next`)
- When a song finishes (on Studio, Karaoke, or any route via the floating player), MUSIROC automatically finds and plays the **next best related official music video** matching the artist, style, and genre.
- Excludes your active song and the last **40 played tracks** so songs don't repeat.
- Rejects reactions, covers, slowed/reverb, karaoke, instrumental, shorts, jukeboxes, full albums, mashups, podcasts, and clips outside `75s–540s`.
- Works out-of-the-box with `yt-search` and upgrades automatically when `YOUTUBE_API_KEY` is configured.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="rhyme-engine"></a>
![Rhyme & Flow Engine](./public/readme/header-engine.svg)

<br/>

![MUSIROC Deterministic Phonetic & Rhyme Graph](./public/readme/rhyme-engine.svg)

</div>

<br/>

- **Instant Local Phonetics (`src/lib/analysis/`)**: English G2P, Hindi Devanagari Unicode, Romanized Hindi, and code-switched Hinglish — computing syllable counts, IPA rimes, internal rhymes, end-rhyme schemes, slant rhymes, multisyllabic chains, and homophones in **&lt;5ms with zero API calls**.
- **Multi-Provider AI & Free-Model Router (`llm.ts`, `openrouter-free.ts`)**: Supports **OpenRouter**, **OpenAI**, **Google Gemini**, **Anthropic**, or any **OpenAI-compatible** endpoint (including live OpenRouter `:free` discovery, task routing, caching & cooldown failover).

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="karaoke-bar-cards"></a>
![Karaoke & Bar Cards](./public/readme/header-karaoke.svg)

<br/>

![MUSIROC Fullscreen Kinetic Karaoke Mode](./public/readme/ui-karaoke.svg)

<br/>

![MUSIROC 1080×1920 Story Bar Card Studio — Neon, Sticker, Newspaper-Cut](./public/readme/ui-bar-cards.svg)

</div>

<br/>

- **Fullscreen Karaoke (`F` or Swipe Up)** with 3 viewing modes: **`Lyrics`** (pure lyrics-only when lyrics are available — zero hidden iframes), **`Video + Lyrics`** (default when YouTube + lyrics are available, 45/55 desktop split, stacked mobile), and **`Video`** (centered player; default automatically when no lyrics exist).
- **1080×1920 Story Bar Cards (`S` or Long-Press)**: Render Instagram Story / WhatsApp Status PNGs in **Neon**, **Sticker**, or **Newspaper-Cut** styles auto-tinted from album art — Web Share API on mobile & 1-click PNG download on desktop.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="indian-rap-shows"></a>
![Playlists, Collections & Shows](./public/readme/header-shows.svg)

<br/>

![MUSIROC Playlists, Collections & Reality Shows Hub](./public/readme/ui-shows.svg)

</div>

<br/>

- **Integrated Navbar Search & `Filter` Dropdown**: Live search across playlists, songs, moods, artists, and shows + 11 category chips (`All Collections`, `Playlists`, `Bollywood`, `Punjabi`, `Global Pop`, `South Indian`, `Moods`, `Rock & Indie`, `Hip-Hop`, `Devotional`, `Reality Shows`).
- **12 Live Trending Video Songs**: Dense `4×3` desktop (`2-col` mobile) grid with rank badges, durations, view counts, channel names & `Refresh`.
- **15 Multi-Genre Curated Playlists (125 tracks)**: Dense 4-column desktop (`2-col` mobile) cards with **Spotify-style 2×2 real album cover collages** (`POST /api/shows/artwork`) and square track row thumbnails inside `?playlist=<id>`.
- **10 Indian Rap Reality Show Seasons (63 artists, 196 tracks)**: 3-level drill-down across **Legacy (Raftaar &amp; KR$NA · 2026)**, **MTV Hustle S1–S5 (2019–2026)**, and **Red Bull 64 Bars India S1–S4 (2022–2026)**.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="the-vault"></a>
![The Vault — Saved Bars](./public/readme/header-vault.svg)

<br/>

![MUSIROC The Vault Masonry Wall & Double-Tap Heart Burst](./public/readme/ui-vault.svg)

</div>

<br/>

- **Double-Tap or Press `L`** on any bar in Studio to save it to **`/vault`**, filterable by **Artist**, **Song**, or **Wordplay** with instant **Bar Card** export.

<br/>

<div align="center">

<a id="guess-the-bar"></a>
![Guess the Bar — Daily Game](./public/readme/header-game.svg)

<br/>

![MUSIROC Guess the Bar Daily 3-Round Hip-Hop Game](./public/readme/ui-game.svg)

</div>

<br/>

- **Daily 3-Round Challenge (`/game`)**: **Fill the Blank**, **Who Said It?**, and **Decode It** generated dynamically from your analyzed catalog — with daily **streak tracking** and a copyable share grid.

<br/>

<div align="center">

<a id="artist-versus"></a>
![Artist Versus — Head-to-Head](./public/readme/header-versus.svg)

<br/>

![MUSIROC Artist Versus Comparison & Skill Radar](./public/readme/ui-versus.svg)

</div>

<br/>

- **Deep-Linkable Intelligence (`/artists?artist=KR%24NA`)**: Compare **Rhyme Density**, **Multisyllabics**, **Wordplay Score**, and **Syllables / Bar** head-to-head with a dual skill radar.

<br/>

<div align="center">

<a id="cypher-mode"></a>
![Cypher Mode — Freestyle Studio](./public/readme/header-cypher.svg)

<br/>

![MUSIROC Cypher Mode Freestyle Pad, Beat Sequencer & AI Punchline Score](./public/readme/ui-cypher.svg)

</div>

<br/>

- **Freestyle Over Built-In Loops (`/cypher`)**: Switch between **Boom Bap**, **Dark Trap**, and **Hard Drill**, get live bilingual rhyme highlighting, score your verse with the **AI Punchline Score**, and export it as a **Bar Card**.

<br/>

<div align="center">

<a id="slang-dictionary"></a>
![Slang Dictionary — Inline Pop-Over](./public/readme/header-slang.svg)

<br/>

![MUSIROC Inline Slang Pop-Over & Cached Glossary](./public/readme/ui-slang.svg)

</div>

<br/>

- **Zero-Friction Glossary (`/slang`)**: Tap any **Laser Cyan dotted-underlined slang word** directly inside the lyric sheet for a live pop-over definition — automatically saved to your local dictionary.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="theme-system"></a>
![Neon Theme & Auto-Vibe](./public/readme/header-theme.svg)

<br/>

![MUSIROC Neon Theme Swatches & Auto-Theme Per Song Morph](./public/readme/palette.svg)

</div>

<br/>

<div align="center">

<a id="gestures-shortcuts"></a>
![Gestures & Keyboard Shortcuts](./public/readme/header-shortcuts.svg)

<br/>

![MUSIROC Interactive Keyboard Shortcuts & Touch Gestures](./public/readme/shortcuts.svg)

</div>

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="architecture"></a>
![System Architecture](./public/readme/header-architecture.svg)

<br/>

![MUSIROC End-to-End Animated Architecture Pipeline](./public/readme/architecture-flow.svg)

</div>

<br/>

<a id="api-endpoints"></a>
## API Endpoints (13 Server Routes)

| Route | Method | Description |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Runtime capabilities, phonetic scripts, AI router & catalog status |
| `/api/songs/search` | `POST` | Multi-catalog song & artist search (iTunes IN/US, LRCLIB, YouTube) |
| `/api/songs/load` | `POST` | Synced LRC/plain lyrics, phonetics, rhymes & YouTube metadata resolution |
| `/api/songs/info` | `POST` | Song description (Wikipedia → AI → YouTube fallback), credits & streaming links |
| `/api/songs/next` | `POST` | Smart YouTube-related next-song picker for autoplay (avoids last 40 tracks) |
| `/api/songs/top-india` | `GET` | Live India charts (`01–08` + `09–16`) & up to **12 trending live music videos** (`?refresh=1`) |
| `/api/youtube/resolve` | `POST` | Validates & resolves official embeddable YouTube video IDs + fallback list |
| `/api/artwork` | `GET` | Allowlisted CORS-safe HTTPS album artwork proxy (`mzstatic`, `ytimg`, `googleusercontent`, `scdn`) |
| `/api/shows/artwork` | `POST` | Batch cover-art resolver for `/shows` 2×2 playlist collages (`200x200bb`, 24h cache) |
| `/api/analyze/bar` | `POST` | On-demand 4-language AI bar breakdown |
| `/api/artists/profile` | `POST` | Multi-region artist discography & rhyme/syllable stats |
| `/api/cypher/score` | `POST` | AI punchline coach scoring freestyle verses (`1–10`) |
| `/api/slang/lookup` | `POST` | Contextual hip-hop slang & pop-culture reference lookup |

<br/>

<a id="environment-variables"></a>
## Environment Variables (All Optional)

MUSIROC's search, synced lyrics, phonetic/rhyme engine, full YouTube playback, live India charts, trending videos, playlists, artwork collages, and related autoplay **all work with zero API keys**. Copy `.env.example` to `.env.local` to unlock AI features or official YouTube Data API v3:

```env
# Pick ONE AI provider key (priority order shown)
OPENROUTER_API_KEY=     # Default: nvidia/nemotron-3.5-lightning:free
LLM_API_KEY=            # Generic key (pair with LLM_PROVIDER / LLM_BASE_URL)
OPENAI_API_KEY=         # Default: gpt-4o-mini
GEMINI_API_KEY=         # Default: gemini-3.5-flash-lite
ANTHROPIC_API_KEY=      # Default: claude-3-5-sonnet-latest

# Optional AI overrides
LLM_PROVIDER=           # openrouter | openai | gemini | anthropic | openai-compatible
LLM_MODEL=              # Custom model ID (e.g. gemini-2.5-flash)
LLM_BASE_URL=           # Custom OpenAI-compatible base URL

# Optional YouTube Data API v3 key (upgrades yt-search fallback; server-only)
YOUTUBE_API_KEY=
```

> API keys are read strictly inside Next.js server route handlers and are **never exposed to the browser**.

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="tech-stack"></a>
![Engineered Tech Stack](./public/readme/header-stack.svg)

<br/>

![MUSIROC Full Animated Tech Stack Board](./public/readme/tech-stack.svg)

</div>

<br/>

<details>
<summary><strong>Explore Full Project Folder Structure (click to expand)</strong></summary>

```text
musiroc/
├── .env.example                        # Template for optional AI & YouTube keys
├── DOCS.md                             # Exhaustive technical, API, storage & compliance reference
├── public/
│   ├── bg/musiroc-studio-bg.jpg        # Late-night neon soundstage backdrop
│   ├── landing/                        # 10 H.264 +faststart MP4 component videos & 10 JPG posters
│   ├── readme/                         # 37 self-contained animated SVG mockups, icons & headers
│   ├── favicon.ico
│   ├── manifest.json                   # Installable PWA manifest
│   └── sw.js                           # Offline-resilient service worker
└── src/
    ├── app/
    │   ├── api/                        # 13 route handlers (see API Endpoints table above)
    │   ├── artists/page.tsx            # Artist Profiles & Versus comparisons
    │   ├── cypher/page.tsx             # Freestyle pad + looping beats + AI score
    │   ├── game/page.tsx               # Guess the Bar daily 3-round game
    │   ├── shows/page.tsx              # Playlists (15 / 125), Trending (12) & Shows (10 / 63 / 196)
    │   ├── slang/page.tsx              # Slang & Reference Dictionary
    │   ├── vault/page.tsx              # Saved bars masonry wall
    │   ├── globals.css                 # Tailwind v4 tokens, fonts, liquid glass & animations
    │   ├── icon.svg                    # App vector favicon
    │   ├── layout.tsx                  # Google Fonts <link> (Vercel-safe), PWA & GlobalPlayerProvider
    │   └── page.tsx                    # Animated Landing Page / Active Song Studio
    ├── components/
    │   ├── brand/musiroc-logo.tsx
    │   ├── landing/                    # musiroc-landing · hero-sculpture-canvas · soundwave-ribbon-reel · spaces-showcase-grid · audio-tunnel-portal · scroll-engine
    │   ├── navigation/floating-dock.tsx
    │   ├── player/global-player-provider.tsx
    │   ├── pwa/pwa-register.tsx
    │   └── studio/                     # bar-card-modal · musiroc-studio · flow-map-strip · karaoke-overlay · slang-popover · vibe-backdrop · youtube-audio-engine
    ├── lib/
    │   ├── analysis/                   # language.ts · phonetics.ts · rhymes.ts · llm.ts · openrouter-free.ts
    │   ├── shows/                      # music-collections.ts · indian-rap-shows.ts
    │   ├── storage/musiroc-store.ts    # Persistent cache, Vault, Game, Slang, offsets & state
    │   ├── vibe/color-extractor.ts     # Album-art 3-color palette extraction
    │   └── youtube/video-resolver.ts   # Video scoring, metadata extraction & caching
    └── types/                          # analysis.ts · yt-search.d.ts
```

</details>

<br/>

![MUSIROC Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="quick-start"></a>
![Quick Start](./public/readme/header-quickstart.svg)

<br/>

![MUSIROC Animated Quick Start Terminal](./public/readme/quickstart-terminal.svg)

</div>

<br/>

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure AI / YouTube keys (everything else works without keys)
cp .env.example .env.local
# Add GEMINI_API_KEY (or OPENROUTER_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY)
# Optional: YOUTUBE_API_KEY

# 3. Launch MUSIROC Studio on http://localhost:3000
npm run dev

# 4. Checks & Production Build
npx tsc --noEmit && npm run lint && npm run build
npm run start
```

### Vercel Deployment
- **Fonts**: Loaded via direct Google Fonts `<link>` in [layout.tsx](./src/app/layout.tsx) (with CSS variables in [globals.css](./src/app/globals.css)) instead of `next/font/google` to prevent Next.js 15.5.29's `loader.js` regex crash on Vercel.
- **Env Vars**: Add `GEMINI_API_KEY` (or your chosen AI key) and optional `YOUTUBE_API_KEY` in **Vercel Project Settings → Environment Variables**.
- **Full Technical Docs**: See **[DOCS.md](./DOCS.md)** for complete `localStorage` keys, mobile breakpoints, YouTube compliance rules, keyboard shortcuts, and API schemas.

<br/>

## License, Security & Community

- **License**: Released under the **[MIT License](./LICENSE)** — © 2026 Krishna Baviskar (MUSIROC).
- **Security Policy**: Report vulnerabilities privately — see **[SECURITY.md](./SECURITY.md)**.
- **Code of Conduct**: Contributor Covenant v2.1 — see **[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)**.
- **Accessibility**: Keyboard navigation, reduced-motion, ARIA & mobile guidelines — see **[ACCESSIBILITY.md](./ACCESSIBILITY.md)**.
- **Contributing**: Setup, checks, compliance rules & PR templates — see **[CONTRIBUTING.md](./CONTRIBUTING.md)**.
- **GitHub Templates**: Bug report, feature request & PR templates live under [`.github/`](./.github/).

<br/>

<a id="author"></a>
## Author & Contact

<div align="center">

**Krishna Baviskar**

[![Email](https://img.shields.io/badge/Email-krishnabaviskar40%40gmail.com-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:krishnabaviskar40@gmail.com)
&nbsp;
[![LinkedIn](https://img.shields.io/badge/LinkedIn-krishna--baviskar-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/krishna-baviskar)
&nbsp;
[![GitHub](https://img.shields.io/badge/GitHub-krishna--baviskar-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/krishna-baviskar)

<p>
  <strong>Name:</strong> Krishna Baviskar &nbsp;·&nbsp;
  <strong>Email:</strong> <a href="mailto:krishnabaviskar40@gmail.com">krishnabaviskar40@gmail.com</a> &nbsp;·&nbsp;
  <strong>LinkedIn:</strong> <a href="https://www.linkedin.com/in/krishna-baviskar">linkedin.com/in/krishna-baviskar</a>
</p>

</div>

<br/>

<div align="center">

![MUSIROC — Decode the bars. Understand the art.](./public/readme/equalizer-footer.svg)

</div>
