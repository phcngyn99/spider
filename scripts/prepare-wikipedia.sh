#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
library="${WEB_CRAWLER_WIKIPEDIA_DIR:-$HOME/Library/Application Support/Web Crawler/Wikipedia}"
temporary=""
cleanup() {
    if [[ -n "$temporary" && -d "$temporary" ]]; then rm -r -- "$temporary"; fi
}
trap cleanup EXIT

article_count() {
    local count=0
    while IFS= read -r -d '' page; do
        if grep -Eiq 'https?://([[:alnum:]-]+\.)*wikipedia\.org/wiki/' "$page" \
            && [[ -d "${page%.html}_files" ]]; then
            count=$((count + 1))
        fi
    done < <(find "$library" -maxdepth 1 -type f -name '*.html' -print0 2>/dev/null)
    printf '%s\n' "$count"
}

node_major() {
    "$1" -p 'Number(process.versions.node.split(".")[0])' 2>/dev/null || printf '0\n'
}

temporary_node() {
    local architecture platform checksums archive expected
    architecture="$(uname -m)"
    case "$architecture" in
        arm64) platform=arm64 ;;
        x86_64) platform=x64 ;;
        *) printf 'Unsupported Mac architecture for temporary Node.js: %s\n' "$architecture" >&2; return 1 ;;
    esac
    temporary="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-node.XXXXXX")"
    checksums="$temporary/SHASUMS256.txt"
    curl --fail --silent --show-error --location --retry 2 --max-time 90 \
        https://nodejs.org/download/release/latest/SHASUMS256.txt -o "$checksums"
    archive="$(awk -v platform="darwin-$platform" '$2 ~ "-" platform "[.]tar[.]gz$" { print $2; exit }' "$checksums")"
    [[ -n "$archive" ]] || { printf 'No official Node.js archive found for %s.\n' "$architecture" >&2; return 1; }
    expected="$(awk -v archive="$archive" '$2 == archive { print $1; exit }' "$checksums")"
    [[ -n "$expected" ]] || { printf 'No checksum found for %s.\n' "$archive" >&2; return 1; }
    curl --fail --silent --show-error --location --retry 2 --max-time 240 \
        "https://nodejs.org/download/release/latest/$archive" -o "$temporary/$archive"
    printf '%s  %s\n' "$expected" "$temporary/$archive" | shasum -a 256 -c - >&2
    tar -xzf "$temporary/$archive" -C "$temporary"
    printf '%s/bin/node\n' "$temporary/${archive%.tar.gz}"
}

mkdir -p "$library"
existing="$(article_count)"
if (( existing > 0 )); then
    printf 'Using %s saved Wikipedia pages from %s\n' "$existing" "$library"
    exit 0
fi

printf 'Downloading offline Wikipedia pages and assets into %s\n' "$library"
node="$(command -v node || true)"
if [[ -z "$node" ]] || (( $(node_major "$node") < 18 )); then
    node="$(temporary_node)"
fi
WEB_CRAWLER_WIKIPEDIA_DIR="$library" "$node" "$root/scripts/save-wikipedia.js"

downloaded="$(article_count)"
if (( downloaded == 0 )); then
    printf 'No complete Wikipedia pages were saved. Check the network and rerun ./scripts/install.sh.\n' >&2
    exit 1
fi
printf 'Prepared %s offline Wikipedia pages and assets.\n' "$downloaded"
