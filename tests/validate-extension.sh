#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
plist="Resources/ExtensionInfo.plist"
entitlements="Resources/Extension.entitlements"
[[ -f "$plist" && -f "$entitlements" ]]
[[ "$(plutil -extract CFBundlePackageType raw "$plist")" == XPC! ]]
[[ "$(plutil -extract CFBundleIdentifier raw "$plist")" == local.finnguyen.web-crawler.screensaver ]]
[[ "$(plutil -extract NSExtension.NSExtensionPointIdentifier raw "$plist")" == com.apple.screensaver ]]
[[ "$(plutil -extract NSExtension.NSExtensionPrincipalClass raw "$plist")" == WebCrawler.WebCrawlerExtensionPrincipal ]]
[[ "$(plutil -extract ScreenSaverViewControllerClass raw "$plist")" == WebCrawlerExtensionViewController ]]
[[ "$(plutil -extract ScreenSaverConfigurationSheetViewControllerClass raw "$plist")" == WebCrawlerConfigurationViewController ]]
[[ "$(plutil -extract SSEHasConfigureSheet raw "$plist")" == true ]]
[[ "$(plutil -extract SSENeedsAnimationTimer raw "$plist")" == true ]]
sandbox="$(/usr/libexec/PlistBuddy -c 'Print :com.apple.security.app-sandbox' "$entitlements")"
[[ "$sandbox" == true ]]
for type in WebCrawlerExtensionPrincipal WebCrawlerExtensionViewController WebCrawlerConfigurationViewController WebCrawlerExtensionView; do
    grep -q "@objc($type)" Sources/TahoeExtension.swift
done
grep -q 'preferredContentSize = stack\.fittingSize' Sources/TahoeExtension.swift
printf '%s\n' 'Extension contract: bundle metadata, sandbox and runtime classes pass.'
