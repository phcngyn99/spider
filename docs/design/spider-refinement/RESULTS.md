# Metabolism readability refinement (2026-11-29)

Refines the word-metabolism pass after review: the seam accents were too
subtle and the previous captures were forced injections with mis-aimed
crops. Consumption-only grants, multipliers, durations, cooldowns and
lifecycle are unchanged.

## Visual changes (`engine/renderer.js`)

- **Interior tint** (reuses the three existing body-fill paths): abdomen,
  waist and thorax fills blend toward the state ink while a state is active
  (≈ 0.3–0.45 × alpha; pigmented migrates abdomen → magenta `#ec87bf` and
  thorax/waist → ochre `#c9a05a`). Fills restore exactly at alpha 0, so the
  sampled underlying color is preserved.
- **Brighter connected struts**: the five existing body seam/wing strokes
  widen (0.8 → 1.05 × weight) and brighten when active (alpha 0.55–1.0
  modulated by the 0.8 Hz pulse; weighted keeps the abdomen brighter than
  the thorax). Outer silhouette strokes stay neutral.
- **Motifs, not just colors**:
  - energized: a bright cyan dash (`#c9f6fb`) travels abdomen → thorax
    (one additional path, ~0.55 Hz loop) — directional seam flow;
  - weighted: an amber lower-abdomen chord (`#f4d389`, one additional path)
    plus lower-body-biased seam emphasis and the existing ≤ `0.03·unit`
    posture drop — settling;
  - focused: proximal knee hinges light up in a per-leg sequence
    (`sin(2.2·t − socket·1.1 − side·0.55)`, alpha-scaled) on the existing
    hinge paths — sequential strut illumination, legs stay neutral;
  - pigmented: the magenta/ochre fill migration above — color migration.
- **Choreography**: intake is now routed **along the contacting leg**
  (foot → knee → hip → thorax via the leg's live IK solution) and lengthened
  to ~0.7 s (was 0.5 s; extraction physics and clocks untouched); when it
  completes, the thorax outline flashes bright white for ~0.35 s (existing
  thorax path), then the sustained state pattern holds and the existing
  1.5 s return fades to neutral.
- **Path budget**: intake 2 + motif dash/chord 1 each only when that motif
  is active — measured +4 paths with an active state and intake (budget ≤ 6
  per spider asserted in `tests/engine.cjs`); all coordinates finite;
  nothing new in tiny previews beyond the same bounded paths.
- **Shadow alignment fix**: the shadow pre-pass now applies the same body
  offsets (lean, weight, dip, weighted posture) as the drawn body, so the
  shadow cannot detach during dips or the weighted settle.

## Grant/lifecycle fix (`engine/scene.js`)

- `setExternalTargets` used to fast-fade metabolism on **every scroll
  rebuild** — a state could die seconds after being earned whenever the
  page auto-scrolled. Now the id-set is compared: same ids = scroll reflow
  (state retained); changed ids = real page change (fast fade + pageSerial,
  as before). `resetExternalPage` still clears unconditionally. Covered by
  two new deterministic checks (retain-on-scroll, fade-on-new-page).
- `tear` now hands the consuming `anchorLeg` to `metabolize`, so the intake
  pulse follows the actual leg; point fallback kept for direct calls.
  `anchorFootOf` (now unused) removed.

## Deterministic checks (`tests/engine.cjs`, all green)

- New: intake carries the consuming leg (`intake.leg === spider.anchorLeg`,
  `until ≈ time + 0.7`, state ink); scroll rebuild retains an earned state;
  a changed id-set starts the fast fade; energized flow motif present in
  rendered paths; metabolism path delta ≤ 6 (measured 4); all coordinates
  finite. Existing blocks (matching, contact-only, grant-after-commit,
  dedup, replacement, refractory, expiry, offspring, cleanup, walk-probe
  distance ratios 1.25/0.78/1.0) unchanged and passing. Baseline unchanged:
  tears 566 / threads 989 / revisions 104.

## Evidence

All browser shots are **staged fixtures**: spider parked and, where noted,
the fragment life / intake window stretched so a single frame can show a
phase; the grant itself always runs through the real `setWordSelection` →
`scene.tear` extraction path on a visible DOM word (fragment text logged
per shot), except the two bright-content shots which inject via
`metabolize` (labeled). `meta3-*` replaces the mis-cropped `meta-*` series.

| File | Shows |
| --- | --- |
| `dist/meta3-en-0..5` (+crops) | Energized, word "energy" (Quantum mechanics): extract (fragment + intake at foot), intake mid-leg, thorax pulse, full (α 1.00, speed 1.25 logged), fade, neutral |
| `dist/meta3-wgt-0..5` (+crops) | Weighted, word "gravity": same six phases, amber migration + lowered posture |
| `dist/meta3-foc-0..5` (+crops) | Focused, word "Networks,": same phases, green tint + sequential knee accents |
| `dist/meta3-pig-0..5` (+crops) | Pigmented, word "art" (Ancient Egypt): same phases, magenta/ochre migration |
| `dist/meta3-en-bright.png` (+crop) | Energized on the bright hydrogen-wave-function figure |
| `dist/meta3-wgt-bright.png` (+crop) | Weighted over bright content (text+figure edge) |
| `dist/meta3-en-3-full.png` etc. | Full 1440×900 compositions — states recognizable at normal viewing size |
| `dist/meta3-motion-en-0..3.png` | Timestamped energized walk frames, positions/velocity logged: vx 92.5 px/s at multiplier 1.25 (neutral reference 74.3 → ratio ≈ 1.25) |
| `dist/meta3-motion-wgt-0..3.png` | Weighted walk frames: \|v\| ≈ 54.6 px/s vs neutral 72 → ratio ≈ 0.76 (vx alone reads low on diagonal headings; the deterministic straight-line probes assert 0.78 within 10 %) |
| `dist/native2-0..5.png` | Ordinary unhooked native WKWebView production frames (neutral rendering unchanged) |

## Performance (measured, no invented numbers)

- Bundled-host suite (`scripts/test.sh`): 147 frames in 6.0 s, fps 24.36,
  mean frame 15.12 ms, peak 539.9 ms (first-cycle compilation), cpu 2.31 s,
  rss 230.5 MiB / peak 238.6 MiB.
- Native HostApp windowed run (16 s request, ~31 s wall with diagnostics):
  1370 frames total, last 6 s interval ≈ 29 fps; sampled HostApp process
  cpu ≈ 3.0–5.2 %, rss ≈ 98–117 MiB. **WebKit cost not separable**: no
  separate WebKit content process appeared in `ps` sampling (windowed
  in-process WKWebView) — marked missing, not estimated.
- Raw rAF counts from the previous pass are superseded by the frame-time
  measurements above.

## Limitations (this pass)

- Full-screen `ScreenSaverEngine` activation remains unverified (sandbox
  launcher exits 137); windowed-host evidence only.
- No natural consumption occurred in the short unhooked native run
  (`overlay.reactions = 0`, no metabolism observed) — reported honestly
  rather than running indefinitely; state visuals therefore come from the
  staged browser fixtures on the shared pipeline (native fallback shares
  the same vector path).
- Intake/pulse phase shots rely on stretched intake windows (labeled); at
  natural timing the intake is 0.7 s and the pulse 0.35 s.
- Focused knee accents pulse at 2.2 rad/s; at 1× speed the sequence reads
  as a soft chase — not separately photographed at other speeds.

---

# Word metabolism: movement & body states (2026-11-29)

Implements `WORD-METABOLISM.md`. Touch keeps the short contact reaction;
only a **successful extraction** of the exact consumed word grants a
temporary body state to the consuming spider.

## Behavior

- **Grant**: `scene.tear` grants after the fragment is committed, once per
  extraction identity (`extractionId = ++scene.tears`; `spider.lastExtractionId`
  dedups). `scene.tear`'s existing guards (invalid target, full fragment pool)
  reject before any grant — entering RECOVER alone grants nothing. The grant
  never searches the fallback text chunk: only `scene.word` (the exact DOM
  word selection) is scanned, so no substring matching is possible.
- **Dictionary** (`config.js` `Crawler.metabolism`, editable): energized
  (energy/photon/electric/acceleration, ×1.25, 8 s, cyan), weighted
  (gravity/mass/inertia, ×0.78, 8 s, amber), focused (neural/algorithm/
  intelligence/computation/network, ×1.10, 7 s, green), pigmented (art/
  painting/pigment/color/colour/sculpture, ×1.00, 9 s, magenta/ochre). Whole-
  word, punctuation-normalized, with explicit bounded regular-plural aliases
  in the lists (never a general `+s` rule in reverse: "massive" and
  "artificial" never match; "colours", "networks" do).
- **One state per spider, no stacking**: a different word replaces the state,
  ramping from the *current* multiplier (`originSpeed = currentSpeed` at
  grant); the same word never refreshes the expiry. After expiry a 3 s
  refractory window blocks any re-grant. Entry ramp 0.8 s, final 1.5 s back
  to neutral; durations include both ramps.
- **Motion**: the multiplier is applied inside the existing WALK speed
  formula before the exponential velocity smoothing — configured speed,
  distance deceleration, turn braking, IK clamps, support groups, planted
  feet and rescue limits are untouched. Regular step timing scales with
  `currentSpeed` (clamped 0.5–2) so step frequency tracks the effective
  speed; inspection/extraction/recoil/egg clocks, scroll holds, fragment
  life and dt are never scaled. Weighted posture is render-only, bounded to
  `0.03·unit`.
- **Visuals**: one tiny intake pulse travels from the contact foot to the
  thorax (~0.5 s, 2 path tuples), body seams and the wing-line strokes take
  the state ink with a restrained 0.8 Hz pulse (α-modulated, max ≈ 1.0 of
  existing stroke alpha), outer silhouette stays neutral. Image-sampled body
  color is preserved and restored after expiry. Reuses the shared vector
  pipeline and native fallback; ≤ 6 additional paths per spider (measured
  +2 with an active intake), all coordinates finite. No bloom, aura disc,
  HUD, labels, strobe, particle cloud, extra scheduler, per-frame matching
  or DOM scans (`metabolicEntryFor` runs only inside `tear`).
- **Lifecycle**: simulation time drives everything (a paused scene freezes
  durations); stop/destroy drops the scene; resize retains states and
  reflows; page replacement (`resetExternalPage` / `setExternalTargets`)
  starts a 0.6 s fast fade that clears the state and restores neutral speed;
  a removed source target does not cancel an earned state and no DOM
  references are retained; offspring construct neutral.

## Deterministic checks (`tests/engine.cjs`)

- Whole-word matching: `energy` grants; `artificial`/`massive` never;
  `COLOURS,` → pigmented, `GRAVITY.` → weighted (normalization).
- Contact-only: a touch reaction on a metabolic word does **not** grant a
  state.
- Grant-after-commit: `tear` extracts the exact selected word first
  (`fragment.text === 'energy'`), then energized appears.
- Entry ramp: mid-ramp speed strictly between 1 and 1.25; full multiplier
  1.25 after the ramp.
- Dedup: a second `metabolize` with the same extraction identity (different
  kind) is refused.
- Replacement: `gravity` while energized → weighted, `originSpeed` ≈ 1.25
  (replaces from the current multiplier).
- No refresh: same-kind re-grant refused; expiry unchanged.
- Expiry: state gone, speed restored to 1.00 (±0.02); refractory window set
  immediately after expiry; a re-grant inside the window is refused; after
  3 s the next exact-word tear grants pigmented.
- Independence: the second spider stays neutral; `new Spider` is neutral.
- Cleanup: `resetExternalPage` starts the fast fade; state clears and speed
  restores within 0.7 s.
- Matched seeded WALK segments (same seed 201, forced-WALK, mixed dt
  1/60 + 1/20, feet and positions finite every frame): energized/base
  distance ratio within 8 % of 1.25, weighted within 10 % of 0.78,
  pigmented within 5 % of base (multipliers logged: 1.25 / 0.78 / 1.0).
- Render smoke: metabolism-active spider renders with all coordinates
  finite; the state adds ≤ 6 paths (measured +2 with intake).
- Full suite green (`scripts/test.sh`); determinism baseline unchanged:
  tears 566 / threads 989 / revisions 104.

## Rendered evidence

| File | Shows |
| --- | --- |
| `dist/meta-energy-0/1/fade.png` + crops | Browser harness: energized onset, full (speed 1.25 logged, cyan seams on the body over dark text), final-fade (age 7.3 s, α 0.42, speed 1.11) |
| `dist/meta-energy-3.png` | Neutral restoration after expiry (speed 1.00) |
| `dist/meta-weighted-0.png` (+crop) | Weighted full state over dark text (speed 0.78, amber seams, lowered posture) |
| `dist/meta-pigmented-0/1.png` (+crops) | Pigmented state over dark text (speed 1.00, magenta/ochre seams) |
| `dist/meta-energy-bright-0.png`, `dist/meta-weighted-bright-0.png` (+crops) | Energized and weighted over the bright timeline chart — seams legible on bright content |
| `dist/metarun-0..5.png` | Ordinary unhooked native WKWebView production frames (neutral spider, no state, rendering unchanged) |

**Labeling**: the browser harness shots are staged fixtures — states were
granted through the real `spider.metabolize` path via the probe (`scene.tear`
where a target word was visible); the native `metarun` frames are genuine
production behavior with no hooks and no staged state (a short unhooked run
may show no consumption, and none was observed).

## Performance

- Matched 5 s browser-windowed rAF counts (2-col article, same page, same
  session): neutral 501 frames (100.2 fps) vs metabolism-active 501 frames
  (100.2 fps) — both pinned to the display refresh; no measurable delta at
  windowed scale. The bundled-host run (`scripts/test.sh`) measured
  fps 20.93 mean frame 21.4 ms peak 589 ms, cpu 2.6 s, rss 261.5 MiB
  peak 272.1 MiB over 126 frames including three start/stop cycles — within
  the range of prior passes (frame peaks are first-cycle compilation, not a
  steady-state signal).
- No new scheduler, no per-frame dictionary work, no DOM reads added.

## Commands

```
node tests/engine.cjs
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
./scripts/test.sh
dist/HostApp.app/Contents/MacOS/HostApp "$HOME/Library/Screen Savers/Web Crawler.saver" "$PWD/dist/metarun" 16 6 6
```

## Limitations (this pass)

- Full-screen `ScreenSaverEngine` activation remains unverified (sandbox
  launcher exits 137); windowed-host evidence only.
- No natural word consumption was captured natively in a short unhooked run
  (vocabulary/geometry dependent); native evidence is ordinary production
  rendering, state visuals are evidenced in the browser harness on the
  shared pipeline (native fallback shares the same vector path).
- The intake pulse is 0.5 s long; no photograph caught it mid-flight —
  its geometry is covered by the render smoke check (finite, 2 paths).
- Focused (green) state is covered by deterministic checks and the shared
  seam pipeline but not photographed (no visible neural/algorithm target
  during the capture window).
- Step-timing coordination clamps `currentSpeed` to 0.5–2 for the step
  duration only; extreme multipliers outside the dictionary are not
  reachable via the shipped dictionary.

---

# Contact shadows & special-word reactions (2026-11-29)

Implements `SHADOW-WORDS.md`. HANDOFF.md acknowledged receipt before
implementation (see its header note and section below).

## Shadow (`engine/renderer.js`)

- A neutral translucent silhouette is drawn **under** the spider before any
  leg/body strokes: one solve pre-pass fills `leg.solution` for all spiders,
  then each leg is drawn as a single dark polyline and the abdomen/waist/
  thorax outlines as filled black polygons (alpha 0.22 legs / 0.24 body),
  offset down-right (consistent upper-left light): `offset = clamp(unit·0.045,
  2, 10)` px — ≈4.3 px at the default 1440×900 size, capped in tiny previews.
- Lifted legs and the body get slightly larger separation driven by the
  existing swing lift (`sin(progress·π)·unit·0.05`, scaled 0.4–1.0 per joint);
  planted feet keep their shadows close. No blur, glow, backing plate, full-
  screen filter or second scheduler; 11 extra path tuples per spider, shared
  with the native fallback renderer. Naturally faint on near-black surfaces.

## Special words (`config.js`, `engine/scene.js`, `engine/spider.js`, `engine/renderer.js`, `overlay.js`)

- **Editable dictionary** in `config.js` (`Crawler.specialWords`): science
  cyan/arcs, AI-computing green/nodes, engineering amber/strokes, art
  magenta/stroke — plain word lists + ink + style, trivially extendable.
- **Whole-word matching**: `scene.normalizeToken` strips surrounding
  punctuation and lowercases; dictionary lookup is exact-token (so "art" in
  "artificial" never matches), with a length-guarded regular-plural form
  accepted ("networks" → "network") because article prose pluralizes — added
  after live review found plural-only mentions never reacting.
- **Contact-only trigger**: a *new* planted-foot landing whose foot point
  intersects the target rectangle (±3 px tolerance) may start a reaction;
  proximity or per-frame evaluation never triggers. The contacted chunk is
  scanned for a special token (the lead spider's exact-word selection wins if
  it is itself special).
- **Bounds**: ≤ 3 simultaneous reactions globally, ≥ 1.5 s global spacing,
  ≥ 20 s cooldown per word instance (`targetId:token`, map pruned past 64
  entries). No persistent recoloring, audio, strobe or unbounded particles.
- **Geometry attached to the word**: reactions store target-relative rects;
  the overlay refines the reaction to the exact word rect via the existing
  DOM Range machinery (`resolveWordRect(target, token)` — event-gated, never
  in the animation hot path; falls back to the chunk rect when the Range is
  ambiguous). Styles: two thin pulse arcs (cyan), 3–5 connected fading nodes
  (green), 2–3 measurement strokes (amber), one short color stroke (magenta);
  one restrained accent pulse travels from the word toward the contacting
  knee and tints that hinge ~0.4 s (reuses the bead-tint channel). Life
  0.6–1.1 s with a 30 % fade tail.
- **Invalidation/cleanup**: reactions drop on expiry, target removal/hiding,
  page serial change; `resetExternalPage` clears reactions, cooldown
  references and spacing state; resize rebuilds everything. Ordinary words
  keep the previous behavior; native fallback without semantic targets simply
  has no reactions (shadow still renders).

## Deterministic checks (`tests/engine.cjs`, seeds 101 + render fixture 55)

- Whole-word matching: "atom" reacts, "ARTIFICIAL anatomy" never matches,
  "The COLOUR wheel." matches case/punctuation-insensitively.
- Contact-only: foot outside the rect (+tolerance) never triggers; plain
  chunks never react.
- Cooldown/caps: same word instance blocked within 20 s; distinct word after
  spacing reset reacts; fourth concurrent reaction refused; all reactions
  fade within life; `resetExternalPage` clears reactions and cooldown map.
- Refinement: `refineReaction` applies the word rect and rejects unknown ids.
- **Render smoke check** (new second VM with `renderer.js` loaded): a seeded
  scene with image grip + sample strand + reaction runs `Crawler.vectors` —
  every path tuple well-formed, every coordinate finite, shadow pass present
  (11 `#000000` paths for one spider: 8 legs + 3 body silhouettes). IK/foot
  positions are unchanged by the shadow (render-only; existing planted-foot
  and gait invariants still pass).
- Full suite green after the final build; determinism baseline now
  tears 566 / threads 989 / revisions 104.

## Rendered evidence

| File | Shows |
| --- | --- |
| `dist/shadow-bright.png` + `shadow-bright-crop.png` | Translucent silhouette offset down-right on the **bright white timeline chart** (browser harness render of the shared path pipeline; spider parked via probe — labeled fixture) |
| `dist/nativeshadow-3/5/6/7.png` | Native WKWebView frames, spider over dense dark text and beside dark/bright images — shadow naturally faint on near-black, visible on the lighter "Main article" bar (nativeshadow-5) |
| `dist/imgfx-probe-word-0/1/2.png` + crops | Native WKWebView: **magenta "art" reaction** (`#ec87bf`, stroke style) — onset with the exact word "art" highlighted and the contacting forefoot, mid, and post-fade restored text |
| `dist/word-green-0/1/2.png` + crops | Browser harness: **green "spin networks" reaction** (`#8edeb1`, nodes style, plural form) — onset, fading, restored; triggered naturally through the live pipeline after scrolling to the paragraph |
| `dist/imgfx-probe-bead-0/1/2.png`, `dist/pullrun-*` | Prior-pass bead/word-pull behavior unchanged (regression visible in the same runs) |

Accelerated/diagnostic settings used and labeled: `WEB_CRAWLER_TEST_WORD_FX=1`
(60 % of `select()` calls prefer visible special-word targets) for the native
reaction bursts; the green browser reaction was triggered by scrolling to a
known paragraph and letting the live pipeline react (fixture-assisted, real
rendering). One normal-timing observation: the unhooked native `pullrun`-style
runs show ordinary words producing no reactions.

## Commands

```
node tests/engine.cjs
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
./scripts/test.sh
WEB_CRAWLER_TEST_IMAGE_FX=1 WEB_CRAWLER_TEST_WORD_FX=1 /tmp/ImageFXProbe "$PWD/dist/imgfx-probe"
dist/HostApp.app/Contents/MacOS/HostApp "$HOME/Library/Screen Savers/Web Crawler.saver" "$PWD/dist/nativeshadow" 20 8 6
```

## Limitations (this pass)

- Full-screen `ScreenSaverEngine` activation remains unverified (sandbox
  launcher exits 137); all captures are windowed-host or browser.
- Shadow legibility over near-black article background is inherently low
  (per spec); the bright-surface capture is browser-rendered (shared code
  path, fixture-parked spider), and native dark-surface frames show the faint
  case — no native frame happened to catch a spider fully on a bright image.
- Only two of the four dictionary categories have rendered captures (magenta
  stroke, green nodes); cyan arcs and amber strokes are covered by the render
  smoke check (finite, correct style fields) but not photographed.
- Reaction triggers in default settings depend on article vocabulary and foot
  placement; short unhooked runs may show none (observed).
- No measured perf delta beyond path-count bounds (≤ +11 shadow paths and
  ≤ 3 reaction path groups per frame); no dedicated timing run for this pass.

---

# Motion pass: leg roles, word pull, color bead (2026-11-29)

Implements `MOTION-PASS.md` end to end. Before-state references inspected:
`dist/final-text-1.png`, `dist/final-egg-2.png`, `dist/imgfx-probe-grip-1.png`,
`dist/imgfx-strand-zoom.png`, `references/balanced-spider.png` and the two
storyboards.

## 1. Leg roles and weight transfer (`engine/spider.js`)

- **Feelers**: the attachment anchor is now scored — front socket preferred
  (`socketBias [0, 0.55, 1.6, 2.6]·unit` added to hip distance), so a reachable
  front foot probes the target instead of "any nearest leg". Engine check
  asserts `anchorLeg.socket ≤ 1`.
- **Turn before reach**: a walking spider only transitions to INSPECT when the
  target is within ~57° of heading (or nearly reached) — the thorax turns
  first, planted feet follow across successive steps (they stay fixed in
  document coordinates, so the pose reads from intent, not a radial reset).
- **Distinct footholds**: during one support-group step, a target already
  claimed by another foot is not claimed again — the second foot takes its
  nearby resting point instead. A broad image still provides several footholds
  because feet land at independent rest/hold points inside its bounds.
- **Weight transfer**: render-only shift toward the planted-foot centroid
  (≤ 0.05·unit, smoothed at 5/s) added to the cosmetic body offset — feet and
  IK anchors never move with it.
- **Rescue scheduling**: routine recovery plants at most 2 feet per frame
  (urgent single-foot rescue unchanged, staggered), so a scrolling page cannot
  make all feet chase at once. IK stays clamped (`ik.js` untouched).

## 2. Word pull and scroll choreography (`overlay.js`, `engine/scene.js`)

- **One shared selection**: at contact (INSPECT/ATTACH of the lead spider) the
  overlay resolves **one complete visible word** of the target's text node via
  a DOM `Range` built from the cached node + start offset, accepting it only
  when `getClientRects()` yields exactly one visible rect (wrapped/ambiguous
  selections are rejected and the legacy fallback applies). The selection
  `{targetId, text, dx, dy, w, h}` is cached per target id, cleared when
  targets are rebuilt or the page changes, and validated by the engine
  (`wordFor`: same id, same page serial, text still present).
- **Exact-word fragment**: `scene.tear` uses the shared selection — fragment
  text is the selected word, spawned at the word's own rect
  (`dx/dy/ww/wh` relative to the live target rect), starting at the rendered
  font size (word height → per-fragment font in the effects tuple; overlay
  paints at that size). Scale 1.02–1.18, rotation ±0.08 rad, drift ≤ ~34 px,
  life 1.0–1.35 s — the eye can connect fragment and source and adjacent lines
  are not covered. The torn highlight now outlines **only the word**.
  Without a selection (native generated-document fallback, or rejection) the
  deterministic glyph-layout slice still applies.
- **Choreography**: on extracting a text target the spider requests a bounded
  scroll hold (`requestScrollHold`: clamp 0.2–1.2 s ≈ settle + tension +
  release). The overlay pauses the pacer while `scene.scrollHoldActive()` —
  the pacer is dt-driven, so no backlog accumulates and scrolling resumes
  smoothly from the held position. One hold is shared across spiders: lead
  priority (only the lead may extend ≤ +0.3 s), 5 s cooldown after each hold,
  release on aborted extraction, page change or reset. Silk tightening, rear
  brace (weight shift + planted rear feet) and the word lift follow the
  suggested 100–200 ms / 200–400 ms / quick-release / ~1 s fade timing.

## 3. Color bead along silk (`engine/scene.js`, `engine/renderer.js`)

- One bead per active sample strand replaces the fixed mark. The strand anchor
  is stored relative to the live image rect (tracks scroll), the bead
  originates at that sampled edge and travels along the drawn strand to the
  **nearest knee joint**, evaluated each frame from current endpoints (spider
  motion and page scroll included). On arrival the joint hinge is tinted with
  the sampled color for 0.5 s (`leg.beadInk/beadUntil`), then the strand
  retracts (0.78→1.0) and fades. Bead = dark casing diamond + sampled-color
  center; a colorless image gets the restrained fallback accent `#7fc4c9`.
  Grip marks remain static foot diamonds — visually distinct. No pixel reads
  during animation; thread lifespan/cleanup/vector format unchanged.

## Deterministic checks added (`tests/engine.cjs`, seeds 97/99/83)

- Exact-word pipeline: selection accepted/stored; stale-target selection
  rejected; `tear` produces the exact word with the word rect, life ≤ 1.4 s
  and zoom ≤ 1.25; fallback slicing still bounded within the target; word +
  hold invalidated by page change.
- Scroll hold: requested on extraction, second spider denied, lead extension
  ≤ +0.3 s, expiry, cooldown enforced.
- Front-foot anchor; strand anchor on the image boundary and not collapsed;
  strand carries a joint; neutral image sampling uses the fallback accent.
- Existing suites still pass (gait support with rescue/pair exceptions,
  planted-foot stability, scroll glue, lifecycle, multiple viewports/deltas).
  Determinism baseline moved by design (turn gate + anchor scoring changed
  motion paths): tears 579, threads 1024, revisions 111.

## Native evidence (windowed WKWebView host — not ScreenSaverEngine)

- **Word pull, normal timing** (no hooks, seed/pace default): HostApp burst
  `dist/pullrun-0..23.png` with 2 s diagnostics. Timeline shows the scroll
  hold and smooth resume with no catch-up jump:
  `t1–t3 scrollY 1156 (engine time advancing) → resume 1650 → …`; further hold
  windows at scrollY 2005 (t10–t14) and 2549 (t15–t18); tears/fragments/grips
  counters advance; `dist/pullrun-4.png` shows the spider walking across the
  bright timeline chart while the page scrolls (silhouette at playback size,
  asymmetric pose, rear brace). Browser close-up `dist/pull-0/1.png` +
  crops show the exact word `BC)` lifted at rendered size from its masked
  source slot (age 0.02 → 0.42).
- **Live choreography trace** (browser probe): `state=EXTRACT hold=1
  scrollY=936` held ~1.6 s across samples, tear at release, then
  `scrollY 936 → 980 → 1229` (eased resume, no jump); fragment
  `{text:"organizing", life:1.09, zoom:1.13, word-font:true}`; a second pull
  selected `-based` from a link-containing chunk (words in links resolved).
- **Bead departure/mid/arrival**: `dist/imgfx-probe-bead-0/1/2.png`
  (+ crops), one strand, sampled ink `#ad9c8b` logged at detection, frames at
  +0.05/+0.5/+0.95 s. Bright image case (artifacts collage); dark cases from
  the previous pass remain valid (`dist/imgfx-strand-zoom.png`,
  `dist/imgfx-strand1-zoom.png`). Accelerated hook
  (`WEB_CRAWLER_TEST_IMAGE_FX=1`) identified separately from the unhooked
  `pullrun` above.
- **Transition**: accelerated HostApp run completed
  `Ancient Egypt → The Starry Night`, no error events; engine checks prove a
  second spider cannot prolong the hold and the hold clears on page change.
- **Start/stop, resize, small preview**: `scripts/test.sh` (PlayerProbe live
  start/stop, NativeProbe three preview cycles, resize mid-run in the engine
  suite) passed once after the final build; overlay geometry queries stay out
  of the per-frame loop (word Range resolution is event-gated per contact).

## Commands

```
node tests/engine.cjs
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
./scripts/test.sh
dist/HostApp.app/Contents/MacOS/HostApp "$HOME/Library/Screen Savers/Web Crawler.saver" "$PWD/dist/pullrun" 20 24 2
WEB_CRAWLER_TEST_IMAGE_FX=1 /tmp/ImageFXProbe "$PWD/dist/imgfx-probe"
WEB_CRAWLER_TEST_SCROLL_PACE=14 dist/HostApp.app/Contents/MacOS/HostApp … 60
```

## Limitations (motion pass)

- Full-screen `ScreenSaverEngine` activation remains unverified (sandbox
  launcher exits 137); all motion evidence is windowed-host or browser.
- Normal-timing bead observation: the unhooked `pullrun` captured natural
  grips (`grips=1` at t22) but no bead — at default chance 0.3 / cooldown 18 s
  a short run is unlikely to include one; bead timing evidence uses the
  accelerated hook, normal-timing evidence covers the word pull instead.
- Bead and grip marks are small by design; single-frame legibility of the
  bead over busy imagery at 1× is limited (three-frame sequence + ink log
  carry the evidence).
- The scroll-hold timeline rows mix hold windows with the pacer's natural
  rests; the browser trace with the `hold=1` flag isolates the hold itself.
- No video clip; timestamped frames + counters as before.

---

## Follow-up: image surface interactions (2026-11-29, later pass)

Implements BRIEF.md §"Follow-up: image surface interactions". Before-state
references inspected: `dist/final-egg-4.png`, `dist/final-text-1.png`.

**Implementation**

- **Image grip marks** (`scene.noteGrip`): when a planted foot's target is a
  real image target (`scene.isImage` = tracked target with no text — overlay
  `img` targets only), a tiny diamond ring is drawn at the foot position,
  anchored relative to the image rect (follows scroll), tinted by the cached
  `target.color` from `overlay.js sampleImage()`, over a dark casing ring for
  contrast. Life 0.8–1.2 s, alpha fades linearly, at most 3 concurrent
  (`shift()` bound). Drawn in `Crawler.vectors` before body/legs so it sits
  behind strokes; shared path tuples keep the native fallback consistent.
- **Silk sampling** (`scene.sampleImage`): when a foot lands on an image and
  `canSample()` (silk enabled, ≥`sampleCooldown` 18 s + rand 8 s since last,
  < 2 sample strands alive) and `random() < sampleChance` (0.3), one temporary
  strand attaches from the spider to the **nearest boundary point of the image
  rect** (never the interior — a first implementation bug where the anchor
  collapsed onto the spider when it stood on the image was found and fixed).
  The strand extends (~0.22 s), holds with one tiny color-mark ring at 24 %
  along the strand using the cached `target.color`, then retracts over the
  final 40 % of its 1.1–1.6 s life. Counter `scene.samples`.
- No per-frame pixel readback: `sampleImage()`'s cached 12×12 result is reused;
  no DOM queries, no canvas taint, no network, no thumbnails, images untouched.
- Cleanup: grips and strands are cleared by `resetExternalPage()` (page
  change/transition), by the per-frame expiry/`byID`/`hidden` sweeps, and by
  `resize()`; text extraction, scrolling, egg lifecycle untouched
  (`tear()` still rejects text-less image targets).
- Test-only hook `WEB_CRAWLER_TEST_IMAGE_FX=1` (`window.crawlerImageFast`):
  chance 0.9, cooldown 4 s, 50 % of `select()` calls prefer visible image
  targets, grip life extended to 2.5 s for snapshot capturability. Engine
  semantics unchanged without the hook.

**Deterministic checks** (added to `tests/engine.cjs`, seed 83)

- Image vs text target detection; grip recorded with sampled ink and
  target-relative offset; grip bound ≤ 3; grip fades within life; grips and
  strands cleared on page reset.
- `sampleImage` rejects non-image targets, enforces cooldown and the 2-strand
  bound, anchors strictly on the image rect boundary.
- `tear()` on an image target produces no tears/fragments.
- Missing-image recovery: removing the image via `setExternalTargets` drops
  its grips on the next advance; a stale `spider.target` recovers to RECOVER
  with null target; a later image target is valid again.
- Full existing suite still green (`node tests/engine.cjs`: tears 453 /
  threads 793 / revisions 107 unchanged — image effects consume no RNG in the
  default path).

**Native WKWebView evidence** (windowed host; **not** full-screen
ScreenSaverEngine)

| File | Shows |
| --- | --- |
| `dist/imgfx-grip-zoom.png` (from `dist/imgfx-probe-grip-0.png`) | Grip ring at a planted foot on the **bright** Egypt map image (teal ring, dark casing, map-sampled ink) |
| `dist/imgfx-probe-grip-1.png` | Second grip capture |
| `dist/imgfx-strand-zoom.png` (from `dist/imgfx-probe-strand-0.png`) | Tiny color mark ring on the **dark** petroglyphs image, spider legs planted on it, text extraction running concurrently |
| `dist/imgfx-strand1-zoom.png` (from `dist/imgfx-probe-strand-1.png`) | Silk strand anchored to the bottom edge of the **dark** statue image near its caption |
| `dist/native-strand-crop.png` (from `dist/native-imgfx-23.png`) | Strand + anchor tick + color mark on the **bright** gold axe image (HostApp burst) |
| `dist/native-imgfx-4b.png` region of `dist/native-imgfx-4.png` | Spider over dense text with dark/bright images in frame (no effect false-positives) |

Captured via `tests/ImageFXProbe.swift` (real `ArticlePlayer` + `crawlerTick`
pump at 30 Hz, snapshot on detection via `crawlerSnapshot:`) and via HostApp
bursts with `WEB_CRAWLER_TEST_IMAGE_FX=1`. Diagnostics counters observed:
`grips` up to 2 concurrent, `samples` 3 in one 150 s hooked run (chance 0.3
default ⇒ far rarer unhooked: one native unhooked-equivalent run showed
`grips=2, samples=1` in 62 s at default chance but test cooldown — default
cooldown 18 s makes sampling roughly ≤ once per 18–26 s even when landing on
images).

**Transition & cleanup**: accelerated HostApp run completed
`Ancient Egypt → DNA` (loading breadcrumbs, no errors); engine checks confirm
grips/strands cleared on `resetExternalPage`; `scripts/test.sh` full suite
(including PlayerProbe live start/stop and three preview cycles) passed once
after the final build.

**Commands**

```
node tests/engine.cjs
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
./scripts/test.sh
WEB_CRAWLER_TEST_IMAGE_FX=1 /tmp/ImageFXProbe "$PWD/dist/imgfx-probe"
WEB_CRAWLER_TEST_IMAGE_FX=1 dist/HostApp.app/Contents/MacOS/HostApp … "$PWD/dist/native-imgfx" 26 24 2
WEB_CRAWLER_TEST_SCROLL_PACE=14 dist/HostApp.app/Contents/MacOS/HostApp … 60
```

**Limitations (this follow-up)**

- Full-screen `ScreenSaverEngine` activation still unverified (sandbox
  launcher exits 137); all evidence above is windowed-host or browser.
- Grip rings are deliberately small (≈2–4 px radius); legibility over busy
  imagery on a physical display not verified.
- Sampling rarity in default settings means a casual observer may wait tens of
  seconds between sampling events; this is per spec ("rarer than ordinary
  walking") but makes unhooked captures impractical.
- The `ImageFXProbe` harness and `WEB_CRAWLER_TEST_IMAGE_FX` bias are test
  scaffolding; neither ships as behavior (hook only active with the env var).
- No measured perf run for this follow-up specifically; the effects add ≤ 3
  grips + ≤ 2 strands of path tuples per frame (bounded), and the previous
  pass's 90 s measured run bounds the per-frame cost of the same pipeline.

---

# Spider art & animation refinement — results

Date: 2026-11-29 · Branch: working tree (no git repo by instruction) · Build: Command Line Tools, `scripts/build.sh`

## What was implemented

Per `BRIEF.md`, executable specification wins over generated art. All changes are
procedural; no image assets shipped.

**Art (`Resources/web/engine/renderer.js`)**

- Legs: each segment drawn as a **tapered outlined strut** — a closed quad
  (pale-gray stroke, `#12181c` fill) over a dark casing line, hip `2.0·weight`
  → knee `1.0·weight`, knee `0.95·weight` → foot `0.34·weight`. Small diamond
  **hinge** at every knee (`#dbe5ec`, dark fill) and a delicate V **claw** at
  every foot oriented along the lower segment.
- Body: compact faceted **thorax** (pale outline `#f2f7f9`, dark fill, central
  seam + transverse facet line), **narrow waist** bar, and a **tapered kite
  abdomen** (`#d3dfe6` outline, dark fill) with central seam, two cross lines
  and two subtle facet strokes. No face, hair, cables or decorative particles.
- Selective accents: gripping anchor leg and its foot take the spider's
  interaction tint; exactly one knee per spider (`socket 2, side 1`) carries a
  rare cyan `#7de1eb` ring; target-gripping feet tint `#9ed5c5`. No broad glow.
- Cosmetic body offsets (`leanX/leanY/dip`) are applied to the drawn body and
  hips only — planted feet and IK physics stay in document space, so leaning
  never slides feet.
- Eggs keep the wireframe vocabulary, now scale in over the first 18 % of
  incubation and render slightly translucent (secondary to adults).

**Motion (`Resources/web/engine/spider.js`, `scene.js`, `overlay.js`, `NativeRenderer.swift`)**

- **Staggered swings**: within a moving support group, legs start 0–0.12 s
  apart (`side·0.03 + socket·0.03`); the front inspection pair reaches as a
  pair with 0.02/0.085 s stagger. Alternating groups preserved.
- **Planted feet in document coordinates**: the overlay and the native fallback
  renderer feed the per-frame scroll delta to `scene.noteScroll()`; planted
  feet and in-flight step endpoints shift by that delta every frame, so feet
  stay glued to content under scroll and re-plant only when stretch exceeds
  `1.02·unit`. Scroll jumps > 300 px are ignored (treated as page context
  change; feet re-plant naturally).
- **IK safety**: swing feet clamp to `1.08·unit` from the hip; an
  over-stretched planted foot gets an immediate single rescue step (tagged
  `leg.rescue`, counted in `spider.rescues`), keeping every planted foot within
  solver reach. Anchor foot is exempt while gripping (ATTACH/EXTRACT/LAYING).
- **Lean/dip**: body lean lags velocity (`0.052·v`, clamped `0.09·unit`);
  dip envelope rises in ATTACH (0.35), EXTRACT (0.9), LAYING (1.1), bumps on
  landings, and decays at 4.5/s. Render-only.
- **Inspection** reads orient → pause → reach (front pair steps toward the
  target) → contact (anchor leg plants on the target).
- **Extraction** is staged: taut silk at attach, pull ramps in over the first
  ~40 % of EXTRACT and releases before the tear; the tear releases the real
  DOM fragment, followed by a gentle forward recoil.
- **Egg laying** keeps prior semantics (thresholds, cooldown, cap, page-change
  abort); the dip during LAYING plus the egg scale-in give a short readable
  anticipation/release.
- Adult span unchanged: `unit = min(w,h)·0.106·size` ⇒ leg span ≈ 15–22 % of
  the shorter viewport, matching the brief; existing size control intact.

No scheduler changes: `ScreenSaverView.animateOneFrame` → `crawlerTick` remains
the only native frame pump; rAF only in browser preview.

## Deterministic engine checks (`node tests/engine.cjs`)

All previous coverage (lifecycle, caps, cleanup, scroll pacer, tint, bounds,
seed repeatability) passes; gait invariant updated: moving legs share one
support group **except** the deliberate front-pair inspection reach and tagged
rescue steps. New invariants added this pass:

- IK segments stay within `upper`/`lower` after solve; endpoint correction
  ≤ `0.14·upper` (feet are not stranded beyond solver reach).
- Lean bounded by `0.09·unit`, dip ∈ [0, 1.5].
- **Planted-foot stability**: with the body idle, all 8 foot positions are
  bit-identical across 60 further frames.
- **Scroll glue**: `noteScroll(6)` shifts every planted foot by exactly −6 px
  in one frame; a 900 px jump is ignored (`scrollDY === 0`).
- Stagger window ≤ 0.2 s.
- Two more viewports (800×600, 2560×1440) with mixed frame deltas
  (1/120, 1/30, clamped 0.08) keep geometry finite and planted feet within
  `(upper+lower)·1.06`.

Measured worst hip→foot / reach ratio across three scene sizes after the fix
(ad-hoc probe, 900 frames each): **1.020 / 1.021 / 1.034** (was up to 1.466
before the rescue-step fix — a real defect found and fixed during this pass).

Determinism baseline moved by design (new RNG draws from rescue/stagger paths):
tears 453, threads 793, revisions 107 (was 491/861/113 before this pass).

## Rendered evidence

All captures are real native WKWebView host output via `tests/HostApp.swift`
(windowed host — **not** full-screen ScreenSaverEngine), 1440×900 at Retina 2×,
unless marked browser.

| File | Shows |
| --- | --- |
| `dist/final-text-1.png` | Adult over dense body text with interaction mark, silk, full new anatomy |
| `dist/final-egg-4.png`, `dist/final-egg-1.png` | Adult over bright images (Tutankhamun gold mask, petroglyphs photo) — dark casing keeps silhouette readable; `final-egg-4` also shows the smaller hatchling |
| `dist/refine-egg-0.png` | Adult over the white timeline chart image (captured one art tweak before final; same geometry, slightly thinner strokes) |
| `dist/refine-egg-3.png` | Wireframe egg anchored to a text target above the adult (egg drawing unchanged by the later leg/body tweak) |
| `dist/final-egg-2.png`, `dist/final-egg-5.png` | Post-hatch: adult + visibly smaller offspring (cap 2), extraction fragments flying |
| `dist/extract-0/1.png`, `dist/fragment-0/1.png` | Browser harness, timestamped tension → release sequence (below) |
| `dist/refine-frozen2.png` (+ `-crop`) | Frozen close-up of the new art at 1.7× size for anatomy review |

**Normal-speed motion evidence** (browser harness, `?spiders=1`): state polls
at ~0.3 s — `t=23.7 EXTRACT → t=24.3 EXTRACT → t=24.9 fragment airborne →
t=25.5 fragment drifting` (`dist/extract-*.png`, `dist/fragment-*.png`).
Native runs were verified via diagnostics counters (tears/threads/layOk) but
no video clip was recorded; smoothness on a physical display is not verified
(see limitations).

**Planted-foot glue under live scroll** (browser, 22 samples × 250 ms): planted
feet shifted uniformly with scroll (e.g. sample 14→15: scroll +158 px, planted
foot −152 px; sample 19→20 backward re-read: +26 px for −30 px scroll) while
swinging feet followed their step curves — no sliding over content.

**Resize / scheduler**: `resize` event keeps a single frame callback
(`schedulerSame: true`), canvas re-sized, stats continue; engine suite also
resizes mid-run twice (280×180 ↔ 1920×1080). Repeated start/stop: NativeProbe
runs three preview start/stop cycles per `scripts/test.sh` run.

**DOM interaction / transition**: PlayerProbe live phase PASS inside
`scripts/test.sh` (real DOM attachments, extraction, snapshot); accelerated
HostApp run (80 s, `WEB_CRAWLER_TEST_SCROLL_PACE=14`) completed a full page
transition, `playback-history.jsonl` loading sequence
`Ancient Egypt → Artificial intelligence` (no immediate repeat), with healthy
per-second diagnostics throughout.

## Measured run (90 s, native host, cap 1, no test hooks)

Same method as the pre-change baseline (sampled `ps` every 5 s on the HostApp
process; WebKit subprocesses sampled once at the end via `ps pcpu/rss`):

| Metric | Baseline (pre-refinement) | After refinement |
| --- | --- | --- |
| Host CPU | 1.3–3.3 % (one 6.3 % sample), mean ≈ 2.0 % | 1.5–3.4 % (one 6.7 % sample), mean ≈ 2.3 % |
| Host RSS | 93.9–98.8 MiB | 94.1–99.2 MiB |
| WebKit subprocess CPU (lifetime avg) | 98.4 % | 94.9 % |
| WebKit subprocess RSS | 590.2 MiB | 590.3 MiB |
| Targets measured | 8,083 | 8,078 |
| Tears / threads / visited | 4 / 1 / 6 | 1 / 0 / 3 |

Unmeasured: per-frame JS heap in the native host (not exposed), display
refresh smoothness (no physical full-screen display in this sandbox),
GPU time. Engine time ran 59 s of the 90 s wall clock because the scene
suspends while the pacer scrolls (existing behavior, unchanged).

## Commands and settings actually used

```
node tests/engine.cjs
./scripts/build.sh && ./scripts/install.sh && ./scripts/validate.sh "$HOME/Library/Screen Savers/Web Crawler.saver"
./scripts/test.sh
node scripts/dev-serve.js                       # port 8765, harness ?spiders=N&size=N
dist/HostApp.app/Contents/MacOS/HostApp "$HOME/Library/Screen Savers/Web Crawler.saver" "$PWD/dist/final-text" 38 3
WEB_CRAWLER_TEST_LIFECYCLE=1 dist/HostApp.app/Contents/MacOS/HostApp … "$PWD/dist/final-egg" 30 6
defaults -currentHost write local.finnguyen.web-crawler count -int 2   # cap 2 to observe reproduction
WEB_CRAWLER_TEST_SCROLL_PACE=14 dist/HostApp.app/Contents/MacOS/HostApp … 80
```

Options: defaults except cap overrides noted; lifecycle hook
(`WEB_CRAWLER_TEST_LIFECYCLE=1`) sets threshold 2 / cooldown 8 s / incubation
6 s for captures only. Preferences were restored to `count = 1` afterwards.

## Files changed

`Resources/web/engine/renderer.js`, `engine/spider.js`, `engine/scene.js`,
`Resources/web/overlay/overlay.js`, `Sources/NativeRenderer.swift`,
`Sources/ScreenSaverView.swift` (diagnostics frame counter),
`tests/HostApp.swift` (diagnostics logging + burst), `tests/engine.cjs`
(new invariants), `scripts/dev-serve.js` (harness `spiders`/`size`/`eggfast`
params). `docs/`, `HANDOFF.md`, `PROGRESS.md` documentation.

## Honest limitations

- Full-screen `ScreenSaverEngine` activation (idle/password path) remains
  unverified — the launcher exits 137 in this sandbox. Windowed-host evidence
  only, as stated in the brief.
- No physical display: motion smoothness, knee-flip readability at speed and
  Retina legibility were judged from static frames + deterministic invariants,
  not from watching the running saver.
- Egg-frame capture `dist/refine-egg-3.png` predates the final leg/body width
  tweak; the egg itself is drawn by unchanged code, but no final-build frame
  happened to catch the egg before hatching (incubation 6 s vs 12 s snapshot
  spacing). Reproduce with `WEB_CRAWLER_TEST_LIFECYCLE=1`, cap 2.
- No video clip recorded; motion evidence is the timestamped state/screenshot
  sequence above plus the deterministic gait tests.
- The legacy native fallback renders the same path tuples but its output was
  not visually re-reviewed this pass (it has no article scroll glue issue: its
  scroll delta is fed through the same `noteScroll` call).
- WebKit subprocess CPU/RSS sampled once per run (lifetime average), not a
  time series.

## Follow-up: egg visibility diagnosis (2026-12-01)

- Current effective preference from `defaults -currentHost read
  local.finnguyen.web-crawler` is `count = 1`. The ordinary preferences
  domain reports `count = 2`, but `ScreenSaverDefaults` does not read that
  domain.
- `scene.canLayEgg()` and `scene.layEgg()` reject laying when spider count is
  at the configured maximum. Thus cap 1 prevents the egg from appearing. Use
  cap 2 or 3, with Spider eggs enabled, then restart the preview/saver.
- Playback diagnostics last written 2026-11-30 show `cap:1`, `layAttempts:0`,
  and `eggs:0`. No fresh native-host check was performed after this diagnosis.
- This finding does not invalidate the earlier cap-2 lifecycle tests; it
  explains why the current default/effective setting displays no egg.
