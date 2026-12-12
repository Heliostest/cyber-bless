# Shard 3 interaction B

Only scene-local input, presentation and resume behavior change. Cultural claims, objects, sources and public checkpoints stay as reviewed in the [scene audit](../research/2026-10-19-scene-culture-audit.md) and individual scene READMEs. Gesture thresholds and feedback here are product choices. Shared S1–S10 are excluded from the per-ritual totals.

| ritual | finding fixed (category/severity) | what B changes | status |
| --- | --- | --- | --- |
| scottish-first-footing | An edge drop puts the coal beyond touch and disables assistance (logic/critical) | Restore the last inset, collision-free grip on release and before assistance. | fixed |
| scottish-first-footing | The straight guide leads into an obstacle (hint/high) | Guide through reachable doorway and hearth bends, lighting collisions briefly in normal motion. | fixed |
| slavic-wreath | An outside release can block weaving and its button (logic/critical) | Use captured single-pointer weaving with page-end cleanup. | fixed |
| slavic-wreath | Returning to the ring after a drag counts as weaving (recognition/medium) | Invalidate the tap at 12 px peak travel. | fixed |
| slavic-wreath | Weaving can start with a second finger still down (logic/medium) | Cancel on a second contact and wait for all releases. | fixed |
| theravada-water | Releasing off the layer can block the final offering and its button (logic/critical) | Own final taps through the page end and release before completion. | fixed |
| theravada-water | A mostly horizontal swipe pours the pitcher (recognition/medium) | Require 40 px vertically with lateral tolerance of max(20 px, half vertical travel). | fixed |
| theravada-water | A returning drag completes the final tap (recognition/medium) | Reject returning taps reaching 12 px. | fixed |
| theravada-water | Two contacts can submit the final offering (logic/medium) | Cancel the offering on another contact until both lift. | fixed |
| thai-songkran-elders | The gap between two fingers can complete the pour (logic/high) | Reject paired pickup during a pour so the existing controller cancels both contacts. Carry inspection stays enabled. | fixed |
| pucara-rooftop-bulls | A parked platform can disable both the marker and helper (logic/high) | Clamp the retained grip 12 CSS px inside the canvas after dragging or inspection. Assist captures the platform directly. | fixed |
| lanna-sand-pagoda | An in-bounds release can hide the pole marker (touch-tolerance/medium) | Clamp the retained grip 12 CSS px inside the canvas after dragging or inspection. | fixed |
| yeondeunghoe | A downward pull launches the lantern (recognition/high) | Use the object pointer for a 40 px upward push with at most 24 px lateral drift. | fixed |
| yeondeunghoe | A horizontal round trip launches the lantern as a tap (recognition/medium) | Invalidate taps at 12 px peak travel while keeping upward strokes available. | fixed |
| japanese-koinobori | Another downward pull also hooks the weight (recognition/high) | Require rightward dominance and cap perpendicular error at 12 px for the hook. | fixed |
| setsubun-mamemaki | A mostly downward pull opens the sliding door (recognition/medium) | Require rightward dominance and cap perpendicular error at max(22 px, half the projected travel) for the door. | fixed |
| japanese-kendama | The handle requires a direct mesh hit (touch-tolerance/high) | Use the visible handle with 22 px occlusion-aware padding. | fixed |
| japanese-kendama | A fully previewed catch still locks input for 850 ms (hint/medium) | Use release validity for readiness and animate the remaining motion with a 100 ms minimum. | fixed |
| mexican-tortilla-press | The lid knob is difficult to acquire from its marker (touch-tolerance/high) | Preserve assembly hits and add an occlusion-aware 22 px knob and grip margin. | fixed |
| daruma-eye-painting | A swipe from the doll can paint the eye without the brush (recognition/high) | Separate brush strokes, matching eye taps and return acknowledgments. Cancel taps at 12 px. | fixed |
| daruma-eye-painting | The doll seats on tap-sized motion (success/medium) | Increase held height and require 12 px downward travel before seating. | fixed |
| barcelos-clay-rooster | A 6 px brush move paints the rooster (success/high) | Align the handle guide to the brush tip. Require 12 px motion and a visible paint patch hit with 18 px tolerance. | fixed |
| sorbian-painted-egg | A short brush move paints well before the marker (success/medium) | Align the handle guide to the brush tip. Require 12 px motion and a visible paint patch hit with 18 px tolerance. | fixed |
| mexican-metate | Following the moving stone fails the vertical test (recognition/high) | Project the two grinding paths into screen-space arrows and accept those axes or straight vertical strokes. | fixed |
| mexican-metate | The marker sits close to the exact pickup edge (touch-tolerance/medium) | Center the pickup and add a visible 16 px margin. | fixed |
| mezuzah-doorpost | The alignment motion points much more up than right (recognition/high) | Project the case motion to set the alignment arrow and accept both the diagonal and rightward strokes. | fixed |
| tibetan-water-bowls | Each pour starts almost on top of its destination (touch-tolerance/high) | Each bowl uses a projected 20 px tilt stroke with 12 px cross tolerance and continuous tilt preview. | fixed |
| brat-bride-cloth | The single right arrow conceals an area-coverage task (hint/high) | Show bidirectional sweep feedback and live coverage against the 82% goal. Move the cue to the least covered strip. | fixed |
| brat-bride-cloth | A fast stroke past the hem can paint nothing (recognition/medium) | Clip segments to the fabric and preserve rollback for cancellations and outside releases. | fixed |
| crane | A long excursion can count as a fold tap (recognition/medium) | Reject fold taps at 12 px peak movement without changing lift. | fixed |
| crane | Leaving mid-fold loses up to three completed folds (logic/medium) | Save only settled paper forms via scene variants. Restore the form before posing the sheet. | fixed |
| crane | The fold guide omits the four-tap count (hint/low) | Append a numeric fold counter to the localized cue. | fixed |
| phuang-malai | Four cluster drops share one unchanged step indicator (hint/medium) | Number each localized active cluster cue alongside the existing seating and impact feedback. | fixed |
| phuang-malai | Leaving during stringing loses up to three accepted clusters (logic/medium) | Save the seated cluster count and restore the corresponding ring positions and scale. | fixed |
| st-brigids-cross | The first three folds leave the same cue and dots (hint/medium) | Number the localized bundle guide as each new folded arm appears with impact feedback. | fixed |
| st-brigids-cross | Partial weaving disappears on resume (logic/medium) | Save and restore completed bundles independently of public checkpoints. | fixed |
| lantern | The first 1.6 seconds advertise a missing writing option (hint/medium) | Use the existing localized hanging instruction when writing is deferred and show the plaque guide immediately. | fixed |
| lantern | A drag back to the lantern lights it as a tap (recognition/medium) | Reject lighting taps reaching 12 px displacement. | fixed |
| votive-candle-catholic | A returning swipe lights the wick as a tap (recognition/medium) | Reject wick taps at 12 px peak travel, keeping the 22 px pickup margin. | fixed |
| balinese-canang-sari | A second finger freezes translation without providing rotation (logic/medium) | Cancel paired flower touches until both lift. Enable yaw inspection while carrying the tray. | fixed |
| balinese-canang-sari | Canceling the tray restores an obsolete lift hint (hint/low) | Restore the current tray placement hint on cancellation. | fixed |
| chinese-ruyi-scepter | Empty-space presses raise the scepter (logic/medium) | Animate lift only during an accepted grab. Clear it on all end paths. | fixed |
| chinese-shadow-puppet | Maximum displacement substitutes for stroke length (recognition/medium) | Accumulate segment lengths for strokes while keeping maximum displacement for taps. | fixed |
| chinese-tangram | Small pieces get no pickup margin (touch-tolerance/medium) | Preserve exact piece hits and add 18 px of occlusion-aware pickup tolerance. | fixed |
| czech-pilgrim-journal | A fully open cover can spring shut (recognition/medium) | Accept an in-bounds cover turned at least 95% with up to 32 px vertical drift. | fixed |
| mexican-molinillo | A mostly horizontal swipe immerses the whisk (recognition/medium) | Require downward dominance and limit lateral drift to max(22 px, half downward travel). | fixed |
| tibetan-khata-greeting | The last “short right drag” is actually a destination test (hint/medium) | Reuse the localized handoff action instead of promising a short drag and recheck readiness after clamping. | fixed |
| irish-bodhran | Resuming loses the second beat or changes the next end (logic/medium) | Save the capped beat count and next tip in validated scene state. Fall back to legacy checkpoints. | fixed |
| irish-bodhran | The first tip moves against the swipe arrow (hint/medium) | Keep each swipe cue at its initial position and project a separate end marker 40 px along the swipe. | fixed |
| kagami-biraki-sake | The first lift has a narrow acceptance circle (touch-tolerance/medium) | Allow 12 px lift tolerance after more than half the projected path, preserving occlusion checks. | fixed |
| vietnamese-five-fruit-tray | The first fruit has little pickup space below its marker (touch-tolerance/medium) | Lift the orange cue and pickup anchor away from the foreground apple. | fixed |
| amazigh-woven-rug | A 4 px adjustment can count as weaving (success/medium) | Require 10 px travel and restrict shuttle arrival to 42% of the projected gap span, capped at 22 px. | fixed |
| puerto-rican-guiro | The repeat reverses under a still-descending finger (recognition/medium) | Keep the held repeat on the downstroke and return over 300 ms after acceptance. | fixed |
| sri-lankan-bodhi-puja | Water feedback depends on event spacing (recognition/medium) | Accumulate small input samples and cap held slosh at one impulse per frame. | fixed |
| sternsinger-house-blessing | Writing stops tracking well before the end of the line (hint/medium) | Track projected chalk travel up to 85%, preserve the short swipe and scale the remaining writing duration. | fixed |
| finnish-virpominen | The wave previews only a small part of the motion (hint/low) | Preview half the wave while held and leave its return for release. | fixed |
| fgs-buddha-bathing | Touch placement skips the scoop ripple (other/low) | Trigger the scoop ripple once at 8 px of held travel, respecting reduced motion. | fixed |
| czech-bead-star | The configured rotation stage has no interactive interval (logic/low) | Retain the automatic glow. Disable the unreachable rotation cue, inspection help and pointer input after assembly. | fixed |
| bonfim-ribbon | The alternating pull direction is only in the small arrow during normal play (hint/low) | Short left/right action wording needs new translations in the shared i18n catalogs. | skipped |
| niue-shell-necklace | A mostly horizontal pull satisfies the upward instruction (recognition/medium) | Draw the gather rail while held, reuse the localized destination label, and limit cross-track drift to max(12 px, 20% of travel). | fixed |
| breton-banner | The staff grip has an asymmetric pickup margin (touch-tolerance/low) | Place the grip marker lower on the wrapped staff without ignoring the cloth. | fixed |
| aland-votive-ship | A permitted mast grip can miss the marked socket (touch-tolerance/medium) | Offset the socket guide by the mast pickup delta and mark the moving lower anchor. | fixed |
| blang-tea | Off-center handle grabs miss the indicated pour (touch-tolerance/medium) | Include the pickup delta in the pour guide and mark the spout while held. | fixed |
| purepecha-copper-bowl | A 4 px nudge can complete the wipe (success/medium) | Show pad contact and require 12 px of movement toward the bowl before a shell hit can start the wipe. | fixed |
| basque-sunflower | shared only | No per-ritual finding in the audit. | out of scope |
| bokjori | shared only | No per-ritual finding in the audit. | out of scope |
| chinese-incense | shared only | No per-ritual finding in the audit. | out of scope |
| finnish-birch-basket | shared only | No per-ritual finding in the audit. | out of scope |
| horseshoe-doorway-luck | shared only | No per-ritual finding in the audit. | out of scope |
| polish-oplatek-sharing | shared only | No per-ritual finding in the audit. | out of scope |

## Shared findings

Skipped under the shared-file ownership rule. The counts below are separate from the 64 ritual-specific findings.

| Finding | Category | Severity |
| --- | --- | --- |
| S1 · A held pointer can consume the only completion callback | logic | critical |
| S2 · A 25 px wrong-way start prevents a corrected stroke from counting | recognition | medium |
| S3 · The 60 px shortcut accepts large sideways excursions | recognition | medium |
| S4 · A fast placement can cross the target between events | recognition | medium |
| S5 · A 1 px lift wobble switches inspection back to placement | logic | medium |
| S6 · Legacy drag and tilt assume capture always succeeds | touch-tolerance | medium |
| S7 · A vertical stroke delivered only on release is lost | recognition | medium |
| S8 · A long drag can open the close-up as a tap | recognition | medium |
| S9 · Auto-placement clears the release prompt before it can appear | hint | low |
| S10 · The visible helper label conceals what tapping will do | hint | medium |

## Verification

Variant B addresses 63 ritual-specific findings across 45 scenes. This includes 3 critical, 13 high, 41 medium and 6 low findings. One low finding needs translation work.

- `npm run typecheck --workspace @wbr/scenes` and the scoped `git diff --check` passed.
- Vitest covered all 52 directories. All 2,827 tests in 91 files passed across runs. Parallel runs encountered test and worker timeouts. In the final full run, 2,824 passed and three timed out. A single-worker rerun of those three files passed all 253 tests with the default timeout.
- The tests exercise simulated input. Touch accuracy and visual feedback on physical devices remain unverified.
