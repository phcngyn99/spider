# Third-party notices

## Original Web Crawler

Repository: https://github.com/fredfokan/web-crawler

The repository exposes `spider.js`, `page.tpl.html`, `index.html` and `build.js`, but no license file or license grant was found during inspection. We reviewed its behavior and visual presentation. We did not copy its source code or generated content. This project implements its own procedural spider and original sample documents.

## WebViewScreenSaver

Repository: https://github.com/liquidx/webviewscreensaver

The project README identifies Apache License 2.0. Its WKWebView lifecycle implementation was reviewed as a compatibility reference. This project does not include its source code, build files, assets, or binaries. No third-party implementation dependency is bundled.

## Wikipedia article snapshots and images

The source tree includes 14 Wikipedia article snapshots under
`Resources/web/content/`, with local media. The build can also copy complete
offline Wikipedia saves from `~/Library/Application Support/Web
Crawler/Wikipedia/` into the bundle. Article text and images carry separate
licenses; text is generally CC BY-SA 4.0, and images use their listed Commons
licenses. See `WIKIPEDIA_CONTENT_LICENSE.md` and
`Resources/web/content/WIKIMEDIA_MEDIA_ATTRIBUTION.md` for page and file-level
attribution. Runtime uses local files and makes no Wikipedia or Wikimedia
requests.

The installer can fetch offline article saves, styles and media into the
user's Application Support folder. These files are not committed to the source
repository. Each saved page keeps its Wikipedia source and license notices.
Downloaded media filenames are rewritten for offline use; this repository does
not generate per-file attribution records for that user library. A build made
from it must be audited before redistribution. The current Drive package has
29 such pages; the generated Wikimedia manifest covers only the 14 source-tree
snapshots.

## Temporary Node.js installer runtime

When Node.js 18 or later is not already available, `scripts/prepare-wikipedia.sh`
downloads a temporary macOS Node.js archive from the official
[Node.js release distribution](https://nodejs.org/download/release/latest/).
It verifies the archive against that release's SHA-256 manifest and removes the
temporary runtime after downloading the offline pages. The project does not
bundle or redistribute Node.js; its distribution includes its own license and
dependency notices.

## MediaWiki Vector 2022 night stylesheet

Source: https://en.wikipedia.org/w/load.php?modules=skins.vector.styles&only=styles&skin=vector-2022&theme=night

`Resources/web/overlay/vector-night.css` is the official Vector 2022 "night" theme
stylesheet served by MediaWiki, bundled so offline page saves render in Wikipedia's
official dark mode without modification. MediaWiki and its skins are licensed under
GPL-2.0-or-later (https://www.gnu.org/licenses/old-licenses/gpl-2.0.html). This
stylesheet is unmodified apart from bundling.
