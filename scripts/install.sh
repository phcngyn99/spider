#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
saver_src="$root/dist/Web Crawler.saver"
saver_parent="$HOME/Library/Screen Savers"
saver_dst="$saver_parent/Web Crawler.saver"
"$root/scripts/check-prerequisites.sh" "$root" "$saver_parent"
"$root/scripts/prepare-wikipedia.sh"
"$root/scripts/build.sh"
"$root/scripts/validate.sh" "$saver_src"
mkdir -p "$saver_parent"

saver_same=false
if [[ -e "$saver_dst" || -L "$saver_dst" ]]; then
    if ! "$root/scripts/validate.sh" "$saver_dst"; then
        printf 'Refusing to replace an unverified bundle at %s\n' "$saver_dst" >&2
        exit 1
    fi
    src_hash="$(codesign -dvvv "$saver_src" 2>&1 | awk -F= '/^CDHash=/ {print $2}')"
    dst_hash="$(codesign -dvvv "$saver_dst" 2>&1 | awk -F= '/^CDHash=/ {print $2}')"
    if [[ -n "$src_hash" && "$src_hash" == "$dst_hash" ]]; then
        saver_same=true
        printf 'Already installed at %s\n' "$saver_dst"
    fi
fi

if [[ "$saver_same" != true ]]; then
    saver_stage="$(mktemp -d "$saver_parent/.web-crawler.XXXXXX")"
    restore_saver() {
        if [[ -d "$saver_stage/previous.saver" && ! -e "$saver_dst" && ! -L "$saver_dst" ]]; then
            mv "$saver_stage/previous.saver" "$saver_dst" || return
        fi
        /bin/rm -rf -- "$saver_stage"
    }
    trap restore_saver EXIT
    ditto "$saver_src" "$saver_stage/Web Crawler.saver"
    "$root/scripts/validate.sh" "$saver_stage/Web Crawler.saver"
    if [[ -d "$saver_dst" ]]; then mv "$saver_dst" "$saver_stage/previous.saver"; fi
    mv "$saver_stage/Web Crawler.saver" "$saver_dst"
    "$root/scripts/validate.sh" "$saver_dst"
    /bin/rm -rf -- "$saver_stage"
    trap - EXIT
    printf 'Installed %s\n' "$saver_dst"
fi

app_src="$root/dist/Web Crawler.app"
if [[ ! -d "$app_src" ]]; then
    printf '%s\n' 'Tahoe screensaver extension not installed; build it with a signing identity to enable it.'
    exit 0
fi
major="$(sw_vers -productVersion | cut -d. -f1)"
if (( major < 26 )); then
    printf '%s\n' 'Skipping Tahoe extension on macOS older than 26; the .saver bundle is installed.'
    exit 0
fi
"$root/scripts/validate-app.sh" "$app_src"
app_parent="$HOME/Applications"
app_dst="$app_parent/Web Crawler.app"
mkdir -p "$app_parent"
app_same=false
if [[ -e "$app_dst" || -L "$app_dst" ]]; then
    if ! "$root/scripts/validate-app.sh" "$app_dst"; then
        printf 'Refusing to replace an unverified app at %s\n' "$app_dst" >&2
        exit 1
    fi
    src_hash="$(codesign -dvvv "$app_src" 2>&1 | awk -F= '/^CDHash=/ {print $2}')"
    dst_hash="$(codesign -dvvv "$app_dst" 2>&1 | awk -F= '/^CDHash=/ {print $2}')"
    if [[ -n "$src_hash" && "$src_hash" == "$dst_hash" ]]; then app_same=true; fi
fi
if [[ "$app_same" != true ]]; then
    app_stage="$(mktemp -d "$app_parent/.web-crawler.XXXXXX")"
    restore_app() {
        if [[ -d "$app_stage/previous.app" && ! -e "$app_dst" && ! -L "$app_dst" ]]; then
            mv "$app_stage/previous.app" "$app_dst" || return
        fi
        /bin/rm -rf -- "$app_stage"
    }
    trap restore_app EXIT
    ditto "$app_src" "$app_stage/Web Crawler.app"
    "$root/scripts/validate-app.sh" "$app_stage/Web Crawler.app"
    if [[ -d "$app_dst" ]]; then mv "$app_dst" "$app_stage/previous.app"; fi
    mv "$app_stage/Web Crawler.app" "$app_dst"
    "$root/scripts/validate-app.sh" "$app_dst"
    /bin/rm -rf -- "$app_stage"
    trap - EXIT
    printf 'Installed %s\n' "$app_dst"
else
    printf 'Already installed at %s\n' "$app_dst"
fi
if ! pluginkit -a "$app_dst/Contents/PlugIns/WebCrawler.appex"; then
    printf 'Carrier app is installed, but PlugInKit registration could not be confirmed.\n' >&2
fi
