# Shared interaction fixes for B

The [merged audit](README.md) counts 34 shared entries across the three shards. **33 fixed, 1 skipped**, including fixes for all five critical entries. The tables keep repeated findings under each shard's original ID. All distances are CSS pixels.

The switch is `isInteractionB()` from `@wbr/shared/interaction-variant`. A remains the default. File names below refer to `packages/scenes/src/` unless prefixed by `gestures/` or `scene-runtime/`, which refer to the corresponding package's `src/` directory.

These are product input, lifecycle and presentation changes. The objects, depicted actions, sequence, cultural claims, source bindings, technical IDs and save formats are unchanged. See the [existing provenance review](../research/2026-10-19-scene-culture-audit.md). The two-finger instruction and action labels reuse existing translations.

## [Shard 1](shard-1.md)

| ID | Finding | Status | B behavior | Files |
| --- | --- | --- | --- | --- |
| S1 | Held contact stalls automatic completion at 2 | Fixed | Only the synchronous ending callback on the same hit layer bypasses pointer occupancy. Its terminal flag, active-time clock, editing and scene guards stay in effect. | quiet-ending.ts, pointer-guards.ts, object-pointer.ts, free-placement-pointer.ts |
| S2 | Outside release leaves the drag owner stuck | Fixed | Guard capture and send a matching cancellation to the local pickup listener and drag owner on outside up or cancel. | gestures/drag.ts, gestures/pointer-ownership.ts |
| S3 | Overlapping contacts start or complete a drag | Fixed | Filter secondary and nonprimary starts before pickup, cancel overlap and require the contacts to end. | gestures/drag.ts, gestures/pointer-ownership.ts |
| S4 | Initial reversal blocks a corrected drag | Fixed | Discount the retraced part of a reverse start after forward recovery. Keep the original net threshold. | directional-drag.ts |
| S5 | Full extension ignores the path | Fixed | Apply lateral, backtracking and travel checks at full extension too. Straight overtravel remains valid. | directional-drag.ts |
| S6 | Missed carry hides the grip | Fixed | Restore the last pose with the projected grip at least 16 px inside the canvas on a missed or inspection release. Fall back to the pickup pose. | pose-placement.ts |
| S7 | Swipe counts as a pickup tap | Fixed | Reject pickup after any excursion beyond 10 px, including on release. | close-inspection.ts |
| S8 | Second finger exits the close-up | Fixed | Cancel orbit tracking while retaining the view. Pause, explicit exit and full cancellation still restore it. | close-inspection.ts, object-pointer.ts |
| S9 | Two touches complete a single-finger stroke | Fixed | Check the step's inspection capability before pairing. Reject invalid pairs through both lifts. Existing steps advertise inspection via the placement hint, with an optional explicit predicate for callers. | free-placement-pointer.ts, placement-inspection.ts |
| S10 | Readiness copied to unrelated placards | Fixed | Associate readiness with the pressed cue, including taps. For a grip picked up outside the mesh, use the nearest projected marker. | scene-runtime/interaction-cues.ts |
| S11 | Release feedback disappears in the same move | Fixed | Show the target for 150 ms on arrival. Publish release text only if readiness survives the current event. | drop-feedback.ts, scene-runtime/interaction-cues.ts |

## [Shard 2](shard-2.md)

| ID | Finding | Status | B behavior | Files |
| --- | --- | --- | --- | --- |
| S1 | Finish disables itself mid-press | Fixed | Track a sole button press, including a child label, without reporting a busy object. Preserve the click guard, multi-touch lock and accepted-placement lock. | object-pointer.ts |
| S2 | Held contact stalls automatic ending until remount | Fixed | The timer can complete during a final hold or an unrelated page press without clearing physical ownership. | quiet-ending.ts, pointer-guards.ts, object-pointer.ts, free-placement-pointer.ts |
| S3 | Longer drag bypasses validation | Fixed | Remove the full-distance shortcut and allow corrected reverse starts while retaining net distance and cross limits. | directional-drag.ts |
| S4 | Sparse events skip snap targets | Fixed | Check the closest point between valid projected grips, replay the offset finger position on the plane, and check bounds, departure and both depth rays. Clear history on interruption or invalid samples. | pose-placement.ts |
| S5 | Two-finger help omits the item | Fixed | Show the existing translated instruction to drag the object with two fingers. Keep the same-object hit test. | placement-inspection.ts |
| S6 | Long drag opens inspection | Fixed | Enforce 10 px peak drift before entering the close-up. | close-inspection.ts |
| S7 | Release-only swipe disappears | Fixed | Tilt and spin sample a finite changed owner endpoint once. Reserve sub-12 px release-only movement for taps. | gestures/tilt.ts, gestures/spin.ts |
| S8 | Failed capture strands gestures | Fixed | Handle missing, throwing and ineffective capture. Cancel matching local and gesture state on outside end, disable or blur and remove fallback listeners on disposal. | gestures/pointer-ownership.ts, gestures/drag.ts, gestures/tilt.ts, gestures/spin.ts |
| S9 | Release prompt clears before paint | Fixed | Signal arrival before handoff and retain a 150 ms destination marker. Delay the release prompt for actual release gates. | drop-feedback.ts, scene-runtime/interaction-cues.ts |
| S10 | Resize overwrites a held pose | Fixed | Skip unchanged sizes. On a real resize cancel the active grab before the camera refit samples scripted poses. | procedural-kit.ts, pointer-guards.ts, object-pointer.ts, free-placement-pointer.ts |
| S11 | Localization freezes the primary marker | Fixed | Forward live priority and compactness so selection can move the full guide. | scene-localization.ts |
| S12 | Completed cycles resume with Finish hidden | Skipped | Checkpoint 2 represents both two strokes and a completed cycle. Only the individual scenes know the next phase and Finish eligibility. Saving and restoring them requires edits outside shared ownership. | czech-wooden-ratchet/scene.ts, estonian-village-swing/scene.ts, german-jumping-jack/scene.ts (unchanged) |
| S13 | Captured far release advances a step | Fixed | Cancel before forwarding a move or release more than 16 px beyond the stage. Keep the final in-bounds sample. | pointer-guards.ts, object-pointer.ts, free-placement-pointer.ts |

## [Shard 3](shard-3.md)

| ID | Finding | Status | B behavior | Files |
| --- | --- | --- | --- | --- |
| S1 | Held pointer consumes the only completion callback | Fixed | Scope the occupancy exception to one layer and one synchronous timer callback. Preserve pause, resume and re-entry behavior. | quiet-ending.ts, pointer-guards.ts, object-pointer.ts, free-placement-pointer.ts |
| S2 | A 25 px reverse start blocks correction | Fixed | Allow recovery across the starting point and use the same subpixel epsilon at the reversal boundary. | directional-drag.ts |
| S3 | The 60 px shortcut accepts sideways excursions | Fixed | Check peak cross distance and path budget even at full extension. | directional-drag.ts |
| S4 | Fast placement crosses the target between events | Fixed | Accept an in-bounds swept arrival with at most 40 px overshoot and settle from the interpolated pose. | pose-placement.ts |
| S5 | Lift wobble ends inspection | Fixed | Require 6 px from the rebased position before returning to translation. Smaller releases end inspection. | free-placement-pointer.ts |
| S6 | Legacy drag and tilt assume capture succeeds | Fixed | Guard capture and cancel the matching owner on outside up or cancel. | gestures/pointer-ownership.ts, gestures/drag.ts, gestures/tilt.ts |
| S7 | Release-only vertical stroke is lost | Fixed | Use the changed release Y once for a deliberate stroke and keep hold-time checks. | gestures/tilt.ts |
| S8 | Long drag opens a close-up | Fixed | Use the same 10 px pickup limit as the other inspections. Orbit remains unrestricted in the viewer. | close-inspection.ts |
| S9 | Automatic acceptance clears the release prompt | Fixed | Retain a short arrival highlight even if the original cue disappears. Reduced motion uses a static marker. | drop-feedback.ts, scene-runtime/interaction-cues.ts |
| S10 | Assist hides the step verb | Fixed | Display the localized action alongside Assist, with wrapping. Retain the accessible name, minimum target size and explicit button labels. | scene-localization.ts |

## Coverage and limits

Shared tests cover real scene callbacks and local owners with GPU rendering stubbed, the pointer and timer lifecycles, projected placement geometry, localized control text and cue rendering. The directional predicate receives aggregate path measurements and applies the same limits to short and long strokes. Callers still own their individual readiness computations, including duplicate hit tests in some automatic-placement scenes. No ritual files or translation catalogs were edited for these fixes.

Vitest passed 64 gesture tests, 2,255 top-level scene tests, 577 runtime tests and 63 shared tests, counting each case once. The folding-fan direction test passed on retry after a timeout. The browser sandbox blocked the supplemental 320 px layout check, so the visible helper label still needs a browser layout check.

TypeScript passed for gestures, scenes and shared with their package configurations. Scene runtime has no package configuration for TypeScript. An explicit strict check passed for its source and the changed cue test. Extending that check to all runtime tests produced the same 25 errors in 12 untouched test files as before the runtime changes. The workspace resolves the runtime's new import of `@wbr/shared/interaction-variant`, though the runtime manifest does not declare `@wbr/shared`. Manifest changes were out of scope.
