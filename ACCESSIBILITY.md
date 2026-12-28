# Accessibility Statement

**MUSIROC** aims to make music discovery, synced lyrics, karaoke, and lyrical analysis usable across desktop, tablet, and mobile devices, including keyboard and assistive-technology workflows.

## What We Currently Support

- **Keyboard Navigation**:
  - `Space` — Play / Pause active song
  - `F` — Open Fullscreen Karaoke Overlay
  - `ArrowDown` / `J` and `ArrowUp` / `K` — Move between lyric bars
  - `L` — Save / unsave active bar to Vault
  - `S` — Open Story Bar Card export modal
  - `Escape` — Close active overlays, dropdowns, and dialogs
- **Reduced Motion Support**: Landing page animations, 3D WebGL hero sculpture loops, ribbon/tunnel transitions, and layout transitions respect `prefers-reduced-motion: reduce` (`useReducedMotionPref()` and `motion-reduce:transition-none`).
- **Semantic Structure & ARIA Attributes**: Uses semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<footer>`), ARIA roles (`tablist`, `tab`, `dialog`, `region`, `status`, `slider`), `aria-label`, `aria-expanded`, `aria-selected`, and `aria-pressed` states on interactive controls.
- **Responsive Mobile Support**: Tested at `360×780`, `390×844`, and `1280×800` with zero horizontal overflow, readable wrapped titles (`line-clamp`), stacked mobile headers, and accessible touch controls.
- **Readable Contrast & Captions**: Dark/light bottom gradient scrims protect text contrast on Spaces cards and the full-bleed 3D hero; synced lyrics and song descriptions provide text context alongside audio/video.

## Known Accessibility Limitations

We are actively documenting and improving the following areas:
- **Embedded YouTube Player**: Playback controls, captions, and screen-reader behavior inside the YouTube iframe depend on YouTube's official player UI.
- **Decorative 3D Canvases & Videos**: The WebGL hero sculptures, portal accents, and ambient looping videos are decorative (`aria-hidden="true"` where appropriate); keyboard users can still navigate directly to search, charts, shows, and Studio controls.
- **Dragging the Floating Player**: Repositioning the floating vinyl player uses pointer drag events; the player remains clickable (`Play/Pause`, `Studio ↗`, `×`) with standard buttons and keyboard focus.
- **Dynamic Album-Art Palettes**: Automatically extracted accent colors vary by song cover; some rare bright/pastel covers may yield lower contrast against subtle glass borders than default neon tokens.
- **Manual Assistive-Technology Audits**: Full cross-platform VoiceOver, TalkBack, and NVDA audits are ongoing and welcome community feedback.

## Reporting an Accessibility Issue

If you encounter a barrier while using MUSIROC, please open an issue at `https://github.com/krishna-baviskar/Musiroc/issues` with:
- The page/route (e.g. `/`, `/shows`, `/vault`, Karaoke overlay)
- Device, screen size, browser, and assistive technology used (if applicable)
- A brief description of what prevented access or looked hard to read/operate
