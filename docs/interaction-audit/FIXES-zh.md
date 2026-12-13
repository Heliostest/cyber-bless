# 交互 B 修复明细（按仪式，中文）

分支 `feat/interaction-ab`（基于 master `0d894d21`）。A = 当前行为（默认），B = 修复后的行为；在开发者调试台的「Interaction A/B」切换，或加 `?interaction=B`。所有 B 修复都由 `isInteractionB()` 控制，A 不受影响。

来源：`fixes-shard-1.md`、`fixes-shard-2.md`、`fixes-shard-3.md`、`fixes-shared.md`；代码位置（file:line）取自审计原文 `shard-1.md`、`shard-2.md`、`shard-3.md` 中对应问题的引用（审计时的行号，基于 `0d894d21`）。

## 总览

| 严重程度 | 审计发现 | 单仪式修复 | 共用代码修复 | 修复总数 | 未改 |
|---|---:|---:|---:|---:|---:|
| 严重 | 9 | 4 | 5 | 9 | 0 |
| 高 | 33 | 33 | 0 | 33 | 0 |
| 中 | 148 | 124 | 23 | 147 | 1 |
| 低 | 22 | 16 | 5 | 21 | 1 |
| **合计** | **212** | **177** | **33** | **210** | **2** |

- 有单仪式记录的仪式：132 个，其中 131 个有 B 修复；`bonfim-ribbon` 的唯一单仪式问题未改，见该节。
- 只有共用修复、没有单仪式改动的仪式：25 个（见文末）。
- 三个分片各自给共用问题编号，所以 S 编号在不同分片之间含义不同；下文用「分片 N · Sx」区分。

## 共用手势代码修复

共用问题在三个分片中共列出 34 条，修复 33 条，未改 1 条（分片 2 · S12）。共用修复没有改动任何仪式文件或翻译目录。

### 分片 1 的共用问题

- **分片 1 · S1** · 类型：交互逻辑 · 严重程度：严重
  - 问题：手指一直按着时，自动结束可能卡在检查点 2
  - B 改动：只有同一命中层上的同步结束回调可以绕过指针占用；结束标记、活动时间计时、编辑和场景自身的检查仍然生效。
  - 代码：`quiet-ending.ts`；`pointer-guards.ts`；`object-pointer.ts`；`free-placement-pointer.ts`
  - 影响的仪式：`chinese-woodblock-print`、`croatian-licitar-heart`、`faroese-wool-knit`、`hungarian-embroidery-hoop`、`italian-ex-voto`、`lithuanian-straw-garden`、`ndebele-painted-house`、`omamori-cycle`、`polish-blessing-basket`、`polish-paper-cut`、`uzbek-clay-bowl`、`venetian-glass-bead`、`weifang-paper-kite`、`welsh-love-spoon`（14 个）
- **分片 1 · S2** · 类型：交互逻辑 · 严重程度：严重
  - 问题：在舞台外松手可能让拖动归属卡住
  - B 改动：给指针捕获加保护；在舞台外抬起或取消时，向本地拿起监听和拖动归属发送对应的取消。
  - 代码：`gestures/drag.ts`；`gestures/pointer-ownership.ts`
  - 影响的仪式：`shinto-torii`、`tanzaku-tanabata`（2 个）
- **分片 1 · S3** · 类型：交互逻辑 · 严重程度：中
  - 问题：拖动手柄接受重叠的触点
  - B 改动：拿起前过滤次要和非主指针的按下；触点重叠时取消，并要求这些触点都结束。
  - 代码：`gestures/drag.ts`；`gestures/pointer-ownership.ts`
  - 影响的仪式：`shinto-torii`、`tanzaku-tanabata`（2 个）
- **分片 1 · S4** · 类型：动作判断 · 严重程度：中
  - 问题：开头反向一下会让之后改正方向的拖动失败
  - B 改动：反向起步后，在恢复向前时扣除折返的部分；保留原来的净距离阈值。
  - 代码：`directional-drag.ts`
  - 影响的仪式：`bulgarian-survakane`、`chinese-diabolo`、`chinese-rattle-drum`、`english-hearth-bellows`、`faroese-wool-knit`、`french-coffee-mill`、`french-petanque`、`garden-croquet`、`german-nutcracker`、`ghanaian-oware`、`greek-new-year-pomegranate`、`hindu-coconut-offering`、`kitano-nadeushi`、`lao-baci-wrist`、`mongolian-ovoo`、`persian-esfand`、`spanish-castanets`、`ukrainian-didukh`、`valencian-folding-fan`、`venetian-glass-bead`、`weifang-paper-kite`（21 个）
- **分片 1 · S5** · 类型：动作判断 · 严重程度：中
  - 问题：拉满距离时不再检查路径
  - B 改动：拉满距离时同样检查横向偏移、折返和行程；笔直的超出仍然有效。
  - 代码：`directional-drag.ts`
  - 影响的仪式：`bulgarian-survakane`、`chinese-diabolo`、`chinese-rattle-drum`、`english-hearth-bellows`、`faroese-wool-knit`、`french-coffee-mill`、`french-petanque`、`garden-croquet`、`german-nutcracker`、`ghanaian-oware`、`greek-new-year-pomegranate`、`hindu-coconut-offering`、`kitano-nadeushi`、`lao-baci-wrist`、`mongolian-ovoo`、`persian-esfand`、`spanish-castanets`、`ukrainian-didukh`、`valencian-folding-fan`、`venetian-glass-bead`、`weifang-paper-kite`（21 个）
- **分片 1 · S6** · 类型：成功判定 · 严重程度：中
  - 问题：搬运落空后，提示可能留在屏幕外
  - B 改动：落空或查看后松手时，恢复上一个让投影握点至少在画布内 16 px 的姿势；不行则回到拿起姿势。
  - 代码：`pose-placement.ts`
  - 影响的仪式：`alasita-miniature-house`、`bulgarian-survakane`、`chinese-fu-paper`、`chinese-longevity-lock`、`greek-new-year-pomegranate`、`greek-vasilopita`、`persian-esfand`、`shichigosan-chitose-ame`、`turkish-nazar-bead`（9 个）
- **分片 1 · S7** · 类型：动作判断 · 严重程度：中
  - 问题：拿起用的点按也会接受完整的滑动
  - B 改动：任何超过 10 px 的移动之后都不再算拿起点按，松手时也一样。
  - 代码：`close-inspection.ts`
  - 影响的仪式：`alasita-miniature-house`、`chinese-fu-paper`、`chinese-longevity-lock`、`shichigosan-chitose-ame`、`turkish-nazar-bead`（5 个）
- **分片 1 · S8** · 类型：交互逻辑 · 严重程度：中
  - 问题：第二根手指会关闭整个特写查看
  - B 改动：取消环绕跟踪，但保留当前视图；暂停、主动退出和完全取消仍会还原视图。
  - 代码：`close-inspection.ts`；`object-pointer.ts`
  - 影响的仪式：`alasita-miniature-house`、`chinese-fu-paper`、`chinese-longevity-lock`、`shichigosan-chitose-ame`、`turkish-nazar-bead`（5 个）
- **分片 1 · S9** · 类型：交互逻辑 · 严重程度：中
  - 问题：两个触点可以完成单指笔画
  - B 改动：配对前检查该步骤是否支持查看；无效的配对在两指都抬起前一直拒绝。现有步骤通过放置提示表明可查看，调用方也可提供显式判定。
  - 代码：`free-placement-pointer.ts`；`placement-inspection.ts`
  - 影响的仪式：`bulgarian-survakane`、`greek-new-year-pomegranate`、`persian-esfand`（3 个）
- **分片 1 · S10** · 类型：动作指示 · 严重程度：低
  - 问题：就绪文字被复制到无关的动作上
  - B 改动：把就绪状态关联到被按下的提示，点按也一样；在网格外拿起握点时，使用最近的投影标记。
  - 代码：`scene-runtime/interaction-cues.ts`
  - 影响的仪式：`spanish-castanets`（1 个）
- **分片 1 · S11** · 类型：动作指示 · 严重程度：低
  - 问题：松手反馈在同一次移动中就消失了
  - B 改动：到达时显示目标 150 ms；只有就绪状态在当前事件后仍然保持，才发布松手文字。
  - 代码：`drop-feedback.ts`；`scene-runtime/interaction-cues.ts`
  - 影响的仪式：`croatian-licitar-heart`、`hungarian-embroidery-hoop`、`lithuanian-straw-garden`、`ndebele-painted-house`、`polish-blessing-basket`、`welsh-love-spoon`（6 个）
### 分片 2 的共用问题

- **分片 2 · S1** · 类型：交互逻辑 · 严重程度：严重
  - 问题：「完成」按钮在按下过程中把自己禁用了
  - B 改动：单独跟踪按钮按下（包括子元素文字），不把它报成物体忙碌；保留点击保护、多指锁定和已接受放置的锁定。
  - 代码：`object-pointer.ts`
  - 影响的仪式：`czech-wooden-ratchet`、`estonian-village-swing`、`finnish-kantele`、`german-jumping-jack`、`malawi-sansi`（5 个）
- **分片 2 · S2** · 类型：交互逻辑 · 严重程度：严重
  - 问题：手指一直按着时，自动结束会卡住，直到重新挂载
  - B 改动：最后一次按住或页面上无关的按压期间，计时器也能完成，同时不清除物理归属。
  - 代码：`quiet-ending.ts`；`pointer-guards.ts`；`object-pointer.ts`；`free-placement-pointer.ts`
  - 影响的仪式：`andalusian-ceramic-tile`、`bai-indigo-cloth`、`catalan-festival-giant`、`dalarna-wooden-horse`、`fijian-woven-fan`、`hongsheng-red-string`、`minangkabau-spinning-top`、`peruvian-engraved-gourd`、`sicilian-painted-cart`、`slovak-wire-bird`、`turkish-ebru-paper`（11 个）
- **分片 2 · S3** · 类型：动作判断 · 严重程度：中
  - 问题：拖得更长会绕过路径校验
  - B 改动：去掉拉满距离的捷径，允许反向起步后改正方向，同时保留净距离和横向限制。
  - 代码：`directional-drag.ts`
  - 影响的仪式：`chinowa-kuguri`、`czech-wooden-ratchet`、`estonian-village-swing`、`finnish-kantele`、`german-jumping-jack`、`indian-charkha`、`japanese-daruma-otoshi`、`japanese-shishi-odoshi`、`korean-yutnori`、`lam-tsuen-wishing-tree`、`malawi-sansi`、`nanakusa-gayu`、`peruvian-engraved-gourd`、`scottish-plunge-churn`、`tamagushi-offering`、`turkish-ebru-paper`、`udo-undama`、`welsh-drop-spindle`、`yusheng-lohei`（19 个）
- **分片 2 · S4** · 类型：成功判定 · 严重程度：中
  - 问题：是否穿过吸附目标取决于事件间隔
  - B 改动：在有效的投影握点之间检查最近的点，在平面上重放带偏移的手指位置，并检查边界、离开和两条深度射线；中断或采样无效时清除历史。
  - 代码：`pose-placement.ts`
  - 影响的仪式：`chinese-steelyard`、`hiiragi-iwashi`、`japanese-daruma-otoshi`、`japanese-hamaya`、`japanese-kadomatsu`、`japanese-kumade`、`japanese-shishi-odoshi`、`kameido-usokae`、`korean-sotdae`、`korean-yutnori`、`mochigase-nagashibina`、`nanakusa-gayu`、`neapolitan-cornicello`、`paper-pinwheel`、`romanian-martisor`、`rosh-hashanah-apple-honey`、`russian-matryoshka`、`tamagushi-offering`、`udo-undama`、`vietnamese-bamboo-dragonfly`、`zeniarai-coin-washing`（21 个）
- **分片 2 · S5** · 类型：动作指示 · 严重程度：中
  - 问题：双指帮助没有说明两指应从哪里开始
  - B 改动：显示现有的已翻译说明：用两根手指拖动物体；同一物体的命中测试不变。
  - 代码：`placement-inspection.ts`
  - 影响的仪式：`japanese-hamaya`、`japanese-kadomatsu`、`kameido-usokae`、`korean-sotdae`、`mochigase-nagashibina`、`romanian-martisor`、`udo-undama`（7 个）
- **分片 2 · S6** · 类型：动作判断 · 严重程度：低
  - 问题：长距离拖动也会触发点按查看
  - B 改动：进入特写前要求最大偏移不超过 10 px。
  - 代码：`close-inspection.ts`
  - 影响的仪式：`furin-wind-chime`、`japanese-hamaya`、`japanese-kadomatsu`、`korean-sotdae`、`mochigase-nagashibina`、`romanian-martisor`（6 个）
- **分片 2 · S7** · 类型：动作判断 · 严重程度：中
  - 问题：只在松手时才送达的滑动会丢失
  - B 改动：倾斜和旋转在松手时对发生变化的归属终点采样一次；小于 12 px 的仅松手移动保留给点按。
  - 代码：`gestures/tilt.ts`；`gestures/spin.ts`
  - 影响的仪式：`furin-wind-chime`、`tibetan-wheel`（2 个）
- **分片 2 · S8** · 类型：交互逻辑 · 严重程度：中
  - 问题：捕获失败后，在舞台外松手可能让手势一直被占用
  - B 改动：处理捕获缺失、抛错和无效的情况；在舞台外结束、禁用或失焦时取消对应的本地和手势状态，销毁时移除兜底监听。
  - 代码：`gestures/pointer-ownership.ts`；`gestures/drag.ts`；`gestures/tilt.ts`；`gestures/spin.ts`
  - 影响的仪式：`celtic-folk-spring`、`furin-wind-chime`、`tibetan-wheel`（3 个）
- **分片 2 · S9** · 类型：动作指示 · 严重程度：低
  - 问题：松手提示还没画出来就被清除了
  - B 改动：交接前先发出到达信号，并保留 150 ms 的目标标记；真正需要松手的环节才延后显示松手提示。
  - 代码：`drop-feedback.ts`；`scene-runtime/interaction-cues.ts`
  - 影响的仪式：`andalusian-ceramic-tile`、`bai-indigo-cloth`、`sicilian-painted-cart`（3 个）
- **分片 2 · S10** · 类型：交互逻辑 · 严重程度：中
  - 问题：尺寸变化可能在没有松手的情况下重置手中的物体
  - B 改动：尺寸未变时跳过；真正改变尺寸时，在相机重新适配采样脚本姿势之前，先取消当前抓取。
  - 代码：`procedural-kit.ts`；`pointer-guards.ts`；`object-pointer.ts`；`free-placement-pointer.ts`
  - 影响的仪式：`japanese-daruma-otoshi`、`japanese-kumade`、`japanese-shishi-odoshi`、`neapolitan-cornicello`、`russian-matryoshka`、`tamagushi-offering`、`zeniarai-coin-washing`（7 个）
- **分片 2 · S11** · 类型：动作指示 · 严重程度：中
  - 问题：本地化包装会冻结主护符标记
  - B 改动：转发实时的优先级和紧凑状态，使选择变化时能切换完整指引。
  - 代码：`scene-localization.ts`
  - 影响的仪式：`milagros`（1 个）
- **未改** · **分片 2 · S12** · 类型：交互逻辑 · 严重程度：中
  - 问题：完成三下后恢复，完成按钮不显示
  - B 改动：未改。检查点 2 同时表示「两下」和「一轮已完成」，只有各个场景知道下一阶段和能否完成；保存和恢复需要改动共用代码之外的场景。
  - 代码：`czech-wooden-ratchet/scene.ts`；`estonian-village-swing/scene.ts`；`german-jumping-jack/scene.ts（未改动）`
  - 影响的仪式：`czech-wooden-ratchet`、`estonian-village-swing`、`german-jumping-jack`（3 个）
- **分片 2 · S13** · 类型：成功判定 · 严重程度：中
  - 问题：已捕获的指针在远离舞台处松手也会推进方向步骤
  - B 改动：转发超出舞台 16 px 以上的移动或松手前先取消；保留舞台内的最后一个采样点。
  - 代码：`pointer-guards.ts`；`object-pointer.ts`；`free-placement-pointer.ts`
  - 影响的仪式：`chinowa-kuguri`、`czech-wooden-ratchet`、`estonian-village-swing`、`finnish-kantele`、`german-jumping-jack`、`indian-charkha`、`japanese-daruma-otoshi`、`japanese-shishi-odoshi`、`korean-yutnori`、`lam-tsuen-wishing-tree`、`malawi-sansi`、`nanakusa-gayu`、`peruvian-engraved-gourd`、`scottish-plunge-churn`、`tamagushi-offering`、`turkish-ebru-paper`、`udo-undama`、`welsh-drop-spindle`、`yusheng-lohei`（19 个）
### 分片 3 的共用问题

- **分片 3 · S1** · 类型：交互逻辑 · 严重程度：严重
  - 问题：一直按着的指针可能吞掉唯一一次完成回调
  - B 改动：把占用例外限定在一个图层和一次同步计时回调内；保留暂停、恢复和重新进入的行为。
  - 代码：`quiet-ending.ts`；`pointer-guards.ts`；`object-pointer.ts`；`free-placement-pointer.ts`
  - 影响的仪式：`aland-votive-ship`、`amazigh-woven-rug`、`barcelos-clay-rooster`、`basque-sunflower`、`blang-tea`、`breton-banner`、`chinese-incense`、`chinese-shadow-puppet`、`czech-bead-star`、`czech-pilgrim-journal`、`finnish-birch-basket`、`niue-shell-necklace`、`purepecha-copper-bowl`、`sorbian-painted-egg`、`votive-candle-catholic`（15 个）
- **分片 3 · S2** · 类型：动作判断 · 严重程度：中
  - 问题：反向起步 25 px 会让改正后的笔画不被计数
  - B 改动：允许越过起点后恢复，并在反向边界使用相同的亚像素误差值。
  - 代码：`directional-drag.ts`
  - 影响的仪式：`bonfim-ribbon`、`chinese-shadow-puppet`、`finnish-virpominen`、`irish-bodhran`、`japanese-kendama`、`japanese-koinobori`、`kagami-biraki-sake`、`mexican-metate`、`mexican-molinillo`、`mexican-tortilla-press`、`mezuzah-doorpost`、`polish-oplatek-sharing`、`puerto-rican-guiro`、`setsubun-mamemaki`、`sri-lankan-bodhi-puja`、`sternsinger-house-blessing`、`thai-songkran-elders`（17 个）
- **分片 3 · S3** · 类型：动作判断 · 严重程度：中
  - 问题：60 px 的捷径会接受大幅横向偏移
  - B 改动：即使拉满距离，也检查最大横向距离和路径长度。
  - 代码：`directional-drag.ts`
  - 影响的仪式：`bonfim-ribbon`、`chinese-shadow-puppet`、`finnish-virpominen`、`irish-bodhran`、`japanese-kendama`、`japanese-koinobori`、`kagami-biraki-sake`、`mexican-metate`、`mexican-molinillo`、`mexican-tortilla-press`、`mezuzah-doorpost`、`polish-oplatek-sharing`、`puerto-rican-guiro`、`setsubun-mamemaki`、`sri-lankan-bodhi-puja`、`sternsinger-house-blessing`、`thai-songkran-elders`（17 个）
- **分片 3 · S4** · 类型：动作判断 · 严重程度：中
  - 问题：快速放置可能在两个事件之间穿过目标
  - B 改动：接受舞台内、超出不超过 40 px 的扫过式到达，并从插值姿势收尾。
  - 代码：`pose-placement.ts`
  - 影响的仪式：`balinese-canang-sari`、`chinese-tangram`、`fgs-buddha-bathing`、`finnish-virpominen`、`horseshoe-doorway-luck`、`kagami-biraki-sake`、`polish-oplatek-sharing`、`sternsinger-house-blessing`、`tibetan-water-bowls`、`vietnamese-five-fruit-tray`、`votive-candle-catholic`（11 个）
- **分片 3 · S5** · 类型：交互逻辑 · 严重程度：中
  - 问题：抬指时 1 px 的抖动会把查看切回放置
  - B 改动：从重新基准的位置移动 6 px 后才回到平移；更小的松手位移按查看结束处理。
  - 代码：`free-placement-pointer.ts`
  - 影响的仪式：`balinese-canang-sari`、`chinese-ruyi-scepter`、`czech-bead-star`、`lanna-sand-pagoda`、`pucara-rooftop-bulls`、`scottish-first-footing`、`thai-songkran-elders`、`tibetan-khata-greeting`（8 个）
- **分片 3 · S6** · 类型：触控容差 · 严重程度：中
  - 问题：旧的拖动和倾斜逻辑假定捕获总能成功
  - B 改动：给捕获加保护，在舞台外抬起或取消时取消对应的归属。
  - 代码：`gestures/pointer-ownership.ts`；`gestures/drag.ts`；`gestures/tilt.ts`
  - 影响的仪式：`crane`、`lantern`、`slavic-wreath`、`theravada-water`、`yeondeunghoe`（5 个）
- **分片 3 · S7** · 类型：动作判断 · 严重程度：中
  - 问题：只在松手时才送达的竖直滑动会丢失
  - B 改动：对一次有意的划动，使用变化后的松手 Y 坐标一次，并保留按住时长检查。
  - 代码：`gestures/tilt.ts`
  - 影响的仪式：`theravada-water`、`yeondeunghoe`（2 个）
- **分片 3 · S8** · 类型：动作判断 · 严重程度：中
  - 问题：长距离拖动可能被当作点按打开特写
  - B 改动：使用与其他查看相同的 10 px 拿取限制；查看器内的环绕仍不受限制。
  - 代码：`close-inspection.ts`
  - 影响的仪式：`chinese-ruyi-scepter`、`lanna-sand-pagoda`、`pucara-rooftop-bulls`、`scottish-first-footing`（4 个）
- **分片 3 · S9** · 类型：动作指示 · 严重程度：低
  - 问题：自动放置会在松手提示出现前把它清除
  - B 改动：即使原提示消失，也保留短暂的到达高亮；减少动态效果时使用静态标记。
  - 代码：`drop-feedback.ts`；`scene-runtime/interaction-cues.ts`
  - 影响的仪式：`barcelos-clay-rooster`、`bokjori`、`chinese-incense`、`phuang-malai`、`sorbian-painted-egg`（5 个）
- **分片 3 · S10** · 类型：动作指示 · 严重程度：中
  - 问题：可见的辅助按钮标签看不出点按会做什么
  - B 改动：在「辅助」旁边显示本地化的动作，允许换行；保留无障碍名称、最小点击尺寸和显式按钮标签。
  - 代码：`scene-localization.ts`
  - 影响的仪式：分片 3 全部 52 个仪式（显示标准辅助按钮时）

## 各仪式的 B 改动

## aland-votive-ship

- 类型：触控容差 · 严重程度：中 · 问题：允许的桅杆抓握位置可能对不上标记的插口 · B 改动：按桅杆抓取偏移量平移插口指引，并标出随桅杆移动的下端锚点 · `packages/scenes/src/aland-votive-ship/scene.ts:974-975`；`packages/scenes/src/aland-votive-ship/scene.ts:992-1006`；`packages/scenes/src/aland-votive-ship/scene.ts:1010-1014`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## amazigh-woven-rug

- 类型：成功判定 · 严重程度：中 · 问题：4 px 的微调就可能算作一次编织 · B 改动：要求移动 10 px，并把梭子到位范围限制为投影间距的 42%，上限 22 px · `packages/scenes/src/amazigh-woven-rug/scene.ts:603-604`；`packages/scenes/src/amazigh-woven-rug/scene.ts:622-625`；`packages/scenes/src/amazigh-woven-rug/scene.ts:637-646`；`packages/scenes/src/touch-target.ts:59`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## andalusian-ceramic-tile

- 类型：成功判定 · 严重程度：中 · 问题：支架在离放置标记还很远时就接管了面板 · B 改动：把框架握点的到位范围限制在距标记座位 22 px 以内，保留原有的可见表面检查 · `packages/scenes/src/andalusian-ceramic-tile/scene.ts:112-113,132-146,154-158`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2、分片 2 · S9

## bai-indigo-cloth

- 类型：成功判定 · 严重程度：高 · 问题：拿起时的抖动就可能开始漂洗 · B 改动：要求净移动 10 px，并把水面扩展范围限制为投影间距的四分之一，保留两项深度检查 · `packages/scenes/src/bai-indigo-cloth/scene.ts:1044-1045,1065-1068,1158-1166,1194-1195`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2、分片 2 · S9

## balinese-canang-sari

- 类型：交互逻辑 · 严重程度：中 · 问题：第二根手指会让平移卡住，却不能旋转 · B 改动：花朵上的双指触控取消，直到两指都抬起；拿着托盘时可进行绕竖直轴的旋转查看 · `packages/scenes/src/balinese-canang-sari/scene.ts:44-53`；`packages/scenes/src/balinese-canang-sari/scene.ts:57-70`；`packages/scenes/src/balinese-canang-sari/scene.ts:75-77`；`packages/scenes/src/free-placement-pointer.ts:49-58`；`packages/scenes/src/free-placement-pointer.ts:78-84`
- 类型：动作指示 · 严重程度：低 · 问题：取消托盘操作后会恢复已过时的拿起提示 · B 改动：取消时恢复当前的托盘放置提示 · `packages/scenes/src/balinese-canang-sari/scene.ts:15-16`；`packages/scenes/src/balinese-canang-sari/scene.ts:45-53`；`packages/scenes/src/balinese-canang-sari/scene.ts:67-77`
- 另受共用修复影响：分片 3 · S4、分片 3 · S5；分片 3 · S10（适用于分片 3 全部仪式）

## barcelos-clay-rooster

- 类型：成功判定 · 严重程度：高 · 问题：画笔移动 6 px 就能给公鸡上色 · B 改动：把手柄指引对齐到笔尖；要求移动 12 px，并命中可见的上色区域（容差 18 px） · `packages/scenes/src/barcelos-clay-rooster/scene.ts:23`；`packages/scenes/src/barcelos-clay-rooster/scene.ts:221-227`；`packages/scenes/src/barcelos-clay-rooster/scene.ts:242-247`；`packages/scenes/src/barcelos-clay-rooster/scene.ts:251-262`
- 另受共用修复影响：分片 3 · S1、分片 3 · S9；分片 3 · S10（适用于分片 3 全部仪式）

## blang-tea

- 类型：触控容差 · 严重程度：中 · 问题：抓把手偏离中心时，会对不上指示的倒茶位置 · B 改动：把抓取偏移量计入倒茶指引，拿着时标出壶嘴 · `packages/scenes/src/blang-tea/scene.ts:582-587`；`packages/scenes/src/blang-tea/scene.ts:612-614`；`packages/scenes/src/blang-tea/scene.ts:625-640`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## bonfim-ribbon

- **未改** · 类型：动作指示 · 严重程度：低 · 问题：正常游玩时，交替拉动的方向只靠一个小箭头表示 · 原因：简短的「向左拉／向右拉」动作文字需要在共用 i18n 目录中新增翻译 · `packages/scenes/src/bonfim-ribbon/scene.ts:12-14`；`packages/scenes/src/bonfim-ribbon/scene.ts:40-41`；`packages/scenes/src/bonfim-ribbon/scene.ts:74-84`；`packages/scenes/src/bonfim-ribbon/scene.ts:96-102`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## brat-bride-cloth

- 类型：动作指示 · 严重程度：高 · 问题：单个向右箭头掩盖了这是一个覆盖整片区域的任务 · B 改动：显示双向来回擦拭的反馈，以及相对 82% 目标的实时覆盖率；把提示移到覆盖最少的一条 · `packages/scenes/src/brat-bride-cloth/scene.ts:13-16`；`packages/scenes/src/brat-bride-cloth/scene.ts:77-89`；`packages/scenes/src/brat-bride-cloth/scene.ts:210-231`；`packages/scenes/src/brat-bride-cloth/cloth-smoothing.ts:470-495`；`packages/scenes/src/brat-bride-cloth/cloth-smoothing.ts:536-545`
- 类型：动作判断 · 严重程度：中 · 问题：快速划过布边的一笔可能什么都涂不上 · B 改动：把线段裁剪到布料范围内；取消或在画布外松手时仍按原逻辑回滚 · `packages/scenes/src/brat-bride-cloth/scene.ts:195-215`；`packages/scenes/src/brat-bride-cloth/scene.ts:225-231`
- 另受共用修复影响：分片 3 · S10（适用于分片 3 全部仪式）

## breton-banner

- 类型：触控容差 · 严重程度：低 · 问题：旗杆握点的拿取余量不对称 · B 改动：把握点标记下移到缠绕后的旗杆上，同时不忽略布料 · `packages/scenes/src/breton-banner/scene.ts:511-512`；`packages/scenes/src/breton-banner/scene.ts:530-548`；`packages/scenes/src/breton-banner/scene.ts:550-564`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## bulgarian-survakane

- 类型：动作指示 · 严重程度：低 · 问题：取消后会恢复已过时的拿起说明 · B 改动：取消时恢复映射后的放置提示和双指帮助 · `packages/scenes/src/bulgarian-survakane/scene.ts:15-16,45-53,78-87`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5、分片 1 · S6、分片 1 · S9

## catalan-festival-giant

- 类型：成功判定 · 严重程度：中 · 问题：平台接受只搬运了一部分的放置 · B 改动：在原有可见性检查之外，要求抬起的握点位于距标记桩中心 22 px 以内 · `packages/scenes/src/catalan-festival-giant/scene.ts:364-366,382-398`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2

## celtic-folk-spring

- 类型：交互逻辑 · 严重程度：高 · 问题：未捕获指针的井沿按压可能卡住鞠躬 · B 改动：捕获井沿按压；即使没有捕获，也取消与之匹配的画布外松手 · `packages/scenes/src/celtic-folk-spring/scene.ts:365-382,388,402-427,445-462,505-514`
- 类型：交互逻辑 · 严重程度：中 · 问题：按住的井沿点按也可能放下信物 · B 改动：阶段切换或出现第二个按下时取消井沿点按；只有鞠躬能在井沿松手时完成 · `packages/scenes/src/celtic-folk-spring/scene.ts:333-351,365-370,377-388,402-410,427-440`
- 类型：动作指示 · 严重程度：低 · 问题：陀螺仪保持的反馈可能在保持结束后仍然显示 · B 改动：显示 800 ms 的保持进度，设备离开倾斜阈值时撤掉；完成仍由陀螺仪辅助逻辑负责 · `packages/scenes/src/celtic-folk-spring/scene.ts:18-21,255-261,427-440`；`packages/gestures/src/gyro.ts:54-72`
- 类型：触控容差 · 严重程度：中 · 问题：信物的拿取范围会随投影网格一起缩小 · B 改动：触摸、归属和拖动统一使用一个考虑可见性的 20 px 信物判定 · `packages/scenes/src/celtic-folk-spring/scene.ts:183-200,300-307,382-388,447-450`
- 另受共用修复影响：分片 2 · S8

## chinese-diabolo

- 类型：动作指示 · 严重程度：中 · 问题：没有提示拉到一半就已足够 · B 改动：只在当前操作的那根杆上显示就绪，松手或取消时重置 · `packages/scenes/src/chinese-diabolo/scene.ts:59-60,83-95,97-104`；`packages/scenes/src/directional-drag.ts:33-45`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## chinese-fu-paper

- 类型：触控容差 · 严重程度：中 · 问题：旧存档恢复后的放置间距很短，导致纸张目标范围缩小 · B 改动：从恢复后的拿起姿势测量最后一次搬运，按间距计算半径，上限 22 px · `packages/scenes/src/chinese-fu-paper/scene.ts:47-49,59-72`；`packages/scenes/src/chinese-fu-paper/model.ts:285-292,307`；`packages/scenes/src/pose-placement.ts:98-105,121-126`
- 另受共用修复影响：分片 1 · S6、分片 1 · S7、分片 1 · S8

## chinese-longevity-lock

- 类型：触控容差 · 严重程度：中 · 问题：旧存档恢复后的放置间距很短，导致底板目标范围缩小 · B 改动：从恢复后的拿起姿势测量最后一次搬运，按间距计算半径，上限 22 px · `packages/scenes/src/chinese-longevity-lock/scene.ts:46-51,70-83`；`packages/scenes/src/chinese-longevity-lock/model.ts:489-501`；`packages/scenes/src/pose-placement.ts:98-105,121-126`
- 另受共用修复影响：分片 1 · S6、分片 1 · S7、分片 1 · S8

## chinese-rattle-drum

- 类型：交互逻辑 · 严重程度：中 · 问题：恢复进度会改变下一次敲鼓 · B 改动：通过场景 variant 保存计数和下一次敲击；旧存档的检查点 2 从第一次敲击恢复 · `packages/scenes/src/chinese-rattle-drum/scene.ts:13-18,87-90,94-98,137-138`
- 类型：交互逻辑 · 严重程度：中 · 问题：完整敲完一拍后，下一拍会被延迟 · B 改动：按剩余行程比例收尾，最短 100 ms；辅助播放保持完整时长 · `packages/scenes/src/chinese-rattle-drum/scene.ts:48,74-81,87-88,94-99,117,152`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## chinese-ruyi-scepter

- 类型：交互逻辑 · 严重程度：中 · 问题：按在空白处也会让如意抬起 · B 改动：只在抓取被接受时播放抬起动画；所有结束路径都会清除该状态 · `packages/scenes/src/chinese-ruyi-scepter/scene.ts:73-78`；`packages/scenes/src/chinese-ruyi-scepter/scene.ts:138-145`；`packages/scenes/src/chinese-ruyi-scepter/scene.ts:163-167`；`packages/scenes/src/free-placement-pointer.ts:45-49`；`packages/scenes/src/free-placement-pointer.ts:63-70`；`packages/scenes/src/free-placement-pointer.ts:166`
- 另受共用修复影响：分片 3 · S5、分片 3 · S8；分片 3 · S10（适用于分片 3 全部仪式）

## chinese-shadow-puppet

- 类型：动作判断 · 严重程度：中 · 问题：用最大位移代替了笔画长度 · B 改动：笔画累加各段长度，点按仍用最大位移判断 · `packages/scenes/src/chinese-shadow-puppet/scene.ts:301`；`packages/scenes/src/chinese-shadow-puppet/scene.ts:317-333`；`packages/scenes/src/directional-drag.ts:40-48`
- 另受共用修复影响：分片 3 · S1、分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## chinese-steelyard

- 类型：动作指示 · 严重程度：高 · 问题：提环一开始就落在自己的终点上 · B 改动：显示一个固定的、距起点 28 px 的上提路径点，并配上已翻译的上提和放回动作说明；越过离开阈值后切换回原位标记 · `packages/scenes/src/chinese-steelyard/scene.ts:15-19,49-62,71-74`；`packages/scenes/src/chinese-steelyard/model.ts:24,34`；`packages/scenes/src/pose-placement.ts:93,123-126,138-142`
- 类型：动作判断 · 严重程度：中 · 问题：滑轨忽略侧向偏移和边界 · B 改动：接受滑轨移动或松手前，检查舞台边界和 24 px 的垂直偏差 · `packages/scenes/src/chinese-steelyard/scene.ts:58-60,71-74`
- 另受共用修复影响：分片 2 · S4

## chinese-suanpan

- 类型：触控容差 · 严重程度：高 · 问题：离标记只差 4 px 就点不中算珠 · B 改动：保留直接命中，并允许在 22 px 内拾取可见算珠，同时检查相邻算珠和档位 · `packages/scenes/src/chinese-suanpan/scene.ts:43-50,68-75,105-116`
- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的滑动也会拨动算珠 · B 改动：沿轴向为主移动 8 px 后锁定，横向偏移超过 12 px 则拒绝 · `packages/scenes/src/chinese-suanpan/scene.ts:53-63,73-82`

## chinese-tangram

- 类型：触控容差 · 严重程度：中 · 问题：小块没有拿取余量 · B 改动：保留精确的拼块命中，并增加 18 px 的、考虑遮挡的拿取容差 · `packages/scenes/src/chinese-tangram/scene.ts:37-47`；`packages/scenes/src/chinese-tangram/scene.ts:56-60`
- 另受共用修复影响：分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## chinese-woodblock-print

- 类型：动作判断 · 严重程度：中 · 问题：快速拓印会丢失第一段在纸上的移动 · B 改动：从拿起开始累计可见的纸上移动，裁剪到舞台范围内，并按不超过 4 px 的间隔采样 · `packages/scenes/src/chinese-woodblock-print/scene.ts:607-617,638-647,651-660,673-678`
- 类型：动作判断 · 严重程度：低 · 问题：以横向为主的移动也能揭起印品 · B 改动：把揭起时的最大横向偏移限制为 22 px 与向上位移 60% 中的较大者 · `packages/scenes/src/chinese-woodblock-print/scene.ts:587,647,653-654`
- 另受共用修复影响：分片 1 · S1

## chinowa-kuguri

- 类型：动作指示 · 严重程度：低 · 问题：每次五秒的穿过过程没有时间提示 · B 改动：每次五秒穿过期间显示被动进度，结束时隐藏 · `packages/scenes/src/chinowa-kuguri/scene.ts:19,47,76-80,88-90,98-103,133-137`
- 另受共用修复影响：分片 2 · S3、分片 2 · S13

## clootie-well-rag

- 类型：触控容差 · 严重程度：高 · 问题：在矮画布上，树枝要求精确对准 · B 改动：在原有网格命中之外，给手中的把手至少 16 px 的树枝半径 · `packages/scenes/src/clootie-well-rag/scene.ts:475-477,504-507,845-853,862-887`

## crane

- 类型：动作判断 · 严重程度：中 · 问题：移动很长一段也可能被算作折纸点按 · B 改动：最大移动达到 12 px 时不再算折纸点按，拿起逻辑不变 · `packages/scenes/src/crane/scene.ts:325-333`；`packages/scenes/src/crane/scene.ts:347-365`
- 类型：交互逻辑 · 严重程度：中 · 问题：折到一半离开会丢失最多三次已完成的折叠 · B 改动：通过场景 variant 只保存已定型的纸形；恢复时先恢复纸形再摆放纸张 · `packages/scenes/src/crane/scene.ts:58-60`；`packages/scenes/src/crane/scene.ts:313-317`；`packages/scenes/src/crane/scene.ts:325-334`；`packages/scenes/src/crane/scene.ts:438-441`；`packages/scenes/src/crane/scene.ts:467-470`；`packages/scenes/src/crane/fold-kinematics.ts:101`；`packages/scenes/src/contract.ts:25-26`
- 类型：动作指示 · 严重程度：低 · 问题：折纸指引没有显示四次点按的计数 · B 改动：在本地化提示后追加数字折叠计数 · `packages/scenes/src/crane/scene.ts:51-60`；`packages/scenes/src/crane/scene.ts:130-145`；`packages/scenes/src/crane/scene.ts:274-278`；`packages/scenes/src/crane/scene.ts:467-470`
- 另受共用修复影响：分片 3 · S6；分片 3 · S10（适用于分片 3 全部仪式）

## croatian-licitar-heart

- 类型：成功判定 · 严重程度：高 · 问题：原地不动的点按也会涂上糖霜 · B 改动：要求移动 8 px，且裱花袋握点与爱心标记的间距在初始间距的 42% 以内，上限 22 px · `packages/scenes/src/croatian-licitar-heart/scene.ts:146-147,168-176,184-193`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 1 · S1、分片 1 · S11

## czech-bead-star

- 类型：交互逻辑 · 严重程度：低 · 问题：配置的旋转阶段没有可交互的时间段 · B 改动：保留自动发光；组装完成后禁用无法触达的旋转提示、查看帮助和指针输入 · `packages/scenes/src/czech-bead-star/scene.ts:17`；`packages/scenes/src/czech-bead-star/scene.ts:137-138`；`packages/scenes/src/czech-bead-star/scene.ts:182-193`；`packages/scenes/src/czech-bead-star/scene.ts:204-214`；`packages/scenes/src/czech-bead-star/scene.ts:223-231`；`packages/scenes/src/quiet-ending.ts:66-85`；`packages/scene-runtime/src/interaction-cues.ts:76-83`；`packages/app/src/style.css:4199-4200`
- 另受共用修复影响：分片 3 · S1、分片 3 · S5；分片 3 · S10（适用于分片 3 全部仪式）

## czech-pilgrim-journal

- 类型：动作判断 · 严重程度：中 · 问题：完全打开的封面可能弹回合上 · B 改动：接受在边界内、翻开至少 95%、竖直偏移不超过 32 px 的封面 · `packages/scenes/src/czech-pilgrim-journal/scene.ts:119-120`；`packages/scenes/src/czech-pilgrim-journal/scene.ts:137-141`；`packages/scenes/src/czech-pilgrim-journal/scene.ts:149-159`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## czech-wooden-ratchet

- 类型：触控容差 · 严重程度：中 · 问题：框架没有拿取余量 · B 改动：保留直接拿取，并在握点上允许 18 px 的、考虑遮挡的余量 · `packages/scenes/src/czech-wooden-ratchet/scene.ts:48-54,61-64`
- 另受共用修复影响：分片 2 · S1、分片 2 · S3、分片 2 · S13
- 另有共用问题 **分片 2 · S12**（完成三下后恢复，完成按钮不显示）：**未改**。

## dalarna-wooden-horse

- 类型：触控容差 · 严重程度：中 · 问题：两个落点都缺少竖直方向的容差 · B 改动：允许 16 px 的可见鞍座或底座余量，只忽略手中的物体 · `packages/scenes/src/dalarna-wooden-horse/scene.ts:377-379,399-409,413-425`
- 另受共用修复影响：分片 2 · S2

## daruma-eye-painting

- 类型：动作判断 · 严重程度：高 · 问题：从人偶上开始滑动，不用画笔也能画上眼睛 · B 改动：区分画笔笔画、匹配的眼睛点按和回访确认；移动达到 12 px 时点按作废 · `packages/scenes/src/daruma-eye-painting/scene.ts:423-428`；`packages/scenes/src/daruma-eye-painting/scene.ts:585-594`；`packages/scenes/src/daruma-eye-painting/scene.ts:602-615`；`packages/scenes/src/daruma-eye-painting/scene.ts:619-631`
- 类型：成功判定 · 严重程度：中 · 问题：点按级别的微小移动就能把人偶放好 · B 改动：提高拿起时的高度，并要求向下移动 12 px 才能放置 · `packages/scenes/src/daruma-eye-painting/scene.ts:409-413`；`packages/scenes/src/daruma-eye-painting/scene.ts:448-452`；`packages/scenes/src/daruma-eye-painting/scene.ts:615-628`；`packages/scenes/src/pose-placement.ts:98-105`；`packages/scenes/src/pose-placement.ts:123-126`
- 另受共用修复影响：分片 3 · S10（适用于分片 3 全部仪式）

## diya-oil-lamp

- 类型：动作判断 · 严重程度：中 · 问题：扫过灯芯时可能丢失所有经过的灯芯 · B 改动：用相邻采样点扫过可见灯芯区域，预览火焰，并在舞台内松手时提交经过的灯芯 · `packages/scenes/src/diya-oil-lamp/scene.ts:24-26,552-559,616-626,707,717-721,748-750`
- 类型：成功判定 · 严重程度：高 · 问题：油灯可以在没有真正画完的情况下完成一个可见的圆 · B 改动：显示和判定吸附到同一个圆环；偏离轨道时强调指引，超过终点时放大收尾点 · `packages/scenes/src/diya-oil-lamp/scene.ts:31-35,589-591,722-735,751-755`；`packages/scenes/src/path-sweep.ts:10-27`

## ema-votive-plaque

- 类型：交互逻辑 · 严重程度：中 · 问题：翻转过程中就能开始悬挂 · B 改动：翻转结束前，悬挂、书写、辅助和指引都不可用 · `packages/scenes/src/ema-votive-plaque/scene.ts:190-202,278-286,306-325,343-352,383-391`；`packages/app/src/scene-experience.tsx:70`
- 类型：触控容差 · 严重程度：中 · 问题：在 700 px 宽的舞台上，轻轻翻转需要 98 px · B 改动：预览和松手统一使用一个按宽度计算、上限 64 px 的距离 · `packages/scenes/src/ema-votive-plaque/scene.ts:21,284-286,292-296`

## english-hearth-bellows

- 类型：交互逻辑 · 严重程度：中 · 问题：风箱在一次完整推拉结束时会停顿 · B 改动：按剩余行程比例收尾，最短 100 ms；辅助播放保持完整时长 · `packages/scenes/src/english-hearth-bellows/scene.ts:43,62-68,74-75,80-89,119`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## estonian-village-swing

- 类型：触控容差 · 严重程度：中 · 问题：在矮画布上，前木板很难点中 · B 改动：保留直接拿取，并在前木板上允许 18 px 的、考虑遮挡的余量 · `packages/scenes/src/estonian-village-swing/scene.ts:48-54,61-64`
- 另受共用修复影响：分片 2 · S1、分片 2 · S3、分片 2 · S13
- 另有共用问题 **分片 2 · S12**（完成三下后恢复，完成按钮不显示）：**未改**。

## faroese-wool-knit

- 类型：触控容差 · 严重程度：高 · 问题：织针必须射线精确命中 · B 改动：在织针周围允许 22 px 的可见余量 · `packages/scenes/src/faroese-wool-knit/scene.ts:471-485,492-496`
- 类型：动作指示 · 严重程度：低 · 问题：织针箭头方向与滑动判定轴不一致 · B 改动：两个箭头都使用实际判定的轴向 · `packages/scenes/src/faroese-wool-knit/scene.ts:471-472,485,498-508`；`packages/scenes/src/directional-drag.ts:40-48`
- 类型：动作判断 · 严重程度：中 · 问题：织针路径长度只用最大位移计算 · B 改动：累加织针笔画的每一段 · `packages/scenes/src/faroese-wool-knit/scene.ts:498-508`；`packages/scenes/src/directional-drag.ts:40-48`
- 另受共用修复影响：分片 1 · S1、分片 1 · S4、分片 1 · S5

## fgs-buddha-bathing

- 类型：其他 · 严重程度：低 · 问题：触摸放置时跳过了舀水的涟漪 · B 改动：按住移动 8 px 时触发一次舀水涟漪，并遵守减少动态效果设置 · `packages/scenes/src/fgs-buddha-bathing/scene.ts:48-53`；`packages/scenes/src/fgs-buddha-bathing/scene.ts:67-68`；`packages/scenes/src/fgs-buddha-bathing/scene.ts:119-137`
- 另受共用修复影响：分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## finnish-kantele

- 类型：交互逻辑 · 严重程度：中 · 问题：弹了两下后恢复，会被当成只弹了一下 · B 改动：在可选 variant 中保存已接受的次数和下一根弦；不匹配或缺失的旧值会被忽略 · `packages/scenes/src/finnish-kantele/scene.ts:85-88,94-96,101-105,130-131`
- 另受共用修复影响：分片 2 · S1、分片 2 · S3、分片 2 · S13

## finnish-virpominen

- 类型：动作指示 · 严重程度：低 · 问题：挥动只预览了动作的一小部分 · B 改动：按住时预览挥动的一半，回摆留到松手时播放 · `packages/scenes/src/finnish-virpominen/scene.ts:13-14`；`packages/scenes/src/finnish-virpominen/scene.ts:45-46`；`packages/scenes/src/finnish-virpominen/scene.ts:61-71`；`packages/scenes/src/finnish-virpominen/scene.ts:92`；`packages/scenes/src/finnish-virpominen/scene.ts:118-120`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3、分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## floating-lantern-loy-krathong

- 类型：触控容差 · 严重程度：中 · 问题：拿起花朵比放好花朵容易得多 · B 改动：移动和松手时，给花朵至少 16 px 的放置半径 · `packages/scenes/src/floating-lantern-loy-krathong/scene.ts:231,276-278,338-342,356-363`
- 类型：交互逻辑 · 严重程度：低 · 问题：宿主同步退出后，收尾过程仍会继续发出通知 · B 改动：保存、进度和反馈之后，再次检查宿主是否仍处于活动状态，再继续通知 · `packages/scenes/src/floating-lantern-loy-krathong/scene.ts:315-329,399-415`

## french-coffee-mill

- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的滑动也能拉开抽屉 · B 改动：移动 8 px 后检查轴向为主，滑轨上允许 20 px 的横向偏移 · `packages/scenes/src/french-coffee-mill/scene.ts:51-58,72-85`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## furin-wind-chime

- 类型：动作判断 · 严重程度：中 · 问题：向下划也能让只提示向上的风铃发声 · B 改动：要求向上划 30 px 且横向偏移不超过 24 px，保留点按铃铛 · `packages/scenes/src/furin-wind-chime/scene.ts:35,45,420-425,447-454,504-511,575-605`；`packages/gestures/src/tilt.ts:28-43`
- 类型：动作指示 · 严重程度：低 · 问题：挂钩会变色，但松手文字被裁掉了 · B 改动：对齐时显示就绪文字，离开、取消或挂好时清除 · `packages/scenes/src/furin-wind-chime/handling.ts:85-93,117-119,128-129,149-159`；`packages/app/src/style.css:4232-4240`
- 另受共用修复影响：分片 2 · S6、分片 2 · S7、分片 2 · S8

## german-jumping-jack

- 类型：动作指示 · 严重程度：低 · 问题：重复拉动时会恢复错误的说明 · B 改动：空闲和拖动反馈共用按阶段区分的重复提示和完成提醒 · `packages/scenes/src/german-jumping-jack/scene.ts:50-54,68-69,82-84,91-93`
- 另受共用修复影响：分片 2 · S1、分片 2 · S3、分片 2 · S13
- 另有共用问题 **分片 2 · S12**（完成三下后恢复，完成按钮不显示）：**未改**。

## german-nutcracker

- 类型：动作指示 · 严重程度：中 · 问题：杠杆的松手阈值看不出来 · B 改动：两次杠杆动作都用实际的松手判定来提示就绪 · `packages/scenes/src/german-nutcracker/scene.ts:43-49,62-75`；`packages/scenes/src/directional-drag.ts:33-45`
- 类型：交互逻辑 · 严重程度：中 · 问题：杠杆完全抬起或压下后仍然阻塞输入 · B 改动：按剩余行程比例收尾，最短 100 ms；辅助播放保持完整时长 · `packages/scenes/src/german-nutcracker/scene.ts:40,64-75,79-80,85-94,124`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## ghanaian-oware

- 类型：交互逻辑 · 严重程度：中 · 问题：种子已经到位，下一组仍要等待 · B 改动：按剩余行程比例收尾，最短 100 ms；辅助播放保持完整时长 · `packages/scenes/src/ghanaian-oware/scene.ts:43,46,62-68,74-75,80-89,119`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## greek-new-year-pomegranate

- 类型：动作指示 · 严重程度：低 · 问题：第一条说明同时描述了两个目标位置 · B 改动：只使用现有的门槛说明，取消后也一样 · `packages/scenes/src/greek-new-year-pomegranate/scene.ts:15-16,47-54,62-65,85-87,101`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5、分片 1 · S6、分片 1 · S9

## greek-vasilopita

- 类型：交互逻辑 · 严重程度：中 · 问题：查看硬币会悄悄接管正在进行的搬运 · B 改动：拿着硬币时拒绝第二次拿起，让指针取消并等待两指都抬起 · `packages/scenes/src/greek-vasilopita/scene.ts:40,49-53,59-60,71-78,91-94,101`；`packages/scenes/src/free-placement-pointer.ts:51-58,116-123`；`packages/scenes/src/pose-placement.ts:129-131,237`
- 另受共用修复影响：分片 1 · S6

## hongsheng-red-string

- 类型：动作判断 · 严重程度：中 · 问题：抓取偏离中心时绳头会跳动 · B 改动：为可见绳头、路径和松手保留缠绕时的抓取偏移；同时检查手指和绳头的遮挡 · `packages/scenes/src/hongsheng-red-string/scene.ts:255-258,264-279,284-295`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2

## indian-charkha

- 类型：动作指示 · 严重程度：中 · 问题：到达松手阈值时没有任何提示 · B 改动：在 40/60 px 处用松手判定实时提示就绪，重置或切换时清除反馈 · `packages/scenes/src/indian-charkha/scene.ts:45-51,59-69`；`packages/scenes/src/directional-drag.ts:22-27,33-48`
- 另受共用修复影响：分片 2 · S3、分片 2 · S13

## indonesian-angklung

- 类型：触控容差 · 严重程度：中 · 问题：标记的横杆竖直方向容差很小 · B 改动：增加 20 px 的、考虑遮挡的横杆余量 · `packages/scenes/src/indonesian-angklung/scene.ts:178,191-199,210-215`
- 类型：动作判断 · 严重程度：中 · 问题：小幅反向会反复抹掉一次摇动 · B 改动：从峰值回退 4 px 后才开始反向节拍，忽略更小的抖动 · `packages/scenes/src/indonesian-angklung/scene.ts:217-233,255-261`

## irish-bodhran

- 类型：交互逻辑 · 严重程度：中 · 问题：恢复后会丢失第二拍，或改变下一次敲击的一端 · B 改动：在经过校验的场景状态中保存封顶后的拍数和下一个鼓槌端；缺失时回退到旧检查点 · `packages/scenes/src/irish-bodhran/scene.ts:89-92`；`packages/scenes/src/irish-bodhran/scene.ts:96-101`；`packages/scenes/src/irish-bodhran/scene.ts:139-141`；`packages/scenes/src/contract.ts:5-9`；`packages/scenes/src/contract.ts:25-26`
- 类型：动作指示 · 严重程度：中 · 问题：第一个鼓槌端的移动方向与滑动箭头相反 · B 改动：每个滑动提示保持在初始位置，并在沿滑动方向 40 px 处投影一个单独的终点标记 · `packages/scenes/src/irish-bodhran/scene.ts:15-17`；`packages/scenes/src/irish-bodhran/scene.ts:51-53`；`packages/scenes/src/irish-bodhran/scene.ts:73-77`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## italian-ex-voto

- 类型：成功判定 · 严重程度：高 · 问题：轻推 6 px 就能完成窗框描画 · B 改动：用带偏移的笔尖描画，判定半径为间距的 75%，并要求投影净进度至少 60% · `packages/scenes/src/italian-ex-voto/scene.ts:33-34,219-226,235-251,263-268`；`packages/scenes/src/path-sweep.ts:5-12,15-23`
- 另受共用修复影响：分片 1 · S1

## japanese-daruma-otoshi

- 类型：动作指示 · 严重程度：中 · 问题：对齐提示指的接触点不对 · B 改动：拿取仍在手柄上，用锤头中心与第一个目标位置比较 · `packages/scenes/src/japanese-daruma-otoshi/scene.ts:13-14,38-43,52-67`；`packages/scenes/src/japanese-daruma-otoshi/model.ts:22-25,38`
- 另受共用修复影响：分片 2 · S3、分片 2 · S4、分片 2 · S10、分片 2 · S13

## japanese-hamaya

- 类型：触控容差 · 严重程度：高 · 问题：拿取标记可能指向一个点不中的位置 · B 改动：把查看标记放在预先设定的拿取锚点上；在审计的三种尺寸下用真实命中测试验证 · `packages/scenes/src/japanese-hamaya/scene.ts:120-122`；`packages/scenes/src/close-inspection.ts:136-140,160-165,205-206`；`packages/scenes/src/touch-target.ts:55-59,89-118`
- 另受共用修复影响：分片 2 · S4、分片 2 · S5、分片 2 · S6

## japanese-kendama

- 类型：触控容差 · 严重程度：高 · 问题：手柄必须直接命中网格 · B 改动：使用可见手柄，并加 22 px 的、考虑遮挡的外扩 · `packages/scenes/src/japanese-kendama/scene.ts:44-49`；`packages/scenes/src/japanese-kendama/scene.ts:58`；`packages/scenes/src/japanese-kendama/model.ts:30`；`packages/scenes/src/japanese-kendama/model.ts:94`
- 类型：动作指示 · 严重程度：中 · 问题：已经完整预览的接球仍会锁定输入 850 ms · B 改动：用松手是否有效来提示就绪，剩余动作按最短 100 ms 播放 · `packages/scenes/src/japanese-kendama/scene.ts:63-71`；`packages/scenes/src/japanese-kendama/scene.ts:75-77`；`packages/scenes/src/japanese-kendama/scene.ts:90`；`packages/scenes/src/japanese-kendama/scene.ts:120`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## japanese-koinobori

- 类型：动作判断 · 严重程度：高 · 问题：再向下拉也能挂上配重 · B 改动：挂配重时要求以向右为主，垂直偏差上限 12 px · `packages/scenes/src/japanese-koinobori/scene.ts:12-17`；`packages/scenes/src/japanese-koinobori/scene.ts:46-58`；`packages/scenes/src/japanese-koinobori/scene.ts:61`；`packages/scenes/src/japanese-koinobori/scene.ts:73-74`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## japanese-shishi-odoshi

- 类型：动作判断 · 严重程度：中 · 问题：两次向下的动作接受同一个握点 · B 改动：在局部中点处划分竹筒命中区域，并在当前握点允许 18 px 的可见余量 · `packages/scenes/src/japanese-shishi-odoshi/scene.ts:14,42-43,52-62`；`packages/scenes/src/japanese-shishi-odoshi/model.ts:169`
- 另受共用修复影响：分片 2 · S3、分片 2 · S4、分片 2 · S10、分片 2 · S13

## japanese-wagasa

- 类型：动作判断 · 严重程度：中 · 问题：横向滑动也能推动伞骨滑套 · B 改动：移动 8 px 后检查轴向为主，滑轨上允许 16 px 的横向偏移 · `packages/scenes/src/japanese-wagasa/scene.ts:56-66,76-85`

## kagami-biraki-sake

- 类型：触控容差 · 严重程度：中 · 问题：第一次抬起的接受范围很窄 · B 改动：走过投影路径一半以上后，允许 12 px 的抬起容差，保留遮挡检查 · `packages/scenes/src/kagami-biraki-sake/scene.ts:43-49`；`packages/scenes/src/kagami-biraki-sake/scene.ts:58-62`；`packages/scenes/src/kagami-biraki-sake/scene.ts:72-73`；`packages/scenes/src/pose-placement.ts:98-105`；`packages/scenes/src/pose-placement.ts:121-126`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3、分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## kameido-usokae

- 类型：动作指示 · 严重程度：低 · 问题：取消后会恢复已被取代的拿起步骤 · B 改动：取消时恢复当前的放置说明和查看帮助 · `packages/scenes/src/kameido-usokae/scene.ts:17,45-54,62-72,79`
- 另受共用修复影响：分片 2 · S4、分片 2 · S5

## korean-bojagi-wrap

- 类型：成功判定 · 严重程度：高 · 问题：偏离中心拿起会提前把最后的结推进 · B 改动：保留尾端偏移，并要求向外移动加上原有的绳圈宽度 · `packages/scenes/src/korean-bojagi-wrap/scene.ts:883-899,918-927,938-955`

## korean-sotdae

- 类型：动作指示 · 严重程度：中 · 问题：向下的说明会把人引离目标 · B 改动：使用文案目录中不指定方向的自动放置提示，由投影箭头指示方向 · `packages/scenes/src/korean-sotdae/scene.ts:17,49,63-72,84`；`packages/scenes/src/korean-sotdae/model.ts:93`
- 另受共用修复影响：分片 2 · S4、分片 2 · S5、分片 2 · S6

## korean-yutnori

- 类型：动作指示 · 严重程度：中 · 问题：移动过程中，投掷结果的说明会消失 · B 改动：选择落点时，继续显示原有的正面数和移动距离 · `packages/scenes/src/korean-yutnori/scene.ts:68-71,113-125`；`packages/app/src/style.css:4232-4240`；`packages/scene-runtime/src/interaction-cues.ts:276-282`
- 另受共用修复影响：分片 2 · S3、分片 2 · S4、分片 2 · S13

## lanna-sand-pagoda

- 类型：触控容差 · 严重程度：中 · 问题：在边界内松手也可能让杆子标记隐藏 · B 改动：拖动或查看后，把保留的握点限制在画布内侧 12 CSS px 以内 · `packages/scenes/src/lanna-sand-pagoda/scene.ts:56-59`；`packages/scenes/src/lanna-sand-pagoda/scene.ts:63-77`；`packages/scenes/src/lanna-sand-pagoda/scene.ts:99-101`；`packages/scenes/src/pose-placement.ts:129-142`；`packages/scene-runtime/src/interaction-cues.ts:97-102`；`packages/scene-runtime/src/interaction-cues.ts:225-231`
- 另受共用修复影响：分片 3 · S5、分片 3 · S8；分片 3 · S10（适用于分片 3 全部仪式）

## lantern

- 类型：动作指示 · 严重程度：中 · 问题：开头 1.6 秒提示了一个并不存在的书写选项 · B 改动：书写被延后时使用现有的本地化悬挂说明，并立即显示牌匾指引 · `packages/scenes/src/lantern/scene.ts:36`；`packages/scenes/src/lantern/scene.ts:45`；`packages/scenes/src/lantern/scene.ts:103-109`；`packages/scenes/src/lantern/scene.ts:336-339`；`packages/scenes/src/lantern/scene.ts:374-386`；`packages/scenes/src/lantern/scene.ts:510-511`；`packages/app/src/scene-experience.tsx:70`；`packages/app/src/procedural-scene.ts:100-108`
- 类型：动作判断 · 严重程度：中 · 问题：拖回灯笼会被当作点按而点亮 · B 改动：位移达到 12 px 的点亮点按作废 · `packages/scenes/src/lantern/scene.ts:400-422`
- 另受共用修复影响：分片 3 · S6；分片 3 · S10（适用于分片 3 全部仪式）

## lao-baci-wrist

- 类型：动作判断 · 严重程度：中 · 问题：线移动的距离远大于手指 · B 改动：把投影的线接近距离限制为向前拖动的 1.25 倍，保留剩余动画 · `packages/scenes/src/lao-baci-wrist/scene.ts:38-43,66-72`；`packages/scenes/src/lao-baci-wrist/model.ts:477-485,543-545`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## malawi-sansi

- 类型：动作判断 · 严重程度：中 · 问题：短促的拨弦落在点按和拖动之间 · B 改动：用点按的最大偏移判断，并对超过 8 px 的短促向下拨弦按比例计算力度 · `packages/scenes/src/malawi-sansi/scene.ts:48,83-95,104`；`packages/scenes/src/directional-drag.ts:33-48`
- 另受共用修复影响：分片 2 · S1、分片 2 · S3、分片 2 · S13

## mexican-metate

- 类型：动作判断 · 严重程度：高 · 问题：跟随移动的磨石会被竖直判定判为失败 · B 改动：把两条研磨路径投影成屏幕上的箭头，接受沿这些方向或笔直竖直的划动 · `packages/scenes/src/mexican-metate/scene.ts:44-45`；`packages/scenes/src/mexican-metate/scene.ts:52-53`；`packages/scenes/src/mexican-metate/scene.ts:64-72`；`packages/scenes/src/directional-drag.ts:38-45`；`packages/scenes/src/mexican-metate/scene.ts:123`
- 类型：触控容差 · 严重程度：中 · 问题：标记紧贴精确拿取区域的边缘 · B 改动：把拿取点居中，并增加 16 px 的可见余量 · `packages/scenes/src/mexican-metate/scene.ts:44-50`；`packages/scenes/src/mexican-metate/scene.ts:59`；`packages/scenes/src/mexican-metate/model.ts:84`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## mexican-molinillo

- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的滑动也能把搅拌棒浸入 · B 改动：要求以向下为主，横向偏移限制为 max(22 px, 向下行程的一半) · `packages/scenes/src/mexican-molinillo/scene.ts:12-15`；`packages/scenes/src/mexican-molinillo/scene.ts:51-58`；`packages/scenes/src/mexican-molinillo/scene.ts:61`；`packages/scenes/src/mexican-molinillo/scene.ts:74`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## mexican-tortilla-press

- 类型：触控容差 · 严重程度：高 · 问题：从标记处很难抓到盖子旋钮 · B 改动：保留组件命中，并为旋钮和握点增加 22 px 的、考虑遮挡的余量 · `packages/scenes/src/mexican-tortilla-press/scene.ts:44-50`；`packages/scenes/src/mexican-tortilla-press/scene.ts:59`；`packages/scenes/src/mexican-tortilla-press/model.ts:25-27`；`packages/scenes/src/mexican-tortilla-press/model.ts:96-106`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## mezuzah-doorpost

- 类型：动作判断 · 严重程度：高 · 问题：对齐动作的方向偏上远多于偏右 · B 改动：投影门柱盒的运动来设置对齐箭头，同时接受斜向和向右的划动 · `packages/scenes/src/mezuzah-doorpost/scene.ts:12-14`；`packages/scenes/src/mezuzah-doorpost/scene.ts:40-44`；`packages/scenes/src/mezuzah-doorpost/scene.ts:55-64`；`packages/scenes/src/mezuzah-doorpost/scene.ts:111-113`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## milagros

- 类型：交互逻辑 · 严重程度：中 · 问题：中途放弃的点按会改变已保存的选择 · B 改动：在对应的点按结束前只预览选择；取消、多指或偏移 9 px 时恢复原选择 · `packages/scenes/src/milagros/scene.ts:332-337,379-389,397-400,407-425`
- 另受共用修复影响：分片 2 · S11

## minangkabau-spinning-top

- 类型：成功判定 · 严重程度：中 · 问题：拉动的距离可能落在下一步点按容差之内 · B 改动：要求至少接近 14 px，并把接住半径限制为间距的 40% 与 22 px 中的较小者 · `packages/scenes/src/minangkabau-spinning-top/scene.ts:125-127,144-146,151-171`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2

## mizuhiki

- 类型：交互逻辑 · 严重程度：严重 · 问题：挂起期间丢失结束事件后，之后每次新触摸都被阻塞 · B 改动：停用时清除触点、预览和捕获，并忽略停用期间的按下 · `packages/scenes/src/mizuhiki/scene.ts:1049-1051,1066-1074,1164-1184,1239-1246,1264-1273,1293-1303`；`packages/app/src/procedural-scene.ts:163-176`
- 类型：交互逻辑 · 严重程度：中 · 问题：在画布外松手可能让绳子预览卡住 · B 改动：在图层外抬起时取消当前归属，同时保留图层上的最后一个采样点 · `packages/scenes/src/mizuhiki/scene.ts:1177-1184,1191-1195,1212-1245,1264-1271`
- 类型：动作指示 · 严重程度：中 · 问题：进度到 100% 时，指引可能要求一个不存在的下一个点 · B 改动：保持最后一个金色点高亮，超过终点后显示返回箭头和现有的金色点提示 · `packages/scenes/src/mizuhiki/scene.ts:1024,1202-1209,1223-1229`；`packages/scenes/src/path-sweep.ts:10-12,20-27`

## mochigase-nagashibina

- 类型：触控容差 · 严重程度：中 · 问题：放置时丢失了拿取余量 · B 改动：保留直接拿取，并在托盘上为两个触点允许 22 px 的、考虑遮挡的余量 · `packages/scenes/src/mochigase-nagashibina/scene.ts:47-53,68-74`；`packages/scenes/src/close-inspection.ts:136-140`；`packages/scenes/src/free-placement-pointer.ts:51-55`
- 另受共用修复影响：分片 2 · S4、分片 2 · S5、分片 2 · S6

## mongolian-felt-ger

- 类型：动作指示 · 严重程度：中 · 问题：三个标签都提示要先松手，但实际是自动固定 · B 改动：三个标签和提示都使用现有的本地化动作名称和自动放置用语 · `packages/scenes/src/mongolian-felt-ger/scene.ts:13-14,87-105,114,127`

## mongolian-ovoo

- 类型：交互逻辑 · 严重程度：中 · 问题：每一圈都会阻塞后续输入六秒 · B 改动：显示暖色进度填充，并允许辅助在一秒后完成当前这一圈 · `packages/scenes/src/mongolian-ovoo/scene.ts:70-75,79-89,121-125`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## navruz-sumalak

- 类型：动作判断 · 严重程度：中 · 问题：抓手柄时勺头会跳动 · B 改动：在搅拌平面上保留抓取偏移，结束时检测实际的勺头位置 · `packages/scenes/src/navruz-sumalak/scene.ts:199-202,230-235,304-307,316-329,337-344`；`packages/scenes/src/path-sweep.ts:12-23`
- 类型：成功判定 · 严重程度：高 · 问题：移动 6 px 就能放下碗 · B 改动：要求移动 10 px，且碗的间距在初始间距的 42% 以内，上限 22 px · `packages/scenes/src/navruz-sumalak/scene.ts:212-215,237-244,316-340`

## ndebele-painted-house

- 类型：成功判定 · 严重程度：高 · 问题：完全不移动也能装上墙板 · B 改动：要求移动 8 px，且墙板间距在初始间距的 42% 以内，上限 22 px · `packages/scenes/src/ndebele-painted-house/scene.ts:98-99,121-135`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 1 · S1、分片 1 · S11

## niue-shell-necklace

- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的拉动也能满足向上的说明 · B 改动：按住时画出收拢轨道，复用本地化的目标标签，并把偏离轨道的距离限制为 max(12 px, 行程的 20%) · `packages/scenes/src/niue-shell-necklace/scene.ts:169-177`；`packages/scenes/src/niue-shell-necklace/scene.ts:202-212`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## omamori-cycle

- 类型：动作判断 · 严重程度：中 · 问题：拖出去再拖回来也会选中御守袋 · B 改动：只有最大移动小于 12 px 的点按才能选择御守袋 · `packages/scenes/src/omamori-cycle/scene.ts:816-820,895-908,915-926,941-945`
- 另受共用修复影响：分片 1 · S1

## omikuji

- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的拉动也能抽出签 · B 改动：移动 8 px 后要求起始方向向上，横向偏移超过 20 px 时暂停上提 · `packages/scenes/src/omikuji/scene.ts:290-292,311-312,375-385,396-403`

## paper-pinwheel

- 类型：成功判定 · 严重程度：中 · 问题：手柄轻微移动就可能结束玩耍 · B 改动：抬高玩耍姿势并同时框住两个端点，使手柄的小幅偏移不会拿起或收回风车 · `packages/scenes/src/paper-pinwheel/scene.ts:13,47-49,69-78,122-129`；`packages/scenes/src/pose-placement.ts:98-105,123-125`
- 类型：动作判断 · 严重程度：中 · 问题：抖动会被算作旋转并影响动量 · B 改动：要求水平方向最大移动 8 px，在 75 ms 窗口内估算转速，并带静止衰减 · `packages/scenes/src/paper-pinwheel/scene.ts:67-69,80-91,117-120,173-182`
- 另受共用修复影响：分片 2 · S4

## persian-esfand

- 类型：触控容差 · 严重程度：中 · 问题：布料的划动几乎要用掉下方全部余量 · B 改动：就绪和松手都使用剩余高度的 80%，限制在 28–40 px · `packages/scenes/src/persian-esfand/scene.ts:63-65,75-90,124-134`；`packages/scenes/src/directional-drag.ts:33-44`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5、分片 1 · S6、分片 1 · S9

## peruvian-engraved-gourd

- 类型：动作指示 · 严重程度：中 · 问题：松手阈值没有任何可见提示 · B 改动：在 40/75 px 处用松手判定实时提示就绪，重置或切换时清除反馈 · `packages/scenes/src/peruvian-engraved-gourd/scene.ts:163-165,179-203`；`packages/scenes/src/directional-drag.ts:21-27,33-48`
- 另受共用修复影响：分片 2 · S2、分片 2 · S3、分片 2 · S13

## phuang-malai

- 类型：动作指示 · 严重程度：中 · 问题：四次花簇放置共用一个不变的步骤指示 · B 改动：给每个当前花簇的本地化提示编号，同时保留原有的到位和落位反馈 · `packages/scenes/src/phuang-malai/scene.ts:311-315`；`packages/scenes/src/phuang-malai/scene.ts:326`；`packages/scenes/src/phuang-malai/scene.ts:824-833`；`packages/scenes/src/phuang-malai/scene.ts:865-878`；`packages/scenes/src/phuang-malai/scene.ts:911-917`
- 类型：交互逻辑 · 严重程度：中 · 问题：串花过程中离开会丢失最多三个已放好的花簇 · B 改动：保存已放好的花簇数量，并恢复对应的花环位置和缩放 · `packages/scenes/src/phuang-malai/scene.ts:891-895`；`packages/scenes/src/phuang-malai/scene.ts:911-917`；`packages/scenes/src/phuang-malai/scene.ts:1080-1089`；`packages/scenes/src/contract.ts:5-9`；`packages/scenes/src/contract.ts:25-26`
- 另受共用修复影响：分片 3 · S9；分片 3 · S10（适用于分片 3 全部仪式）

## polish-blessing-basket

- 类型：成功判定 · 严重程度：中 · 问题：面包在离显示的衬布标记还很远时就吸附到位 · B 改动：把面包吸附范围限制为可见标记间距的 42%，上限 22 px · `packages/scenes/src/polish-blessing-basket/scene.ts:1744-1745,1766-1771,1790-1809`
- 另受共用修复影响：分片 1 · S1、分片 1 · S11

## polish-paper-cut

- 类型：动作指示 · 严重程度：中 · 问题：移动中的剪纸没有提示松手阈值 · B 改动：用剪开和展开的实际判定来显示和清除现有的就绪提示 · `packages/scenes/src/polish-paper-cut/scene.ts:874-875,908-922,927-932`
- 另受共用修复影响：分片 1 · S1

## pucara-rooftop-bulls

- 类型：交互逻辑 · 严重程度：高 · 问题：平台停在某些位置时，标记和辅助可能同时失效 · B 改动：拖动或查看后，把保留的握点限制在画布内侧 12 CSS px 以内；辅助直接捕获平台 · `packages/scenes/src/pucara-rooftop-bulls/scene.ts:58-71`；`packages/scenes/src/pucara-rooftop-bulls/scene.ts:93-98`；`packages/scenes/src/pose-placement.ts:109-110`；`packages/scenes/src/pose-placement.ts:193`；`packages/scene-runtime/src/interaction-cues.ts:97-102`；`packages/scenes/src/pose-placement.ts:195-202`；`packages/scene-runtime/src/interaction-cues.ts:225-231`
- 另受共用修复影响：分片 3 · S5、分片 3 · S8；分片 3 · S10（适用于分片 3 全部仪式）

## puerto-rican-guiro

- 类型：动作判断 · 严重程度：中 · 问题：手指还在向下时，重复动作就反向了 · B 改动：按住时的重复动作保持在下划阶段，接受后用 300 ms 回程 · `packages/scenes/src/puerto-rican-guiro/scene.ts:45-54`；`packages/scenes/src/puerto-rican-guiro/scene.ts:75-86`；`packages/scenes/src/puerto-rican-guiro/scene.ts:101-107`；`packages/scenes/src/puerto-rican-guiro/scene.ts:116`；`packages/scenes/src/puerto-rican-guiro/scene.ts:146`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## purepecha-copper-bowl

- 类型：成功判定 · 严重程度：中 · 问题：轻推 4 px 就能完成擦拭 · B 改动：显示擦拭垫的接触点，并要求朝碗移动 12 px 后，命中碗体才能开始擦拭 · `packages/scenes/src/purepecha-copper-bowl/scene.ts:117-118`；`packages/scenes/src/purepecha-copper-bowl/scene.ts:141-155`；`packages/scenes/src/touch-target.ts:59`
- 另受共用修复影响：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）

## romanian-martisor

- 类型：动作判断 · 严重程度：中 · 问题：1 px 的偏移就会让轻弹失效 · B 改动：保留 6 px 的径向点按容差，开始转动时一次性应用全部位移 · `packages/scenes/src/romanian-martisor/scene.ts:72-75,82-96`；`packages/scenes/src/free-placement-pointer.ts:96-99,111-114`
- 另受共用修复影响：分片 2 · S4、分片 2 · S5、分片 2 · S6

## rosh-hashanah-apple-honey

- 类型：成功判定 · 严重程度：中 · 问题：没有蘸中时蜂蜜也会有反应 · B 改动：在表面坐标系中检查苹果下端与液体圆面的关系，并把一次性的蘸取状态带入收尾 · `packages/scenes/src/rosh-hashanah-apple-honey/scene.ts:53-62,72-73,127-134`
- 另受共用修复影响：分片 2 · S4

## russian-matryoshka

- 类型：动作指示 · 严重程度：高 · 问题：第一次拿起的标签与箭头矛盾 · B 改动：两个外壳提示和辅助都使用现有的本地化「放到一边」和对齐接缝说明 · `packages/scenes/src/russian-matryoshka/scene.ts:13-14,41-45,54-61`；`packages/app/src/style.css:4232-4240`
- 另受共用修复影响：分片 2 · S4、分片 2 · S10

## scottish-first-footing

- 类型：交互逻辑 · 严重程度：严重 · 问题：在边缘放下会让煤块超出可触摸范围，并让辅助失效 · B 改动：松手时以及辅助开始前，恢复上一个位于内缩范围内、无碰撞的握点 · `packages/scenes/src/scottish-first-footing/scene.ts:68-76`；`packages/scenes/src/scottish-first-footing/scene.ts:102-104`；`packages/scenes/src/scottish-first-footing/scene.ts:124-129`；`packages/scenes/src/scottish-first-footing/carry.ts:51-66`；`packages/scenes/src/scottish-first-footing/carry.ts:88-91`；`packages/scenes/src/scottish-first-footing/model.ts:61-71`；`packages/scenes/src/scottish-first-footing/model.ts:120`；`packages/scenes/src/pose-placement.ts:109-110`；`packages/scenes/src/touch-target.ts:83-95`
- 类型：动作指示 · 严重程度：高 · 问题：直线指引会把人引向障碍物 · B 改动：沿着可到达的门口和壁炉转折点引导，正常动态效果下碰撞时短暂点亮碰撞处 · `packages/scenes/src/scottish-first-footing/scene.ts:55-59`；`packages/scenes/src/scottish-first-footing/scene.ts:68-76`；`packages/scenes/src/scottish-first-footing/carry.ts:68-74`；`packages/scenes/src/scottish-first-footing/carry.ts:88-103`
- 另受共用修复影响：分片 3 · S5、分片 3 · S8；分片 3 · S10（适用于分片 3 全部仪式）

## setsubun-mamemaki

- 类型：动作判断 · 严重程度：中 · 问题：以向下为主的拉动也能打开拉门 · B 改动：开门时要求以向右为主，垂直偏差上限为 max(22 px, 投影行程的一半) · `packages/scenes/src/setsubun-mamemaki/scene.ts:51-61`；`packages/scenes/src/setsubun-mamemaki/scene.ts:70-74`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## shichigosan-chitose-ame

- 类型：动作指示 · 严重程度：高 · 问题：提示说要放下袋子，但目标位置更高 · B 改动：搬运时使用现有的交接提示、辅助和说明；保留最后的放下动画 · `packages/scenes/src/shichigosan-chitose-ame/scene.ts:15-20,50-53,74-84,94`；`packages/scenes/src/shichigosan-chitose-ame/model.ts:650-655`
- 另受共用修复影响：分片 1 · S6、分片 1 · S7、分片 1 · S8

## shinto-torii

- 类型：动作判断 · 严重程度：高 · 问题：一次静态的方向采样就能完成鞠躬 · B 改动：要求抬起 12°；250 ms 内没有新读数或暂停时重置保持 · `packages/scenes/src/shinto-torii/scene.ts:34-36,506-516,589-597,650-652`；`packages/gestures/src/gyro.ts:26-30,54-71,174-177`
- 类型：动作判断 · 严重程度：中 · 问题：横向滑动也能前进或鞠躬 · B 改动：除了带方向的 40 px 阈值外，还检查是否以竖直方向为主 · `packages/scenes/src/shinto-torii/scene.ts:54,544-557,573-581`
- 类型：交互逻辑 · 严重程度：中 · 问题：一次触控可能跨越走近和鞠躬两个步骤 · B 改动：把一次滑动固定在它开始时的步骤，按住期间忽略辅助激活 · `packages/scenes/src/shinto-torii/scene.ts:497-524,533-557,573-585`
- 另受共用修复影响：分片 1 · S2、分片 1 · S3

## shrine-suzu-bell

- 类型：动作指示 · 严重程度：高 · 问题：绳子的目标位置比所需的拉动距离短 · B 改动：使用可见拉动间距的 85%，限制在 24–45 px，就绪提示与之一致 · `packages/scenes/src/shrine-suzu-bell/scene.ts:820-825,920-941,956-959`
- 类型：动作判断 · 严重程度：中 · 问题：长距离拖出去再拖回来会被算作点按 · B 改动：两次点按都检查最大偏移小于 12 px · `packages/scenes/src/shrine-suzu-bell/scene.ts:826-832,921-939`

## sicilian-painted-cart

- 类型：成功判定 · 严重程度：中 · 问题：离标记目标还很远时，垫子就接管了 · B 改动：在原有可见性检查之外，要求抬起的握点位于距标记垫子中心 22 px 以内 · `packages/scenes/src/sicilian-painted-cart/scene.ts:140-142,158-179`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2、分片 2 · S9

## slavic-wreath

- 类型：交互逻辑 · 严重程度：严重 · 问题：在画布外松手可能卡住编织及其按钮 · B 改动：编织改用带捕获的单指控制，并在页面级结束事件中清理 · `packages/scenes/src/slavic-wreath/scene.ts:539-551`；`packages/scenes/src/slavic-wreath/scene.ts:562-597`；`packages/scenes/src/slavic-wreath/scene.ts:629-635`
- 类型：动作判断 · 严重程度：中 · 问题：拖动后回到圆环会被算作编织 · B 改动：最大移动达到 12 px 时点按作废 · `packages/scenes/src/slavic-wreath/scene.ts:562-571`
- 类型：交互逻辑 · 严重程度：中 · 问题：第二根手指还按着时就能开始编织 · B 改动：出现第二个触点时取消，并等待所有手指抬起 · `packages/scenes/src/slavic-wreath/scene.ts:549-555`；`packages/scenes/src/slavic-wreath/scene.ts:562-575`；`packages/scenes/src/object-pointer.ts:33-42`
- 另受共用修复影响：分片 3 · S6；分片 3 · S10（适用于分片 3 全部仪式）

## slovak-wire-bird

- 类型：成功判定 · 严重程度：高 · 问题：轻推 8 px 就能把鸟放好 · B 改动：要求移动 12 px，且鸟的接触点距栖木中心 20 px 以内，保留遮挡检查 · `packages/scenes/src/slovak-wire-bird/scene.ts:125-127,145-148,159-169`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 2 · S2

## sorbian-painted-egg

- 类型：成功判定 · 严重程度：中 · 问题：画笔短距离移动会在离标记还很远时就上色 · B 改动：把手柄指引对齐到笔尖；要求移动 12 px，并命中可见的上色区域（容差 18 px） · `packages/scenes/src/sorbian-painted-egg/scene.ts:192-193`；`packages/scenes/src/sorbian-painted-egg/scene.ts:210-215`；`packages/scenes/src/sorbian-painted-egg/scene.ts:220-232`
- 另受共用修复影响：分片 3 · S1、分片 3 · S9；分片 3 · S10（适用于分片 3 全部仪式）

## spanish-castanets

- 类型：动作判断 · 严重程度：中 · 问题：轻按落在点按和捏合之间 · B 改动：在同一片响板上接受 8–40 px 的向下按压，横向偏移不超过 10 px · `packages/scenes/src/spanish-castanets/scene.ts:13-16,94-118`；`packages/scenes/src/directional-drag.ts:33-44`
- 类型：交互逻辑 · 严重程度：中 · 问题：重叠的交替点按会让两拍都取消 · B 改动：自由演奏时每片响板允许一个独立采样的触点；引导节拍仍为单指 · `packages/scenes/src/spanish-castanets/scene.ts:13-16,94-118`；`packages/scenes/src/object-pointer.ts:20-26,33-42,55-75`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5、分片 1 · S10

## sri-lankan-bodhi-puja

- 类型：动作判断 · 严重程度：中 · 问题：水的反馈取决于事件间隔 · B 改动：累计小幅输入采样，按住时的晃动每帧最多一次冲量 · `packages/scenes/src/sri-lankan-bodhi-puja/scene.ts:58-65`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3；分片 3 · S10（适用于分片 3 全部仪式）

## st-brigids-cross

- 类型：动作指示 · 严重程度：中 · 问题：前三次折叠后提示和圆点都不变 · B 改动：每出现一条新折好的臂时，给本地化的束引导编号，并带落位反馈 · `packages/scenes/src/st-brigids-cross/scene.ts:24-25`；`packages/scenes/src/st-brigids-cross/scene.ts:125-127`；`packages/scenes/src/st-brigids-cross/scene.ts:149-167`
- 类型：交互逻辑 · 严重程度：中 · 问题：恢复后，编到一半的进度会消失 · B 改动：独立于公开检查点保存和恢复已完成的束 · `packages/scenes/src/st-brigids-cross/scene.ts:164-171`；`packages/scenes/src/st-brigids-cross/scene.ts:224-226`；`packages/scenes/src/contract.ts:5-9`；`packages/scenes/src/contract.ts:25-26`
- 另受共用修复影响：分片 3 · S10（适用于分片 3 全部仪式）

## sternsinger-house-blessing

- 类型：动作指示 · 严重程度：中 · 问题：书写远没到行尾就不再跟随 · B 改动：跟随投影的粉笔行程直到 85%，保留短划快捷方式，并按剩余书写量缩放时长 · `packages/scenes/src/sternsinger-house-blessing/scene.ts:13-15`；`packages/scenes/src/sternsinger-house-blessing/scene.ts:43-45`；`packages/scenes/src/sternsinger-house-blessing/scene.ts:58-69`；`packages/scenes/src/sternsinger-house-blessing/scene.ts:91`；`packages/scenes/src/sternsinger-house-blessing/scene.ts:117-119`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3、分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## tamagushi-offering

- 类型：成功判定 · 严重程度：高 · 问题：最后的放置可能因 3 px 的偏移就完成 · B 改动：转动结束时偏移手中的树枝和双手，拉开最后的目标距离；小于 8 px 的移动拒绝 · `packages/scenes/src/tamagushi-offering/scene.ts:45-47,53,63-66,74-77`；`packages/scenes/src/pose-placement.ts:98-105,123-125`
- 另受共用修复影响：分片 2 · S3、分片 2 · S4、分片 2 · S10、分片 2 · S13

## tanzaku-tanabata

- 类型：交互逻辑 · 严重程度：中 · 问题：被取消的拿起会残留为一次已完成的点按 · B 改动：把拿起反馈和进度推迟到确认的点按或 8 px 的搬运之后，包括只在松手时出现的移动 · `packages/scenes/src/tanzaku-tanabata/scene.ts:873-882,896-908,958-978,988-1001,1026-1030`
- 另受共用修复影响：分片 1 · S2、分片 1 · S3

## thai-songkran-elders

- 类型：交互逻辑 · 严重程度：高 · 问题：两指之间的空隙也可能完成倒水 · B 改动：倒水期间拒绝双指拿取，让现有控制器取消两个触点；搬运时的查看仍可用 · `packages/scenes/src/thai-songkran-elders/scene.ts:60-82`；`packages/scenes/src/thai-songkran-elders/scene.ts:111`；`packages/scenes/src/free-placement-pointer.ts:49-58`；`packages/scenes/src/free-placement-pointer.ts:116-132`
- 另受共用修复影响：分片 3 · S2、分片 3 · S3、分片 3 · S5；分片 3 · S10（适用于分片 3 全部仪式）

## theravada-water

- 类型：交互逻辑 · 严重程度：严重 · 问题：在图层外松手可能卡住最后的供奉及其按钮 · B 改动：最后的点按由页面级结束事件接管，并在完成前释放 · `packages/scenes/src/theravada-water/scene.ts:466-476`；`packages/scenes/src/theravada-water/scene.ts:486-498`；`packages/scenes/src/theravada-water/scene.ts:512-540`；`packages/scenes/src/theravada-water/scene.ts:575-576`；`packages/scenes/src/theravada-water/scene.ts:602-609`；`packages/scenes/src/theravada-water/scene.ts:108-115`
- 类型：动作判断 · 严重程度：中 · 问题：以横向为主的滑动也会倒出水壶 · B 改动：要求竖直方向 40 px，横向容差为 max(20 px, 竖直行程的一半) · `packages/scenes/src/theravada-water/scene.ts:541-558`；`packages/gestures/src/tilt.ts:28-43`
- 类型：动作判断 · 严重程度：中 · 问题：拖出去再拖回来会完成最后的点按 · B 改动：达到 12 px 的返回式点按拒绝 · `packages/scenes/src/theravada-water/scene.ts:486-498`；`packages/scenes/src/theravada-water/scene.ts:507-516`
- 类型：交互逻辑 · 严重程度：中 · 问题：两个触点可能提交最后的供奉 · B 改动：出现另一个触点时取消供奉，直到两指都抬起 · `packages/scenes/src/theravada-water/scene.ts:486-498`；`packages/scenes/src/theravada-water/scene.ts:512-525`；`packages/scenes/src/object-pointer.ts:33-42`
- 另受共用修复影响：分片 3 · S6、分片 3 · S7；分片 3 · S10（适用于分片 3 全部仪式）

## tibetan-khata-greeting

- 类型：动作指示 · 严重程度：中 · 问题：最后一步的「向右短拖」其实是目标位置判定 · B 改动：复用本地化的递交动作说明，不再承诺短拖；限制范围后重新检查就绪 · `packages/scenes/src/tibetan-khata-greeting/scene.ts:15-17`；`packages/scenes/src/tibetan-khata-greeting/scene.ts:74-83`；`packages/scenes/src/tibetan-khata-greeting/scene.ts:145-168`；`packages/scenes/src/tibetan-khata-greeting/scene.ts:193`
- 另受共用修复影响：分片 3 · S5；分片 3 · S10（适用于分片 3 全部仪式）

## tibetan-prayer-flags

- 类型：交互逻辑 · 严重程度：中 · 问题：点按会把绳圈抽出来，却没有带走它 · B 改动：移动 5 px 后才准备绳圈，点按不会影响已固定和已停放的两端 · `packages/scenes/src/tibetan-prayer-flags/scene.ts:55-64,77-79,92-95`

## tibetan-water-bowls

- 类型：触控容差 · 严重程度：高 · 问题：每次倒水的起点几乎就在终点上 · B 改动：每只碗使用投影 20 px 的倾斜划动，横向容差 12 px，并连续预览倾斜 · `packages/scenes/src/tibetan-water-bowls/scene.ts:46-56`；`packages/scenes/src/tibetan-water-bowls/scene.ts:64-71`；`packages/scenes/src/pose-placement.ts:98-105`；`packages/scenes/src/pose-placement.ts:121-126`
- 另受共用修复影响：分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## tibetan-wheel

- 类型：动作判断 · 严重程度：中 · 问题：同样的推动在宽舞台上会失败 · B 改动：按投影鼓宽的 40% 启动，限制在 24–40 px；衰减只在激活后影响动量 · `packages/scenes/src/tibetan-wheel/scene.ts:51-55,394-406,461-470,520-528`；`packages/scenes/src/tibetan-wheel/spin-direction.ts:9-15`；`packages/gestures/src/spin.ts:31-38`
- 类型：动作判断 · 严重程度：中 · 问题：拖出去再拖回来也能获得点按加成 · B 改动：最大偏移达到 10 px、发生过推动或触点重叠后，不再给点按加成 · `packages/scenes/src/tibetan-wheel/scene.ts:51,430-447,455-485`
- 另受共用修复影响：分片 2 · S7、分片 2 · S8

## turkish-ebru-paper

- 类型：动作判断 · 严重程度：中 · 问题：来回折线只按最大位移计算 · B 改动：累加直到松手的每个采样段，点按另用最大偏移判断 · `packages/scenes/src/turkish-ebru-paper/scene.ts:598-613`；`packages/scenes/src/directional-drag.ts:40-48`
- 另受共用修复影响：分片 2 · S2、分片 2 · S3、分片 2 · S13

## turkish-nazar-bead

- 类型：动作判断 · 严重程度：中 · 问题：1 px 的抖动就会让轻弹失效 · B 改动：6 px 以内保留为点按，开始转动时一次性应用全部位移 · `packages/scenes/src/turkish-nazar-bead/scene.ts:71-75,81-95,136-139`；`packages/scenes/src/free-placement-pointer.ts:96-98,111-113`
- 另受共用修复影响：分片 1 · S6、分片 1 · S7、分片 1 · S8

## uchide-wishing-mallet

- 类型：动作判断 · 严重程度：中 · 问题：最初 6 px 可能锁死回程 · B 改动：等到 12 px 且主轴占优 1.2 倍再判定；玩耍时用水平跨度代替抖动累计 · `packages/scenes/src/uchide-wishing-mallet/scene.ts:68-101,126-139`

## udo-undama

- 类型：动作判断 · 严重程度：中 · 问题：水平向右滑动会被算作向上投掷 · B 改动：就绪提示和投掷都要求净向上移动 12 px · `packages/scenes/src/udo-undama/scene.ts:19,32,85-93,105-122`
- 另受共用修复影响：分片 2 · S3、分片 2 · S4、分片 2 · S5、分片 2 · S13

## ukrainian-didukh

- 类型：动作指示 · 严重程度：中 · 问题：向下的动作只预览了横向搬运 · B 改动：用暖色圆环标出地面，随手指拉动放下半透明预览，保留托盘避让动画 · `packages/scenes/src/ukrainian-didukh/scene.ts:13-14,40-41,58-64,110-113`；`packages/scenes/src/ukrainian-didukh/model.ts:301-305`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## uzbek-clay-bowl

- 类型：动作指示 · 严重程度：中 · 问题：旋转图标会让人以为要画弧线 · B 改动：使用现有的水平碗沿说明、向右箭头，并在有效的 45 px 拖动时提示就绪 · `packages/scenes/src/uzbek-clay-bowl/scene.ts:13-17,116,164-168,219-234`；`packages/app/src/style.css:4232-4240`
- 另受共用修复影响：分片 1 · S1

## valencian-folding-fan

- 类型：动作判断 · 严重程度：中 · 问题：跟随展开的扇骨会被水平判定判为失败 · B 改动：滑动期间把水平展开提示固定在扇尖的静止位置 · `packages/scenes/src/valencian-folding-fan/scene.ts:12-16,45-46,55-68`；`packages/scenes/src/valencian-folding-fan/model.ts:44-50,78-80`；`packages/scenes/src/directional-drag.ts:38-45`
- 类型：交互逻辑 · 严重程度：中 · 问题：完整展开扇子后会多出一段静止延迟 · B 改动：按剩余行程比例收尾，最短 100 ms；辅助播放保持完整时长 · `packages/scenes/src/valencian-folding-fan/scene.ts:43,62-68,74-75,80-89,119`；`packages/scenes/src/valencian-folding-fan/model.ts:44-50`
- 另受共用修复影响：分片 1 · S4、分片 1 · S5

## venetian-glass-bead

- 类型：动作判断 · 严重程度：中 · 问题：珠子离绳子很远也会转移 · B 改动：移动 8 px 后检查 30° 以内的接近方向，滑轨上允许 22 px 的横向偏移 · `packages/scenes/src/venetian-glass-bead/scene.ts:852-861,866-867,895-908`
- 另受共用修复影响：分片 1 · S1、分片 1 · S4、分片 1 · S5

## vietnamese-bamboo-dragonfly

- 类型：触控容差 · 严重程度：中 · 问题：翅膀没有头部那样的触摸余量 · B 改动：向外最多 18 px 搜索最近的可见支点触点，并保留其力臂 · `packages/scenes/src/vietnamese-bamboo-dragonfly/scene.ts:175-179,183-189,213-230`
- 类型：成功判定 · 严重程度：中 · 问题：已捕获的指针在舞台外松手仍会记录玩耍 · B 改动：拒绝舞台外的玩耍松手，并恢复抓取前的角度和动量 · `packages/scenes/src/vietnamese-bamboo-dragonfly/scene.ts:191-197,241-252,269-274`
- 另受共用修复影响：分片 2 · S4

## vietnamese-five-fruit-tray

- 类型：触控容差 · 严重程度：中 · 问题：第一个水果在标记下方几乎没有拿取空间 · B 改动：把橙子提示和拿取锚点上移，远离前景的苹果 · `packages/scenes/src/vietnamese-five-fruit-tray/scene.ts:43-44`；`packages/scenes/src/vietnamese-five-fruit-tray/scene.ts:52`；`packages/scenes/src/vietnamese-five-fruit-tray/model.ts:58-60`；`packages/scenes/src/vietnamese-five-fruit-tray/model.ts:70`；`packages/scenes/src/touch-target.ts:89-102`
- 另受共用修复影响：分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## votive-candle-catholic

- 类型：动作判断 · 严重程度：中 · 问题：滑出去再滑回来会被当作点按而点亮灯芯 · B 改动：最大移动达到 12 px 的灯芯点按作废，保留 22 px 的拿取余量 · `packages/scenes/src/votive-candle-catholic/scene.ts:209-215`；`packages/scenes/src/votive-candle-catholic/scene.ts:225-241`
- 另受共用修复影响：分片 3 · S1、分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）

## weifang-paper-kite

- 类型：触控容差 · 严重程度：高 · 问题：标记的线轴需要拉到小画布下方 · B 改动：把拉动距离限制为剩余高度的 80%，在 24 到 42 px 之间 · `packages/scenes/src/weifang-paper-kite/scene.ts:435,439-455,463-473`；`packages/scenes/src/object-pointer.ts:45,60-72`
- 类型：动作判断 · 严重程度：中 · 问题：用最大位移代替了总路径长度 · B 改动：累加线轴拉动的每一段 · `packages/scenes/src/weifang-paper-kite/scene.ts:458-470`；`packages/scenes/src/directional-drag.ts:40-48`
- 类型：触控容差 · 严重程度：中 · 问题：标记的线轴竖直方向拿取容差很小 · B 改动：在可见握点周围允许 22 px，同时保留直接命中线轴 · `packages/scenes/src/weifang-paper-kite/scene.ts:435,439-446,453-455`
- 另受共用修复影响：分片 1 · S1、分片 1 · S4、分片 1 · S5

## welsh-drop-spindle

- 类型：触控容差 · 严重程度：中 · 问题：纺轮提示的拿取容差不均匀 · B 改动：保留直接拿取，并在纺轮上允许 18 px 的、考虑遮挡的余量 · `packages/scenes/src/welsh-drop-spindle/scene.ts:45-50,59`；`packages/scenes/src/welsh-drop-spindle/model.ts:512-514`
- 另受共用修复影响：分片 2 · S3、分片 2 · S13

## welsh-love-spoon

- 类型：成功判定 · 严重程度：中 · 问题：轻推 6 px 就能完成擦拭动作 · B 改动：要求移动 10 px，且布的间距在初始间距的 42% 以内，上限 22 px · `packages/scenes/src/welsh-love-spoon/scene.ts:169-170,199-218`；`packages/scenes/src/touch-target.ts:55-59`
- 另受共用修复影响：分片 1 · S1、分片 1 · S11

## yeondeunghoe

- 类型：动作判断 · 严重程度：高 · 问题：向下拉也会放飞灯笼 · B 改动：改用对象指针，要求向上推 40 px 且横向偏移不超过 24 px · `packages/scenes/src/yeondeunghoe/scene.ts:29`；`packages/scenes/src/yeondeunghoe/scene.ts:614-627`；`packages/scenes/src/yeondeunghoe/scene.ts:635-651`；`packages/gestures/src/tilt.ts:28-43`
- 类型：动作判断 · 严重程度：中 · 问题：水平来回移动会被当作点按而放飞灯笼 · B 改动：最大移动达到 12 px 时点按作废，向上划仍可用 · `packages/scenes/src/yeondeunghoe/scene.ts:614-627`；`packages/scenes/src/yeondeunghoe/scene.ts:637-643`
- 另受共用修复影响：分片 3 · S6、分片 3 · S7；分片 3 · S10（适用于分片 3 全部仪式）

## zeniarai-coin-washing

- 类型：动作指示 · 严重程度：中 · 问题：硬币标签标的是手柄的位置 · B 改动：第二个指引和放置改用水流起点处的杯口，而不是倾斜的手柄 · `packages/scenes/src/zeniarai-coin-washing/scene.ts:15-19,60-68,77-80`；`packages/scenes/src/zeniarai-coin-washing/model.ts:108-111,158`；`packages/scenes/src/pose-placement.ts:129-135`
- 另受共用修复影响：分片 2 · S4、分片 2 · S10

## 只有共用修复的仪式

以下 25 个仪式没有单仪式改动，只受共用手势代码修复影响。

- `alasita-miniature-house`：分片 1 · S6、分片 1 · S7、分片 1 · S8
- `basque-sunflower`：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）
- `bokjori`：分片 3 · S9；分片 3 · S10（适用于分片 3 全部仪式）
- `chinese-incense`：分片 3 · S1、分片 3 · S9；分片 3 · S10（适用于分片 3 全部仪式）
- `fijian-woven-fan`：分片 2 · S2
- `finnish-birch-basket`：分片 3 · S1；分片 3 · S10（适用于分片 3 全部仪式）
- `french-petanque`：分片 1 · S4、分片 1 · S5
- `garden-croquet`：分片 1 · S4、分片 1 · S5
- `hiiragi-iwashi`：分片 2 · S4
- `hindu-coconut-offering`：分片 1 · S4、分片 1 · S5
- `horseshoe-doorway-luck`：分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）
- `hungarian-embroidery-hoop`：分片 1 · S1、分片 1 · S11
- `japanese-kadomatsu`：分片 2 · S4、分片 2 · S5、分片 2 · S6
- `japanese-kumade`：分片 2 · S4、分片 2 · S10
- `kagami-mochi-offering`：审计未发现明显问题，也未引用共用问题
- `kitano-nadeushi`：分片 1 · S4、分片 1 · S5
- `lam-tsuen-wishing-tree`：分片 2 · S3、分片 2 · S13
- `lithuanian-straw-garden`：分片 1 · S1、分片 1 · S11
- `nanakusa-gayu`：分片 2 · S3、分片 2 · S4、分片 2 · S13
- `neapolitan-cornicello`：分片 2 · S4、分片 2 · S10
- `polish-oplatek-sharing`：分片 3 · S2、分片 3 · S3、分片 3 · S4；分片 3 · S10（适用于分片 3 全部仪式）
- `scottish-plunge-churn`：分片 2 · S3、分片 2 · S13
- `spanish-twelve-grapes`：审计未发现明显问题，也未引用共用问题
- `sumiyoshi-godairiki`：审计未发现明显问题，也未引用共用问题
- `yusheng-lohei`：分片 2 · S3、分片 2 · S13
