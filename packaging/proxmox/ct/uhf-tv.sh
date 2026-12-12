#!/usr/bin/env bash
_CS_DEFAULT_URL="https://raw.githubusercontent.com/community-scripts/DevScripts/main"
_cs_boot="${COMMUNITY_SCRIPTS_CORE_DIR:-$(dirname "${BASH_SOURCE[0]}")/../../core}/core/build.func"
source "$_cs_boot" 2>/dev/null || source <(curl -fsSL "${COMMUNITY_SCRIPTS_CORE_URL:-https://raw.githubusercontent.com/community-scripts/core/main}/core/build.func")
# Copyright (c) 2021-2026 community-scripts ORG
# Author: Nikhil Suvarna (hashmap0x01)
# License: MIT | https://github.com/community-scripts/DevScripts/raw/main/LICENSE
# Source: https://github.com/smolvivek/uhf-tv

APP="UHF-TV"
var_tags="${var_tags:-media;iptv}"
var_cpu="${var_cpu:-2}"
var_ram="${var_ram:-2048}"
var_disk="${var_disk:-8}"
var_os="${var_os:-debian}"
var_version="${var_version:-13}"
var_arm64="${var_arm64:-yes}"
var_unprivileged="${var_unprivileged:-1}"
export var_uhf_hosts="${var_uhf_hosts:-}"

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

  if check_for_gh_branch "uhf-tv" "smolvivek/uhf-tv"; then
    msg_info "Stopping Service"
    systemctl stop uhf-tv
    msg_ok "Stopped Service"

    fetch_and_deploy_gh_branch "uhf-tv" "smolvivek/uhf-tv"

    msg_info "Building UHF TV"
    cd /opt/uhf-tv || exit
    export NODE_OPTIONS="--max-old-space-size=1536"
    $STD npm ci --no-audit --no-fund
    $STD npm run build
    msg_ok "Built UHF TV"

    msg_info "Starting Service"
    systemctl start uhf-tv
    msg_ok "Started Service"
    msg_ok "Updated successfully!"
  fi
  exit
}

start
build_container
description

msg_ok "Completed Successfully!\n"
echo -e "${CREATING}${GN}${APP} setup has been successfully initialized!${CL}"
echo -e "${INFO}${YW}Access it using the following URL:${CL}"
echo -e "${GATEWAY}${BGN}http://${IP}:3456${CL}"
