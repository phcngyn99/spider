#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
probe="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-prereq-test.XXXXXX")"
trap '/bin/rm -rf -- "$probe"' EXIT
mkdir -p "$probe/bin" "$probe/project"
cat > "$probe/bin/sw_vers" <<'MOCK'
#!/bin/bash
printf '%s\n' "${WEB_CRAWLER_TEST_VERSION:-15.0}"
MOCK
cat > "$probe/bin/uname" <<'MOCK'
#!/bin/bash
printf '%s\n' "${WEB_CRAWLER_TEST_ARCH:-arm64}"
MOCK
cat > "$probe/bin/xcrun" <<'MOCK'
#!/bin/bash
set -euo pipefail
if [[ "$1" == --sdk ]]; then
    count=0
    [[ ! -f "$WEB_CRAWLER_TEST_XCRUN_COUNT" ]] || count="$(cat "$WEB_CRAWLER_TEST_XCRUN_COUNT")"
    count=$((count + 1))
    printf '%s\n' "$count" > "$WEB_CRAWLER_TEST_XCRUN_COUNT"
    if (( count < ${WEB_CRAWLER_TEST_READY_AFTER:-1} )); then exit 1; fi
    printf '/mock/SDK\n'
elif [[ "$1" == --find && "$2" == swiftc ]]; then
    printf '/mock/swiftc\n'
elif [[ "$1" == --find && "$2" == lipo ]]; then
    printf '/mock/lipo\n'
else
    exit 2
fi
MOCK
cat > "$probe/bin/xcode-select" <<'MOCK'
#!/bin/bash
printf 'requested\n' >> "$WEB_CRAWLER_TEST_XCODE_LOG"
MOCK
cat > "$probe/bin/sleep" <<'MOCK'
#!/bin/bash
exit 0
MOCK
chmod +x "$probe/bin/"*
export PATH="$probe/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export WEB_CRAWLER_TEST_XCRUN_COUNT="$probe/xcrun-count"
export WEB_CRAWLER_TEST_XCODE_LOG="$probe/xcode-log"
export WEB_CRAWLER_CLT_WAIT_TIMEOUT=5
export WEB_CRAWLER_TEST_READY_AFTER=2

"$root/scripts/check-prerequisites.sh" "$probe/project" "$probe/install"
[[ "$(cat "$probe/xcode-log")" == requested ]]
[[ -d "$probe/install" ]]
[[ -z "$(find "$probe/install" -maxdepth 1 -name '.web-crawler-preflight.*' -print -quit)" ]]

if WEB_CRAWLER_TEST_VERSION=13.7 "$root/scripts/check-prerequisites.sh" "$probe/project" "$probe/install"; then
    printf '%s\n' 'Unsupported macOS version unexpectedly passed.' >&2
    exit 1
fi
if WEB_CRAWLER_TEST_ARCH=i386 "$root/scripts/check-prerequisites.sh" "$probe/project" "$probe/install"; then
    printf '%s\n' 'Unsupported architecture unexpectedly passed.' >&2
    exit 1
fi
printf '%s\n' 'Prerequisite probe: PASS'
