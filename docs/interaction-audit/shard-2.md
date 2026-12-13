# Shard 2 interaction audit — 52 rituals

**68 findings** across the shard, counting each shared issue once. 3 critical, 9 high, 48 medium and 8 low. The completion blockers are S1, S2 and the suspension case in `mizuhiki`. Shared references in a ritual’s flow apply in addition to its local findings.

Reviewed `feat/interaction-ab` at `0d894d21` against `docs/interaction-audit/shard-2.txt`. This is a source audit with targeted, in-memory Node/JSDOM probes. The probes ran the TypeScript scene handlers, Three.js cameras, meshes, raycasts and gesture logic with simulated pointer events. Rendering, audio, locale translation and native pointer capture were stubbed. No physical phone, tablet, browser click synthesis, motion sensor or OS interruption was tested. Proposed thresholds are starting values for device testing.

- **Measurements** — Coordinates are relative to the canvas top left in CSS px. The test rectangles were 320 × 224, 390 × 408 and 768 × 440, described below as short, intermediate and wide. Two-size comparisons use short and wide. These are synthetic stages within the immersive height limits. Probes used reduced motion unless otherwise indicated. For measured snap distances, moves followed the projected pickup-to-target line in 1 px increments until capture released and the checkpoint changed. Placement offset probes went directly to the offset endpoint. Cue centers refer to projected object anchors.
- **Scale and ownership** — Projection uses the client rectangle. The default and maximum touch margin is 22 CSS px. Exact mesh tests scale with projected geometry. DPR needs no extra multiplier here. Placement tests project the carried contact and check the fingertip separately. The stage disables native panning. The ordinary object controller cancels on a second contact, handles capture loss and samples changed up coordinates. Free placement can rebase onto the remaining finger after a valid two-touch turn. (`packages/scenes/src/touch-target.ts:3-15,55-59`, `packages/scenes/src/procedural-kit.ts:478-495,520-533`, `packages/scenes/src/placement-hit.ts:14-21`, `packages/scenes/src/object-pointer.ts:33-45,55-98`, `packages/scenes/src/free-placement-pointer.ts:45-69,101-149`, `packages/app/src/style.css:3792-3812,5109-5114`).
- **Visible guidance** — While an on-object guide is active, the long hint is generally clipped. Notices remain visible and ready, drop-ready and progress text can take over the placard. A new guide can wait 120 ms for a retiring one. Most auxiliary actions display a generic helper label with the actual action in the accessible name. Quiet endings suspend the guides. (`packages/app/src/style.css:3894-3917,4199-4205,4232-4240`, `packages/scenes/src/scene-localization.ts:51-73`, `packages/scene-runtime/src/interaction-cues.ts:76-83,218-225,265-290`).
- **Lifecycle** — The app defers wish writing. The host caps frame deltas at 50 ms and issues one inactive update with zero delta on suspension, including page visibility changes. The audit checked ownership, cancellation, resumption, callbacks and timer handoff against this path. (`packages/scenes/src/contract.ts:5-25`, `packages/app/src/scene-experience.tsx:68-72`, `packages/app/src/procedural-scene.ts:97-120,149-180`, `packages/scene-runtime/src/index.ts:83-92`).

## Cross-cutting / shared code

- [category: logic] [severity: critical] **S1 · Finish disables itself mid-press.** The window capture listener adds even a standalone button press to the pointer set. On the next frame these scenes set the button’s disabled property from isBusy(). Window up removes the ID, but the button stays disabled until another frame. In all five probes, down on enabled Finish → update → up → immediate button.click() left progress at 2. The same click after one update reached 3. A touch-only player whose presses span a frame can repeat this indefinitely. Sansi also disables all note buttons. Direct keyboard activation and sufficiently fast presses can bypass it.
  - **Proposed fix** — Track object ownership separately from page contacts. Keep a sole control press enabled, retain the click guard and block multi-touch or a finger still down after placement. Test with a frame between down and up.
  - `packages/scenes/src/object-pointer.ts:33-36,86-98,109`, `packages/scenes/src/czech-wooden-ratchet/scene.ts:80-87,103-106,135`, `packages/scenes/src/estonian-village-swing/scene.ts:81-88,104-107,136`, `packages/scenes/src/finnish-kantele/scene.ts:82-88,101-106,140`, `packages/scenes/src/german-jumping-jack/scene.ts:78-85,101-104,133`, `packages/scenes/src/malawi-sansi/scene.ts:98-104,125-128,147`
  - **Affected rituals** — `czech-wooden-ratchet`, `estonian-village-swing`, `finnish-kantele`, `german-jumping-jack`, `malawi-sansi`

- [category: logic] [severity: critical] **S2 · A held contact can stall the automatic ending until remount.** The ending cancels input once and disables the layer, but the window listener continues to track unrelated downs. At the deadline the timer marks itself finished and hides its progress before calling the scene. Each listed callback returns on isBusy(), with no retry. Even if a focus event restores the controls, the terminal guards require the one-time timer callback for a no-text finish. Starting at checkpoint 2, run one 50 ms update, press the underlying canvas at (50,50), run 24 more updates, release and run another 80. With reduced motion all eleven remained at 2 with the button hidden and input disabled. All eleven reached 3 without that press. The same stall reproduced with normal motion at 390 × 408, holding across the 3 s deadline. As a control, clootie-well-rag reached 3 with the same press. Holding the original placement touch past the deadline also keeps isBusy() true. The normal timer defaults to 3 s, reduced to 0.6 s.
  - **Proposed fix** — Let the timer invoke a dedicated completion path that ignores pointer occupancy while retaining active, step and re-entry checks. Alternatively keep the timer pending until the scene accepts completion. Test holding both a final placement and a new touch past expiry.
  - `packages/scenes/src/quiet-ending.ts:44-47,66-85,90-108,122-125`, `packages/scenes/src/object-pointer.ts:27-36,86-109`, `packages/scenes/src/andalusian-ceramic-tile/scene.ts:160-161,169,174-175`, `packages/scenes/src/bai-indigo-cloth/scene.ts:1213-1214,1225,1253-1254`, `packages/scenes/src/catalan-festival-giant/scene.ts:401-402,409,413-415`, `packages/scenes/src/dalarna-wooden-horse/scene.ts:428-429,436,440-442`, `packages/scenes/src/fijian-woven-fan/scene.ts:215-216,224,241-243`, `packages/scenes/src/hongsheng-red-string/scene.ts:231-232,240,331-332`, `packages/scenes/src/minangkabau-spinning-top/scene.ts:177-178,186,203-204`, `packages/scenes/src/peruvian-engraved-gourd/scene.ts:206,214,228-229`, `packages/scenes/src/sicilian-painted-cart/scene.ts:181-182,189,198-201`, `packages/scenes/src/slovak-wire-bird/scene.ts:173-174,181,191-194`, `packages/scenes/src/turkish-ebru-paper/scene.ts:616,624,646-647`, `packages/scenes/src/clootie-well-rag/scene.ts:733`
  - **Affected rituals** — `andalusian-ceramic-tile`, `bai-indigo-cloth`, `catalan-festival-giant`, `dalarna-wooden-horse`, `fijian-woven-fan`, `hongsheng-red-string`, `minangkabau-spinning-top`, `peruvian-engraved-gourd`, `sicilian-painted-cart`, `slovak-wire-bird`, `turkish-ebru-paper`

- [category: recognition] [severity: medium] **S3 · A longer drag bypasses path validation.** In the default directional predicate, a 100 px sideways detour, return to origin, then 59 px along the arrow fails. Make that last leg 60 px and the full-distance branch ignores both peak cross travel and the accumulated path. Conversely, an initial 25 px reverse excursion rejects even a clean correction for the rest of that touch. The gourd uses 75 for full travel. The throw has extra cross guards on its diagonal axes. Endpoints still need to be aligned.
  - **Proposed fix** — Restart the measurement when the finger returns within 8 px of origin. Apply the same lateral guard to both branches, using the most recent deliberate stroke and allowing straight overtravel.
  - `packages/scenes/src/directional-drag.ts:33-48`, `packages/scenes/src/object-pointer.ts:59-66`, `packages/scenes/src/peruvian-engraved-gourd/scene.ts:179-182,198-201`, `packages/scenes/src/turkish-ebru-paper/scene.ts:600-612`, `packages/scenes/src/udo-undama/scene.ts:89-93,105-121`
  - **Affected rituals** — `chinowa-kuguri`, `czech-wooden-ratchet`, `estonian-village-swing`, `finnish-kantele`, `german-jumping-jack`, `indian-charkha`, `japanese-daruma-otoshi`, `japanese-shishi-odoshi`, `korean-yutnori`, `lam-tsuen-wishing-tree`, `malawi-sansi`, `nanakusa-gayu`, `peruvian-engraved-gourd`, `scottish-plunge-churn`, `tamagushi-offering`, `turkish-ebru-paper`, `udo-undama`, `welsh-drop-spindle`, `yusheng-lohei`

- [category: success] [severity: medium] **S4 · Crossing a snap target depends on event spacing.** The placement helper checks only sampled anchor positions. On the first japanese-kumade ornament at 320 × 224, moving from 26 px before the goal to 26 px past it and releasing missed the 22 px circle. Adding a sample at the center advanced to 1 before release. The final up sample cannot reconstruct the skipped crossing. This affects automatic placement steps.
  - **Proposed fix** — Test the swept segment between valid projected contacts. Recheck bounds and both depth tests at the closest point. Clear history on rebase, cancellation or invalid samples.
  - `packages/scenes/src/pose-placement.ts:92-105,123-142`, `packages/scenes/src/object-pointer.ts:59-66,103-108`, `packages/scenes/src/free-placement-pointer.ts:105-115,160-164`, `packages/scenes/src/japanese-kumade/scene.ts:57-68`, `packages/scenes/src/japanese-kadomatsu/scene.ts:55-75`
  - **Affected rituals** — `chinese-steelyard`, `hiiragi-iwashi`, `japanese-daruma-otoshi`, `japanese-hamaya`, `japanese-kadomatsu`, `japanese-kumade`, `japanese-shishi-odoshi`, `kameido-usokae`, `korean-sotdae`, `korean-yutnori`, `mochigase-nagashibina`, `nanakusa-gayu`, `neapolitan-cornicello`, `paper-pinwheel`, `romanian-martisor`, `rosh-hashanah-apple-honey`, `russian-matryoshka`, `tamagushi-offering`, `udo-undama`, `vietnamese-bamboo-dragonfly`, `zeniarai-coin-washing`

- [category: hint] [severity: medium] **S5 · Two-finger help omits where both touches must start.** The visible help says to drag with two fingers to rotate. The second finger must also start on the held object. A touch on nearby space rejects the pair, abandons the grab and invokes the scene reset. The gate is especially relevant on thin and small objects.
  - **Proposed fix** — Say to put both fingers on the item. Consider allowing a second contact within 32 CSS px of its silhouette while the first owns it. Keep off-stage and third-contact cancellation.
  - `packages/scenes/src/placement-inspection.ts:7-16`, `packages/scene-runtime/src/interaction-cues.ts:263-270,289-290`, `packages/scenes/src/free-placement-pointer.ts:37,50-58,138-144`, `packages/scenes/src/kameido-usokae/scene.ts:58-72,79`
  - **Affected rituals** — `japanese-hamaya`, `japanese-kadomatsu`, `kameido-usokae`, `korean-sotdae`, `mochigase-nagashibina`, `romanian-martisor`, `udo-undama`

- [category: recognition] [severity: low] **S6 · A long drag also triggers tap-to-inspect.** The ready phase tests the pickup only on down. It ignores all movement and opens inspection on any in-canvas up, even an attempted carry across the whole stage. The 6 px background-tap slop only applies once viewing.
  - **Proposed fix** — Track peak displacement in ready and cap tap pickup at 10 px, or explicitly show that dragging the item also opens inspection.
  - `packages/scenes/src/close-inspection.ts:7-16,160-178,205-206`, `packages/scenes/src/furin-wind-chime/handling.ts:121-127`
  - **Affected rituals** — `furin-wind-chime`, `japanese-hamaya`, `japanese-kadomatsu`, `korean-sotdae`, `mochigase-nagashibina`, `romanian-martisor`

- [category: recognition] [severity: medium] **S7 · A swipe delivered only on release disappears.** Spin and tilt require a previous nonzero move on their axis before sampling up. On the chime ribbon a 32 px upward stroke without a move event gave no progress, while adding a move at the endpoint gave 3 then 4. A 40 px left stroke on the wheel at 320 × 224 likewise needed a move to reach 1. Both strokes exceeded the respective tap allowances.
  - **Proposed fix** — Sample any changed, finite owner endpoint once on up, even with zero moves. Share a tap slop with the scene and never synthesize movement on cancel.
  - `packages/gestures/src/spin.ts:31-38,49-52`, `packages/gestures/src/tilt.ts:64-74`, `packages/scenes/src/furin-wind-chime/scene.ts:575-605`, `packages/scenes/src/tibetan-wheel/scene.ts:439-447,461-485`
  - **Affected rituals** — `furin-wind-chime`, `tibetan-wheel`

- [category: logic] [severity: medium] **S8 · Failed capture can leave a gesture owned after outside release.** Drag, tilt and spin set their tracking flag before an unguarded setPointerCapture call. They have local end listeners and a blur reset. If capture is unavailable or throws and release lands on a sibling, the helper keeps the old owner and refuses the next down until reset. Spring and wheel also hold independent pointer IDs. The chime has a separate outer cancellation path that disables tilt, so the missing capture guard there still risks an exception but the owner can recover.
  - **Proposed fix** — Guard capture and cancel the matching owner on window up or cancel outside the layer. Clear both scene and helper state on blur and deactivation. Unregister fallbacks on disposal.
  - `packages/gestures/src/drag.ts:17-22,37-45`, `packages/gestures/src/tilt.ts:52-62,80-88`, `packages/gestures/src/spin.ts:22-29,57-65`, `packages/scenes/src/celtic-folk-spring/scene.ts:377-388,419-425`, `packages/scenes/src/tibetan-wheel/scene.ts:430-460`, `packages/scenes/src/furin-wind-chime/scene.ts:570-573,586-596`
  - **Affected rituals** — `celtic-folk-spring`, `furin-wind-chime`, `tibetan-wheel`

- [category: hint] [severity: low] **S9 · The release prompt clears before it can be painted.** The same drop test sets a release instruction and immediately commits via finish(). The ensuing clear or sync removes it before paint. This also evaluates the placement hit twice for a move. There is no opportunity to act on this instruction.
  - **Proposed fix** — Compute the hit once per move and show a brief arrival confirmation on automatic commit. Reserve the release prompt for drops that wait for up.
  - `packages/scenes/src/drop-feedback.ts:5-18`, `packages/scenes/src/andalusian-ceramic-tile/scene.ts:145-146`, `packages/scenes/src/bai-indigo-cloth/scene.ts:1194-1195,1217-1219,1237-1251`, `packages/scenes/src/sicilian-painted-cart/scene.ts:172,184-189`
  - **Affected rituals** — `andalusian-ceramic-tile`, `bai-indigo-cloth`, `sicilian-painted-cart`

- [category: logic] [severity: medium] **S10 · A resize can reset a held object without releasing it.** The resize callbacks sample full model animations to refit the camera, then restore the scripted pose from an amount scalar. That scalar omits the translation applied to the held object. Invoking the registered observer after a (+13, −11) px move at unchanged dimensions shifted the marked grip in all seven scenes while capture stayed active. For example the left kumade tag jumped from (89.4,146.4) back to (76.4,157.4).
  - **Proposed fix** — Skip unchanged dimensions. For a real resize, save the held transform and rebase the plane and offset after refitting, or explicitly cancel and restore before sampling poses.
  - `packages/scenes/src/procedural-kit.ts:683-687`, `packages/scenes/src/pose-placement.ts:109-126,129-142`, `packages/scenes/src/japanese-daruma-otoshi/scene.ts:92-103,110`, `packages/scenes/src/japanese-kumade/scene.ts:91-102,109`, `packages/scenes/src/japanese-shishi-odoshi/scene.ts:93-104,111`, `packages/scenes/src/neapolitan-cornicello/scene.ts:92-103,110`, `packages/scenes/src/russian-matryoshka/scene.ts:84-95,102`, `packages/scenes/src/tamagushi-offering/scene.ts:101-112,119`, `packages/scenes/src/zeniarai-coin-washing/scene.ts:159-170,177`
  - **Affected rituals** — `japanese-daruma-otoshi`, `japanese-kumade`, `japanese-shishi-odoshi`, `neapolitan-cornicello`, `russian-matryoshka`, `tamagushi-offering`, `zeniarai-coin-washing`

- [category: hint] [severity: medium] **S11 · Localization freezes the primary charm marker.** The wrapper spreads the cue, evaluating its priority and compact getters once. Selecting the second charm with the choice buttons moved aria-pressed and the glow, but the first cue retained priority 2 and remained the only noncompact cue. The runtime uses these values to choose the full guide.
  - **Proposed fix** — Forward priority and compact through live getters or preserve the original property descriptors. Test switching the full guide as selection changes.
  - `packages/scenes/src/scene-localization.ts:104-119`, `packages/scenes/src/milagros/scene.ts:256-266,276-280,332-336`, `packages/scene-runtime/src/interaction-cues.ts:134,225-231,278-282`
  - **Affected rituals** — `milagros`

- [category: logic] [severity: medium] **S12 · Three completed strokes resume with Finish hidden.** The loops report 2 after the second stroke and keep that checkpoint through repeats. The third enables Finish without changing the checkpoint. Remounting from 2 restores phase 2 and unconditionally clears readyToFinish, requiring the last stroke again.
  - **Proposed fix** — Save a cycle-completed flag and the next phase with the checkpoint. Restore Finish when the flag is present and keep the current fallback for older saves.
  - `packages/scenes/src/czech-wooden-ratchet/scene.ts:86,91-97,126-129`, `packages/scenes/src/estonian-village-swing/scene.ts:87,92-98,127-130`, `packages/scenes/src/german-jumping-jack/scene.ts:84,89-95,124-127`, `packages/scenes/src/contract.ts:5-8,25-26`
  - **Affected rituals** — `czech-wooden-ratchet`, `estonian-village-swing`, `german-jumping-jack`

- [category: success] [severity: medium] **S13 · A captured release far outside the stage advances a directional step.** For each listed ritual at 320 × 224, down on the indicated grip followed by a layer-targeted up 400 px along the instructed axis advanced a checkpoint or played a note, even with no intermediate move. For example the churn accepted y = 463.8 and the throw accepted y = −276.7. Without capture, an up on a sibling cancels the same owned drag. The helpers check finite coordinates and leave boundary checks to each scene.
  - **Proposed fix** — Use a consistent boundary rule on move and release. For example allow 16 px of edge slop for deliberate overtravel, then clear readiness and cancel farther outside. Keep the in-stage final sample.
  - `packages/scenes/src/object-pointer.ts:55-75,86-98`, `packages/scenes/src/free-placement-pointer.ts:101-115,146-149`, `packages/scenes/src/directional-drag.ts:33-48`, `packages/scenes/src/scottish-plunge-churn/scene.ts:55-73`, `packages/scenes/src/udo-undama/scene.ts:105-122`
  - **Affected rituals** — `chinowa-kuguri`, `czech-wooden-ratchet`, `estonian-village-swing`, `finnish-kantele`, `german-jumping-jack`, `indian-charkha`, `japanese-daruma-otoshi`, `japanese-shishi-odoshi`, `korean-yutnori`, `lam-tsuen-wishing-tree`, `malawi-sansi`, `nanakusa-gayu`, `peruvian-engraved-gourd`, `scottish-plunge-churn`, `tamagushi-offering`, `turkish-ebru-paper`, `udo-undama`, `welsh-drop-spindle`, `yusheng-lohei`

## andalusian-ceramic-tile

Fit the tile in the central socket, carry the framed panel to its stand and wait for completion. See S2, S9.

- [category: success] [severity: medium] **The stand captures the panel well before the seat marker.** The grip only needs to touch the expanded seat geometry. At 320 × 224 the second step committed after 20 px along a 72.6 px arrow, leaving about 53 px to the marker. At 768 × 440 it committed after 61 of 142.5 px. The owner is consumed immediately.
  - **Proposed fix** — Keep the forgiving frame pickup. Require the grip to be within 22 px of a marked seat contact before automatic handoff.
  - `packages/scenes/src/andalusian-ceramic-tile/scene.ts:112-113,132-146,154-158`, `packages/scenes/src/touch-target.ts:55-59`

## bai-indigo-cloth

Carry the tied cloth to the rinse basin, hang the opened cloth on the rail and wait for completion. See S2, S9.

- [category: success] [severity: high] **Pickup jitter can start the rinse.** Any positive travel arms a drop against the expanded water surface. A move of 4 px along the 31.5 px first arrow advanced at 320 × 224. At 390 × 408 it took 51 of 57.4 px. The first case fits within ordinary tap slop.
  - **Proposed fix** — Require at least 10 px deliberate motion and cap the water margin at 25% of projected start-to-water distance, retaining depth checks.
  - `packages/scenes/src/bai-indigo-cloth/scene.ts:1044-1045,1065-1068,1158-1166,1194-1195`, `packages/scenes/src/touch-target.ts:55-59`

## catalan-festival-giant

Pin the flower badge, carry the figure by its base to the round platform and wait for completion. See S2.

- [category: success] [severity: medium] **The platform accepts a partial carry.** The projected lift point can hit the expanded peg before the base appears centered. At 320 × 224 the move committed at 27 of 72.8 px, compared with 70 of 143.1 px at 768 × 440. There is no distance-to-marker guard before ownership ends.
  - **Proposed fix** — Check the lift point against a marked seat within 20–22 px of the peg center and keep the existing occlusion check.
  - `packages/scenes/src/catalan-festival-giant/scene.ts:364-366,382-398`, `packages/scenes/src/touch-target.ts:55-59`

## celtic-folk-spring

Tap the rim or tilt and hold, then carry the token to the water and let the scene settle. See S8.

- [category: logic] [severity: high] **An uncaptured rim press can block the bow.** The bank stores an interaction ID but never requests capture for this phase. Up on a sibling after an uncaptured press never reaches the layer. Both the next down and the action helper then return early while the ID is set. Blur or deactivation clears the ID. A gyro hold can advance the phase independently.
  - **Proposed fix** — Capture the bank press and cancel its owner on outside window up or cancel. Test mouse and touch with capture disabled.
  - `packages/scenes/src/celtic-folk-spring/scene.ts:365-382,388,402-427,445-462,505-514`

- [category: logic] [severity: medium] **A held rim tap can also place the token.** With a bank press outstanding, the gyro hold can advance to drag. Up on the bank within 12 px still qualifies as a tap and invokes the generic action for the new step, going directly to the wish phase. A separate two-contact probe on the rim also advanced to 1 when the first finger lifted.
  - **Proposed fix** — Associate the tap with its down phase, invalidate it in goDrag and dispatch a bank release only to goDrag. Cancel on a second contact.
  - `packages/scenes/src/celtic-folk-spring/scene.ts:333-351,365-370,377-388,402-410,427-440`

- [category: hint] [severity: low] **Gyro hold feedback can outlive the hold.** A rise of 30° to at least 60° starts an 800 ms hold. Dropping below the gate clears the gyro timer silently. The scene only writes the holding hint on entry, so its live text can keep asking for stillness after a reset. The visible cue identifies just the tap option.
  - **Proposed fix** — Expose hold cancellation and elapsed time. Show an 800 ms progress cue while armed and restore the rim prompt on reset.
  - `packages/scenes/src/celtic-folk-spring/scene.ts:18-21,255-261,427-440`, `packages/gestures/src/gyro.ts:54-72`

- [category: touch-tolerance] [severity: medium] **Token pickup shrinks with its projected mesh.** The deformed 0.18 world-unit sphere needs an exact ray hit. Starting 20 px right of the token and retaining that offset to the water failed at 320 × 224 and succeeded at 768 × 440.
  - **Proposed fix** — Use a shared token predicate with up to 20 px visible-geometry tolerance for touch claiming, scene down and drag start.
  - `packages/scenes/src/celtic-folk-spring/scene.ts:183-200,300-307,382-388,447-450`

## chinese-steelyard

Slide the weight to level the beam, then lift and return the balance by its ring. See S4.

- [category: hint] [severity: high] **The ring starts on its own destination.** After leveling, the cue selects step 2 and says to lower the scale. Its source and target coincide at both tested sizes. Success first needs an unmarked 24 px excursion, then a return within 22 px. A 28 px lift and return worked. Merely lining up the markers cannot work.
  - **Proposed fix** — Initially show an upward waypoint 28 px away with a lift-and-return label. Switch to the home marker once departure is recorded.
  - `packages/scenes/src/chinese-steelyard/scene.ts:15-19,49-62,71-74`, `packages/scenes/src/chinese-steelyard/model.ts:24,34`, `packages/scenes/src/pose-placement.ts:93,123-126,138-142`

- [category: recognition] [severity: medium] **The rail ignores sideways deviation and bounds.** The dot product alone drives the weight and clamps overshoot to 1. A long perpendicular excursion with the same forward projection still levels it, even with a captured endpoint outside the canvas.
  - **Proposed fix** — Require an in-canvas sample and limit perpendicular error to 24 px before committing the rail.
  - `packages/scenes/src/chinese-steelyard/scene.ts:58-60,71-74`

## chinowa-kuguri

Drag the hoop left, right and left in short strokes to play three camera passes. See S3, S13.

- [category: hint] [severity: low] **Five-second passes lack a time cue.** Each stroke previews at most 4% of the pass, then blocks input while a full 5 seconds of animation plays. The moving copy describes the pass but gives no indication when the next drag becomes available. Reduced motion skips the wait.
  - **Proposed fix** — Show passive pass progress during each 5 s move and reveal the next arrow immediately on settlement.
  - `packages/scenes/src/chinowa-kuguri/scene.ts:19,47,76-80,88-90,98-103,133-137`

## clootie-well-rag

Dip the cloth in the well, take it to the low branch and let it settle.

- [category: touch-tolerance] [severity: high] **The branch demands pinpoint alignment on a short canvas.** Pickup allows 22 px, but the carried handle must intersect a sphere of radius 0.13 world units. At 320 × 224 the center succeeded and all four 10 px cardinal offsets failed. All four succeeded at 390 × 408 and 768 × 440. A miss resets the carry.
  - **Proposed fix** — Give the projected branch contact a minimum 16 px radius. Retain the larger geometry hit when available and keep the handle as the tested point.
  - `packages/scenes/src/clootie-well-rag/scene.ts:475-477,504-507,845-853,862-887`

## czech-wooden-ratchet

Drag the frame right, left and up, then repeat or finish. See S1, S3, S12, S13.

- [category: touch-tolerance] [severity: medium] **Frame pickup has no margin.** Only the nearest opaque mesh in the active root starts a drag. At 320 × 224 both 10 px vertical offsets from the first grip cue missed. Later grips also lost two of four cardinal probes.
  - **Proposed fix** — Try the current direct hit first, then use the occlusion-aware touch target with an 18 px margin around the grip.
  - `packages/scenes/src/czech-wooden-ratchet/scene.ts:48-54,61-64`

## dalarna-wooden-horse

Wipe the saddle with the cloth, move the horse to the plinth and wait for completion. See S2.

- [category: touch-tolerance] [severity: medium] **Both landing zones lose vertical tolerance.** Picking up uses expanded geometry while the contact must hit the exact nearest saddle or plinth mesh. At 320 × 224 moving to either marker 10 px above or below center failed. Both centers passed at every size. All four offsets also worked on both taller canvases.
  - **Proposed fix** — Add 14–16 px of vertical tolerance around visible saddle and plinth contacts. Ignore the held object while preserving foreground occlusion.
  - `packages/scenes/src/dalarna-wooden-horse/scene.ts:377-379,399-409,413-425`

## diya-oil-lamp

Light three wicks by taps or a sweep, trace a full circle in either direction and place the lamp.

- [category: recognition] [severity: medium] **A wick sweep can lose every visited wick.** Only sampled wick hits enter the visited set. A fast segment can skip a wick between samples. Even after visiting all three, releasing in the gap after the last wick discards the whole set. The tap cue gives no release constraint.
  - **Proposed fix** — Intersect each segment with the projected 22 px wick hit regions and preview visited wicks. Accept the visited set on an in-stage release and discard on cancel.
  - `packages/scenes/src/diya-oil-lamp/scene.ts:24-26,552-559,616-626,707,717-721,748-750`

- [category: success] [severity: high] **The lamp can complete a visible circle without earning it.** The lamp is constrained to radius 0.60, but the 16 ordered gates test raw plane points within 0.23. On a concentric path at radius 0.90, finely sampled points remain 0.30 from the ring while the lamp follows it exactly. Release also needs a 0.40 closing tolerance. The percentage can reach 100 while the text still asks to continue.
  - **Proposed fix** — Use the same point for progress and display. Snap to the ring inside a visible radial band, show off-track feedback outside it and explicitly mark the return gate after full coverage.
  - `packages/scenes/src/diya-oil-lamp/scene.ts:31-35,589-591,722-735,751-755`, `packages/scenes/src/path-sweep.ts:10-27`

## estonian-village-swing

Push up, pull down and center the swing with an upward stroke, then repeat or finish. See S1, S3, S12, S13.

- [category: touch-tolerance] [severity: medium] **Front plank is unforgiving on short canvases.** A visible front-plank cue has an exact foreground hit test. At 320 × 224 a point 10 px below the cue missed all three phases. The same probes succeeded at 768 × 440.
  - **Proposed fix** — Add a 16–22 px visible-geometry fallback around the active plank.
  - `packages/scenes/src/estonian-village-swing/scene.ts:48-54,61-64`

## fijian-woven-fan

Fasten the binding, set the fan on the stand and wait for completion. See S2.

- No significant issues beyond the shared findings. The two placement steps preserve the grip, check occlusion and use a 16 px drop margin. Both center routes advanced at the short and wide sizes. (`packages/scenes/src/fijian-woven-fan/scene.ts:160-162,180-186,190-205,215-224`).

## finnish-kantele

Pluck long, middle and short strings up, down and up, then repeat or finish. See S1, S3, S13.

- [category: logic] [severity: medium] **Two plucks resume as one.** The first two plucks both report checkpoint 1. Restoring 1 selects the middle string and a count of one. After two plucks the next string changes from short back to middle on remount, and an extra pluck is required.
  - **Proposed fix** — Persist the accepted count and next string as an optional variant alongside the legacy checkpoint. Restore 2 of 3 when specified.
  - `packages/scenes/src/finnish-kantele/scene.ts:85-88,94-96,101-105,130-131`

## floating-lantern-loy-krathong

Place the flower, tap the wick and launch the lantern onto the water.

- [category: touch-tolerance] [severity: medium] **Flower pickup is much easier than seating.** The flower has a 22 px pickup allowance. The seat uses a direct ray test. A placement 10 px above or below its center failed at 320 × 224 and succeeded on both taller canvases. Center placement worked at all three sizes.
  - **Proposed fix** — Accept the projected flower contact within a minimum 16 px radius of the seat while checking the same bounds on move and release.
  - `packages/scenes/src/floating-lantern-loy-krathong/scene.ts:231,276-278,338-342,356-363`

- [category: logic] [severity: low] **Settlement keeps notifying after a synchronous host exit.** After onProgress, settled() unconditionally invokes feedback and, on the final step, dispatches scene:complete. A synchronous pause or dispose inside that callback still permits the old overlay dispatch. This is a callback ordering risk.
  - **Proposed fix** — Recheck disposed and host activity after progress and again after feedback. Keep the terminal step latched to prevent duplicate completion.
  - `packages/scenes/src/floating-lantern-loy-krathong/scene.ts:315-329,399-415`

## furin-wind-chime

Inspect and return the chime, hang it within 28 px on release, then tap the bell or brush the ribbon and listen. See S6, S7, S8.

- [category: recognition] [severity: medium] **A downward stroke rings an upward-only cue.** The ribbon arrow points up. Tilt checks the absolute vertical distance anywhere accepted by bellHitTest, with no horizontal guard. At checkpoint 2 both +32 and −32 px vertical moves from the ribbon reached 3 then 4.
  - **Proposed fix** — Keep bell taps. For the ribbon require at least 30 px upward with lateral drift at most 24 px, or explicitly cue both directions.
  - `packages/scenes/src/furin-wind-chime/scene.ts:35,45,420-425,447-454,504-511,575-605`, `packages/gestures/src/tilt.ts:28-43`

- [category: hint] [severity: low] **The hook changes color but the release text is clipped.** Alignment within 28 px changes the target material and ordinary hint. With the drag cue active the release message has no ready flag to make it visible.
  - **Proposed fix** — Set the ready flag for valid alignment and clear it on departure, reset and hang. Keep the color change.
  - `packages/scenes/src/furin-wind-chime/handling.ts:85-93,117-119,128-129,149-159`, `packages/app/src/style.css:4232-4240`

## german-jumping-jack

Pull the bead down three times, then repeat or finish. See S1, S3, S12, S13.

- [category: hint] [severity: low] **Repeat strokes restore the wrong instruction.** After the third pull, phase wraps to 0 while the checkpoint remains 2. A partial repeat replaces the phase-specific hint with the third pull’s settling text and drops the finish reminder.
  - **Proposed fix** — Use the same phase-based fallback and finish reminder in both move feedback and sync.
  - `packages/scenes/src/german-jumping-jack/scene.ts:50-54,68-69,82-84,91-93`

## hiiragi-iwashi

Lift the holly branch, attach the fish head and place the assembly near the door. See S4.

- No significant issues beyond the shared findings. All three projected contacts advanced at the short and wide sizes. Each stage gates the active root, resets a cancelled placement and stops accepting input during motion. (`packages/scenes/src/hiiragi-iwashi/scene.ts:41-46,52-60,101-108`).

## hongsheng-red-string

Trace twelve bead intervals in order, release near the last bead, attach the clasp and let the ending play. See S2.

- [category: recognition] [severity: medium] **An off-center grab jumps the cord tip.** The default pickup margin is 22 px. The winding stroke uses the raw plane intersection as the tip and gate sample on the first move. A near-edge pickup therefore jumps to the finger. The clasp already preserves its grab offset. Winding checks a 0.18 world-unit corridor.
  - **Proposed fix** — Store tip minus plane intersection on down. Apply it consistently to the displayed tip, path samples and end check, retaining finger bounds and occlusion tests.
  - `packages/scenes/src/hongsheng-red-string/scene.ts:255-258,264-279,284-295`, `packages/scenes/src/touch-target.ts:55-59`

## indian-charkha

Pull cotton left, turn the crank right and feed the cotton back right. See S3, S13.

- [category: hint] [severity: medium] **No signal at the release threshold.** The model previews through 60 px but the 40 px release threshold and path checks have no ready state. A nearly full crank or fiber motion can silently reset on release.
  - **Proposed fix** — Call updateDirectionalDragHint with the exact release predicate on each move. Clear it on reset and advancement.
  - `packages/scenes/src/indian-charkha/scene.ts:45-51,59-69`, `packages/scenes/src/directional-drag.ts:22-27,33-48`

## japanese-daruma-otoshi

Align the mallet, strike to the right and lift it clear. See S3, S4, S10, S13.

- [category: hint] [severity: medium] **The alignment hint names the wrong contact.** The first long hint asks the player to put the mallet head at the mark. The marker and placement anchor are on the handle at local z = 0.6, separated from the head at the mallet origin. Following the head instruction displaces the tested point.
  - **Proposed fix** — Name the marked grip in the hint or use the head as the contact anchor and keep the handle for pickup.
  - `packages/scenes/src/japanese-daruma-otoshi/scene.ts:13-14,38-43,52-67`, `packages/scenes/src/japanese-daruma-otoshi/model.ts:22-25,38`

## japanese-hamaya

Inspect the decoration, return to the stage and carry it to the two supports. See S4, S5, S6.

- [category: touch-tolerance] [severity: high] **The pickup marker can point at a missed hit.** Inspection places the marker at the center of the whole bounding box. The exact projected center accepted down at 320 × 224 and 390 × 408, but did not acquire the pointer at (250.2, 282.7) on 768 × 440. The helper still opened inspection.
  - **Proposed fix** — Allow an authored pickup anchor on a visible part of this object. Validate its projection against the actual hit test at all three sizes.
  - `packages/scenes/src/japanese-hamaya/scene.ts:120-122`, `packages/scenes/src/close-inspection.ts:136-140,160-165,205-206`, `packages/scenes/src/touch-target.ts:55-59,89-118`

## japanese-kadomatsu

Inspect the bundle, return to the stage and carry it to the stone by the door. See S4, S5, S6.

- No significant issues beyond the shared findings. The post-inspection guide and completion test use the same final placement. An in-bounds short carry can be regrabbed. An outside release or pause resets the grab. (`packages/scenes/src/japanese-kadomatsu/scene.ts:47-50,55-75,122-126`).

## japanese-kumade

Place the left, right and center ornaments in sequence. See S4, S10.

- No significant issues beyond the shared findings. The active ornament has a 22 px pickup margin and failed placement rolls back. All three center placements passed on both short and wide stages. (`packages/scenes/src/japanese-kumade/scene.ts:48-51,57-68,114-118`).

## japanese-shishi-odoshi

Move the feed into place, drag the front down to tip the tube and the tail down to reset it. See S3, S4, S10, S13.

- [category: recognition] [severity: medium] **Both downward strokes accept the same grip.** The front and tail markers are on opposite ends, yet either downward stroke can start anywhere on the pivot assembly. Pulling down on the front twice can operate the tail while the touched end rises.
  - **Proposed fix** — Split the tube at its local midpoint for picking. Prefer the indicated half with 18 px tolerance and reject a direct hit on the opposite tip.
  - `packages/scenes/src/japanese-shishi-odoshi/scene.ts:14,42-43,52-62`, `packages/scenes/src/japanese-shishi-odoshi/model.ts:169`

## kameido-usokae

Return the old bird, then carry the new bird to its base with optional two-finger inspection. See S4, S5.

- [category: hint] [severity: low] **Cancel restores a superseded pickup step.** At checkpoint 1 the cue and normal hint use the final placement (index 2), but reset indexes HINTS[1] and tells the player to move the new bird in front of them. The live hint can diverge from the base destination after cancellation.
  - **Proposed fix** — Restore placementHint() with setPlacementHint and the current inspection state on cancel.
  - `packages/scenes/src/kameido-usokae/scene.ts:17,45-54,62-72,79`

## korean-sotdae

Inspect the pole and move it to the final standing marker. See S4, S5, S6.

- [category: hint] [severity: medium] **Downward instruction leads away from the target.** The long placement instruction, normally clipped during guidance, always uses the final downward step. On a fresh run the pole’s pickup and destination projected from (148,153) to (161,132) at 320 × 224, up and right. A 40 px downward drag parked the pole farther away. The drawn arrow follows the real destination.
  - **Proposed fix** — Use direction-neutral copy to move the pole to the marker, or derive the direction from the current projection after each regrab.
  - `packages/scenes/src/korean-sotdae/scene.ts:17,49,63-72,84`, `packages/scenes/src/korean-sotdae/model.ts:93`

## korean-yutnori

Gather the sticks rightward, toss upward, move the token to the result, then throw again or finish. See S3, S4, S13.

- [category: hint] [severity: medium] **The throw result loses its explanation during the move.** The live hint includes turn, face count and distance, but the active placard only receives the distance and destination. The notice flag is set for the later repeat phase, so the breakdown is clipped while deciding where to move.
  - **Proposed fix** — Set the notice flag during the move phase too, or add a short face-count and distance line to the token placard.
  - `packages/scenes/src/korean-yutnori/scene.ts:68-71,113-125`, `packages/app/src/style.css:4232-4240`, `packages/scene-runtime/src/interaction-cues.ts:276-282`

## lam-tsuen-wishing-tree

Swipe the paper right, tie it to the orange with a rightward stroke and toss upward. See S3, S13.

- No significant issues beyond the shared findings. The 22 px pickup margin, arrows and ready feedback agree with the release checks. A sequence of three 48 px strokes in the shown directions completed at both tested widths. (`packages/scenes/src/lam-tsuen-wishing-tree/scene.ts:12-16,45-49,55-70,116`).

## malawi-sansi

Tap or pluck any tine downward, play more notes, then finish. See S1, S3, S13.

- [category: recognition] [severity: medium] **Short plucks fall between tap and drag.** Tap requires both total path and displacement at most 8 px. Drag requires 40 px down. A straight 20 px pluck visibly bends the tine and then resets without a note, despite the light-pluck prompt.
  - **Proposed fix** — Treat 9–39 px predominantly downward releases as light plucks with scaled force. Use peak tap drift instead of total jitter distance.
  - `packages/scenes/src/malawi-sansi/scene.ts:48,83-95,104`, `packages/scenes/src/directional-drag.ts:33-48`

## milagros

Select a charm, wait for it to lift, then carry it to the pin and let it settle. See S11.

- [category: logic] [severity: medium] **An aborted tap changes the saved choice.** Step 0 persists the picked variant on down. A cancel, second contact or large release resets only the drag. The new choice survives. A long excursion that returns within 9 px also confirms because movement is ignored for step 0.
  - **Proposed fix** — Preview the candidate on down, track peak drift and commit the variant only on a matching single-pointer up within 9 px on that charm. Restore the previous selection on cancellation.
  - `packages/scenes/src/milagros/scene.ts:332-337,379-389,397-400,407-425`

## minangkabau-spinning-top

Pull the bead to unwind the cord, tap the cap and let the top spin to the ending. See S2.

- [category: success] [severity: medium] **The pull can fit inside the next step’s tap slop.** At 320 × 224 moving the bead 11 px along a 37.8 px arrow advanced immediately. The cap accepts taps with under 12 px movement. The same pull needed 42 of 74.3 px at 768 × 440. The bead checks expanded contact without a deliberate motion gate.
  - **Proposed fix** — Require at least 14 px toward the anchor and restrict its catch radius to 40% of the projected span, capped at 22 px.
  - `packages/scenes/src/minangkabau-spinning-top/scene.ts:125-127,144-146,151-171`, `packages/scenes/src/touch-target.ts:55-59`

## mizuhiki

Trace the gold points around a loop, thread across the second route and release to tighten before the automatic ending.

- [category: logic] [severity: critical] **A missed end during suspension blocks every fresh touch.** Inactive update resets the drag but leaves pressed and blockedMulti. Reproduced by starting at the cord, suspending and resuming without a blur or end, then tapping with a different pointer ID. The stale ID turns the new press into a second finger. The cue disappears and both the cord and helper remain blocked after up. A blur cleared the set and the helper advanced.
  - **Proposed fix** — Use the blur cleanup on deactivation, ignore new window downs while inactive and discard stale IDs on resume. Test missing end events with distinct IDs.
  - `packages/scenes/src/mizuhiki/scene.ts:1049-1051,1066-1074,1164-1184,1239-1246,1264-1273,1293-1303`, `packages/app/src/procedural-scene.ts:163-176`

- [category: logic] [severity: medium] **Outside release can strand the cord preview.** When capture is unavailable the window up listener removes the ID but leaves drag intact if up lands off-layer. With capture disabled, releasing on the canvas sibling left the action helper inert until blur. A new valid grab can replace the stale drag.
  - **Proposed fix** — On outside window up, reset the matching drag and release capture. Preserve the layer’s final-sample logic for inside releases.
  - `packages/scenes/src/mizuhiki/scene.ts:1177-1184,1191-1195,1212-1245,1264-1271`

- [category: hint] [severity: medium] **At 100% the guide can request a nonexistent next point.** The swept path retains all visited gates even after drifting more than 0.33 world units from the last one. The progress message still asks for the next point at 100%. Releasing there resets the entire route.
  - **Proposed fix** — When progress is 1 but the endpoint fails, highlight the last gold point and explicitly ask for a return there before release.
  - `packages/scenes/src/mizuhiki/scene.ts:1024,1202-1209,1223-1229`, `packages/scenes/src/path-sweep.ts:10-12,20-27`

## mochigase-nagashibina

Inspect the figures, then carry the straw tray to the water for release and drift. See S4, S5, S6.

- [category: touch-tolerance] [severity: medium] **Placement loses the pickup margin.** The initial inspection allows a 22 px margin. The subsequent tray drag requires an exact nearest opaque hit. At 320 × 224 a point 15 px below the tray marker failed during placement. This also affects the second inspection finger.
  - **Proposed fix** — Use the same occlusion-aware 22 px fallback on the tray for first and second contacts.
  - `packages/scenes/src/mochigase-nagashibina/scene.ts:47-53,68-74`, `packages/scenes/src/close-inspection.ts:136-140`, `packages/scenes/src/free-placement-pointer.ts:51-55`

## nanakusa-gayu

Move the ladle into the pot, bring it above the bowl and drag down to serve. See S3, S4, S13.

- No significant issues beyond the shared findings. The two placement markers and the final downward cue matched the controls. Both size probes completed. The pour has a ready state, and inactive update cancels the grab. (`packages/scenes/src/nanakusa-gayu/scene.ts:49-57,63-80,122-132`).

## neapolitan-cornicello

Set the horn on its pad, add the card and move the box into position. See S4, S10.

- No significant issues beyond the shared findings. Each step uses the corresponding root, 22 px pickup margin and a projected goal. All three center drops worked at both tested widths and cancellation restores the pose. (`packages/scenes/src/neapolitan-cornicello/scene.ts:38-46,52-69,115-122`).

## paper-pinwheel

Lift the handle, optionally spin the vanes repeatedly, then put the handle back. See S4.

- [category: success] [severity: medium] **A tiny handle displacement can end play.** The handle return is already active after pickup and commits on arrival. At 320 × 224 the two poses are only 8.2 px apart. A 5 px move toward the target suffices for pickup and the reverse has the same short span. Early return is explicitly allowed.
  - **Proposed fix** — Separate handle poses by at least 24 projected px or require a deliberate 12 px excursion and release to return on compact canvases.
  - `packages/scenes/src/paper-pinwheel/scene.ts:13,47-49,69-78,122-129`, `packages/scenes/src/pose-placement.ts:98-105,123-125`

- [category: recognition] [severity: medium] **Jitter counts as a spin and affects momentum.** A 4 px right move and 4 px return reached checkpoint 2 with zero net rotation. Absolute horizontal travel accumulates, and velocity uses the last delta over a frame clock, so two events in a frame get the 1/240 s divisor.
  - **Proposed fix** — Arm after 8 px peak horizontal excursion. Estimate velocity from timestamped samples over the last 60–80 ms and preserve the idle decay.
  - `packages/scenes/src/paper-pinwheel/scene.ts:67-69,80-91,117-120,173-182`

## peruvian-engraved-gourd

Drag right to engrave, down to polish and let the gourd settle. See S2, S3, S13.

- [category: hint] [severity: medium] **The release threshold has no visible signal.** Both strokes scale the preview over 75 px, but a clean 40 px release already passes at 53% of the effect. Readiness is only checked on release, and a slightly shorter stroke resets.
  - **Proposed fix** — Evaluate the same 40/75 px rule on move and call updateDirectionalDragHint. Clear ready on reset, transition or pause.
  - `packages/scenes/src/peruvian-engraved-gourd/scene.ts:163-165,179-203`, `packages/scenes/src/directional-drag.ts:21-27,33-48`

## romanian-martisor

Inspect the charm, hang it on a branch, then flick or turn it before finishing. See S4, S5, S6.

- [category: recognition] [severity: medium] **One pixel of drift suppresses a flick.** During hanging play any nonzero movement calls turnHanging and sets gestureMoved. Even a 1 px difference delivered only on up switches the tap into a tiny adjustment and prevents flick(true).
  - **Proposed fix** — Keep a 6 px radial tap slop from down. Begin turning only after crossing it and apply the accumulated delta once.
  - `packages/scenes/src/romanian-martisor/scene.ts:72-75,82-96`, `packages/scenes/src/free-placement-pointer.ts:96-99,111-114`

## rosh-hashanah-apple-honey

Move the apple above the honey, dip it, then return it to the plate. See S4.

- [category: success] [severity: medium] **Honey reacts to a missed dip.** The preview triggers dipHoney based only on apple height and clamps the horizontal offset to the dish. Dragging low beside the dish can disturb the honey before a valid placement, using the one-shot feedback for that grab.
  - **Proposed fix** — Test the apple’s lower contact in dish-local coordinates against the liquid footprint before disturbing it. Share the dip flag with settlement.
  - `packages/scenes/src/rosh-hashanah-apple-honey/scene.ts:53-62,72-73,127-134`

## russian-matryoshka

Move the outer shell aside, place the smaller doll inside and replace the shell. See S4, S10.

- [category: hint] [severity: high] **The first lift label contradicts the arrow.** The active first label says to lift upward, but at 320 × 224 the source projected to (181,42) and the destination to (77,111), down and left. The longer hint says left but is normally clipped. The third label also hard-codes up for a spatial target.
  - **Proposed fix** — Label the operations as setting the shell aside and aligning the seam. Let the projected arrow indicate the current direction.
  - `packages/scenes/src/russian-matryoshka/scene.ts:13-14,41-45,54-61`, `packages/app/src/style.css:4232-4240`

## scottish-plunge-churn

Press the rod down, pull it up and lift the lid. See S3, S13.

- No significant issues beyond the shared findings. The first two hits allow the grip or rod with a 22 px margin. The third switches to the lid. All three directed 48 px strokes passed on the short and wide stages. (`packages/scenes/src/scottish-plunge-churn/scene.ts:45-49,55-73,121-129`).

## sicilian-painted-cart

Attach the wheel, move the cart by the grip to the mat and wait for completion. See S2, S9.

- [category: success] [severity: medium] **The mat takes over far from the marked destination.** The grip can touch any expanded part of the mat. On the second step at 320 × 224, 31 px of an 82.8 px arrow committed the cart. At 768 × 440 it took 93 of 162.5 px. The action is irreversible on arrival.
  - **Proposed fix** — Mark the full valid footprint if edge contact is intended, or require the projected grip within 22 px of the shown parking point.
  - `packages/scenes/src/sicilian-painted-cart/scene.ts:140-142,158-179`, `packages/scenes/src/touch-target.ts:55-59`

## slovak-wire-bird

Attach the wing, put the bird on the perch and wait for completion. See S2.

- [category: success] [severity: high] **An 8 px nudge can place the bird.** On the second step the bird origin is tested against the seat with the default 22 px expansion and no minimum motion. At 320 × 224 an 8 px move along the 52.3 px arrow started the ending. At 768 × 440 it took 36 of 102.7 px.
  - **Proposed fix** — Use a dedicated perch contact, cap its radius at 20 px and require at least 12 px of approach before consuming the touch.
  - `packages/scenes/src/slovak-wire-bird/scene.ts:125-127,145-148,159-169`, `packages/scenes/src/touch-target.ts:55-59`

## tamagushi-offering

Swipe right twice to turn the branch, then move it to the offering position. See S3, S4, S10, S13.

- [category: success] [severity: high] **Final placement can complete on 3 px of drift.** At 320 × 224 the final anchor and goal projected about 4.7 px apart. A 3 px release toward the goal completed the ritual at both 320 × 224 and 390 × 408. The nominal radius is only about 2 px on the smaller stage, so a small overshoot can instead miss.
  - **Proposed fix** — Frame or offset the pickup so the last gesture spans at least 28 px with a 12 px destination radius. Reject drift below 8 px.
  - `packages/scenes/src/tamagushi-offering/scene.ts:45-47,53,63-66,74-77`, `packages/scenes/src/pose-placement.ts:98-105,123-125`

## tibetan-prayer-flags

Hang the blue end first and the yellow end second, regrabbing a parked end if needed.

- [category: logic] [severity: medium] **A tap withdraws the loop without carrying it.** Down immediately offsets the loop by 0.10 world units and sets withdrawn. An in-bounds up without movement just clears held. A stationary tap at 320 × 224 shifted the first cue from (77.5,122.1) to (74.9,124.6) with no progress.
  - **Proposed fix** — Defer withdrawal until 5 px of movement or restore the pre-grab loop and support on a tap. Preserve already parked positions.
  - `packages/scenes/src/tibetan-prayer-flags/scene.ts:55-64,77-79,92-95`

## tibetan-wheel

Swipe left or tap the drum, add more pushes, then finish manually or let it coast to a stop. See S7, S8.

- [category: recognition] [severity: medium] **The same push fails on a wide stage.** From rest before decay, starting requires 1.2 divided by (2.4 × 2π) of the layer width. This is 25.5 px at 320 and 61.1 px at 768. A single 40 px left move started the smaller wheel and failed on the wider stage. Speed also decays during a slow swipe.
  - **Proposed fix** — Normalize the initial push to the projected drum width with a 24–40 px start threshold. Decouple activation distance from subsequent momentum decay.
  - `packages/scenes/src/tibetan-wheel/scene.ts:51-55,394-406,461-470,520-528`, `packages/scenes/src/tibetan-wheel/spin-direction.ts:9-15`, `packages/gestures/src/spin.ts:31-38`

- [category: recognition] [severity: medium] **An out-and-back drag earns a tap bonus.** The tap check uses only the up displacement under 12 px. At width 768 a 40 px left move alone failed, yet moving back to the origin and releasing reached checkpoint 1 via the 4.2 tap boost. An overlapping second contact also left the first tap valid.
  - **Proposed fix** — Track peak displacement and whether spin or a second contact occurred. Permit the tap boost only for an unambiguous single tap with peak drift under 10 px.
  - `packages/scenes/src/tibetan-wheel/scene.ts:51,430-447,455-485`

## turkish-ebru-paper

Comb the surface to the right, peel the paper upward and let the print settle. See S2, S3, S13.

- [category: recognition] [severity: medium] **A zigzag is charged only its maximum displacement.** The scene passes peak displacement as travel. From pickup, offsets (20,20), (20,−20), (20,20), (45,0) trace about 140 px. Peak cross error is 20 and reported travel only 45, so the short-stroke branch passes despite its 90 px path budget.
  - **Proposed fix** — Sum distances between consecutive samples including the final endpoint. Keep peak displacement separate for tap detection.
  - `packages/scenes/src/turkish-ebru-paper/scene.ts:598-613`, `packages/scenes/src/directional-drag.ts:40-48`

## udo-undama

Carry the ball to the preparation marker and release an upward throw. See S3, S4, S5, S13.

- [category: recognition] [severity: medium] **A level right swipe counts as an upward throw.** The additional (0.95, −0.31) axis projects a 50 px horizontal swipe to about 47.5 along and 15.5 across. It passed checkpoint 2 → 3 in the probe, although the visible arrow is vertical.
  - **Proposed fix** — Keep the diagonal allowance but require at least 12 px net upward movement, using the same test in readiness and release.
  - `packages/scenes/src/udo-undama/scene.ts:19,32,85-93,105-122`

## vietnamese-bamboo-dragonfly

Balance the head on the branch, tap or drag the wings or body, then finish. See S4.

- [category: touch-tolerance] [severity: medium] **The wing loses the head’s touch margin.** After balancing, both canStart and onStart require a direct pivot ray hit. All four cardinal 15 px offsets from the marked wing failed at 320 × 224. This is narrower than the first step’s forgiving head pickup.
  - **Proposed fix** — Use the nearest visible wing or body hit within 18 px and retain its world contact for the grab plane.
  - `packages/scenes/src/vietnamese-bamboo-dragonfly/scene.ts:175-179,183-189,213-230`

- [category: success] [severity: medium] **A captured release beyond the stage still records play.** Any finite release while dragging at checkpoint 1 or 2 calls poke. A release at y = −10 from the wing reported checkpoint 2. The reset path already knows how to restore angle and momentum.
  - **Proposed fix** — Check insideCanvas before the final balance update and restore the pre-grab state on an outside release.
  - `packages/scenes/src/vietnamese-bamboo-dragonfly/scene.ts:191-197,241-252,269-274`

## welsh-drop-spindle

Move the whorl right to spin, down to unwind and up to stop. See S3, S13.

- [category: touch-tolerance] [severity: medium] **The whorl cue has uneven pickup tolerance.** An exact first-surface ray must hit the whorl. In the last phase at 320 × 224, 15 px left or below its cue missed, although the opposite offsets succeeded.
  - **Proposed fix** — Keep the direct hit and add an 18 px occlusion-aware margin around the whorl.
  - `packages/scenes/src/welsh-drop-spindle/scene.ts:45-50,59`, `packages/scenes/src/welsh-drop-spindle/model.ts:512-514`

## yusheng-lohei

Drag the chopsticks down, up and down to enter, lift and return the food. See S3, S13.

- No significant issues beyond the shared findings. All three 48 px strokes passed at both widths. The active grip ignores the platter support, readiness follows the arrow, and each 2.5 s animation gates the next stroke. Reduced motion settles immediately. (`packages/scenes/src/yusheng-lohei/scene.ts:40-45,51-66,71-73,86,108-115`).

## zeniarai-coin-washing

Lift the ladle, position it to pour over the coin and carry the cloth to wipe it. See S4, S10.

- [category: hint] [severity: medium] **The coin label marks the handle’s position.** The second destination is described as above the coin. It projects the handle at 25% of the pour animation, with the ladle already tilted. The carry itself translates the upright ladle. At 320 × 224 the handle marker moved from (203.3,78.7) to (199.8,97.5), triggering after 12 px. The coin’s bounding-box center was at (169.6,108.3), 30 px left of the target. The label omits the handle alignment needed here.
  - **Proposed fix** — Label the target as a handle alignment mark and show a ghost of the tilted ladle, or use the cup lip as the contact above the coin.
  - `packages/scenes/src/zeniarai-coin-washing/scene.ts:15-19,60-68,77-80`, `packages/scenes/src/zeniarai-coin-washing/model.ts:108-111,158`, `packages/scenes/src/pose-placement.ts:129-135`

## Summary

| ritual | category | severity | summary | proposed fix |
| --- | --- | --- | --- | --- |
| (shared) | logic | critical | S1 · Finish disables itself mid-press | Track object ownership separately from page contacts. Keep a sole control press enabled, retain the click guard and block multi-touch or a finger still down after placement. Test with a frame between down and up. |
| (shared) | logic | critical | S2 · A held contact can stall the automatic ending until remount | Let the timer invoke a dedicated completion path that ignores pointer occupancy while retaining active, step and re-entry checks. Alternatively keep the timer pending until the scene accepts completion. Test holding both a final placement and a new touch past expiry. |
| (shared) | recognition | medium | S3 · A longer drag bypasses path validation | Restart the measurement when the finger returns within 8 px of origin. Apply the same lateral guard to both branches, using the most recent deliberate stroke and allowing straight overtravel. |
| (shared) | success | medium | S4 · Crossing a snap target depends on event spacing | Test the swept segment between valid projected contacts. Recheck bounds and both depth tests at the closest point. Clear history on rebase, cancellation or invalid samples. |
| (shared) | hint | medium | S5 · Two-finger help omits where both touches must start | Say to put both fingers on the item. Consider allowing a second contact within 32 CSS px of its silhouette while the first owns it. Keep off-stage and third-contact cancellation. |
| (shared) | recognition | low | S6 · A long drag also triggers tap-to-inspect | Track peak displacement in ready and cap tap pickup at 10 px, or explicitly show that dragging the item also opens inspection. |
| (shared) | recognition | medium | S7 · A swipe delivered only on release disappears | Sample any changed, finite owner endpoint once on up, even with zero moves. Share a tap slop with the scene and never synthesize movement on cancel. |
| (shared) | logic | medium | S8 · Failed capture can leave a gesture owned after outside release | Guard capture and cancel the matching owner on window up or cancel outside the layer. Clear both scene and helper state on blur and deactivation. Unregister fallbacks on disposal. |
| (shared) | hint | low | S9 · The release prompt clears before it can be painted | Compute the hit once per move and show a brief arrival confirmation on automatic commit. Reserve the release prompt for drops that wait for up. |
| (shared) | logic | medium | S10 · A resize can reset a held object without releasing it | Skip unchanged dimensions. For a real resize, save the held transform and rebase the plane and offset after refitting, or explicitly cancel and restore before sampling poses. |
| (shared) | hint | medium | S11 · Localization freezes the primary charm marker | Forward priority and compact through live getters or preserve the original property descriptors. Test switching the full guide as selection changes. |
| (shared) | logic | medium | S12 · Three completed strokes resume with Finish hidden | Save a cycle-completed flag and the next phase with the checkpoint. Restore Finish when the flag is present and keep the current fallback for older saves. |
| (shared) | success | medium | S13 · A captured release far outside the stage advances a directional step | Use a consistent boundary rule on move and release. For example allow 16 px of edge slop for deliberate overtravel, then clear readiness and cancel farther outside. Keep the in-stage final sample. |
| andalusian-ceramic-tile | success | medium | The stand captures the panel well before the seat marker | Keep the forgiving frame pickup. Require the grip to be within 22 px of a marked seat contact before automatic handoff. |
| bai-indigo-cloth | success | high | Pickup jitter can start the rinse | Require at least 10 px deliberate motion and cap the water margin at 25% of projected start-to-water distance, retaining depth checks. |
| catalan-festival-giant | success | medium | The platform accepts a partial carry | Check the lift point against a marked seat within 20–22 px of the peg center and keep the existing occlusion check. |
| celtic-folk-spring | logic | high | An uncaptured rim press can block the bow | Capture the bank press and cancel its owner on outside window up or cancel. Test mouse and touch with capture disabled. |
| celtic-folk-spring | logic | medium | A held rim tap can also place the token | Associate the tap with its down phase, invalidate it in goDrag and dispatch a bank release only to goDrag. Cancel on a second contact. |
| celtic-folk-spring | hint | low | Gyro hold feedback can outlive the hold | Expose hold cancellation and elapsed time. Show an 800 ms progress cue while armed and restore the rim prompt on reset. |
| celtic-folk-spring | touch-tolerance | medium | Token pickup shrinks with its projected mesh | Use a shared token predicate with up to 20 px visible-geometry tolerance for touch claiming, scene down and drag start. |
| chinese-steelyard | hint | high | The ring starts on its own destination | Initially show an upward waypoint 28 px away with a lift-and-return label. Switch to the home marker once departure is recorded. |
| chinese-steelyard | recognition | medium | The rail ignores sideways deviation and bounds | Require an in-canvas sample and limit perpendicular error to 24 px before committing the rail. |
| chinowa-kuguri | hint | low | Five-second passes lack a time cue | Show passive pass progress during each 5 s move and reveal the next arrow immediately on settlement. |
| clootie-well-rag | touch-tolerance | high | The branch demands pinpoint alignment on a short canvas | Give the projected branch contact a minimum 16 px radius. Retain the larger geometry hit when available and keep the handle as the tested point. |
| czech-wooden-ratchet | touch-tolerance | medium | Frame pickup has no margin | Try the current direct hit first, then use the occlusion-aware touch target with an 18 px margin around the grip. |
| dalarna-wooden-horse | touch-tolerance | medium | Both landing zones lose vertical tolerance | Add 14–16 px of vertical tolerance around visible saddle and plinth contacts. Ignore the held object while preserving foreground occlusion. |
| diya-oil-lamp | recognition | medium | A wick sweep can lose every visited wick | Intersect each segment with the projected 22 px wick hit regions and preview visited wicks. Accept the visited set on an in-stage release and discard on cancel. |
| diya-oil-lamp | success | high | The lamp can complete a visible circle without earning it | Use the same point for progress and display. Snap to the ring inside a visible radial band, show off-track feedback outside it and explicitly mark the return gate after full coverage. |
| estonian-village-swing | touch-tolerance | medium | Front plank is unforgiving on short canvases | Add a 16–22 px visible-geometry fallback around the active plank. |
| finnish-kantele | logic | medium | Two plucks resume as one | Persist the accepted count and next string as an optional variant alongside the legacy checkpoint. Restore 2 of 3 when specified. |
| floating-lantern-loy-krathong | touch-tolerance | medium | Flower pickup is much easier than seating | Accept the projected flower contact within a minimum 16 px radius of the seat while checking the same bounds on move and release. |
| floating-lantern-loy-krathong | logic | low | Settlement keeps notifying after a synchronous host exit | Recheck disposed and host activity after progress and again after feedback. Keep the terminal step latched to prevent duplicate completion. |
| furin-wind-chime | recognition | medium | A downward stroke rings an upward-only cue | Keep bell taps. For the ribbon require at least 30 px upward with lateral drift at most 24 px, or explicitly cue both directions. |
| furin-wind-chime | hint | low | The hook changes color but the release text is clipped | Set the ready flag for valid alignment and clear it on departure, reset and hang. Keep the color change. |
| german-jumping-jack | hint | low | Repeat strokes restore the wrong instruction | Use the same phase-based fallback and finish reminder in both move feedback and sync. |
| hongsheng-red-string | recognition | medium | An off-center grab jumps the cord tip | Store tip minus plane intersection on down. Apply it consistently to the displayed tip, path samples and end check, retaining finger bounds and occlusion tests. |
| indian-charkha | hint | medium | No signal at the release threshold | Call updateDirectionalDragHint with the exact release predicate on each move. Clear it on reset and advancement. |
| japanese-daruma-otoshi | hint | medium | The alignment hint names the wrong contact | Name the marked grip in the hint or use the head as the contact anchor and keep the handle for pickup. |
| japanese-hamaya | touch-tolerance | high | The pickup marker can point at a missed hit | Allow an authored pickup anchor on a visible part of this object. Validate its projection against the actual hit test at all three sizes. |
| japanese-shishi-odoshi | recognition | medium | Both downward strokes accept the same grip | Split the tube at its local midpoint for picking. Prefer the indicated half with 18 px tolerance and reject a direct hit on the opposite tip. |
| kameido-usokae | hint | low | Cancel restores a superseded pickup step | Restore placementHint() with setPlacementHint and the current inspection state on cancel. |
| korean-sotdae | hint | medium | Downward instruction leads away from the target | Use direction-neutral copy to move the pole to the marker, or derive the direction from the current projection after each regrab. |
| korean-yutnori | hint | medium | The throw result loses its explanation during the move | Set the notice flag during the move phase too, or add a short face-count and distance line to the token placard. |
| malawi-sansi | recognition | medium | Short plucks fall between tap and drag | Treat 9–39 px predominantly downward releases as light plucks with scaled force. Use peak tap drift instead of total jitter distance. |
| milagros | logic | medium | An aborted tap changes the saved choice | Preview the candidate on down, track peak drift and commit the variant only on a matching single-pointer up within 9 px on that charm. Restore the previous selection on cancellation. |
| minangkabau-spinning-top | success | medium | The pull can fit inside the next step’s tap slop | Require at least 14 px toward the anchor and restrict its catch radius to 40% of the projected span, capped at 22 px. |
| mizuhiki | logic | critical | A missed end during suspension blocks every fresh touch | Use the blur cleanup on deactivation, ignore new window downs while inactive and discard stale IDs on resume. Test missing end events with distinct IDs. |
| mizuhiki | logic | medium | Outside release can strand the cord preview | On outside window up, reset the matching drag and release capture. Preserve the layer’s final-sample logic for inside releases. |
| mizuhiki | hint | medium | At 100% the guide can request a nonexistent next point | When progress is 1 but the endpoint fails, highlight the last gold point and explicitly ask for a return there before release. |
| mochigase-nagashibina | touch-tolerance | medium | Placement loses the pickup margin | Use the same occlusion-aware 22 px fallback on the tray for first and second contacts. |
| paper-pinwheel | success | medium | A tiny handle displacement can end play | Separate handle poses by at least 24 projected px or require a deliberate 12 px excursion and release to return on compact canvases. |
| paper-pinwheel | recognition | medium | Jitter counts as a spin and affects momentum | Arm after 8 px peak horizontal excursion. Estimate velocity from timestamped samples over the last 60–80 ms and preserve the idle decay. |
| peruvian-engraved-gourd | hint | medium | The release threshold has no visible signal | Evaluate the same 40/75 px rule on move and call updateDirectionalDragHint. Clear ready on reset, transition or pause. |
| romanian-martisor | recognition | medium | One pixel of drift suppresses a flick | Keep a 6 px radial tap slop from down. Begin turning only after crossing it and apply the accumulated delta once. |
| rosh-hashanah-apple-honey | success | medium | Honey reacts to a missed dip | Test the apple’s lower contact in dish-local coordinates against the liquid footprint before disturbing it. Share the dip flag with settlement. |
| russian-matryoshka | hint | high | The first lift label contradicts the arrow | Label the operations as setting the shell aside and aligning the seam. Let the projected arrow indicate the current direction. |
| sicilian-painted-cart | success | medium | The mat takes over far from the marked destination | Mark the full valid footprint if edge contact is intended, or require the projected grip within 22 px of the shown parking point. |
| slovak-wire-bird | success | high | An 8 px nudge can place the bird | Use a dedicated perch contact, cap its radius at 20 px and require at least 12 px of approach before consuming the touch. |
| tamagushi-offering | success | high | Final placement can complete on 3 px of drift | Frame or offset the pickup so the last gesture spans at least 28 px with a 12 px destination radius. Reject drift below 8 px. |
| tibetan-prayer-flags | logic | medium | A tap withdraws the loop without carrying it | Defer withdrawal until 5 px of movement or restore the pre-grab loop and support on a tap. Preserve already parked positions. |
| tibetan-wheel | recognition | medium | The same push fails on a wide stage | Normalize the initial push to the projected drum width with a 24–40 px start threshold. Decouple activation distance from subsequent momentum decay. |
| tibetan-wheel | recognition | medium | An out-and-back drag earns a tap bonus | Track peak displacement and whether spin or a second contact occurred. Permit the tap boost only for an unambiguous single tap with peak drift under 10 px. |
| turkish-ebru-paper | recognition | medium | A zigzag is charged only its maximum displacement | Sum distances between consecutive samples including the final endpoint. Keep peak displacement separate for tap detection. |
| udo-undama | recognition | medium | A level right swipe counts as an upward throw | Keep the diagonal allowance but require at least 12 px net upward movement, using the same test in readiness and release. |
| vietnamese-bamboo-dragonfly | touch-tolerance | medium | The wing loses the head’s touch margin | Use the nearest visible wing or body hit within 18 px and retain its world contact for the grab plane. |
| vietnamese-bamboo-dragonfly | success | medium | A captured release beyond the stage still records play | Check insideCanvas before the final balance update and restore the pre-grab state on an outside release. |
| welsh-drop-spindle | touch-tolerance | medium | The whorl cue has uneven pickup tolerance | Keep the direct hit and add an 18 px occlusion-aware margin around the whorl. |
| zeniarai-coin-washing | hint | medium | The coin label marks the handle’s position | Label the target as a handle alignment mark and show a ghost of the tilted ladle, or use the cup lip as the contact above the coin. |
