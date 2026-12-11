# Self-hosting the server

The server is one Node process and one SQLite file. Two ways to run it away from a laptop:
Docker, and a Proxmox LXC.

Neither changes the design: the same app, the same `data/library.db`, the same `/api/proxy`.

## Docker

```bash
docker run -d --name UHF-TV \
  -p 3456:3456 \
  -v uhf-data:/data \
  uhf-tv
```

or, from a checkout:

```bash
docker compose up -d
```

Then open `http://<host>:3456`, and put that address into the TV app.

The image builds from the repository root:

```bash
docker build -t uhf-tv .
```

| Mount | What it holds |
| --- | --- |
| `/data` | `library.db` and everything you have added |

| Variable | Default | Notes |
| --- | --- | --- |
| `UHF_ALLOWED_HOSTS` | `*` | The Host header check. `*` accepts any name, which is what a container needs; the proxy still refuses loopback and link-local addresses. |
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
| `UNATTENDED` | `0` | `1` skips the confirmation |

```bash
CTID=120 RAM=3072 BRIDGE=vmbr1 UNATTENDED=1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
```

Inside the container:

- Source in `/opt/uhf-tv`, built with `npm ci && npm run build`.
- Library in `/var/lib/uhf-tv`, outside the source tree, so reinstalling never touches it.
- `uhf-tv.service`, restarted on failure, listening on `0.0.0.0:3456`.
- `UHF_ALLOWED_HOSTS=*`, because the container cannot know the name a TV will use.

Updating is the same command with the same `CTID`; it stops the service, replaces the source and
leaves the library alone.

## Proxmox community scripts

`packaging/proxmox/ct/uhf-tv.sh` and `packaging/proxmox/install/uhf-tv-install.sh` are the same
install written against the [community-scripts](https://community-scripts.org) framework
(`build.func`, `setup_nodejs`, `$FUNCTIONS_FILE_PATH`).

They are for later. Per that project's CONTRIBUTING, **new scripts go to
[DevScripts](https://github.com/community-scripts/DevScripts) first** — a PR with a new script
against ProxmoxVE is closed without review — and they are promoted to ProxmoxVE once tested there.
The one-shot script above is the one to use before any of that: it depends on nothing.

Two things that will come up when this is submitted:

- The script installs from `archive/<sha>.tar.gz` of the default branch because this repository has
  no source releases yet. Once it has version tags, `fetch_and_deploy_gh_release` and
  `check_for_gh_release` can take over, which is what the framework expects.
- The website's generator wants an `app_vars` record (a PocketBase entry) for any promptable
  variable. There are none here — nothing is asked at install time.
