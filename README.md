# UHF TV

A local, dark-mode channel-surfing hub for quick breaks. For personal desktop use.

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:3456
```

`npm run build && npm start` for a production build.

Optional keys go in `.env.local` (see `.env.example`). After changing `TMDB_API_KEY` or `YOUTUBE_API_KEY`, restart.
The `NEXT_PUBLIC_*` templates are baked in at build time, so with `npm start` run `npm run build` again.

| Variable | What it does |
| --- | --- |
| `TMDB_API_KEY` | Turns on the TMDB catalog in Movies, Shows & Anime |
| `NEXT_PUBLIC_MOVIE_EMBED_TEMPLATE`, `NEXT_PUBLIC_TV_EMBED_TEMPLATE` | Default player URLs for TMDB titles (also editable in Settings) |
| `YOUTUBE_API_KEY` | Imports whole YouTube playlists instead of the latest 15 |

## Install as a desktop app

With the server running, open http://127.0.0.1:3456, then:

- **Brave**: menu → Save and share → Install page as app.
- **Safari**: File → Add to Dock.

The installed app gets its own window and Dock icon. It still needs the server running; if it isn't, the app
shows a "No signal" screen and reconnects by itself.

### Start at login (macOS)

`./scripts/autostart.sh install` runs the server in the background every time you log in;
`./scripts/autostart.sh remove` undoes it. It serves the built app, so after changing code run `npm run build`.

## Views

The sidebar leads with style and design, then **Sport**, then **Off Duty**:

- **Style**: how to dress, tailoring, brands and culture, and Japanese fashion channels.
- **Watches & Shoes**
- **Design & Architecture**: buildings, homes, branding, and Japanese design channels.

The channels for these are listed in `lib/picks.ts`. New uploads are picked up every few hours, and the
channel menu at the top narrows a view to one channel. The rest:

- **Motorsport**: live TV channels, then F1 & formula, bikes and the Isle of Man TT, motocross and supercross,
  rally and Dakar, endurance and GT (including the Suzuka 8 Hours), NASCAR/drag/drift.
- **Training**: bodybuilding, calisthenics and mobility channels from YouTube (listed in `lib/picks.ts`).
- **Cartoons**: Looney Tunes, Tom and Jerry, Hanna-Barbera and more from Warner's official channels, free retro,
  90s and anime TV channels, plus public-domain classics.
- **Music**: a link to [Lulu-fm](https://lulu-fm.vercel.app).
- **Comedy & Classic TV**, **Boxing & Football**, **News**.
- **Movies, Shows & Anime**: a free public-domain shelf, plus the TMDB catalog when a key is set.
- **HackerTube** and **TristanTube**: the two tech video catalogs.
- **15-Min Breaks**: short films, documentaries and sports highlights.
- **Ambient / PiP**: cab-view trains, space, nature.

## Lulu

If Lulu (the desktop pet in the parent folder) is running on this Mac, her menu bar icon has:

- **Watch TV** and **Channel surf**. They start this app if it isn't running.
- **Break buddy** (off by default): after 50 minutes of work she trots to your cursor. Click her for a random
  short video; ignore her and she gives up after three minutes.

While something is playing, she sits and watches.

## Keys

| Key | Action |
| --- | --- |
| `↑` / `↓` | Previous / next channel (previous / next episode for a TMDB show) |
| `S` | Tune In: a random item, joined mid-broadcast |
| `T` | Theater mode (`Esc` leaves) |
| `M` | Mute |
| `F` | Fullscreen |
| `/` | Search |

Shortcuts are off while you type. Mute can't reach inside third-party iframe embeds.

## Modes

- **24/7 Channel Mode** (Motorsport, Cartoons, Comedy and 15-Min Breaks): plays the next item when one ends, and skips ones that fail.
- **Quick Break (<20m)**: hides videos known to be 20 minutes or longer.

## Adding content

Paste a YouTube, Vimeo, Dailymotion, Twitch, Reddit or Streamable link with type **Auto** and it plays in that
site's own player.

**Add content** takes a single stream (`hls`, `mp4`, `youtube`, `iframe`), an M3U playlist (URL or pasted),
a YouTube playlist or RSS feed, or a bulk list of links / JSON.

If an HLS or MP4 stream is blocked by CORS, use "Play through proxy". Per-stream `Referer` and `User-Agent`
can be set when adding it. Embeds are sandboxed; the shield button turns that off for a player you trust.

## Catalogs

Downloaded automatically the first time the app runs. To refresh them, use Settings → Refresh or `npm run ingest`;
your favorites are kept.

- **TristanTube** (about 47,000 videos): read from the site's `videos.json`.
- **HackerTube** (about 6,500 videos): read from the [official data export](https://hackertube.org/data) (ODC-By 1.0,
  credit HackerTube).
- **Race videos**: the newest uploads from 26 series' own YouTube channels, for events no TV channel carries,
  refreshed each time the app starts. See `lib/motorsport.ts`.
- **Live channels** from [iptv-org](https://github.com/iptv-org/iptv): a hand-picked list of free channels in
  `lib/iptv.ts`. Each is tested on refresh and dropped if it doesn't answer. For more, use
  Add content → M3U with any iptv-org playlist URL.

## Data

Everything is in `data/library.db` (SQLite). To back it up, stop the app and copy `data/`.
Streams you added to the older `data/streams.json` are imported on first run; that file is left as it was.

## Local only

The server listens on `127.0.0.1` and the API rejects non-local and cross-site requests.
The proxy will fetch any http(s) URL, so do not expose this app to a network.

Only add streams you have the right to watch.
