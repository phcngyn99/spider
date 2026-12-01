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

## MediaWiki Vector 2022 night stylesheet

Source: https://en.wikipedia.org/w/load.php?modules=skins.vector.styles&only=styles&skin=vector-2022&theme=night

`Resources/web/overlay/vector-night.css` is the official Vector 2022 "night" theme
stylesheet served by MediaWiki, bundled so offline page saves render in Wikipedia's
official dark mode without modification. MediaWiki and its skins are licensed under
GPL-2.0-or-later (https://www.gnu.org/licenses/old-licenses/gpl-2.0.html). This
stylesheet is unmodified apart from bundling.
