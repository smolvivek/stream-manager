#!/usr/bin/env bash
# UHF TV — one-shot installer for Proxmox VE, or for a Debian container/VM.
#
# On a Proxmox host it creates a Debian LXC and installs UHF TV inside it:
#
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/smolvivek/uhf-tv/main/packaging/proxmox/uhf-tv-proxmox.sh)"
#
# Inside a Debian 12/13 container or VM it installs UHF TV in place instead.
#
# Everything is overridable by environment variable, for example:
#
#   CTID=120 RAM=3072 DISK=12 BRIDGE=vmbr1 bash uhf-tv-proxmox.sh
#
#   REF=<branch|tag|sha>   what to install            (default: main)
#   REPO=smolvivek/uhf-tv  where to get it from
#   CTID=                  container id               (default: next free)
#   CT_NAME=UHF-TV         container name
#   CORES=2 RAM=2048 DISK=8
#   BRIDGE=vmbr0 STORAGE=local-lvm TEMPLATE_STORAGE=local
#   PORT=3456
#   UHF_ALLOWED_HOSTS=     extra hostnames the API answers to (the container's own address and
#                          hostname are always included)
#   ALLOW_ANY_HOST=1       turn the Host header check off entirely, for a network you trust
#   UNATTENDED=1           do not ask anything
#
set -Eeuo pipefail

APP="UHF TV"
REPO="${REPO:-smolvivek/uhf-tv}"
REF="${REF:-main}"
PORT="${PORT:-3456}"
CT_NAME="${CT_NAME:-UHF-TV}"
CORES="${CORES:-2}"
RAM="${RAM:-2048}"
DISK="${DISK:-8}"
BRIDGE="${BRIDGE:-vmbr0}"
DATA_DIR="/var/lib/uhf-tv"
APP_DIR="/opt/uhf-tv"

# Where the container's disk and the Debian template go. local-lvm and local are the usual pair, but
# a single-disk host keeps both on one `local` dir storage, so ask Proxmox what is actually there
# rather than guessing and failing at `pct create`.
pick_storage() {
  local content="$1" preferred="$2" names
  names="$(pvesm status --content "$content" 2>/dev/null | awk 'NR > 1 && $3 == "active" {print $1}')"
  if grep -qx "$preferred" <<<"$names"; then
    echo "$preferred"
  elif [[ -n "$names" ]]; then
    head -1 <<<"$names"
  else
    echo "$preferred"
  fi
}
STORAGE="${STORAGE:-$(pick_storage images local-lvm)}"
TEMPLATE_STORAGE="${TEMPLATE_STORAGE:-$(pick_storage vztmpl local)}"
INSIDE=0
UNATTENDED="${UNATTENDED:-0}"
ALLOW_ANY_HOST="${ALLOW_ANY_HOST:-0}"
EXTRA_HOSTS="${UHF_ALLOWED_HOSTS:-}"

# The hostnames the API answers to. The container's own address and name are the ones a TV will
# be pointed at, so they are found here rather than left to the person installing.
host_list() {
  if [[ "$ALLOW_ANY_HOST" == "1" ]]; then
    echo "*"
    return
  fi
  local address
  address="$(hostname -I 2>/dev/null | awk '{print $1}')"
  local list="${address},$(hostname),localhost"
  [[ -n "$EXTRA_HOSTS" ]] && list="${list},${EXTRA_HOSTS}"
  echo "$list"
}

# ------------------------------------------------------------------ output

if [[ -t 1 ]]; then
  B=$'\e[1m'; DIM=$'\e[2m'; RED=$'\e[31m'; GRN=$'\e[32m'; YEL=$'\e[33m'; CYN=$'\e[36m'; R=$'\e[0m'
else
  B=""; DIM=""; RED=""; GRN=""; YEL=""; CYN=""; R=""
fi
info() { printf '%s  ·%s %s\n' "$CYN" "$R" "$*"; }
ok() { printf '%s  ✓%s %s\n' "$GRN" "$R" "$*"; }
warn() { printf '%s  !%s %s\n' "$YEL" "$R" "$*"; }
die() {
  printf '%s  ✗%s %s\n' "$RED" "$R" "$*" >&2
  exit 1
}
trap 'die "failed at line $LINENO: $BASH_COMMAND"' ERR

usage() {
  sed -n '2,/^$/{/^#/!d;s/^# \{0,1\}//;p}' "$0"
  exit 0
}

for arg in "$@"; do
  case "$arg" in
    --inside) INSIDE=1 ;;
    -y | --yes) UNATTENDED=1 ;;
    -h | --help) usage ;;
    *) die "unknown argument: $arg" ;;
  esac
done

# ------------------------------------------------------------------ install inside

install_app() {
  [[ "$(id -u)" -eq 0 ]] || die "run this as root."

  info "Installing system packages"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends \
    ca-certificates curl gnupg build-essential python3 git >/dev/null
  ok "Packages installed"

  if ! command -v node >/dev/null 2>&1 || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]]; then
    info "Installing Node.js 22"
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1
    apt-get install -y -qq nodejs >/dev/null
    ok "Node.js $(node -v) installed"
  else
    ok "Node.js $(node -v) already present"
  fi

  info "Downloading UHF TV ($REPO @ $REF)"
  # A branch is resolved to its commit first: the same command then installs the same tree twice,
  # and the commit it installed is printed and kept in /opt/uhf-tv_version.txt.
  local sha url
  if [[ "$REF" =~ ^[0-9a-f]{7,40}$ ]]; then
    sha="$REF"
  else
    sha="$(curl -fsSL "https://api.github.com/repos/${REPO}/commits/${REF}" | grep -m1 '"sha"' | cut -d'"' -f4 || true)"
    [[ -n "$sha" ]] || die "could not resolve ${REF} to a commit. Check the branch name."
  fi
  url="https://github.com/${REPO}/archive/${sha}.tar.gz"
  curl -fsSL "$url" -o /tmp/uhf-tv.tar.gz || die "could not download $url"
  ok "Commit ${sha:0:7}"

  rm -rf /tmp/uhf-tv-src
  mkdir -p /tmp/uhf-tv-src
  tar -xzf /tmp/uhf-tv.tar.gz -C /tmp/uhf-tv-src
  local src
  src="$(find /tmp/uhf-tv-src -maxdepth 1 -mindepth 1 -type d | head -1)"
  [[ -n "$src" ]] || die "the archive was empty."

  if [[ -d "$APP_DIR" ]]; then
    info "Replacing the previous copy in $APP_DIR (the library in $DATA_DIR is left alone)"
    systemctl stop uhf-tv 2>/dev/null || true
  fi
  rm -rf "$APP_DIR"
  mv "$src" "$APP_DIR"
  rm -rf "$APP_DIR/android-tv" "$APP_DIR/.git" /tmp/uhf-tv-src /tmp/uhf-tv.tar.gz
  mkdir -p "$DATA_DIR"
  echo "$sha" >/opt/uhf-tv_version.txt
  ok "Source in $APP_DIR"

  info "Installing dependencies (this takes a few minutes)"
  cd "$APP_DIR"
  export NODE_OPTIONS="--max-old-space-size=1536"
  npm ci --no-audit --no-fund >/dev/null 2>&1 || npm ci --no-audit --no-fund
  ok "Dependencies installed"

  info "Building"
  npm run build >/tmp/uhf-tv-build.log 2>&1 || {
    tail -30 /tmp/uhf-tv-build.log
    die "the build failed; the log is above."
  }
  ok "Built"

  local hosts
  hosts="$(host_list)"

  cat >/etc/systemd/system/uhf-tv.service <<EOF
[Unit]
Description=UHF TV
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
# Only these hostnames answer. Add another (a Tailscale name, a phone's bookmark) by editing this
# line, then: systemctl daemon-reload && systemctl restart uhf-tv
Environment=UHF_ALLOWED_HOSTS=${hosts}
Environment=UHF_DATA_DIR=${DATA_DIR}
Environment=PORT=${PORT}
ExecStart=/usr/bin/node ${APP_DIR}/node_modules/next/dist/bin/next start -H 0.0.0.0 -p ${PORT}
Restart=always
RestartSec=5
# Next does not always let go of a long import on SIGTERM; do not wait the default 90 seconds
# for it, and use the signal a Control-C would send.
KillSignal=SIGINT
TimeoutStopSec=15

[Install]
WantedBy=multi-user.target
EOF

  if [[ -d /run/systemd/system ]]; then
    systemctl daemon-reload
    systemctl enable -q --now uhf-tv
    sleep 3
    systemctl is-active --quiet uhf-tv || {
      journalctl -u uhf-tv -n 30 --no-pager
      die "the service did not start."
    }
    ok "uhf-tv.service running"
  else
    warn "No systemd here, starting it in the background instead."
    export UHF_ALLOWED_HOSTS="$hosts" UHF_DATA_DIR="$DATA_DIR" PORT="$PORT"
    (cd "$APP_DIR" && nohup node node_modules/next/dist/bin/next start -H 0.0.0.0 -p "$PORT" >/var/log/uhf-tv.log 2>&1 &)
    sleep 5
    ok "Running, log in /var/log/uhf-tv.log"
  fi

  local tries=0
  until curl -fsS "http://127.0.0.1:${PORT}/api/now" >/dev/null 2>&1; do
    tries=$((tries + 1))
    [[ $tries -ge 30 ]] && die "the server is not answering on port ${PORT}."
    sleep 2
  done
  ok "Answering on port ${PORT}"

  # Fetch the catalog now rather than when the first viewer opens the app.
  # nohup, because this script exits and the request must outlive it. The full catalog takes about
  # fifteen minutes on a small container, so the ceiling is an hour, not fifteen minutes.
  nohup curl -fsS -m 3600 -X POST "http://127.0.0.1:${PORT}/api/ingest/curations" \
    -H 'content-type: application/json' -d '{}' >/var/log/uhf-tv-ingest.log 2>&1 &
  ok "Fetching the catalog in the background (log in /var/log/uhf-tv-ingest.log)"
}

if [[ $INSIDE -eq 1 ]]; then
  install_app
  echo
  echo "${B}${APP} is running on port ${PORT}.${R}"
  echo "  Open it in a browser:  http://$(hostname -I | awk '{print $1}'):${PORT}"
  echo "  Point the TV app at:   http://$(hostname -I | awk '{print $1}'):${PORT}"
  echo
  exit 0
fi

# ------------------------------------------------------------------ proxmox host

[[ "$(id -u)" -eq 0 ]] || die "run this as root."
command -v pct >/dev/null 2>&1 || die "pct not found: run this on a Proxmox VE host, or inside a Debian container with --inside."
[[ -d /etc/pve ]] || die "/etc/pve is missing: this does not look like a Proxmox host."

find_template() {
  info "Looking for a Debian template"
  pveam update >/dev/null 2>&1 || warn "pveam update failed; using what is already cached"
  local arch="amd64"
  [[ "$(uname -m)" == "aarch64" ]] && arch="arm64"
  local pattern="^debian-1[2-9]-standard_.*_${arch}\\.tar"
  local name
  name="$(pveam available --section system 2>/dev/null | awk '{print $2}' | grep -E "$pattern" | sort -V | tail -1)"
  if [[ -z "$name" ]]; then
    name="$(pveam list "$TEMPLATE_STORAGE" 2>/dev/null | awk '{print $1}' | sed 's#.*/##' | grep -E "$pattern" | sort -V | tail -1)"
  fi
  [[ -n "$name" ]] || die "no Debian template for ${arch} found. Check 'pveam available --section system'."

  local listing
  listing="$(pveam list "$TEMPLATE_STORAGE" 2>/dev/null | awk '{print $1}')"
  if ! grep -q "$name" <<<"$listing"; then
    info "Downloading $name to $TEMPLATE_STORAGE"
    pveam download "$TEMPLATE_STORAGE" "$name" >/dev/null || die "could not download $name."
  fi
  TEMPLATE_PATH="$TEMPLATE_STORAGE:vztmpl/$name"
  ok "Template: $name"
}

next_ctid() {
  local id
  id="$(pvesh get /cluster/nextid --output-format json 2>/dev/null | tr -d '"' || true)"
  [[ "$id" =~ ^[0-9]+$ ]] || id=100
  while pct status "$id" >/dev/null 2>&1; do id=$((id + 1)); done
  echo "$id"
}

CTID="${CTID:-$(next_ctid)}"
find_template

echo
echo "${B}${APP}${R} ${DIM}— Proxmox VE${R}"
echo "  container   ${B}${CTID}${R} (${CT_NAME}), Debian, unprivileged"
echo "  resources   ${CORES} cores, ${RAM} MB RAM, ${DISK} GB on ${STORAGE}"
echo "  network     eth0 on ${BRIDGE}, DHCP"
echo "  software    ${REPO} @ ${REF}, served on port ${PORT}"
echo
if [[ "$UNATTENDED" != "1" ]]; then
  read -r -p "Continue? [Y/n] " reply
  [[ "${reply:-y}" =~ ^[Yy]$ ]] || die "cancelled."
fi

if pct status "$CTID" >/dev/null 2>&1; then
  die "container ${CTID} already exists. Pick another id with CTID=..."
fi

info "Creating container ${CTID}"
pct create "$CTID" "$TEMPLATE_PATH" \
  --hostname "$CT_NAME" \
  --cores "$CORES" \
  --memory "$RAM" \
  --rootfs "${STORAGE}:${DISK}" \
  --net0 "name=eth0,bridge=${BRIDGE},ip=dhcp" \
  --unprivileged 1 \
  --features nesting=1 \
  --onboot 1 \
  --ostype debian \
  --description "${APP} server" >/dev/null || die "pct create failed."
ok "Container created"

info "Starting container"
pct start "$CTID"
for _ in $(seq 1 60); do
  if pct exec "$CTID" -- getent hosts deb.debian.org >/dev/null 2>&1; then break; fi
  sleep 2
done
ok "Container up with network"

info "Installing inside the container (a few minutes)"
# `bash -c "$(curl ...)"` leaves $0 as "bash", so there is no file to push. The host fetches the
# script instead — a fresh Debian template has no curl yet, which is the first thing the script
# itself installs.
if [[ -f "$0" ]]; then
  pct push "$CTID" "$0" /root/uhf-tv-proxmox.sh --perms 755
else
  script_url="https://raw.githubusercontent.com/${REPO}/${REF}/packaging/proxmox/uhf-tv-proxmox.sh"
  curl -fsSL "$script_url" | pct exec "$CTID" -- tee /root/uhf-tv-proxmox.sh >/dev/null ||
    die "could not fetch ${script_url}."
  pct exec "$CTID" -- chmod 755 /root/uhf-tv-proxmox.sh
fi
pct exec "$CTID" -- bash /root/uhf-tv-proxmox.sh --inside --yes

IP="$(pct exec "$CTID" -- bash -c "hostname -I | awk '{print \$1}'" | tr -d '\r')"

echo
echo "${B}${APP} is installed.${R}"
echo
echo "  Web app      ${CYN}http://${IP}:${PORT}${R}"
echo "  TV app       enter the same address on the TV"
echo "  Container    ${CTID} — ${B}pct enter ${CTID}${R}"
echo "  Logs         ${B}pct exec ${CTID} -- journalctl -u uhf-tv -f${R}"
echo "  Data         ${DATA_DIR}/library.db inside the container"
echo "  Answers to   ${CYN}${IP}${R}, the container's name, and localhost"
echo
echo "${DIM}The library downloads itself on first use (about a minute).${R}"
echo
