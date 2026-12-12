# 节旗轻展

## 2026-12-13 器物轮廓

让收拢的节旗从细密挺褶逐渐展开为疏缓斜褶，下边略有垂坠，图案与流苏继续贴着旗布。这些形体细节属于应用造型，沿用既有来源和操作。见[造型与来源核查](../../../../docs/research/2026-12-13-forms-c.md)。

## 2026-12-12 器物显示

旗面以随展开移动的纤维衬出青绿褶皱，亮杏色包边和浅线结与暖色木杆分开。仅调整产品美术，文化说明与外链读取状态沿用原记录。见[本组核查](../../../../docs/research/2026-12-12-subjects-3.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 2026-11-05 固定布耳与收尾技术修复

本轮仅修复收尾时布面绕世界原点旋转、脱离横杆的问题。布旗由左布耳与右夹头共同固定，改为顶边位移为零、向自由下摆逐渐增加的布面形变；织边、原创纹样与流苏沿同一曲面移动。左右布耳、旗杆、横杆与木座保持连接，不把双点固定的布面作为单点摆锤。减少动态时无布面形变，原3秒／0.6秒计时、展开与安放动作及完成存档保持。

实际固定点：`banner-fixed-hem` 中心为旗杆局部 `(-.52, 1.78, .106)`；`banner-hem-tab` 为 `(.62, 1.78, .15)`。入座后对应世界坐标 `(.32, 2.60, .336)` 与 `(1.46, 2.60, .38)`，完整顶边也保持原位。回归使用真实布面顶点与世界矩阵检查，覆盖安放后、静看恢复、完成恢复及减少动态。

这是产品显示与连接关系的技术修复，未新增或改变器物、材料、文化动作、文字、寓意、来源分类或读取状态；沿用[既有介绍核查](../../../../docs/research/2026-10-20-scene-narratives-a.md#breton-banner)与[来源卡](../../../../content/traditions/breton-pardons.md)。技术验证不作为文化证据。下方收尾说明已同步为当前的顶边固定、自由下摆轻动。

## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽（`glow`）配合自由下摆轻动；顶边与左右布耳保持固定，布面不整体转动。该段累计活动时间为3秒，减少动态为0.6秒并关闭下摆形变；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`cloth`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源继续使用 `breton-pardons`，文化支持范围不变。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

A contemporary miniature flag-making tribute to the public preparation and banner imagery of Breton pardons. This is **not an actual pardon, a pilgrimage simulation, a church role, or an act granting absolution**. The sea-green cloth, small sun and wave decoration are original; no parish banner, saint image, coat of arms or national/regional flag is copied.

Read `content/traditions/breton-pardons.md` and viewed `breton-pardons.jpg` on 2026-10-13. The photo shows a flower-decorated devotional shelter and is contextual research only; it is neither a flag template nor a runtime asset. Verified the French Ministry of Culture's [La Bretagne, terre des pardons](https://www.culture.gouv.fr/thematiques/patrimoine-culturel-immateriel/vivre-le-patrimoine-culturel-immateriel/reportages/la-bretagne-terre-des-pardons), published 2025-09-08. It describes the living religious and community tradition, including banners in processions and volunteers preparing events. That source establishes cultural context only; the three-step miniature craft choreography here is our invention.

Physical sequence:

1. `banner-hem-tab` → `banner-crossbar-clip`: pull the actual cloth corner to the wooden crossbar's gold clip. The fabric's mesh vertices spread from accordion folds, carrying its sewn hems, original painted decoration and three tassels.
2. `banner-staff-grip` → `banner-stand-socket`: move the full staff and cloth assembly into the visible recessed wooden stand. The bottom of the pole contacts the socket floor; both the initial pole and stand base rest on the workbench.
3. Tap the staff or cloth for a quiet finish. No wish form or wish write.

Cues point to real visible meshes. Starts use the first visible mesh across the scene; drop checks exclude only the held subtree, preserving occlusion by all other objects. The cloth tab and staff settle on reaching their targets; quiet taps require less than 12 px maximum travel. The native action button follows the same checkpoints.

Narrow tests use real Three.js geometry, raycasting and interaction cues, replacing only the GPU rendering boundary. They cover cloth deformation and fixed attachment, support contact, source/destination occlusion, 320/390/1280 px cue projection, cancellation, capture loss, multiple pointers, host pause, blur, reduced motion, silent restores for checkpoints 0–3 and idempotent resource disposal. The root task owns full-suite, build and browser visual validation. No external asset is requested at runtime.

## 2026-10-20 当前介绍核查

已按实际器物与用户提示扩充介绍。原创太阳海浪布旗、横杆布耳、旗杆展座；展开扣杆→入座→静看。

核查重点：14世纪是文化部综述的发展背景，不是所有堂区同年创设。太阳海浪无统一宗教解释，桌上陈列不完成 pardon。

逐项证据、实际阅读位置和访问状态见[本轮介绍研究记录](../../../../docs/research/2026-10-20-scene-narratives-a.md#breton-banner)。


## 2026-10-26 当前跟手安放

本轮的物件搬运步骤改为拿住真实物件跟随手指，移到当前提示范围即自动落稳。不再以固定方向、最短拖距或必须松手判断摆放成功。同一根手指的后续移动与释放不操作下一步；取消只撤回尚未接受的拿取。键盘辅助、减少动画、旧检查点和原有文化语境保留。此前段落中关于这些搬运步骤的短拖、20%预览和松手才接受描述为旧实现，以本节为当前机制。屏幕落区、吸附和短程落稳是产品输入安排，不新增传统礼序、次数或功效。[逐步审阅和本轮验证](../../../../docs/research/2026-10-26-spatial-placement-audit-a.md)。


## 2026-10-28 光学材质技术更新

仅主布旗加入低强度漫透射与织纹，另外建立布面材质；布边、图案、余布、木杆与支座保留原材质。

本轮为材质显示层技术变化，纸、布与有机表面保持不透明；几何、原有配色/印字、动作、完成条件、来源字段、标题、技术 ID 和存档兼容性不变。文化影响沿用[本 README 既有来源核查与产品边界](README.md)，未新增材料出处、传统步骤或信仰功效主张；技术实现不作为文化证据。统一方案、已读技术来源与验证范围见[本轮接入记录](../../../../docs/research/2026-10-28-ritual-optics-integration.md)。
