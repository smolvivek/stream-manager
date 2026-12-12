#!/usr/bin/env bash

# Copyright (c) 2021-2026 community-scripts ORG
# Author: Nikhil Suvarna (hashmap0x01)
# License: MIT | https://github.com/community-scripts/DevScripts/raw/main/LICENSE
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
  python3
msg_ok "Installed Dependencies"

NODE_VERSION="22" setup_nodejs

fetch_and_deploy_gh_branch "uhf-tv" "smolvivek/uhf-tv"

msg_info "Building UHF TV"
cd /opt/uhf-tv || exit
export NODE_OPTIONS="--max-old-space-size=1536"
$STD npm ci --no-audit --no-fund
$STD npm run build
msg_ok "Built UHF TV"

msg_info "Configuring UHF TV"
mkdir -p /var/lib/uhf-tv
cat <<EOF >/opt/uhf-tv.env
NODE_ENV=production
UHF_DATA_DIR=/var/lib/uhf-tv
UHF_ALLOWED_HOSTS=${var_uhf_hosts:-$(hostname -I | awk '{print $1}'),$(hostname),localhost}
EOF
chmod 600 /opt/uhf-tv.env
msg_ok "Configured UHF TV"

msg_info "Creating Service"
cat <<EOF >/etc/systemd/system/uhf-tv.service
[Unit]
Description=UHF TV
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/uhf-tv
EnvironmentFile=/opt/uhf-tv.env
ExecStart=/usr/bin/node /opt/uhf-tv/node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3456
Restart=on-failure
RestartSec=5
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
