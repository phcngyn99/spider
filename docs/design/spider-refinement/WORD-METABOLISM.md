# Word metabolism: temporary movement and body effects

Status: design prepared for review; not sent to OpenCode.
Date: 2026-11-29

## Intent and scope

Eating a meaningful word should visibly change how the spider moves for a short time. The experience should suggest an autonomous creature metabolizing information. Preserve its restrained mechanical silhouette and natural articulated gait. No score, HUD, floating status labels, audio, permanent upgrades, or new dependencies.

The user endorsed temporary semantic effects such as energy increasing speed and gravity producing heavier movement. The exact vocabulary, numbers, visual treatment, and conflict rules below are proposed implementation defaults, not previously approved tuning.

Touch and consumption remain distinct: touching a special word retains the current short local reaction; successfully extracting that exact word activates a temporary body state. An ordinary footstep must never grant a movement buff.

## Current implementation evidence

Inspected source on 2026-11-29:
- Resources/web/config.js defines four special-word categories and options.speed values 0.7, 1, and 1.35.
- Resources/web/engine/scene.js: wordFor resolves the selected word; specialWordFor performs matching; contact reactions are bounded. tear currently returns early for invalid targets or a full fragment pool, then creates an exact-word fragment where available and increments tears.
- Resources/web/engine/spider.js: EXTRACT invokes scene.tear and enters RECOVER. Walking velocity combines unit, pace, configured speed, destination distance, and turn angle. Several step durations independently divide by configured speed.
- Resources/web/engine/renderer.js draws shared vector paths, shadows, contact effects, and knee color beads.
- Resources/web/overlay/overlay.js supplies actual DOM word geometry and page lifecycle integration.

Critical integration issue: entering RECOVER is not proof that extraction succeeded. Activate metabolism only after a successful fragment creation. The current fallback can extract a text chunk; do not search that chunk for a convenient keyword and claim the spider ate it.

## Approaches considered

1. Color-only reactions: cheapest, but does not fulfill the requested behavioral consequence.
2. Temporary semantic states: selected design. Clear causal link, bounded tuning, easy visual verification.
3. Permanent attributes, stacking buffs, and evolving skill trees: much larger scope and risks runaway speed or visual clutter. Excluded from this pass.

## Proposed effect dictionary

| State | Exact words, with explicitly supported regular plurals | Walking multiplier | Total duration | Visual behavior |
| --- | --- | --- | --- | --- |
| Energized | energy, photon, electric, acceleration | 1.25 | 8 s | Cyan pulse travels along thorax and abdomen seams; slightly quicker steps |
| Weighted | gravity, mass, inertia | 0.78 | 8 s | Amber lower seams; body settles subtly; slower deliberate steps |
| Focused | neural, algorithm, intelligence, computation, network | 1.10 | 7 s | Green segmented trace along body struts; same normal destination policy |
| Pigmented | art, painting, pigment, color, colour, sculpture | 1.00 | 9 s | Muted magenta/ochre seam tint; no speed change |

Unlisted words produce no metabolism state. Do not force every existing contact keyword into a movement effect. Keep the dictionary explicit and editable beside existing vocabulary; keep contact-category colors independent of metabolic meaning. For example, gravity may retain cyan contact arcs, then transition to amber when consumed.

Match case-insensitively after boundary punctuation normalization. Accept only documented plural forms using explicit aliases or carefully bounded matching. Never match substrings: art/artificial and mass/massive must remain distinct. Ambiguous phrases and multiword fragments grant no state unless an exact consumed token is independently known.

## Consumption choreography

1. Existing contact reaction and inspection play normally.
2. The spider braces and extracts the selected word through the existing EXTRACT action.
3. On confirmed extraction, send a tiny accent along the anchored leg toward the thorax, then activate the matching seam pattern. Reuse current geometry; do not create a second fragment or strand unnecessarily.
4. Ramp the walking multiplier from its current value toward the new target over 0.8 s. Do not accelerate the extraction recoil or snap velocity.
5. Keep the effect identifiable during normal walking. Use a low-amplitude pulse at approximately 0.6–1 Hz, never flashing.
6. During the final 1.5 s, ease multiplier and color back to their neutral state.

Durations include entry and exit. Use simulation time, not wall-clock timers. Pausing the screensaver freezes remaining duration; stop/destroy clears the state. A fresh start begins neutral.

## State ownership and conflicts

Each spider owns at most one active metabolic state and one current interpolated multiplier. No global effect applied to all spiders. No intensity stacking or duration accumulation.

A different qualifying word replaces the current state using a smooth transition from current displayed color and multiplier. The same state does not refresh its deadline while active. After expiry, allow a 3 s per-spider refractory period before another activation. Consumption during that period still extracts normally.

Deduplicate by successful extraction event identity. Ordinary target invalidation or scrolling must not cancel a body state already earned; it must not retain a DOM node reference. Page replacement clears states with a short visual fade if the existing lifecycle permits it, otherwise resets safely. Resize retains duration and recomputes geometry. Offspring start neutral; reproduction thresholds and population limits stay unchanged.

Suggested bounded state data: kind, ink, start, expiry, transition origin multiplier/color, current multiplier, refractory deadline, last applied extraction identity. No growing history or per-word map is needed for metabolism.

## Locomotion contract

Apply the multiplier to desired WALK velocity before existing acceleration smoothing. Do not mutate user preferences, unit, pace, frame rate, global dt, or state-machine clocks. Default combined configured-speed × metabolic multiplier range is 0.546–1.6875; preserve existing distance deceleration and turn braking after composition.

Coordinate normal step timing with effective walking speed so energized movement does not slide planted feet. Keep rescue steps and safety limits conservative. Clamp any derived step durations to valid values established from the existing gait and short visual probes. Do not blindly scale every duration: inspection, extraction, egg laying, incubation, scroll holds, and fragment lifetime stay unchanged.

Keep analytical IK, reachable target clamps, alternating support groups, smooth turning, edge recovery, and two-rescue-per-frame bound. Weighted body offset is render-only, at most 0.03 × unit, and must not shift planted feet or shadow contact anchors. Preserve silhouette and eight recognizable legs.

Pigmented is intentionally a cosmetic state. Do not increase gait speed merely to make every state different.

## Rendering contract

Use the existing vector rendering pipeline so browser/WKWebView and native fallback remain consistent. Tint selected internal seams or small joint details; retain neutral outer body and leg outlines for readability. No solid neon body fill, bloom, aura disc, permanent trail, large particle cloud, or new overlay UI.

At most six additional vector paths per spider at any instant; prefer tinting existing paths. Respect opacity and small-preview scaling. Preserve underlying image-sampled color and restore it after expiry rather than overwriting spider.color permanently. Define layering clearly: neutral silhouette, underlying sampled tint, metabolic seam accent, transient knee-contact accent. All render coordinates must remain finite.

No additional requestAnimationFrame loop, timeout chain, DOM scan, or per-frame text matching. Match only when extraction commits. Reuse the current engine clock and cleanup paths. Debug-only state text is allowed in existing diagnostics and must remain absent in production.

## Verification plan

Keep live sessions short as requested. Use deterministic tests for logic and short real rendering runs for appearance; no new 30-minute soak unless a specific leak concern appears.

Functional cases:
- Contact alone, inspection, failed extraction, full fragment pool, and invalid target grant no state.
- Exact consumed energy/gravity/algorithm/art activate the specified state only on the consuming spider.
- Case/punctuation/plural aliases work; substring and mixed-chunk false positives do not.
- Duplicate extraction events do not reactivate. Same state does not refresh. Different state replaces smoothly. Refractory period works.
- Multiplier remains bounded and returns to exactly 1 after expiry; color restores underlying state.
- Stop/destroy, restart, page change, resize, target removal, and offspring initialization obey the lifecycle above.
- Test one and three spiders with independent states; no extra DOM growth or unbounded effects.

Movement cases:
- Compare seeded neutral, energized, and weighted controlled WALK segments with identical destinations, distances, and headings. Log requested multiplier and measured travel distance; acceleration and turn braking can make short-run distance ratios differ from target ratios.
- Run mixed frame deltas including suspension-sized input through existing clamps. Confirm finite pose, eight legs, planted-foot stability, no edge deadlock, and support-group invariants.
- Verify fastest user setting plus energized and slowest setting plus weighted in small and full-size viewports.

Visual evidence:
- Capture neutral, energized, weighted, and pigmented poses; include close-ups where seam color is visible.
- Capture a timestamped consumption → onset → active walking → fade → neutral sequence.
- Use real DOM words and the genuine extraction pipeline. If a diagnostic fixture positions a spider or selects a target, label the evidence as staged. Also capture normal production behavior.
- Confirm body accent is readable over both bright images and dark text, shadows remain attached, and no abrupt velocity jump appears. Still images alone do not prove gait quality; use a short frame sequence plus position/velocity samples.

Performance/build:
- Run relevant deterministic engine checks and existing scripts/test.sh. Build, install, validate, and verify installed resources match the tested source. Preserve preferences and unrelated files.
- Compare a short identical seeded neutral/active workload after warm-up: actual FPS, render duration, process CPU/RSS including WebKit when available, vector counts, DOM counts, fragments/reactions. Report measurement method and duration. Investigate any repeatable degradation; do not invent a fixed low-power claim.
- Record full-screen ScreenSaverEngine, sleep/wake, and external-display checks only if performed. HostApp evidence does not establish lock-screen behavior.

## OpenCode execution and completion

Before implementation, read HANDOFF.md, MOTION-PASS.md, SHADOW-WORDS.md, and this document. Acknowledge receipt in HANDOFF.md. Inspect current code before editing, since line numbers and lifecycle details may have changed.

Implement the smallest coherent change; avoid a new dependency or broad refactor. Run focused checks, inspect real captures, refine obvious visual problems, then build/install/validate. Update RESULTS.md, HANDOFF.md, PROGRESS.md, and test matrix with actual commands, artifact paths, timing, limitations, and tuning deviations. Do not claim completion from passing logic tests alone.

Acceptance: at least two consumed words cause distinct, bounded movement effects; color and motion clearly communicate the state; all states fade correctly; normal behavior recovers; installed native bundle contains the verified version. No new git repository, security bypass, or undocumented environment change.
