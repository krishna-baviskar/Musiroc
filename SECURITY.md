# Security Policy

## Supported Versions

Only the latest code on the `main` branch and current production deployments receive security updates.

| Version / Branch | Supported |
| :--- | :---: |
| `main` (v0.1.x) | Yes |
| Older commits / forks | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues, pull requests, or discussions.**

Report vulnerabilities privately using GitHub Private Vulnerability Reporting:
- Open a private security advisory at: `https://github.com/krishna-baviskar/Musiroc/security/advisories/new`

Include in your report:
1. A clear description of the vulnerability and potential impact.
2. Steps to reproduce (affected route/endpoint, payload, browser/device).
3. Proof-of-concept screenshot, request/response log, or suggested fix (if available).

### Response Targets
- **Initial acknowledgement**: Within 72 hours.
- **Triage & fix assessment**: Within 7 days for confirmed vulnerabilities.
- **Public disclosure**: Coordinated after a patch is deployed on `main`.

## Built-In Security Practices

- **Server-Only Secrets**: All API keys (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `LLM_API_KEY`, `YOUTUBE_API_KEY`) are read strictly inside Next.js server route handlers and are never bundled into client-side code.
- **Gitignored Environment Files**: `.env*` files are excluded via `.gitignore` (only `.env.example` is tracked).
- **SSRF Protection on Artwork Proxy**: `GET /api/artwork` enforces HTTPS only and validates hostnames against an explicit allowlist (`mzstatic.com`, `ytimg.com`, `googleusercontent.com`, `scdn.co`).
- **Input Validation**: API route handlers validate and bound incoming payloads using `zod` schemas (query lengths, ID formats, URL protocols, batch sizes).
- **Strict YouTube Embed Compliance**: MUSIROC embeds official YouTube videos via the YouTube IFrame Player API without extracting, proxying, or downloading YouTube audio/video streams.
- **Client-Side Data Only**: User preferences, saved Vault bars, sync offsets, slang dictionary entries, and game streaks are stored locally in the browser (`localStorage`) with no central user database or credential storage.

## Out of Scope
- Third-party outages, rate limits, or policies of external services (YouTube, iTunes/Apple RSS, LRCLIB, Wikipedia, OpenRouter, Google Gemini, OpenAI, Anthropic).
- Vulnerabilities requiring physical access to a user's unlocked browser storage.
