<p align="center">
  <img src=".github/banner.png" alt="UHF TV" width="100%">
</p>

<h3 align="center">A television for your own library. Next.js + SQLite.</h3>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/NEXT.JS-0a0a09?style=flat-square&logo=nextdotjs&logoColor=f4f4f0">
  <img alt="TypeScript" src="https://img.shields.io/badge/TYPESCRIPT-0a0a09?style=flat-square&logo=typescript&logoColor=f4f4f0">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLITE-0a0a09?style=flat-square&logo=sqlite&logoColor=f4f4f0">
  <img alt="Runs locally" src="https://img.shields.io/badge/RUNS-LOCALLY-ff3b1f?style=flat-square&labelColor=0a0a09">
</p>

A web TV you run yourself. It keeps a library of videos and live channels in a SQLite file, plays
them in the browser, and serves an Android TV app that behaves like a television.

- **Library:** 56,000+ videos across 20 sections, plus ~280 live channels, all searchable.
- **Films:** Bollywood, Tollywood and Hollywood features from channels that hold the rights.
- **One search box:** the whole library first, then YouTube for anything it doesn't have.
- **Sources:** YouTube, live HLS, M3U playlists, MP4, iframe embeds.
- **Playback:** autoplay, auto next, random seek, keyboard control, proxy for CORS-blocked streams.
- **Local only:** binds to `127.0.0.1`, no account, no telemetry.

Website: https://uhf-tv.vercel.app

## Quick start

```bash
git clone https://github.com/smolvivek/uhf-tv.git
cd uhf-tv
npm install
npm run dev
```

Open http://127.0.0.1:3456 in a browser. `npm run build && npm start` for a production build.
The catalogs download on first run (a few minutes); the interface is usable while they do.

## Sections

| Group | Section | Contents |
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
| | Movies, Shows & Anime | Full films (Bollywood, Tollywood, Hollywood), live film channels, a public-domain shelf, plus the TMDB catalog with a key |
| | 15-Min Breaks | Short films, documentaries, sports highlights |
| | News | World news |
| | Ambient / PiP | Cab-view trains, space, nature |

Sections that carry tags show them as a second row: Films has **All Films · Bollywood · Tollywood ·
Hollywood · TV Shows · Documentaries · Anime**. Live TV gathers the live channels from every section
into one dial of its own.

## Search

One box, `/` on a keyboard, `SEARCH` on the TV. It runs the whole library — live channels included —
and when the library has little to offer it asks YouTube and returns those as playable items too.
Answers say where they came from: *12 IN LIBRARY · 8 ON YOUTUBE*. YouTube results are cached for ten
minutes and never stored in the library.

`GET /api/search?q=` returns the same thing as JSON.

## Keys

| Key | Action |
| --- | --- |
| `S` | Tune In: a random item, joined mid-broadcast |
| `↑` `↓` | Previous / next (previous / next episode for a TMDB show) |
| `/` | Search |
| `←` `→` | Back / forward 5 seconds |
| `J` `L` | Back / forward 10 seconds |
| `Space` | Play / pause |
| `T` | Theatre mode (`Esc` leaves) |
| `F` | Fullscreen |
| `M` | Mute |

Shortcuts are off while you type. Mute can't reach inside third-party embeds.

- **Auto next** (beside the player): plays the next item when one ends.
- **Under 20 min** (top bar): hides longer videos.

## Optional keys

Put these in `.env.local` (see [`.env.example`](.env.example)) and restart. The `NEXT_PUBLIC_*`
templates are baked in at build time, so with `npm start` run `npm run build` again.

| Variable | What it does |
| --- | --- |
| `TMDB_API_KEY` | Turns on the TMDB catalog in Movies, Shows & Anime |
| `NEXT_PUBLIC_MOVIE_EMBED_TEMPLATE`, `NEXT_PUBLIC_TV_EMBED_TEMPLATE` | Default player URLs for TMDB titles (also editable in Settings) |
| `YOUTUBE_API_KEY` | Imports whole YouTube playlists instead of the latest 15 |
| `UHF_ALLOWED_HOSTS` | Extra hostnames the API will answer to, comma separated |

## Android TV

There is a native TV app in [`android-tv`](android-tv): full screen, a section rail, channel numbers,
and a remote that works the way a television does. Every release is a signed APK on the
[releases page](https://github.com/smolvivek/uhf-tv/releases).

**Install.** Download `app-release.apk` onto the TV (Downloader, a USB stick, or `adb install -r`),
sideload it, and open it. On first run it asks for the server's address, for example
`http://192.168.1.246:3456`. Hold that address to the server's `UHF_ALLOWED_HOSTS` if you set one.

**It is a companion, not a second library.** The app is a thin client: it reads `/api/library` for
the sections, `/api/items` for what's in them and `/api/search` for the search box, and plays what
you pick. Add a source, a film channel or a tag on the server and it appears on the TV without a new
APK.

**What it does for viewing:**

- Newest first, with the age under each title (`1D AGO`), so the list reads like a release feed.
- Films become a shelf you can narrow: All · Bollywood · Tollywood · Hollywood.
- Live channels have their own dial: `CH+`/`CH-` walk the section like a tuner.
- A film whose owner forbids embedding is skipped — YouTube's own error is caught and the next
  channel plays instead, up to five in a row before it stops and says so.
- HLS and MP4 play in ExoPlayer (hardware decoding, per-stream `Referer`/`User-Agent`, the server's
  proxy); YouTube plays through the IFrame API with its chrome off.

| Button | Browse | Playing |
| --- | --- | --- |
| `↑` `↓` | Move through channels | Next / previous channel |
| `←` `→` | Move along sections and tags | Back / forward 10 seconds |
| `OK` | Play the highlighted channel | Show or hide the on-screen display |
| `CH+` `CH-` · `PAGE±` | Previous / next section | Next / previous channel |
| `SEARCH` | Search the library and YouTube | — |
| `II` (play/pause) | — | Pause / resume |
| `BACK` | Exit | Back to the library |
| `MENU` | Server settings | Server settings |

Some firmwares (Xiaomi Mi TV among them) keep `CH+`/`CH-` for their own tuner; `PAGE±` and the D-pad
do the same thing. Build instructions and the full remote map: [`android-tv/README.md`](android-tv/README.md).

## Self-host it

The library wants a machine that is always on. Both paths keep the database in a volume, listen on
`0.0.0.0`, and accept any `Host` header (a container cannot know the address a television will use).
Open `http://<server>:3456` in any browser on the network, and put the same address into the TV app.

**Docker**

```bash
docker run -d --name uhf-tv --restart unless-stopped \
  -p 3456:3456 -v uhf-data:/data uhf-tv
```

Or with the included [`docker-compose.yml`](docker-compose.yml):

```bash
docker compose up -d
```

**Proxmox VE** — one command on the host, which creates a Debian LXC and installs the app inside:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
```

It prints the container's address when it finishes. Variables (storage, cores, memory, branch,
unattended): [`packaging/README.md`](packaging/README.md).

**Both paths:** data lives in `/data/library.db` (`/var/lib/uhf-tv/library.db` on Proxmox) and
survives updates; the first catalog download takes a few minutes in the background.

## Watch on a phone

With [Tailscale](https://tailscale.com) on both machines the app is reachable from anywhere, as long
as the server is awake.

1. Set `UHF_ALLOWED_HOSTS` to the machine's Tailscale name, such as `my-mac.tail1234.ts.net`.
2. Restart, then `tailscale serve --bg --https=3456 http://127.0.0.1:3456`.
3. On the phone open `https://my-mac.tail1234.ts.net:3456`; on iOS, Share → Add to Home Screen.

Use `serve`, never `funnel`: `funnel` would put the app on the public internet.

## Add your own

**Add content** takes a single stream (`hls`, `mp4`, `youtube`, `iframe`), an M3U playlist (URL or
pasted), a YouTube playlist or RSS feed, or a bulk list of links / JSON. Paste a YouTube, Vimeo,
Dailymotion, Twitch, Reddit or Streamable link with type **Auto** and it plays in that site's player.

If an HLS or MP4 stream is blocked by CORS, use "Play through proxy". Per-stream `Referer` and
`User-Agent` can be set when adding it. Embeds are sandboxed; the shield button turns that off for a
player you trust.

## Catalogs

Downloaded on first run. Settings → Refresh (or `npm run ingest`) fetches them again; favorites and
anything you added are kept.

- **[TristanTube](https://karpathy.ai/tristan-tube/)** (~47,000 videos): Tristan's channel list, read
  from the site's `videos.json`, sorted into sections by channel in [`lib/tech-sections.ts`](lib/tech-sections.ts).
- **[HackerTube](https://hackertube.org)** (~6,500 videos): sorted by its own subject areas, read
  from the [official data export](https://hackertube.org/data) (ODC-By 1.0, credit HackerTube).
- **Curated channels** in [`lib/picks.ts`](lib/picks.ts): style, watches, design, training; newest
  uploads every few hours.
- **Race videos** in [`lib/motorsport.ts`](lib/motorsport.ts): the newest uploads from 26 series'
  own YouTube channels, for events no TV channel carries.
- **Films** in [`lib/movies.ts`](lib/movies.ts): Shemaroo Movies, Goldmines, Rajshri and Ultra Movie
  Parlour (Hindi), Aditya Movies, Volga Video and SriBalaji (Telugu), FREE MOVIES and GhostHouse
  (English). Trailers, songs and clips are filtered out; what remains is filed under Bollywood,
  Tollywood or Hollywood.
- **Live channels** from [iptv-org](https://github.com/iptv-org/iptv): a hand-picked list in
  [`lib/iptv.ts`](lib/iptv.ts) plus its category lists for sport, films and kids. Every channel is
  tested on refresh and dropped if it doesn't answer, so the dial holds only what plays.

Anything else: Add content → M3U with any iptv-org playlist URL.

## Data

Everything is in `data/library.db` (SQLite). To back it up, stop the app and copy `data/`. Streams
added to the older `data/streams.json` are imported on first run; that file is left as it was.

## Local only

The server listens on `127.0.0.1`; the API rejects cross-site requests and any hostname that isn't
local or listed in `UHF_ALLOWED_HOSTS`. The proxy fetches any http(s) URL except loopback and
link-local addresses, so do not expose this app to the public internet — a home network or Tailscale
is the intent.

Only add streams you have the right to watch.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. The system design and categories are fixed; additions
follow them.

## License

[MIT](LICENSE). The videos, channels and catalogs belong to their owners.
