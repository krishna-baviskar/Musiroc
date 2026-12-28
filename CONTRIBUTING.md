# Contributing to MUSIROC

Thank you for helping improve **MUSIROC**! Before contributing, please read our [Code of Conduct](./CODE_OF_CONDUCT.md), [Security Policy](./SECURITY.md), and [Accessibility Statement](./ACCESSIBILITY.md).

## Getting Started

```bash
# 1. Fork & clone the repository
git clone https://github.com/krishna-baviskar/Musiroc.git
cd Musiroc

# 2. Install dependencies
npm install

# 3. Optional: copy env template (most features work without any key)
cp .env.example .env.local

# 4. Run dev server
npm run dev
```

## Making Changes

1. Create a focused branch from `main` (e.g., `fix/mobile-search-bar` or `feat/playlist-filters`).
2. Keep edits minimal and scoped to the issue or feature.
3. Follow existing TypeScript, React 19, Tailwind CSS v4, and App Router conventions.
4. Preserve keyboard accessibility, `prefers-reduced-motion`, and responsive layouts (`360px` mobile up to `1280px+` desktop).

## Required Checks Before Opening a PR

Run all three commands and confirm they exit with `0`:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Project Rules & Compliance

- **Never commit secrets**: Do not commit `.env.local`, API keys, or tokens. Keep all provider keys server-side inside `src/app/api/**` or `src/lib/**`.
- **YouTube IFrame Compliance**: Do not extract/download YouTube audio, do not hide/shrink actively playing YouTube iframes below `200×200px`, and do not bypass ads or restrictions.
- **No Unnecessary Ads or Trackers**: Keep MUSIROC's own interface ad-free and privacy-friendly.
- **Brand Consistency**: Always use **MUSIROC** / **Musiroc**.

## Pull Requests

- Use the provided PR template and link related issues.
- Include desktop and mobile screenshots for UI changes.
- Mention any new environment variables (and update `.env.example` and `DOCS.md`).
