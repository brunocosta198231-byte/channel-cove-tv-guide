<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## IPTV app
- M3U and XMLTV are fetched through server functions in src/lib/iptv.functions.ts — avoids browser CORS blocks on provider URLs.
- Access is by email account + admin approval (public.members.status, admin via user_roles; admin emails seeded in public.admin_emails, auto-approved by signup trigger) — provider account never leaves the server.
- Live/movie/series split is decided by `classify` in src/lib/iptv.ts (URL path /movie/ /series/, then group-title keywords) — one place to tune.
- All playback goes through /api/stream (src/routes/api/stream.ts), which rewrites HLS playlists — http:// providers are blocked on the https site and many lack CORS.
- Xtream account lives in secrets XTREAM_USERNAME/XTREAM_PASSWORD; provider.server.ts builds get.php?...&output=m3u8 (HLS plays in browsers).
- Channel URLs reach the browser only as AES-GCM tokens (stream-token.server.ts, STREAM_KEY); /api/stream accepts tokens only, so it is not an open relay.
- useSpatialNav gives D-pad focus movement for Android TV; manifest.webmanifest gives home-screen install (no service worker).
- Distribute the uploaded APK unchanged from public/download/Nexa_Play.apk so the static download does not require an app session.
- Home (/) is a full-screen launcher without the side menu; last live channel id is kept in localStorage (src/lib/last-channel.ts) for its muted preview — device-local convenience, not account data.
- Overlays (Player, Detail) carry data-nav-trap so useSpatialNav keeps D-pad focus inside the top overlay instead of the page behind.
- Movie info comes from Xtream player_api get_vod_info (loadMovieInfo). Séries come from player_api get_series/get_series_info (loadSeries, loadSeriesInfo), not the M3U — the M3U has no /series/ entries; episode urls are sealed server-side.
- Video owns live HLS tuning and source cleanup; reuse its video element during zapping to avoid recreating the display surface, and leave VOD buffering unchanged.
- Live playback always uses the in-app web player (zapping/channel panel); movies/episodes go to the NexaNativePlayer ExoPlayer bridge when present — WebView cannot decode AC3/EAC3 audio or MKV subtitles.
- Overlays (Detail, series detail, Player) register with useBackClose so the Android/browser Back closes the top overlay instead of leaving the page.
- Android VOD uses /api/stream?direct=1, which 302s to the provider's first redirect hop so the device downloads itself — VOD CDNs (Cloudflare) return 403 to datacenter IPs; APK allows cleartext + cross-protocol redirects for this.
- Android PlaybackActivity draws its own TiviMate-style bar (useController=false) and gets the title via the "title" extra — keeps movie/episode controls identical on TV and web.

- Watch progress is device-local and account-scoped, persists metadata without stream tokens, and matches movies by category/title rather than unstable playlist indices; series progress is per episode with its parent series ID.
- Native VOD receives the resume position in milliseconds and returns progress in seconds through the origin-restricted WebView event; D-pad left/right seek 15 seconds while visible jump buttons stay at 2 minutes.
- Defer overlay history pushes until the effect is stable so StrictMode replay cannot queue a Back before the replacement push and leave the app.
- Presence: each open app heartbeats every 30s into public.device_sessions (src/hooks/use-presence.ts); a device is online for 75s after its last beat and the server refuses a 4th concurrent device per non-admin account (shouldBlock in src/lib/presence.ts) — limit is enforced server-side, not in the client.
- Session duplicate/sharing flags in Membros come from analyseActiveSessions (AI Gateway, gpt-6-astra, admin button, on demand) — only accounts with 2+ live sessions are sent; it only informs, the 3-device block stays deterministic.
- Phone opens in landscape: Android activities use sensorLandscape and the web manifest sets orientation landscape — matches the TiviMate-style layout.
- Android activities run immersive sticky (status + nav bars hidden, cutout short edges) — the app fills the whole screen like TiviMate.
- Android PlaybackActivity handles phone touch with a GestureDetector on the PlayerView: tap toggles the bar, double tap left/right seeks 15 s — matches the D-pad 15 s step.
