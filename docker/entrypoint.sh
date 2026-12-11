#!/bin/sh
# Tidy the library directory, then run as the unprivileged user.
#
# A bind mount arrives owned by whoever created it on the host, which is usually not the `node`
# user inside the container. Fixing that here means `-v /some/dir:/data` works without the caller
# having to think about uids.
set -eu

data="${UHF_DATA_DIR:-/data}"
mkdir -p "$data"

if [ "$(id -u)" = "0" ]; then
  chown -R node:node "$data" 2>/dev/null || true
  exec gosu node "$@"
fi

exec "$@"
