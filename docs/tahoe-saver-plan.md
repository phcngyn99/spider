# Tahoe screensaver adapter plan

**Goal:** Add a Tahoe screensaver adapter while retaining the standalone `.saver` deliverable.

**Architecture:** Build a minimal carrier app containing a sandboxed screensaver `.appex`. The extension reuses `NativeRenderer`, `Preferences` and bundled document assets. Keep the existing ScreenSaverView bundle for public legacy support.

**Tech Stack:** Swift, Objective-C runtime declarations, AppKit, ScreenSaver.framework, JavaScriptCore, Command Line Tools.

**Spec:** `docs/tahoe-saver-design.md`

## Global constraints

- No Xcode or `xcodebuild`.
- Preserve standalone `dist/Web Crawler.saver`.
- Do not alter Gatekeeper, SIP, trust policy, MDM or unrelated settings.
- Install to user directories without sudo or resident helpers.
- Do not treat unpublished extension APIs as stable or publicly supported.

## Review focus

- Missing private ScreenSaver class declarations must fail compilation, not runtime instantiation.
- Extension host may omit `stopAnimation`; stop work when view leaves its window.
- Sandbox must load only extension-bundled resources and must not use network access.
- PlugInKit failure must not delete or corrupt the existing `.saver` installation.
- Uninstall must unregister and remove only this project's extension and saver.

### Task 1: Extension contract and renderer

**Files:** `Sources/ScreenSaverPrivate.h`, `Sources/TahoeExtension.swift`, `Resources/ExtensionInfo.plist`, `Resources/Extension.entitlements`, `tests/validate-extension.sh`.

- [ ] Add a failing contract test for extension point, principal/view/configuration classes, sandbox entitlement, and required settings keys.
- [ ] Run the contract test and confirm failure because extension metadata is absent.
- [ ] Add minimal runtime declarations and an extension view that reuses `NativeRenderer` and `Preferences`.
- [ ] Add a configuration view controller backed by existing preference definitions.
- [ ] Compile the extension with `swiftc` and Command Line Tools, then run contract validation.

### Task 2: Carrier app and packaging

**Files:** `Sources/CarrierMain.swift`, `Resources/CarrierInfo.plist`, `scripts/build.sh`, `scripts/validate-app.sh`.

- [ ] Add failing validation for app/appex paths, package types, architecture, nested signature and web assets.
- [ ] Add the minimal no-UI carrier app and embed the extension and shared web resources.
- [ ] Sign inner extension then outer app with the configured local identity; default remains ad hoc.
- [ ] Build and validate both `.saver` and `.app` outputs.

### Task 3: User-level lifecycle

**Files:** `scripts/install.sh`, `scripts/uninstall.sh`, `README.md`, `docs/test-matrix.md`.

- [ ] Add installer/uninstaller checks for PlugInKit registration and idempotence.
- [ ] Install the carrier under `~/Applications` while preserving the existing saver under `~/Library/Screen Savers`.
- [ ] Register/unregister only the embedded Web Crawler extension.
- [ ] Run install, repeat install, uninstall, reinstall and bundle validation.
- [ ] Inspect System Settings and exercise the extension host if available; record sandbox and display limits honestly.
