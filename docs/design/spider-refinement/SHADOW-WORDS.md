# Contact shadow and special-word reactions

## Intent
Add depth and meaningful discovery without obscuring the offline article. Preserve the existing eight-leg geometry, gait, image sampling, extraction, eggs, and native lifecycle. These are autonomous effects; no input is required.

## Shadow
Render a neutral, translucent black silhouette underneath the spider, derived from its actual articulated body and legs. Use one consistent light direction (upper left); start with an offset of 3–5 CSS pixels at medium size and opacity around 0.20–0.30, then tune against dark text and bright images. Keep contact feet close to their shadows; lifted legs and body may have slightly larger separation based on existing step/pose state. Avoid a floating duplicate spider, heavy blur, glow, or a rectangular backing plate. Prefer bounded vector passes compatible with both web and native fallback rendering. Do not add full-screen filters or an extra scheduler. Scale offsets with spider size and cap them in tiny previews. Shadow may be naturally faint on near-black surfaces.

## Special words
Use the existing exact-word DOM Range selection and target cache. Match whole words case-insensitively, ignoring surrounding punctuation. Keep a small explicit editable dictionary rather than an NLP dependency:
- Science: atom, quantum, gravity, energy, photon, molecule. Cyan: a short contour pulse or two thin arcs around the word.
- AI/computing: neural, learning, algorithm, intelligence, computation, network. Green: 3–5 small connected nodes appearing locally then fading.
- Engineering: engine, circuit, turbine, bridge, robot, mechanism. Amber: two or three short geometric measurement strokes.
- Art: art, painting, pigment, color, colour, sculpture. Muted magenta/ochre: a tiny local color stroke, without changing the article's styling permanently.
Dictionary and palette must be easy to extend. Do not confuse substrings (art in artificial, atom in anatomy). Match the contacted word, not arbitrary text elsewhere in the element.

Trigger only on a new planted foot contact whose point intersects the visible word rectangle (a small explicit tolerance is acceptable), not proximity or every frame. A contact may queue a short inspection pause only if it fits existing behavior; never force all spiders to stop. Show a subtle word outline, send one restrained accent pulse toward the contacting knee, then fade. Duration 0.5–1.2 seconds. Maximum 3 simultaneous reactions globally, global trigger spacing >=1.5 seconds, same word instance cooldown >=20 seconds. No persistent word recoloring, audio, strobe, screen flash, or unbounded particles. Do not let reactions repeatedly restart while a foot stays planted. Ordinary words preserve current behavior.

Keep geometry attached to the word while scrolling. Drop effects when their source is removed or the page changes. Clear all effects, cooldown references, and caches appropriately on stop/destroy/page replacement. Avoid full DOM scans, Range layout reads, or repeated tokenization in the animation hot path. Native fallback must remain functional when semantic targets are unavailable.

## Verification and delivery
First read HANDOFF.md and MOTION-PASS.md and inspect the current implementation. Update HANDOFF.md to acknowledge receipt, then implement. Add focused deterministic checks for whole-word matching, contact-only triggering, planted-foot deduplication, cooldown/cap enforcement, page invalidation, and cleanup. Verify finite shadow coordinates and unchanged IK/foot positions. Test the existing suite and build/install/validate with current preferences preserved. Keep live tests short, per user request.

Capture actual rendered evidence: shadow on a bright image, shadow over dark text, at least two distinct word reactions, and a before/after fade sequence. A deterministic diagnostic fixture may ensure rare word contacts; label it explicitly and also show ordinary production rendering. Inspect the captures and refine if shadows look detached or effects obscure reading. Record actual timing/resource impact where feasible; never invent numbers or claim full-screen ScreenSaverEngine verification from HostApp. Update RESULTS.md, HANDOFF.md and test matrix with exact checks and remaining limits. Do not stop after writing code: build, install, and inspect outputs. No new git repository or security bypasses.
