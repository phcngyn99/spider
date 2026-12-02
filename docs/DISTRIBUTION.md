# Sharing Web Crawler

## Current package status

The prepared archive is `dist/Web Crawler - Drive Package.zip`. It contains
`Web Crawler.saver` and the install and license documents. The saver is 276 MB
and currently includes 29 locally saved Wikipedia pages with their assets.

This archive is for trusted local testing. It is ad hoc signed and not
notarized. Public recipients may encounter Gatekeeper warnings. The 29-page
local library does not have a complete per-image attribution manifest in this
repository. `WIKIMEDIA_MEDIA_ATTRIBUTION.md` covers the 14 source-tree snapshots,
not every file in the local library. The code license is all rights reserved.
Do not describe this archive as an open-source or ready-to-publish release.

## Before public release

1. Choose and document a license that grants the intended rights to the code.
   The current [LICENSE](../LICENSE) grants no copying or distribution rights.
2. Audit every article and image in the packaged offline library. Add page and
   file-level source, creator, license and required attribution. Keep
   share-alike material under compatible terms.
3. Sign the saver and any Tahoe app extension with a Developer ID certificate,
   then submit the distributable package for Apple notarization. Apple documents
   [Developer ID distribution](https://developer.apple.com/developer-id/) and
   [notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).
4. Rebuild, validate, package, and test the downloaded archive on a clean Mac.

## Install from the archive

1. Download `Web Crawler - Drive Package.zip` from Drive and extract it.
2. Move `Web Crawler.saver` into `~/Library/Screen Savers/`. In Finder, choose
   **Go → Go to Folder…** and enter that path.
3. Open **System Settings → Screen Saver** and select **Web Crawler**. On
   macOS 26, open **Wallpaper → Screen Saver → Custom**.

The current ad hoc build may be rejected or warned about by Gatekeeper. For
public distribution, provide a signed and notarized build instead of asking
recipients to weaken macOS security settings.

## Make the Drive link

Upload the ZIP as one file, then set Drive access to **Anyone with the link —
Viewer**. Keep the source repository and package separate; the ZIP is the
prebuilt bundle, while `./scripts/install.sh` builds from source and requires
Apple Command Line Tools.
