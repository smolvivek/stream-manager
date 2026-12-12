#!/usr/bin/env bash

# Copyright (c) 2021-2026 community-scripts ORG
# Author: Nikhil Suvarna
# License: MIT | https://github.com/community-scripts/ProxmoxVE/raw/main/LICENSE
# Source: https://github.com/smolvivek/uhf-tv

source /dev/stdin <<<"$FUNCTIONS_FILE_PATH"
color
verb_ip6
catch_errors
setting_up_container
network_check
update_os

msg_info "Installing Dependencies"
$STD apt install -y \
  build-essential \
  python3 \
  curl
msg_ok "Installed Dependencies"

NODE_VERSION="22" setup_nodejs

msg_info "Installing UHF TV"
RELEASE=$(curl -fsSL https://api.github.com/repos/smolvivek/uhf-tv/commits/main | grep -m1 '"sha"' | cut -d'"' -f4)
$STD curl -fsSL "https://github.com/smolvivek/uhf-tv/archive/${RELEASE}.tar.gz" -o /tmp/uhf-tv.tar.gz
$STD tar -xzf /tmp/uhf-tv.tar.gz -C /opt
mv "/opt/uhf-tv-${RELEASE}" /opt/uhf-tv
# The server does not need the Android TV client.
rm -rf /opt/uhf-tv/android-tv /tmp/uhf-tv.tar.gz
cd /opt/uhf-tv || exit
export NODE_OPTIONS="--max-old-space-size=1536"
$STD npm ci --no-audit --no-fund
$STD npm run build
# The library lives outside the source tree, so reinstalling or updating never touches it.
mkdir -p /var/lib/uhf-tv
echo "${RELEASE}" >/opt/uhf-tv_version.txt
msg_ok "Installed UHF TV"

msg_info "Creating Service"
hostnamectl set-hostname UHF-TV
sed -i 's/^127\.0\.1\.1.*/127.0.1.1 UHF-TV/' /etc/hosts
# The container's own address is the one a TV gets pointed at. Only listed hostnames answer, so a
# page on another site cannot reach the API through the browser.
APP_HOSTS="$(hostname -I | awk '{print $1}'),$(hostname),localhost"
cat <<EOF >/etc/systemd/system/uhf-tv.service
[Unit]
Description=UHF TV
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/uhf-tv
Environment=NODE_ENV=production
Environment=UHF_ALLOWED_HOSTS=${APP_HOSTS}
Environment=UHF_DATA_DIR=/var/lib/uhf-tv
ExecStart=/usr/bin/node /opt/uhf-tv/node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3456
Restart=always
RestartSec=5
# Next does not always let go of a long import on SIGTERM.
KillSignal=SIGINT
TimeoutStopSec=15

[Install]
WantedBy=multi-user.target
EOF
systemctl enable -q --now uhf-tv
msg_ok "Created Service"

motd_ssh
customize
cleanup_lxc
