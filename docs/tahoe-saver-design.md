# Tahoe screensaver host design

## Intent

Keep the public `Web Crawler.saver` bundle and add a Tahoe-compatible screensaver extension that shares its native renderer and offline web resources. This targets the observed gap: macOS 26.7.3 does not list the installed legacy bundle.

## Goals and constraints

- Preserve the `.saver` artifact, ScreenSaverView implementation, existing settings and old-macOS support.
- Add a sandboxed `com.apple.screensaver` extension inside a minimal carrier app for Tahoe discovery.
- Build with Swift and Command Line Tools only. Do not invoke Xcode or `xcodebuild`.
- Keep installation user-level. Do not disable Gatekeeper, alter trust policy, use sudo, or install a background process.
- Reuse `NativeRenderer`, `Preferences` and bundled `Resources/web`.

## Approaches

1. Keep only the `.saver`. This stays on Apple's documented API, but the installed bundle is absent from Tahoe's picker.
2. Replace the `.saver` with an app extension. This targets Tahoe but breaks the required standalone `.saver` artifact and older-system path.
3. Ship both adapters. This preserves the required `.saver` and adds Tahoe discovery. Chosen because it retains existing behavior while testing the host path available on this OS.

The app extension point and several ScreenSaver classes are unpublished Apple APIs. This adapter is an isolated compatibility path, not a claim of public API support. If local signing, registration or runtime checks reject it, keep the valid `.saver` and report the exact failure.

## Components

- `Sources/TahoeExtension.swift`: extension principal class, view controller, ScreenSaverView subclass and configuration controller.
- `Sources/ScreenSaverPrivate.h`: minimal Objective-C declarations required to compile against ScreenSaver framework classes absent from public headers.
- `Resources/ExtensionInfo.plist`: extension point, principal/controller classes and lifecycle keys.
- `Resources/CarrierInfo.plist` and `Sources/CarrierMain.swift`: minimal app container; no user interface or resident process.
- `scripts/build.sh`: produce both `.saver` and `Web Crawler.app/Contents/PlugIns/WebCrawler.appex` using CLT.
- `scripts/install.sh` and `scripts/uninstall.sh`: preserve user-level `.saver` behavior and register/remove the embedded extension through PlugInKit.
- `scripts/validate-app.sh`: validate carrier, extension metadata, resources, executable and signatures.

## Verification

Test bundle metadata and shared renderer packaging first. Then build and validate both products, register the extension, inspect System Settings, test preview/options when available, and run the same native lifecycle and soak probes. Do not claim host operation unless Tahoe actually loads the extension. No active display is currently enumerated, so full-screen verification remains external.
