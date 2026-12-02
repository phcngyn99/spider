#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
probe="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-test.XXXXXX")"
trap '/bin/rm -rf -- "$probe"' EXIT
for file in Resources/web/*.js Resources/web/engine/*.js Resources/web/content/*.js; do node --check "$file"; done
for file in scripts/*.sh; do bash -n "$file"; done
./tests/install-bootstrap.sh
./tests/prerequisites.sh
node --check scripts/package-wikipedia.js
node tests/wiki-pages.cjs
plutil -lint Resources/Info.plist WebCrawler.xcodeproj/project.pbxproj
bash tests/validate-extension.sh
node tests/engine.cjs
scripts/validate.sh "dist/Web Crawler.saver"
bash tests/bundled-library.sh "dist/Web Crawler.saver"
extension_probe="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-extension-test.XXXXXX")"
trap '/bin/rm -rf -- "$probe" "$extension_probe"' EXIT
xcrun --sdk macosx swiftc -swift-version 5 -typecheck -module-name WebCrawler \
    -target "$(uname -m)-apple-macosx26.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" \
    -import-objc-header Sources/ScreenSaverPrivate.h -module-cache-path "$extension_probe/modules-extension" \
    Sources/ArticlePlayer.swift Sources/Library.swift Sources/Preferences.swift Sources/TahoeExtension.swift
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library \
    -target "$(uname -m)-apple-macosx14.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" \
    -module-cache-path "$extension_probe/modules-preferences" tests/PreferencesProbe.swift Sources/Preferences.swift \
    -framework AppKit -framework ScreenSaver -o "$extension_probe/PreferencesProbe"
"$extension_probe/PreferencesProbe"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library \
    -target "$(uname -m)-apple-macosx14.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" \
    -module-cache-path "$probe/modules-library-source" tests/LibrarySourceProbe.swift Sources/Library.swift \
    -framework Foundation -o "$probe/LibrarySourceProbe"
"$probe/LibrarySourceProbe"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library \
    -target "$(uname -m)-apple-macosx14.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" \
    -module-cache-path "$probe/modules-library-mime" tests/LibraryMimeProbe.swift Sources/ArticlePlayer.swift Sources/Library.swift \
    -framework AppKit -framework WebKit -o "$probe/LibraryMimeProbe"
"$probe/LibraryMimeProbe"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -target "$(uname -m)-apple-macosx14.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" -module-cache-path "$probe/modules-player" tests/PlayerProbe.swift Sources/ArticlePlayer.swift Sources/Library.swift -framework AppKit -framework WebKit -o "$probe/PlayerProbe"
"$probe/PlayerProbe" | tee "$probe/player.log"
grep -q "Player probe: PASS\|Live phase SKIPPED" "$probe/player.log"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -target "$(uname -m)-apple-macosx14.0" -sdk "$(xcrun --sdk macosx --show-sdk-path)" -module-cache-path "$probe/modules" tests/NativeProbe.swift -framework AppKit -framework ScreenSaver -framework CoreGraphics -o "$probe/NativeProbe"
"$probe/NativeProbe" "$PWD/dist/Web Crawler.saver" "$probe/native-test.png" 6 2
if [[ "${1:-}" == --browser ]]; then node tests/browser.cjs; fi
