<p align="center">
  <img src=".github/banner.png" alt="UHF TV" width="100%">
</p>

<h3 align="center">A television that runs on your own computer.</h3>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/NEXT.JS-0a0a09?style=flat-square&logo=nextdotjs&logoColor=f4f4f0">
  <img alt="TypeScript" src="https://img.shields.io/badge/TYPESCRIPT-0a0a09?style=flat-square&logo=typescript&logoColor=f4f4f0">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLITE-0a0a09?style=flat-square&logo=sqlite&logoColor=f4f4f0">
  <img alt="Runs locally" src="https://img.shields.io/badge/RUNS-LOCALLY-ff3b1f?style=flat-square&labelColor=0a0a09">
</p>

Open it and something is already playing. Down the sidebar there's motorsport, boxing, cartoons, 47,000 tech
videos, design and style. Press `S` and it drops you into
something at random, mid-broadcast, like flipping channels.

- **No account, no feed.** A hand-picked set of channels, kept in a database on your machine.
- **Plays most things.** YouTube, live HLS channels, M3U playlists, MP4 and embeds.
- **Made for the keyboard.** Surf, search and go fullscreen without the mouse.

## Quick start

```bash
git clone https://github.com/smolvivek/uhf-tv.git
cd uhf-tv
npm install
npm run dev
```

Then open http://127.0.0.1:3456. `npm run build && npm start` for a production build.

## What's on

| | Section | What you'll find |
| --- | --- | --- |
| **Style** | Style | How to dress, tailoring, brands and culture, Japanese fashion channels |
| | Watches & Shoes | Watches, boots and shoes |
| | Design & Architecture | Buildings, homes, branding, Japanese design channels |
| **Sport** | Motorsport | Live TV, F1, MotoGP, motocross, rally, endurance, NASCAR and drift |
| | Boxing & Football | Plus MMA, kickboxing and outdoor sport |
| | Training | Bodybuilding, calisthenics, mobility, Olympic weightlifting |
| **Tech** | Making | Workshop builds, machining, electronics, robots |
| | Science | Physics, chemistry, biology, space |
| | Code | Programming, systems, security, math |
| | AI | Machine learning and data |
| | Games & Graphics | Game development, demoscene, visual design |
| | History & Ideas | Computing history, society, business |
| **Off Duty** | Cartoons | Looney Tunes, Tom and Jerry, Hanna-Barbera, retro and anime channels |
| | Comedy & Classic TV | |
| | Culture | Arts, comedy, music, film |
| | Movies, Shows & Anime | A free public-domain shelf, plus the TMDB catalog with a key |
| | 15-Min Breaks | Short films, documentaries, sports highlights |
| | News | World news |
| | Ambient / PiP | Cab-view trains, space, nature |

The tech sections and Culture are built from [HackerTube](https://hackertube.org) and
[TristanTube](https://karpathy.ai/tristan-tube/). Thanks to both; see [Catalogs](#catalogs).

There's also a link to [Lulu-fm](https://lulu-fm.vercel.app) for music.

The style, design and training channels are listed in [`lib/picks.ts`](lib/picks.ts). Edit that file to make
it yours. New uploads are picked up every few hours.

## Keys

| Key | Action |
| --- | --- |
| `S` | Tune In: a random item, joined mid-broadcast |
| `↑` `↓` | Previous / next (previous / next episode for a TMDB show) |
| `/` | Search |
| `←` `→` | Back / forward 5 seconds |
| `J` `L` | Back / forward 10 seconds |
| `T` | Theatre mode (`Esc` leaves) |
| `F` | Fullscreen |
| `M` | Mute |

Shortcuts are off while you type. Mute can't reach inside third-party embeds.

Two switches change how it plays: **Auto next**, beside the player, rolls on to the next item when one ends;
**Under 20 min**, at the top, hides longer videos.

## Optional keys

Put these in `.env.local` (see [`.env.example`](.env.example)) and restart. The `NEXT_PUBLIC_*` templates are
baked in at build time, so with `npm start` run `npm run build` again.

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

## Watch on your phone

With [Tailscale](https://tailscale.com) on both the computer and the phone, the app can be reached privately
from anywhere, as long as the computer is awake.

1. In `.env.local`, set `UHF_ALLOWED_HOSTS` to the computer's Tailscale name, such as `my-mac.tail1234.ts.net`.
2. Restart the app, then run `tailscale serve --bg --https=3456 http://127.0.0.1:3456`.
3. On the phone, open `https://my-mac.tail1234.ts.net:3456`. On iOS, Share → Add to Home Screen.

Use `serve`, never `funnel`: `funnel` would put the app on the public internet.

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

- **[TristanTube](https://karpathy.ai/tristan-tube/)** (about 47,000 videos): Tristan's channel list, read from the
  site's `videos.json`. Sorted into sections by channel, in [`lib/tech-sections.ts`](lib/tech-sections.ts).
- **[HackerTube](https://hackertube.org)** (about 6,500 videos): sorted by its own subject areas. Read from the [official data export](https://hackertube.org/data) (ODC-By 1.0,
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

The server listens on `127.0.0.1` and the API rejects cross-site requests, and any hostname that isn't local or
listed in `UHF_ALLOWED_HOSTS`.
The proxy will fetch any http(s) URL, so do not expose this app to a network.

Only add streams you have the right to watch.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. The system design and categories are fixed; additions follow them.

## License

[MIT](LICENSE). The videos, channels and catalogs belong to their owners.
