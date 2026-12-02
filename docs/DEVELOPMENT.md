# Development

## Preview

Open `Resources/web/index.html` in a modern browser. The browser preview uses
the same JavaScript spider engine as the native screen saver. Add
`?debug=1&seed=9247` to show diagnostics and use repeatable random behavior.

## Build

The native bundle uses Swift, AppKit, ScreenSaver.framework and WKWebView. Build
with Apple's Command Line Tools; Xcode is not used.

```sh
./scripts/build.sh
./scripts/validate.sh "dist/Web Crawler.saver"
```

The build requires a local Wikipedia library as described in
[INSTALLATION.md](INSTALLATION.md). It copies that library into the output
bundle. Use `./scripts/install.sh` to install the validated bundle.

For a prebuilt ZIP, its contents, Drive instructions and release blockers, see
[DISTRIBUTION.md](DISTRIBUTION.md). The bundle includes the local library used
at build time, so review that content before sharing the artifact.

## Checks

```sh
node tests/engine.cjs
./scripts/test.sh
```

The full script includes longer scene and native lifecycle checks. Read
[test-matrix.md](test-matrix.md) for the latest observed results and known
limitations. Do not treat old screenshots or archived results as proof of the
current build.

## Preferences

The `.saver` reads `ScreenSaverDefaults` from the per-host domain
`local.finnguyen.web-crawler`. Use `defaults -currentHost` when inspecting or
overriding those values. A plain `defaults read` can show a different domain.

## Structure

- `Sources/` contains the native screen saver and WebKit host.
- `Resources/web/engine/` contains the procedural spider, IK, behavior and
  rendering logic.
- `Resources/web/overlay/` connects the engine to page text and images.
- `Resources/web/content/` contains attributed offline sample pages and media.
- `scripts/` contains build, install, uninstall and validation commands.
- `tests/` contains engine and native host probes.
