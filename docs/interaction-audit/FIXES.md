# Interaction B fixes — summary

Branch `feat/interaction-ab`. A = current behavior (default), B = fixed behavior, selected by `isInteractionB()` from `@wbr/shared/interaction-variant`.
Details: [fixes-shard-1.md](fixes-shard-1.md), [fixes-shard-2.md](fixes-shard-2.md), [fixes-shard-3.md](fixes-shard-3.md), [fixes-shared.md](fixes-shared.md). Audit: [README.md](README.md).

## Findings fixed under B, by severity

| severity | audit findings | fixed (per-ritual) | fixed (shared) | fixed total | skipped |
|---|---:|---:|---:|---:|---:|
| critical | 9 | 4 | 5 | 9 | 0 |
| high | 33 | 33 | 0 | 33 | 0 |
| medium | 148 | 124 | 23 | 147 | 1 |
| low | 22 | 16 | 5 | 21 | 1 |
| **total** | **212** | **177** | **33** | **210** | **2** |

The 34 shared entries are the shared findings listed separately by each shard (duplicates of the same shared issues across shards); all are fixed except one.

## Skipped

- Shared S12 (shard 2, logic/medium): "Three completed strokes resume with Finish hidden" — needs per-ritual save/checkpoint changes in czech-wooden-ratchet, estonian-village-swing, german-jumping-jack.
- bonfim-ribbon (hint/low): alternating pull direction only shown by a small arrow — wording fix needs new translations in the shared i18n catalogs.

## Verification

- Scenes typecheck: pass.
- `npm test`: 1 failure, `packages/app/src/hourly-scene-lifecycle.test.ts` "cancels yusheng-lohei through host pause and accepts a fresh gesture" (5 s timeout). Run alone it passes on this branch (2.8 s) and on master 0d894d21 (2.9 s): a load-related timeout, not a regression.
- Lint: the repo has no lint script.
- Production build: see final report.
- No physical-device or browser verification by the Codex runs (their headless Chrome attempts were blocked by the sandbox).
