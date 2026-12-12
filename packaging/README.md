# Self-hosting the server

The server is one Node process and one SQLite file. Two ways to run it away from a laptop:
Docker, and a Proxmox LXC.

Neither changes the design: the same app, the same `data/library.db`, the same `/api/proxy`.

## Docker

```bash
docker run -d --name UHF-TV \
  -p 3456:3456 \
  -v uhf-data:/data \
  -e UHF_ALLOWED_HOSTS="$(hostname -I | awk '{print $1}')" \
  uhf-tv
```

or, from a checkout:

```bash
UHF_ALLOWED_HOSTS="$(hostname -I | awk '{print $1}')" docker compose up -d
```

Then open `http://<host>:3456`, and put that address into the TV app.

Leave `UHF_ALLOWED_HOSTS` out and the API answers `localhost` only: the page loads and every list
stays empty. The 403 it returns names the hostname to add.

The image builds from the repository root:

```bash
docker build -t uhf-tv .
```

| Mount | What it holds |
| --- | --- |
| `/data` | `library.db` and everything you have added |

| Variable | Default | Notes |
| --- | --- | --- |
| `UHF_ALLOWED_HOSTS` | — | The hostnames the API answers to, comma separated. There is no login, so this is the check that keeps another site's page out. |
| `UHF_DATA_DIR` | `/data` | Where `library.db` lives. |
| `PORT` | `3456` | |
| `TMDB_API_KEY`, `YOUTUBE_API_KEY` | — | Optional, as in the main README. |

The image runs as the `node` user, has a healthcheck on `/api/now`, and needs no privileged
anything.

## Proxmox

One script, run as root on the Proxmox host. It creates a Debian LXC (unprivileged, DHCP) and
installs UHF TV inside it:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
```

It asks before touching anything, and prints the address at the end. Run inside a Debian container
or VM instead, it installs in place rather than making a new one.

Defaults, all overridable:

| Variable | Default | |
| --- | --- | --- |
| `CTID` | next free | Container id |
| `CT_NAME` | `UHF-TV` | The container's name |
| `CORES` / `RAM` / `DISK` | `2` / `2048` / `8` | The build wants the RAM; 2048 is comfortable |
| `BRIDGE` | `vmbr0` | |
| `STORAGE` | `local-lvm` | Where the container's disk goes |
| `TEMPLATE_STORAGE` | `local` | Where the Debian template is kept |
| `REPO` | `smolvivek/uhf-tv` | |
| `REF` | `main` | Branch, tag or commit |
| `PORT` | `3456` | |
| `UHF_ALLOWED_HOSTS` | the container's address and hostname | Extra hostnames the API answers to, comma separated — a Tailscale name, a phone's bookmark |
| `ALLOW_ANY_HOST` | `0` | `1` turns the Host header check off, for a network you trust |
| `UNATTENDED` | `0` | `1` skips the confirmation |

```bash
CTID=120 RAM=3072 BRIDGE=vmbr1 UNATTENDED=1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
```

Inside the container:

- Source in `/opt/uhf-tv`, built with `npm ci && npm run build`.
- Library in `/var/lib/uhf-tv`, outside the source tree, so reinstalling never touches it.
- `uhf-tv.service`, restarted on failure, listening on `0.0.0.0:3456`.
- `UHF_ALLOWED_HOSTS`, set to the container's own address and name while it installs, so the TV app
  works without a second step. Add another name (Tailscale, a bookmark) in the unit and reload.

Updating is the same command with the same `CTID`; it stops the service, replaces the source and
leaves the library alone.

## Proxmox community scripts

`packaging/proxmox/` mirrors the [community-scripts](https://community-scripts.org) layout, ready to
drop into a fork of [DevScripts](https://github.com/community-scripts/DevScripts):

| File | What it is |
| --- | --- |
| `ct/uhf-tv.sh` | Container creation and `update_script()` |
| `install/uhf-tv-install.sh` | The install itself |
| `json/uhf-tv.json` | The metadata the website generator reads |

Per that project's CONTRIBUTING, **new scripts go to DevScripts first** — a PR with a new script
against ProxmoxVE is closed without review — and they are promoted to ProxmoxVE once tested there.
The one-shot script above is what to use before that: it depends on nothing.

Three things that shaped these files:

- **No releases to track.** The only GitHub releases here are Android TV APKs, so the scripts use
  `fetch_and_deploy_gh_branch` and `check_for_gh_branch`, which is the framework's path for a
  repository that ships from a branch. Source releases would let `fetch_and_deploy_gh_release` take
  over.
- **`var_arm64=yes`.** The server is Node with one native module (`better-sqlite3`), which publishes
  arm64 prebuilds and compiles from source otherwise; `build-essential` and `python3` are installed
  for that reason.
- **One promptable value.** `var_uhf_hosts` replaces the hostnames the installer works out for
  itself, for an address it cannot guess. It is declared in the JSON as `app_vars` so an unattended
  deployment can set it.
