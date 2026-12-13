# Interaction audit (A/B)

Branch `feat/interaction-ab` from master 0d894d21. Audited by three parallel Codex (gpt-6.3-astra, xhigh) runs over 157 ritual scenes (`packages/scenes/src/<id>/scene.ts`).

- Shard lists: [shard-1.txt](shard-1.txt) (53), [shard-2.txt](shard-2.txt) (52), [shard-3.txt](shard-3.txt) (52)
- Detailed findings with file:line refs: [shard-1.md](shard-1.md), [shard-2.md](shard-2.md), [shard-3.md](shard-3.md)
- B fixes logs: fixes-shard-{1,2,3}.md, fixes-shared.md (written by the fixing agents)

## How to compare A/B

Developer debug console → **Interaction A/B** control (A = current behavior, default; B = fixed behavior). Persists in localStorage via `@wbr/shared/interaction-variant`; URL override `?interaction=B`. Switching remounts the current ritual, keeping saved progress.

## Counts (212 findings; shared findings are counted once per shard, so some overlap across shards)

| category | critical | high | medium | low | total |
|---|---:|---:|---:|---:|---:|
| touch-tolerance | 0 | 8 | 22 | 1 | 31 |
| hint | 0 | 6 | 23 | 16 | 45 |
| recognition | 0 | 6 | 55 | 2 | 63 |
| success | 0 | 10 | 16 | 0 | 26 |
| logic | 9 | 3 | 32 | 2 | 46 |
| other | 0 | 0 | 0 | 1 | 1 |
| **total** | 9 | 33 | 148 | 22 | 212 |

## All findings (sorted by severity)

| shard | ritual | category | severity | summary | proposed fix |
|---|---|---|---|---|---|
| 1 | (shared) | logic | critical | S1 · A held contact can stall automatic completion at 2 | Allow automatic completion while busy or retry until acknowledged. |
| 1 | (shared) | logic | critical | S2 · An outside release can leave the drag owner stuck | Cancel both drag owners on an uncaptured outside release. |
| 2 | (shared) | logic | critical | S1 · Finish disables itself mid-press | Track object ownership separately from page contacts. Keep a sole control press enabled, retain the click guard and block multi-touch or a finger still down after placement. Test with a frame between down and up. |
| 2 | (shared) | logic | critical | S2 · A held contact can stall the automatic ending until remount | Let the timer invoke a dedicated completion path that ignores pointer occupancy while retaining active, step and re-entry checks. Alternatively keep the timer pending until the scene accepts completion. Test holding both a final placement and a new touch past expiry. |
| 3 | (shared) | logic | critical | S1 · A held pointer can consume the only completion callback | Give the timer its own idempotent completion path independent of pointer ownership. Retain the input lock for user actions. Assert one checkpoint 3 with a hold across expiry, with a page press, and after pause and resume. |
| 2 | mizuhiki | logic | critical | A missed end during suspension blocks every fresh touch | Use the blur cleanup on deactivation, ignore new window downs while inactive and discard stale IDs on resume. Test missing end events with distinct IDs. |
| 3 | scottish-first-footing | logic | critical | An edge drop puts the coal beyond touch and disables assistance | Restore the last collision-free pose with the grip at least 12 px inside the canvas on a bad drop. Make assist recover that pose before routing to the hearth. |
| 3 | slavic-wreath | logic | critical | An outside release can block weaving and its button | Capture the weave pointer and add a window-level end fallback that cancels an outside release. Clear the ID before calling any step logic. |
| 3 | theravada-water | logic | critical | Releasing off the layer can block the final offering and its button | Use createObjectPointer for the final tap or capture on down and cancel on a matching window end outside the layer. |
| 2 | bai-indigo-cloth | success | high | Pickup jitter can start the rinse | Require at least 10 px deliberate motion and cap the water margin at 25% of projected start-to-water distance, retaining depth checks. |
| 3 | barcelos-clay-rooster | success | high | A 6 px brush move paints the rooster | Test the paint patch and adjacent breast geometry only. Require at least 12 px of travel and project the tip offset into the guide. |
| 3 | brat-bride-cloth | hint | high | The single right arrow conceals an area-coverage task | Show a horizontal two-way sweep and highlight the next uncovered strip. Publish a live percentage normalized to the 82% threshold. |
| 2 | celtic-folk-spring | logic | high | An uncaptured rim press can block the bow | Capture the bank press and cancel its owner on outside window up or cancel. Test mouse and touch with capture disabled. |
| 2 | chinese-steelyard | hint | high | The ring starts on its own destination | Initially show an upward waypoint 28 px away with a lift-and-return label. Switch to the home marker once departure is recorded. |
| 1 | chinese-suanpan | touch-tolerance | high | A bead misses just 4 px from its marker | Add a rod-aware 20–22 px grab margin. |
| 2 | clootie-well-rag | touch-tolerance | high | The branch demands pinpoint alignment on a short canvas | Give the projected branch contact a minimum 16 px radius. Retain the larger geometry hit when available and keep the handle as the tested point. |
| 1 | croatian-licitar-heart | success | high | A stationary tap applies icing | Require 8 px travel and proximity to the icing point. |
| 3 | daruma-eye-painting | recognition | high | A swipe from the doll can paint the eye without the brush | Distinguish brush, eye tap and acknowledgment at down. Require matching start and end hits plus less than 12 px maximum travel for taps. |
| 2 | diya-oil-lamp | success | high | The lamp can complete a visible circle without earning it | Use the same point for progress and display. Snap to the ring inside a visible radial band, show off-track feedback outside it and explicitly mark the return gate after full coverage. |
| 1 | faroese-wool-knit | touch-tolerance | high | The needle requires an exact ray hit | Add a 22 px needle grip halo. |
| 1 | italian-ex-voto | success | high | A 6 px nudge can finish the window trace | Sample the offset tip and require 60% of the route. |
| 2 | japanese-hamaya | touch-tolerance | high | The pickup marker can point at a missed hit | Allow an authored pickup anchor on a visible part of this object. Validate its projection against the actual hit test at all three sizes. |
| 3 | japanese-kendama | touch-tolerance | high | The handle requires a direct mesh hit | Use createTouchTarget with a 22 px margin on the handle and retain nearer ball or cup occlusion. |
| 3 | japanese-koinobori | recognition | high | Another downward pull also hooks the weight | Require rightward dominance on the final hook and limit perpendicular error to 12 px for this short rail. |
| 1 | korean-bojagi-wrap | success | high | Off-center pickup preloads the final knot | Preserve grip offset and set an outward movement floor. |
| 3 | mexican-metate | recognition | high | Following the moving stone fails the vertical test | Derive the first two axes and arrows from the projected endpoints, keeping the clean vertical swipe as an alternative. |
| 3 | mexican-tortilla-press | touch-tolerance | high | The lid knob is difficult to acquire from its marker | Give the knob and grip a 22 px visible-geometry margin, preserving direct grabs on their assemblies. |
| 3 | mezuzah-doorpost | recognition | high | The alignment motion points much more up than right | Project the case path for the second arrow and accept either that vector or the original rightward swipe. |
| 1 | navruz-sumalak | success | high | A 6 px move can place the bowl | Require 10 px travel and bound the center distance. |
| 1 | ndebele-painted-house | success | high | The panel can install with zero travel | Require 8 px travel and a span-limited snap radius. |
| 3 | pucara-rooftop-bulls | logic | high | A parked platform can disable both the marker and helper | Have the helper call placement.capture(2) directly. Clamp the retained anchor inside a 12 px inset. |
| 2 | russian-matryoshka | hint | high | The first lift label contradicts the arrow | Label the operations as setting the shell aside and aligning the seam. Let the projected arrow indicate the current direction. |
| 3 | scottish-first-footing | hint | high | The straight guide leads into an obstacle | Point first to the reachable doorway nodes, then switch to the hearth after entered. Flash the blocking edge on collision. |
| 1 | shichigosan-chitose-ame | hint | high | The cue says to lower a bag whose target is higher | Describe the handoff and follow the projected direction. |
| 1 | shinto-torii | recognition | high | One static orientation sample completes the bow | Require 12° rise and fresh readings during the hold. |
| 1 | shrine-suzu-bell | hint | high | The rope target is short of the required pull | Derive required pull from the projected marker gap. |
| 2 | slovak-wire-bird | success | high | An 8 px nudge can place the bird | Use a dedicated perch contact, cap its radius at 20 px and require at least 12 px of approach before consuming the touch. |
| 2 | tamagushi-offering | success | high | Final placement can complete on 3 px of drift | Frame or offset the pickup so the last gesture spans at least 28 px with a 12 px destination radius. Reject drift below 8 px. |
| 3 | thai-songkran-elders | logic | high | The gap between two fingers can complete the pour | Allow pairing only during carry. On a second contact during pouring, cancel the stroke and wait for both fingers to lift. |
| 3 | tibetan-water-bowls | touch-tolerance | high | Each pour starts almost on top of its destination | Use a directed tilt stroke of 16–24 px with 12 px cross tolerance, or separate the projected ready and tilted positions by at least 28 px. |
| 1 | weifang-paper-kite | touch-tolerance | high | The marked reel needs a pull below the small canvas | Reserve 60 px below the reel or scale the pull. |
| 3 | yeondeunghoe | recognition | high | A downward pull launches the lantern | Use a signed upward threshold of 40 CSS px with at most 24 px lateral drift, and retain the separate tap path. |
| 1 | (shared) | logic | medium | S3 · The drag handle accepts overlapping contacts | Enforce primary-only starts and cancel overlapping drags. |
| 1 | (shared) | recognition | medium | S4 · An initial reversal blocks a corrected drag | Rebase after 8 px of forward recovery and retain net distance. |
| 1 | (shared) | recognition | medium | S5 · Full extension disregards the sampled path | Check the final 24 px of recovery for axis alignment. |
| 1 | (shared) | success | medium | S6 · A missed carry can leave its cue offscreen | Keep a reachable grip 16 px inside the canvas. |
| 1 | (shared) | recognition | medium | S7 · A pickup tap also accepts a full swipe | Limit pickup to 10 px maximum drift. |
| 1 | (shared) | logic | medium | S8 · Second finger closes the entire close-up | Cancel the orbit gesture and retain the close-up. |
| 1 | (shared) | logic | medium | S9 · Two touches can complete a single-finger stroke | Gate pairing by step and require a fresh single-finger stroke. |
| 2 | (shared) | recognition | medium | S3 · A longer drag bypasses path validation | Restart the measurement when the finger returns within 8 px of origin. Apply the same lateral guard to both branches, using the most recent deliberate stroke and allowing straight overtravel. |
| 2 | (shared) | success | medium | S4 · Crossing a snap target depends on event spacing | Test the swept segment between valid projected contacts. Recheck bounds and both depth tests at the closest point. Clear history on rebase, cancellation or invalid samples. |
| 2 | (shared) | hint | medium | S5 · Two-finger help omits where both touches must start | Say to put both fingers on the item. Consider allowing a second contact within 32 CSS px of its silhouette while the first owns it. Keep off-stage and third-contact cancellation. |
| 2 | (shared) | recognition | medium | S7 · A swipe delivered only on release disappears | Sample any changed, finite owner endpoint once on up, even with zero moves. Share a tap slop with the scene and never synthesize movement on cancel. |
| 2 | (shared) | logic | medium | S8 · Failed capture can leave a gesture owned after outside release | Guard capture and cancel the matching owner on window up or cancel outside the layer. Clear both scene and helper state on blur and deactivation. Unregister fallbacks on disposal. |
| 2 | (shared) | logic | medium | S10 · A resize can reset a held object without releasing it | Skip unchanged dimensions. For a real resize, save the held transform and rebase the plane and offset after refitting, or explicitly cancel and restore before sampling poses. |
| 2 | (shared) | hint | medium | S11 · Localization freezes the primary charm marker | Forward priority and compact through live getters or preserve the original property descriptors. Test switching the full guide as selection changes. |
| 2 | (shared) | logic | medium | S12 · Three completed strokes resume with Finish hidden | Save a cycle-completed flag and the next phase with the checkpoint. Restore Finish when the flag is present and keep the current fallback for older saves. |
| 2 | (shared) | success | medium | S13 · A captured release far outside the stage advances a directional step | Use a consistent boundary rule on move and release. For example allow 16 px of edge slop for deliberate overtravel, then clear readiness and cancel farther outside. Keep the in-stage final sample. |
| 3 | (shared) | recognition | medium | S2 · A 25 px wrong-way start prevents a corrected stroke from counting | Rearm after crossing the origin and traveling 8 px in the intended direction. Measure the new stroke from the crossing and use the same 0.000001 px epsilon at the reversal boundary. |
| 3 | (shared) | recognition | medium | S3 · The 60 px shortcut accepts large sideways excursions | Keep overtravel legal but require the final 24 px to stay in the direction cone or wait for 80 ms of stable alignment after large lateral excursions. |
| 3 | (shared) | recognition | medium | S4 · A fast placement can cross the target between events | For auto-placement, check the closest point on the in-bounds segment as in path-sweep.ts. Limit overshoot to 40 px, interpolate the carried pose there and rerun departure and occlusion checks before accepting. |
| 3 | (shared) | logic | medium | S5 · A 1 px lift wobble switches inspection back to placement | After rebasing, keep inspection mode until the remaining finger moves at least 6 CSS px. Treat smaller end deltas as inspection release. |
| 3 | (shared) | touch-tolerance | medium | S6 · Legacy drag and tilt assume capture always succeeds | Use a single owner per gesture, guard the optional method and cancel that owner on window up or cancel outside the layer. Clear tracking on failure. |
| 3 | (shared) | recognition | medium | S7 · A vertical stroke delivered only on release is lost | Process a finite changed release Y even without a move, once for the owner. Preserve cancellation and hold checks. |
| 3 | (shared) | recognition | medium | S8 · A long drag can open the close-up as a tap | Track maximum excursion in ready and require a release within 12 px of the initial contact, or explicitly label drag-to-inspect. |
| 3 | (shared) | hint | medium | S10 · The visible helper label conceals what tapping will do | Show a localized short verb such as “Place for me” alongside the helper label. Preserve the 44 px minimum and existing accessible name. |
| 3 | aland-votive-ship | touch-tolerance | medium | A permitted mast grip can miss the marked socket | Show a landing dot on the carried lower anchor and offset the finger guide by the pickup delta. Keep anchor-based acceptance. |
| 3 | amazigh-woven-rug | success | medium | A 4 px adjustment can count as weaving | Require 10 px of intentional movement and bound the first drop radius by 42% of the projected span. |
| 2 | andalusian-ceramic-tile | success | medium | The stand captures the panel well before the seat marker | Keep the forgiving frame pickup. Require the grip to be within 22 px of a marked seat contact before automatic handoff. |
| 3 | balinese-canang-sari | logic | medium | A second finger freezes translation without providing rotation | Opt out of pairing on the flower and explicitly cancel until both lift. For the tray, implement yaw inspection or continue tracking only the original finger. |
| 3 | blang-tea | touch-tolerance | medium | Off-center handle grabs miss the indicated pour | Include the actual pickup offset in projectedGuide and mark the spout while it approaches the cup. |
| 3 | brat-bride-cloth | recognition | medium | A fast stroke past the hem can paint nothing | Clip each segment to the cloth rectangle before clearing the previous point. Still roll back canceled or outside-canvas releases. |
| 2 | catalan-festival-giant | success | medium | The platform accepts a partial carry | Check the lift point against a marked seat within 20–22 px of the peg center and keep the existing occlusion check. |
| 2 | celtic-folk-spring | logic | medium | A held rim tap can also place the token | Associate the tap with its down phase, invalidate it in goDrag and dispatch a bank release only to goDrag. Cancel on a second contact. |
| 2 | celtic-folk-spring | touch-tolerance | medium | Token pickup shrinks with its projected mesh | Use a shared token predicate with up to 20 px visible-geometry tolerance for touch claiming, scene down and drag start. |
| 1 | chinese-diabolo | hint | medium | No indication that a partial pull is enough | Show readiness at 40 px on the active stick. |
| 1 | chinese-fu-paper | touch-tolerance | medium | Short legacy seating span shrinks the paper target | Base the 22 px cap on the displayed carry span. |
| 1 | chinese-longevity-lock | touch-tolerance | medium | Short legacy seating span shrinks the board target | Base the 22 px cap on the displayed carry span. |
| 1 | chinese-rattle-drum | logic | medium | Restoring progress changes the next drum stroke | Save the next drum stroke separately from eligibility. |
| 1 | chinese-rattle-drum | logic | medium | Full drum strokes delay the next beat | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| 3 | chinese-ruyi-scepter | logic | medium | Empty-space presses raise the scepter | Set a held flag only after placement.begin succeeds. Clear it on release, inspection end, automatic placement and cancel. |
| 3 | chinese-shadow-puppet | recognition | medium | Maximum displacement substitutes for stroke length | Sum consecutive segment lengths for drags. Keep maximum displacement for tap slop. |
| 2 | chinese-steelyard | recognition | medium | The rail ignores sideways deviation and bounds | Require an in-canvas sample and limit perpendicular error to 24 px before committing the rail. |
| 1 | chinese-suanpan | recognition | medium | Beads slide on predominantly sideways strokes | Require an axial start and allow 12 px lateral drift. |
| 3 | chinese-tangram | touch-tolerance | medium | Small pieces get no pickup margin | Add an occlusion-aware 16–22 px margin around the active piece, retaining exact visible-piece hits first. |
| 1 | chinese-woodblock-print | recognition | medium | Fast rubbing loses the first on-paper segment | Integrate clipped segments at ≤4 px spacing. |
| 3 | crane | recognition | medium | A long excursion can count as a fold tap | Track maximum distance since down, canceling the fold tap at 12 px while keeping lift behavior unchanged. |
| 3 | crane | logic | medium | Leaving mid-fold loses up to three completed folds | Save the settled form index from 0 through 3 as scene substate and restore that form with foldK at 1. Keep checkpoint 1 for the finished crane. |
| 3 | czech-pilgrim-journal | recognition | medium | A fully open cover can spring shut | Drive a ready signal from the actual cover test, or accept at 95% turn with up to 32 px vertical drift. |
| 2 | czech-wooden-ratchet | touch-tolerance | medium | Frame pickup has no margin | Try the current direct hit first, then use the occlusion-aware touch target with an 18 px margin around the grip. |
| 2 | dalarna-wooden-horse | touch-tolerance | medium | Both landing zones lose vertical tolerance | Add 14–16 px of vertical tolerance around visible saddle and plinth contacts. Ignore the held object while preserving foreground occlusion. |
| 3 | daruma-eye-painting | success | medium | The doll seats on tap-sized motion | Separate the projected held and seated poses by at least 24 px and require 12 px of downward intent. |
| 2 | diya-oil-lamp | recognition | medium | A wick sweep can lose every visited wick | Intersect each segment with the projected 22 px wick hit regions and preview visited wicks. Accept the visited set on an in-stage release and discard on cancel. |
| 1 | ema-votive-plaque | logic | medium | Hanging can start during the flip | Enable the next action when the flip completes. |
| 1 | ema-votive-plaque | touch-tolerance | medium | Light flip requires 98 px on a 700 px stage | Cap the flip at 64 px and match the preview. |
| 1 | english-hearth-bellows | logic | medium | Bellows pause at the end of a full stroke | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| 2 | estonian-village-swing | touch-tolerance | medium | Front plank is unforgiving on short canvases | Add a 16–22 px visible-geometry fallback around the active plank. |
| 1 | faroese-wool-knit | recognition | medium | Needle path budget uses only peak displacement | Sum move lengths for the needle path budget. |
| 2 | finnish-kantele | logic | medium | Two plucks resume as one | Persist the accepted count and next string as an optional variant alongside the legacy checkpoint. Restore 2 of 3 when specified. |
| 2 | floating-lantern-loy-krathong | touch-tolerance | medium | Flower pickup is much easier than seating | Accept the projected flower contact within a minimum 16 px radius of the seat while checking the same bounds on move and release. |
| 1 | french-coffee-mill | recognition | medium | Drawer accepts a mostly lateral swipe | Require an axial start and allow 20 px lateral drift. |
| 2 | furin-wind-chime | recognition | medium | A downward stroke rings an upward-only cue | Keep bell taps. For the ribbon require at least 30 px upward with lateral drift at most 24 px, or explicitly cue both directions. |
| 1 | german-nutcracker | hint | medium | Lever release threshold is invisible | Signal readiness at 40 px on both lever strokes. |
| 1 | german-nutcracker | logic | medium | A fully raised or lowered lever still blocks input | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| 1 | ghanaian-oware | logic | medium | The next seed group waits after the seeds have arrived | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| 1 | greek-vasilopita | logic | medium | Coin inspection silently takes over a carry | Disable pairing for the coin and wait for both lifts. |
| 2 | hongsheng-red-string | recognition | medium | An off-center grab jumps the cord tip | Store tip minus plane intersection on down. Apply it consistently to the displayed tip, path samples and end check, retaining finger bounds and occlusion tests. |
| 2 | indian-charkha | hint | medium | No signal at the release threshold | Call updateDirectionalDragHint with the exact release predicate on each move. Clear it on reset and advancement. |
| 1 | indonesian-angklung | touch-tolerance | medium | The marked crossbar has little vertical tolerance | Add a 20 px margin along the bamboo. |
| 1 | indonesian-angklung | recognition | medium | Small reversals repeatedly erase a shake | Require 4 px of reversal before resetting a beat. |
| 3 | irish-bodhran | logic | medium | Resuming loses the second beat or changes the next end | Persist the capped count and next end as a compatible substate. Restore both before setting the dots and enabling Finish. |
| 3 | irish-bodhran | hint | medium | The first tip moves against the swipe arrow | Keep the swipe guide at its starting point while the tip pivots, with a 40 px downward track and a separate impact marker. |
| 2 | japanese-daruma-otoshi | hint | medium | The alignment hint names the wrong contact | Name the marked grip in the hint or use the head as the contact anchor and keep the handle for pickup. |
| 3 | japanese-kendama | hint | medium | A fully previewed catch still locks input for 850 ms | Show readiness from the 40 px predicate and scale the remaining animation by 1 − amount, with a 100 ms minimum. |
| 2 | japanese-shishi-odoshi | recognition | medium | Both downward strokes accept the same grip | Split the tube at its local midpoint for picking. Prefer the indicated half with 18 px tolerance and reject a direct hit on the opposite tip. |
| 1 | japanese-wagasa | recognition | medium | A sideways swipe can operate the runner | Lock to the rail after 8 px of axial-dominant movement. |
| 3 | kagami-biraki-sake | touch-tolerance | medium | The first lift has a narrow acceptance circle | For this short lift allow a 12 px radius once travel toward the goal exceeds half the span. Reject taps. |
| 2 | korean-sotdae | hint | medium | Downward instruction leads away from the target | Use direction-neutral copy to move the pole to the marker, or derive the direction from the current projection after each regrab. |
| 2 | korean-yutnori | hint | medium | The throw result loses its explanation during the move | Set the notice flag during the move phase too, or add a short face-count and distance line to the token placard. |
| 3 | lanna-sand-pagoda | touch-tolerance | medium | An in-bounds release can hide the pole marker | Keep the pole anchor 12 px inside the canvas on free release, or return to the last visible pose. |
| 3 | lantern | hint | medium | The first 1.6 seconds advertise a missing writing option | When deferWishWriting is true show just the hanging instruction. Enable the drag guide when the plaque becomes interactive. |
| 3 | lantern | recognition | medium | A drag back to the lantern lights it as a tap | Track peak displacement while lighting and discard the tap once it reaches 12 px. |
| 1 | lao-baci-wrist | recognition | medium | Thread moves much farther than the finger | Limit projected grip travel to 1.25× finger travel. |
| 2 | malawi-sansi | recognition | medium | Short plucks fall between tap and drag | Treat 9–39 px predominantly downward releases as light plucks with scaled force. Use peak tap drift instead of total jitter distance. |
| 3 | mexican-metate | touch-tolerance | medium | The marker sits close to the exact pickup edge | Move the anchor toward the visible middle of the stone and allow a 16 px visible-edge margin. |
| 3 | mexican-molinillo | recognition | medium | A mostly horizontal swipe immerses the whisk | Require downward dominance and cap lateral drift at the larger of 22 px or half the downward travel before committing. |
| 2 | milagros | logic | medium | An aborted tap changes the saved choice | Preview the candidate on down, track peak drift and commit the variant only on a matching single-pointer up within 9 px on that charm. Restore the previous selection on cancellation. |
| 2 | minangkabau-spinning-top | success | medium | The pull can fit inside the next step’s tap slop | Require at least 14 px toward the anchor and restrict its catch radius to 40% of the projected span, capped at 22 px. |
| 2 | mizuhiki | logic | medium | Outside release can strand the cord preview | On outside window up, reset the matching drag and release capture. Preserve the layer’s final-sample logic for inside releases. |
| 2 | mizuhiki | hint | medium | At 100% the guide can request a nonexistent next point | When progress is 1 but the endpoint fails, highlight the last gold point and explicitly ask for a return there before release. |
| 2 | mochigase-nagashibina | touch-tolerance | medium | Placement loses the pickup margin | Use the same occlusion-aware 22 px fallback on the tray for first and second contacts. |
| 1 | mongolian-felt-ger | hint | medium | All three labels promise release before fixing | Describe automatic placement in all three cues. |
| 1 | mongolian-ovoo | logic | medium | Each loop blocks further input for six seconds | Show circuit progress and allow an early settle after 1 s. |
| 1 | navruz-sumalak | recognition | medium | Grabbing the handle jumps the spoon head | Preserve the spoon offset throughout the stir. |
| 3 | niue-shell-necklace | recognition | medium | A mostly horizontal pull satisfies the upward instruction | Align the label with the up-right rail. Reject cross-track movement over max(12 px, 20% of the distance along the rail) and draw the rail while held. |
| 1 | omamori-cycle | recognition | medium | An out-and-back drag selects a pouch | Use peak drift under 12 px for selection. |
| 1 | omikuji | recognition | medium | Stick extraction accepts a mostly sideways pull | Require upward intent and cap lateral drift at 20 px. |
| 2 | paper-pinwheel | success | medium | A tiny handle displacement can end play | Separate handle poses by at least 24 projected px or require a deliberate 12 px excursion and release to return on compact canvases. |
| 2 | paper-pinwheel | recognition | medium | Jitter counts as a spin and affects momentum | Arm after 8 px peak horizontal excursion. Estimate velocity from timestamped samples over the last 60–80 ms and preserve the idle decay. |
| 1 | persian-esfand | touch-tolerance | medium | Cloth stroke uses virtually all the lower margin | Reserve 60 px under the cloth or adapt the threshold. |
| 2 | peruvian-engraved-gourd | hint | medium | The release threshold has no visible signal | Evaluate the same 40/75 px rule on move and call updateDirectionalDragHint. Clear ready on reset, transition or pause. |
| 3 | phuang-malai | hint | medium | Four cluster drops share one unchanged step indicator | Show “Cluster 1 of 4” through “Cluster 4 of 4” on the active guide and confirm each insertion. |
| 3 | phuang-malai | logic | medium | Leaving during stringing loses up to three accepted clusters | Store the 0–3 partial count as compatible scene substate and rebuild those seated clusters on resume. |
| 1 | polish-blessing-basket | success | medium | Bread snaps well before the displayed lining marker | Match the lining marker to the actual drop zone. |
| 1 | polish-paper-cut | hint | medium | The moving paper gives no release threshold | Show readiness at valid 42 px and 48 px strokes. |
| 3 | puerto-rican-guiro | recognition | medium | The repeat reverses under a still-descending finger | Map the held drag to the first half only. Animate the return over about 300 ms after a valid release. |
| 3 | purepecha-copper-bowl | success | medium | A 4 px nudge can complete the wipe | Require 12 px toward the shell and show the pad contact point before starting the wipe animation. |
| 2 | romanian-martisor | recognition | medium | One pixel of drift suppresses a flick | Keep a 6 px radial tap slop from down. Begin turning only after crossing it and apply the accumulated delta once. |
| 2 | rosh-hashanah-apple-honey | success | medium | Honey reacts to a missed dip | Test the apple’s lower contact in dish-local coordinates against the liquid footprint before disturbing it. Share the dip flag with settlement. |
| 3 | setsubun-mamemaki | recognition | medium | A mostly downward pull opens the sliding door | Require a right-dominant stroke and limit cross-track error to max(22 px, half the along-track displacement). |
| 1 | shinto-torii | recognition | medium | Sideways swipes can walk or bow | Require a vertical majority above 40 px. |
| 1 | shinto-torii | logic | medium | A single contact can cross the approach and bow steps | Bind each contact to one step and guard the helper. |
| 1 | shrine-suzu-bell | recognition | medium | A long out-and-back drag counts as a tap | Check peak displacement for rope and bell taps. |
| 2 | sicilian-painted-cart | success | medium | The mat takes over far from the marked destination | Mark the full valid footprint if edge contact is intended, or require the projected grip within 22 px of the shown parking point. |
| 3 | slavic-wreath | recognition | medium | Returning to the ring after a drag counts as weaving | Remember peak excursion and reject a tap once movement reaches 12 px. |
| 3 | slavic-wreath | logic | medium | Weaving can start with a second finger still down | Use the single-pointer controller for weaving and block the tap until all contacts lift after a second down. |
| 3 | sorbian-painted-egg | success | medium | A short brush move paints well before the marker | Make the intended patch the receiver with an 18 px allowance, and guide the grip to the position that aligns the tip. |
| 1 | spanish-castanets | recognition | medium | Light presses fall between tap and squeeze | Bridge the tap-to-press gap on the same shell. |
| 1 | spanish-castanets | logic | medium | Overlapping alternating taps cancel both beats | Give each shell its own owner in free play. |
| 3 | sri-lankan-bodhi-puja | recognition | medium | Water feedback depends on event spacing | Accumulate subthreshold movement until 0.005 and cap the impulse per frame, or use filtered velocity over 50 ms. |
| 3 | st-brigids-cross | hint | medium | The first three folds leave the same cue and dots | Show the current bundle number out of four on the placard and briefly mark each completed fold. |
| 3 | st-brigids-cross | logic | medium | Partial weaving disappears on resume | Persist woven separately through the existing variant mechanism, keeping the three public checkpoints stable. |
| 3 | sternsinger-house-blessing | hint | medium | Writing stops tracking well before the end of the line | Map travel to projected line length up to 85% and scale the remaining duration to the unwritten portion. Keep the short swipe shortcut. |
| 1 | tanzaku-tanabata | logic | medium | Cancelled pickup persists as a completed tap | Commit on tap-up or after 8 px of carry. |
| 3 | theravada-water | recognition | medium | A mostly horizontal swipe pours the pitcher | Keep the two vertical directions, require 40 px along Y and limit horizontal displacement to max(20 px, half the vertical distance). |
| 3 | theravada-water | recognition | medium | A returning drag completes the final tap | Track peak displacement throughout the offering and invalidate the tap at 12 px. |
| 3 | theravada-water | logic | medium | Two contacts can submit the final offering | Cancel the pending offering when another contact arrives and rearm only after both contacts end. |
| 3 | tibetan-khata-greeting | hint | medium | The last “short right drag” is actually a destination test | Use the same “move to the hands” instruction as the destination cue. Evaluate placement.ready after clamping so the visible pose is authoritative. |
| 2 | tibetan-prayer-flags | logic | medium | A tap withdraws the loop without carrying it | Defer withdrawal until 5 px of movement or restore the pre-grab loop and support on a tap. Preserve already parked positions. |
| 2 | tibetan-wheel | recognition | medium | The same push fails on a wide stage | Normalize the initial push to the projected drum width with a 24–40 px start threshold. Decouple activation distance from subsequent momentum decay. |
| 2 | tibetan-wheel | recognition | medium | An out-and-back drag earns a tap bonus | Track peak displacement and whether spin or a second contact occurred. Permit the tap boost only for an unambiguous single tap with peak drift under 10 px. |
| 2 | turkish-ebru-paper | recognition | medium | A zigzag is charged only its maximum displacement | Sum distances between consecutive samples including the final endpoint. Keep peak displacement separate for tap detection. |
| 1 | turkish-nazar-bead | recognition | medium | One pixel of jitter suppresses a flick | Give the hanging-bead tap 6 px of slop. |
| 1 | uchide-wishing-mallet | recognition | medium | The first 6 px can lock out a return | Use 12 px of dominant displacement before locking mode. |
| 2 | udo-undama | recognition | medium | A level right swipe counts as an upward throw | Keep the diagonal allowance but require at least 12 px net upward movement, using the same test in readiness and release. |
| 1 | ukrainian-didukh | hint | medium | The downward stroke previews only sideways transport | Show a floor target and downward preview. |
| 1 | uzbek-clay-bowl | hint | medium | A rotation icon invites a curved gesture | Show a horizontal arrow and valid release feedback. |
| 1 | valencian-folding-fan | recognition | medium | Following the opening rib fails the horizontal test | Recognize the tip arc or anchor a stationary guide. |
| 1 | valencian-folding-fan | logic | medium | Full fan strokes add a stationary delay | Scale the 850 ms settle by remaining travel with a 100 ms floor. |
| 1 | venetian-glass-bead | recognition | medium | Bead transfers far from the cord | Lock within 30° and allow 22 px of rail drift. |
| 2 | vietnamese-bamboo-dragonfly | touch-tolerance | medium | The wing loses the head’s touch margin | Use the nearest visible wing or body hit within 18 px and retain its world contact for the grab plane. |
| 2 | vietnamese-bamboo-dragonfly | success | medium | A captured release beyond the stage still records play | Check insideCanvas before the final balance update and restore the pre-grab state on an outside release. |
| 3 | vietnamese-five-fruit-tray | touch-tolerance | medium | The first fruit has little pickup space below its marker | Separate the preparation positions until the projected centers are at least 44 px apart, or lift the first cue onto an unobstructed patch. |
| 3 | votive-candle-catholic | recognition | medium | A returning swipe lights the wick as a tap | Track peak travel for wick taps and reject at 12 px. Retain the existing 22 px pickup tolerance. |
| 1 | weifang-paper-kite | recognition | medium | Maximum displacement stands in for total path length | Sum move lengths for the reel path budget. |
| 1 | weifang-paper-kite | touch-tolerance | medium | The marked reel has little vertical pickup tolerance | Add a 20–22 px grip allowance on the reel. |
| 2 | welsh-drop-spindle | touch-tolerance | medium | The whorl cue has uneven pickup tolerance | Keep the direct hit and add an 18 px occlusion-aware margin around the whorl. |
| 1 | welsh-love-spoon | success | medium | A 6 px nudge finishes the cloth gesture | Require 10 px travel plus proximity to the bowl marker. |
| 3 | yeondeunghoe | recognition | medium | A horizontal round trip launches the lantern as a tap | Record maximum distance while held and disallow the tap path once it reaches 12 px. Keep the upward stroke available. |
| 2 | zeniarai-coin-washing | hint | medium | The coin label marks the handle’s position | Label the target as a handle alignment mark and show a ghost of the tilted ladle, or use the cup lip as the contact above the coin. |
| 1 | (shared) | hint | low | S10 · Readiness text is copied to unrelated actions | Scope live feedback to the held source. |
| 1 | (shared) | hint | low | S11 · Release feedback disappears in the same move | Cache readiness and show a pre-snap highlight. |
| 2 | (shared) | recognition | low | S6 · A long drag also triggers tap-to-inspect | Track peak displacement in ready and cap tap pickup at 10 px, or explicitly show that dragging the item also opens inspection. |
| 2 | (shared) | hint | low | S9 · The release prompt clears before it can be painted | Compute the hit once per move and show a brief arrival confirmation on automatic commit. Reserve the release prompt for drops that wait for up. |
| 3 | (shared) | hint | low | S9 · Auto-placement clears the release prompt before it can appear | Compute readiness once. For automatic placement, pulse the destination on acceptance for 150 ms and reserve the release prompt for actual release gates. |
| 3 | balinese-canang-sari | hint | low | Canceling the tray restores an obsolete lift hint | Restore placementHint() on cancellation as well as on sync. |
| 3 | bonfim-ribbon | hint | low | The alternating pull direction is only in the small arrow during normal play | Add “pull left” to the second label and “pull right” to the first and third. |
| 3 | breton-banner | touch-tolerance | low | The staff grip has an asymmetric pickup margin | Move the staff marker onto a clear portion of the wrapping and retest all four 16 px offsets without bypassing the cloth. |
| 1 | bulgarian-survakane | hint | low | Cancel restores the obsolete lift instruction | Restore the mapped back-placement hint on cancel. |
| 2 | celtic-folk-spring | hint | low | Gyro hold feedback can outlive the hold | Expose hold cancellation and elapsed time. Show an 800 ms progress cue while armed and restore the rim prompt on reset. |
| 1 | chinese-woodblock-print | recognition | low | Mostly sideways motion peels the print | Cap lateral drift at max(22 px, 60% of lift). |
| 2 | chinowa-kuguri | hint | low | Five-second passes lack a time cue | Show passive pass progress during each 5 s move and reveal the next arrow immediately on settlement. |
| 3 | crane | hint | low | The fold guide omits the four-tap count | Label the cue “Fold 1 of 4” through “Fold 4 of 4” and update the count as each animation settles. |
| 3 | czech-bead-star | logic | low | The configured rotation stage has no interactive interval | Keep the automatic glow and remove the unreachable rotate and tap bindings, or give rotation its own active step before the timer. |
| 1 | faroese-wool-knit | hint | low | The needle arrow and swipe axis differ | Draw and recognize the same normalized axis. |
| 3 | fgs-buddha-bathing | other | low | Touch placement skips the scoop ripple | Trigger the scoop ripple once when the held ladle leaves its start by 8 px. Keep the existing helper timing and reduced-motion guard. |
| 3 | finnish-virpominen | hint | low | The wave previews only a small part of the motion | Drive the visible wave through roughly 50% while held, then play its return on release. Keep the existing ready prompt. |
| 2 | floating-lantern-loy-krathong | logic | low | Settlement keeps notifying after a synchronous host exit | Recheck disposed and host activity after progress and again after feedback. Keep the terminal step latched to prevent duplicate completion. |
| 2 | furin-wind-chime | hint | low | The hook changes color but the release text is clipped | Set the ready flag for valid alignment and clear it on departure, reset and hang. Keep the color change. |
| 2 | german-jumping-jack | hint | low | Repeat strokes restore the wrong instruction | Use the same phase-based fallback and finish reminder in both move feedback and sync. |
| 1 | greek-new-year-pomegranate | hint | low | The first instruction describes two destinations | Use one threshold destination in the live hint. |
| 2 | kameido-usokae | hint | low | Cancel restores a superseded pickup step | Restore placementHint() with setPlacementHint and the current inspection state on cancel. |
