# Nostalgia Universe

Interactive Music Memory Universe: mood worlds, YouTube IFrame playback, optional YouTube Data API playlist hydration, Spotify-powered discovery with safe fallbacks, semantic search, memory vault, profile journey, settings, and local personalization.

## Run

This is a static frontend. Open `index.html`, or serve the folder with any static server.

## API Setup

Copy `js/config.example.js` to `js/config.js` and include it before `js/app.js` on pages where you want live API config.

Required live integrations:

- `youtubeApiKey`: browser-restricted YouTube Data API v3 key. The verified Lofi playlist is `PLi-epCWqWTgKjhTGZVkmN3OLBRQG2mt2W` and is only used by `lofi.html`.
- `spotifyTokenEndpoint`: backend endpoint returning `{ "access_token": "..." }`. Keep `SPOTIFY_CLIENT_SECRET` on the server.
- Weather mode is optional and currently permission-gated with a production hook point.

Fallback behavior:

- YouTube IFrame playback still works without YouTube Data API metadata.
- Spotify recommendations fall back to curated, taxonomy-locked mood data.
- Empty memory/profile states render useful setup content.

## Implemented Pages

Home, Lofi, Sad, Alone, Love, Motivation, Night Drive, Rain, Retro, Instrumental, Focus, Discover, Search, Memory Vault, Profile, Settings.

## Interactive Systems

Mood canvas, particle worlds, music-reactive player state, queue drawer, shuffle/repeat/volume/progress, semantic search overlay with `/` shortcut, optional voice search, local memory notes, taste fingerprint, Pomodoro focus tools, ambient mixer persistence, mobile bottom navigation, AI DJ actions, cinematic PJAX transitions, and API failure fallbacks.

## Deployment

Deploy as static files on Vercel, Netlify, Cloudflare Pages, or any static host. Add a small serverless route for `SPOTIFY_TOKEN_ENDPOINT` if using live Spotify discovery. Never place Spotify client secrets in frontend JavaScript.
