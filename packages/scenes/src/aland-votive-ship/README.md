# 舟模寄谢

## 2026-12-13 器物轮廓

调整帆腹最高处与后缘弧度，让帆布从桅侧绷紧处鼓向外缘，四角和上下帆杆位置固定。这些形体细节属于应用造型，沿用既有来源和操作。见[造型与来源核查](../../../../docs/research/2026-12-13-forms-c.md)。

## 2026-12-12 器物显示

船模分出栗色船腹与浅甲板，强化船舷、桅杆的长木纹和布帆细纤维。小舱保留青绿色。仅调整产品美术，文化说明与外链读取状态沿用原记录。见[本组核查](../../../../docs/research/2026-12-12-subjects-3.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽变化（`glow`）；共享收尾不额外移动或转动目标，固定器物仍留在安放处。该段累计活动时间为3秒，减少动态为0.6秒并关闭共享收尾的位移／旋转；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`ship`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源继续使用 `aland-votive-ship`，文化支持范围不变。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

## 2026-10-19 来源核查修正

现关联改为直接对应器物、工艺或节庆行为的专卡。原地区或宗教总卡不足以单独证明本场景的文化来源；具体证据及产品动作边界见下方审阅记录。

当前来源：`content/traditions/aland-votive-ship.md`。核查依据与原关联的问题见[全场景来源审阅](../../../../docs/research/2026-10-19-scene-culture-audit.md)。


Original procedural wooden sailing miniature for the host veranda. The hull is a tapered loft with a curved belly and raised sheer; the independent mast assembly carries a curved cloth sail, wooden boom, hem and seams. Tubular stays and shrouds attach to the deck after the mast is seated. Two padded, curved cradle saddles follow the hull belly at their support sections. All assets are authored in Three.js with no runtime downloads.

The local `content/traditions/aland-folk.md` and its church exterior JPG were reviewed for cultural context. No photograph or previous scene model is copied. This scene is a contemporary cultural tribute to maritime memory. It does not enact a church donation, religious efficacy, a sacrament, or a historical model reconstruction.

Public primary context checked 2026-10-13:

- [Municipality of Kökar, St Anna's church](https://www.kokar.ax/st-annas-kyrka?lang=en): describes the wooden church ship and its maritime legend. The scene does not reproduce that armed ship or the legend.
- [Kyrkor.ax, Lumparland church](https://www.kyrkor.ax/churches/lumparland-chapelchurch/): documents a votive ship within an Åland church. Its page contains differing donation dates, so this scene makes no date claim.

Three persisted checkpoints:

| Checkpoint | Visible source → visible target | Settlement |
| --- | --- | --- |
| 0 → 1 | `ship-mast-grip` → `ship-mast-socket` | Lower mast grip is carried to the recessed floor inside the raised brass socket. The pin settles into it; rigging becomes visible. |
| 1 → 2 | `ship-deck-handle` → `ship-cradle-target` | Carry the entire ship and attached mast from the deck handle to the warm wood/brass buckle on the cradle's front end; place its belly into both padded saddles. |
| 2 → 3 | Visible ship surface, with cue on `ship-deck-handle`, or explicit wish form submission | Quiet tap completes without saving a draft. Only explicit, nonempty trimmed form submission saves one new wish. Returning visits have no writer. |

Native button click activation shares each settlement path, including browser Enter/Space activation. Accepted placement takes 0.75 seconds with gentle lift and easing; reduced motion settles immediately. Host pause and blur freeze accepted motion, cancel unfinished input, and disable writing. Cancel, capture loss, mixed pointers and incorrect origins/destinations never advance progress. Restoring 0/1/2/3 is silent.

Verification: targeted Vitest exercises real Three geometry and whole-scene first visible opaque rays for every cue and destination at 320, 390 and 1280px; support-contact rays; attached mast motion; persistence and duplicate/reentrant completion; explicit wish saving; return visits; pointer lifecycle, pause and reduced motion; idempotent geometry/material/shadow/renderer/DOM/listener cleanup. GPU rendering alone is mocked. Browser native keyboard activation and visual screenshots are verified by the parent integration task.

## 2026-10-20 当前介绍核查

已按实际器物与用户提示扩充介绍。原创木船模、帆桅、黄铜桅座与船架；插桅杆→整船放架→静看/可选感谢。

核查重点：没有证实所有教堂船都为海难脱险还愿；组装、桌面安放、留言均非已证实献置程序。旧 UI returning 的“向海上谢恩传统致意”由主代理本轮改为“记录航海记忆的小景”，撤回无据泛化。教堂页网页工具超时，改以同 URL 的 HTTP 200 实际正文读取，未引用失败索引日期。

逐项证据、实际阅读位置和访问状态见[本轮介绍研究记录](../../../../docs/research/2026-10-20-scene-narratives-a.md#aland-votive-ship)。


## 2026-10-26 当前跟手安放

本轮的物件搬运步骤改为拿住真实物件跟随手指，移到当前提示范围即自动落稳。不再以固定方向、最短拖距或必须松手判断摆放成功。同一根手指的后续移动与释放不操作下一步；取消只撤回尚未接受的拿取。键盘辅助、减少动画、旧检查点和原有文化语境保留。此前段落中关于这些搬运步骤的短拖、20%预览和松手才接受描述为旧实现，以本节为当前机制。屏幕落区、吸附和短程落稳是产品输入安排，不新增传统礼序、次数或功效。[逐步审阅和本轮验证](../../../../docs/research/2026-10-26-spatial-placement-audit-a.md)。


## 2026-10-28 光学材质技术更新

仅独立的奶油色帆布加入低强度背光漫透射与细织纹；船舱顶、木船、索具和帆缝维持原材质。

本轮为材质显示层技术变化，纸、布与有机表面保持不透明；几何、原有配色/印字、动作、完成条件、来源字段、标题、技术 ID 和存档兼容性不变。文化影响沿用[本 README 既有来源核查与产品边界](README.md)，未新增材料出处、传统步骤或信仰功效主张；技术实现不作为文化证据。统一方案、已读技术来源与验证范围见[本轮接入记录](../../../../docs/research/2026-10-28-ritual-optics-integration.md)。

## 2026-11-04 共享日景远景云

共享白天环境接入 Toon Cloud 远景云带；只在镜头露出的天空中显示，俯视时由地面和主体自然遮挡。云为产品布景，器物、材料、动作、信仰/节庆语境、完成条件、文案及来源沿用本 README 既有核查，不增加天气规则、传统云纹或功效主张。[本轮范围、署名许可与验证](../../../../docs/research/2026-11-04-toon-cloud-daylight-expansion.md)。

## 2026-11-05 材质显示扩展

接入木船、甲板、船架与桅杆的木纹，桅座等金属件、索具与三处毡垫细纹。帆的既有纤维和背光保留；帆缝、船舱与毡垫已分材质。新增细纹为产品美术，沿用既有文化主张与来源；几何、动作及完成条件未改。本轮外链未重读，详见[材质扩展研究记录](../../../../docs/research/2026-11-05-craft-material-rollout.md)。

## 2026-11-22 帆布贴缝、缘绳连接与双股索具表现优化

保留原有固定镜头、木船与船架承托、绷紧的帆桅支撑结构（不将受撑帆面做成松垮软布）以及原有奶油色帆布与木／铜配色，修复并细化帆面与索具工艺表现：以 24×18 曲面网格与程序亚麻织纹贴图（含两道横向搭接拼缝影调与四角加固补丁）保留既有 `ritual-optics` 亚麻光学；两条横向帆缝改为紧贴帆面拱曲排布并附带收帆绳结，消除原先直管穿模；四周缘绳改为按帆边分段贴合的双股绳并配四角铜环，消除转角外鼓悬空；补齐顶桁、桅环与前缘绑绳、横桁底缘绑绳、升降索、桅顶／斜桅／舷墙金属箍环及绷紧的横桁控帆索，四条拉索改为双股绞绳且前支索与帆面保持三维净空。

正常动态下帆面保留轻微受撑微风鼓动并在立桅／落架时轻缓落稳（前缘、底缘与顶缘锁定在桅环与木桁上，不使用 Rapier／WASM）；减少动画下保持完全静止。本轮属于产品视觉与连接表现优化，不新增教堂献置、航海礼序或历史船型主张，沿用既有 `aland-votive-ship` 来源核查、操作条件、文案、技术 ID 与存档兼容性，外链未重读。

## 2026-11-26 风格化木质表面与自然木纹流动、木眼去重优化

保留原有船体曲面、帆布与索具、铜件、毡垫及工作台结构，为木质部件补足分层的风格化油润木纹（确定性 256×256 程序纹理与轻凹凸）并校正木纹轴向与去重尺度：船壳与甲板、舷墙、横桁／顶桁保持横向（`axis: 'x'`），立桅杆、木握柄与双立柱船架改用纵向（`axis: 'y'`），船架弧托沿托槽方向（`axis: 'z'`）；引入非均匀年轮间距、柔缓山水拱纹与克制的稀疏木眼及绕结流动，为船壳各船板条独立偏置纹相，并将船壳、浅蜜甲板、独立立桅与横桁、深胡桃船架底与船柱拉开木纹尺度与油木色阶。本轮仅为产品美术材质优化，不新增特定树种、传统造船工艺、教堂献置或航海礼序主张；文案、步骤、完成条件、来源身份（`aland-votive-ship`）、技术 ID 与存档兼容性不变，沿用本 README 既有核查记录，外链未重读。
