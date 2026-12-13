# Interaction B · shard 2

[Audit and reproduction notes](shard-2.md) · [Scene provenance review](../research/2026-10-19-scene-culture-audit.md)

These are product input, placement, feedback and lifecycle adjustments. The objects, depicted practices, step order, cultural claims and source bindings remain unchanged. Distances are CSS pixels. A uses the existing behavior.

| ritual | finding fixed (category/severity) | what B changes | status |
| --- | --- | --- | --- |
| mizuhiki | A missed end during suspension blocks every fresh touch (logic/critical) | Clear contacts, preview and capture on deactivation and ignore inactive downs. | fixed |
| mizuhiki | Outside release can strand the cord preview (logic/medium) | Cancel the owner on off-layer up while retaining the final sample on the layer. | fixed |
| mizuhiki | At 100% the guide can request a nonexistent next point (hint/medium) | Keep the last gold point bright and show a return arrow with the existing gold-point cue after overshoot. | fixed |
| bai-indigo-cloth | Pickup jitter can start the rinse (success/high) | Require 10 px net motion and cap water expansion at one quarter of the projected span, retaining both depth checks. | fixed |
| clootie-well-rag | The branch demands pinpoint alignment on a short canvas (touch-tolerance/high) | Give the carried handle a 16 px minimum branch radius alongside the original mesh hit. | fixed |
| slovak-wire-bird | An 8 px nudge can place the bird (success/high) | Require 12 px motion and the bird contact within 20 px of the perch center, preserving occlusion checks. | fixed |
| japanese-hamaya | The pickup marker can point at a missed hit (touch-tolerance/high) | Put the inspection marker on the authored pickup anchor. Exercise the real hit test at all three audit sizes. | fixed |
| russian-matryoshka | The first lift label contradicts the arrow (hint/high) | Use the existing localized set-aside and seam instructions for the two shell cues and helpers. | fixed |
| tamagushi-offering | Final placement can complete on 3 px of drift (success/high) | Offset the held branch and both hands at the end of the turn to separate the final targets. Reject less than 8 px travel. | fixed |
| celtic-folk-spring | An uncaptured rim press can block the bow (logic/high) | Capture rim presses and cancel matching outside releases even without capture. | fixed |
| celtic-folk-spring | A held rim tap can also place the token (logic/medium) | Cancel the bank tap on phase change or a second down. Only the bow can complete on rim release. | fixed |
| celtic-folk-spring | Gyro hold feedback can outlive the hold (hint/low) | Show the 800 ms hold and retire it when the device leaves the tilt threshold. The gyro helper still owns completion. | fixed |
| celtic-folk-spring | Token pickup shrinks with its projected mesh (touch-tolerance/medium) | Use a single visibility-aware 20 px token predicate for touch, ownership and drag. | fixed |
| chinese-steelyard | The ring starts on its own destination (hint/high) | Show a fixed 28 px lift waypoint with the translated lift and return actions. Switch to home at the departure threshold. | fixed |
| chinese-steelyard | The rail ignores sideways deviation and bounds (recognition/medium) | Check stage bounds and 24 px perpendicular error before accepting a rail move or release. | fixed |
| diya-oil-lamp | A wick sweep can lose every visited wick (recognition/medium) | Sweep consecutive samples against visible wick regions, preview flames and commit visited wicks on an in-stage release. | fixed |
| diya-oil-lamp | The lamp can complete a visible circle without earning it (success/high) | Snap display and validation to the same ring. Emphasize the guide off track and enlarge the closing point on overshoot. | fixed |
| andalusian-ceramic-tile | The stand captures the panel well before the seat marker (success/medium) | Limit frame-grip arrival to 22 px from the marked seat while retaining the visible-surface check. | fixed |
| catalan-festival-giant | The platform accepts a partial carry (success/medium) | Require the lifted grip within 22 px of the marked peg center in addition to the original visibility tests. | fixed |
| sicilian-painted-cart | The mat takes over far from the marked destination (success/medium) | Require the lifted grip within 22 px of the marked mat center in addition to the original visibility tests. | fixed |
| minangkabau-spinning-top | The pull can fit inside the next step’s tap slop (success/medium) | Require at least 14 px approach and limit the catch radius to 40% of span or 22 px, whichever is smaller. | fixed |
| dalarna-wooden-horse | Both landing zones lose vertical tolerance (touch-tolerance/medium) | Allow a 16 px visible saddle or plinth margin, ignoring only the held object. | fixed |
| floating-lantern-loy-krathong | Flower pickup is much easier than seating (touch-tolerance/medium) | Give the flower a minimum 16 px seating radius on move and release. | fixed |
| floating-lantern-loy-krathong | Settlement keeps notifying after a synchronous host exit (logic/low) | Recheck host activity after saving, progress and feedback before further notifications. | fixed |
| czech-wooden-ratchet | Frame pickup has no margin (touch-tolerance/medium) | Keep direct pickup and allow an 18 px occlusion-aware margin on the grip. | fixed |
| estonian-village-swing | Front plank is unforgiving on short canvases (touch-tolerance/medium) | Keep direct pickup and allow an 18 px occlusion-aware margin on the front plank. | fixed |
| welsh-drop-spindle | The whorl cue has uneven pickup tolerance (touch-tolerance/medium) | Keep direct pickup and allow an 18 px occlusion-aware margin on the whorl. | fixed |
| mochigase-nagashibina | Placement loses the pickup margin (touch-tolerance/medium) | Keep direct pickup and allow a 22 px occlusion-aware margin on the tray for both contacts. | fixed |
| romanian-martisor | One pixel of drift suppresses a flick (recognition/medium) | Keep a 6 px radial tap allowance and apply the full movement when a turn starts. | fixed |
| udo-undama | A level right swipe counts as an upward throw (recognition/medium) | Enforce 12 px net upward motion on both the ready hint and the throw. | fixed |
| turkish-ebru-paper | A zigzag is charged only its maximum displacement (recognition/medium) | Sum every sampled segment through release and retain peak drift separately for taps. | fixed |
| korean-yutnori | The throw result loses its explanation during the move (hint/medium) | Keep the existing face count and move distance visible while choosing the landing point. | fixed |
| kameido-usokae | Cancel restores a superseded pickup step (hint/low) | Restore the current placement instruction and inspection help on cancellation. | fixed |
| korean-sotdae | Downward instruction leads away from the target (hint/medium) | Use the catalog’s direction-neutral auto-placement message and let the projected arrow show direction. | fixed |
| german-jumping-jack | Repeat strokes restore the wrong instruction (hint/low) | Share phase-specific repeat guidance and the finish reminder between idle and drag feedback. | fixed |
| indian-charkha | No signal at the release threshold (hint/medium) | Use the release predicate for live readiness at 40/60 px and clear feedback on reset or transition. | fixed |
| peruvian-engraved-gourd | The release threshold has no visible signal (hint/medium) | Use the release predicate for live readiness at 40/75 px and clear feedback on reset or transition. | fixed |
| malawi-sansi | Short plucks fall between tap and drag (recognition/medium) | Use peak tap drift and scale the force of short downward plucks over 8 px. | fixed |
| finnish-kantele | Two plucks resume as one (logic/medium) | Save the accepted count and next string in an optional variant. Ignore mismatched or absent legacy values. | fixed |
| milagros | An aborted tap changes the saved choice (logic/medium) | Preview the choice until a matching tap ends. Restore the old selection on cancel, multi-touch or 9 px drift. | fixed |
| tibetan-prayer-flags | A tap withdraws the loop without carrying it (logic/medium) | Prepare the loop only after 5 px displacement so a tap leaves both pegged and parked ends alone. | fixed |
| hongsheng-red-string | An off-center grab jumps the cord tip (recognition/medium) | Preserve the winding grab offset for the visible tip, path and release. Check both finger and tip occlusion. | fixed |
| rosh-hashanah-apple-honey | Honey reacts to a missed dip (success/medium) | Check the peel against the liquid disk in surface coordinates and carry the one-shot dip state into settlement. | fixed |
| japanese-daruma-otoshi | The alignment hint names the wrong contact (hint/medium) | Keep pickup on the handle and test the head center against the first destination. | fixed |
| zeniarai-coin-washing | The coin label marks the handle’s position (hint/medium) | Use the cup lip at the stream origin for the second guide and placement instead of the tilted handle. | fixed |
| chinowa-kuguri | Five-second passes lack a time cue (hint/low) | Show passive progress during each five-second pass and hide it on settlement. | fixed |
| japanese-shishi-odoshi | Both downward strokes accept the same grip (recognition/medium) | Split tube hits at the local midpoint and allow an 18 px visible margin at the active grip. | fixed |
| vietnamese-bamboo-dragonfly | The wing loses the head’s touch margin (touch-tolerance/medium) | Search out to 18 px for the nearest visible pivot contact and preserve its lever arm. | fixed |
| vietnamese-bamboo-dragonfly | A captured release beyond the stage still records play (success/medium) | Reject outside play releases and restore the pre-grab angle and momentum. | fixed |
| paper-pinwheel | A tiny handle displacement can end play (success/medium) | Raise the play pose and frame both endpoints so a small handle drift cannot pick up or put away the toy. | fixed |
| paper-pinwheel | Jitter counts as a spin and affects momentum (recognition/medium) | Require 8 px peak horizontal excursion and estimate spin speed over 75 ms with idle decay. | fixed |
| tibetan-wheel | The same push fails on a wide stage (recognition/medium) | Start on 40% of projected drum width, bounded to 24–40 px. Decay only affects momentum after activation. | fixed |
| tibetan-wheel | An out-and-back drag earns a tap bonus (recognition/medium) | Block tap boosts after 10 px peak drift, a push or overlapping contacts. | fixed |
| furin-wind-chime | A downward stroke rings an upward-only cue (recognition/medium) | Require a 30 px upward stroke and at most 24 px lateral drift while retaining bell taps. | fixed |
| furin-wind-chime | The hook changes color but the release text is clipped (hint/low) | Expose ready text while aligned and clear it on departure, cancellation or hang. | fixed |

## Shared findings

These are excluded from local counts. The following nine rituals only reference shared findings in the audit and have no local changes.

- `fijian-woven-fan`
- `hiiragi-iwashi`
- `japanese-kadomatsu`
- `japanese-kumade`
- `lam-tsuen-wishing-tree`
- `nanakusa-gayu`
- `neapolitan-cornicello`
- `scottish-plunge-churn`
- `yusheng-lohei`

| ritual | finding fixed (category/severity) | what B changes | status |
| --- | --- | --- | --- |
| (shared) | S1 · Finish disables itself mid-press (logic/critical) | Shared finding outside shard ownership. | skipped |
| (shared) | S2 · A held contact can stall the automatic ending until remount (logic/critical) | Shared finding outside shard ownership. | skipped |
| (shared) | S3 · A longer drag bypasses path validation (recognition/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S4 · Crossing a snap target depends on event spacing (success/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S5 · Two-finger help omits where both touches must start (hint/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S6 · A long drag also triggers tap-to-inspect (recognition/low) | Shared finding outside shard ownership. | skipped |
| (shared) | S7 · A swipe delivered only on release disappears (recognition/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S8 · Failed capture can leave a gesture owned after outside release (logic/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S9 · The release prompt clears before it can be painted (hint/low) | Shared finding outside shard ownership. | skipped |
| (shared) | S10 · A resize can reset a held object without releasing it (logic/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S11 · Localization freezes the primary charm marker (hint/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S12 · Three completed strokes resume with Finish hidden (logic/medium) | Shared finding outside shard ownership. | skipped |
| (shared) | S13 · A captured release far outside the stage advances a directional step (success/medium) | Shared finding outside shard ownership. | skipped |

## Verification

All 55 local findings have B changes across 43 rituals. The scenes typecheck and i18n extraction check passed. Vitest covered all 103 test files in the 52 shard directories across runs. Two suites timed out during collection and 19 individual tests timed out under load. Both suites and all 19 cases passed on a single-worker retry.

Pointer and projection checks used simulated input and Three.js scene geometry. Chrome could not start in the sandbox, so browser visuals, native pointer capture and physical tilt remain unverified.
