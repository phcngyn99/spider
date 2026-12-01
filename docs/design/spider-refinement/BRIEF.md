# Spider refinement: approved visual direction and implementation brief

## Intent and reference priority

The user approved combining recent art and animation concepts, then requested a documented implementation goal for the existing OpenCode session. Build a slightly robotic spider with natural arachnid behavior. Keep the art restrained and readable over authentic offline Wikipedia pages.

Open the images in `references/` before editing:

1. `balanced-spider.png`: primary geometry target. Thin tapered outlined struts, small hinges, compact thorax, tapered abdomen, central seam and a few cross-lines, subtle dark facets, rare cyan accents.
2. `combined-mockup.png`: interaction hierarchy only: adult, text pull, egg, smaller offspring. The adult is oversized and the generated page has excessive gaps. Keep the existing authentic page layout and approximately 15–22% shorter-viewport adult span, with existing size control. Do not recreate the generated article or blank space around the spider.
3. `walking-storyboard.png`: support, swing, plant, and settling phases. This is illustrative rather than anatomically authoritative.
4. `extraction-storyboard.png`: attach, tension, release, drift. Fragment content must come from the actual DOM target.

All four are AI-generated design references, not runtime assets or proof of implemented behavior. Generated leg counts, anatomy, text and perspective can be wrong. The executable specification below wins. Do not ship these PNGs as sprites or replace procedural geometry with raster animation.

## Visual specification

- Exactly eight legs attached to the thorax, four per side. Clearly distinguish thorax and abdomen with a narrow waist.
- Each leg has hip, knee, foot, and two IK-driven segments. Draw slender tapered outlined struts, modest hinge joints and delicate feet. Prefer a few simple polygons over machinery detail.
- Use pale gray strokes and subtle dark body facets. Keep dark contrast casing useful over bright images. Use cyan/green/amber/magenta selectively at interaction sites. No broad glow, hair, face, armor, cables, decorative particles or branding.
- Natural asymmetry comes from real foot targets and poses, not random per-frame jitter. Preserve a clear eight-legged silhouette at small preview scale and Retina scale.
- Eggs and hatchlings use the same visual vocabulary, stay secondary, and remain bounded. Do not turn the scene into a swarm.

## Movement and interaction specification

- Keep alternating support groups. Stagger swing starts slightly within the moving group if helpful, but do not lift all legs together. A planted foot stays fixed in document coordinates, adjusting only for document scroll or invalid-anchor recovery.
- Ease lift, swing and landing; add a small visual body lean/dip for acceleration, landing and pulling. Separate cosmetic body offsets from physics anchors so feet do not slide or IK geometry break.
- Preserve smooth destination rotation, acceleration, pauses, and arbitrary-direction walking. Avoid oscillation and knee flips. Clamp IK distances and large frame deltas.
- Inspection reads as orient, pause, reach, contact. Extraction reads as anchor, tighten silk, lean/pull, release the actual target fragment, recoil gently, then drift/fade. Keep effects localized; no strobing or fullscreen glitch.
- Egg laying and hatching should have a short readable anticipation and release. Preserve existing exploration thresholds, cooldown, population cap, page-change abort and cleanup semantics unless a verified defect requires fixing them.
- Existing maximum-spiders default is 1, so the population-cap check blocks egg laying at that cap. Do not silently change saved preferences. Set cap 2 or 3 and keep Spider eggs enabled to observe reproduction. The saver reads the ByHost preferences domain; ordinary `defaults read` output may not match its active value. Restart the preview/saver after changing settings, and use explicit test settings for captures.

## Follow-up: image surface interactions

The user selected two restrained image-specific effects: **image grip** plus **silk sampling**. Use current captures `dist/final-egg-4.png` (spider over bright article images) and `dist/final-text-1.png` (dense text extraction) as before-state references. Existing image DOM targets are actual offline page content; inspect `Resources/web/overlay/overlay.js` target collection and paint pipeline, and `Resources/web/engine/scene.js` target selection before implementation.

- Permit real visible `img`/figure targets with valid bounds. Legs should plant on image bounds or nearby stable image points and stay fixed during body motion; use existing IK, target cache and page coordinate behavior.
- On foot landing on an image, draw a tiny localized contact tick/ring or brief low-alpha outline. Fade quickly. Keep at most a small bounded number of marks; no per-frame DOM search or image pixel readback.
- Occasionally attach one temporary silk thread to an image edge or caption. `overlay.js sampleImage(image)` already samples a 12×12 canvas and returns a saturation-weighted color for existing tinting; reuse that cached `target.color` safely for one tiny short-lived sample mark near the spider. Do not repeat pixel readback per frame, taint the overlay canvas, fetch network assets, alter the source image, or produce a large detached thumbnail.
- Keep photos intact and readable. No image tearing, distortion, tint wash, fullscreen scanline, strobe, or broad glow. Contact/sampling should be rarer than ordinary walking and should not block text extraction, article scrolling, transitions, or egg lifecycle.
- Clear marks and samples on page change and stop. Keep rendering/counters bounded. Test offline native rendering on a bright image and a dark image, plus image failure/target disappearance.

Expected sequence: step lands on visible image → tiny contact cue fades → rare silk touch samples a modest color accent → strand retracts → spider resumes walking. These effects must sit behind body and leg strokes and adapt contrast with the existing dark leg casing.

## Current implementation map (source inspected)

- `Resources/web/engine/renderer.js`: `Crawler.vectors` emits path tuples `[color,width,alpha,points,closed,fill]` for silk, eggs, legs and body. It solves legs with `Crawler.solve` and applies dark casing. `Crawler.effects` computes marks and flying text. Extend the shared path representation where possible so native fallback and Canvas remain consistent.
- `Resources/web/engine/spider.js`: `Crawler.Spider` builds eight legs with two alternating groups, stores per-leg step progress/from/end/target/solution; `geometry`, `step`, `gait`, `move` implement locomotion and behavior. Existing states include INSPECT, ATTACH, EXTRACT and LAYING. Adult unit currently derives from shorter viewport size.
- `Resources/web/engine/ik.js`: analytical two-bone solver clamps reach and guards zero distances and square roots. Keep those protections.
- `Resources/web/engine/scene.js`: exploration, eggs, spawning and page identity. Inspect exact APIs before modifying.
- `Resources/web/overlay/overlay.js`: actual DOM measurement, Canvas paint and text fragments; preserve target caching and offline article layout.
- `Sources/ArticlePlayer.swift`, `Sources/ScreenSaverView.swift`: native WebKit boot and host frame pump. Native playback uses `animateOneFrame`; browser preview uses rAF. Never add a second animation engine or assume rAF runs in the saver host.
- `Sources/NativeRenderer.swift`: verify shared path changes remain compatible with fallback rendering.
- Existing evidence and probes: `HANDOFF.md`, `tests/engine.cjs`, `tests/PlayerProbe.swift`, `tests/HostApp.swift`, `tests/PreferencesProbe.swift`, `scripts/build.sh`, `scripts/install.sh`, `scripts/validate.sh`, `scripts/test.sh`.

## Engineering constraints

Time-based motion; one scheduler; bounded effects and geometry; no per-frame whole-DOM queries; no runtime network or new server requirement. Keep 15/30/60 FPS options, effective DPR cap and stop/resume cleanup. Avoid allocating many new arrays for decorative detail in every frame. Use existing platform APIs and Command Line Tools build. No new dependencies, Git repository, security bypasses or signing claims.

## Required verification and deliverables

Create `docs/design/spider-refinement/RESULTS.md` with exact commands, environment, settings, outcomes and artifacts. Distinguish reported old results from checks performed now.

1. Run targeted deterministic engine checks for eight legs, finite coordinates, reachable IK geometry, planted-foot stability, alternating support during walking, and extraction/lifecycle cleanup. Exercise multiple frame deltas and small/large viewports. Test meaningful invariants rather than merely snapshotting implementation constants.
2. Capture real rendered output: at least one native WKWebView host screenshot over dense text, one over a bright image/table, and egg plus post-hatch evidence with an explicit cap above 1. Native host harness is not full-screen ScreenSaverEngine.
3. Capture a short normal-speed clip or a timestamped sequence showing walking and tension/release. Static art cannot verify natural motion. Review for sliding feet, snapping, crossed/inverted knees, excessive bobbing and unreadable highlights; fix observed defects.
4. Use the existing live probe to verify actual DOM attachments, extracted text, silk, scroll and page transition. Verify resize and repeated start/stop with no duplicated scheduler or retained effects.
5. Perform a short measured run, roughly 60–120 seconds. Report observed FPS, process CPU/memory and WebKit subprocess use where accessible, plus DOM/fragment/thread/egg/population counts. Compare with an equivalent current baseline if practical. Missing measurements must be marked unmeasured. No long soak.
6. Build, validate and install the updated `.saver` through existing scripts. Run relevant regression checks once; repeat only after fixes. Keep offline resource/security protections and unrelated preferences intact.
7. Update `HANDOFF.md` and the test matrix with changes, configuration, evidence paths, measurements and limitations. Preserve honest status of full-screen activation, sleep/wake and physical external displays. Do not claim these passed from windowed-host evidence.

Completion requires implemented procedural art and movement plus current verification evidence. Report blocked criteria explicitly, with remaining action; never substitute generated art for implementation screenshots.
