# Web Crawler — Handoff

Updated: 2026-12-02 (Drive archive packaged; public release remains blocked on
signing, notarization, content attribution and license decisions)

## Drive package (2026-12-02)

- Archive: `dist/Web Crawler - Drive Package.zip` (129 MB). It contains the
  276 MB ad hoc-signed `.saver`, installation instructions, and license notices.
- Verified archive integrity with `unzip -t`, extracted it, ran bundle
  validation, and confirmed all 29 pages plus 4,935 local assets match.
- Package is for trusted local testing. It is not notarized. The extra 29-page
  local library lacks a complete per-image attribution manifest; project code
  remains all rights reserved. See `docs/DISTRIBUTION.md` before public sharing.
- `Screen Saver` install was not verified in this sandbox; it cannot write to
  `~/Library/Screen Savers/`.

## Egg visibility diagnosis (2026-12-01)

- `ScreenSaverDefaults(forModuleWithName:)` reads the ByHost preference domain.
  Current effective setting is `count = 1`; `defaults read` showed `count = 2`
  in the ordinary domain, which the saver does not use.
- `scene.canLayEgg()` and `scene.layEgg()` both reject laying when active spider
  count reaches the configured maximum. With the effective cap of 1, no egg can
  appear. Eggs require **Spider eggs: Enabled** and **Maximum spiders: 2 or 3**.
- Playback records last written 2026-11-30 also show `cap:1`, `layAttempts:0`,
  and `eggs:0`. No fresh native-host run has verified egg visibility after a
  ByHost setting change.
- To configure: use the saver’s options sheet, set **Maximum spiders** to 2 or
  3 and **Spider eggs** to Enabled, then stop and restart the preview or saver.
  For a preference check, use `defaults -currentHost read
  local.finnguyen.web-crawler`; for a test override, use
  `defaults -currentHost write local.finnguyen.web-crawler count -int 2`.
- No code or preference value was changed during this diagnosis.

## Latest effect, image and motion pass (2026-11-30)

- Installed bundle: `~/Library/Screen Savers/Web Crawler.saver`.
- Word reactions last longer and use thicker outlines. Metabolism colors tint
  the connected body more strongly and add moving geometric orbits. Silk,
  shadows, extraction fragments and eggs have stronger visual marks.
- Image contact now adds a sampled-color wash, moving scanline, thick frame,
  corner reticle and silk connection. The active image treatment lasts about
  two seconds; image content is not removed or distorted.
- Body turns use damped angular response, leg steps use smoother quintic
  interpolation, and body velocity/lean settle more gradually.
- The project was rebuilt and installed after these changes. No new live
  visual review was performed for this pass. User reported normal screensaver
  operation; dismissal and authentication were not rechecked.
- Native configuration has 16 settings. Added controls enable word effects,
  choose their frequency, and enable or disable egg reproduction. Prior test
  coverage exercised the earlier 13-setting panel; these controls were not
  re-probed after the change.

Older status notes below record their original checks and may be superseded by
this latest user report.

## Wikipedia Vector shell fidelity fix (2026-11-30)

- Root cause: archived Wikipedia HTML starts with `client-nojs`. The offline
  Content Security Policy blocks Wikipedia's bootstrap script, which normally
  changes that root class. Vector CSS then hides the Appearance rail. An older
  probe screenshot also captured the page at `scrollY=3411`, after the masthead
  had scrolled offscreen; it was not evidence that the saved shell was missing.
- `LibrarySchemeHandler.harden` now changes `client-nojs` to `client-js` only
  inside the opening `<html>` tag. Page scripts remain blocked. A regression
  check covers this behavior in `tests/LibraryMimeProbe.swift`.
- Fresh `dist/wikipedia-layout-compare.png` capture at 1920×1080 shows the
  Wikipedia masthead, Contents rail, article, infobox media and Appearance
  rail. The page uses bundled assets and the spider overlay.
- Rebuilt and installed at `~/Library/Screen Savers/Web Crawler.saver`.
  Source and installed executable SHA-256 hashes match. `scripts/test.sh`
  passed: offline library, IK/scene simulations, preferences, WebKit page
  playback, extraction, and native preview lifecycle/performance probe.
- Actual System Settings host remains unverified. System Settings lists Web
  Crawler as selected, but its preview area is black and a configuration
  profile disables **Start Screen Saver…**. Do not claim full-screen host
  rendering, dismissal or authentication passed.

## Wikipedia-only playback guarantee (2026-11-30)

- Saver and Tahoe extension now use only bundled, complete Wikipedia HTML via
  `ArticlePlayer` / WKWebView. Generated-document and native reflow fallbacks
  are not linked into either saver executable. Missing pages or repeated WebKit
  failure leave the screen dark and trigger bounded retry; no substitute text.
- Build snapshots only HTML with a saved `wikipedia.org/wiki/` source marker,
  plus each page's companion `_files` directory. This excluded `tiny.html`, a
  title-only test fixture that was not a real saved Wikipedia page.
- Latest installed bundle: `~/Library/Screen Savers/Web Crawler.saver`; 29 full
  Wikipedia pages and 4,935 local assets. Bundle validation, byte matching,
  asset counts, bundle-only source probe and Tahoe extension type-check passed.
- Full-screen ScreenSaverEngine visual check remains unverified in this
  environment. Do not claim live host rendering was visually rechecked.

## What this project is

A native macOS screensaver (`.saver`, macOS 14+) that plays **authentic offline
Wikipedia pages** — original Chrome "Webpage, Complete" saves rendered by a
browser-grade WKWebView in Wikipedia's **official Vector 2022 dark mode** — with
the project's procedural eight-legged spider crawling over the real page DOM
(IK, gait, image scan frames, silk, text extraction, word metabolism and eggs).

## Leg fidelity refinement (this pass)

Implements `docs/design/hex-update/SPEC.md` §14 / `LEG-REVIEW.md`; evidence in
`docs/design/hex-update/RESULTS.md` (top section) and `dist/hex-update/legs/`.

- **Geometry** (`spider.js` `geometry()` — same coordinates for IK and
  drawing): hips moved onto the compact silhouette edges (forward
  `[0.15, 0.05, -0.075, -0.21]·unit`, lateral `±[0.10, 0.10, 0.15, 0.12]·unit`,
  all inside the square/hex outline), rest fan `[0.42, 1.05, 1.98, 2.62]·side`
  rad, per-socket reach `[0.95, 0.87, 0.87, 0.95]·unit`. The widened fan plus
  the hip→rest slack (≈ 0.7 unit vs 1.12 reach) gives the mockup's zig-zag
  knee arches; IK bend direction, reach clamps, support groups, planted feet,
  contact targeting and edge recovery unchanged.
- **Rendering**: upper stroke 1.15×weight / lower 0.8×weight (tapered), knee
  marker now a small round silver ring (8-point circle) instead of a filled
  diamond, decorative rare-cyan knee removed, new body-edge hip dot and a
  simple endpoint/contact dot per foot. Still exactly two straight segments
  and one knee per leg; body, effects and metabolism untouched.
- **Checks**: engine asserts 16 leg strokes, 8 knee rings, 8 hip dots, 8
  foot dots, seam coincidence, all prior invariants; determinism baseline
  moved to tears 590 / threads 1033 / revisions 112 (geometry-driven).
  Live gait clean (steady vx, 1–4 legs stepping, low rescue rate). Full
  suite green; build/install/validate pass; installed files identical.
- **Evidence**: `dist/hex-update/legs/` — before (old plain strokes) vs
  after (staged browser neutral + unhooked native close-up) at matched
  scale, short gait sequence with logs. Aesthetic match remains the user's
  subjective review; full-screen activation still unverified (sandbox 137).

## Connected Hex update (previous pass)

Implements `docs/design/hex-update/SPEC.md`; full evidence in
`docs/design/hex-update/RESULTS.md`.

- **Body**: one shared local definition (square thorax + hexagonal abdomen,
  exact SPEC §3 vertices, entire edge shared) drives fills, outlines, shadow
  and effects; recentred on the silhouette centroid before heading rotation;
  q = 0.1·unit (width ≈ 21 % / length ≈ 29 % of neutral span). Seam drawn
  once. Dark flat interiors, thin silver outlines, optional low-alpha state
  tint. Legs: 8 × two single strokes + tiny knee mark; struts/claws/wires
  removed; hips unchanged and inside the silhouette (drawn hips are IK hips).
- **Effects**: analytic-phase primitives (dots, segments, polyline arcs,
  small outline hexagons) with staggered buildup, sustained motifs per state
  (energized perimeter dashes + twin rear arcs with moving dots; weighted
  broken descending arcs, ≤ 3 descending hexagons, plant-event foot ripples
  anchored to document coordinates with 0.9 s cooldown; focused intake-route
  network + sequential perimeter/joint markers; pigmented twin hexagon
  streams + color migration), and the 1.5 s decay. Intake = 0.7 s, 4-dot
  train from the consumed word along the actual feeding leg
  (`tear` now records the word origin + anchor leg).
- **Budgets**: 48 effect tuples / 192 vertices per spider (six-path cap
  superseded), instrumented as `scene.lastFx`; measured 20/72 worst case,
  three-spider 40 s sweep within budgets with no accumulation. Tuple schema
  unchanged for the native fallback.
- **Lifecycle fixes**: target updates (`setExternalTargets`) no longer clear
  earned states — only `resetExternalPage` (the explicit page-change signal
  used by both overlay and native loader) fast-fades; scroll rebuilds
  retain. Fixed a latent overlay bug where word selection never stuck
  (`resolveWordRect` returned `text: null`), so exact-word grants now work
  end-to-end in the browser.
- **Verification**: engine checks for exact seam coincidence (2 shared
  vertices), 2 polygons/16 leg strokes/8 knees, budgets + no accumulation
  over 3 spiders × 40 s, tiny preview, decay/restoration, and all prior
  semantic/motion blocks (incl. speed extremes 1.6×/0.55×). `scripts/test.sh`
  green. Evidence in `dist/hex-update/` (neutral, four states, two real
  extraction sequences, bright/dark, preview, offspring, three spiders,
  gait frames with logged velocity, unhooked native frames).
- **Metrics**: bundled suite fps 21.64 / mean 20.04 ms / cpu 2.48 s /
  rss 232.6 MiB; native windowed run 1426 frames, HostApp cpu 3.9–5.7 %,
  rss ≈ 100 MiB; WebKit subprocess metrics not separable (marked missing).
  Installed bundle byte-identical to source. Full-screen activation remains
  unverified (sandbox exits 137).

## Metabolism readability refinement (previous pass)

Implements the approved refinement of the word-metabolism visuals; full
evidence in `docs/design/spider-refinement/RESULTS.md` (top section).

- **Grant rules unchanged**: consumption-only via `scene.tear` after fragment
  commit, once per extraction identity, no fallback scanning; approved
  multipliers/durations/cooldowns/lifecycle untouched.
- **Visuals**: translucent interior tint on abdomen/waist/thorax fills
  (state ink; pigmented migrates magenta→ochre), seam/wing strokes widened
  to 1.05× weight and brightened (0.55–1.0 α, 0.8 Hz pulse), neutral outer
  silhouette kept, image-sampled color restored at expiry. Motifs distinct:
  energized = cyan flow dash abdomen→thorax; weighted = amber lower-abdomen
  chord + lower-body emphasis + ≤ 0.03·unit settle; focused = sequential
  proximal-knee illumination on existing hinge paths; pigmented = color
  migration. ≤ 6 new paths/spider (measured +4); finite coordinates.
- **Choreography**: intake routed along the consuming leg (foot→knee→hip→
  thorax), lengthened to 0.7 s, thorax flash ~0.35 s on completion, then
  sustained pattern, then the existing 1.5 s fade.
- **Fixes found during the pass**: (1) every scroll rebuild fast-faded an
  earned state — `setExternalTargets` now compares the target id-set and
  only a real page change fades (retain-on-scroll + fade-on-new-page tests
  added); (2) shadow pre-pass now carries the same body offsets as the
  drawn body (no detachment during dips/weighted settle); (3) `tear` passes
  the consuming `anchorLeg` for the intake route.
- **Evidence**: complete consumption→buff→fade→neutral sequences for all
  four states from real DOM words ("energy", "gravity", "Networks,", "art")
  through real `scene.tear` grants — `dist/meta3-{en,wgt,foc,pig}-0..5.png`
  (+crops, staged, phases labeled); bright-content energized/weighted
  `dist/meta3-en-bright.png`, `meta3-wgt-bright.png`; full compositions;
  timestamped walk frames with logged positions/velocity
  (`meta3-motion-*`, energized ≈ 1.25× and weighted ≈ 0.76× neutral speed);
  unhooked native production frames `dist/native2-0..5.png` (no natural
  consumption in the short run — reported honestly).
- **Measurements**: `scripts/test.sh` 147 frames/6.0 s, fps 24.36, mean
  frame 15.12 ms, cpu 2.31 s, rss 230.5 MiB; native windowed run 1370
  frames (~29 fps last interval), HostApp cpu 3.0–5.2 %, rss 98–117 MiB;
  WebKit cost not separable in `ps` (in-process WKWebView) — marked
  missing. Baseline unchanged: tears 566 / threads 989 / revisions 104.
  Installed bundle verified byte-identical to source for all four changed
  engine files.

## Word metabolism (previous pass)

Implements `docs/design/spider-refinement/WORD-METABOLISM.md`; full evidence in
`docs/design/spider-refinement/RESULTS.md` (top section). Receipt of the brief
was acknowledged here before implementation started.

- **Grant rules**: touch keeps the short contact reaction; only a successful
  `scene.tear` of the exact selected word grants a state, after the fragment
  commits, once per extraction identity, never from a fallback chunk, and
  never from RECOVER alone (tear's invalid-target/full-pool guards reject
  first).
- **States** (editable `Crawler.metabolism` in `config.js`): energized ×1.25
  8 s cyan; weighted ×0.78 8 s amber; focused ×1.10 7 s green; pigmented ×1.00
  9 s magenta/ochre. Whole-word punctuation-normalized matching with explicit
  plural aliases in the lists; "artificial"/"massive" never match. One state
  per spider; different word replaces from the current multiplier; same word
  never refreshes; 3 s refractory after expiry; 0.8 s entry ramp + 1.5 s
  return inside the duration.
- **Motion**: multiplier inside the existing WALK speed formula before
  velocity smoothing; step timing scales with it (clamped 0.5–2); all other
  clocks untouched; weighted posture render-only ≤ `0.03·unit`.
- **Visuals**: intake pulse foot→thorax (~0.5 s), state-ink seam accents with
  a 0.8 Hz pulse, neutral silhouette, image-sampled color preserved; ≤ 6 new
  paths/spider (measured +2), shared with the native fallback; no extra
  scheduler, HUD, bloom, strobe, particles, per-frame matching or DOM scans.
- **Lifecycle**: sim time (pause freezes), resize retains, page replacement
  fast-fades to neutral in 0.6 s, offspring neutral, no retained DOM refs.
- Evidence: engine block (matching, contact-only, grant-after-commit, dedup,
  replacement, no-refresh, refractory, expiry/restoration, independence,
  offspring, cleanup, mixed-dt walk probes with logged multipliers and
  distance ratios, render smoke ≤ 6 paths), `scripts/test.sh` green; browser
  staged captures `dist/meta-energy-*.png`, `meta-weighted-*.png`,
  `meta-pigmented-*.png` (+bright-chart variants); ordinary unhooked native
  frames `dist/metarun-0..5.png`. Matched 5 s rAF counts: 100.2 vs 100.2 fps
  (display-capped). Baseline unchanged: tears 566 / threads 989 / revisions 104.

## Contact shadows & special-word reactions (previous pass)

Implements `docs/design/spider-refinement/SHADOW-WORDS.md`; full evidence in
`docs/design/spider-refinement/RESULTS.md` (top section). Receipt of the brief
was acknowledged here before implementation started.

- **Shadow**: translucent black silhouette derived from the actual articulated
  body/legs (shared solve pre-pass), offset down-right ≈ `unit·0.045`
  (clamped 2–10 px), alpha ≈ 0.22–0.24, lifted joints separate slightly,
  planted feet stay close. Bounded path tuples shared with the native
  fallback; no blur/plate/filter/second scheduler.
- **Special words**: editable `Crawler.specialWords` dictionary (science/AI/
  engineering/art → cyan arcs, green nodes, amber strokes, magenta stroke).
  Whole-word case-insensitive match after punctuation stripping (regular
  plurals accepted; "art" in "artificial" never matches). Trigger only on a
  new planted-foot contact intersecting the word/target rect (±3 px). Caps:
  ≤ 3 reactions, ≥ 1.5 s global spacing, ≥ 20 s per word-instance cooldown.
  Word-attached geometry refined to the exact DOM-Range word rect by the
  overlay (event-gated); one accent pulse toward the contacting knee tints
  that hinge briefly. Life 0.6–1.1 s, then everything fades; page change,
  target removal, resize and stop clear reactions, cooldowns and caches.
- Evidence: engine block (seeds 101 + render fixture 55: matching, contact-
  only, cooldown/caps, invalidation, finite shadow/reaction paths, 11 shadow
  paths per spider), `scripts/test.sh` green; native magenta "art" reaction
  sequence `dist/imgfx-probe-word-0/1/2.png`, browser green "spin networks"
  node sequence `dist/word-green-0/1/2.png`; shadow on bright chart
  `dist/shadow-bright.png` (browser fixture) and faint-on-dark native frames
  `dist/nativeshadow-*.png`. Determinism baseline now tears 566 /
  threads 989 / revisions 104.

## Motion pass (previous pass)

Implements `docs/design/spider-refinement/MOTION-PASS.md`; full evidence in
`docs/design/spider-refinement/RESULTS.md` (top section).

- **Leg roles**: front foot probes the target (socket-scored anchor), the
  spider turns before reaching (INSPECT gated on heading), one foothold per
  target per support-group step, rear legs brace via a render-only weight
  shift toward the planted-foot centroid (≤ 0.05·unit), routine rescue steps
  capped at 2 per frame.
- **Word pull**: the overlay resolves one exact visible word per contact via
  DOM Range (single-rect only, wrapped rejected), cached per target and
  invalidated by page change/rebuild; `scene.tear` releases exactly that word
  at its own rect and rendered font size (scale ~1, slight rotation, short
  drift, ~1 s fade); the torn highlight outlines only the word. Legacy
  fallback keeps deterministic glyph-layout slicing.
- **Scroll choreography**: bounded scroll hold (0.2–1.2 s) requested on
  extraction, pacer paused without backlog, lead-priority + 5 s cooldown,
  release on abort/page change; smooth resume.
- **Color bead**: one bead per sample strand travels from the image edge
  along the live strand to the nearest knee, tints that joint 0.5 s, then the
  strand retracts; neutral images fall back to `#7fc4c9`; grip marks remain
  distinct static diamonds.

Evidence: engine checks (seeds 97/99/83) for the exact-word pipeline, hold
sharing/cooldown/release, front-foot anchor, bead joint/boundary anchor;
native normal-timing burst `dist/pullrun-*.png` with scroll-hold timeline and
`dist/pullrun-4.png`; browser word-lift close-ups `dist/pull-0/1.png`; bead
tripod `dist/imgfx-probe-bead-0/1/2.png` (ink `#ad9c8b` logged); transition
`Ancient Egypt → The Starry Night`; `scripts/test.sh` green. Engine
determinism baseline now tears 579 / threads 1024 / revisions 111 (motion
paths changed by design). Full-screen ScreenSaverEngine still unverified.

## Image surface interactions (previous pass)

Implements BRIEF.md §"Follow-up: image surface interactions"; full evidence in
`docs/design/spider-refinement/RESULTS.md` (top section).

- **Image grip**: a foot landing on a real image target (`scene.isImage`,
  overlay `img` targets with cached `sampleImage()` color) leaves a tiny
  diamond ring at the foot, anchored to the image rect (follows scroll), ink =
  cached `target.color` over dark casing, ≤ 3 concurrent, 0.8–1.2 s fade.
- **Silk sampling**: rare (chance 0.3, cooldown 18 s + rand 8 s, ≤ 2 strands)
  temporary strand from the spider to the nearest image-rect boundary point;
  one tiny color-mark ring at 24 % along the strand; strand extends, holds,
  retracts within ~1.4 s. No per-frame pixel readback, no DOM queries, no
  canvas taint, no network; images never modified or torn.
- Cleanup: page change (`resetExternalPage`), per-frame expiry/hidden/`byID`
  sweeps and `resize()` all clear grips and strands; text extraction, scroll,
  transitions and egg lifecycle untouched.
- Test hook `WEB_CRAWLER_TEST_IMAGE_FX=1` (chance/cooldown/image-biased
  selection/longer grip life) is env-gated scaffolding for captures.
- New `tests/ImageFXProbe.swift`: real-ArticlePlayer probe that snapshots on
  grip/strand detection.

Evidence: `dist/imgfx-grip-zoom.png` (grip on bright map),
`dist/imgfx-strand-zoom.png` (mark on dark petroglyphs image),
`dist/imgfx-strand1-zoom.png` (strand to dark statue image edge),
`dist/native-strand-crop.png` (strand + mark on bright gold axe image);
engine checks for validity/bounds/cleanup/recovery in `tests/engine.cjs`;
transition `Ancient Egypt → DNA`; `scripts/test.sh` green.

## Spider art & animation refinement (previous pass)

Implements the approved brief in `docs/design/spider-refinement/BRIEF.md`;
full evidence in `docs/design/spider-refinement/RESULTS.md`.

- **Art**: tapered outlined leg struts (hip→knee→foot quads over dark casing),
  small knee hinges, delicate foot claws, compact faceted thorax, narrow waist,
  tapered kite abdomen with seam/cross lines/facets, one rare cyan hinge
  accent, interaction tint reserved for grip sites. No sprites — all
  procedural path tuples shared with the native fallback renderer.
- **Motion**: staggered swing starts within each support group; planted feet
  live in document coordinates and follow scroll via `scene.noteScroll()`
  (overlay + native fallback both feed the delta), re-planting only when
  stretch exceeds `1.02·unit`; over-stretched feet get a tagged single-leg
  rescue step (fixes a real defect where planted feet reached 1.47× IK reach);
  cosmetic lean/dip is render-only; inspection = orient→pause→reach→contact;
  extraction = anchor→taut silk→ramped pull→release→recoil; egg laying gets a
  dip anticipation plus egg scale-in. Adult span stays ≈15–22 % of the shorter
  viewport.
- **Verification**: extended seeded engine checks (IK reachability, planted
  feet bit-stable when idle, exact scroll glue, jump-scroll ignore, stagger
  bound, mixed frame deltas, extra viewports); `scripts/test.sh` green; native
  captures over dense text and bright images; egg + post-hatch evidence at
  cap 2 (`layOk:1 → spiders:2` twice); browser timestamped tension→release
  sequence; planted-foot glue sampled live under scroll; resize keeps a single
  scheduler; 90 s measured run matches the pre-change baseline (host CPU
  ≈2 %, RSS ≈94 MiB, WebKit ≈590 MiB).

## Egg and hatching lifecycle

A restrained, procedural reproduction cycle, all inside the shared engine:

- **Growth and laying** — the lead spider starts at 28% size and grows from
  extracted words. It becomes eligible at full size after six words since its
  last egg, if reproduction is enabled, the cooldown has elapsed (45 s), and
  the population is below the configured maximum. It then reaches a valid text
  target, attaches, spends a visible `LAYING` state (~1.3 s) and anchors the
  egg to that target. The default maximum of one prevents eggs from appearing.
- **Incubation** — the egg follows its anchor target's document coordinates and
  pulsates while maturing (`egg.age`, default `incubation` 8 s). Incubation
  continues when the anchor scrolls off-screen. If the page changes
  (`pageSerial` bump / `resetExternalPage`) the egg is discarded.
- **Hatching** — an offspring spider spawns at the egg's position at 28% size
  and scales to full as it extracts words; it behaves like any other
  spider but never lays.
- **Caps** — one lead spider lays; at most one egg exists; population cap is the
  existing "Maximum spiders" preference (1–3, default 1). Set it to 2 or 3 to
  see eggs and hatchlings. The saver reads the ByHost domain, so use
  `defaults -currentHost` when inspecting or overriding preferences.
- **Rendering** — wireframe shell + seam lines in `engine/renderer.js`, tinted
  by the parent's ink; `reproduction: false` in options disables it all.

Configuration knobs in `config.js` / scene: `reproduction`, `eggThreshold`,
`eggCooldown`, `incubation`. Test hook: env `WEB_CRAWLER_TEST_LIFECYCLE=1`
(slider: threshold 2, cooldown 8 s, incubation 6 s) via
`window.crawlerEggFast` injected by `ArticlePlayer.bootScript()`.
Note: `ScreenSaverDefaults` reads the **ByHost** preferences domain — use
`defaults -currentHost write local.finnguyen.web-crawler <key>` when overriding
for tests; plain `defaults write` does not affect the saver.

## Library rating and current result (this pass's review)

**Rating: 7.5/10** (native WKWebView captures; browser harness 8/10 — same
pipeline plus smoother interactive sampling).

| Dimension | Score | Evidence |
| --- | --- | --- |
| Page density / layout | 9 | Full Vector 2022 articles with images, tables, infoboxes, citations and footer; side-by-side match with live dark Wikipedia (`dist/chrome-hardened-dark.png` vs `chrome-live-dark-baseline.png`) |
| Spider visibility / locomotion | 6 | Clear eight-legged silhouette with tint in native captures, but thin strokes can lose contrast over bright images and dense text (addresses this pass) |
| Extraction / thread effects | 6 | Tears/fragments verified numerically in every run; grip/torn highlight boxes were functional but crude rectangles (addresses this pass) |
| Transitions | 8 | 4-article cycles verified twice via `playback-history.jsonl` (no immediate repeats); white-flash mitigation relies on dark `underPageBackgroundColor` + 0.6 s fade — not disproven frame-by-frame |
| Fidelity to requested look | 8 | Official dark mode forced; the only deviations are Wikipedia's own dark-mode template quirks (e.g., some inline template colors) |

## Refinements implemented from the rating

1. Rounded, softer extraction/grip highlight marks (replaced hard rectangles;
   tuned alpha, `roundedRect` with fallback) — `overlay.js paintMarks`.
2. Extraction fragments now carry a colored glow for legibility over dense text
   (`overlay.js paintFragments`).
3. Stronger dark casing halo under the spider legs (width ×3.4, alpha 0.85) so
   the spider reads over bright images and dense text (`engine/renderer.js`).

Evidence after refinement: `dist/hostapp-refined.png` (spider over the bright
Narmer Palette image), `dist/refined-2.png` (grip mark over dense text),
`dist/refined-3.png` (silk thread to a distant target),
`dist/refined-transition.png` (spider at The Starry Night's footer),
`dist/chrome-starry-night.png`.

## Library (29 articles)

`~/Library/Application Support/Web Crawler/Wikipedia/` — 29 unique saves
(no duplicates), covering the required mix:

- **Science/physics:** Physics, Quantum mechanics, Quantum computing, DNA,
  Evolution, Black hole, Solar System, Photosynthesis
- **AI/computing:** Artificial intelligence, Machine learning, Deep learning,
  Robotics, Semiconductor, Internet, JavaScript, Python (programming language),
  Operating system
- **History/engineering:** Ancient Egypt, Roman Empire, Industrial Revolution,
  Renaissance
- **Art/entertainment:** Impressionism, Vincent van Gogh, The Starry Night,
  Dark (TV series), Star Wars, Game of Thrones, The Beatles, World War II

All saved complete (HTML + `_files` with images/CSS/SVG/fonts, srcset resolved,
`load.php` stylesheets localized) by `node scripts/save-wikipedia.js` using
Wikipedia's official night-mode cookie; every page keeps its original structure
and attribution. Download result: **9/9 new pages succeeded, 0 failed, 0 skipped
assets** in the latest run (earlier 429 skips were resolved by the backoff retry).
`save-wikipedia.js` now also writes the Chrome-style
`saved from url=(00NN)https://…` marker correctly.

## Architecture (unchanged this pass)

| Piece | File |
| --- | --- |
| Library scanner (auto-discovery, shuffle/sequential pools) | `Sources/Library.swift` |
| WKWebView player + `wikiorbit:` scheme handler + in-memory CSP hardening | `Sources/ArticlePlayer.swift` |
| Spider overlay over real DOM | `Resources/web/overlay/overlay.js` |
| Shared engine + scroll pacer | `Resources/web/engine/*`, `Resources/web/config.js` |
| Official Vector 2022 night CSS (GPL-2.0+, attributed) | `Resources/web/overlay/vector-night.css` + `/w/…` icons |
| Article downloader | `scripts/save-wikipedia.js` |
| Dev verification server | `scripts/dev-serve.js` |
| Real-host harness (windowed app, `open`-launched) | `tests/HostApp.swift` |
| Screen saver lifecycle / options | `Sources/ScreenSaverView.swift`, `Sources/Preferences.swift`, `Sources/ConfigurationView.swift` |

Playback frames are driven by `ScreenSaverView.animateOneFrame` (host timer);
rAF remains the browser path. The player writes
`playback-diagnostics.json` / `playback-history.jsonl` breadcrumbs.

## Security model (unchanged)

CSP `default-src 'none'` injected in memory (scripts/network/forms/popups
blocked, verified: page scripts never execute, 0 bytes to wikipedia.org);
scheme handler confined to library + bundled resources with traversal blocked;
originals never modified; offline-only playback.

## Exact checks performed this pass (art & animation refinement)

1. `node tests/engine.cjs` — extended seeded suite: prior lifecycle/caps/
   cleanup coverage plus new IK-reachability, planted-foot stability, scroll
   glue, jump-ignore, stagger bound, lean/dip bounds, mixed-delta and
   multi-viewport runs. Deterministic baseline now tears 453 / threads 793 /
   revisions 107 (changed by design; new motion code consumes RNG draws).
2. `scripts/build.sh` + `install.sh` + `validate.sh` — pass; installed bundle
   verified to contain the new renderer.
3. `scripts/test.sh` full suite — pass twice (mid-pass and final): wiki pages,
   extension contract, preferences probe (13 controls before three additions), live PlayerProbe,
   native fallback probe with three preview start/stop cycles.
4. Native WKWebView captures (HostApp, Retina 2×): `dist/final-text-1.png`
   (dense text), `dist/final-egg-4.png` / `final-egg-1.png` (bright images +
   hatchling), `dist/final-egg-2.png` / `final-egg-5.png` (post-hatch pair),
   `dist/refine-egg-3.png` (wireframe egg + silk).
5. Egg/hatch at cap 2 with lifecycle hook: diagnostics `layOk:1 → spiders:2`
   in two independent HostApp runs.
6. Browser harness: timestamped EXTRACT→fragment sequence
   (`dist/extract-*.png`, `dist/fragment-*.png`, t=23.7→25.5 s); planted-foot
   scroll-glue sampling table (22 samples); resize keeps single scheduler.
7. Page transition: accelerated HostApp run completed
   Ancient Egypt → Artificial intelligence (loading breadcrumbs, no repeat).
8. 90 s measured run vs pre-change baseline: host CPU ≈2 % mean both, RSS
   ≈94 MiB both, WebKit 94.9 %/590.3 MiB vs 98.4 %/590.2 MiB.

Prior-pass checks (library, dark fidelity, transitions at normal pace) were
not disturbed; see `docs/design/spider-refinement/RESULTS.md` for full detail
and limitations (no full-screen ScreenSaverEngine claim).

## Exact checks performed (egg/hatch lifecycle pass)

1. `node --check` on every touched script; `node tests/engine.cjs` after each
   engine change — seeded lifecycle block covers: one-spider startup, egg laid
   from measured exploration, hatch, growth to full size, population cap
   blocking (`layEgg` returns null at cap), egg anchored to target, egg abort
   on page change (setExternalTargets + resetExternalPage), relay after abort,
   offspring geometry (8 legs, finite pose). Engine sim still deterministic:
   tears 491, threads 861, revisions 113, seed 31 (baseline changed by design:
   lifecycle adds spawn/lay randomness draws).
2. `scripts/build.sh` + `scripts/install.sh` + `scripts/validate.sh` — pass.
3. `scripts/test.sh` full suite — pass, including the 13-control options probe
   (renamed "Maximum spiders", defaults/restore/cancel/save verified) and the
   native fallback probe.
4. Live PlayerProbe with lifecycle hook: `Player probe: PASS`.
5. Real-host lifecycle run (HostApp, `WEB_CRAWLER_TEST_LIFECYCLE=1`, cap 2):
   diagnostics showed `layOk:1` then `spiders:2` after incubation — egg laid,
   incubated and hatched natively; second HostApp run confirmed egg survives
   scrolling (`eggs:1` mid-incubation).
6. Browser harness lifecycle (Chrome via dev-serve `?spiders=2&eggfast=1`):
   probe stats stepped `layIntent:1 → layAttempts/layOk:1, eggs:1 → spiders:2`.
7. Prior-pass checks (library, transitions, dark fidelity) unchanged; engine
   baseline re-checked by the suite.

Screenshots this pass (all in `dist/`): native egg evidence —
`dist/egg-burst-1.png` (wireframe egg hanging under "Predynastic period" while
the spider tints nearby text), `dist/egg-burst-2.png` / `dist/egg-burst-3.png`
(egg with spider adjacent); two-spider evidence — `dist/spider-pair-2.png`
(native, post-hatch), `dist/lifecycle-egg.png` and
`dist/lifecycle-two-spiders.png` (browser harness, hatched pair crawling Van
Gogh). Full-screen `ScreenSaverEngine` verification still not claimed (launcher
exits 137 in sandbox).

## Known limitations

- Full-screen `ScreenSaverEngine` idle/password path remains unverified
  (launcher exits 137 in this sandbox); a real-host windowed harness verified
  everything else, including Retina 2×.
- White-flash avoidance not disproven frame-by-frame on a physical display.
- Tahoe extension still needs a signing identity; PlugInKit unavailable in sandbox.
- Sleep/wake, external displays and other macOS versions untested here.
- Wikipedia's own dark-mode template quirks (inline template colors) are preserved
  as-is by design — the render is authentic, not "improved".

## Operating the screensaver

```
./scripts/build.sh                      # Command Line Tools only, no Xcode
./scripts/uninstall.sh && ./scripts/install.sh
node scripts/save-wikipedia.js          # (re)download the default article set
node scripts/save-wikipedia.js "Vincent van Gogh"   # add one article
node scripts/dev-serve.js               # dev server for browser checks
```

Options sheet: maximum spiders (population cap, 1–3), size/speed, frame rate,
theme, scroll speed (Slow/Human/Fast), article order (Shuffle/Sequential),
rotation limit, Open Library Folder, Refresh Library.

Recovery point after interruption: `PROGRESS.md` and `docs/test-matrix.md`.
