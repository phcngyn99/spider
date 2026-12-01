# Leg fidelity refinement (2026-11-30)

Refines the Connected Hex legs toward `references/user-mockup.jpg` per
`SPEC.md` §14 and `LEG-REVIEW.md`. Body, effects, grants, multipliers,
durations and lifecycle unchanged. Receipt acknowledged in root HANDOFF.md.

## Changes

- **Hip/socket geometry (`engine/spider.js` `geometry()`)** — the same
  coordinates feed IK and drawing: hips moved onto the compact silhouette
  (forward `[0.15, 0.05, -0.075, -0.21]·unit`, lateral
  `±[0.10, 0.10, 0.15, 0.12]·unit` — all four hips verified inside the
  square/hex outline, near its edges), rest fan widened to
  `[0.42, 1.05, 1.98, 2.62]·side` rad with per-socket reach
  `[0.95, 0.87, 0.87, 0.95]·unit`, producing the mockup's fore/aft fan and
  varied zig-zag knee offsets (upper+lower 1.12 unit vs hip→rest ≈
  0.69–0.78 unit gives a pronounced elbow arch; IK bend direction
  unchanged, so knees stay on the outer side during gait).
- **Leg rendering (`engine/renderer.js`)** — width hierarchy: upper stroke
  `1.15×weight`, lower `0.8×weight` (tapered look). Knee marker is now a
  small round ring (8-point open circle, radius `max(1.4, 1.25·weight)`,
  silver `#dfe7ed`) instead of the filled diamond; the decorative rare-cyan
  knee accent was removed (structural legs neutral silver). New compact hip
  dot at the body edge and a simple endpoint/contact dot at each foot
  (accent/green when targeting). Still exactly two straight segments and
  one knee per leg; no rails, claws or wires.

## Checks

- Engine (`node tests/engine.cjs`, all green): 16 single-stroke leg
  segments, 8 round knee rings, 8 hip dots, 8 foot dots in a neutral frame;
  two body polygons sharing exactly the 2 seam vertices; planted-foot/IK
  reach/support-group invariants and the full prior suite (grants, budgets,
  lifecycle, speed extremes) unchanged and passing. Determinism baseline
  moved by the geometry change: tears 590 / threads 1033 / revisions 112
  (from 566/989/104) — gait decisions differ with the new hips, expected.
- Live gait (browser, manual frame stepping): vx steady 67.7 px/s, 1–4 legs
  stepping, rescue rate ≈ 2.5/s, no sliding/tangles across the sequence.
- Full suite `scripts/test.sh` green: 131 frames/6.0 s, fps 21.75, mean
  19.76 ms, cpu 2.29 s, rss 224.2 MiB — within prior-pass variance.
- Build/install/validate pass; installed `config.js`, `engine/renderer.js`,
  `engine/spider.js` byte-identical to source.

## Evidence (`dist/hex-update/legs/`)

| File | Shows |
| --- | --- |
| `before-neutral-zoom.png`, `before-native.png` | Before: plain-stroke legs, diamond knees (previous pass) |
| `after-neutral-full.png`, `after-neutral-zoom.png`, `after-neutral-zoom2.png` | After: staged neutral pose — eight countable two-segment legs, round knee rings, hip/endpoint dots, fan + negative space (browser, staged pose) |
| `after-native-closeup.png` | Unhooked native WKWebView production frame close-up (2× Retina), same traits |
| `gait-0..3.png` (+`gait-1-zoom.png`) | Short gait sequence with logged position/velocity/stepping counts |
| `../../user-mockup.jpg` via `docs/design/hex-update/references/` | User's authoritative reference for side-by-side comparison |

## Limitations

- Final aesthetic match is the user's subjective call; images are provided
  at comparable scale for review.
- The native close-up is one production pose; the neutral staged pose is
  browser-rendered (shared code path with the native overlay).
- Full-screen `ScreenSaverEngine` activation remains unverified (sandbox
  exits 137).
- Determinism baseline changed as described above (geometry-driven, not a
  regression signal).

---

# Connected Hex — results (2026-11-29)

Implements `docs/design/hex-update/SPEC.md` with `REVIEW.md` constraints.
Receipt acknowledged in root `HANDOFF.md` before implementation. Word-
metabolism grant semantics, multipliers 1.25/0.78/1.10/1.00, durations
8/8/7/9 s, ramps, refractory and no-stacking are unchanged from
`WORD-METABOLISM.md`.

## Body geometry (`engine/renderer.js`, shared constants)

- Single shared local definition (`SQ_OUT`, `HEX_OUT`, `SQ_FILL`, `HEX_FILL`,
  `SEAM`, `PERIM`) used by body fills, outlines, shadow silhouette and all
  effects. In spec design coordinates the square is (-q,-2q),(q,-2q),(q,0),
  (-q,0) and the hexagon (-q,0),(q,0),(2q,√3q),(q,2√3q),(-2q,√3q),(-2√3q,q),
  mapped explicitly into the renderer's forward-+X frame (u = -y_spec,
  v = x_spec) and recentred on the combined-silhouette centroid
  (`uOff = 0.971·q`) before the heading rotation.
- q = `unit · 0.1` (`Crawler.fx.qScale`): body width 4q ≈ 0.40 unit ≈ 21 % of
  the ~1.9-unit neutral leg span, length (2+2√3)q ≈ 0.55 unit ≈ 29 %.
- Exactly two body polygons sharing the entire edge; the seam is drawn once
  as its own stroke; square/hex outlines are open polylines that exclude the
  shared edge. No connector, neck, third polygon, internal mesh, eyes, armor
  or permanent struts. Dark flat interiors (`#101820`), thin silver-gray
  outlines (`#d3dfe6`, ~1.05 × stroke weight).
- Lean, dip, weighted settle (≤ 0.03·unit, render-only) and the shadow offset
  apply through one transform (`pt`) shared by body, shadow and effects; the
  shadow pass uses the identical polygon constants with the same body
  offsets, so the shadow cannot detach.
- Legs: 8 × (hip→knee stroke + knee→foot stroke) single lines plus one tiny
  knee mark each. Polygonal double-rail struts, claw forks and decorative
  leg wires removed. Hip definitions in `spider.js` are unchanged and all
  hips sit inside the compact silhouette, so the drawn hips are the IK hips.
- Tuning/budget constants in `config.js` (`Crawler.fx`): qScale 0.1,
  intakeDots 4, intakeDuration 0.7, tupleBudget 48, vertexBudget 192,
  rippleCooldown 0.9, rippleLife 0.6.

## Effects (primitive grammar, analytic phases, no new scheduler)

- Grammar: dots (4-point marks), short segments, bounded polyline arcs and
  small outlined hexagons. No per-frame DOM work, no particle objects, no
  timers; all positions are analytic in simulation time (pause freezes, dt
  independent).
- Stage A intake (0.7 s, shared): a train of 4 dots (leader largest) travels
  word → foot → knee → hip → thorax along the consuming leg's live IK
  geometry. `scene.tear` now records `intake.origin` (the consumed word
  rect center) and `spider.anchorLeg`, so the route starts at the real word
  and follows the actual feeding leg; no diagonal shortcut.
- Stage B buildup: perimeter/motif markers activate in staggered order
  (0.25 s + k·span, 0.25 s ramps) overlapping the intake end.
- Stage C sustained motifs, per state:
  - energized: 6 perimeter dashes circulating the connected outer perimeter
    with staggered phases (every 3rd dash brighter), plus two offset
    incomplete rear arcs (sweep 1.9 rad, radii 3.3q/4.15q) each carrying
    3 moving dots;
  - weighted: three broken descending arcs beneath the abdomen (two
    segments each, staggered cycles), up to 3 outlined hexagons descending
    near the body, and plant-event ripples;
  - focused: 6-route-node network with connecting segments along the intake
    route, sequential square-perimeter markers, and proximal hip accents on
    the two front legs (knee hinge sequence retained on existing paths);
  - pigmented: 8 outlined hexagons in two staggered quadratic-bezier
    streams (alternating size and magenta/ochre) from the consumed word to
    the abdomen, two short incomplete arcs, ochre thorax / magenta abdomen
    fill migration.
- Stage D decay: the existing 1.5 s return plus alpha decay reduce density
  and opacity to neutral; nothing persists.
- Weighted foot ripples: emitted from the gait landing hook only on a new
  plant event (`leg.progress` transition), ≥ 0.9 s per-leg cooldown,
  ≤ 6 stored per spider (FIFO), anchored to the planted foot's live document
  coordinates (they scroll with the document like planted feet), ellipse
  ring expanding over 0.6 s. Airborne feet never emit (only transition-to-
  planted fires).
- Budget instrumented: `scene.lastFx = {tuples, vertices}` counted per
  render. Measured worst case in tests: 20 tuples / 72 vertices (energized
  with intake); three-spider 40 s mixed run peaks ≤ 48 / 192 with no
  accumulation between the first and second 20 s windows. Existing tuple
  schema `[color, width, alpha, points, closed, fill]` is unchanged; the
  native fallback consumer (`Sources/NativeRenderer.swift`) reads the same
  generic schema.

## Lifecycle / document identity

- **Bug fixed (previous pass):** `setExternalTargets` fast-faded an earned
  state on any target update. Per REVIEW, changed target ids do not prove
  navigation: `setExternalTargets` now never touches metabolism (it still
  bumps `pageSerial` for existing egg/reaction invalidation). The true page
  change signal is `resetExternalPage`, which the overlay calls on
  `pageDone` and `NativeRenderer.loadArticle` calls before loading a new
  article — earned states clear only there (fast fade 0.6 s), plus
  expiry/refractory as before. Scroll rebuilds (`indexTargets(live)` with
  viewport membership) never clear states.
- **Bug fixed (latent):** overlay `resolveWordRect` returned `text: null`
  when no token was given, so `scene.word` could never be set in the browser
  and exact-word extraction could never grant. It now returns the
  deterministically picked chunk word (the same pick that chooses the rect),
  so `resolveWordSelections` → `setWordSelection` → `scene.tear` grants from
  the real DOM word.
- Stop/destroy drops the scene; resize retains states and recomputes
  geometry; deleted sources may end their intake route but never revoke an
  earned state; offspring construct neutral with the same geometry.

## Deterministic checks (`tests/engine.cjs`, all green)

- Geometry: exactly two body fill polygons whose vertex sets intersect in
  exactly the 2 shared seam endpoints (exact coincidence); 16 single-stroke
  leg segments and 8 knee marks in a neutral frame; no NaNs anywhere
  (1200-frame × 3-spider render sweep + tiny-preview sweep).
- Effects: per-frame tuple ≤ 48 and vertex ≤ 192 budgets with three
  simultaneously active states across 40 simulated seconds; no accumulation
  (second-window max ≤ first-window max + 2); exact decay to neutral
  (state null, speed 1.00 ± 0.02, tint 0).
- Semantics: all previous blocks (touch-only, invalid/full-pool tear,
  whole-word matching incl. substring rejection and plural aliases, dedup,
  replacement from current multiplier, same-state no-refresh, 3 s
  refractory, second spider neutrality, offspring neutrality, fast-fade on
  `resetExternalPage`) remain green.
- Lifecycle: scroll/target updates retain earned states; changed id-sets do
  not fade; `resetExternalPage` fast-fades.
- Motion: seeded forced-WALK probes — energized/base 1.25 and
  weighted/base 0.78 distance ratios within 8/10 %, pigmented = base;
  fast setting (speed 1.6) + energized and slow (0.55) + weighted ratios
  verified; mixed dt (1/60 + 1/20) with feet finite every frame.
- Baseline unchanged: tears 566 / threads 989 / revisions 104.

## Evidence (`dist/hex-update/`)

Browser shots from the dev harness; the tick loop was paused and frames
driven manually for deterministic phase timing (labeled *staged timing*).
The extraction sequences run the real pipeline — `resolveWordSelections`
resolving the real DOM word rect, `INSPECT/ATTACH/EXTRACT` state machine,
`scene.tear` grant — with intake windows stretched only where labeled.

| File | Shows |
| --- | --- |
| `neutral-full.png`, `neutral-closeup.png`, `neutral-zoom.png` | Neutral connected square+hex body, single-stroke legs, full composition + close-ups |
| `before-native-old-body.png`, `before-browser-full.png` | Before: previous three-part mechanical body (native + browser) |
| `en-1-attach … en-7-neutral` (+close-ups) | Energized: real DOM word "energy" — attach, extract (word pull), tear → intake train along the feeding leg, buildup (α 0.47), sustained (α 1.00, speed 1.25), fade, neutral. Fragment text logged `energy` |
| `wgt-1-attach … wgt-6-neutral` (+close-ups) | Weighted: real DOM word "mass" — same pipeline; amber migration, descending hexagons/arcs, settled posture; granted state logged |
| `foc-1-full.png` (+zoom) | Focused (direct injection — labeled renderer coverage): green tint, network dots/segments along the leg, perimeter markers |
| `pig-1-full.png` (+zoom) | Pigmented (direct injection — labeled): magenta/ochre migration + hexagon streams |
| `en-bright.png`, `wgt-bright.png` (+close-ups) | Energized/weighted over the bright hydrogen-wave-function figure (direct injection, labeled) |
| `three-spiders.png` | Three spiders, energized + weighted + pigmented simultaneously (injected, labeled) |
| `gait-en-0..3.png`, `gait-wgt-0..3.png` | Timestamped walk frames; logged state, multiplier, position, velocity and stepping-leg count (below) |
| `preview-tiny.png` (+zoom) | 500×232 viewport — bounded geometry, clean small preview |
| `offspring.png` (+zoom) | Offspring at growth 0.31 next to the parent (forced laying — labeled) |
| `hexupdate-native-0..5.png` | Ordinary unhooked native WKWebView production frames with the connected body |

Logged gait data (production pipeline, manual frame stepping):

- energized: t 28.99→30.59, positions (308,366)→(475,316),
  |v| ≈ 112 px/s, multiplier 1.25, 2–5 legs stepping;
- weighted: t 35.12→36.72, (516,307)→(626,281), |v| ≈ 70.9 px/s,
  multiplier 0.78, ripples bounded at 6;
- neutral reference from the same page earlier: |v| ≈ 89.6 px/s
  → ratios 1.25 / 0.79.

## Performance (measured)

- `scripts/test.sh` bundled suite: 130 frames in 6.0 s, fps 21.64, mean
  frame 20.04 ms, peak 420.1 ms (first-cycle compile), cpu 2.48 s,
  rss 232.6 MiB / peak 242.7 MiB.
- Native windowed HostApp run (~47 s wall, 18 s requested): 1426 frames,
  last 8 s interval ≈ 22 fps; HostApp process cpu ≈ 3.9–5.7 %, rss ≈
  100–101 MiB. **WebKit subprocess cost not separable** — no WebKit process
  appeared in `ps` sampling; marked missing, not inferred.
- No matched before/after FPS pair beyond the bundled suite: the previous
  pass measured fps 24.36 / mean 15.12 ms with the old body; this pass
  21.64 / 20.04 ms — the geometry is simpler (43 vs 73 total paths in the
  render fixture) and the difference is within run-to-run variance of this
  harness; treated as no regressions proven, no improvement claimed.

## Commands

```
node tests/engine.cjs
./scripts/test.sh
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
dist/HostApp.app/Contents/MacOS/HostApp "$HOME/Library/Screen Savers/Web Crawler.saver" "$PWD/dist/hexupdate-native" 18 6 6
```

Installed bundle verified byte-identical to source for `config.js`,
`engine/renderer.js`, `engine/spider.js`, `engine/scene.js`,
`overlay/overlay.js`.

## Deviations and unresolved limitations

- Full-screen `ScreenSaverEngine` activation, physical sleep/wake and
  external displays remain unverified (sandbox launcher exits 137);
  windowed-host and browser evidence only.
- The intake train's natural 0.7 s window is shorter than the capture
  latency; intake shots use a stretched intake window (labeled). Buildup/
  sustained/fade shots set `metabolism.start` to place the phase (labeled
  staged timing). The energy and gravity grants themselves ran the real
  extraction pipeline; focused and pigmented visuals are direct
  `metabolize` injection (renderer coverage only, labeled) because no
  visible single-word target of those vocabularies was available.
- No natural consumption in the short unhooked native run
  (`overlay.reactions = 0`); reported rather than run indefinitely.
- The tiny-preview screenshot is 500×232 (browser minimum), not the
  smallest preview size; partially overlapped by the page's padlock icon.
  The engine tiny-preview (280×180) is covered deterministically.
- Native fallback (`NativeRenderer.swift`) compatibility is verified at the
  tuple-schema level (generic path consumer, same fields, code inspected);
  no dedicated fallback-renderer capture was made this pass.
- WebKit process metrics unavailable in windowed sampling (marked missing).
- Weighted arcs read faint on near-black text (per spec: dark interior,
  restrained); they are clearer on bright content.
