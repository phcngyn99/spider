#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
bundle="${1:-$root/dist/Web Crawler.saver}"
source="$HOME/Library/Application Support/Web Crawler/Wikipedia"
target="$bundle/Contents/Resources/web/offline-library"

[[ -d "$source" ]] || { printf 'Full offline Wikipedia library is missing: %s\n' "$source" >&2; exit 1; }
[[ -d "$target" ]] || { printf 'Missing bundled Wikipedia library: %s\n' "$target" >&2; exit 1; }

source_pages=0
source_assets=0
sample=""
while IFS= read -r -d '' page; do
    if ! grep -Eiq 'https?://([[:alnum:]-]+\.)*wikipedia\.org/wiki/' "$page"; then continue; fi
    name="$(basename "$page")"
    cmp -s "$page" "$target/$name" || { printf 'Bundled article differs: %s\n' "$name" >&2; exit 1; }
    source_pages=$((source_pages + 1))
    sample="$name"
    assets="${page%.html}_files"
    if [[ -d "$assets" ]]; then
        expected="$(find "$assets" -type f | wc -l | tr -d ' ')"
        copied="$target/$(basename "$assets")"
        [[ -d "$copied" ]] || { printf 'Missing Wikipedia assets: %s\n' "$(basename "$assets")" >&2; exit 1; }
        actual="$(find "$copied" -type f | wc -l | tr -d ' ')"
        [[ "$expected" == "$actual" ]] || { printf 'Wikipedia asset count differs for %s: source=%s bundled=%s\n' "$name" "$expected" "$actual" >&2; exit 1; }
        source_assets=$((source_assets + expected))
    else
        printf 'Missing source Wikipedia assets for %s\n' "$name" >&2
        exit 1
    fi
done < <(find "$source" -maxdepth 1 -type f -name '*.html' -print0)

bundled_pages="$(find "$target" -maxdepth 1 -type f -name '*.html' | wc -l | tr -d ' ')"
[[ "$source_pages" -gt 0 && "$source_pages" == "$bundled_pages" ]] || {
    printf 'Wikipedia page count differs: source=%s bundled=%s\n' "$source_pages" "$bundled_pages" >&2; exit 1;
}
[[ -n "$sample" ]] || { printf '%s\n' 'No full Wikipedia pages found.' >&2; exit 1; }
printf 'Wikipedia bundle verified: %s original HTML pages, %s local asset files; page bytes and asset counts match.\n' \
    "$source_pages" "$source_assets"
