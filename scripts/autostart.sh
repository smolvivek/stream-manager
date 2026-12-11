#!/bin/zsh
# Starts Stream Manager at login (macOS).   ./scripts/autostart.sh install | remove
set -e
APP="${0:A:h:h}"
LABEL="local.stream-manager"
PORT="${PORT:-3456}"
[[ $PORT == 3456 ]] || LABEL="$LABEL.test"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
if [[ $1 == remove ]]; then
  rm -f "$PLIST"
  echo "Removed. Stream Manager no longer starts at login."
  exit
fi
[[ $1 == install ]] || { echo "usage: $0 install|remove"; exit 1; }

# An interactive login shell, so node is found however it was installed.
# The build runs only when there isn't one: after changing code, run `npm run build`.
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>-ilc</string>
    <string>cd "$APP" &amp;&amp; { [ -f .next/BUILD_ID ] || npm run build; } &amp;&amp; exec node_modules/.bin/next start -H 127.0.0.1 -p $PORT</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/$LABEL.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/$LABEL.log</string>
</dict>
</plist>
PLIST
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed. Log: ~/Library/Logs/$LABEL.log"
