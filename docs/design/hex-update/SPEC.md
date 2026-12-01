# Connected Hex: simple structure, layered motion

Date: 2026-11-29
Status: user-authorized design and implementation brief.

## 1. Intent

Replace the current detailed mechanical spider artwork with a compact square thorax directly touching a hexagonal abdomen, eight simple articulated legs, and expressive effects made from elementary geometry. Complexity belongs in choreography, not structural ornament. Keep real procedural locomotion and genuine document interaction. This is a native screensaver update, not a new application.

The user selected Hex, requested more complex effects assembled from simple things, and explicitly requested that the two body shapes connect. The numbers below are implementation defaults to tune through visual inspection; the geometry and simplicity requirements are mandatory.

## 2. References and precedence

1. references/connected-hex.png: primary approved direction, newly revised to remove the waist gap and connector. Four states and build/flow/fade thumbnails.
2. references/effect-vocabulary.png: earlier visual exploration for dots, lines, arcs and hexagons ONLY. Its separated body/waist is superseded.
3. ../spider-refinement/WORD-METABOLISM.md: semantic grants, durations, movement and lifecycle contracts remain authoritative except where explicitly superseded below.
4. ../spider-refinement/SHADOW-WORDS.md and MOTION-PASS.md: retain document attachment, shadow, exact word extraction and gait requirements.
5. ../spider-refinement/RESULTS.md and root HANDOFF.md: implementation evidence and limitations, not proof of future behavior.

Both PNGs are generated concept illustrations created for this project, not third-party source or actual screenshots. They may contain inaccurate anatomy or presentation decorations. The written requirements override illustration artifacts. Do not reproduce board labels, frames, captions, keyframe diagrams or decorative leader lines in production. No new external code or online assets are required. Review existing notices when moving assets; do not relabel third-party licensing.

## 3. Exact connected-body geometry

Use a single shared local coordinate definition for body fills, outlines, shadow and effects. In design coordinates with head toward negative Y, let q be thorax half-width:
- Square corners: (-q,-2q), (q,-2q), (q,0), (-q,0).
- Hexagon corners: (-q,0), (q,0), (2q,sqrt(3)*q), (q,2*sqrt(3)*q), (-q,2*sqrt(3)*q), (-2q,sqrt(3)*q).
These polygons share the entire edge from (-q,0) to (q,0). No gap, connector, third polygon or neck. Draw the common seam once, not twice. Recenter the combined silhouette before applying the engine's heading rotation; the existing renderer uses forward +X, so map coordinates explicitly rather than rotating only one shape. Translation, lean, dip and weighted offsets apply coherently to both shapes and their shadow.

Choose q so body width is approximately 16–22% of full neutral leg span and body length approximately 22–30%. Preserve current configurable spider span, including preview scaling and offspring growth. Fit proportions by screenshots; do not enlarge the body to make effects easier.

Dark flat interior, thin silver-gray outlines. Optional low-alpha state tint. No internal cross-bracing, triangulation, armor, permanent longitudinal struts, eyes or face. Shared seam and outer perimeter carry state highlights. Idle body must visibly read as just two connected polygons.

## 4. Eight minimal articulated legs

Exactly eight legs, four per side. Each structural leg is one hip-to-knee line plus one knee-to-foot line and a small joint mark. Remove polygonal double-rail struts, claw forks and decorative leg wires. Small contact dots are acceptable. Do not mistake effect routes for extra legs: make effects colored, dotted or transient and visually subordinate.

Retain current analytic two-bone IK, valid reach clamps, alternating support groups, target attachment, turn-before-reach, weight shift and edge recovery. Hip placement may be adjusted to attach visibly to the compact silhouette, but update the actual IK hip definitions coherently. Do not draw a displaced hip with unchanged solved geometry. Feet remain planted while body moves. Preserve all eight distinct legs under walking, turning and inspection; natural overlap may occur transiently but no permanent collapsed leg bundles.

Scale silver stroke width to viewport, with existing Retina handling and small-preview clamps. Hip/knee dots should be tiny, not mechanical bolts. Neutral frame contains no decorative animated particles.

## 5. Primitive grammar and spatial budget

Allowed effect primitives: tiny filled or outlined dots, short line segments, incomplete arcs, small outlined hexagons. Paths and timing may combine them into rich patterns. Avoid smoke, lightning textures, bloom, continuous halos, giant magic circles, HUDs, starbursts and full-screen noise.

Effects normally fit within the spider's leg-span footprint plus a small margin. Intake may extend to its actual consumed word via the feeding leg. No background particle field. Most legs remain neutral; effects highlight only relevant joints and short path sections.

The prior maximum SIX additional vector paths is explicitly superseded for this update. Start with a hard budget of 48 additional effect path tuples per spider, at most 144 across three spiders, and at most 192 extra vertices per spider. This includes metabolism intake, motifs and their dots/hexagons; instrument counts so batching cannot conceal excess geometry. Existing unrelated silk/contact caps remain enforced. If measured cost is excessive, reduce density and arc tessellation first. Do not raise caps silently.

Prefer analytic phase-based positions with fixed arrays or reused scratch storage, not independent particle objects. Arc curves can use bounded polylines supported by both renderers. No per-frame DOM query, repeated text matching, timer chain, extra animation loop, persistent filter or canvas reallocation.

## 6. Shared animation sequence

Keep existing successful exact-word extraction as the sole grant trigger. Touch alone remains the short existing local reaction. Full fragment pool, invalid target or fallback chunk grants nothing. Deduplicate committed extraction identity.

Stage A, intake: about 0.7–0.9 seconds, a short train of 3–5 dots/dashes travels from the consumed word/contact through foot, knee, hip and thorax. Use live limb geometry and the actual consuming leg. Do not create a direct diagonal shortcut across the body. The fragment remains a representation of the actual word.
Stage B, buildup: overlapping the intake end, perimeter markers activate in staggered order over about 0.4–0.7 seconds. Use smooth opacity, no white flash.
Stage C, sustained rhythm: repeat a slow bounded local motif with varied phase. Complexity comes from staggered activation and layered velocities, not simply more objects.
Stage D, decay: final 1.5 seconds, reduce density/opacity and return tint and speed to neutral. No abrupt disappearance or leftover orbit.

Existing durations include ramps; do not add intake time onto durations. Motion multiplier entry remains 0.8 seconds. Use simulation time. Pause freezes phase. Frame-rate differences must not change speed or lifetime.

## 7. Four effect families

### Energized: cyan, x1.25, 8 seconds

A dotted intake activates short perimeter dashes in forward sequence. Two offset incomplete arcs close to the abdomen carry 3–4 moving dots each. Dashes travel around the shared square/hex perimeter, with staggered start phases rather than synchronized blinking. Arcs never become a full enclosure. Keep the body mostly dark; cyan edges should read at full-composition scale. Crawl becomes faster through the existing multiplier, not body shaking or extra limbs.

### Weighted: amber, x0.78, 8 seconds

Three shallow broken arcs descend from beneath the abdomen, each slightly delayed and fading as it moves. Two planted feet may emit at most two expanding thin ripples each, triggered by a new plant event with cooldown, never every frame. Anchor ripples to their document/world contact and scroll correctly; do not drag them with the body. At most three outlined hexagons descend a short distance near the body. Retain render-only settling <=0.03*unit with shadow alignment. No foot ripple for an airborne foot.

### Focused: green, x1.10, 7 seconds

A small network of 5–7 dots joined by short segments forms along the consumed-word intake route. Signals activate nodes sequentially. A sparse square-perimeter sequence then propagates to two or three proximal joints. Branches must be local, have clear endpoints, and fade before becoming visual extra legs. Keep the true eight-leg silhouette silver. Avoid searching unrelated document words to build the network.

### Pigmented: magenta and ochre, x1.00, 9 seconds

Six to ten small outline hexagons travel in two staggered curved streams from the extraction region toward the abdomen. Build the path from a few fixed control points; phase gives motion, no unbounded particle generation. Alternate two sizes and two colors. Hexagons merge/fade on arrival. Two short incomplete arcs suggest migration without forming a halo. Thorax may tint ochre and abdomen magenta, then smoothly restore sampled underlying color. Streams diminish after initial absorption; sustained state uses fewer markers.

## 8. State composition and lifecycle

Keep one metabolism state per spider. Different state replaces smoothly from current visible color/multiplier; same state does not refresh expiry; 3-second refractory interval after expiry. Ordinary words do not change states. No stacking. Offspring begin neutral and inherit the simplified geometry only.

Preserve genuine page-transition resets, pause/start/stop and bounded recovery. Scroll rebuild is not a page change. Existing target-id-set heuristic must be reviewed: visibility or cache membership can change on the SAME page, so a changed target set alone is insufficient proof of navigation. Prefer an explicit page/document generation signal already owned by the overlay. Verify state retention across target rebuild and scroll, and clearing on true page replacement. Never retain detached DOM nodes for an earned body state.

Window resizing retains state duration and recomputes geometry. Deleted source may end source-local intake effects safely but must not revoke an earned state. Stop/destroy clears engine effects, callbacks and transient storage. All displays maintain independent scenes. Keep options, page library, extraction, images, silk, eggs and dismissal intact.

## 9. Source integration map

Inspect current code before editing:
- Resources/web/engine/renderer.js: replace current strut polygons, claw marks, three-part body and mesh seams. Share connected geometry with shadows and motifs. Preserve vector tuple schema understood by native fallback.
- Resources/web/engine/spider.js: inspect hip placement, IK, metabolism phase and intake ownership. Make only changes needed for consistent geometry and bounded event hooks.
- Resources/web/engine/scene.js: exact-word extraction commits, state lifecycle and document generation. Preserve grant invariants.
- Resources/web/config.js: keep vocabulary and user options; add explicit visual budgets/tuning values where appropriate.
- Resources/web/overlay/overlay.js: document identity and word coordinates; no repeated DOM scans.
- Native Swift renderer/fallback consumers: locate through actual source; prove new tuples render compatibly.
- tests/engine.cjs and existing scripts: extend meaningful invariants and run supported build workflow. Xcode app is unavailable by user constraint; use current working build script.

## 10. Implementation order and review checkpoints

1. Record receipt in HANDOFF.md and inspect references/current implementation.
2. Capture neutral current baseline, save outside paths overwritten by build.
3. Implement shared connected body and simple leg rendering. Inspect neutral poses before adding effects.
4. Implement bounded primitive motifs and choreography; maintain existing grant semantics.
5. Resolve lifecycle/scroll identity concerns and shadow alignment; do not conceal bugs with forced state reinjection.
6. Verify all four states, motion, lifecycle, preview and native fallback. Refine visually.
7. Build/install/validate; compare installed assets. Update evidence and handoff.

No new git repository. Preserve unrelated files, preferences and security settings. Do not disturb an active screensaver authentication path.

## 11. Required verification

Geometry: shared seam endpoints coincide exactly in neutral/rotation/lean/weighted/growth/resize poses. Exactly two body polygons, eight structural legs, two segments per leg. No NaNs. Shadow uses same body geometry. Feet and IK maintain invariants; test small previews, standard screen, large viewport and 1/3 spider modes.

Effects: bound tuples/vertices/objects at all phases with all three spiders active. No accumulation after many simulated activations. Verify decay and exact neutral restoration; different-state replacement and same-state no-refresh. Each state must visibly differ in motion pattern, not only hue.

Semantics: touch-only, invalid/full-pool extraction, whole-word aliases, fallback chunks, duplicate events and refractory tests remain green. Check real successful extraction with exact fragment text before grant.

Lifecycle: stop/start, resize, same-page target membership changes, scroll, target removal and genuine page change. No repeated effect grants on stationary feet. Weighted ripples follow document coordinates and expire.

Motion: compare neutral/energized/weighted deterministic routes; validate speed ratios with acceleration/turning accounted for. Check fast setting + energized and slow + weighted. Inspect short timestamped sequences for sliding, snapping and leg readability. Still images alone cannot establish gait quality.

Performance: measure actual rendered frames and frame duration, not rAF invocation rate. Compare matched short runs before/after at equal viewport, settings and seed after warm-up. Sample host CPU/RSS; identify WebKit subprocesses when possible and mark missing measurements. No inference that a missing process means in-process WebKit. Check 1 and 3 active spiders; investigate repeatable added cost and reduce density if needed. Use short live tests and long deterministic simulation; no unnecessary 30-minute run.

Build/install: existing full test suite, build/install/validate, installed source comparison. Preserve all existing options. HostApp/preview proof must not be labeled full-screen ScreenSaverEngine validation.

## 12. Screenshot and motion evidence

Save into a dedicated dist/hex-update directory that later probes do not overwrite. Include:
- Neutral connected body close-up and full composition.
- Four states, each full-body close-up plus full composition.
- A genuine DOM extraction → intake → buildup → sustained → decay → neutral sequence for at least energy and gravity; cover other phases with deterministic evidence.
- Dark text and bright image cases, tiny preview, three-spider composition, and offspring geometry.
- Before/after comparison at matching scale and background.
- Short timestamped movement sequence with state, multiplier, position and velocity recorded outside production rendering.

Fixtures may position spiders or choose a real visible target, but allow actual INSPECT/ATTACH/EXTRACT and successful tear to grant state. Direct metabolize injection is useful only as labeled renderer coverage, not end-to-end proof. Label extended capture timings, staged targets, browser vs native, and production runs. Do not stretch timings silently. No requirement to create video.

## 13. Completion criteria

Deliver connected square+hex silhouette, minimal eight legs, four visibly distinct bounded primitive effects, stable gait/lifecycle, offline native bundle, tested install and honest evidence. Update root HANDOFF.md and PROGRESS.md, docs/test-matrix.md and a new RESULTS.md in this directory. Include exact commands/results, measured metrics, artifacts, deviations and unresolved limitations. The first handoff entry must acknowledge receipt; final entry records completion or blockers.

If any requirement cannot be proven, say so and preserve the evidence gap. Full-screen host, physical sleep/wake and external displays remain unverified unless actually exercised. Passing logic tests alone does not fulfill visual acceptance.

## 14. Leg fidelity refinement from user's mockup

Primary leg reference: `references/user-mockup.jpg`, supplied directly by the user on 2026-11-30. It supersedes any ambiguous generated leg details. The user explicitly said the installed legs look too simple compared with the mockup.

Match these visible traits while preserving the connected square+hex body:
- Eight separate legs, four attached to each lateral side. Clear fan-like spread fore and aft.
- Each leg is exactly two thin, straight silver-gray segments with one small round knee marker. No thick rails, polygon strips, claw feet, decorative wire bundles, or extra segment.
- Make each two-segment path unmistakable: compact body-side hip, clearly offset knee, then long tapered-looking single line to a simple planted endpoint. Use varied knee positions to create the mockup's crisp zig-zag silhouette; do not make every leg a symmetric spoke.
- Preserve the reference's uncluttered thin strokes and ample negative space between legs. At neutral pose, all eight legs should be countable at a glance. During normal gait, support groups may overlap briefly, but geometry should resolve on the next steps.
- Joint marker is a small circular ring/dot, not a large gear or diamond. Endpoint is a simple fine line terminus/contact dot. Keep the spider mechanical and geometric without adding realistic anatomy.
- Keep structural legs neutral silver. Temporary state color may travel along the actual contacting leg and highlight selected joints, but must not permanently recolor all legs or obscure the two-segment structure.

Geometry constraint: don't increase leg count or add decorative struts to imitate reference details. Improve socket fan angles, knee placement, segment proportion, line width hierarchy and joint contrast using existing articulated legs and IK. Hip coordinates used for drawing must be the same coordinates used by IK. If changing socket positions, keep leg lengths/reach limits physically valid, preserve planted feet, alternating support groups and contact targeting. Maintain four legs per side through rotations and resizes.

Acceptance review: compare installed neutral full-body and close-up captures against user-mockup.jpg at comparable scale. Check a full gait sequence, not one pose. Count exactly eight legs and exactly two straight segments plus one small knee each; verify no NaNs, crossings that persist, foot sliding, crawling instability or loss of body attachment. User judgment of visual match remains a subjective check; provide images for review.
