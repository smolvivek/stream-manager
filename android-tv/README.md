# UHF TV for Android TV

The TV client for a UHF TV server: full screen, channel numbers, a dial, and a remote.

It is a companion, not the library. Your UHF TV server holds the catalog (55,000+ items, live
channels, everything you add in the web app); this app reads `/api/library` and `/api/items` from
it and plays what you pick. Add sources to the server and they appear here without a new APK.

## What it looks like

![The library: a section rail over the channels in it](screenshots/library.jpg)

![Playing full screen](screenshots/playing.jpg)

![First run: the address of the server](screenshots/server.jpg)

```
┌──────────────────────────────────────────────────────────────┐
│ UHF TV                                    LIBRARY            │
│ [STYLE 348] [WATCHES  89] [DESIGN  318] [MOTORSPORT  209] …  │
├──────────────────────────────────────────────────────────────┤
│ ▮ thumb  How to sew a camp collar shirt              12M     │
│ ▮ thumb  The 5 boots every man should own            18M     │
│ …                                                            │
└──────────────────────────────────────────────────────────────┘
```

Pick a section on the rail, walk the channels with the D-pad, press OK: it plays full screen.
Sections that carry tags get a second rail — Films has All, Bollywood, Tollywood and Hollywood — and
every list asks the server for the newest upload first, with the age under each title.
After that it behaves like a television — channel up/down keeps moving through the section and the
on-screen display fades in with the title, the section, the channel number and `LIVE` where it
applies.

## Remote

| Button | Browse | Playing |
| --- | --- | --- |
| `↑` `↓` | Move through channels | Next / previous channel |
| `←` `→` | Move along the sections | Back / forward 10 seconds |
| `OK` | Play the highlighted channel | Show or hide the on-screen display |
| `CH+` `CH-` | Previous / next section | Next / previous channel |
| `PAGE±` | Previous / next section | Next / previous channel |
| `II` (play/pause) | — | Pause / resume |
| `BACK` | Exit | Back to the library |
| `SEARCH` | Search the library, then YouTube | — |
| `MENU` | Server settings | Server settings |

Some TV firmwares (Xiaomi Mi TV among them) keep `CH+`/`CH-` for their own tuner and never pass
them to apps. `PAGE+`/`PAGE-` and the D-pad do the same thing, so the app still works there.

## Search

`SEARCH` on the rail, or the remote's search key, opens a box over the library. It asks
`/api/search`, which runs the whole library — live channels included, films first — and falls back to
YouTube for what the library does not hold. Those come back as ordinary items with `YouTube ·` in
place of the channel name and play the same way. Results replace the list; `BACK` returns to the
section you were on.

## Playback

- **HLS and MP4** play in ExoPlayer (Media3), so they use the TV's hardware decoder. Per-stream
  `Referer`/`User-Agent` and the server's proxy are honoured.
- **YouTube** plays in a WebView through the YouTube IFrame API, with its own chrome off: the
  picture is the whole screen and the remote drives it.
- **Iframe embeds** load in a WebView.

YouTube items take a few seconds to start buffering; the OSD is up while that happens.

## Build

Needs JDK 17+ and the Android SDK with `compileSdk 36` (`ANDROID_HOME` or `local.properties`).

```bash
cd android-tv
./gradlew :app:assembleDebug          # app/build/outputs/apk/debug/app-debug.apk
./gradlew :app:assembleRelease        # signed, when keystore.properties is present
```

Releases need a keystore. Create `android-tv/keystore.properties` (git-ignored):

```properties
storeFile=../uhf-tv-release.jks
storePassword=…
keyAlias=uhf-tv
keyPassword=…
```

Keep that keystore: updates must be signed with the same one, or Android refuses to install them
over the old app.

## Install

```bash
adb connect <tv-ip>:5555     # once, if your TV allows network debugging
adb install -r app-debug.apk
```

It appears in the TV launcher as **UHF TV**. First run asks for the server's address:
`http://192.168.1.10:3456` — the computer running the web app, on the same network or over
Tailscale. `MENU` gets you back to that screen.

## Talking to the server

The app needs two things from your server:

- `GET /api/library` — the sections, their labels, groups and counts. New sections appear here.
- `GET /api/items?category=…&limit=…&offset=…` — the channels in a section, paged.

The server only answers to addresses listed in `UHF_ALLOWED_HOSTS`: put the **server's** address
there, exactly as you type it on the TV (without `http://` or the port). Set it in the server's
`.env.local` and restart, otherwise every request is answered with 403.

The server binds to `127.0.0.1` by default. For a TV you need it reachable on your network:

```bash
UHF_ALLOWED_HOSTS=192.168.1.106 npx next dev -H 0.0.0.0 -p 3456
```

### A TV in another house

[Tailscale](https://tailscale.com) connects the TV to the server without putting it on the internet.

1. Install Tailscale on the server and on the TV (it is in the Play Store), signed in to the same account.
2. In the server's `.env.local`, set `UHF_ALLOWED_HOSTS` to the server's Tailscale name, such as
   `home-server.tail1234.ts.net`, and restart.
3. On the server, run `npm run build && npm start`, then `tailscale serve --bg 3456`.
4. On the TV, enter `https://home-server.tail1234.ts.net`.

The server stays bound to `127.0.0.1`. Use `serve`, never `funnel`.

Over USB/adb you can sidestep the whole question for testing:

```bash
adb reverse tcp:3456 tcp:3456      # then point the app at http://127.0.0.1:3456
```

Note that the web app's README warns against exposing it to a network: `/api/proxy` will fetch any
URL it is given. Keep it on a network you trust, or put it behind Tailscale.

## Layout of the code

| File | What it does |
| --- | --- |
| `MainActivity.java` | The library: section rail, channel list, D-pad focus |
| `PlayerActivity.java` | Full screen playback and the on-screen display |
| `SetupActivity.java` | The one setting: the server address |
| `Library.java` | Models, JSON parsing, and the shared session (section, items, position) |
| `Api.java` | `HttpURLConnection` and a thread pool — no networking library |
| `ImageLoader.java` | Thumbnails with an `LruCache` — no image library |
| `Ui.java` | The design tokens, mirroring `app/globals.css` |

No AndroidX UI toolkit, no Kotlin, no Compose: plain views, so it installs on Android 5.0 and up
and runs comfortably on a 1 GB television.
