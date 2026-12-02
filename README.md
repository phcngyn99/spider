# Web Crawler

Web Crawler is a native macOS screen saver. A procedural eight-legged spider
crawls over saved Wikipedia pages, grips text and images, pulls words free, and
can grow and lay eggs. Pages and assets load locally; playback needs no
network.

## Install

Requirements: macOS 14 or later, and internet access if pages need downloading.
The installer checks for build tools; if missing, it opens Apple's installer,
waits for approval, and resumes when ready. It downloads offline Wikipedia
pages and assets when no library exists. Pages stay in
`~/Library/Application Support/Web Crawler/Wikipedia/`.

```sh
./scripts/install.sh
```

If Command Line Tools are missing, the script opens Apple's installer and waits
for you to approve it. It continues when the tools are ready. Node.js is used
only for the first content download; the script uses an existing supported
version or downloads a temporary official build and verifies its SHA-256
checksum. The screensaver needs no Node.js and no network after installation.

Open **System Settings → Screen Saver** and select **Web Crawler**. On macOS 26,
look under **Wallpaper → Screen Saver → Custom**. Full setup and troubleshooting
are in [docs/INSTALLATION.md](docs/INSTALLATION.md).

For a prebuilt Drive archive and public-release requirements, see
[docs/DISTRIBUTION.md](docs/DISTRIBUTION.md). The current ad hoc-signed archive
is for trusted local testing, not a smooth public release.

Remove the user-level installation with:

```sh
./scripts/uninstall.sh
```

## Configure

Open **Screen Saver Options** to set spider count, size, movement, scroll speed,
frame rate, page mix, text density, effects, article order and article count.
Eggs are enabled by default, but the default spider cap is 1. Set **Maximum
spiders** to 2 or 3 to see egg laying and hatching. Restart the preview after
changing settings.

## Build and preview

The installer builds with Swift from Command Line Tools; it does not use Xcode.
The output is `dist/Web Crawler.saver`. Open `Resources/web/index.html` in a
browser for the development preview. See
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for tests and deterministic preview
options.

## Content and licenses

The source contains 14 Wikipedia page snapshots, local media, and the official
Vector night stylesheet. Their licenses and attribution are separate from the
screen saver code. See [WIKIPEDIA_CONTENT_LICENSE.md](WIKIPEDIA_CONTENT_LICENSE.md),
[Resources/web/content/WIKIMEDIA_MEDIA_ATTRIBUTION.md](Resources/web/content/WIKIMEDIA_MEDIA_ATTRIBUTION.md),
and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

The project code is all rights reserved. The original Web Crawler reference
repository had no license grant; its source was inspected but not copied. The
WebViewScreenSaver project was used as a reference only. See [LICENSE](LICENSE).
