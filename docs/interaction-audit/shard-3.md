# Interaction audit — shard 3 · 52 rituals

Reviewed `docs/interaction-audit/shard-3.txt` on `feat/interaction-ab` at `0d894d21`. The 74 findings include 4 critical, 13 high, 49 medium and 8 low. The 10 shared findings count once each. The first priority is S1, which can stop 15 rituals at checkpoint 2. The other three critical issues affect `scottish-first-footing`, `slavic-wreath` and `theravada-water`.

**Method.** I traced each scene’s interaction flow and replayed synthetic pointer events against the TypeScript handlers and Three.js geometry in memory. The probes used CSS canvas boxes including 320×240, 320×408 and 768×680, with selected normal and reduced-motion runs. Coordinates are relative to the canvas, X right and Y down. “Marker” means the projected cue anchor. Checkpoints are values reported to the host. Timing probes advanced the scene in 50 ms increments.

The harness used jsdom with stubs for WebGL, cue presentation, sound, translation, writing and native capture. It recorded capture requests and explicitly dispatched outside ends. Findings about visible copy and timing come from source and CSS. Actual device hit rates, browser capture behavior and visual legibility still need hardware testing. Proposed thresholds are starting values for that testing.

Paths without a `packages/` prefix are relative to `packages/scenes/src/`. Shared references in the ritual sections supplement S10, which covers the standard helper across the shard.

## Cross-cutting / shared code

**Screen geometry.** Touch distances use CSS pixels. Rays use the canvas rectangle and the camera uses its client dimensions. DPR scales the render buffer. The 22 px maximum padding around visible geometry stays constant as projected objects shrink. A carried anchor can be offset from the fingertip, and a placement radius can shrink to 42% of projected travel. These differences explain the device-size results below. See `procedural-kit.ts:478-493`, `procedural-kit.ts:520-533`, `touch-target.ts:55-59`, `touch-target.ts:83-102`, `placement-hit.ts:14-21`, `pose-placement.ts:98-105`, `pose-placement.ts:121-126` and `packages/scene-runtime/src/renderer-pool.ts:53-54`.

**Input and lifecycle.** The stage sets touch-action to none. The standard object pointer cancels on a second contact, replays a changed release coordinate, listens for capture loss and cleans up outside ends and blur. Free placement also supports a second touch on the held object. Visibility changes suspend the host, which delivers an inactive update before stopping frames. A blur or suspension can therefore clear some stale input states. The tilt actions here use vertical pointer travel with zero hold time. No ritual in this shard requires a gyroscope or an angular-velocity threshold. See `packages/app/src/style.css:3008-3013`, `packages/app/src/style.css:3810-3813`, `object-pointer.ts:33-46`, `object-pointer.ts:55-98`, `free-placement-pointer.ts:45-58`, `packages/scene-runtime/src/index.ts:60-68`, `packages/scene-runtime/src/index.ts:89-92`, `packages/app/src/procedural-scene.ts:163-180` and `packages/gestures/src/tilt.ts:12-15`.

**What users see.** Active guides normally clip the longer live hint. The placard combines the cue and target labels, with priority for ready or progress text. Normal motion fades it in over 230 ms, with a 210 ms delay on the first point animation and a possible 120 ms handover delay. Reduced motion settles it immediately. Quiet endings suspend the guides. See `packages/app/src/style.css:4199-4200`, `packages/app/src/style.css:4232-4240`, `packages/scene-runtime/src/interaction-cues.ts:76-83`, `packages/scene-runtime/src/interaction-cues.ts:132-145`, `packages/scene-runtime/src/interaction-cues.ts:220-231`, `packages/scene-runtime/src/interaction-cues.ts:276-290` and `packages/scene-runtime/src/cue-placard.ts:197-205`.

- [category: logic] [severity: critical] **S1 · A held pointer can consume the only completion callback.** An accepted drag keeps the contact busy until physical release, even through cancel(). The ending hides the controls and enters finished before calling the scene. Its isBusy() guard then returns early. The host defers writing, and the timer never retries. In the 13 auto-placement cases below, move to the final target and keep holding for 2 s with reduced motion or 7 s normally. After capture release, dispatching pointerup on the page and continuing frames left progress at 2. An immediate page release reached 3 in both modes. In all 15 scenes, a separate press on the page 250 ms into the 600 ms reduced ending, held past expiry, also blocked completion. The window listener tracks that press even with the hit layer disabled. See `quiet-ending.ts:44-47`, `quiet-ending.ts:66-85`, `quiet-ending.ts:100-125`, `object-pointer.ts:25-36`, `object-pointer.ts:103-109`, `free-placement-pointer.ts:39-49`, `free-placement-pointer.ts:160-166`, `packages/app/src/scene-experience.tsx:70`, `packages/app/src/procedural-scene.ts:100-108`, `object-pointer.ts:96-98`, `free-placement-pointer.ts:155-157`, `packages/app/src/scene-experience.tsx:255`, `packages/app/src/scene-experience.tsx:386`. **Proposed fix** — Give the timer its own idempotent completion path independent of pointer ownership. Retain the input lock for user actions. Assert one checkpoint 3 with a hold across expiry, with a page press, and after pause and resume.

  Both the held drop and page press affected `aland-votive-ship`, `amazigh-woven-rug`, `barcelos-clay-rooster`, `basque-sunflower`, `blang-tea`, `breton-banner`, `chinese-incense`, `czech-bead-star`, `czech-pilgrim-journal`, `finnish-birch-basket`, `niue-shell-necklace`, `purepecha-copper-bowl`, `sorbian-painted-egg`. The page press also affected `chinese-shadow-puppet`, `votive-candle-catholic`. The ritual sections cite the corresponding timer callbacks and guards.

- [category: recognition] [severity: medium] **S2 · A 25 px wrong-way start prevents a corrected stroke from counting.** On the first directional action in each listed scene, move 25 px backward then 70 px forward of the starting point and release. Every case reset despite reaching the preview limit. Both branches retain the worst displacement. Exactly 24 px passes, but even a computed 24.00000000000003 px failed on the pitcher in sri-lankan-bodhi-puja. See `directional-drag.ts:33-48`, `sri-lankan-bodhi-puja/scene.ts:55-72`. **Proposed fix** — Rearm after crossing the origin and traveling 8 px in the intended direction. Measure the new stroke from the crossing and use the same 0.000001 px epsilon at the reversal boundary.

  Affects `bonfim-ribbon`, `chinese-shadow-puppet`, `finnish-virpominen`, `irish-bodhran`, `japanese-kendama`, `japanese-koinobori`, `kagami-biraki-sake`, `mexican-metate`, `mexican-molinillo`, `mexican-tortilla-press`, `mezuzah-doorpost`, `polish-oplatek-sharing`, `puerto-rican-guiro`, `setsubun-mamemaki`, `sri-lankan-bodhi-puja`, `sternsinger-house-blessing`, `thai-songkran-elders`.

- [category: recognition] [severity: medium] **S3 · The 60 px shortcut accepts large sideways excursions.** A path in (along, cross) pixels of (0,0), (5,80), (60,0) passes despite 80 px of lateral error. Ending at 59 px fails because that branch also checks peak cross travel. The endpoint replay also counts as the last move. See `directional-drag.ts:38-48`, `object-pointer.ts:60-66`. **Proposed fix** — Keep overtravel legal but require the final 24 px to stay in the direction cone or wait for 80 ms of stable alignment after large lateral excursions.

  Affects `bonfim-ribbon`, `chinese-shadow-puppet`, `finnish-virpominen`, `irish-bodhran`, `japanese-kendama`, `japanese-koinobori`, `kagami-biraki-sake`, `mexican-metate`, `mexican-molinillo`, `mexican-tortilla-press`, `mezuzah-doorpost`, `polish-oplatek-sharing`, `puerto-rican-guiro`, `setsubun-mamemaki`, `sri-lankan-bodhi-puja`, `sternsinger-house-blessing`, `thai-songkran-elders`.

- [category: recognition] [severity: medium] **S4 · A fast placement can cross the target between events.** The contact test uses the current projected position only. At 320×408, press the source, send one move 35 px beyond the destination along its line and lift. No placement registered in the cases below. Inserting one sample at the target on the identical line succeeded. The probe used the first placement in each scene. In finnish-virpominen this follows the initial wave. See `pose-placement.ts:92-105`, `pose-placement.ts:129-142`, `object-pointer.ts:60-66`, `free-placement-pointer.ts:107-114`, `path-sweep.ts:13-24`. **Proposed fix** — For auto-placement, check the closest point on the in-bounds segment as in path-sweep.ts. Limit overshoot to 40 px, interpolate the carried pose there and rerun departure and occlusion checks before accepting.

  Affects `balinese-canang-sari`, `chinese-tangram`, `fgs-buddha-bathing`, `finnish-virpominen`, `horseshoe-doorway-luck`, `kagami-biraki-sake`, `polish-oplatek-sharing`, `sternsinger-house-blessing`, `tibetan-water-bowls`, `vietnamese-five-fruit-tray`, `votive-candle-catholic`.

- [category: logic] [severity: medium] **S5 · A 1 px lift wobble switches inspection back to placement.** After a two-finger hold during carry, lifting one finger rebases the survivor. Just 1 px of change, even on pointerup, sets translated, invokes onMove and routes the end through ordinary release instead of onInspectEnd. This re-enables the drop test without deliberate translation. See `free-placement-pointer.ts:49-58`, `free-placement-pointer.ts:78-84`, `free-placement-pointer.ts:96-99`, `free-placement-pointer.ts:111-132`, `pose-placement.ts:177-193`. **Proposed fix** — After rebasing, keep inspection mode until the remaining finger moves at least 6 CSS px. Treat smaller end deltas as inspection release.

  Affects `balinese-canang-sari`, `chinese-ruyi-scepter`, `czech-bead-star`, `lanna-sand-pagoda`, `pucara-rooftop-bulls`, `scottish-first-footing`, `thai-songkran-elders`, `tibetan-khata-greeting`.

- [category: touch-tolerance] [severity: medium] **S6 · Legacy drag and tilt assume capture always succeeds.** Both helpers store ownership before an unguarded setPointerCapture call. A missing or throwing implementation leaves tracking armed with no window end fallback in that helper. In scenes with an outer object controller its catch cannot protect this second call. This risk depends on capture support. See `packages/gestures/src/drag.ts:17-22`, `packages/gestures/src/drag.ts:37-45`, `packages/gestures/src/tilt.ts:52-62`, `packages/gestures/src/tilt.ts:80-88`, `object-pointer.ts:43-45`, `object-pointer.ts:86-98`, `crane/scene.ts:376-399`, `lantern/scene.ts:425-453`, `slavic-wreath/scene.ts:586-597`, `theravada-water/scene.ts:541-572`, `yeondeunghoe/scene.ts:637-654`. **Proposed fix** — Use a single owner per gesture, guard the optional method and cancel that owner on window up or cancel outside the layer. Clear tracking on failure.

  Affects `crane`, `lantern`, `slavic-wreath`, `theravada-water`, `yeondeunghoe`.

- [category: recognition] [severity: medium] **S7 · A vertical stroke delivered only on release is lost.** The tilt handler applies the final Y coordinate only if an earlier move changed Y. Down then up 55 px higher failed in both scenes. Adding a move at that height worked. Replaying a move inside the object controller does not forward it to the separate tilt listener. See `packages/gestures/src/tilt.ts:64-74`, `object-pointer.ts:60-66`, `theravada-water/scene.ts:541-558`, `theravada-water/scene.ts:575-576`, `yeondeunghoe/scene.ts:621-625`, `yeondeunghoe/scene.ts:637-654`. **Proposed fix** — Process a finite changed release Y even without a move, once for the owner. Preserve cancellation and hold checks.

  Affects `theravada-water`, `yeondeunghoe`.

- [category: recognition] [severity: medium] **S8 · A long drag can open the close-up as a tap.** The first cue says to tap. Movement in ready is ignored, so even dragging 150 px across the stage and releasing inside the canvas opens the close-up. The background exit already has a 6 px movement check. See `close-inspection.ts:7-16`, `close-inspection.ts:160-179`, `close-inspection.ts:206-209`. **Proposed fix** — Track maximum excursion in ready and require a release within 12 px of the initial contact, or explicitly label drag-to-inspect.

  Affects `chinese-ruyi-scepter`, `lanna-sand-pagoda`, `pucara-rooftop-bulls`, `scottish-first-footing`.

- [category: hint] [severity: low] **S9 · Auto-placement clears the release prompt before it can appear.** On the auto-place paths the same move sets dropReady, checks arrival again, accepts and clears it. The guide renderer never gets a frame to show the release prompt or its target glow. See `drop-feedback.ts:8-18`, `packages/scene-runtime/src/interaction-cues.ts:276-290`, `barcelos-clay-rooster/scene.ts:257-262`, `bokjori/scene.ts:337-339`, `chinese-incense/scene.ts:891-893`, `phuang-malai/scene.ts:1008-1011`, `phuang-malai/scene.ts:1023-1029`, `sorbian-painted-egg/scene.ts:231-232`, `packages/app/src/style.css:4122-4129`. **Proposed fix** — Compute readiness once. For automatic placement, pulse the destination on acceptance for 150 ms and reserve the release prompt for actual release gates.

  Affects `barcelos-clay-rooster`, `bokjori`, `chinese-incense`, `phuang-malai`, `sorbian-painted-egg`.

- [category: hint] [severity: medium] **S10 · The visible helper label conceals what tapping will do.** For standard actions the button shows only the localized equivalent of “辅助” (Assist). The step verb survives in the accessible name and a clipped span. The user cannot see which step the button performs. Explicit finish and inspection buttons have their own labels. See `scene-localization.ts:51-71`, `packages/app/src/style.css:3894-3917`, `procedural-kit.ts:59-67`, `theravada-water/scene.ts:108-115`, `irish-bodhran/scene.ts:37`. **Proposed fix** — Show a localized short verb such as “Place for me” alongside the helper label. Preserve the 44 px minimum and existing accessible name.

  Applies to all 52 rituals whenever the standard helper is shown.

## aland-votive-ship

Fit the mast into the socket, then move the ship to its cradle for an automatic finish.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `aland-votive-ship/scene.ts:1014`, `aland-votive-ship/scene.ts:1032-1041`, `aland-votive-ship/scene.ts:1053-1055`.

- [category: touch-tolerance] [severity: medium] **A permitted mast grip can miss the marked socket.** At 320×408, starting 16 px above the mast marker captured the mast but ending at the socket marker failed. The plane preserves the initial grip offset while the destination tests the lower anchor with 16 px of padding. See `aland-votive-ship/scene.ts:974-975`, `aland-votive-ship/scene.ts:992-1006`, `aland-votive-ship/scene.ts:1010-1014`. **Proposed fix** — Show a landing dot on the carried lower anchor and offset the finger guide by the pickup delta. Keep anchor-based acceptance.

## amazigh-woven-rug

Insert the shuttle at the lower gap and move the rug by its clamp to the stand.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `amazigh-woven-rug/scene.ts:641`, `amazigh-woven-rug/scene.ts:651-660`, `amazigh-woven-rug/scene.ts:687-688`.

- [category: success] [severity: medium] **A 4 px adjustment can count as weaving.** At 320×240 the shuttle and gap project 24.5 px apart. Moving only 4 px toward the gap advanced to 1. The full 22 px margin applies to a finite target and travel is ignored. See `amazigh-woven-rug/scene.ts:603-604`, `amazigh-woven-rug/scene.ts:622-625`, `amazigh-woven-rug/scene.ts:637-646`, `touch-target.ts:59`. **Proposed fix** — Require 10 px of intentional movement and bound the first drop radius by 42% of the projected span.

## balinese-canang-sari

Place the white flower, then carry the filled leaf tray to the stand.

See S4, S5 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: medium] **A second finger freezes translation without providing rotation.** The pointer forms a pair on the same object but this scene supplies no onRotate. While both fingers move, their deltas are discarded. On the flower, rebasing calls reset and the remaining drag cannot move it. See `balinese-canang-sari/scene.ts:44-53`, `balinese-canang-sari/scene.ts:57-70`, `balinese-canang-sari/scene.ts:75-77`, `free-placement-pointer.ts:49-58`, `free-placement-pointer.ts:78-84`. **Proposed fix** — Opt out of pairing on the flower and explicitly cancel until both lift. For the tray, implement yaw inspection or continue tracking only the original finger.

- [category: hint] [severity: low] **Canceling the tray restores an obsolete lift hint.** The tray at checkpoint 1 uses HINTS[2] and a stand destination. On cancellation reset writes HINTS[1], which still describes lifting the tray to a different marker. The live hint then disagrees with the visual guide. See `balinese-canang-sari/scene.ts:15-16`, `balinese-canang-sari/scene.ts:45-53`, `balinese-canang-sari/scene.ts:67-77`. **Proposed fix** — Restore placementHint() on cancellation as well as on sync.

## barcelos-clay-rooster

Move the brush to the rooster’s breast, then carry the rooster to its plinth.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `barcelos-clay-rooster/scene.ts:255`, `barcelos-clay-rooster/scene.ts:276-285`, `barcelos-clay-rooster/scene.ts:305-306`. Also see S9 in [shared code](#cross-cutting--shared-code).

- [category: success] [severity: high] **A 6 px brush move paints the rooster.** The chest marker was about 87 px from the grip at 320×408. Moving 6 px toward it advanced to 1. The offset brush tip can hit any mesh collected from the rooster, with no minimum displacement. See `barcelos-clay-rooster/scene.ts:23`, `barcelos-clay-rooster/scene.ts:221-227`, `barcelos-clay-rooster/scene.ts:242-247`, `barcelos-clay-rooster/scene.ts:251-262`. **Proposed fix** — Test the paint patch and adjacent breast geometry only. Require at least 12 px of travel and project the tip offset into the guide.

## basque-sunflower

Fit the center into the petals, then hang the assembled flower on the door peg.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `basque-sunflower/scene.ts:196`, `basque-sunflower/scene.ts:206-214`, `basque-sunflower/scene.ts:225-227`.

- No significant issues beyond the shared findings. Both center-to-marker drags reached the intended checkpoints at all three sizes. The flower uses a 22 px pickup margin and an occlusion-aware 18 px receiver. See `basque-sunflower/scene.ts:160-161`, `basque-sunflower/scene.ts:177-204`.

## blang-tea

Move the leaves to the pot, then guide the spout to pour into the cup.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `blang-tea/scene.ts:636`, `blang-tea/scene.ts:646-661`, `blang-tea/scene.ts:675-676`.

- [category: touch-tolerance] [severity: medium] **Off-center handle grabs miss the indicated pour.** At 320×408, starts 16 px right of or 16 px above the handle marker captured the pot but failed when taken to the guide. The guide compensates for handle-to-spout distance, while the drag retains the additional finger offset. See `blang-tea/scene.ts:582-587`, `blang-tea/scene.ts:612-614`, `blang-tea/scene.ts:625-640`. **Proposed fix** — Include the actual pickup offset in projectedGuide and mark the spout while it approaches the cup.

## bokjori

Scoop from the rice tray and hang the scoop by its handle, then watch it settle.

See S9 in [shared code](#cross-cutting--shared-code).

- No significant issues beyond the shared findings. The scoop and handle each reached the marked receiver. The timer calls begin() without a busy-pointer check and the held final drop still completed. See `bokjori/scene.ts:266-267`, `bokjori/scene.ts:282-287`, `bokjori/scene.ts:317-339`, `bokjori/scene.ts:341-353`.

## bonfim-ribbon

Tighten the three marked knots by dragging right, left and right.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: low] **The alternating pull direction is only in the small arrow during normal play.** The second knot reverses direction but its placard says only “tighten the second knot.” The long leftward instruction is clipped. Starting right and correcting can also trip the shared reversal rule. See `bonfim-ribbon/scene.ts:12-14`, `bonfim-ribbon/scene.ts:40-41`, `bonfim-ribbon/scene.ts:74-84`, `bonfim-ribbon/scene.ts:96-102`. **Proposed fix** — Add “pull left” to the second label and “pull right” to the first and third.

## brat-bride-cloth

Carry the square to the sill, then smooth the folds with horizontal strokes.

- [category: hint] [severity: high] **The single right arrow conceals an area-coverage task.** Completion needs 82% average interior coverage. Each segment affects only a strip out to 0.22 cloth-local units and repeated passes take the maximum per cell. Repeating the same center swipe cannot cover the full depth. The guide gives no coverage count. See `brat-bride-cloth/scene.ts:13-16`, `brat-bride-cloth/scene.ts:77-89`, `brat-bride-cloth/scene.ts:210-231`, `brat-bride-cloth/cloth-smoothing.ts:470-495`, `brat-bride-cloth/cloth-smoothing.ts:536-545`. **Proposed fix** — Show a horizontal two-way sweep and highlight the next uncovered strip. Publish a live percentage normalized to the 82% threshold.

- [category: recognition] [severity: medium] **A fast stroke past the hem can paint nothing.** A sample more than the margin outside the cloth clears stroke.last. A single move from the cloth to beyond the opposite hem loses the whole in-bounds segment, while dense samples along that line paint it. See `brat-bride-cloth/scene.ts:195-215`, `brat-bride-cloth/scene.ts:225-231`. **Proposed fix** — Clip each segment to the cloth rectangle before clearing the previous point. Still roll back canceled or outside-canvas releases.

## breton-banner

Draw the banner tab to its clip, then move the staff to the socket.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `breton-banner/scene.ts:564`, `breton-banner/scene.ts:578-591`, `breton-banner/scene.ts:600-601`.

- [category: touch-tolerance] [severity: low] **The staff grip has an asymmetric pickup margin.** At 320×408 a press 16 px above the grip failed, while the other three cardinal offsets captured and placed it. The pickup test includes the staff’s surrounding geometry. See `breton-banner/scene.ts:511-512`, `breton-banner/scene.ts:530-548`, `breton-banner/scene.ts:550-564`. **Proposed fix** — Move the staff marker onto a clear portion of the wrapping and retest all four 16 px offsets without bypassing the cloth.

## chinese-incense

Move the lid to its rest, then seat the incense by its paper sleeve.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `chinese-incense/scene.ts:893`, `chinese-incense/scene.ts:910-921`, `chinese-incense/scene.ts:946-948`. Also see S9 in [shared code](#cross-cutting--shared-code).

- No significant issues beyond the shared findings. The knob and sleeve markers both led to accepted placements at all three sizes. Each stage uses its own receiver and cancellation resets the drag. See `chinese-incense/scene.ts:842-843`, `chinese-incense/scene.ts:862-874`, `chinese-incense/scene.ts:883-908`.

## chinese-ruyi-scepter

Open the close-up, continue to placement and move the scepter onto the stand.

See S5, S8 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: medium] **Empty-space presses raise the scepter.** Normal-motion animation uses isBusy() as the held flag. Window tracking registers even a failed pickup or a touch on another control, so lift and scale animate without an accepted grab. See `chinese-ruyi-scepter/scene.ts:73-78`, `chinese-ruyi-scepter/scene.ts:138-145`, `chinese-ruyi-scepter/scene.ts:163-167`, `free-placement-pointer.ts:45-49`, `free-placement-pointer.ts:63-70`, `free-placement-pointer.ts:166`. **Proposed fix** — Set a held flag only after placement.begin succeeds. Clear it on release, inspection end, automatic placement and cancel.

## chinese-shadow-puppet

Lift the main rod, move the wing rod right, then let the scene finish automatically.

**[S1](#cross-cutting--shared-code) · critical.** A page press during the ending can block completion. See `chinese-shadow-puppet/scene.ts:337-345`, `chinese-shadow-puppet/scene.ts:362-364`. Also see S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **Maximum displacement substitutes for stroke length.** A lift through (dx,dy) = (20,−10), (−20,−20), (20,−30), (0,−45) travels about 130 px but reports 45. It passes the 90 px path budget even below full extension. See `chinese-shadow-puppet/scene.ts:301`, `chinese-shadow-puppet/scene.ts:317-333`, `directional-drag.ts:40-48`. **Proposed fix** — Sum consecutive segment lengths for drags. Keep maximum displacement for tap slop.

## chinese-tangram

Move the triangle, square and parallelogram into their indicated gaps.

See S4 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: medium] **Small pieces get no pickup margin.** Only the nearest mesh in the active root counts. At 320×240, +8 px horizontally from the triangle marker failed to capture. At 320×408, both 16 px horizontal offsets missed the parallelogram, while both worked at 768×680. See `chinese-tangram/scene.ts:37-47`, `chinese-tangram/scene.ts:56-60`. **Proposed fix** — Add an occlusion-aware 16–22 px margin around the active piece, retaining exact visible-piece hits first.

## crane

Tap through four successive folds, then lift the crane to the upper mark.

See S6 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **A long excursion can count as a fold tap.** Fold moves are ignored. Starting on the paper, moving 60 px away and returning before lift advanced to the next fold. Only the final displacement is tested. See `crane/scene.ts:325-333`, `crane/scene.ts:347-365`. **Proposed fix** — Track maximum distance since down, canceling the fold tap at 12 px while keeping lift behavior unchanged.

- [category: logic] [severity: medium] **Leaving mid-fold loses up to three completed folds.** In both motion modes the first three accepted taps changed the paper but emitted no checkpoint. The fourth alone reported 1. On re-entry checkpoint 0 always starts with an unfolded sheet. The first three normal animations total 6.7 s. See `crane/scene.ts:58-60`, `crane/scene.ts:313-317`, `crane/scene.ts:325-334`, `crane/scene.ts:438-441`, `crane/scene.ts:467-470`, `crane/fold-kinematics.ts:101`, `contract.ts:25-26`. **Proposed fix** — Save the settled form index from 0 through 3 as scene substate and restore that form with foldK at 1. Keep checkpoint 1 for the finished crane.

- [category: hint] [severity: low] **The fold guide omits the four-tap count.** All four rest states show the same tap label and the first progress dot. Each fold temporarily removes the cue for 1.6–2.9 s in normal motion. The next edge appears without a count of folds remaining. See `crane/scene.ts:51-60`, `crane/scene.ts:130-145`, `crane/scene.ts:274-278`, `crane/scene.ts:467-470`. **Proposed fix** — Label the cue “Fold 1 of 4” through “Fold 4 of 4” and update the count as each animation settles.

## czech-bead-star

Join the last bead strand to the silver bead, then wait for the automatic glow.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `czech-bead-star/scene.ts:184`, `czech-bead-star/scene.ts:204-214`, `czech-bead-star/scene.ts:229-231`. Also see S5 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: low] **The configured rotation stage has no interactive interval.** After joining the strand the scene jumps to checkpoint 2, registers a rotate instruction and starts the quiet ending in the same sync. The host suppresses the cue and the ending replaces the hint, hides the button and blocks the hit layer. Touch rotation is therefore unreachable in this flow. See `czech-bead-star/scene.ts:17`, `czech-bead-star/scene.ts:137-138`, `czech-bead-star/scene.ts:182-193`, `czech-bead-star/scene.ts:204-214`, `czech-bead-star/scene.ts:223-231`, `quiet-ending.ts:66-85`, `packages/scene-runtime/src/interaction-cues.ts:76-83`, `packages/app/src/style.css:4199-4200`. **Proposed fix** — Keep the automatic glow and remove the unreachable rotate and tap bindings, or give rotation its own active step before the timer.

## czech-pilgrim-journal

Flip the cover left, insert the cloth bookmark, then watch the page settle.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `czech-pilgrim-journal/scene.ts:154`, `czech-pilgrim-journal/scene.ts:162-170`, `czech-pilgrim-journal/scene.ts:179-180`.

- [category: recognition] [severity: medium] **A fully open cover can spring shut.** The hinge reaches π solely from horizontal travel. At 320×408, lifting 25 px below the rest marker at the exact target X reset the fully turned cover. Releasing at the marker worked. Only the bookmark can commit during movement. See `czech-pilgrim-journal/scene.ts:119-120`, `czech-pilgrim-journal/scene.ts:137-141`, `czech-pilgrim-journal/scene.ts:149-159`. **Proposed fix** — Drive a ready signal from the actual cover test, or accept at 95% turn with up to 32 px vertical drift.

## daruma-eye-painting

Tap the blank eye or move the brush to it, acknowledge on return visits, then seat the doll.

- [category: recognition] [severity: high] **A swipe from the doll can paint the eye without the brush.** Down anywhere on the doll establishes dragId. Release on the eye paints regardless of brushHeld or travel. A 60 px excursion returning to the eye also painted. The return acknowledgment likewise tests only the ending hit. See `daruma-eye-painting/scene.ts:423-428`, `daruma-eye-painting/scene.ts:585-594`, `daruma-eye-painting/scene.ts:602-615`, `daruma-eye-painting/scene.ts:619-631`. **Proposed fix** — Distinguish brush, eye tap and acknowledgment at down. Require matching start and end hits plus less than 12 px maximum travel for taps.

- [category: success] [severity: medium] **The doll seats on tap-sized motion.** At 320×240 the displayed seating displacement was 10.6 px. An 8 px move along it completed the scene. The anchor enters its proportional radius before clearing typical tap travel in this app. See `daruma-eye-painting/scene.ts:409-413`, `daruma-eye-painting/scene.ts:448-452`, `daruma-eye-painting/scene.ts:615-628`, `pose-placement.ts:98-105`, `pose-placement.ts:123-126`. **Proposed fix** — Separate the projected held and seated poses by at least 24 px and require 12 px of downward intent.

## fgs-buddha-bathing

Move three ladles to the alternating shoulder markers and let each pour play out.

See S4 in [shared code](#cross-cutting--shared-code).

- [category: other] [severity: low] **Touch placement skips the scoop ripple.** A successful drag enters the placed animation at amount 0.55. Its scoop effect requires 0.08 through less than 0.45, reachable on the helper path only. See `fgs-buddha-bathing/scene.ts:48-53`, `fgs-buddha-bathing/scene.ts:67-68`, `fgs-buddha-bathing/scene.ts:119-137`. **Proposed fix** — Trigger the scoop ripple once when the held ladle leaves its start by 8 px. Keep the existing helper timing and reduced-motion guard.

## finnish-birch-basket

Attach the handle at the front rim and place the basket on the mat.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `finnish-birch-basket/scene.ts:215`, `finnish-birch-basket/scene.ts:223-231`, `finnish-birch-basket/scene.ts:235-236`.

- No significant issues beyond the shared findings. The destination corrects for the projected distance from rim to base. Both marker-to-marker drags worked at all three sizes, and a canceled drag restores the pose. See `finnish-birch-basket/scene.ts:174-181`, `finnish-birch-basket/scene.ts:200-221`.

## finnish-virpominen

Wave the willow right, hand it across, then bring the egg to the basket.

See S2, S3, S4 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: low] **The wave previews only a small part of the motion.** At 320×408 a 60 px rightward stroke moved the branch marker from x=101 to 107 before release. The wave clamps to 20% and then uses the same 320 ms finish as an arrived placement. See `finnish-virpominen/scene.ts:13-14`, `finnish-virpominen/scene.ts:45-46`, `finnish-virpominen/scene.ts:61-71`, `finnish-virpominen/scene.ts:92`, `finnish-virpominen/scene.ts:118-120`. **Proposed fix** — Drive the visible wave through roughly 50% while held, then play its return on release. Keep the existing ready prompt.

## horseshoe-doorway-luck

Hang each of three horseshoes on its own marked beam position.

See S4 in [shared code](#cross-cutting--shared-code).

- No significant issues beyond the shared findings. All three horseshoes reached their own beam markers in order at all three sizes. A failed release or cancellation resets the current shoe. See `horseshoe-doorway-luck/scene.ts:38-56`, `horseshoe-doorway-luck/scene.ts:64-69`.

## irish-bodhran

Alternate right and left tipper strokes at least three times, then choose Finish.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: medium] **Resuming loses the second beat or changes the next end.** After beats one and two the host receives 1 both times. Reloading after two restores one accepted beat. After three the live state expects the left end, but saved 2 restores the right end. See `irish-bodhran/scene.ts:89-92`, `irish-bodhran/scene.ts:96-101`, `irish-bodhran/scene.ts:139-141`, `contract.ts:5-9`, `contract.ts:25-26`. **Proposed fix** — Persist the capped count and next end as a compatible substate. Restore both before setting the dots and enabling Finish.

- [category: hint] [severity: medium] **The first tip moves against the swipe arrow.** At 320×408 a 60 px downward drag moved the right marker from y=221 up to 208. The cue stays attached to the tip, so following its motion reverses progress. See `irish-bodhran/scene.ts:15-17`, `irish-bodhran/scene.ts:51-53`, `irish-bodhran/scene.ts:73-77`. **Proposed fix** — Keep the swipe guide at its starting point while the tip pivots, with a 40 px downward track and a separate impact marker.

## japanese-kendama

Drag the handle up for each of the two cup catches and the final spike catch.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: high] **The handle requires a direct mesh hit.** At 320×240, either horizontal 8 px offset missed the first grip. An 8 px downward offset missed both subsequent grips. All three center pickups worked. See `japanese-kendama/scene.ts:44-49`, `japanese-kendama/scene.ts:58`, `japanese-kendama/model.ts:30`, `japanese-kendama/model.ts:94`. **Proposed fix** — Use createTouchTarget with a 22 px margin on the handle and retain nearer ball or cup occlusion.

- [category: hint] [severity: medium] **A fully previewed catch still locks input for 850 ms.** The pose reaches 1 at 60 px without a ready label. Normal release then interpolates 1 to 1 for the entire animation, withholding the next catch. See `japanese-kendama/scene.ts:63-71`, `japanese-kendama/scene.ts:75-77`, `japanese-kendama/scene.ts:90`, `japanese-kendama/scene.ts:120`. **Proposed fix** — Show readiness from the 40 px predicate and scale the remaining animation by 1 − amount, with a 100 ms minimum.

## japanese-koinobori

Unfold the tail to the right, pull the weight down, then hook it to the right.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: high] **Another downward pull also hooks the weight.** The last rail spans only 16.7 px at 320×408 and slopes down. A straight 40 px downward move from its marker completed the rightward step before lift. Only projection onto the rail is scored. See `japanese-koinobori/scene.ts:12-17`, `japanese-koinobori/scene.ts:46-58`, `japanese-koinobori/scene.ts:61`, `japanese-koinobori/scene.ts:73-74`. **Proposed fix** — Require rightward dominance on the final hook and limit perpendicular error to 12 px for this short rail.

## kagami-biraki-sake

Lift the mallet to the seam, drag down to strike, then return the mallet.

See S2, S3, S4 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: medium] **The first lift has a narrow acceptance circle.** At 320×408 the goal is about 21 px from the marker, giving roughly 9 px tolerance initially. A 14 px straight lift still failed. The 12.5 px floor only applies after 16 px travel. See `kagami-biraki-sake/scene.ts:43-49`, `kagami-biraki-sake/scene.ts:58-62`, `kagami-biraki-sake/scene.ts:72-73`, `pose-placement.ts:98-105`, `pose-placement.ts:121-126`. **Proposed fix** — For this short lift allow a 12 px radius once travel toward the goal exceeds half the span. Reject taps.

## lanna-sand-pagoda

Inspect the flag, return to the stage and insert its pole beside the sand tower.

See S5, S8 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: medium] **An in-bounds release can hide the pole marker.** After inspection at 320×408 I grabbed 30 px left of the cue and released at (319,1). The retained anchor projected to x=349. The renderer omits the cue and its destination, though the helper still completed the step. See `lanna-sand-pagoda/scene.ts:56-59`, `lanna-sand-pagoda/scene.ts:63-77`, `lanna-sand-pagoda/scene.ts:99-101`, `pose-placement.ts:129-142`, `packages/scene-runtime/src/interaction-cues.ts:97-102`, `packages/scene-runtime/src/interaction-cues.ts:225-231`. **Proposed fix** — Keep the pole anchor 12 px inside the canvas on free release, or return to the last visible pose.

## lantern

Tap to light the lantern, then drag the plaque to the hanging point.

See S6 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: medium] **The first 1.6 seconds advertise a missing writing option.** The wish step accepts plaque input immediately but waits for litT to reach 1 before showing its drag cue. During the normal lighting transition the hint offers writing even though the host has already replaced the editor. See `lantern/scene.ts:36`, `lantern/scene.ts:45`, `lantern/scene.ts:103-109`, `lantern/scene.ts:336-339`, `lantern/scene.ts:374-386`, `lantern/scene.ts:510-511`, `packages/app/src/scene-experience.tsx:70`, `packages/app/src/procedural-scene.ts:100-108`. **Proposed fix** — When deferWishWriting is true show just the hanging instruction. Enable the drag guide when the plaque becomes interactive.

- [category: recognition] [severity: medium] **A drag back to the lantern lights it as a tap.** Before the plaque stage the move handler returns immediately. A 60 px excursion back to the start lit the lantern because only end displacement is compared to 12 px. See `lantern/scene.ts:400-422`. **Proposed fix** — Track peak displacement while lighting and discard the tap once it reaches 12 px.

## mexican-metate

Push the grinding stone down, draw it back up and move it up once more.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: high] **Following the moving stone fails the vertical test.** The first fully pushed marker moved about 42 px left and 62 px down at 320×408. Replaying that displacement failed because the lateral allowance was only 31 px. See `mexican-metate/scene.ts:44-45`, `mexican-metate/scene.ts:52-53`, `mexican-metate/scene.ts:64-72`, `directional-drag.ts:38-45`, `mexican-metate/scene.ts:123`. **Proposed fix** — Derive the first two axes and arrows from the projected endpoints, keeping the clean vertical swipe as an alternative.

- [category: touch-tolerance] [severity: medium] **The marker sits close to the exact pickup edge.** An 8 px offset above the marker missed the first and third grips even at 768×680. The picker accepts only a direct hit on the joint subtree. See `mexican-metate/scene.ts:44-50`, `mexican-metate/scene.ts:59`, `mexican-metate/model.ts:84`. **Proposed fix** — Move the anchor toward the visible middle of the stone and allow a 16 px visible-edge margin.

## mexican-molinillo

Lower the whisk into the cup, then rub the handle right and left.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **A mostly horizontal swipe immerses the whisk.** A move 150 px right and 45 px down at 320×408 completed immersion. The rail scores only the projected component and tests the snapped handle position. See `mexican-molinillo/scene.ts:12-15`, `mexican-molinillo/scene.ts:51-58`, `mexican-molinillo/scene.ts:61`, `mexican-molinillo/scene.ts:74`. **Proposed fix** — Require downward dominance and cap lateral drift at the larger of 22 px or half the downward travel before committing.

## mexican-tortilla-press

Close the lid, press the lever down and lift it to reopen.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: high] **The lid knob is difficult to acquire from its marker.** At 320×408 an 8 px offset right, above or below missed the opening pickup. The nominal target is the knob, but the ray tests the lid assembly with no padding. See `mexican-tortilla-press/scene.ts:44-50`, `mexican-tortilla-press/scene.ts:59`, `mexican-tortilla-press/model.ts:25-27`, `mexican-tortilla-press/model.ts:96-106`. **Proposed fix** — Give the knob and grip a 22 px visible-geometry margin, preserving direct grabs on their assemblies.

## mezuzah-doorpost

Lift the case, slide it right to the post, then press it down.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: high] **The alignment motion points much more up than right.** At 320×408 the marker moves from (114,258) to about (159,141) across the second step. Following that diagonal failed the rightward-only rule. Even a valid 60 px right drag previews a 10 px right and 25 px upward shift. See `mezuzah-doorpost/scene.ts:12-14`, `mezuzah-doorpost/scene.ts:40-44`, `mezuzah-doorpost/scene.ts:55-64`, `mezuzah-doorpost/scene.ts:111-113`. **Proposed fix** — Project the case path for the second arrow and accept either that vector or the original rightward swipe.

## niue-shell-necklace

Thread the last shell left and gather the cord upward.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `niue-shell-necklace/scene.ts:212`, `niue-shell-necklace/scene.ts:226-234`, `niue-shell-necklace/scene.ts:252-253`.

- [category: recognition] [severity: medium] **A mostly horizontal pull satisfies the upward instruction.** At 320×408 the second label asks for an upward pull. A displacement of 100 px right and 25 px up from the grip reached checkpoint 2. The rail clamps the projected component and ignores perpendicular travel. See `niue-shell-necklace/scene.ts:169-177`, `niue-shell-necklace/scene.ts:202-212`. **Proposed fix** — Align the label with the up-right rail. Reject cross-track movement over max(12 px, 20% of the distance along the rail) and draw the rail while held.

## phuang-malai

Thread four jasmine clusters, lift the ring to the knot and set it on the stand.

See S9 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: medium] **Four cluster drops share one unchanged step indicator.** The marker moves after each drop but the caption and three-step dots stay fixed until cluster four. The first three successful drops all leave checkpoint 0. See `phuang-malai/scene.ts:311-315`, `phuang-malai/scene.ts:326`, `phuang-malai/scene.ts:824-833`, `phuang-malai/scene.ts:865-878`, `phuang-malai/scene.ts:911-917`. **Proposed fix** — Show “Cluster 1 of 4” through “Cluster 4 of 4” on the active guide and confirm each insertion.

- [category: logic] [severity: medium] **Leaving during stringing loses up to three accepted clusters.** Only the fourth insertion reports progress. Restoration reconstructs either zero or all four seated clusters. See `phuang-malai/scene.ts:891-895`, `phuang-malai/scene.ts:911-917`, `phuang-malai/scene.ts:1080-1089`, `contract.ts:5-9`, `contract.ts:25-26`. **Proposed fix** — Store the 0–3 partial count as compatible scene substate and rebuild those seated clusters on resume.

## polish-oplatek-sharing

Offer the wafer, separate a corner with a rightward stroke and transfer the piece.

See S2, S3, S4 in [shared code](#cross-cutting--shared-code).

- No significant issues beyond the shared findings. Both marker placements and the intervening 60 px rightward separation advanced in order at all three sizes. The pickup test excludes the holder’s hand and cancellation resets the current step. See `polish-oplatek-sharing/scene.ts:38-49`, `polish-oplatek-sharing/scene.ts:70-96`.

## pucara-rooftop-bulls

Inspect the pair of bulls, then move their platform onto the roof.

See S5, S8 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: high] **A parked platform can disable both the marker and helper.** At 320×408, grab 30 px left of the platform cue and release at (319,1). Its anchor lands at x=349 and disappears from the guide. The enabled helper tries to begin at that off-canvas point, returns early and reports no progress. A grab at (319,1) followed by cancellation restored the helper, so touch recovery remains possible. See `pucara-rooftop-bulls/scene.ts:58-71`, `pucara-rooftop-bulls/scene.ts:93-98`, `pose-placement.ts:109-110`, `pose-placement.ts:193`, `packages/scene-runtime/src/interaction-cues.ts:97-102`, `pose-placement.ts:195-202`, `packages/scene-runtime/src/interaction-cues.ts:225-231`. **Proposed fix** — Have the helper call placement.capture(2) directly. Clamp the retained anchor inside a 12 px inset.

## puerto-rican-guiro

Scrape down and up, optionally repeat the stroke, then tap Finish.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **The repeat reverses under a still-descending finger.** At 30 px the repeat has completed its downstroke. At the 40 px acceptance point it is already coming back. At 60 px the stick is back at the start and the 850 ms normal-motion settle has no remaining motion. See `puerto-rican-guiro/scene.ts:45-54`, `puerto-rican-guiro/scene.ts:75-86`, `puerto-rican-guiro/scene.ts:101-107`, `puerto-rican-guiro/scene.ts:116`, `puerto-rican-guiro/scene.ts:146`. **Proposed fix** — Map the held drag to the first half only. Animate the return over about 300 ms after a valid release.

## purepecha-copper-bowl

Wipe the bowl with the pad, then transfer it to the felt cradle.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `purepecha-copper-bowl/scene.ts:151`, `purepecha-copper-bowl/scene.ts:159-167`, `purepecha-copper-bowl/scene.ts:171-172`.

- [category: success] [severity: medium] **A 4 px nudge can complete the wipe.** At 320×240 the pad marker and goal are about 40.5 px apart, yet a 4 px move toward the bowl advanced to 1. The entire shell receives a margin and maxTravel does not gate this action. See `purepecha-copper-bowl/scene.ts:117-118`, `purepecha-copper-bowl/scene.ts:141-155`, `touch-target.ts:59`. **Proposed fix** — Require 12 px toward the shell and show the pad contact point before starting the wipe animation.

## scottish-first-footing

Inspect the coal, carry it through the doorway and place it in the hearth.

See S5, S8 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: critical] **An edge drop puts the coal beyond touch and disables assistance.** After inspection at 320×408, start 35 px left of the coal marker, move in 25 equal steps to (319,407) and lift. In both motion modes the anchor reached x=367.5 and the leftmost projected coal vertex was at x=326. Even the 22 px picker rejects all rays outside the canvas. The helper also tries to start there and fails. Blur reset the pose and restored the helper. There is no remaining in-stage touch path from this position. See `scottish-first-footing/scene.ts:68-76`, `scottish-first-footing/scene.ts:102-104`, `scottish-first-footing/scene.ts:124-129`, `scottish-first-footing/carry.ts:51-66`, `scottish-first-footing/carry.ts:88-91`, `scottish-first-footing/model.ts:61-71`, `scottish-first-footing/model.ts:120`, `pose-placement.ts:109-110`, `touch-target.ts:83-95`. **Proposed fix** — Restore the last collision-free pose with the grip at least 12 px inside the canvas on a bad drop. Make assist recover that pose before routing to the hearth.

- [category: hint] [severity: high] **The straight guide leads into an obstacle.** Dragging directly between the two markers failed at 320×240, 320×408 and 768×680. At 320×408 the coal stopped near (146,236) on the way from (181,282) to (116,197). The collision sweep rebases on contact and the helper uses intermediate routing nodes. See `scottish-first-footing/scene.ts:55-59`, `scottish-first-footing/scene.ts:68-76`, `scottish-first-footing/carry.ts:68-74`, `scottish-first-footing/carry.ts:88-103`. **Proposed fix** — Point first to the reachable doorway nodes, then switch to the hearth after entered. Flash the blocking edge on collision.

## setsubun-mamemaki

Slide the door open, then drag the beans up and down in separate turns.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **A mostly downward pull opens the sliding door.** At 320×408 a 35 px right, 150 px down move advanced the door step. Its slightly sloped rail converts vertical movement to opening distance and discards cross-track error. See `setsubun-mamemaki/scene.ts:51-61`, `setsubun-mamemaki/scene.ts:70-74`. **Proposed fix** — Require a right-dominant stroke and limit cross-track error to max(22 px, half the along-track displacement).

## slavic-wreath

Tap to weave, carry the wreath to the water and let the drift finish automatically.

See S6 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: critical] **An outside release can block weaving and its button.** The weave tap sets interactionPointerId. Only the later placement enables the capture helper. Releasing over the page left the ID set. A new pointer ID and the helper both failed. Blur cleared the ID. This affects uncaptured input such as a a mouse. A matching end on the layer or deactivation can also clear the stale ID. See `slavic-wreath/scene.ts:539-551`, `slavic-wreath/scene.ts:562-597`, `slavic-wreath/scene.ts:629-635`. **Proposed fix** — Capture the weave pointer and add a window-level end fallback that cancels an outside release. Clear the ID before calling any step logic.

- [category: recognition] [severity: medium] **Returning to the ring after a drag counts as weaving.** The weave phase ignores moves. A 60 px out-and-back path followed by release on the ring advanced to 1. See `slavic-wreath/scene.ts:562-571`. **Proposed fix** — Remember peak excursion and reject a tap once movement reaches 12 px.

- [category: logic] [severity: medium] **Weaving can start with a second finger still down.** A second down 4 px from the first is ignored while the first ID remains set. Releasing the first finger on the ring advanced to 1 with the second still held. The common single-object controller cancels that sequence. See `slavic-wreath/scene.ts:549-555`, `slavic-wreath/scene.ts:562-575`, `object-pointer.ts:33-42`. **Proposed fix** — Use the single-pointer controller for weaving and block the tap until all contacts lift after a second down.

## sorbian-painted-egg

Paint the egg with the brush, then seat it in the ceramic cup.

**[S1](#cross-cutting--shared-code) · critical.** Holding the final placement or pressing the page during the ending can block completion. See `sorbian-painted-egg/scene.ts:224`, `sorbian-painted-egg/scene.ts:247-255`, `sorbian-painted-egg/scene.ts:275-276`. Also see S9 in [shared code](#cross-cutting--shared-code).

- [category: success] [severity: medium] **A short brush move paints well before the marker.** At 320×408 the grip-to-patch distance was about 97 px. A 12 px move along it completed painting. After the travel gate, any shell hit by the offset tip qualifies. See `sorbian-painted-egg/scene.ts:192-193`, `sorbian-painted-egg/scene.ts:210-215`, `sorbian-painted-egg/scene.ts:220-232`. **Proposed fix** — Make the intended patch the receiver with an 18 px allowance, and guide the grip to the position that aligns the tip.

## sri-lankan-bodhi-puja

Lift the pitcher, move it right and drag down to pour.

See S2, S3 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **Water feedback depends on event spacing.** The 20% preview converts 1 px to 0.0033 of the motion, below the 0.005 slosh gate. Sixty 1 px moves generate no held slosh, while one 60 px sample sends a 2.8 impulse before axis scaling. See `sri-lankan-bodhi-puja/scene.ts:58-65`. **Proposed fix** — Accumulate subthreshold movement until 0.005 and cap the impulse per frame, or use filtered velocity over 50 ms.

## st-brigids-cross

Drag four bundles to successive folding points and hang the cross on the lintel.

- [category: hint] [severity: medium] **The first three folds leave the same cue and dots.** The fold point changes, but the repeated placard omits the four-bundle count. The first dot only advances when woven reaches four. The long hint containing the count is clipped while that cue is active. See `st-brigids-cross/scene.ts:24-25`, `st-brigids-cross/scene.ts:125-127`, `st-brigids-cross/scene.ts:149-167`. **Proposed fix** — Show the current bundle number out of four on the placard and briefly mark each completed fold.

- [category: logic] [severity: medium] **Partial weaving disappears on resume.** Only the fourth fold sends checkpoint 1. Restoration maps checkpoint 0 to zero woven arms, losing one to three completed drops. See `st-brigids-cross/scene.ts:164-171`, `st-brigids-cross/scene.ts:224-226`, `contract.ts:5-9`, `contract.ts:25-26`. **Proposed fix** — Persist woven separately through the existing variant mechanism, keeping the three public checkpoints stable.

## sternsinger-house-blessing

Take chalk to the lintel, swipe right to write and return the chalk.

See S2, S3, S4 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: medium] **Writing stops tracking well before the end of the line.** At 320×408 the stroke spans about 151 px on screen. A 151 px drag previewed only about 30 px. The preview caps at 20% after 60 px of input. With normal motion the remaining animation blocks input for four seconds. See `sternsinger-house-blessing/scene.ts:13-15`, `sternsinger-house-blessing/scene.ts:43-45`, `sternsinger-house-blessing/scene.ts:58-69`, `sternsinger-house-blessing/scene.ts:91`, `sternsinger-house-blessing/scene.ts:117-119`. **Proposed fix** — Map travel to projected line length up to 85% and scale the remaining duration to the unwritten portion. Keep the short swipe shortcut.

## thai-songkran-elders

Carry the bowl to the hands, then pull down to pour.

See S2, S3, S5 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: high] **The gap between two fingers can complete the pour.** At the pour step, put one finger 20 px above the bowl marker and one 20 px below. Lift the first, move the second 1 px down and lift. That reached checkpoint 3 at both 320×408 and 768×680. Rotation and rebasing do nothing in this step, so the 40 px separation counts as travel from the first finger’s origin. See `thai-songkran-elders/scene.ts:60-82`, `thai-songkran-elders/scene.ts:111`, `free-placement-pointer.ts:49-58`, `free-placement-pointer.ts:116-132`. **Proposed fix** — Allow pairing only during carry. On a second contact during pouring, cancel the stroke and wait for both fingers to lift.

## theravada-water

Drag the pitcher vertically, carry the petal onto the water, then tap the basin.

See S6, S7 in [shared code](#cross-cutting--shared-code).

- [category: logic] [severity: critical] **Releasing off the layer can block the final offering and its button.** The final offering records a pointer ID with both gesture handles disabled. The scene has no explicit capture or window end listener for that tap. Releasing on the page left subsequent IDs and the enabled offering button unable to finish until blur. This is reproducible with uncaptured pointer delivery. A matching end on the layer or deactivation can also clear the stale ID. See `theravada-water/scene.ts:466-476`, `theravada-water/scene.ts:486-498`, `theravada-water/scene.ts:512-540`, `theravada-water/scene.ts:575-576`, `theravada-water/scene.ts:602-609`, `theravada-water/scene.ts:108-115`. **Proposed fix** — Use createObjectPointer for the final tap or capture on down and cancel on a matching window end outside the layer.

- [category: recognition] [severity: medium] **A mostly horizontal swipe pours the pitcher.** The pitcher checks only absolute vertical displacement with no hold. At 320×408 a 150 px rightward swipe with 40 px upward drift reached checkpoint 1. See `theravada-water/scene.ts:541-558`, `packages/gestures/src/tilt.ts:28-43`. **Proposed fix** — Keep the two vertical directions, require 40 px along Y and limit horizontal displacement to max(20 px, half the vertical distance).

- [category: recognition] [severity: medium] **A returning drag completes the final tap.** The last step ignores movement samples and checks only the release hit and net distance. Moving 60 px right and back to the basin before release completed the ritual. See `theravada-water/scene.ts:486-498`, `theravada-water/scene.ts:507-516`. **Proposed fix** — Track peak displacement throughout the offering and invalidate the tap at 12 px.

- [category: logic] [severity: medium] **Two contacts can submit the final offering.** A second down 4 px away leaves the first tap armed. Lifting the first finger over the basin reached checkpoint 3 while the other was still held. Only the owner ID is checked. See `theravada-water/scene.ts:486-498`, `theravada-water/scene.ts:512-525`, `object-pointer.ts:33-42`. **Proposed fix** — Cancel the pending offering when another contact arrives and rearm only after both contacts end.

## tibetan-khata-greeting

Move the scarf toward the recipient and make a second placement into their hands.

See S5 in [shared code](#cross-cutting--shared-code).

- [category: hint] [severity: medium] **The last “short right drag” is actually a destination test.** At 768×680 the handoff spans about 84 px. A 60 px stroke along the arrow did not finish. On move the scene checks the anchor before clamping the scarf. On release it tests the unclamped pose again, then keeps an in-bounds miss. The live hint promises a short drag. See `tibetan-khata-greeting/scene.ts:15-17`, `tibetan-khata-greeting/scene.ts:74-83`, `tibetan-khata-greeting/scene.ts:145-168`, `tibetan-khata-greeting/scene.ts:193`. **Proposed fix** — Use the same “move to the hands” instruction as the destination cue. Evaluate placement.ready after clamping so the visible pose is authoritative.

## tibetan-water-bowls

Lift the jug, fill seven bowls in order, then return it to the side.

See S4 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: high] **Each pour starts almost on top of its destination.** At 320×408 the seven pour cues span roughly 10–11 px each, giving initial radii near 4–5 px. A 6 px move toward the first bowl committed it, whereas jumping directly past the small circle can miss. At 768×680 the spans are about 24–25 px. See `tibetan-water-bowls/scene.ts:46-56`, `tibetan-water-bowls/scene.ts:64-71`, `pose-placement.ts:98-105`, `pose-placement.ts:121-126`. **Proposed fix** — Use a directed tilt stroke of 16–24 px with 12 px cross tolerance, or separate the projected ready and tilted positions by at least 28 px.

## vietnamese-five-fruit-tray

Place the orange, green apple and pear on the marked tray positions.

See S4 in [shared code](#cross-cutting--shared-code).

- [category: touch-tolerance] [severity: medium] **The first fruit has little pickup space below its marker.** At 320×408 the first two markers projected about 17 px apart in successive steps. A press 8 px below the orange marker failed at both 320×408 and 768×680 despite the nominal 22 px margin. The picker preserves foreground occlusion. See `vietnamese-five-fruit-tray/scene.ts:43-44`, `vietnamese-five-fruit-tray/scene.ts:52`, `vietnamese-five-fruit-tray/model.ts:58-60`, `vietnamese-five-fruit-tray/model.ts:70`, `touch-target.ts:89-102`. **Proposed fix** — Separate the preparation positions until the projected centers are at least 44 px apart, or lift the first cue onto an unobstructed patch.

## votive-candle-catholic

Place the candle in the open slot, tap the wick and wait for the glow.

**[S1](#cross-cutting--shared-code) · critical.** A page press during the ending can block completion. See `votive-candle-catholic/scene.ts:249-263`, `votive-candle-catholic/scene.ts:276-278`. Also see S4 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: medium] **A returning swipe lights the wick as a tap.** The wick stage tests hits only at down and up. A 60 px excursion ending on the wick still lit it. Movement is ignored once step is nonzero. See `votive-candle-catholic/scene.ts:209-215`, `votive-candle-catholic/scene.ts:225-241`. **Proposed fix** — Track peak travel for wick taps and reject at 12 px. Retain the existing 22 px pickup tolerance.

## yeondeunghoe

Tap or push the lotus lantern upward, then watch it rise and finish automatically.

See S6, S7 in [shared code](#cross-cutting--shared-code).

- [category: recognition] [severity: high] **A downward pull launches the lantern.** The scene describes an upward push but passes the unsigned 40° trigger to goRise. A move 60 px down advanced before release. Horizontal deviation is also unconstrained. See `yeondeunghoe/scene.ts:29`, `yeondeunghoe/scene.ts:614-627`, `yeondeunghoe/scene.ts:635-651`, `packages/gestures/src/tilt.ts:28-43`. **Proposed fix** — Use a signed upward threshold of 40 CSS px with at most 24 px lateral drift, and retain the separate tap path.

- [category: recognition] [severity: medium] **A horizontal round trip launches the lantern as a tap.** The object controller has no move callback. At 320×408 a 60 px rightward excursion back to the marker launched the lantern without any upward stroke. The release test only sees the zero final offset. See `yeondeunghoe/scene.ts:614-627`, `yeondeunghoe/scene.ts:637-643`. **Proposed fix** — Record maximum distance while held and disallow the tap path once it reaches 12 px. Keep the upward stroke available.

## Summary

| ritual | category | severity | summary | proposed fix |
| --- | --- | --- | --- | --- |
| (shared) | logic | critical | S1 · A held pointer can consume the only completion callback | Give the timer its own idempotent completion path independent of pointer ownership. Retain the input lock for user actions. Assert one checkpoint 3 with a hold across expiry, with a page press, and after pause and resume. |
| (shared) | recognition | medium | S2 · A 25 px wrong-way start prevents a corrected stroke from counting | Rearm after crossing the origin and traveling 8 px in the intended direction. Measure the new stroke from the crossing and use the same 0.000001 px epsilon at the reversal boundary. |
| (shared) | recognition | medium | S3 · The 60 px shortcut accepts large sideways excursions | Keep overtravel legal but require the final 24 px to stay in the direction cone or wait for 80 ms of stable alignment after large lateral excursions. |
| (shared) | recognition | medium | S4 · A fast placement can cross the target between events | For auto-placement, check the closest point on the in-bounds segment as in path-sweep.ts. Limit overshoot to 40 px, interpolate the carried pose there and rerun departure and occlusion checks before accepting. |
| (shared) | logic | medium | S5 · A 1 px lift wobble switches inspection back to placement | After rebasing, keep inspection mode until the remaining finger moves at least 6 CSS px. Treat smaller end deltas as inspection release. |
| (shared) | touch-tolerance | medium | S6 · Legacy drag and tilt assume capture always succeeds | Use a single owner per gesture, guard the optional method and cancel that owner on window up or cancel outside the layer. Clear tracking on failure. |
| (shared) | recognition | medium | S7 · A vertical stroke delivered only on release is lost | Process a finite changed release Y even without a move, once for the owner. Preserve cancellation and hold checks. |
| (shared) | recognition | medium | S8 · A long drag can open the close-up as a tap | Track maximum excursion in ready and require a release within 12 px of the initial contact, or explicitly label drag-to-inspect. |
| (shared) | hint | low | S9 · Auto-placement clears the release prompt before it can appear | Compute readiness once. For automatic placement, pulse the destination on acceptance for 150 ms and reserve the release prompt for actual release gates. |
| (shared) | hint | medium | S10 · The visible helper label conceals what tapping will do | Show a localized short verb such as “Place for me” alongside the helper label. Preserve the 44 px minimum and existing accessible name. |
| aland-votive-ship | touch-tolerance | medium | A permitted mast grip can miss the marked socket | Show a landing dot on the carried lower anchor and offset the finger guide by the pickup delta. Keep anchor-based acceptance. |
| amazigh-woven-rug | success | medium | A 4 px adjustment can count as weaving | Require 10 px of intentional movement and bound the first drop radius by 42% of the projected span. |
| balinese-canang-sari | logic | medium | A second finger freezes translation without providing rotation | Opt out of pairing on the flower and explicitly cancel until both lift. For the tray, implement yaw inspection or continue tracking only the original finger. |
| balinese-canang-sari | hint | low | Canceling the tray restores an obsolete lift hint | Restore placementHint() on cancellation as well as on sync. |
| barcelos-clay-rooster | success | high | A 6 px brush move paints the rooster | Test the paint patch and adjacent breast geometry only. Require at least 12 px of travel and project the tip offset into the guide. |
| blang-tea | touch-tolerance | medium | Off-center handle grabs miss the indicated pour | Include the actual pickup offset in projectedGuide and mark the spout while it approaches the cup. |
| bonfim-ribbon | hint | low | The alternating pull direction is only in the small arrow during normal play | Add “pull left” to the second label and “pull right” to the first and third. |
| brat-bride-cloth | hint | high | The single right arrow conceals an area-coverage task | Show a horizontal two-way sweep and highlight the next uncovered strip. Publish a live percentage normalized to the 82% threshold. |
| brat-bride-cloth | recognition | medium | A fast stroke past the hem can paint nothing | Clip each segment to the cloth rectangle before clearing the previous point. Still roll back canceled or outside-canvas releases. |
| breton-banner | touch-tolerance | low | The staff grip has an asymmetric pickup margin | Move the staff marker onto a clear portion of the wrapping and retest all four 16 px offsets without bypassing the cloth. |
| chinese-ruyi-scepter | logic | medium | Empty-space presses raise the scepter | Set a held flag only after placement.begin succeeds. Clear it on release, inspection end, automatic placement and cancel. |
| chinese-shadow-puppet | recognition | medium | Maximum displacement substitutes for stroke length | Sum consecutive segment lengths for drags. Keep maximum displacement for tap slop. |
| chinese-tangram | touch-tolerance | medium | Small pieces get no pickup margin | Add an occlusion-aware 16–22 px margin around the active piece, retaining exact visible-piece hits first. |
| crane | recognition | medium | A long excursion can count as a fold tap | Track maximum distance since down, canceling the fold tap at 12 px while keeping lift behavior unchanged. |
| crane | logic | medium | Leaving mid-fold loses up to three completed folds | Save the settled form index from 0 through 3 as scene substate and restore that form with foldK at 1. Keep checkpoint 1 for the finished crane. |
| crane | hint | low | The fold guide omits the four-tap count | Label the cue “Fold 1 of 4” through “Fold 4 of 4” and update the count as each animation settles. |
| czech-bead-star | logic | low | The configured rotation stage has no interactive interval | Keep the automatic glow and remove the unreachable rotate and tap bindings, or give rotation its own active step before the timer. |
| czech-pilgrim-journal | recognition | medium | A fully open cover can spring shut | Drive a ready signal from the actual cover test, or accept at 95% turn with up to 32 px vertical drift. |
| daruma-eye-painting | recognition | high | A swipe from the doll can paint the eye without the brush | Distinguish brush, eye tap and acknowledgment at down. Require matching start and end hits plus less than 12 px maximum travel for taps. |
| daruma-eye-painting | success | medium | The doll seats on tap-sized motion | Separate the projected held and seated poses by at least 24 px and require 12 px of downward intent. |
| fgs-buddha-bathing | other | low | Touch placement skips the scoop ripple | Trigger the scoop ripple once when the held ladle leaves its start by 8 px. Keep the existing helper timing and reduced-motion guard. |
| finnish-virpominen | hint | low | The wave previews only a small part of the motion | Drive the visible wave through roughly 50% while held, then play its return on release. Keep the existing ready prompt. |
| irish-bodhran | logic | medium | Resuming loses the second beat or changes the next end | Persist the capped count and next end as a compatible substate. Restore both before setting the dots and enabling Finish. |
| irish-bodhran | hint | medium | The first tip moves against the swipe arrow | Keep the swipe guide at its starting point while the tip pivots, with a 40 px downward track and a separate impact marker. |
| japanese-kendama | touch-tolerance | high | The handle requires a direct mesh hit | Use createTouchTarget with a 22 px margin on the handle and retain nearer ball or cup occlusion. |
| japanese-kendama | hint | medium | A fully previewed catch still locks input for 850 ms | Show readiness from the 40 px predicate and scale the remaining animation by 1 − amount, with a 100 ms minimum. |
| japanese-koinobori | recognition | high | Another downward pull also hooks the weight | Require rightward dominance on the final hook and limit perpendicular error to 12 px for this short rail. |
| kagami-biraki-sake | touch-tolerance | medium | The first lift has a narrow acceptance circle | For this short lift allow a 12 px radius once travel toward the goal exceeds half the span. Reject taps. |
| lanna-sand-pagoda | touch-tolerance | medium | An in-bounds release can hide the pole marker | Keep the pole anchor 12 px inside the canvas on free release, or return to the last visible pose. |
| lantern | hint | medium | The first 1.6 seconds advertise a missing writing option | When deferWishWriting is true show just the hanging instruction. Enable the drag guide when the plaque becomes interactive. |
| lantern | recognition | medium | A drag back to the lantern lights it as a tap | Track peak displacement while lighting and discard the tap once it reaches 12 px. |
| mexican-metate | recognition | high | Following the moving stone fails the vertical test | Derive the first two axes and arrows from the projected endpoints, keeping the clean vertical swipe as an alternative. |
| mexican-metate | touch-tolerance | medium | The marker sits close to the exact pickup edge | Move the anchor toward the visible middle of the stone and allow a 16 px visible-edge margin. |
| mexican-molinillo | recognition | medium | A mostly horizontal swipe immerses the whisk | Require downward dominance and cap lateral drift at the larger of 22 px or half the downward travel before committing. |
| mexican-tortilla-press | touch-tolerance | high | The lid knob is difficult to acquire from its marker | Give the knob and grip a 22 px visible-geometry margin, preserving direct grabs on their assemblies. |
| mezuzah-doorpost | recognition | high | The alignment motion points much more up than right | Project the case path for the second arrow and accept either that vector or the original rightward swipe. |
| niue-shell-necklace | recognition | medium | A mostly horizontal pull satisfies the upward instruction | Align the label with the up-right rail. Reject cross-track movement over max(12 px, 20% of the distance along the rail) and draw the rail while held. |
| phuang-malai | hint | medium | Four cluster drops share one unchanged step indicator | Show “Cluster 1 of 4” through “Cluster 4 of 4” on the active guide and confirm each insertion. |
| phuang-malai | logic | medium | Leaving during stringing loses up to three accepted clusters | Store the 0–3 partial count as compatible scene substate and rebuild those seated clusters on resume. |
| pucara-rooftop-bulls | logic | high | A parked platform can disable both the marker and helper | Have the helper call placement.capture(2) directly. Clamp the retained anchor inside a 12 px inset. |
| puerto-rican-guiro | recognition | medium | The repeat reverses under a still-descending finger | Map the held drag to the first half only. Animate the return over about 300 ms after a valid release. |
| purepecha-copper-bowl | success | medium | A 4 px nudge can complete the wipe | Require 12 px toward the shell and show the pad contact point before starting the wipe animation. |
| scottish-first-footing | logic | critical | An edge drop puts the coal beyond touch and disables assistance | Restore the last collision-free pose with the grip at least 12 px inside the canvas on a bad drop. Make assist recover that pose before routing to the hearth. |
| scottish-first-footing | hint | high | The straight guide leads into an obstacle | Point first to the reachable doorway nodes, then switch to the hearth after entered. Flash the blocking edge on collision. |
| setsubun-mamemaki | recognition | medium | A mostly downward pull opens the sliding door | Require a right-dominant stroke and limit cross-track error to max(22 px, half the along-track displacement). |
| slavic-wreath | logic | critical | An outside release can block weaving and its button | Capture the weave pointer and add a window-level end fallback that cancels an outside release. Clear the ID before calling any step logic. |
| slavic-wreath | recognition | medium | Returning to the ring after a drag counts as weaving | Remember peak excursion and reject a tap once movement reaches 12 px. |
| slavic-wreath | logic | medium | Weaving can start with a second finger still down | Use the single-pointer controller for weaving and block the tap until all contacts lift after a second down. |
| sorbian-painted-egg | success | medium | A short brush move paints well before the marker | Make the intended patch the receiver with an 18 px allowance, and guide the grip to the position that aligns the tip. |
| sri-lankan-bodhi-puja | recognition | medium | Water feedback depends on event spacing | Accumulate subthreshold movement until 0.005 and cap the impulse per frame, or use filtered velocity over 50 ms. |
| st-brigids-cross | hint | medium | The first three folds leave the same cue and dots | Show the current bundle number out of four on the placard and briefly mark each completed fold. |
| st-brigids-cross | logic | medium | Partial weaving disappears on resume | Persist woven separately through the existing variant mechanism, keeping the three public checkpoints stable. |
| sternsinger-house-blessing | hint | medium | Writing stops tracking well before the end of the line | Map travel to projected line length up to 85% and scale the remaining duration to the unwritten portion. Keep the short swipe shortcut. |
| thai-songkran-elders | logic | high | The gap between two fingers can complete the pour | Allow pairing only during carry. On a second contact during pouring, cancel the stroke and wait for both fingers to lift. |
| theravada-water | logic | critical | Releasing off the layer can block the final offering and its button | Use createObjectPointer for the final tap or capture on down and cancel on a matching window end outside the layer. |
| theravada-water | recognition | medium | A mostly horizontal swipe pours the pitcher | Keep the two vertical directions, require 40 px along Y and limit horizontal displacement to max(20 px, half the vertical distance). |
| theravada-water | recognition | medium | A returning drag completes the final tap | Track peak displacement throughout the offering and invalidate the tap at 12 px. |
| theravada-water | logic | medium | Two contacts can submit the final offering | Cancel the pending offering when another contact arrives and rearm only after both contacts end. |
| tibetan-khata-greeting | hint | medium | The last “short right drag” is actually a destination test | Use the same “move to the hands” instruction as the destination cue. Evaluate placement.ready after clamping so the visible pose is authoritative. |
| tibetan-water-bowls | touch-tolerance | high | Each pour starts almost on top of its destination | Use a directed tilt stroke of 16–24 px with 12 px cross tolerance, or separate the projected ready and tilted positions by at least 28 px. |
| vietnamese-five-fruit-tray | touch-tolerance | medium | The first fruit has little pickup space below its marker | Separate the preparation positions until the projected centers are at least 44 px apart, or lift the first cue onto an unobstructed patch. |
| votive-candle-catholic | recognition | medium | A returning swipe lights the wick as a tap | Track peak travel for wick taps and reject at 12 px. Retain the existing 22 px pickup tolerance. |
| yeondeunghoe | recognition | high | A downward pull launches the lantern | Use a signed upward threshold of 40 CSS px with at most 24 px lateral drift, and retain the separate tap path. |
| yeondeunghoe | recognition | medium | A horizontal round trip launches the lantern as a tap | Record maximum distance while held and disallow the tap path once it reaches 12 px. Keep the upward stroke available. |
