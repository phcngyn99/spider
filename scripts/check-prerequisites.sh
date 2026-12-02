#!/bin/bash
set -euo pipefail
root="${1:?project root required}"
install_parent="${2:?screensaver install folder required}"

fail() {
    printf 'Prerequisite check failed: %s\n' "$1" >&2
    exit 1
}

for tool in sw_vers uname xcode-select xcrun curl awk find grep mkdir mktemp ditto codesign \
    plutil shasum tar cp mv rm rmdir sleep; do
    command -v "$tool" >/dev/null 2>&1 || fail "macOS command '$tool' is missing."
done

version="$(sw_vers -productVersion)"
major="${version%%.*}"
[[ "$major" =~ ^[0-9]+$ ]] || fail "could not read macOS version '$version'."
(( major >= 14 )) || fail "macOS 14 or later is required; found $version."

architecture="$(uname -m)"
case "$architecture" in
    arm64|x86_64) ;;
    *) fail "unsupported Mac architecture '$architecture'; use Apple Silicon or Intel Mac." ;;
esac

[[ -d "$root" && -w "$root" ]] || fail "project folder is not writable: $root"
[[ ! -e "$root/dist" || -w "$root/dist" ]] || fail "build output folder is not writable: $root/dist"
temporary_probe="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-preflight.XXXXXX")" \
    || fail 'temporary folder is not writable.'
rmdir "$temporary_probe" || fail "cannot clean temporary folder probe: $temporary_probe"
mkdir -p "$install_parent" || fail "cannot create screensaver folder: $install_parent"
install_probe="$(mktemp -d "$install_parent/.web-crawler-preflight.XXXXXX")" \
    || fail "no write access to screensaver folder: $install_parent"
rmdir "$install_probe" || fail "cannot clean screensaver folder probe: $install_probe"

sdk_ready() {
    local sdk swiftc lipo
    sdk="$(xcrun --sdk macosx --show-sdk-path 2>/dev/null)" || return 1
    swiftc="$(xcrun --find swiftc 2>/dev/null)" || return 1
    lipo="$(xcrun --find lipo 2>/dev/null)" || return 1
    [[ -n "$sdk" && -n "$swiftc" && -n "$lipo" ]]
}

if ! sdk_ready; then
    printf '%s\n' 'Apple Command Line Tools are required. Opening the macOS installer.' >&2
    xcode-select --install >/dev/null 2>&1 || true
    printf '%s\n' 'Approve the Command Line Tools installation. This script will continue when it finishes.' >&2
    timeout="${WEB_CRAWLER_CLT_WAIT_TIMEOUT:-1800}"
    started="$SECONDS"
    last_notice=0
    until sdk_ready; do
        elapsed=$((SECONDS - started))
        if (( elapsed >= timeout )); then
            fail 'Command Line Tools were not ready before timeout. Rerun ./scripts/install.sh after installation.'
        fi
        if (( elapsed - last_notice >= 30 )); then
            printf 'Waiting for Command Line Tools installation (%s seconds).\n' "$elapsed" >&2
            last_notice="$elapsed"
        fi
        sleep 5
    done
fi

printf 'Prerequisites ready: macOS %s, %s, SDK and user install access.\n' "$version" "$architecture"
