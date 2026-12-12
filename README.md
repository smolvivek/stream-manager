<p align="center">
  <img src=".github/banner.png" alt="UHF TV" width="100%">
</p>

<h3 align="center">Local web TV player. Next.js + SQLite.</h3>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/NEXT.JS-0a0a09?style=flat-square&logo=nextdotjs&logoColor=f4f4f0">
  <img alt="TypeScript" src="https://img.shields.io/badge/TYPESCRIPT-0a0a09?style=flat-square&logo=typescript&logoColor=f4f4f0">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLITE-0a0a09?style=flat-square&logo=sqlite&logoColor=f4f4f0">
  <img alt="Runs locally" src="https://img.shields.io/badge/RUNS-LOCALLY-ff3b1f?style=flat-square&labelColor=0a0a09">
</p>

UHF TV is a Next.js app that plays video from a local SQLite library in the browser.

- **Sources:** YouTube, live HLS, M3U playlists, MP4, iframe embeds.
- **Library:** 50,000+ videos plus live channels, with full-text search.
- **Playback:** autoplay on launch, auto next, random seek (`S`), keyboard control.
- **Network:** binds to `127.0.0.1`. No account or telemetry.

Website: https://uhf-tv.vercel.app

## Quick start

```bash
git clone https://github.com/smolvivek/uhf-tv.git
cd uhf-tv
npm install
npm run dev
```

Then open http://127.0.0.1:3456. `npm run build && npm start` for a production build.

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
| | Movies, Shows & Anime | A free public-domain shelf, plus the TMDB catalog with a key |
| | 15-Min Breaks | Short films, documentaries, sports highlights |
| | News | World news |
| | Ambient / PiP | Cab-view trains, space, nature |

The tech sections and Culture are built from [HackerTube](https://hackertube.org) and
[TristanTube](https://karpathy.ai/tristan-tube/). See [Catalogs](#catalogs).

The sidebar also links to [Lulu-fm](https://lulu-fm.vercel.app) (music).

The style, design and training channels are listed in [`lib/picks.ts`](lib/picks.ts). Edit that file to change
them. New uploads are fetched every few hours.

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

## Self-host it

The library wants a machine that is always on. The image keeps the database in a volume, listens on
`0.0.0.0`, and answers only the hostnames you name in `UHF_ALLOWED_HOSTS` — there is no login, so a
listed address is what keeps another website's page from reading the API through your browser.

```bash
docker run -d --name uhf-tv --restart unless-stopped \
  -p 3456:3456 -v uhf-data:/data \
  -e UHF_ALLOWED_HOSTS="$(hostname -I | awk '{print $1}')" \
  ghcr.io/smolvivek/uhf-tv:latest
```

Or with the included [`docker-compose.yml`](docker-compose.yml):

```bash
UHF_ALLOWED_HOSTS="$(hostname -I | awk '{print $1}')" docker compose up -d
```

Open `http://<server>:3456` in any browser on the network, and put the same address into the TV app.
The database lives in `/data/library.db` inside the volume and survives updates; the first catalog
download takes a few minutes in the background.

Leave `UHF_ALLOWED_HOSTS` out and the API answers `localhost` only: the page loads and the lists
stay empty. The 403 it returns names the hostname to add.

**Proxmox VE** — one command on the host, which creates a Debian LXC and installs the app inside:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
```

It works out the container's address while it installs, writes it into the service's
`UHF_ALLOWED_HOSTS`, and prints it when it finishes. Variables (storage, cores, memory, branch,
extra hostnames, unattended): [`packaging/README.md`](packaging/README.md).

Data lives in `/data/library.db`, or `/var/lib/uhf-tv/library.db` on Proxmox, and survives updates.

## Watch on your phone

With [Tailscale](https://tailscale.com) on both the computer and the phone, the app can be reached privately
from anywhere, as long as the computer is awake.

1. In `.env.local`, set `UHF_ALLOWED_HOSTS` to the computer's Tailscale name, such as `my-mac.tail1234.ts.net`.
2. Restart the app, then run `tailscale serve --bg --https=3456 http://127.0.0.1:3456`.
3. On the phone, open `https://my-mac.tail1234.ts.net:3456`. On iOS, Share → Add to Home Screen.

Use `serve`, never `funnel`: `funnel` would put the app on the public internet.

## Watch on an Android TV

There is a TV app in [`android-tv`](android-tv): full screen, channel numbers, and a remote that
changes sections and channels the way a television does. It is a companion — it reads the library
from this server, so anything you add here shows up there.

```bash
cd android-tv
./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The TV app opens on **Live TV**, which gathers the live channels from every section.

Then enter this server's address on the TV. The server only answers to addresses listed in
`UHF_ALLOWED_HOSTS`, so that address has to be in it. See [`android-tv/README.md`](android-tv/README.md)
for setup at home, from another house, and the remote map.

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
The proxy fetches any http(s) URL except loopback and link-local addresses, so do not expose this
app to the public internet.

Only add streams you have the right to watch.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. The system design and categories are fixed; additions follow them.

## License

[MIT](LICENSE). The videos, channels and catalogs belong to their owners.
