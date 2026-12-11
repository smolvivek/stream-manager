#!/usr/bin/env bash
_cs_boot="${COMMUNITY_SCRIPTS_CORE_DIR:-$(dirname "${BASH_SOURCE[0]}")/../../core}/core/build.func"
source "$_cs_boot" 2>/dev/null || source <(curl -fsSL "${COMMUNITY_SCRIPTS_CORE_URL:-https://raw.githubusercontent.com/community-scripts/core/main}/core/build.func")
# Copyright (c) 2021-2026 community-scripts ORG
# Author: Nikhil Suvarna
# License: MIT | https://github.com/community-scripts/ProxmoxVE/raw/main/LICENSE
# Source: https://github.com/smolvivek/uhf-tv

APP="UHF TV"
# The framework lowercases the container name by default; this is the name people see in Proxmox.
HN="UHF-TV"
var_tags="${var_tags:-media;iptv}"
var_cpu="${var_cpu:-2}"
var_ram="${var_ram:-2048}"
var_disk="${var_disk:-8}"
var_os="${var_os:-debian}"
var_version="${var_version:-13}"
var_arm64="${var_arm64:-yes}"
var_unprivileged="${var_unprivileged:-1}"

header_info "$APP"
variables
color
catch_errors

function update_script() {
  header_info
  check_container_storage
  check_container_resources

  if [[ ! -d /opt/uhf-tv ]]; then
    msg_error "No ${APP} Installation Found!"
    exit
  fi

  NODE_VERSION="22" setup_nodejs

  RELEASE=$(curl -fsSL https://api.github.com/repos/smolvivek/uhf-tv/commits/main | grep -m1 '"sha"' | cut -d'"' -f4)
  if [[ -z "$RELEASE" ]]; then
    msg_error "Could not reach GitHub. Try again later."
    exit
  fi
  if [[ -f /opt/uhf-tv_version.txt && "$(cat /opt/uhf-tv_version.txt)" == "$RELEASE" ]]; then
    msg_ok "No update required. ${APP} is already at ${RELEASE:0:7}"
    exit
  fi

  msg_info "Stopping Service"
  systemctl stop uhf-tv
  msg_ok "Stopped Service"

  msg_info "Updating ${APP}"
  # The library is in /var/lib/uhf-tv, so the source tree can be replaced outright.
  $STD curl -fsSL "https://github.com/smolvivek/uhf-tv/archive/${RELEASE}.tar.gz" -o /tmp/uhf-tv.tar.gz
  $STD mkdir -p /tmp/uhf-tv-src
  $STD tar -xzf /tmp/uhf-tv.tar.gz -C /tmp/uhf-tv-src
  $STD rm -rf /opt/uhf-tv
  $STD mv "/tmp/uhf-tv-src/uhf-tv-${RELEASE}" /opt/uhf-tv
  $STD rm -rf /opt/uhf-tv/android-tv /tmp/uhf-tv-src /tmp/uhf-tv.tar.gz
  cd /opt/uhf-tv || exit
  export NODE_OPTIONS="--max-old-space-size=1536"
  $STD npm ci --no-audit --no-fund
  $STD npm run build
  echo "${RELEASE}" >/opt/uhf-tv_version.txt
  msg_ok "Updated ${APP}"

  msg_info "Starting Service"
  systemctl start uhf-tv
  msg_ok "Started Service"
  msg_ok "Updated successfully!"
  exit
}

start
build_container
description

msg_ok "Completed successfully!\n"
echo -e "${CREATING}${GN}${APP} setup has been successfully initialized!${CL}"
echo -e "${INFO}${YW}Access it using the following URL:${CL}"
echo -e "${GATEWAY}${BGN}http://${IP}:3456${CL}"
