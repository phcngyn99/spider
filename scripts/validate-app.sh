#!/bin/bash
set -euo pipefail
app="${1:?Pass the path to Web Crawler.app}"
plist="$app/Contents/Info.plist"
[[ -d "$app" && ! -L "$app" && -f "$plist" ]]
plutil -lint "$plist" >/dev/null
[[ "$(plutil -extract CFBundlePackageType raw "$plist")" == APPL ]]
[[ "$(plutil -extract CFBundleIdentifier raw "$plist")" == local.finnguyen.web-crawler.carrier ]]
[[ "$(plutil -extract CFBundleExecutable raw "$plist")" == WebCrawlerCarrier ]]
[[ -x "$app/Contents/MacOS/WebCrawlerCarrier" ]]
appex="$app/Contents/PlugIns/WebCrawler.appex"
extension="$appex/Contents/Info.plist"
[[ -d "$appex" && ! -L "$appex" && -f "$extension" ]]
plutil -lint "$extension" >/dev/null
[[ "$(plutil -extract CFBundlePackageType raw "$extension")" == XPC! ]]
[[ "$(plutil -extract CFBundleIdentifier raw "$extension")" == local.finnguyen.web-crawler.screensaver ]]
[[ -x "$appex/Contents/MacOS/WebCrawlerScreensaver" ]]
xcrun lipo -verify_arch "$(uname -m)" "$appex/Contents/MacOS/WebCrawlerScreensaver"
for file in index.html styles.css main.js config.js content/documents.js content/wikipedia.js engine/{spider,ik,scene,renderer}.js; do
    [[ -f "$appex/Contents/Resources/web/$file" ]]
done
codesign --verify --deep --strict "$app"
codesign --display --entitlements :- "$appex" 2>&1 | /usr/bin/grep -q 'com.apple.security.app-sandbox'
