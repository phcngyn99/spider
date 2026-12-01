#!/bin/bash
set -euo pipefail
bundle="${1:?Pass the path to Web Crawler.saver}"
plist="$bundle/Contents/Info.plist"
[[ -d "$bundle" && ! -L "$bundle" && -f "$plist" ]]
plutil -lint "$plist" >/dev/null
[[ "$(plutil -extract CFBundleIdentifier raw "$plist")" == local.finnguyen.web-crawler ]]
[[ "$(plutil -extract NSPrincipalClass raw "$plist")" == WebCrawlerScreenSaverView ]]
[[ "$(plutil -extract CFBundleExecutable raw "$plist")" == "Web Crawler" ]]
binary="$bundle/Contents/MacOS/Web Crawler"
[[ -x "$binary" ]]
otool -hv "$binary" | /usr/bin/grep -q BUNDLE
xcrun lipo -verify_arch "$(uname -m)" "$binary"
for file in index.html styles.css main.js config.js content/documents.js content/wikipedia.js engine/{spider,ik,scene,renderer}.js; do
    [[ -f "$bundle/Contents/Resources/web/$file" ]]
done
codesign --verify --deep --strict "$bundle"
