# Interaction audit · Shard 1 · 53 rituals

Reviewed `docs/interaction-audit/shard-1.txt` on `feat/interaction-ab` at `0d894d21`. **70 findings** (2 critical, 11 high, 51 medium, 6 low). The table counts each shared issue once. Scene sections link to the applicable shared findings. Severities reflect the interaction impact. These checks do not estimate device failure rates.

## Cross-cutting / shared code

### Scope and evidence

The review covered picking, action cues, recognition, progress, cancellation, multi-touch, resuming and completion. The flow descriptions refer to the app controls. Suggested tolerances are starting values for device testing.

In-memory checks ran the scene code with Three.js cameras, meshes and raycasts in jsdom. I projected the enabled cue anchors onto synthetic 320×224 and 700×440 CSS px stages at origin (0,0). Coordinates are rounded for readability. I sent pointer events, advanced the clock in ≤50 ms steps and checked progress callbacks. Some probes restored a checkpoint directly. The default was reduced motion, with normal motion checked separately for timing. Rendering, cue drawing, translation and sound were stubbed. Hint visibility follows the runtime and CSS review. Capture was simulated by event routing. These checks do not measure physical phones, iPads, native gesture arbitration or real sensor delivery.

- **Screen units.** The stable stage height clamps to 224–440 px. The canvas and hit layer set touch-action to none. The warm renderer caps pixel ratio at 2, while rays and camera aspect use CSS dimensions. Keep input thresholds in CSS px across DPRs. World-space distances need projection at each size. `packages/app/src/style.css:3790-3796,3810-3813,3834-3837,5088-5094,5110-5114`, `packages/scenes/src/procedural-kit.ts:93-95,478-494,520-533`.
- **Picking and release.** The shared touch test supports an occlusion-aware radius up to 22 px. Exact mesh picks bypass this allowance. Placement checks can use the projected grip even when the finger is offset. The single-object pointer rejects overlapping contacts, resamples a changed up position, handles capture loss and cancels on uncaptured outside release or blur. Free placement can deliberately hand off a two-touch inspection. `packages/scenes/src/touch-target.ts:55-59,77-118`, `packages/scenes/src/placement-hit.ts:14-21`, `packages/scenes/src/pose-placement.ts:92-105,121-126`, `packages/scenes/src/object-pointer.ts:33-46,55-98`, `packages/scenes/src/free-placement-pointer.ts:45-70,101-149`.
- **Indicators.** While a guide is visible, CSS clips ordinary long hints. A placard takes the cue label or live feedback. First appearance has zero delay. Handover can add 120 ms during a crossfade. The runtime suppresses guides during a quiet ending. `packages/app/src/style.css:4199-4200,4232-4240`, `packages/scene-runtime/src/interaction-cues.ts:76-83,217-231,263-290`.
- **Lifecycle.** The host combines page visibility and active state, stops animation frames, makes the overlay inert and sends a zero-time update on deactivation. On resume the frame delta is capped at 50 ms. Host wish writing is deferred. The torii uses the shared drag and gyro handles. The bamboo strip also uses the drag handle. The other audited gestures use scene or object handlers. `packages/scenes/src/contract.ts:5-9,21-23,39-48`, `packages/scene-runtime/src/index.ts:83-92,144-146`, `packages/app/src/procedural-scene.ts:100-108,150-179`, `packages/scenes/src/shinto-torii/scene.ts:565-597`, `packages/scenes/src/tanzaku-tanabata/scene.ts:1004-1024`.

### S1

- [category: logic] [severity: critical] **A held contact can stall automatic completion at 2.** A page touch held through timer expiry can strand the current visit at checkpoint 2. Window capture records even an unrelated down. The ending sets its phase to finished before the scene rejects completion because the pointer is busy. Lifting later cannot retry because update requires the running phase. The helper is hidden. The manual path checks `ending.completing` and the host defers wish entry until 3. I restored checkpoint 2, advanced 150 ms, held a page touch across expiry, released and advanced four more seconds. All 14 listed scenes failed to report 3 in both normal and reduced motion. All completed without the touch. The other two automatic endings, shinto-torii and tanzaku-tanabata, completed with or without it. In the eight scenes marked †, simply holding the last placement through expiry also reproduced the stall in reduced motion. The pointer’s `finish()` retains the consumed contact through `cancel()`. `packages/scenes/src/quiet-ending.ts:44-47,66-71,90-108,122-125`, `packages/scenes/src/object-pointer.ts:27-36,96-109`, `packages/app/src/scene-experience.tsx:70,190-195,255,386`, `packages/app/src/procedural-scene.ts:100-108`.
  - **Proposed fix** — Separate automatic completion from manual input guards. Let the timer commit exactly once when the scene is still active at 2, even with a busy pointer. Alternatively keep the ending running at 100% until a canComplete predicate succeeds. Test a final hold and an unrelated touch at 0.6 s and 3 s.
  - **Affected rituals** — `packages/scenes/src/chinese-woodblock-print/scene.ts:690`, `packages/scenes/src/croatian-licitar-heart/scene.ts:210`†, `packages/scenes/src/faroese-wool-knit/scene.ts:532`, `packages/scenes/src/hungarian-embroidery-hoop/scene.ts:467`†, `packages/scenes/src/italian-ex-voto/scene.ts:296`, `packages/scenes/src/lithuanian-straw-garden/scene.ts:171`†, `packages/scenes/src/ndebele-painted-house/scene.ts:156`†, `packages/scenes/src/omamori-cycle/scene.ts:959`†, `packages/scenes/src/polish-blessing-basket/scene.ts:1845`†, `packages/scenes/src/polish-paper-cut/scene.ts:950`, `packages/scenes/src/uzbek-clay-bowl/scene.ts:259`, `packages/scenes/src/venetian-glass-bead/scene.ts:947`†, `packages/scenes/src/weifang-paper-kite/scene.ts:495`, `packages/scenes/src/welsh-love-spoon/scene.ts:237`†.

### S2

- [category: logic] [severity: critical] **An outside release can leave the drag owner stuck.** The drag handle records ownership before calling `setPointerCapture` without a fallback. Both it and the scenes listen for end events on the layer only. With ineffective capture, releasing over `document.body` left both owners set. In tanzaku-tanabata, picking up the strip then releasing outside blocked both a new pointer ID and the helper at checkpoint 1 until blur or deactivation. In shinto-torii, the drag with a fresh ID failed, though the helper still worked. Severity reflects the strip case. This requires a missing captured up and no lost-capture notification. `packages/gestures/src/drag.ts:16-34,37-44,58-60`, `packages/scenes/src/tanzaku-tanabata/scene.ts:943-961,988-1008,1026-1030,1077-1082`, `packages/scenes/src/shinto-torii/scene.ts:533-562,566-586,644-651`.
  - **Proposed fix** — Use one owner for the gesture and scene. Catch capture errors and cancel both states on a matching window up or cancel outside the layer. Remove window listeners on disposal. Test that a fresh ID and the helper work immediately.
  - **Affected rituals** — `shinto-torii`, `tanzaku-tanabata`.

### S3

- [category: logic] [severity: medium] **The drag handle accepts overlapping contacts.** The handle ignores a second down during a drag and never validates button or primary status. Both local listeners also ignore the competing finger. In the gate scene, releasing the first finger downward while the second stayed on the gate still started the bow. A secondary contact can also start alone if the primary landed off the layer. `packages/gestures/src/drag.ts:17-34`, `packages/scenes/src/shinto-torii/scene.ts:544-557,573-585`, `packages/scenes/src/tanzaku-tanabata/scene.ts:958-985,1004-1029`, `packages/scenes/src/object-pointer.ts:33-45`.
  - **Proposed fix** — Filter button and primary status in one shared owner. Cancel an uncommitted single-finger action on any second down and wait for both lifts before rearming.
  - **Affected rituals** — `shinto-torii`, `tanzaku-tanabata`.

### S4

- [category: recognition] [severity: medium] **An initial reversal blocks a corrected drag.** Under the default rule, a 25 px false start opposite the arrow followed by a straight recovery to +80 px saturates the drag preview but fails both branches. The recorded minimum stays below −24 until lift. There is no retry cue while holding. `packages/scenes/src/directional-drag.ts:33-48`.
  - **Proposed fix** — Restart the sample history at the turning point after 8 px of sustained forward correction. Require the usual net 40 px (42 where configured) from the original down.
  - **Affected rituals** — `bulgarian-survakane`, `chinese-diabolo`, `chinese-rattle-drum`, `english-hearth-bellows`, `faroese-wool-knit`, `french-coffee-mill`, `french-petanque`, `garden-croquet`, `german-nutcracker`, `ghanaian-oware`, `greek-new-year-pomegranate`, `hindu-coconut-offering`, `kitano-nadeushi`, `lao-baci-wrist`, `mongolian-ovoo`, `persian-esfand`, `spanish-castanets`, `ukrainian-didukh`, `valencian-folding-fan`, `venetian-glass-bead`, `weifang-paper-kite`.

### S5

- [category: recognition] [severity: medium] **Full extension disregards the sampled path.** Under the default rule, a horizontal path (0,0) → (0,100) → (60,0) passes despite 100 px of cross travel. Ending at (59,0) fails. The early return also bypasses backtracking and total travel checks. The same discontinuity occurs at each caller’s configured full distance. `packages/scenes/src/directional-drag.ts:35-48`.
  - **Proposed fix** — Allow overshoot. If the short-stroke checks fail on cross drift, backtracking or path length, require the last 24 px of recovery to be directionally aligned within 12 px of cross drift.
  - **Affected rituals** — `bulgarian-survakane`, `chinese-diabolo`, `chinese-rattle-drum`, `english-hearth-bellows`, `faroese-wool-knit`, `french-coffee-mill`, `french-petanque`, `garden-croquet`, `german-nutcracker`, `ghanaian-oware`, `greek-new-year-pomegranate`, `hindu-coconut-offering`, `kitano-nadeushi`, `lao-baci-wrist`, `mongolian-ovoo`, `persian-esfand`, `spanish-castanets`, `ukrainian-didukh`, `valencian-folding-fan`, `venetian-glass-bead`, `weifang-paper-kite`.

### S6

- [category: success] [severity: medium] **A missed carry can leave its cue offscreen.** The drag plane accepts unbounded translations. An in-bounds finger can park the held anchor beyond an edge because of the grab offset. Release keeps that pose and the cue renderer then drops the source and its destination. At 320×224, grabbing 19 px down and right of the grip in chinese-fu-paper and moving to (1,1) can leave the anchor at (−18,−18). The helper remains a recovery route. `packages/scenes/src/pose-placement.ts:119-141,193`, `packages/scene-runtime/src/interaction-cues.ts:97-102,225-231`, `packages/scenes/src/alasita-miniature-house/scene.ts:66-73`, `packages/scenes/src/chinese-fu-paper/scene.ts:69-76`.
  - **Proposed fix** — Keep the last pose with an exposed grip at least 16 px inside the canvas. Restore it on a miss or inspection release that would hide the grip.
  - **Affected rituals** — `alasita-miniature-house`, `bulgarian-survakane`, `chinese-fu-paper`, `chinese-longevity-lock`, `greek-new-year-pomegranate`, `greek-vasilopita`, `persian-esfand`, `shichigosan-chitose-ame`, `turkish-nazar-bead`.

### S7

- [category: recognition] [severity: medium] **A pickup tap also accepts a full swipe.** The pickup cue specifies a tap. The ready phase ignores moves and checks only whether release is inside. A swipe starting on the object and ending on empty stage opens the close-up. The 6 px slop applies only to leaving the viewer. `packages/scenes/src/close-inspection.ts:14-16,160-177,206`.
  - **Proposed fix** — Track maximum displacement in ready and require ≤10 px for pickup. Keep free orbit in the viewer.
  - **Affected rituals** — `alasita-miniature-house`, `chinese-fu-paper`, `chinese-longevity-lock`, `shichigosan-chitose-ame`, `turkish-nazar-bead`.

### S8

- [category: logic] [severity: medium] **Second finger closes the entire close-up.** The object pointer abandons the owner on another down. Its cancellation calls the viewer’s full cancel, restores the scene and sends the user back to pickup. This also happens on lost capture during orbit. `packages/scenes/src/object-pointer.ts:20-24,33-37,78-84`, `packages/scenes/src/close-inspection.ts:86-92,160-180`.
  - **Proposed fix** — Clear orbit tracking and block until both contacts lift. Keep the current view for touch cancellation and reserve full restoration for pause, explicit exit or resize.
  - **Affected rituals** — `alasita-miniature-house`, `chinese-fu-paper`, `chinese-longevity-lock`, `shichigosan-chitose-ame`, `turkish-nazar-bead`.

### S9

- [category: logic] [severity: medium] **Two touches can complete a single-finger stroke.** The free pointer creates an inspection pair whenever both touches hit, even on the final single-finger action. Pair motion is diverted. After one lift, the remaining finger can resume against the old down position because these actions never rebase that origin. At 320×224, starting both touches on the object 5 px apart, moving the first 45 px along the stroke, lifting the second and shifting the first 1 px on release completed all three final steps in separate runs. For persian-esfand the first touch started 12 px above the grip center to leave room below it. `packages/scenes/src/free-placement-pointer.ts:49-58,78-85,116-123`, `packages/scenes/src/bulgarian-survakane/scene.ts:61-79`, `packages/scenes/src/greek-new-year-pomegranate/scene.ts:62-79`, `packages/scenes/src/persian-esfand/scene.ts:76-93`.
  - **Proposed fix** — Add a canInspect predicate. Reject the entire pair until both lift on single-finger steps. On permitted handoffs reset every baseline, including down and previous.
  - **Affected rituals** — `bulgarian-survakane`, `greek-new-year-pomegranate`, `persian-esfand`.

### S10

- [category: hint] [severity: low] **Readiness text is copied to unrelated actions.** One overlay-wide ready flag supplies the text of every active placard. During free play on the castanets, a downward squeeze of one shell changes both captions, including the untouched side, to the release instruction. `packages/scene-runtime/src/interaction-cues.ts:276-290`, `packages/scenes/src/spanish-castanets/scene.ts:57-58,103-110,128-131`.
  - **Proposed fix** — Route feedback by active source ID. Preserve the other side’s normal label.
  - **Affected rituals** — `spanish-castanets`.

### S11

- [category: hint] [severity: low] **Release feedback disappears in the same move.** These placements set dropReady, immediately run the same success predicate again and clear it before the browser can paint. This duplicates hit tests and hides the release message on a successful move. `packages/scenes/src/drop-feedback.ts:8-19`, `packages/scenes/src/croatian-licitar-heart/scene.ts:181-182`, `packages/scenes/src/hungarian-embroidery-hoop/scene.ts:437-438`, `packages/scenes/src/lithuanian-straw-garden/scene.ts:150`, `packages/scenes/src/ndebele-painted-house/scene.ts:130`, `packages/scenes/src/polish-blessing-basket/scene.ts:1797-1799`, `packages/scenes/src/welsh-love-spoon/scene.ts:213-214`.
  - **Proposed fix** — Evaluate once per sample. Use a proximity highlight over the last 12 px before snapping, then show a placed state for 150 ms without prompting a release.
  - **Affected rituals** — `croatian-licitar-heart`, `hungarian-embroidery-hoop`, `lithuanian-straw-garden`, `ndebele-painted-house`, `polish-blessing-basket`, `welsh-love-spoon`.

## alasita-miniature-house

Tap the house for a close-up, return, then carry it onto the pad.

Shared findings [S6](#s6), [S7](#s7), [S8](#s8).

- **No significant issues beyond the shared findings.** Both projected markers worked at 320×224 and 700×440. The helper and guarded inspection handoff remain available (`packages/scenes/src/alasita-miniature-house/scene.ts:46-84,96-104,124-132`).

## bulgarian-survakane

Carry the branch behind the recipient, then drag upward and release.

Shared findings [S4](#s4), [S5](#s5), [S6](#s6), [S9](#s9).

- [category: hint] [severity: low] **Cancel restores the obsolete lift instruction.** At checkpoint 0, the enabled destination is already step 1. A pointer cancellation calls reset, which rebinds HINTS[0] about lifting the branch instead of the current back-placement instruction. The live region and marker then disagree. `packages/scenes/src/bulgarian-survakane/scene.ts:15-16,45-53,78-87`.
  - **Proposed fix** — Use placementHint() and setPlacementHint in reset, including the two-finger help when available.

## chinese-diabolo

Pull the right stick up, toss left, then repeat left or lower the right stick to finish.

Shared findings [S4](#s4), [S5](#s5).

- [category: hint] [severity: medium] **No indication that a partial pull is enough.** The held pose stops at 35% of each sequence. The 40 px release test has no matching ready update. At the repeat step, the two arrows describe different possible releases but neither confirms the active one. `packages/scenes/src/chinese-diabolo/scene.ts:59-60,83-95,97-104`, `packages/scenes/src/directional-drag.ts:33-45`.
  - **Proposed fix** — Run the release predicate during move and highlight the selected stick when ready. Clear that state on reset, repeat or settle.

## chinese-fu-paper

Inspect the paper, return and drag it onto the door for automatic attachment.

Shared findings [S6](#s6), [S7](#s7), [S8](#s8).

- [category: touch-tolerance] [severity: medium] **Short legacy seating span shrinks the paper target.** The single carry starts at checkpoint 0 but begins placement at step 2. At 320×224 the visible trip is about 128 px. Tolerance uses the last 17.7 px of scripted travel, giving only 7.4 px before the conditional 12.5 px floor. That floor also depends on approaching from the goal side of the legacy midpoint. `packages/scenes/src/chinese-fu-paper/scene.ts:47-49,59-72`, `packages/scenes/src/chinese-fu-paper/model.ts:285-292,307`, `packages/scenes/src/pose-placement.ts:98-105,121-126`.
  - **Proposed fix** — Pass the actual pickup checkpoint for the radius calculation. For this long carry use 22 px, capped at 42% of the visible start-to-goal distance to protect short resumes.

## chinese-longevity-lock

Inspect the lock and move the entire board into the case.

Shared findings [S6](#s6), [S7](#s7), [S8](#s8).

- [category: touch-tolerance] [severity: medium] **Short legacy seating span shrinks the board target.** The single carry starts at checkpoint 0 but begins placement at step 2. At 320×224 the visible trip is about 120 px. Tolerance uses the last 21.5 px of scripted travel, giving only 9 px before the conditional 12.5 px floor. That floor also depends on approaching from the goal side of the legacy midpoint. `packages/scenes/src/chinese-longevity-lock/scene.ts:46-51,70-83`, `packages/scenes/src/chinese-longevity-lock/model.ts:489-501`, `packages/scenes/src/pose-placement.ts:98-105,121-126`.
  - **Proposed fix** — Pass the actual pickup checkpoint for the radius calculation. For this long carry use 22 px, capped at 42% of the visible start-to-goal distance to protect short resumes.

## chinese-rattle-drum

Turn right, turn left and pull down, then repeat or tap Finish.

Shared findings [S4](#s4), [S5](#s5).

- [category: logic] [severity: medium] **Restoring progress changes the next drum stroke.** The first two strokes both save 1. After the second, the live next stroke is down, but restoring 1 asks for left again. After three, the live step wraps to right while restoring 2 puts it back at down with Finish unlocked. `packages/scenes/src/chinese-rattle-drum/scene.ts:13-18,87-90,94-98,137-138`.
  - **Proposed fix** — Preserve the progress contract and persist the next stroke and credited action count separately. For legacy 2, resume at the cycle boundary with three actions credited.

- [category: logic] [severity: medium] **Full drum strokes delay the next beat.** A 60 px stroke already sets the drum pose to 1. Release still interpolates from 1 to 1 for 850 ms, blocking the next stroke and delaying the beat, counter and Finish eligibility. This applies with normal motion. `packages/scenes/src/chinese-rattle-drum/scene.ts:48,74-81,87-88,94-99,117,152`.
  - **Proposed fix** — Use max(100 ms, 850 ms × (1 − starting pose)) for the remaining stroke. Keep full timing for helper playback from rest and immediate reduced-motion settling.

## chinese-suanpan

Slide the marked lower, upper and tens beads to the beam to form 18.

- [category: touch-tolerance] [severity: high] **A bead misses just 4 px from its marker.** Only the nearest mesh can start a slide. At 320×224 all three marker centers worked, but moving 4 px above any center failed. The upper bead also failed 6 px right. At 700×440 its upper miss began at 6 px in the same 2 px sampling sweep. `packages/scenes/src/chinese-suanpan/scene.ts:43-50,68-75,105-116`.
  - **Proposed fix** — Offer a 20–22 px projected grab radius around the active bead. Resolve overlaps by rod and proximity, preserving foreground occlusion.

- [category: recognition] [severity: medium] **Beads slide on predominantly sideways strokes.** The scalar projection drives the bead straight to its world-space goal even if the finger crosses other rods. A 100 px perpendicular offset still allowed all three steps at 320×224. The first moved from (243,152) to (140,129) for a goal near (239,119). `packages/scenes/src/chinese-suanpan/scene.ts:53-63,73-82`.
  - **Proposed fix** — After 8 px, require forward travel to exceed cross travel before locking onto the rod. Allow about 12 px lateral correction after lock.

## chinese-woodblock-print

Rub the paper with the pad, lift a corner upward, then let the print settle.

Shared finding [S1](#s1) (critical).

- [category: recognition] [severity: medium] **Fast rubbing loses the first on-paper segment.** lastContact starts empty and resets on every off-paper sample. A move across the paper with only one sample on it earns zero travel. At equal coverage, more frequent events accumulate more distance at the edges. The gates use 0.75 world units of travel and a 0.45 world-unit horizontal span. `packages/scenes/src/chinese-woodblock-print/scene.ts:607-617,638-647,651-660,673-678`.
  - **Proposed fix** — Clip each move segment to the projected paper or sample it at ≤4 px intervals, raycast those contacts and measure the resulting on-paper lengths.

- [category: recognition] [severity: low] **Mostly sideways motion peels the print.** A release 65 px sideways and 42 px up passes the 70 px minimum cross allowance, even though the cue points up. `packages/scenes/src/chinese-woodblock-print/scene.ts:587,647,653-654`.
  - **Proposed fix** — Limit cross movement to max(22 px, 0.6 × upward) and show readiness only when aligned.

## croatian-licitar-heart

Bring the piping bag to the heart, hang the heart on the peg and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- [category: success] [severity: high] **A stationary tap applies icing.** At 320×224, down and up on the piping marker (109,141) reported checkpoint 1 without a move. placementReady accepts any padded body hit from the grip with no departure requirement, even though the two markers are 38 px apart. `packages/scenes/src/croatian-licitar-heart/scene.ts:146-147,168-176,184-193`, `packages/scenes/src/touch-target.ts:55-59`.
  - **Proposed fix** — Require 8 px of displacement and grip proximity within min(22 px, 42% of the initial marker span) of heartPoint.

## ema-votive-plaque

Flip the plaque left or right, acknowledge a return visit if applicable, then hang it.

- [category: logic] [severity: medium] **Hanging can start during the flip.** The next cue waits for turnT to reach 1. The step, hit layer and button change immediately. With deferred writing, the helper can start hanging during the 650 ms flip. Grabbing the plaque also freezes the turn while dragging. `packages/scenes/src/ema-votive-plaque/scene.ts:190-202,278-286,306-325,343-352,383-391`, `packages/app/src/scene-experience.tsx:70`.
  - **Proposed fix** — Gate canStart, the helper and the next action on turnT ≥ 1. Refresh enabled state at that boundary and keep the immediate reduced-motion transition.

- [category: touch-tolerance] [severity: medium] **Light flip requires 98 px on a 700 px stage.** The absolute horizontal minimum grows with width from 44.8 px at 320 to 98 px at 700. The preview needs 35% of width for a full turn, or 245 px on the larger stage, despite the light-drag instruction. `packages/scenes/src/ema-votive-plaque/scene.ts:21,284-286,292-296`.
  - **Proposed fix** — Clamp the trigger to 36–64 CSS px and use that value to drive the turn preview and a release indication.

## english-hearth-bellows

Lift the handle, press the bellows shut, then ease the handle back up.

Shared findings [S4](#s4), [S5](#s5).

- [category: logic] [severity: medium] **Bellows pause at the end of a full stroke.** At 60 px the handle reaches the endpoint while held. Release interpolates from 1 to 1 for 850 ms with the layer and helper disabled. The next pump cannot start during that stationary interval. This applies with normal motion. `packages/scenes/src/english-hearth-bellows/scene.ts:43,62-68,74-75,80-89,119`.
  - **Proposed fix** — Use max(100 ms, 850 ms × (1 − starting pose)) for the remaining stroke. Keep full timing for helper playback from rest and immediate reduced-motion settling.

## faroese-wool-knit

Push the needle up-left, draw a loop down-right and wait.

Shared findings [S1](#s1) (critical), [S4](#s4), [S5](#s5).

- [category: touch-tolerance] [severity: high] **The needle requires an exact ray hit.** Both grips missed just 4 px right or 4 px above the cue at 320×224. Even at 700×440 a 6 px right shift missed. The code checks ancestry of the first mesh with no fingertip allowance. `packages/scenes/src/faroese-wool-knit/scene.ts:471-485,492-496`.
  - **Proposed fix** — Use an occlusion-aware 22 px margin around the active grip or shaft and retain the exact direct hit as the fast path.

- [category: hint] [severity: low] **The needle arrow and swipe axis differ.** The first arrow points (−1,−1), but the axis is (−0.8,−0.6). Exactly 42 px along the arrow projects to about 41.58 and fails. The second arrow points (1,1), while recognition uses the normalized (42,46). `packages/scenes/src/faroese-wool-knit/scene.ts:471-472,485,498-508`, `packages/scenes/src/directional-drag.ts:40-48`.
  - **Proposed fix** — Use the same normalized vector to draw and recognize each arrow. Check strokes of exactly 42 px along each displayed axis.

- [category: recognition] [severity: medium] **Needle path budget uses only peak displacement.** Both strokes pass `maxTravel` as total travel. For example, five cycles of 15 px sideways and back plus a 42 px forward pull cover 192 px. Peak displacement is just 42 px, so the 90 px budget still passes. `packages/scenes/src/faroese-wool-knit/scene.ts:498-508`, `packages/scenes/src/directional-drag.ts:40-48`.
  - **Proposed fix** — Accumulate segment lengths from the previous sample on both strokes. Retain the peak radius only for tap tests.

## french-coffee-mill

Swipe the crank left and right for two half-turns, then pull out the drawer.

Shared findings [S4](#s4), [S5](#s5).

- [category: recognition] [severity: medium] **Drawer accepts a mostly lateral swipe.** The crank records cross travel, but drawer travel comes solely from the rail projection. At 320×224 a stroke from (143,169) to (45,129), about 100 px off the rail, pulled the drawer fully out. `packages/scenes/src/french-coffee-mill/scene.ts:51-58,72-85`.
  - **Proposed fix** — Require an axial majority after 8 px before moving the drawer and allow 20 px of perpendicular drift once locked.

## french-petanque

Send the jack and the two balls in sequence with upward strokes.

Shared findings [S4](#s4), [S5](#s5).

- **No significant issues beyond the shared findings.** Each marker accepted the 45 px stroke at both sizes. The 22 px grip, small wind-up preview and ready hint allow correction before release (`packages/scenes/src/french-petanque/scene.ts:45-50,56-71,82-92,117`).

## garden-croquet

Draw the mallet left, strike right, then roll the ball right.

Shared findings [S4](#s4), [S5](#s5).

- **No significant issues beyond the shared findings.** All three directional grips responded at both sizes. Cancellation resets the preview and the next object is gated until the animation settles (`packages/scenes/src/garden-croquet/scene.ts:45-49,55-70,81-91,116`).

## german-nutcracker

Lift the lever, place the nut in the jaw, then press the lever down.

Shared findings [S4](#s4), [S5](#s5).

- [category: hint] [severity: medium] **Lever release threshold is invisible.** The lever moves through a 60 px preview. Releasing at 39 px resets, while 40 px commits, with no ready indication at that boundary. The overMouth alternative cannot help since the placement step returns before that branch. `packages/scenes/src/german-nutcracker/scene.ts:43-49,62-75`, `packages/scenes/src/directional-drag.ts:33-45`.
  - **Proposed fix** — Apply updateDirectionalDragHint from the same predicate on lever moves and clear it on reset. Remove the unreachable mouth fallback.

- [category: logic] [severity: medium] **A fully raised or lowered lever still blocks input.** A 60 px lever stroke reaches pose 1. Release still interpolates 1 to 1 for 850 ms, delaying the next action or completion. Nut placement uses a separate 280 ms transition. This applies with normal motion. `packages/scenes/src/german-nutcracker/scene.ts:40,64-75,79-80,85-94,124`.
  - **Proposed fix** — Use max(100 ms, 850 ms × (1 − starting pose)) for the remaining stroke. Keep full timing for helper playback from rest and immediate reduced-motion settling.

## ghanaian-oware

Lift the seeds, swipe right around the end, then left along the row.

Shared findings [S4](#s4), [S5](#s5).

- [category: logic] [severity: medium] **The next seed group waits after the seeds have arrived.** The seed group reaches pose 1 after 60 px. A release there starts an 850 ms interpolation from 1 to 1. The next target, hit layer and helper stay disabled while the seeds are stationary. This applies with normal motion. `packages/scenes/src/ghanaian-oware/scene.ts:43,46,62-68,74-75,80-89,119`.
  - **Proposed fix** — Use max(100 ms, 850 ms × (1 − starting pose)) for the remaining stroke. Keep full timing for helper playback from rest and immediate reduced-motion settling.

## greek-new-year-pomegranate

Move the fruit over the threshold, then make a short downward stroke to drop it.

Shared findings [S4](#s4), [S5](#s5), [S6](#s6), [S9](#s9).

- [category: hint] [severity: low] **The first instruction describes two destinations.** The combined live hint asks for a lift and then another move. The first arrival targets only step 1 and advances straight to checkpoint 2. Cancellation can restore just the unused lift copy. `packages/scenes/src/greek-new-year-pomegranate/scene.ts:15-16,47-54,62-65,85-87,101`.
  - **Proposed fix** — Describe the single destination above the threshold once and reuse that hint after cancellation.

## greek-vasilopita

Move the slice to the plate, then move the revealed coin to the plate edge.

Shared finding [S6](#s6).

- [category: logic] [severity: medium] **Coin inspection silently takes over a carry.** The slice and coin use the same free-placement handler. At the coin, rotation is disabled and the hint omits inspection. A second touch on the coin still forms a pair. On lifting one finger reset cancels placement, while the other finger remains owner and movePlacement has no held object. `packages/scenes/src/greek-vasilopita/scene.ts:40,49-53,59-60,71-78,91-94,101`, `packages/scenes/src/free-placement-pointer.ts:51-58,116-123`, `packages/scenes/src/pose-placement.ts:129-131,237`.
  - **Proposed fix** — Use the single-pointer path for the coin or cancel both touches until a fresh down. Keep rotation on the server only.

## hindu-coconut-offering

Lift the coconut, carry it right, then drag down to break it.

Shared findings [S4](#s4), [S5](#s5).

- **No significant issues beyond the shared findings.** All three indicated directions succeeded at both sizes. A short preview and release cue precede a single guarded settle, with reduced-motion handling (`packages/scenes/src/hindu-coconut-offering/scene.ts:40-44,50-65,76-90,110`).

## hungarian-embroidery-hoop

Bring the spool to the marked cloth, move the hoop to its stand and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- **No significant issues beyond the shared findings.** The two marker-to-marker drags worked at both sizes. Final contact is measured at the base of the hoop with a compensating guide and a bounded radius (`packages/scenes/src/hungarian-embroidery-hoop/scene.ts:391-392,412-445`).

## indonesian-angklung

Shake the bamboo frame freely, then choose Finish after the first beat.

- [category: touch-tolerance] [severity: medium] **The marked crossbar has little vertical tolerance.** The initial ray must intersect the frame. At 320×224, the cue center (160,33) works, but just 6 px above or 8 px below falls through the frame. The other tubes remain usable. `packages/scenes/src/indonesian-angklung/scene.ts:178,191-199,210-215`.
  - **Proposed fix** — Allow up to 20 px around the marked crossbar and tubes while checking nearer surfaces.

- [category: recognition] [severity: medium] **Small reversals repeatedly erase a shake.** Any negative dot product, including a 1 px backstep, resets beatOrigin. Repeating +12, −1 px can cross 40 px overall without any stroke reaching 16. A single straight 16 px movement qualifies. `packages/scenes/src/indonesian-angklung/scene.ts:217-233,255-261`.
  - **Proposed fix** — Keep the 16 px stroke but require 4 px of reverse travel before resetting its origin. Smooth velocity over about 40 ms.

## italian-ex-voto

Bring the brush to the route start, trace up-right to the window and wait.

Shared finding [S1](#s1) (critical).

- [category: success] [severity: high] **A 6 px nudge can finish the window trace.** The sweep starts at the authored origin and the first sample moves the brush to the raw finger. The 0.20 world-unit gate radius exceeds the 0.127 spacing. At 320×224 the route spans 28.5 px. Starting 14 px along it within the padded pick and moving just 6 px farther reached checkpoint 2. At 700×440, a 6 px move failed even from 22 px along the route. `packages/scenes/src/italian-ex-voto/scene.ts:33-34,219-226,235-251,263-268`, `packages/scenes/src/path-sweep.ts:5-12,15-23`.
  - **Proposed fix** — Preserve the brush grip offset and sample the actual tip. Limit each radius to 0.75 of the spacing and require net progress from down of at least 60% of the projected route.

## japanese-wagasa

Slide the runner up, optionally turn the open umbrella, then slide it down.

- [category: recognition] [severity: medium] **A sideways swipe can operate the runner.** Only the dot product along the shaft determines travel. With the 40 px opening path at 320×224, 100 px sideways plus 40 px up reaches the stop and commits immediately even though motion is mostly sideways. `packages/scenes/src/japanese-wagasa/scene.ts:56-66,76-85`.
  - **Proposed fix** — Require axial displacement to exceed cross displacement before locking to the rail, after 8 px of motion. Allow 16 px of drift once locked.

## kagami-mochi-offering

Place the large cake, stack the small one and add the orange.

- **No significant issues.** All three anchor-to-marker moves succeeded at both sizes. The rule checks the held contact and rejects offstage misses. Cancellation restores the stack (`packages/scenes/src/kagami-mochi-offering/scene.ts:38-46,52-69,82,115-122`).

## kitano-nadeushi

Move the hand to the ox, stroke right and return the hand.

Shared findings [S4](#s4), [S5](#s5).

- **No significant issues beyond the shared findings.** The gesture allows the hand and several head meshes with 22 px tolerance. Both placement markers and the intervening stroke worked at both sizes (`packages/scenes/src/kitano-nadeushi/scene.ts:43-53,59-75,86-96,116`).

## korean-bojagi-wrap

Fold four corners in order, cross the bands, then pull the right tail taut and release.

- [category: success] [severity: high] **Off-center pickup preloads the final knot.** Tension compares the absolute finger position to the resting tail span. The pick allows 22 px of offset and the movement check only requires more than 2 px. At checkpoint 2 on 320×224, pressing 22 px right of the tail marker and moving another 3 px outward completed the knot. This failed on 700×440. `packages/scenes/src/korean-bojagi-wrap/scene.ts:883-899,918-927,938-955`.
  - **Proposed fix** — Subtract the down projection on the tail plane before calculating tension. Require outward motion of at least min(12 px, 35% of the projected pull span) as well as the knot-width check.

## lao-baci-wrist

Lift the thread, draw it right across the wrist and pull up to tie.

Shared findings [S4](#s4), [S5](#s5).

- [category: recognition] [severity: medium] **Thread moves much farther than the finger.** The second action maps a 60 px drag to 0.20 of the animation, which already covers 80% of the approach. At 320×224 that rightward drag moved the projected grip about 114 px right and 13 px up. The fixed world path also grows on a taller stage. `packages/scenes/src/lao-baci-wrist/scene.ts:38-43,66-72`, `packages/scenes/src/lao-baci-wrist/model.ts:477-485,543-545`.
  - **Proposed fix** — Scale the approach by projected grip travel so the preview stays within 1.25× finger displacement. Complete the remaining carry after release.

## lithuanian-straw-garden

Join the small diamond to the mobile, lift it to the peg and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- **No significant issues beyond the shared findings.** Both moves followed the visible markers at both sizes. Automatic and release checks use the same projected contact, with cancellation restoring the object (`packages/scenes/src/lithuanian-straw-garden/scene.ts:115-116,140-156`).

## mongolian-felt-ger

Extend the lattice, raise the top ring and position the felt.

- [category: hint] [severity: medium] **All three labels promise release before fixing.** The labels and ready copy say to release to secure the part. In fact the first ready move consumes the pointer and advances. Pulling away before lifting cannot undo it, and the ready text is immediately replaced. `packages/scenes/src/mongolian-felt-ger/scene.ts:13-14,87-105,114,127`.
  - **Proposed fix** — State that the part settles when aligned, or if release is meant to confirm, keep the ready state and commit only on up.

## mongolian-ovoo

Make three leftward strokes, each triggering a circuit and stone placement.

Shared findings [S4](#s4), [S5](#s5).

- [category: logic] [severity: medium] **Each loop blocks further input for six seconds.** In normal motion each successful left swipe disables the hit layer and helper until a six-second circuit finishes. The moving message changes but dots advance only at the end. Three strokes require 18 seconds of animation with no way to shorten a circuit in place. `packages/scenes/src/mongolian-ovoo/scene.ts:70-75,79-89,121-125`.
  - **Proposed fix** — Show progress around the current circuit and allow the helper to settle the same step after one second, guarding the callback against a second completion.

## navruz-sumalak

Follow eight stirring points in order, serve into the bowl, then carry it to the mat.

- [category: recognition] [severity: medium] **Grabbing the handle jumps the spoon head.** The handle and head both accept a 22 px pick. During stirring only, the first movement repositions the head at the finger’s ray intersection, dropping the offset to the handle. The sweep counts that jump from the authored start. The later carries already compensate for the initial grip. `packages/scenes/src/navruz-sumalak/scene.ts:199-202,230-235,304-307,316-329,337-344`, `packages/scenes/src/path-sweep.ts:12-23`.
  - **Proposed fix** — Cache the head-to-finger offset on the stirring plane on down. Sweep the corrected head and use its projection for the final bead check.

- [category: success] [severity: high] **A 6 px move can place the bowl.** At checkpoint 2 on 320×224, the mat cue was 36.4 px away but moving 6 px toward it completed the ritual. The same movement failed at 700×440. Any padded mat or stripe contact from the bowl qualifies without a minimum travel test. `packages/scenes/src/navruz-sumalak/scene.ts:212-215,237-244,316-340`.
  - **Proposed fix** — Require 10 px of travel and a projected bowl-center distance to the mat center ≤ min(22 px, 42% of the initial span) on move and up.

## ndebele-painted-house

Put the colored panel on the wall, move the house to the stand and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- [category: success] [severity: high] **The panel can install with zero travel.** A stationary tap at the panel cue (83,139) advanced to 1 at 320×224. The slot and panel are about 30 px apart, and the padded slot already accepts the panel anchor. maxTravel is unused for this step. `packages/scenes/src/ndebele-painted-house/scene.ts:98-99,121-135`, `packages/scenes/src/touch-target.ts:55-59`.
  - **Proposed fix** — Require ≥8 px of travel and a center distance ≤42% of the start span, capped at 22 px. Apply the same predicate on move and up.

## omamori-cycle

Tap a pouch, carry it to the clasp or return box, then wait.

Shared finding [S1](#s1) (critical).

- [category: recognition] [severity: medium] **An out-and-back drag selects a pouch.** Selection ignores all moves and checks only the release hit and net displacement under 12 px. Dragging 120 px away and back to the same pouch still saved the variant and advanced to 1. `packages/scenes/src/omamori-cycle/scene.ts:816-820,895-908,915-926,941-945`.
  - **Proposed fix** — Track peak displacement before the early return in onMove. Require it to stay below 12 px throughout selection and reset it on cancellation.

## omikuji

Drag the cylinder to the tilt marker, draw the stick up, then file the slip in the envelope.

- [category: recognition] [severity: medium] **Stick extraction accepts a mostly sideways pull.** The stick’s x and z are forcibly restored on every move, so a lateral excursion cannot prevent a vertical target hit. At 320×224, (125,88) to (224,45) succeeded for a target at (124,45). `packages/scenes/src/omikuji/scene.ts:290-292,311-312,375-385,396-403`.
  - **Proposed fix** — Require predominantly upward travel for the first 8 px, then allow up to 20 px of sideways drift before pausing the lift.

## persian-esfand

Move the pan over the stove, then swipe the cloth down to disperse smoke.

Shared findings [S4](#s4), [S5](#s5), [S6](#s6), [S9](#s9).

- [category: touch-tolerance] [severity: medium] **Cloth stroke uses virtually all the lower margin.** At 320×224 the cloth cue is at y≈184. The 40 px minimum reaches the last row. Starting just below the marker requires a captured release below the canvas, while a tablet-height stage has more room. `packages/scenes/src/persian-esfand/scene.ts:63-65,75-90,124-134`, `packages/scenes/src/directional-drag.ts:33-44`.
  - **Proposed fix** — Move the cloth cue and grip up to leave at least 60 px below, or lower the minimum to 28–32 px when available space is under 50 px. Use the same value for readiness.

## polish-blessing-basket

Place bread on the lining, add the egg to the nest and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- [category: success] [severity: medium] **Bread snaps well before the displayed lining marker.** At 320×224 a 20 px move along the 58 px bread route already advanced. The gate checks any padded breadRest hit after nonzero motion, while ignoring the rim, weave and cloth. There is no center-distance limit. `packages/scenes/src/polish-blessing-basket/scene.ts:1744-1745,1766-1771,1790-1809`.
  - **Proposed fix** — Bound the projected food anchor to min(22 px, 42% of the starting marker distance) from the marked rest, or show the whole accepting area.

## polish-paper-cut

Cut upward with scissors, unfold the paper leftward and wait.

Shared finding [S1](#s1) (critical).

- [category: hint] [severity: medium] **The moving paper gives no release threshold.** The cut becomes valid at 42 of 64 px and the unfold at 48 of 72 px. A sideways excursion can still invalidate either until full extension. Neither moving branch updates the hint to distinguish those states. `packages/scenes/src/polish-paper-cut/scene.ts:874-875,908-922,927-932`.
  - **Proposed fix** — Factor each release predicate into a readiness function and display it on every change of validity, including after correcting lateral drift.

## shichigosan-chitose-ame

Inspect the candy bag, then carry its handle to the child.

Shared findings [S6](#s6), [S7](#s7), [S8](#s8).

- [category: hint] [severity: high] **The cue says to lower a bag whose target is higher.** The visible action uses the last scripted lowering step for the whole carry. From the initial pose, the grip must move right and up from (99,114) to (188,98) at 320×224. The caption and hint ask for downward motion. The last lowering only exists between scripted poses 2 and 3. `packages/scenes/src/shichigosan-chitose-ame/scene.ts:15-20,50-53,74-84,94`, `packages/scenes/src/shichigosan-chitose-ame/model.ts:650-655`.
  - **Proposed fix** — Label the carry as handing the bag to the child. Let the projected arrow show direction and reserve lowering language for the final animation.

## shinto-torii

Tap or swipe up to approach, swipe down or raise the phone to bow, then wait.

Shared findings [S2](#s2), [S3](#s3).

- [category: recognition] [severity: high] **One static orientation sample completes the bow.** The bow enables a 60° threshold and 600 ms timer without a required rise. The gyro defaults to 0° rise and accumulates frame time even if readings stop. With reduced motion, a single 65° beta sample followed by thirteen 50 ms updates advanced to 2 without a raise or another sample. `packages/scenes/src/shinto-torii/scene.ts:34-36,506-516,589-597,650-652`, `packages/gestures/src/gyro.ts:26-30,54-71,174-177`.
  - **Proposed fix** — Require a 12° rise after arming, discard holds with samples older than 250 ms and reset on pause. Keep the swipe and button alternatives.

- [category: recognition] [severity: medium] **Sideways swipes can walk or bow.** The swipe test reads only the release y coordinate. A 110 px sideways swipe with 41 px in the requested vertical direction advanced either step. `packages/scenes/src/shinto-torii/scene.ts:54,544-557,573-581`.
  - **Proposed fix** — Compare x to downX as well and require the signed vertical component to exceed both 40 px and the absolute horizontal component.

- [category: logic] [severity: medium] **A single contact can cross the approach and bow steps.** The action button can start walking with a touch already held. The swipe tests the current step on up. With reduced motion, pressing on the gate, invoking the helper and then releasing 52 px lower reported both 1 and 2. `packages/scenes/src/shinto-torii/scene.ts:497-524,533-557,573-585`.
  - **Proposed fix** — Reject helper activation during an owned pointer and record the step on down. Cancel the drag if the step changes before release.

## shrine-suzu-bell

Pull down to ring, tap the rope to settle it and tap the bell to finish.

- [category: hint] [severity: high] **The rope target is short of the required pull.** At 320×224 the target is 34.4 px below the grip. Pulling the cue exactly to its target fails the fixed 45 px test. At 700×440 the gap is 67.5 px and the same marker-to-marker operation succeeds. `packages/scenes/src/shrine-suzu-bell/scene.ts:820-825,920-941,956-959`.
  - **Proposed fix** — Compute the threshold from the projected grip-to-marker span, for example clamp(0.85 × span, 24, 45) px. Show a ready cue before release.

- [category: recognition] [severity: medium] **A long out-and-back drag counts as a tap.** On the rope and bell tap steps no travel is recorded. Returning within 12 px of down and over the target after any excursion still performs the action. `packages/scenes/src/shrine-suzu-bell/scene.ts:826-832,921-939`.
  - **Proposed fix** — Record peak displacement on every step and require it to stay below 12 px for the two taps.

## spanish-castanets

Tap or press left then right, alternate freely and choose Finish.

Shared findings [S4](#s4), [S5](#s5), [S10](#s10).

- [category: recognition] [severity: medium] **Light presses fall between tap and squeeze.** The copy offers a light downward press. A 9–39 px press animates closure in normal motion yet fails both the 8 px tap and the 40 px squeeze tests. `packages/scenes/src/spanish-castanets/scene.ts:13-16,94-118`, `packages/scenes/src/directional-drag.ts:33-44`.
  - **Proposed fix** — For a shell-local press accept 8–40 px downward with ≤10 px sideways drift and release on the same shell. Keep the normal squeeze for longer pulls.

- [category: logic] [severity: medium] **Overlapping alternating taps cancel both beats.** Free play explicitly invites rapid alternation. A second contact before the first lifts triggers abandonment, resets the held shell and blocks input until both lift. Neither beat plays. `packages/scenes/src/spanish-castanets/scene.ts:13-16,94-118`, `packages/scenes/src/object-pointer.ts:20-26,33-42,55-75`.
  - **Proposed fix** — After the two guided hits, permit one owner per shell with a separate travel accumulator. Keep single ownership during the guided steps.

## spanish-twelve-grapes

Carry the three plates of grapes to their marked places in order.

- **No significant issues.** All three moves worked at both sizes. Cues explicitly describe automatic placement and a failed drop resets the plate (`packages/scenes/src/spanish-twelve-grapes/scene.ts:41-46,52-60,106-113`).

## sumiyoshi-godairiki

Pick up each marked stone and move it to the bag in sequence.

- **No significant issues.** All three cue-to-bag drags worked at both sizes. Each stone has a distinct anchor, the accepted touch is consumed and a miss restores the object (`packages/scenes/src/sumiyoshi-godairiki/scene.ts:41-46,52-60,106-113`).

## tanzaku-tanabata

Pick up the strip, carry it to the bamboo and let it settle.

Shared findings [S2](#s2) (critical), [S3](#s3).

- [category: logic] [severity: medium] **Cancelled pickup persists as a completed tap.** On down the pickup calls goHang, saves checkpoint 1 and plays feedback. An immediate pointercancel with no movement restores the raised pose and keeps 1 at both sizes. The cue asks for a tap. `packages/scenes/src/tanzaku-tanabata/scene.ts:873-882,896-908,958-978,988-1001,1026-1030`.
  - **Proposed fix** — Keep pickup provisional until a valid tap-up or 8 px of deliberate carry. Restore the tray on earlier cancellation and commit progress and feedback once.

## turkish-nazar-bead

Inspect the bead, hang it, optionally flick or turn it, then finish.

Shared findings [S6](#s6), [S7](#s7), [S8](#s8).

- [category: recognition] [severity: medium] **One pixel of jitter suppresses a flick.** Any change in either coordinate marks gestureMoved, zeroes speed and prevents the release flick. Even a 1 px change delivered only on up turns a tap into an almost invisible adjustment. `packages/scenes/src/turkish-nazar-bead/scene.ts:71-75,81-95,136-139`, `packages/scenes/src/free-placement-pointer.ts:96-98,111-113`.
  - **Proposed fix** — Keep a 6 px tap dead zone measured from down. Start turning only beyond it and use the accumulated delta once.

## uchide-wishing-mallet

Lift the mallet, shake it freely or lower it back onto the rest.

- [category: recognition] [severity: medium] **The first 6 px can lock out a return.** A 6 px sideways drift sets play mode permanently for that contact. Turning downward afterward cannot move the mallet onto its rest. Conversely, just 8 px of accumulated horizontal jitter in play reports a shake. `packages/scenes/src/uchide-wishing-mallet/scene.ts:68-101,126-139`.
  - **Proposed fix** — Delay classification to 12 px with a 1.2× dominant axis, allow a switch toward the rest until play is confirmed, and require a 12 px horizontal span.

## ukrainian-didukh

Draw up to align the stalks, right to tie and down to stand the sheaf.

Shared findings [S4](#s4), [S5](#s5).

- [category: hint] [severity: medium] **The downward stroke previews only sideways transport.** The final cue requests down. The held preview stops at 0.20 of the placement. The model moves right and back at constant height until 0.64, so even a full pull shows no lowering before release. `packages/scenes/src/ukrainian-didukh/scene.ts:13-14,40-41,58-64,110-113`, `packages/scenes/src/ukrainian-didukh/model.ts:301-305`.
  - **Proposed fix** — Show a floor destination and a short downward ghost following the finger during the pull. Retain the clearance animation after release.

## uzbek-clay-bowl

Drag the wheel right, pull up the clay wall and wait.

Shared finding [S1](#s1) (critical).

- [category: hint] [severity: medium] **A rotation icon invites a curved gesture.** The cue uses rotate while the actual wheel checks a straight right drag. At 45 px right, 19 px of vertical displacement already fails. The more precise instruction about the front edge and horizontal stroke is in the clipped hint. `packages/scenes/src/uzbek-clay-bowl/scene.ts:13-17,116,164-168,219-234`, `packages/app/src/style.css:4232-4240`.
  - **Proposed fix** — Use a rightward drag arrow at the front rim, label it as a horizontal motion and mark readiness at 45 px.

## valencian-folding-fan

Open from the rib tip, sway at the rivet and close halfway from the tip.

Shared findings [S4](#s4), [S5](#s5).

- [category: recognition] [severity: medium] **Following the opening rib fails the horizontal test.** A 60 px horizontal opening stroke moved the rib marker about 50 px right and 83 px down at 320×224. Following that tip to its projected endpoint fails because the horizontal recognizer permits just 25 px cross travel at 50 px forward. `packages/scenes/src/valencian-folding-fan/scene.ts:12-16,45-46,55-68`, `packages/scenes/src/valencian-folding-fan/model.ts:44-50,78-80`, `packages/scenes/src/directional-drag.ts:38-45`.
  - **Proposed fix** — Measure angular travel about the projected rivet and draw the tip arc, or keep a stationary horizontal swipe guide independent of the moving rib.

- [category: logic] [severity: medium] **Full fan strokes add a stationary delay.** A 60 px stroke already reaches pose 1, including the wave returning to zero at the rivet. Release still interpolates from 1 to 1 for 850 ms before advancing and enabling the next action. This applies with normal motion. `packages/scenes/src/valencian-folding-fan/scene.ts:43,62-68,74-75,80-89,119`, `packages/scenes/src/valencian-folding-fan/model.ts:44-50`.
  - **Proposed fix** — Use max(100 ms, 850 ms × (1 − starting pose)) for the remaining stroke. Keep full timing for helper playback from rest and immediate reduced-motion settling.

## venetian-glass-bead

Pull the rod grip up to turn it, slide the bead onto the cord and wait.

Shared findings [S1](#s1) (critical), [S4](#s4), [S5](#s5).

- [category: recognition] [severity: medium] **Bead transfers far from the cord.** Only the projection along the rail drives the pose. The distance check then reads the constrained bead. At 320×224, (118,66) to (242,177) advanced to 2 with about 100 px of perpendicular offset from the transfer goal. `packages/scenes/src/venetian-glass-bead/scene.ts:852-861,866-867,895-908`.
  - **Proposed fix** — After 8 px require initial direction within 30° of the rail. Allow 22 px of subsequent cross drift and evaluate the same constraints on up.

## weifang-paper-kite

Fit the paper wing, pull the reel downward and wait.

Shared findings [S1](#s1) (critical), [S4](#s4), [S5](#s5).

- [category: touch-tolerance] [severity: high] **The marked reel needs a pull below the small canvas.** At 320×224 the marker is at y=189.7. The minimum 42 px pull ends at y=231.7. A captured external up can succeed, but staying inside from the indicated grip cannot. At 700×440 there is 67 px of room. `packages/scenes/src/weifang-paper-kite/scene.ts:435,439-455,463-473`, `packages/scenes/src/object-pointer.ts:45,60-72`.
  - **Proposed fix** — Frame the reel at least 60 px above the lower boundary or clamp the threshold to 80% of available travel with a 24 px floor.

- [category: recognition] [severity: medium] **Maximum displacement stands in for total path length.** The second step passes `maxTravel` to the path budget. At 42 px down, a sequence of ±15 px horizontal corrections can exceed 90 px total and still count as a clean short pull. `packages/scenes/src/weifang-paper-kite/scene.ts:458-470`, `packages/scenes/src/directional-drag.ts:40-48`.
  - **Proposed fix** — Retain peak distance for tap detection and accumulate separate segment lengths for the reel stroke.

- [category: touch-tolerance] [severity: medium] **The marked reel has little vertical pickup tolerance.** The nearest opaque hit must belong to the reel. Sampling every 2 px from the grip, the first misses at 320×224 were 6 px below and 8 px above. Even at 700×440 those misses began at 10 and 14 px. `packages/scenes/src/weifang-paper-kite/scene.ts:435,439-446,453-455`.
  - **Proposed fix** — Give the marked reel a 20–22 px projected grab radius with a nearer-object occlusion check. Keep exact mesh hits elsewhere on the reel.

## welsh-love-spoon

Bring the cloth to the spoon bowl, place the spoon on its stand and wait.

Shared findings [S1](#s1) (critical), [S11](#s11).

- [category: success] [severity: medium] **A 6 px nudge finishes the cloth gesture.** On a 320×224 stage the cloth and bowl markers are 34 px apart, but 6 px toward the bowl already advances to 1. The padded mesh test has no travel or projected center threshold. `packages/scenes/src/welsh-love-spoon/scene.ts:169-170,199-218`, `packages/scenes/src/touch-target.ts:55-59`.
  - **Proposed fix** — Require 10 px of intentional travel and keep the cloth grip within min(22 px, 42% of the initial span) of the bowl marker.

## Summary

| ritual | category | severity | summary | proposed fix |
| --- | --- | --- | --- | --- |
| (shared) | logic | critical | S1 · A held contact can stall automatic completion at 2 | Allow automatic completion while busy or retry until acknowledged. |
| (shared) | logic | critical | S2 · An outside release can leave the drag owner stuck | Cancel both drag owners on an uncaptured outside release. |
| (shared) | logic | medium | S3 · The drag handle accepts overlapping contacts | Enforce primary-only starts and cancel overlapping drags. |
| (shared) | recognition | medium | S4 · An initial reversal blocks a corrected drag | Rebase after 8 px of forward recovery and retain net distance. |
| (shared) | recognition | medium | S5 · Full extension disregards the sampled path | Check the final 24 px of recovery for axis alignment. |
| (shared) | success | medium | S6 · A missed carry can leave its cue offscreen | Keep a reachable grip 16 px inside the canvas. |
| (shared) | recognition | medium | S7 · A pickup tap also accepts a full swipe | Limit pickup to 10 px maximum drift. |
| (shared) | logic | medium | S8 · Second finger closes the entire close-up | Cancel the orbit gesture and retain the close-up. |
| (shared) | logic | medium | S9 · Two touches can complete a single-finger stroke | Gate pairing by step and require a fresh single-finger stroke. |
| (shared) | hint | low | S10 · Readiness text is copied to unrelated actions | Scope live feedback to the held source. |
| (shared) | hint | low | S11 · Release feedback disappears in the same move | Cache readiness and show a pre-snap highlight. |
| bulgarian-survakane | hint | low | Cancel restores the obsolete lift instruction | Restore the mapped back-placement hint on cancel. |
| chinese-diabolo | hint | medium | No indication that a partial pull is enough | Show readiness at 40 px on the active stick. |
| chinese-fu-paper | touch-tolerance | medium | Short legacy seating span shrinks the paper target | Base the 22 px cap on the displayed carry span. |
| chinese-longevity-lock | touch-tolerance | medium | Short legacy seating span shrinks the board target | Base the 22 px cap on the displayed carry span. |
| chinese-rattle-drum | logic | medium | Restoring progress changes the next drum stroke | Save the next drum stroke separately from eligibility. |
| chinese-rattle-drum | logic | medium | Full drum strokes delay the next beat | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| chinese-suanpan | touch-tolerance | high | A bead misses just 4 px from its marker | Add a rod-aware 20–22 px grab margin. |
| chinese-suanpan | recognition | medium | Beads slide on predominantly sideways strokes | Require an axial start and allow 12 px lateral drift. |
| chinese-woodblock-print | recognition | medium | Fast rubbing loses the first on-paper segment | Integrate clipped segments at ≤4 px spacing. |
| chinese-woodblock-print | recognition | low | Mostly sideways motion peels the print | Cap lateral drift at max(22 px, 60% of lift). |
| croatian-licitar-heart | success | high | A stationary tap applies icing | Require 8 px travel and proximity to the icing point. |
| ema-votive-plaque | logic | medium | Hanging can start during the flip | Enable the next action when the flip completes. |
| ema-votive-plaque | touch-tolerance | medium | Light flip requires 98 px on a 700 px stage | Cap the flip at 64 px and match the preview. |
| english-hearth-bellows | logic | medium | Bellows pause at the end of a full stroke | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| faroese-wool-knit | touch-tolerance | high | The needle requires an exact ray hit | Add a 22 px needle grip halo. |
| faroese-wool-knit | hint | low | The needle arrow and swipe axis differ | Draw and recognize the same normalized axis. |
| faroese-wool-knit | recognition | medium | Needle path budget uses only peak displacement | Sum move lengths for the needle path budget. |
| french-coffee-mill | recognition | medium | Drawer accepts a mostly lateral swipe | Require an axial start and allow 20 px lateral drift. |
| german-nutcracker | hint | medium | Lever release threshold is invisible | Signal readiness at 40 px on both lever strokes. |
| german-nutcracker | logic | medium | A fully raised or lowered lever still blocks input | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| ghanaian-oware | logic | medium | The next seed group waits after the seeds have arrived | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| greek-new-year-pomegranate | hint | low | The first instruction describes two destinations | Use one threshold destination in the live hint. |
| greek-vasilopita | logic | medium | Coin inspection silently takes over a carry | Disable pairing for the coin and wait for both lifts. |
| indonesian-angklung | touch-tolerance | medium | The marked crossbar has little vertical tolerance | Add a 20 px margin along the bamboo. |
| indonesian-angklung | recognition | medium | Small reversals repeatedly erase a shake | Require 4 px of reversal before resetting a beat. |
| italian-ex-voto | success | high | A 6 px nudge can finish the window trace | Sample the offset tip and require 60% of the route. |
| japanese-wagasa | recognition | medium | A sideways swipe can operate the runner | Lock to the rail after 8 px of axial-dominant movement. |
| korean-bojagi-wrap | success | high | Off-center pickup preloads the final knot | Preserve grip offset and set an outward movement floor. |
| lao-baci-wrist | recognition | medium | Thread moves much farther than the finger | Limit projected grip travel to 1.25× finger travel. |
| mongolian-felt-ger | hint | medium | All three labels promise release before fixing | Describe automatic placement in all three cues. |
| mongolian-ovoo | logic | medium | Each loop blocks further input for six seconds | Show circuit progress and allow an early settle after 1 s. |
| navruz-sumalak | recognition | medium | Grabbing the handle jumps the spoon head | Preserve the spoon offset throughout the stir. |
| navruz-sumalak | success | high | A 6 px move can place the bowl | Require 10 px travel and bound the center distance. |
| ndebele-painted-house | success | high | The panel can install with zero travel | Require 8 px travel and a span-limited snap radius. |
| omamori-cycle | recognition | medium | An out-and-back drag selects a pouch | Use peak drift under 12 px for selection. |
| omikuji | recognition | medium | Stick extraction accepts a mostly sideways pull | Require upward intent and cap lateral drift at 20 px. |
| persian-esfand | touch-tolerance | medium | Cloth stroke uses virtually all the lower margin | Reserve 60 px under the cloth or adapt the threshold. |
| polish-blessing-basket | success | medium | Bread snaps well before the displayed lining marker | Match the lining marker to the actual drop zone. |
| polish-paper-cut | hint | medium | The moving paper gives no release threshold | Show readiness at valid 42 px and 48 px strokes. |
| shichigosan-chitose-ame | hint | high | The cue says to lower a bag whose target is higher | Describe the handoff and follow the projected direction. |
| shinto-torii | recognition | high | One static orientation sample completes the bow | Require 12° rise and fresh readings during the hold. |
| shinto-torii | recognition | medium | Sideways swipes can walk or bow | Require a vertical majority above 40 px. |
| shinto-torii | logic | medium | A single contact can cross the approach and bow steps | Bind each contact to one step and guard the helper. |
| shrine-suzu-bell | hint | high | The rope target is short of the required pull | Derive required pull from the projected marker gap. |
| shrine-suzu-bell | recognition | medium | A long out-and-back drag counts as a tap | Check peak displacement for rope and bell taps. |
| spanish-castanets | recognition | medium | Light presses fall between tap and squeeze | Bridge the tap-to-press gap on the same shell. |
| spanish-castanets | logic | medium | Overlapping alternating taps cancel both beats | Give each shell its own owner in free play. |
| tanzaku-tanabata | logic | medium | Cancelled pickup persists as a completed tap | Commit on tap-up or after 8 px of carry. |
| turkish-nazar-bead | recognition | medium | One pixel of jitter suppresses a flick | Give the hanging-bead tap 6 px of slop. |
| uchide-wishing-mallet | recognition | medium | The first 6 px can lock out a return | Use 12 px of dominant displacement before locking mode. |
| ukrainian-didukh | hint | medium | The downward stroke previews only sideways transport | Show a floor target and downward preview. |
| uzbek-clay-bowl | hint | medium | A rotation icon invites a curved gesture | Show a horizontal arrow and valid release feedback. |
| valencian-folding-fan | recognition | medium | Following the opening rib fails the horizontal test | Recognize the tip arc or anchor a stationary guide. |
| valencian-folding-fan | logic | medium | Full fan strokes add a stationary delay | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| venetian-glass-bead | recognition | medium | Bead transfers far from the cord | Lock within 30° and allow 22 px of rail drift. |
| weifang-paper-kite | touch-tolerance | high | The marked reel needs a pull below the small canvas | Reserve 60 px below the reel or scale the pull. |
| weifang-paper-kite | recognition | medium | Maximum displacement stands in for total path length | Sum move lengths for the reel path budget. |
| weifang-paper-kite | touch-tolerance | medium | The marked reel has little vertical pickup tolerance | Add a 20–22 px grip allowance on the reel. |
| welsh-love-spoon | success | medium | A 6 px nudge finishes the cloth gesture | Require 10 px travel plus proximity to the bowl marker. |
