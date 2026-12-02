# Web Crawler progress

Updated: 2026-12-02

## Drive package (2026-12-02)

- Created `dist/Web Crawler - Drive Package.zip` (129 MB) with the 276 MB saver,
  install instructions, project license, Wikipedia license notes and notices.
- `unzip -t` passed. Extracted bundle validation passed. Offline library match:
  29 HTML pages, 4,935 asset files, bytes and counts match the source library.
- Not ready as a public software release: ad hoc signature, no notarization,
  incomplete attribution manifest for the extra local pages, and all-rights-
  reserved project code. See `docs/DISTRIBUTION.md`.
- Installer could not write to the user Screen Savers folder in this sandbox.

## Egg visibility diagnosis (2026-12-01)

- The saver reads `ScreenSaverDefaults` from the ByHost domain. The effective
  value is `count = 1`; an ordinary-domain `count = 2` does not affect it.
- Egg laying is blocked at the spider population cap. With cap 1, the sole
  spider cannot lay. The preference default is 1; set **Maximum spiders** to 2
  or 3 and leave **Spider eggs** enabled to observe eggs and hatching.
- Playback files last written 2026-11-30 show `cap:1`, `layAttempts:0`,
  `eggs:0`. No fresh native-host run has verified behavior after changing the
  ByHost setting. Restart the preview or saver after changing options.
- No code or preference value changed during this diagnosis. Check the active
  preference with `defaults -currentHost read local.finnguyen.web-crawler`.

## Current user-visible update (2026-11-30)

- User confirmed the installed screensaver works during normal use. This is a
  user report, not a new automated full-screen capture; dismissal and
  authentication were not rechecked.
- Latest visual pass makes image contact tint and scan effects visible, adds a
  bolder image frame, strengthens word, silk, egg and metabolism cues, and
  smooths body turns and leg landings. The bundle was rebuilt and installed at
  `~/Library/Screen Savers/Web Crawler.saver`; this pass has not had a fresh
  live visual review.
- Native options now expose 16 settings, including word-effect enable/frequency
  and egg reproduction. These three recent controls were not independently
  probed after the last UI change.

## Current status

- **Wikipedia Vector shell fix (2026-11-30):** CSP blocked Wikipedia's startup
  script, leaving `client-nojs` on the root element and hiding the Appearance
  rail. `LibrarySchemeHandler.harden` now changes that class only in the
  opening `<html>` tag; no page scripts are enabled. Regression check passes.
  Fresh 1920×1080 capture at `dist/wikipedia-layout-compare.png` shows the
  masthead, Contents rail, article, infobox media and Appearance rail. An older
  capture was at `scrollY=3411`, after the masthead had scrolled away.
- **Latest package:** rebuilt and installed at `~/Library/Screen Savers/Web
  Crawler.saver`; source and installed executable hashes match. The full test
  script passed, including 29-page bundle validation, scene simulation,
  extraction, preferences, 180 native frames at 29.98 FPS and three preview
  lifecycle cycles.
- **Host limit:** System Settings lists Web Crawler as selected, but the
  preview area has shown black in prior checks. The user later confirmed normal
  screensaver operation. Full-screen host behavior, dismissal and
  authentication still lack a fresh independent verification.
- **Refactor to authentic Wikipedia playback (P0) implemented and Chrome-verified.**
  The screensaver now plays original offline Wikipedia page saves (Chrome
  "Webpage, Complete" format) in a browser-grade WKWebView with Wikipedia's
  official Vector 2022 night CSS, with the existing procedural spider crawling
  over the real DOM.
- Build snapshots 29 validated full Wikipedia pages plus 4,935 local asset
  files into the saver bundle. New saved pages require rebuild and reinstall.
- Security: strict in-memory CSP (`default-src 'none'`) blocks all scripts,
  network, forms; scheme handler confines reads to the library; original files
  are never modified.
- Strict Wikipedia-only playback now replaces the earlier generated-document
  fallback. Both saver targets use WKWebView and the bundle-only page set.
  Missing pages or repeated load failure leave the screen dark; retries are
  bounded. `tiny.html` is excluded because it only imitated a Wikipedia title.
- Convenience options: 16 settings cover spider count, size, movement and page
  speed, frame rate, theme, content, text density, glitch, silk, word effects
  and frequency, egg reproduction, fragment cap and article rotation. The
  library path display and folder actions are additional controls.

## Completed (this refactor)

- **Wikipedia-only saver output (2026-11-30).** Removed native reflow and generic
  web preview fallbacks from both saver executables. Build includes only saved
  pages with a Wikipedia source URL and their companion assets. Installed
  bundle contains 29 full pages / 4,935 assets. Bundle parity, source-selection,
  saver validation and Tahoe-extension type-check pass. Full-screen live host
  rendering remains unverified in this environment.

- **Authentic playback architecture.** New `Sources/ArticlePlayer.swift` (WKWebView +
  `LibrarySchemeHandler`) and `Sources/Library.swift`; `Resources/web/overlay/overlay.js`
  runs the existing engine (config/spider/scene/renderer) over the real article DOM:
  text-range targets (≤38-char chunks, Range.getClientRects), image targets with
  canvas-sampled dominant colors, tint on attach/foot contact, silk, extraction
  fragments drawn on a fixed overlay canvas, human-like scrolling via the existing
  `Crawler.scrollPacer`.
- **Official dark mode.** `Resources/web/overlay/vector-night.css` is Wikipedia's
  official `theme=night` Vector stylesheet (fetched once, GPL-2.0+, attributed in
  THIRD_PARTY_NOTICES.md), injected at serve time. Overlay forces
  `skin-theme-clientpref-night`. Verified visually identical to live dark Wikipedia
  at identical viewport (`dist/chrome-hardened-dark.png` vs
  `dist/chrome-live-dark-baseline.png`).
- **Library + saver script.** `scripts/save-wikipedia.js` downloads complete pages
  with the night-preference cookie, rewrites stylesheets (incl. load.php), CSS
  url() icons, srcset/src images (with 429 backoff) into `_files/`, and prepends the
  Chrome "saved from url" marker. 19 titles saved + reference = 20 articles.
- **P2 options.** Shuffle/Sequential, article rotation limit, library path display,
  Open Library Folder, Refresh Library.
- **On-host verification complete (supersedes the earlier sandbox claim).**
  The earlier "WebKit cannot commit in the sandbox" finding was a broken run-loop
  pump in the probe, not a WebKit/sandbox limitation. Driving overlay frames from
  the screensaver's animation timer (as the real host does) fixed playback:
  `tests/PlayerProbe.swift` now passes its live phase inside the tool sandbox
  (8,073 targets, spider, scrolling, extraction, WKWebView `takeSnapshot`
  screenshot `dist/player-probe-snapshot.png`), and a real-host `HostApp`
  harness (`tests/HostApp.swift`, launched via `open`, Retina 2.0×) verified:
  authentic dark Wikipedia rendering, spider + grip/tear marks over the real DOM,
  human scrolling reaching the article bottom, and four consecutive article
  transitions in 150 s (Ancient Egypt → Game of Thrones → Star Wars → The Beatles,
  loading→playing breadcrumbs, no immediate repeats; history in
  `~/Library/Application Support/Web Crawler/playback-history.jsonl`).
  The overlay is driven by `ScreenSaverView.animateOneFrame` at the configured
  30 FPS; rAF remains the browser-preview path. 30.5 FPS average measured in
  HostApp (3,661 frames / 120 s).
- Chrome DevTools verification of the same pipeline: 4,762 measured targets,
  spider tint from real link color (#88a3e8), silk, tear + fragment on real text,
  scroll pacer progressing deep into articles, CSP blocking scripts (RLCONF/mw
  undefined), 0 bytes to wikipedia.org, handler blocking traversal.
- Chrome soak on the new stack (Star Wars page, 10,618 targets): at 178 s —
  11 extractions, scroll 12,259/43,399 px (~69 px/s human pace), JS heap stable
  47 MiB, zero rendering errors; heavy pages (Star Wars, WWII, Game of Thrones,
  43k-57k px tall, up to 13,810 targets) all render dark with 0 broken images.
- Fixed along the way: harness route corrupting subresources, night CSS cascade
  order, missing `until: 0` on overlay targets, `Crawler.effects` palette
  reference, pacer pause tuning.

## Completed (previous milestone)

- Inspected original project, animation behavior, license status, live reference and WebKit screensaver reference. Original Web Crawler source has no license grant; implementation is independent. WebViewScreenSaver reference uses Apache-2.0 and no code from it is included.
- Implemented offline technical document generation, eight articulated legs, analytical IK, alternating gait, target attachment, behavior states, silk, text extraction, regeneration, seeded tests, frame limiting and bounded effects.
- Implemented Swift `ScreenSaverView`, WKWebView renderer for older systems, native AppKit/Core Graphics fallback, Retina scaling, native preferences and configuration sheet.
- Added an optional Tahoe screensaver app-extension adapter. It retains the standalone `.saver`, reuses `NativeRenderer`, uses extension-scoped `ScreenSaverDefaults`, observes cross-process preference changes, and supplies a native options view controller.
- Implemented build, validation, install and uninstall scripts. Build uses Command Line Tools Swift compiler and SDK only. Install is user-level and idempotent.
- Browser preview shares the JavaScript engine. Debug mode exposes engine diagnostics and deterministic seed.
- Added 14 downloaded English Wikipedia lead summaries across computing, science, space and networking. Native JavaScriptCore and browser preview load the same offline pack. Random section selection and regeneration include these pages.
- Added per-page article URLs, revision IDs and dates in `WIKIPEDIA_CONTENT_LICENSE.md`; labeled excerpts in the animation and documented CC BY-SA 4.0 attribution. No images or runtime network requests were added.
- Rebuilt and installed the updated `.saver` at the user-level Screen Savers path. Installed bundle validation passed and the bundled Wikipedia pack matches the source.
- Captured and inspected `dist/wikipedia-native-preview.png`; screenshot shows three Wikipedia excerpts, generated technical documents, and the spider interacting with a live text target.
- Inspected the live System Settings screen-saver pane with CUA. It showed `Custom` selected, `Web Crawler` as the active saver, its Options button, and a rendering preview. Its 10-minute start delay is managed by a configuration profile and disabled in Settings.
- Native options probe tested 11 controls, defaults, Restore Defaults, Cancel, Save, live FPS changes, scroll pace persistence and preference restoration.
- Fixed `tests/validate-extension.sh` to use `grep` instead of the unavailable `rg` binary; full `scripts/test.sh` passes end to end again.
- Rebuilt and reinstalled the bundle with tint, human scrolling and the scroll pace option; `scripts/test.sh` passes with 11 controls probed.
- Installed bundle validation exited 0. Install and uninstall were exercised; latest install reports existing verified bundle.
- Re-ran user-level lifecycle: uninstall succeeded with elevated sandbox access; install succeeded; second install reported `Already installed`; installed bundle validation passed. Default build installs `.saver` only.
- System Settings inspection on macOS 26.7.3 now confirms Web Crawler is visible and selected under Wallpaper → Screen Saver → Custom. The native Options sheet and preview load. (An earlier inspection reported absent before the user selected it.) The configured 10-minute start delay is profile-managed.
- Inspected public Apple ScreenSaver docs and Tahoe extension research. Apple still documents `.saver` + `ScreenSaverView`; the optional Tahoe path uses an unpublished `com.apple.screensaver` app-extension API. Its adapter source is included, but the signed carrier `.app` is omitted from the default build because no identity is available to embed the sandbox entitlement.

## Verification

- Environment: macOS 26.7.3 (25G342), arm64 Apple M5 Pro, SDK 27 through Command Line Tools. No full Xcode. `CGGetOnlineDisplayList` returned zero online displays.
- `scripts/build.sh`: pass; builds the standalone `.saver` with Command Line Tools. It skips the Tahoe carrier without a signing identity and explicitly reports that Xcode is not used.
- `scripts/test.sh`: latest run passed with tint, scroll pacer and scroll pace features. Two deterministic 30-minute simulations with three spiders and two resize events each; the suite now also proves target colors, spider tint format/expiry, scroll pacer completion with re-reads, pace ordering and seed determinism. Tests validate all 14 excerpts, article URLs/revision metadata, sentence order and a 27-document content pool.
- Tahoe extension contract and Swift type-check: pass. Isolated `ScreenSaverDefaults` domain test round-tripped spider count and FPS. Extension controller could not be instantiated by an ordinary probe: ViewBridge raised `currentAppIsViewService` because only the system view-service host may create it.
- Native lifecycle test: pass. Three preview start/stop cycles; latest 300-second run drew 8,921 frames at 29.79 FPS average, 6.9 ms mean render work, 194.8 MiB peak RSS, with no JavaScript exceptions logged after the `Crawler.effects` palette fix. The scroll pacer visibly progressed deep into the article across the run. Screenshot: `dist/spider-features-preview.png`.
- Native configuration test: pass. Eleven controls and defaults/save/cancel/reset/live FPS/preference restoration tested offscreen, including the new Page scroll speed control.
- Native render: pass offscreen at 2x into 2880 x 1800 bitmap. Screenshot inspected; generated technical documents and spider at a live attachment target visible.
- Thirty-minute native renderer soak: pass offscreen. 53,991 frames, 29.99 FPS average, final-minute draw work 10.699 ms mean / 36.855 ms peak, 600.026 seconds CPU, 101.2 MiB final RSS / 131.8 MiB peak. Three preview lifecycle cycles completed. Screenshot: `dist/native-followup-soak.png`.
- `scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"`: pass.
- Updated `scripts/build.sh`: pass; generated and validated `dist/Web Crawler.saver` with Wikipedia content bundled.
- Updated `scripts/install.sh`: pass after user-level install; installed bundle validates and its Wikipedia data matches source.
- Latest native lifecycle probe: 150 frames at 29.99 FPS, 9.888 ms mean and 22.057 ms peak render work, 95.7 MiB peak RSS.
- System Settings native preview evidence: Web Crawler shown selected in Custom mode, with a live thumbnail and its native options sheet. Offscreen Retina screenshot with Wikipedia excerpts: `dist/wikipedia-native-preview.png`; latest native run rendered 150 frames at 29.99 FPS, 11.733 ms mean and 12.730 ms peak render work, 95.8 MiB peak RSS.
- `scripts/test.sh --browser`: engine and native checks passed, but optional Chrome DevTools test failed because Chrome did not start its debugger. Direct headless Chrome launch exited 134. Browser rendering and screenshot capture of this change remain unverified.
- `scripts/install.sh`: clean install and repeat install pass. It reports that the optional Tahoe extension is absent when the build has no signing identity.
- `scripts/uninstall.sh`: removed the verified user-level `.saver`. The sandbox denied this path until the authorized operation ran with elevated filesystem access; no sudo was used.
- Final audit: `security find-identity -v -p codesigning` still returns `0 valid identities found`. `system_profiler SPDisplaysDataType` lists the M5 Pro GPU but no display. Build and installed `.saver` both pass validation.
- Reference fidelity: inspected live original and local native screenshot. Mechanical wireframe spider remains readable over a structured two-column technical document.
- Network independence: bundled resources are local; runtime has no CDN or server requirement. Offline host operation is designed but not tested inside macOS saver host.
- Wikipedia excerpts were fetched through Wikimedia's REST summary endpoint and bundled. Article attribution and revision details are in `WIKIPEDIA_CONTENT_LICENSE.md`; no Wikipedia request occurs at runtime.

## Remaining and blockers

- Full-screen `ScreenSaverEngine` activation, dismissal/authentication remain
  unverified (launcher exits 137 in the sandbox). The real-host `HostApp` harness
  verified rendering, scrolling, transitions and Retina in a windowed app; what
  remains is the system screensaver host itself (password screen, idle activation).
- The optional Tahoe app-extension adapter still requires a signing identity;
  PlugInKit registration returns `Connection invalid` in the sandbox.
- White-flash avoidance relies on the dark `underPageBackgroundColor` plus the
  0.6 s alpha fade-in; no flash was observed in any transition snapshot, but
  frame-by-frame confirmation on a physical display is not possible here.
- A few images per large page were skipped when Wikimedia returned HTTP 429 during
  download; the renderer handles missing images safely (alt text/fallback). Re-run
  `node scripts/save-wikipedia.js <Title>` later to fill gaps.
- Other macOS versions, external displays and sleep/wake are unavailable here.

## Next action

- Trigger the full-screen saver once on a real display (System Settings →
  Wallpaper → Screen Saver → Custom → Web Crawler → Preview) as the final manual
  confirmation; everything short of that is verified.
- If a valid Apple Development identity becomes available, build and validate the
  Tahoe carrier app.

## 2026-11-30 — leg fidelity refinement (complete)

- Legs moved toward `references/user-mockup.jpg`: hips now sit on the compact
  silhouette edges with a widened fore/aft fan (same coordinates for IK and
  drawing), per-socket reach, tapered 1.15×/0.8× two-stroke legs, small round
  silver knee rings (diamond removed), body-edge hip dots and endpoint
  contact dots; decorative rare-cyan knee accent removed. Exactly 8 legs ×
  2 segments + 1 knee each, engine-asserted.
- Determinism baseline moved by the geometry: tears 590 / threads 1033 /
  revisions 112 (from 566/989/104). Full suite green; build/install/validate
  pass; installed files byte-identical.
- Evidence: `dist/hex-update/legs/` — before/after neutral (staged browser +
  unhooked native close-up), gait sequence with logged velocity (steady
  67.7 px/s, 1–4 legs stepping, low rescue rate). Aesthetic match is the
  user's subjective review; full-screen activation still unverified
  (sandbox 137).

## 2026-11-29 — Connected Hex update (complete)

- Body replaced with connected square thorax + hexagonal abdomen (exact SPEC
  vertices, one shared seam, recentred silhouette), single-stroke legs with
  tiny knee marks, shared transforms for body/shadow/effects. Effects rebuilt
  from primitives (dots/segments/arcs/outline hexagons) with staged
  choreography and per-state motifs; budgets 48 tuples / 192 vertices per
  spider, instrumented and asserted. Intake train follows the consuming leg
  from the consumed word.
- Fixed: `setExternalTargets` no longer revokes earned states (explicit
  `resetExternalPage` is the only page-change clear); overlay
  `resolveWordRect` now returns the picked word text (word selection had
  never worked in the browser); weighted foot ripples hooked to plant events
  with cooldown and document anchoring.
- Tests: seam coincidence, polygon/leg counts, budget + no-accumulation
  sweep (3 spiders × 40 s), tiny preview, decay/restoration, speed-extreme
  probes (1.6×/0.55×), plus all prior blocks; `scripts/test.sh` green;
  baseline unchanged (tears 566 / threads 989 / revisions 104).
- Evidence: `dist/hex-update/` — neutral, four states (two via real
  DOM-word extraction), bright/dark, tiny preview, offspring, three spiders,
  timestamped gait frames with logged velocity, unhooked native frames,
  before/after references. Metrics: fps 21.64 / mean 20.04 ms / cpu 2.48 s /
  rss 232.6 MiB (bundled suite); native windowed 1426 frames, HostApp cpu
  3.9–5.7 %, rss ≈ 100 MiB; WebKit subprocess cost not separable (marked).
  Full-screen activation still unverified (sandbox 137).

## 2026-11-29 — metabolism readability refinement (complete)

- Visuals upgraded after review: interior tint on body fills, brighter/
  wider seam strokes, per-state motifs (energized cyan flow dash, weighted
  amber chord + settle, focused sequential knee illumination, pigmented
  magenta/ochre migration), intake routed along the consuming leg and
  lengthened to 0.7 s with a 0.35 s thorax flash. Outer silhouette stays
  neutral; sampled color restored at expiry; ≤ 6 new paths (measured +4).
- Fixed: scroll rebuilds no longer fast-fade an earned state (id-set
  comparison; retain-on-scroll / fade-on-new-page tests added); shadow
  pre-pass carries body offsets (no detachment); tear passes the consuming
  anchorLeg.
- Evidence: full extract→intake→pulse→full→fade→neutral sequences for all
  four states via real `scene.tear` on visible DOM words
  (`dist/meta3-*.png` + crops, staged and labeled), bright-content shots,
  full compositions, timestamped walk frames with logged velocity
  (energized ≈ 1.25×, weighted ≈ 0.76× neutral), unhooked native frames
  `dist/native2-0..5.png` (no natural consumption in the short run —
  reported). Measurements: fps 24.36 / mean frame 15.12 ms / cpu 2.31 s /
  rss 230.5 MiB (bundled suite); native run 1370 frames, HostApp cpu
  3.0–5.2 %, rss 98–117 MiB, WebKit cost not separable (marked missing).
  Installed bundle verified identical to source. Baseline unchanged:
  tears 566 / threads 989 / revisions 104. Full-screen activation still
  unverified (sandbox 137).

## 2026-11-29 — word metabolism pass (complete)

- Word-consumption movement states: energized ×1.25 (cyan), weighted ×0.78
  (amber), focused ×1.10 (green), pigmented ×1.00 (magenta/ochre). Grant
  only on successful exact-word tear after fragment commit, once per
  extraction identity; no fallback-chunk scanning; whole-word matching with
  explicit plural aliases. One state per spider, smooth replacement, no
  refresh, 3 s refractory, 0.8 s ramp in / 1.5 s out. WALK multiplier before
  velocity smoothing; step timing scales (0.5–2 clamp); weighted posture
  render-only ≤ 0.03·unit; intake pulse foot→thorax; seam accents at
  0.8 Hz; ≤ 6 new paths/spider (measured +2).
- Fixed during verification: fastFade used the original duration instead of
  the lowered expiry — page replacement could leave a stale state; now
  expiry-based and covered by tests.
- Tests: engine.cjs metabolism block (matching, contact-only, grant rules,
  dedup, replacement/no-refresh/refractory, expiry/restoration, second
  spider + offspring, cleanup fast-fade, mixed-dt forced-WALK probes with
  distance ratios 1.25/0.78/1.0 vs base, render smoke ≤ 6 paths finite);
  `scripts/test.sh` green; build/install/validate pass; installed bundle
  carries the dictionary (`metabolism` in config.js, 5 refs in spider.js).
  Baseline unchanged: tears 566 / threads 989 / revisions 104.
- Performance: matched 5 s rAF counts 100.2 vs 100.2 fps (display-capped,
  windowed); bundled-host run fps 20.93 / cpu 2.6 s / rss 261.5 MiB.
- Evidence: `dist/meta-energy-0/1/fade/3.png`, `meta-weighted-0.png`,
  `meta-pigmented-0/1.png` (+bright-chart variants, staged browser
  fixtures), `dist/metarun-0..5.png` (unhooked native production frames).
  Focused state not photographed; intake pulse not photographed (covered
  by render check). Full-screen activation still unverified (sandbox 137).

## 2026-11-29 — contact shadows + special-word reactions pass (complete)

- Shadow: translucent articulated silhouette (solve pre-pass, leg polylines +
  body silhouettes, offset down-right, lift-aware, alpha ≈ 0.22–0.24, capped
  in tiny previews). Special words: editable dictionary (4 categories), whole-
  word matching with plural acceptance, contact-only trigger, ≤ 3 reactions /
  ≥ 1.5 s spacing / ≥ 20 s word cooldown, DOM-Range word-rect refinement,
  four localized styles + knee accent pulse, full invalidation/cleanup.
- Fixed during review: plural-only mentions ("networks") never reacted —
  length-guarded regular-plural acceptance added after live observation.
- Tests: engine.cjs reaction block (seed 101) + render smoke fixture
  (finite paths, 11 shadow paths/spider); `scripts/test.sh` green; build/
  install/validate pass. Baseline now tears 566 / threads 989 / revisions 104.
- Evidence: `dist/shadow-bright.png` (+crop, browser fixture), native dark
  frames `dist/nativeshadow-*.png`, native magenta reaction
  `dist/imgfx-probe-word-0/1/2.png`, browser green reaction
  `dist/word-green-0/1/2.png`. Cyan/amber styles verified by render check
  only (not photographed). Full-screen saver activation still unverified.

## 2026-11-29 — motion pass (complete)

- Leg roles (front feeler anchor, turn-before-reach, distinct footholds,
  render-only weight shift, rescue cap), exact-word pull with DOM-Range
  selection + bounded shared scroll hold (lead priority, cooldown, release on
  abort/page change), color bead traveling from image edge to a knee with
  joint tint. Fragment motion restrained (scale ~1, ~1 s fade, short drift).
- Fixed during review: test compared relative strand offset against absolute
  bounds; second-spider hold semantics verified (deny + bounded lead
  extension).
- Tests: engine.cjs motion block (seeds 97/99/83) + prior suites;
  `scripts/test.sh` green; build/install/validate pass. Baseline now
  tears 579 / threads 1024 / revisions 111.
- Evidence: `dist/pullrun-0..23.png` (+ hold timeline), `dist/pull-0/1.png`,
  `dist/imgfx-probe-bead-0/1/2.png` (ink #ad9c8b), transition
  Ancient Egypt → The Starry Night. Full-screen saver activation still
  unverified (sandbox); normal-timing bead not captured (recorded in RESULTS).

## 2026-11-29 — image surface interactions pass (complete)

- Image grip marks (≤ 3, 0.8–1.2 s, cached-color ink, scroll-anchored) and
  rare silk sampling (chance 0.3, cooldown 18 s, ≤ 2 strands, boundary anchor,
  one tiny color mark, extend→hold→retract ≤ 1.6 s). No pixel readback, no
  network, images untouched. Fixed during review: strand anchor collapsed to
  zero length when the spider stood on the image (now nearest boundary point).
- Tests: engine.cjs image-effect block (detection, bounds, cooldown, cleanup,
  recovery, no-tear); `scripts/test.sh` green; build/install/validate pass.
- Evidence: `dist/imgfx-grip-zoom.png`, `dist/imgfx-strand-zoom.png`,
  `dist/imgfx-strand1-zoom.png`, `dist/native-strand-crop.png` +
  `dist/imgfx-probe-*.png` / `dist/native-imgfx-*.png`; transition
  Ancient Egypt → DNA. New `tests/ImageFXProbe.swift` detection-snapshot
  harness. Full-screen saver activation still unverified (sandbox).

## 2026-11-29 — spider art & animation refinement pass (complete)

- Implemented `docs/design/spider-refinement/BRIEF.md`: tapered outlined leg
  struts + hinges + claws, faceted thorax/waist/tapered abdomen, selective
  accents; staggered alternating gait, document-anchored planted feet with
  scroll glue (`scene.noteScroll`), rescue steps for over-stretched feet
  (fixed 1.47× IK-reach defect), render-only lean/dip, staged inspection and
  extraction, egg anticipation/scale-in. No new assets; native fallback shares
  the path tuples.
- Tests: `tests/engine.cjs` extended (IK reach, planted-foot stability, scroll
  glue, jump ignore, stagger, lean/dip bounds, mixed deltas, 2 extra
  viewports); `scripts/test.sh` green (twice); built/installed/validated.
- Evidence: native captures `dist/final-text-1.png`, `dist/final-egg-1..5.png`,
  `dist/refine-egg-0/3.png`; browser motion sequence `dist/extract-*.png`,
  `dist/fragment-*.png`; 90 s measured run vs baseline in
  `docs/design/spider-refinement/RESULTS.md`; `HANDOFF.md` and
  `docs/test-matrix.md` updated. Full-screen saver activation still unverified
  (sandbox).

## 2026-11-29 — egg/hatch lifecycle pass (complete)

- Exploration metering (`scene.exploration`), egg state machine (layIntent →
  LAYING → incubation → hatch), offspring growth 0.3→1, `count` pref is now the
  population cap, egg wireframe in renderer. Knobs: `reproduction`,
  `eggThreshold` 12, `eggCooldown` 45 s, `incubation` 14 s; test hook
  `WEB_CRAWLER_TEST_LIFECYCLE=1`. Page change discards eggs (`pageSerial`);
  scrolled-off anchors freeze incubation.
- Egg survival fix: eggs track their anchor object + page serial, not viewport
  validity; the original `valid()` check killed eggs whose anchor cooled down.
- Tests: `node tests/engine.cjs` lifecycle block (seed 31), full
  `scripts/test.sh` green, options probe updated for "Maximum spiders".
- Evidence: `dist/egg-burst-1..3.png`, `dist/spider-pair-2.png`,
  `dist/lifecycle-egg.png`, `dist/lifecycle-two-spiders.png`; native HostApp
  diagnostics `layOk:1 → spiders:2`. Details in `HANDOFF.md`.
