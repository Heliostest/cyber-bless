# Interaction B · shard 1

[Audit and reproductions](shard-1.md) · [Existing provenance review](../research/2026-10-19-scene-culture-audit.md)

These changes concern product input thresholds, progress, timing and feedback. They preserve the objects, depicted actions and sequence, cultural claims and bindings documented in the scene READMEs and source cards. Distances use CSS pixels. S1–S11 belong to shared code and are counted separately.

| ritual | finding fixed (category/severity) | what B changes | status |
| --- | --- | --- | --- |
| (shared) | S1 · A held contact can stall automatic completion at 2 (logic/critical) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S2 · An outside release can leave the drag owner stuck (logic/critical) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S3 · The drag handle accepts overlapping contacts (logic/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S4 · An initial reversal blocks a corrected drag (recognition/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S5 · Full extension disregards the sampled path (recognition/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S6 · A missed carry can leave its cue offscreen (success/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S7 · A pickup tap also accepts a full swipe (recognition/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S8 · Second finger closes the entire close-up (logic/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S9 · Two touches can complete a single-finger stroke (logic/medium) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S10 · Readiness text is copied to unrelated actions (hint/low) | Shared finding outside the assigned scene scope. | Skipped |
| (shared) | S11 · Release feedback disappears in the same move (hint/low) | Shared finding outside the assigned scene scope. | Skipped |
| chinese-suanpan | A bead misses just 4 px from its marker (touch-tolerance/high) | Retain direct hits and allow visible pickups within 22 px, checking neighboring beads and rods. | Fixed |
| chinese-suanpan | Beads slide on predominantly sideways strokes (recognition/medium) | Lock after 8 px of predominantly axial movement and reject over 12 px of drift. | Fixed |
| croatian-licitar-heart | A stationary tap applies icing (success/high) | Require 8 px of travel and a gap between the bag grip and heart marker within 42% of the initial span, capped at 22 px. | Fixed |
| faroese-wool-knit | The needle requires an exact ray hit (touch-tolerance/high) | Allow a visible 22 px margin around the needle. | Fixed |
| faroese-wool-knit | The needle arrow and swipe axis differ (hint/low) | Use the recognized axes for both arrows. | Fixed |
| faroese-wool-knit | Needle path budget uses only peak displacement (recognition/medium) | Sum each segment of the needle stroke. | Fixed |
| italian-ex-voto | A 6 px nudge can finish the window trace (success/high) | Trace with the offset brush tip, gate radius 75% of spacing and at least 60% projected net progress. | Fixed |
| korean-bojagi-wrap | Off-center pickup preloads the final knot (success/high) | Preserve the tail offset and require outward travel plus the existing loop width. | Fixed |
| navruz-sumalak | Grabbing the handle jumps the spoon head (recognition/medium) | Preserve grab offset on the stir plane and test the actual spoon head at the end. | Fixed |
| navruz-sumalak | A 6 px move can place the bowl (success/high) | Require 10 px travel and a bowl gap within 42% of initial span, capped at 22 px. | Fixed |
| ndebele-painted-house | The panel can install with zero travel (success/high) | Require 8 px travel and a panel gap within 42% of initial span, capped at 22 px. | Fixed |
| shichigosan-chitose-ame | The cue says to lower a bag whose target is higher (hint/high) | Use the existing handoff cue, helper and hint for the carry. Keep the final lowering animation. | Fixed |
| shrine-suzu-bell | The rope target is short of the required pull (hint/high) | Use 85% of the visible pull gap clamped to 24–45 px, with matching readiness. | Fixed |
| shrine-suzu-bell | A long out-and-back drag counts as a tap (recognition/medium) | Check peak drift under 12 px on both taps. | Fixed |
| weifang-paper-kite | The marked reel needs a pull below the small canvas (touch-tolerance/high) | Clamp the pull to 80% of remaining height, between 24 and 42 px. | Fixed |
| weifang-paper-kite | Maximum displacement stands in for total path length (recognition/medium) | Sum each segment of the reel pull. | Fixed |
| weifang-paper-kite | The marked reel has little vertical pickup tolerance (touch-tolerance/medium) | Allow 22 px around the visible grip while retaining direct reel hits. | Fixed |
| welsh-love-spoon | A 6 px nudge finishes the cloth gesture (success/medium) | Require 10 px travel and a cloth gap within 42% of initial span, capped at 22 px. | Fixed |
| shinto-torii | One static orientation sample completes the bow (recognition/high) | Require 12° rise and reset the hold after 250 ms without a fresh reading or on pause. | Fixed |
| shinto-torii | Sideways swipes can walk or bow (recognition/medium) | Check vertical dominance as well as the signed 40 px threshold. | Fixed |
| shinto-torii | A single contact can cross the approach and bow steps (logic/medium) | Pin a swipe to its starting step and ignore helper activation while held. | Fixed |
| bulgarian-survakane | Cancel restores the obsolete lift instruction (hint/low) | Restore the mapped placement hint and two-finger help on cancel. | Fixed |
| greek-new-year-pomegranate | The first instruction describes two destinations (hint/low) | Use the existing threshold instruction alone, including after cancellation. | Fixed |
| greek-vasilopita | Coin inspection silently takes over a carry (logic/medium) | Reject a second pickup while holding the coin so the pointer cancels and waits for both lifts. | Fixed |
| chinese-fu-paper | Short legacy seating span shrinks the paper target (touch-tolerance/medium) | Measure the final carry from the restored pickup pose for a span-based radius up to 22 px. | Fixed |
| chinese-longevity-lock | Short legacy seating span shrinks the board target (touch-tolerance/medium) | Measure the final carry from the restored pickup pose for a span-based radius up to 22 px. | Fixed |
| english-hearth-bellows | Bellows pause at the end of a full stroke (logic/medium) | Settle in proportion to remaining travel, with a 100 ms floor and full helper timing. | Fixed |
| ghanaian-oware | The next seed group waits after the seeds have arrived (logic/medium) | Settle in proportion to remaining travel, with a 100 ms floor and full helper timing. | Fixed |
| chinese-rattle-drum | Restoring progress changes the next drum stroke (logic/medium) | Save the count and next stroke via the scene variant. Legacy checkpoint 2 resumes on the first stroke. | Fixed |
| chinese-rattle-drum | Full drum strokes delay the next beat (logic/medium) | Settle in proportion to remaining travel, with a 100 ms floor and full helper timing. | Fixed |
| german-nutcracker | Lever release threshold is invisible (hint/medium) | Signal readiness with the actual release predicate on both lever strokes. | Fixed |
| german-nutcracker | A fully raised or lowered lever still blocks input (logic/medium) | Settle in proportion to remaining travel, with a 100 ms floor and full helper timing. | Fixed |
| valencian-folding-fan | Following the opening rib fails the horizontal test (recognition/medium) | Anchor the horizontal opening cue at the tip’s resting position during the swipe. | Fixed |
| valencian-folding-fan | Full fan strokes add a stationary delay (logic/medium) | Settle in proportion to remaining travel, with a 100 ms floor and full helper timing. | Fixed |
| chinese-diabolo | No indication that a partial pull is enough (hint/medium) | Show readiness only on the active stick and reset on release or cancellation. | Fixed |
| french-coffee-mill | Drawer accepts a mostly lateral swipe (recognition/medium) | Check axial dominance after 8 px and allow 20 px lateral drift on the rail. | Fixed |
| japanese-wagasa | A sideways swipe can operate the runner (recognition/medium) | Check axial dominance after 8 px and allow 16 px lateral drift on the rail. | Fixed |
| venetian-glass-bead | Bead transfers far from the cord (recognition/medium) | Check a 30° approach after 8 px and allow 22 px lateral drift on the rail. | Fixed |
| omikuji | Stick extraction accepts a mostly sideways pull (recognition/medium) | Require an upward start after 8 px and pause lifting beyond 20 px lateral drift. | Fixed |
| omamori-cycle | An out-and-back drag selects a pouch (recognition/medium) | Limit pouch selection to taps with under 12 px peak movement. | Fixed |
| persian-esfand | Cloth stroke uses virtually all the lower margin (touch-tolerance/medium) | Use 80% of remaining height clamped to 28–40 px for both readiness and release. | Fixed |
| ema-votive-plaque | Hanging can start during the flip (logic/medium) | Gate hanging, writing, helper and guide until the flip settles. | Fixed |
| ema-votive-plaque | Light flip requires 98 px on a 700 px stage (touch-tolerance/medium) | Use one width-based distance capped at 64 px for preview and release. | Fixed |
| indonesian-angklung | The marked crossbar has little vertical tolerance (touch-tolerance/medium) | Add an occlusion-aware 20 px crossbar margin. | Fixed |
| indonesian-angklung | Small reversals repeatedly erase a shake (recognition/medium) | Start a reverse beat after 4 px back from the peak, ignoring smaller jitter. | Fixed |
| mongolian-felt-ger | All three labels promise release before fixing (hint/medium) | Use existing localized action names and the automatic placement phrase in all three labels and hints. | Fixed |
| mongolian-ovoo | Each loop blocks further input for six seconds (logic/medium) | Show a warm progress fill and allow the helper to finish the current circuit after one second. | Fixed |
| tanzaku-tanabata | Cancelled pickup persists as a completed tap (logic/medium) | Defer pickup feedback and progress to a confirmed tap or an 8 px carry, including release-only motion. | Fixed |
| turkish-nazar-bead | One pixel of jitter suppresses a flick (recognition/medium) | Preserve taps within 6 px and apply the whole displacement when turning begins. | Fixed |
| uchide-wishing-mallet | The first 6 px can lock out a return (recognition/medium) | Wait for 12 px and a 1.2× dominant axis. Use horizontal span instead of jitter accumulation for play. | Fixed |
| polish-blessing-basket | Bread snaps well before the displayed lining marker (success/medium) | Restrict bread snap to 42% of the visible marker span, capped at 22 px. | Fixed |
| polish-paper-cut | The moving paper gives no release threshold (hint/medium) | Show and clear the existing ready hint using the exact cut and unfold predicates. | Fixed |
| uzbek-clay-bowl | A rotation icon invites a curved gesture (hint/medium) | Use the existing horizontal rim instruction, a right arrow and readiness at a valid 45 px drag. | Fixed |
| lao-baci-wrist | Thread moves much farther than the finger (recognition/medium) | Cap the projected thread approach at 1.25× the forward drag and preserve the remaining animation. | Fixed |
| chinese-woodblock-print | Fast rubbing loses the first on-paper segment (recognition/medium) | Integrate visible on-paper movement from pickup, clipping to the stage and sampling every 4 px or less. | Fixed |
| chinese-woodblock-print | Mostly sideways motion peels the print (recognition/low) | Limit peak peel drift to the greater of 22 px or 60% of upward displacement. | Fixed |
| ukrainian-didukh | The downward stroke previews only sideways transport (hint/medium) | Mark the floor with a warm ring and lower a translucent preview as the finger pulls, keeping the tray clearance animation. | Fixed |
| spanish-castanets | Light presses fall between tap and squeeze (recognition/medium) | Accept an 8–40 px downward press with up to 10 px lateral drift on the same shell. | Fixed |
| spanish-castanets | Overlapping alternating taps cancel both beats (logic/medium) | Allow one independently sampled touch per shell in free play. Keep guided beats single-touch. | Fixed |

## Verification

All 59 per-ritual findings are covered across 43 of the 53 assigned rituals. The 11 shared findings are excluded from the fixed count.

| Severity | Fixed | Skipped (shared) |
| --- | ---: | ---: |
| Critical | 0 | 2 |
| High | 11 | 0 |
| Medium | 44 | 7 |
| Low | 4 | 2 |

The scenes typecheck passed. The full shard run passed 3,195 tests and timed out on two tests in `sumiyoshi-godairiki` and `ukrainian-didukh`. A single-worker rerun passed all 368 tests in those two files and three others affected by timeouts in separate runs. All 98 files and all 45 new B tests passed across runs. Interaction tests use synthetic input with a mocked renderer. Device and GPU behavior remain unverified.
