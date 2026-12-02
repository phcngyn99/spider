# Install Web Crawler

## Install from the prebuilt Drive ZIP

Download and extract `Web Crawler - Drive Package.zip`. Move
`Web Crawler.saver` to `~/Library/Screen Savers/`, then select it in
**System Settings → Screen Saver**. On macOS 26, use
**Wallpaper → Screen Saver → Custom**.

The current ZIP is ad hoc signed, not notarized, and intended for trusted local
testing. See [DISTRIBUTION.md](DISTRIBUTION.md) before public sharing.

## Requirements

- Mac running macOS 14 or later.
- Internet access if offline pages need downloading.

## Install in one step

Clone the repository, enter its folder, then run:

```sh
./scripts/install.sh
```

The script checks macOS, CPU architecture, required tools, temporary storage,
and write access. It prepares offline pages if needed, builds the `.saver`,
validates it, and installs it. Saved pages and assets go to:

```text
~/Library/Application Support/Web Crawler/Wikipedia/
```

Existing pages are reused. If Node.js 18 or later is unavailable, the installer
downloads a temporary official macOS Node.js archive, verifies its SHA-256
checksum, uses it for the content download, then removes it. Node.js is not used
by the screensaver.

The installer needs internet for the initial Wikipedia and, when needed, Node.js
downloads. The installed screensaver runs offline.

## Command Line Tools

Swift and the macOS SDK are required to compile the native screensaver. If they
are missing, the script opens Apple's Command Line Tools installer and waits
for approval. It continues after installation completes. Xcode is not required.

The installer places the validated bundle at:

```text
~/Library/Screen Savers/Web Crawler.saver
```

No administrator password or `sudo` is needed. The default build uses an
ad-hoc signature for local use. It does not disable Gatekeeper or SIP. A signed
Apple Development identity is required to build the optional macOS 26
screensaver extension; the standalone `.saver` still builds without it.

## Select it

Open **System Settings → Screen Saver** and select **Web Crawler**. On macOS 26,
look under **Wallpaper → Screen Saver → Custom**. macOS controls activation,
dismissal and authentication.

Open **Screen Saver Options** to change settings. Set **Maximum spiders** to 2
or 3 and keep **Spider eggs** enabled to see egg laying and hatching. The
default maximum is 1, which blocks egg laying at the population cap.

## Update or remove

After changing source code or saved pages, rerun:

```sh
./scripts/install.sh
```

Remove only this project's verified installation with:

```sh
./scripts/uninstall.sh
```

## Troubleshooting

- **Download fails:** check internet access, then rerun `./scripts/install.sh`.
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
