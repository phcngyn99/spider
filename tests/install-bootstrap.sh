#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
probe="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-install-test.XXXXXX")"
trap '/bin/rm -rf -- "$probe"' EXIT
mkdir -p "$probe/bin"
cat > "$probe/bin/node" <<'NODE'
#!/bin/bash
set -euo pipefail
if [[ "${1:-}" == "-p" ]]; then
    printf '26\n'
    exit 0
fi
[[ "${1:-}" == *save-wikipedia.js ]] || exit 2
printf 'downloaded\n' >> "$WEB_CRAWLER_TEST_CALLS"
library="$WEB_CRAWLER_WIKIPEDIA_DIR"
mkdir -p "$library/Example - Wikipedia_files"
printf '<!-- saved from url=https://en.wikipedia.org/wiki/Example -->\n<html>offline</html>\n' \
    > "$library/Example - Wikipedia.html"
printf 'asset' > "$library/Example - Wikipedia_files/example.png"
NODE
chmod +x "$probe/bin/node"
library="$probe/library"
calls="$probe/calls"
PATH="$probe/bin:$PATH" WEB_CRAWLER_WIKIPEDIA_DIR="$library" WEB_CRAWLER_TEST_CALLS="$calls" \
    "$root/scripts/prepare-wikipedia.sh"
[[ -f "$library/Example - Wikipedia.html" ]]
[[ -f "$library/Example - Wikipedia_files/example.png" ]]
[[ "$(wc -l < "$calls" | tr -d ' ')" == 1 ]]
rm -f "$calls"
PATH="$probe/bin:$PATH" WEB_CRAWLER_WIKIPEDIA_DIR="$library" WEB_CRAWLER_TEST_CALLS="$calls" \
    "$root/scripts/prepare-wikipedia.sh"
[[ ! -e "$calls" ]]

archive_name="node-v26.14.0-darwin-arm64.tar.gz"
archive_root="${archive_name%.tar.gz}"
mkdir -p "$probe/$archive_root/bin" "$probe/bootstrap-bin"
cp "$probe/bin/node" "$probe/$archive_root/bin/node"
tar -czf "$probe/$archive_name" -C "$probe" "$archive_root"
archive_hash="$(shasum -a 256 "$probe/$archive_name" | awk '{print $1}')"
cat > "$probe/bootstrap-bin/curl" <<'CURL'
#!/bin/bash
set -euo pipefail
output=""
url=""
while (($#)); do
    case "$1" in
        -o) output="$2"; shift 2 ;;
        http*) url="$1"; shift ;;
        *) shift ;;
    esac
done
if [[ "$url" == */SHASUMS256.txt ]]; then
    printf '%s  %s\n' "$WEB_CRAWLER_ARCHIVE_HASH" "$WEB_CRAWLER_ARCHIVE_NAME" > "$output"
else
    cp "$WEB_CRAWLER_ARCHIVE_SOURCE" "$output"
fi
CURL
chmod +x "$probe/bootstrap-bin/curl"
library="$probe/bootstrap-library"
calls="$probe/bootstrap-calls"
PATH="$probe/bootstrap-bin:/usr/bin:/bin:/usr/sbin:/sbin" \
    WEB_CRAWLER_WIKIPEDIA_DIR="$library" WEB_CRAWLER_TEST_CALLS="$calls" \
    WEB_CRAWLER_ARCHIVE_HASH="$archive_hash" WEB_CRAWLER_ARCHIVE_NAME="$archive_name" \
    WEB_CRAWLER_ARCHIVE_SOURCE="$probe/$archive_name" "$root/scripts/prepare-wikipedia.sh"
[[ -f "$library/Example - Wikipedia.html" ]]
[[ "$(wc -l < "$calls" | tr -d ' ')" == 1 ]]
printf '%s\n' 'Install bootstrap probe: PASS'
