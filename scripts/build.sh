#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
output="$root/dist"
identity="${CODE_SIGN_IDENTITY:--}"
arch="${ARCHS:-$(uname -m)}"
stage="$(mktemp -d "${TMPDIR:-/tmp}/web-crawler-build.XXXXXX")"
new_saver="$stage/Web Crawler.saver"
new_app="$stage/Web Crawler.app"
build_extension=false
if [[ "$identity" != - ]]; then build_extension=true; fi
mkdir -p "$output"
success=false
restore_and_clean() {
    if [[ "$success" != true ]]; then
        [[ -e "$output/Web Crawler.saver" && -d "$stage/previous.saver" ]] && /bin/rm -rf -- "$output/Web Crawler.saver"
        [[ -e "$output/Web Crawler.app" && -d "$stage/previous.app" ]] && /bin/rm -rf -- "$output/Web Crawler.app"
        [[ -d "$stage/previous.saver" && ! -e "$output/Web Crawler.saver" ]] && mv "$stage/previous.saver" "$output/Web Crawler.saver"
        [[ -d "$stage/previous.app" && ! -e "$output/Web Crawler.app" ]] && mv "$stage/previous.app" "$output/Web Crawler.app"
    fi
    /bin/rm -rf -- "$stage"
}
trap restore_and_clean EXIT

printf '%s\n' 'Building with the Command Line Tools SDK; Xcode is not used.'
sdk="$(xcrun --sdk macosx --show-sdk-path)"
mkdir -p "$new_saver/Contents/MacOS" "$new_saver/Contents/Resources"
cp Resources/Info.plist "$new_saver/Contents/Info.plist"
ditto Resources/web "$new_saver/Contents/Resources/web"
if [[ -f Resources/thumbnail.tiff ]]; then cp Resources/thumbnail.tiff "$new_saver/Contents/Resources/"; fi

copy_offline_library() {
    local web_root="$1"
    local source="${WEB_CRAWLER_WIKIPEDIA_DIR:-$HOME/Library/Application Support/Web Crawler/Wikipedia}"
    local target="$web_root/offline-library"
    [[ -d "$source" ]] || { printf 'Full offline Wikipedia library is required: %s\n' "$source" >&2; exit 1; }
    mkdir -p "$target"
    local pages=0
    while IFS= read -r -d '' page; do
        if ! grep -Eiq 'https?://([[:alnum:]-]+\.)*wikipedia\.org/wiki/' "$page"; then continue; fi
        ditto "$page" "$target/$(basename "$page")"
        local assets="${page%.html}_files"
        [[ -d "$assets" ]] || { printf 'Missing saved Wikipedia assets for %s\n' "$(basename "$page")" >&2; exit 1; }
        ditto "$assets" "$target/$(basename "$assets")"
        pages=$((pages + 1))
    done < <(find "$source" -maxdepth 1 -type f -name '*.html' -print0)
    [[ "$pages" -gt 0 ]] || { printf 'No full Wikipedia HTML pages found in %s\n' "$source" >&2; exit 1; }
    printf 'Bundled %s full Wikipedia pages and local assets from %s\n' "$pages" "$source"
}

copy_offline_library "$new_saver/Contents/Resources/web"

if [[ "$build_extension" == true ]]; then
    mkdir -p "$new_app/Contents/MacOS" "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/MacOS" \
        "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/Resources"
    cp Resources/CarrierInfo.plist "$new_app/Contents/Info.plist"
    cp Resources/ExtensionInfo.plist "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/Info.plist"
    ditto Resources/web "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/Resources/web"
    copy_offline_library "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/Resources/web"
fi

saver_bins=()
extension_bins=()
carrier_bins=()
for cpu in $arch; do
    [[ "$cpu" == arm64 || "$cpu" == x86_64 ]] || { printf 'Invalid architecture: %s\n' "$cpu" >&2; exit 1; }
    saver_bin="$stage/Saver-$cpu"
    xcrun --sdk macosx swiftc -swift-version 5 -O -emit-library -module-name WebCrawler \
        -target "$cpu-apple-macosx14.0" -sdk "$sdk" -module-cache-path "$stage/modules-saver-$cpu" \
        -Xlinker -bundle -framework AppKit -framework ScreenSaver -framework WebKit \
        Sources/ArticlePlayer.swift Sources/ConfigurationView.swift Sources/Library.swift \
        Sources/Preferences.swift Sources/ScreenSaverView.swift -o "$saver_bin"
    saver_bins+=("$saver_bin")

    if [[ "$build_extension" == true ]]; then
        extension_bin="$stage/Extension-$cpu"
        xcrun --sdk macosx swiftc -swift-version 5 -O -emit-library -module-name WebCrawler \
            -target "$cpu-apple-macosx26.0" -sdk "$sdk" -import-objc-header Sources/ScreenSaverPrivate.h \
            -module-cache-path "$stage/modules-extension-$cpu" -Xlinker -bundle \
            -framework AppKit -framework ScreenSaver -framework WebKit \
            Sources/ArticlePlayer.swift Sources/Library.swift Sources/Preferences.swift Sources/TahoeExtension.swift -o "$extension_bin"
        extension_bins+=("$extension_bin")

        carrier_bin="$stage/Carrier-$cpu"
        xcrun --sdk macosx swiftc -swift-version 5 -O -parse-as-library -target "$cpu-apple-macosx26.0" \
            -sdk "$sdk" -module-cache-path "$stage/modules-carrier-$cpu" Sources/CarrierMain.swift -o "$carrier_bin"
        carrier_bins+=("$carrier_bin")
    fi
done
xcrun lipo -create "${saver_bins[@]}" -output "$new_saver/Contents/MacOS/Web Crawler"
if [[ "$build_extension" == true ]]; then
    xcrun lipo -create "${extension_bins[@]}" -output "$new_app/Contents/PlugIns/WebCrawler.appex/Contents/MacOS/WebCrawlerScreensaver"
    xcrun lipo -create "${carrier_bins[@]}" -output "$new_app/Contents/MacOS/WebCrawlerCarrier"
    codesign --force --sign "$identity" --entitlements Resources/Extension.entitlements \
        "$new_app/Contents/PlugIns/WebCrawler.appex"
    codesign --force --sign "$identity" "$new_app"
fi
codesign --force --sign "$identity" "$new_saver"

"$root/scripts/validate.sh" "$new_saver"
if [[ "$build_extension" == true ]]; then "$root/scripts/validate-app.sh" "$new_app"; fi
if [[ -e "$output/Web Crawler.saver" ]]; then
    "$root/scripts/validate.sh" "$output/Web Crawler.saver"
    mv "$output/Web Crawler.saver" "$stage/previous.saver"
fi
if [[ "$build_extension" == true && -e "$output/Web Crawler.app" ]]; then
    "$root/scripts/validate-app.sh" "$output/Web Crawler.app"
    mv "$output/Web Crawler.app" "$stage/previous.app"
fi
if ! mv "$new_saver" "$output/Web Crawler.saver"; then exit 1; fi
if [[ "$build_extension" == true ]] && ! mv "$new_app" "$output/Web Crawler.app"; then exit 1; fi
success=true
printf 'Built %s\n' "$output/Web Crawler.saver"
if [[ "$build_extension" == true ]]; then
    printf 'Built %s\n' "$output/Web Crawler.app"
else
    printf '%s\n' 'Tahoe extension skipped: ad hoc signing cannot embed its required sandbox entitlement.'
fi
