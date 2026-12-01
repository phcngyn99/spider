# Install Web Crawler

## Requirements

- Mac running macOS 14 or later.
- Apple Command Line Tools. Xcode is not required.
- Complete offline Wikipedia saves. Each `.html` page must have a matching
  `_files` folder containing its saved styles and media.

## 1. Prepare the offline pages

On the old Mac, copy this folder to the same location on the new Mac:

```text
~/Library/Application Support/Web Crawler/Wikipedia/
```

Keep each saved `.html` file beside its matching `_files` folder. For example:

```text
Wikipedia/
├── Apollo 11 - Wikipedia.html
├── Apollo 11 - Wikipedia_files/
├── Linux - Wikipedia.html
└── Linux - Wikipedia_files/
```

The build checks each page for a Wikipedia article URL and requires its asset
folder. It copies valid pages and assets into the screen saver. Saved pages stay
on the Mac; they are not copied into the source tree by this guide.

## 2. Install Command Line Tools

Run this once if Command Line Tools are not installed:

```sh
xcode-select --install
```

Complete the macOS installer. Confirm the tools are available:

```sh
xcode-select -p
swift --version
xcrun --sdk macosx --show-sdk-path
```

## 3. Build and install

From the project folder, run:

```sh
./scripts/build.sh
./scripts/install.sh
```

The build creates `dist/Web Crawler.saver`. The installer validates it and
places it at:

```text
~/Library/Screen Savers/Web Crawler.saver
```

No administrator password or `sudo` is needed. The default build uses an
ad-hoc signature for local use. It does not disable Gatekeeper or SIP. A signed
Apple Development identity is required to build the optional macOS 26
screensaver extension; the standalone `.saver` is still built without it.

## 4. Select it

Open **System Settings → Screen Saver** and select **Web Crawler**. On macOS 26,
look under **Wallpaper → Screen Saver → Custom**. macOS controls activation,
dismissal and authentication.

Open **Screen Saver Options** to change settings. Set **Maximum spiders** to 2
or 3 and keep **Spider eggs** enabled to see egg laying and hatching. The
default maximum is 1, which blocks egg laying at the population cap.

## Update or remove

After changing source code or the saved page library, rebuild and reinstall:

```sh
./scripts/build.sh
./scripts/install.sh
```

Remove only this project's verified installation with:

```sh
./scripts/uninstall.sh
```

## Troubleshooting

- **Build says the library is missing:** confirm the `Wikipedia` folder exists
  at the path above.
- **Build skips pages:** confirm each saved HTML has a Wikipedia article URL
  and a matching `_files` directory.
- **New pages do not appear:** rebuild and reinstall; the build bundles a copy
  of the library.
- **No eggs appear:** enable eggs, set maximum spiders to at least 2, then
  close and reopen the preview or saver. Check per-host preferences with
  `defaults -currentHost read local.finnguyen.web-crawler`.
- **Saver does not appear:** check the path above, run
  `./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"`,
  then reopen System Settings. Do not weaken macOS security settings.
