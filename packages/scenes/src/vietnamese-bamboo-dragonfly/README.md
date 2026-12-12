# 竹蜓点风 · Vietnamese bamboo dragonfly

## 2026-12-13 产品器物造型

四片竹翼的前后缘略微错开，横截面中央隆起、两边削薄。保留翼根与支点，涂色仍随翼面变化。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/thach-xa-bamboo-dragonfly.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

彩翼从翼根到末端逐渐明亮，斑点和竹色切边保留。支点石和竹尾分别加石斑和纵纹。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/thach-xa-bamboo-dragonfly.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-c.md#vietnamese-bamboo-dragonfly)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


An original contemporary appreciation of the public bamboo toy craft associated with Thạch Xá, Hanoi. Scene ID `vietnamese-bamboo-dragonfly`; tradition slug `thach-xa-bamboo-dragonfly`; grade C / sensitivity 低. Place it, repeatedly touch any visible dragonfly surface, then manually finish. No wish is created or saved.

The [Vietnam tourism information centre's craft account](https://nongthon.vietnamtourism.gov.vn/thach-xa-bamboo-dragonfly-village-the-art-of-vietnamese-creativity-in-bamboo/?lang=en) supports the bamboo-strip body, wings and tail, colourful decoration and single-point balance. [Hanoi's culture and sports department](https://sovhtt.hanoi.gov.vn/en/unique-bamboo-dragonfly-made-thach-xa/) describes shaping the head and tail, balancing the proportions of the wings and body, and perching the toy by its beak on a finger or branch. No disputed origin date, religious ritual, or spinning-propeller interpretation is used.

## Original object and visual choices

Four solid, swept bamboo wings are individually modelled. Teal front wings and coral rear wings carry gold borders and oval painted motifs, with warm exposed bamboo beneath. The visible outer ends contain more material and sweep forward and below the beak. A closed, tapered bamboo tail has seven painted bands, and paired dark eyes identify the head. A slim bamboo twig rises from a rounded stone resting at garden floor `y = -.04`. There is no table, display board, concealed support or hidden counterweight.

The camera looks down sufficiently to separate all four wings. It fits every subject vertex across prepared, placed and swaying poses, without moving during the gesture. The host supplies the sunny garden environment; the scene uses the established soft toon rendering and warm light rig.

## Physical interaction anchors

The placement anchor is local to the head and verified as the nearest opaque ray intersection. After placement, all opaque children of `dragonfly-balance-pivot` are interactive: all four wings, head, thorax, tail and painted parts. The right-wing cue is a guide, not a restriction on the touchable area. Empty space, the stone, support and unrelated occluders cannot start a poke.

| Step | Source mesh | Cue anchor | Screen displacement |
| --- | --- | --- | --- |
| 0: place on twig | `dragonfly-head` | `[0, .035, .13]` | `[0, -60]` px |
| 1: first poke | any visible dragonfly mesh | actual ray hit | tap or drag in any direction |
| 2: continue freely, then manually finish | any visible dragonfly mesh | actual ray hit | repeated taps/drags; `结束仪式` button |

The previous prepared pivot `[0, 1.06, .45]` put the thorax through the support. The revised prepared pivot `[-.28, 1.50, 1.05]` keeps the body above the upright and visibly beside it before moving back onto the twig tip `[0, 1.58, .10]`. Actual support-axis intersections are checked at thirteen placement samples. The real tapered beak vertex and `dragonfly-beak-contact` marker both occupy local zero in `dragonfly-balance-pivot`. Only this group's rotation changes after placement, preserving exact beak contact. Ordinary and reduced motion have identical settled transforms.

`balance-motion.ts` integrates three damped angular springs in substeps no larger than 1/120s. Taps apply a small downward impulse at the actual hit point; lever arms produce opposite roll from opposite wings and different pitch from the head or tail. Drag displacement uses the captured grip orientation. Recent flicks retain bounded angular velocity; holding before release damps it. Repeated pokes add momentum without restarting a recorded animation. Reduced motion gives a small held response and returns to rest on release.

Angular damping is one quarter of the initial free-play version, retaining the same restoring forces and input impulses. For a .4 rad/s impulse, the last angular excursion above .005 rad occurs at 9.308s pitch, 8.025s twist and 8.233s roll (previously 2.108s, 2.225s and 1.850s). `balance-motion.test.ts` freezes those original measurements and requires at least three times their duration at 30/60/120 fps, followed by exact rest within 60 simulated seconds. These are product tuning measurements, not bamboo material properties.

This is a small-angle model, not full rigid-body contact/friction simulation. The geometric centre-of-volume check is a plausibility check for the original shape, not a material-density or manufacturing claim. Force values, bounds, damping, feedback and manual finish are product arrangements, not traditional requirements. The [source card](../../../../content/traditions/thach-xa-bamboo-dragonfly.md) and [2026-10-19 audit](../../../../docs/research/2026-10-19-scene-culture-audit-c.md) record the directly read Vietnamese official text and failed English/Hanoi re-accesses; no new cultural claim is introduced here.

## Lifecycle and verification

Checkpoint compatibility remains 0–3: unplaced, placed, freely playable after the first poke, manually finished. The first accepted poke reports 2 once; subsequent pokes never advance or complete. Restored 1 and 2 remain playable without entry feedback. A keyboard button places, offers a poke, then becomes `结束仪式`. Placement follows the held head and automatically accepts the beak's support target; free play accepts all directions. Invalid coordinates, cancel, occluders and multi-touch cannot submit a gesture. Each accepted poke has quiet optional sound and light haptics, with medium haptics on longer flicks; both obey live host switches.

At checkpoint 2, the button uses `scene-dragonfly-finish` to show its complete `结束仪式` label in the lower-right tray. This overrides the host's small `辅助` fallback appearance; its title also reflects the finish action. The browser check verifies that the label is painted, fits without clipping and is not covered by the fallback pseudo-element before clicking it.

Pause/blur cancel unfinished grabs and freeze released dynamics. Resize preserves held pose and free momentum, rebasing the hand plane and drag origin after real dimension changes while retaining the original cancellation snapshot. Fixed framing samples every combination of bounded pitch, roll and yaw. Lifecycle revisions protect synchronous feedback/progress reentry. Geometry, materials, input, cues, audio and DOM are disposed once.

Run `npm run test -w @wbr/scenes -- src/vietnamese-bamboo-dragonfly --maxWorkers=2`. Tests retain real Three geometry, rays, camera transforms and cues, replacing only GPU work and optional audio hardware. They cover placement clearance, all body surfaces, repeated/opposite responses, damping duration, fixed contact, manual finish, legacy restoration, real dimension changes, cancel/pause/reentry, framing and disposal.

`node scripts/verify-dragonfly-balance.mjs` uses the running Vite server and actual scene-review App, mouse and native Chrome touch. It observes the real scene/camera through a test-time module response and seeds only the review host's reduced-motion setting; no production test API or mocked model is added. Results and source boundaries are recorded in [the interaction review](../../../../docs/research/2026-10-19-dragonfly-balance.md).

## 2026-10-20 介绍扩充核查

适用场景：`vietnamese-bamboo-dragonfly`；最终来源：`thach-xa-bamboo-dragonfly`。

当前物件与动作：尖喙落枝尖，随后可重复轻推/拖不同部位，手动结束观察。

文化说明范围：河内石舍今西芳、1990年代出现、竹材平衡工艺及生计。

简化边界：模拟平衡、光色和枝座为产品，末步不限一次长翼推。

完整来源、访问状态、年代限定和不能外推的范围见[本轮逐项核查](../../../../docs/research/2026-10-20-scene-narratives-c.md#vietnamese-bamboo-dragonfly)。用户介绍集中维护于 `packages/core/src/scene-narratives/c.ts`，此处不复制正文。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。


## 2026-10-26 当前跟手安放

本轮只将第一次喙尖上枝改为跟手到目标自动落稳；其他旋转、描线、抚触或结束动作保留原语义。不再以固定方向、最短拖距或必须松手判断摆放成功。同一根手指的后续移动与释放不操作下一步；取消只撤回尚未接受的拿取。键盘辅助、减少动画、旧检查点和原有文化语境保留。此前段落中关于这些搬运步骤的短拖、20%预览和松手才接受描述为旧实现，以本节为当前机制。屏幕落区、吸附和短程落稳是产品输入安排，不新增传统礼序、次数或功效。[逐步审阅和本轮验证](../../../../docs/research/2026-10-26-spatial-placement-audit-a.md)。
