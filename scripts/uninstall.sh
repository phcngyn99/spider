#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
saver="$HOME/Library/Screen Savers/Web Crawler.saver"
app="$HOME/Applications/Web Crawler.app"
removed=false
if [[ -e "$saver" || -L "$saver" ]]; then
    "$root/scripts/validate.sh" "$saver"
fi
if [[ -e "$app" || -L "$app" ]]; then
    "$root/scripts/validate-app.sh" "$app"
fi
if [[ -d "$app" ]]; then
    if ! pluginkit -r "$app/Contents/PlugIns/WebCrawler.appex"; then
        printf '%s\n' 'PlugInKit could not confirm unregistration; removing the verified user-level carrier app.' >&2
    fi
    /bin/rm -rf -- "$app"
    removed=true
    printf 'Removed %s\n' "$app"
fi
if [[ -d "$saver" ]]; then
    /bin/rm -rf -- "$saver"
    removed=true
    printf 'Removed %s\n' "$saver"
fi
if [[ "$removed" != true ]]; then
    printf '%s\n' 'Web Crawler is already absent.'
fi
