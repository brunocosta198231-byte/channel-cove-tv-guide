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
- Playlist/EPG URLs are stored per device in localStorage (use-library.tsx) — no accounts needed.
- Live/movie/series split is decided by `classify` in src/lib/iptv.ts (URL path /movie/ /series/, then group-title keywords) — one place to tune.
- All playback goes through /api/stream (src/routes/api/stream.ts), which rewrites HLS playlists — http:// providers are blocked on the https site and many lack CORS.
- Xtream login (server/port/user/pass) is turned into get.php?...&output=m3u8 + xmltv.php by `xtreamUrls` — HLS output lets the browser play live channels.
- Provider host is hidden in src/lib/provider.ts (PROVIDER_HOST); users only enter name, user, password and the "Servidor" number — matches the Next+ style login the user wants.
