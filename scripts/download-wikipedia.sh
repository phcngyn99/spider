#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
raw="${TMPDIR:-/tmp}/web-crawler-wikipedia-pages-$$"
mkdir -p "$raw"
pages=(
  'Artificial intelligence' 'Internet' 'World Wide Web' 'Linux' 'Apollo 11' 'Computer' 'Earth'
  'Moon' 'Black hole' 'DNA' 'Machine learning' 'Computer programming' 'Docker (software)' 'Kubernetes'
)
for page in "${pages[@]}"; do
  encoded="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$page")"
  curl --fail --silent --show-error --location --max-time 90 --retry 3 --retry-delay 8 \
    --user-agent 'WebCrawlerScreensaver/1.0 (offline Wikipedia article pack)' \
    "https://en.wikipedia.org/w/api.php?action=parse&page=$encoded&prop=text%7Crevid&format=json&formatversion=2" \
    -o "$raw/$encoded.json"
  sleep 3
done
node "$root/scripts/package-wikipedia.js" "$raw" "$root/Resources/web/content"
