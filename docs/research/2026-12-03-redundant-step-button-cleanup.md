# 全场景空置按钮步骤排查与清理记录（2026-12-03）

## 1. 背景与排查范围

主应用（`apps/cyber-bless`）与调试台（`/scene-review`）统一向场景传入 `deferWishWriting: true`，将可选心愿书写后置到仪式完成后的宿主界面，并隐藏各场景内的 `.scene-wish-slot` 表单。排查全部 158 个仪式场景（`packages/scenes/src/*` 157 个三维场景及 `woodfish` 原生场景）中是否存在以下历史遗留空档：

1. **无祈福／无场内写愿却残留手动按钮收尾**：动作已全部完成、`hitLayer` 已关闭三维交互（`pointerEvents = 'none'`），仍要求用户额外点击「完成裹礼」「留下致谢」等按钮才能结束。
2. **遗漏接入自动静驻收尾（`createQuietEnding`）**：2026-10-31 推进[自动静驻收尾](2026-10-31-automatic-quiet-endings.md)时，因提示文案未包含「静看／静听／静立」而漏迁，后续又为避免漏看辅助按钮加上 `.scene-step-action` 胶囊按钮的场景。
3. **宿主延迟写愿（`deferWishWriting: true`）导致的中间空档步骤**：首次体验在场内保留了写愿步骤（`step === 1`），但宿主隐藏了输入框且该步无三维画布操作，只剩「暂留心意」「先留白」按钮。

### 全量分类核对结果（158 场）

- **已接入 `createQuietEnding` 自动收尾（52 场）**：末尾静看／静听段自动在 3 秒（减弱动态 0.6 秒）内完成，无须按钮点击。
- **物理动作直接完成（80 场）及原生场景（`woodfish` 1 场）**：最后一步具有真实三维拖拽、点按、擦拭或倾倒交互，到位后直接触发 `scene:complete`。
- **持续把玩类主动收束场景（19 场）**：拨浪鼓、陀螺、八音盒、万花筒、皮影、提线木偶、编钟、手鼓、风车、转经筒、悬挂轻抚饰物等，末步 `hitLayer.style.pointerEvents === 'auto'`，用户可持续拨动或点击三维器物并随时点「收手静驻」结束，属于有效互动设计，保留不变。
- **确属空置按钮步骤的场景（共 6 场）**：`korean-bojagi-wrap`、`phuang-malai`、`mizuhiki`、`slavic-wreath`、`daruma-eye-painting`、`ema-votive-plaque`。全仓无第 7 个同类问题场景。

---

## 2. 六个场景的具体清理方案

| 场景 ID | 原空置步骤表现 | 本次产品交互清理 | 注册表与存档兼容 |
| --- | --- | --- | --- |
| `korean-bojagi-wrap`（方巾裹礼） | 6 次折布收结完成后进入第 7 步 `at === 6`，无三维交互、无写愿框，仅剩 `.scene-step-action`「完成裹礼」按钮；`gestures` 误含 `'wishWrite'` | 移除第 7 个空置步骤与 `.scene-step-action`，步骤圆点改为 6 个；第 6 步（`step === 5` 拉紧布结松手确认）落定后直接报告 `progress = 3` 并派发 `scene:complete`。主应用完成后仍按 `scene-intentions.ts` 提供可选赠礼祝愿 | `gestures` 同步为 `['drag']`；旧 `bojagi-step-7` 钳制恢复为完成态 `6`，整数检查点映射为 `0..3 -> [0, 4, 5, 6]`（第 4 步后为 `1`、第 5 步松结后为 `2`、第 6 步收紧后为 `3`） |
| `phuang-malai`（串花寄意） | `scene-intentions.ts` 为 `optionalWish: false`，场内仍残留死代码 `wishSlot` 与放置小台后的 `.scene-step-action`「留下致谢」按钮；`gestures` 误含 `'wishWrite'` | 移除场内 `wishSlot`／`createWishWrite` 与「留下致谢」按钮等待；第 3 步将花环捧放到小台落稳后直接报告 `progress = 3` 并派发 `scene:complete` | `gestures` 同步为 `['drag']`；整数检查点 `0..3` 与已完成静默恢复保持不变 |
| `mizuhiki`（水引结愿） | 两段纸绳绕穿完成后停在 `checkpoint === 2`，宿主隐藏 `wishSlot` 后仅剩 `.scene-step-action`「静放赠礼心意」按钮 | 接入共享 `createQuietEnding`（`duration: 3`，减弱动态 `0.6`，`motion: 'glow'`，目标 `envelope`），移除 `.scene-step-action`；纸绳收紧后自动柔光静驻收尾，完成后由宿主提供可选赠礼祝愿。独立模块保留可选 `wishForm` 草稿暂停保护 | `gestures` 保持 `['drag', 'wishWrite']`；整数检查点 `0..3` 与分享图片留言隐私保护保持不变 |
| `slavic-wreath`（火边花环） | `scene-intentions.ts` 为 `optionalWish: false`，花环入水后停在 `step === 'drift'`，残留死代码 `wishSlot` 与 `.scene-step-action`「目送远去」按钮；`gestures` 误含 `'wishWrite'` | 移除场内 `wishSlot`／`createWishWrite` 与 `.scene-step-action`；花环放入水面进入 `drift` 后立即启动 `createQuietEnding`（`duration: 3`，减弱动态 `0.6`，`motion: 'glow'`，目标 `wreath`），伴随顺流漂远自动完成；`initialProgress >= 3` 改为静默恢复 | `gestures` 同步为 `['drag']`；整数检查点 `0..3` 保持不变 |
| `daruma-eye-painting`（达摩点睛） | 首次体验在 `deferWishWriting: true` 下隐藏 `wishSlot`，点完第一目后停在 `step === 1` 无三维交互，仅剩 `.scene-step-action`「暂留心意」按钮 | 当 `deferWishWriting && !returning` 时，首次点目完成报告 `onProgress(1)` 后直接推进至 `step = 2`（报告 `onProgress(2)`），立即可拖动达摩归座木台；`initialProgress === 1` 恢复时同样对齐至 `step = 2`。回访补目（`returning: true`）保持点按达摩三维确认，独立模块保持可选输入 | `gestures` 保持 `['tap', 'drag', 'wishWrite']`；整数检查点 `0..3` 与回访双目状态完全兼容 |
| `ema-votive-plaque`（木牌记愿） | 首次体验在 `deferWishWriting: true` 下隐藏 `wishSlot`，木牌翻面后停在 `step === 1` 无三维交互，仅剩 `.scene-step-action`「先留白」按钮 | 当 `deferWishWriting && !returning` 时，首次翻面触发报告 `onProgress(1)` 后直接推进至 `step = 2`（报告 `onProgress(2)`），保留平滑翻面动画并立即可拖动木牌挂上横梁；`initialProgress === 1` 恢复时对齐至 `step = 2`。回访（`returning: true`）保持点按木牌三维确认，独立模块保持可选输入 | `gestures` 保持 `['drag', 'wishWrite']`；整数检查点 `0..3` 与挂点支点契约保持不变 |

---

## 3. 文化关联与来源核查（依 `docs/scene-provenance.md`）

核查日期：2026-12-03。本次变更仅清理产品层冗余按钮步骤、接入共享 3 秒自动静驻收尾及对齐宿主后置写愿衔接，**未改变任何器物造型、材质、纹样、核心手势顺序、用户介绍文案、传统事实陈述或来源分类**。外部文化来源链接本轮未重新访问，沿用既有已读正文记录与支持边界：

| 场景 ID | 绑定来源卡 | 既有文化事实与产品边界核对 |
| --- | --- | --- |
| `korean-bojagi-wrap` | [`korean-bojagi`](../../content/traditions/korean-bojagi.md) | 包袱布包裹器物与赠礼送好运语境沿用 [2026-10-19](../../packages/scenes/src/korean-bojagi-wrap/README.md) 及 [2026-10-20 B 组记录](2026-10-20-scene-narratives-b.md#korean-bojagi-wrap)（LACMA、Seoul Tourism Organization 已读正文）。收紧布结即完成包裹及宿主后置可选留言均属产品交互简化，不代表传统六步规范。 |
| `phuang-malai` | [`phuang-malai`](../../content/traditions/phuang-malai.md) | 泰国花环迎宾礼敬与母亲节茉莉致谢语境沿用 [2026-10-20 B 组记录](2026-10-20-scene-narratives-b.md#phuang-malai)（泰国外交部、Thailand Foundation 已读正文）。捧放小台即完成致意属产品手作收束，不要求文字输入或附加祈愿规则。 |
| `mizuhiki` | [`mizuhiki`](../../content/traditions/mizuhiki.md) | 日本长野饭田水引工艺与祝仪袋赠答封缄语境沿用 [2026-10-20 B 组记录](2026-10-20-scene-narratives-b.md#mizuhiki)（长野县立图书馆、田中宗吉商店已读正文）。3 秒柔光自动收尾与后置可选祝愿属产品节奏，不是传统礼法规制。 |
| `slavic-wreath` | [`kupala-wreath`](../../content/traditions/kupala-wreath.md) | 乌克兰 Kupala 与波兰圣若翰前夜野花编环、放水及历史婚恋占问背景沿用 [2026-10-19 全场审阅](2026-10-19-scene-culture-audit.md) 与 [2026-10-20 C 组记录](2026-10-20-scene-narratives-c.md#slavic-wreath)（Radom 博物馆、Pyrohiv 博物馆、CIUS 已读正文）。花环顺流漂远自动收尾属产品表现，不作占卜结果判定。 |
| `daruma-eye-painting` | [`daruma-eye-painting`](../../content/traditions/daruma-eye-painting.md) | 高崎达摩先点观者右目立愿、愿成或平安度一年后补另一目沿用 [2026-10-20 A 组记录](2026-10-20-scene-narratives-a.md#daruma-eye-painting)（高崎市、群马县已读正文）。宿主将可选文字移至归座完成后填写属产品界面安排，不改写点目立愿与补目条件。 |
| `ema-votive-plaque` | [`ema-votive-plaque`](../../content/traditions/ema-votive-plaque.md) | 绘马书写祈愿或感谢并挂上绘马架沿用 [2026-10-20 A 组记录](2026-10-20-scene-narratives-a.md#ema-votive-plaque)（国学院大学 EOS、神社本厅已读正文）。宿主在挂起后提供自愿文字记录属产品免输入流程，不改写现实绘马先书后挂的传统事实。 |

---

## 4. 同步修改文件清单

- 场景实现与模块元数据：
  - `packages/scenes/src/korean-bojagi-wrap/scene.ts`、`packages/scenes/src/korean-bojagi-wrap/index.ts`
  - `packages/scenes/src/phuang-malai/scene.ts`、`packages/scenes/src/phuang-malai/index.ts`
  - `packages/scenes/src/mizuhiki/scene.ts`
  - `packages/scenes/src/slavic-wreath/scene.ts`、`packages/scenes/src/slavic-wreath/index.ts`
  - `packages/scenes/src/daruma-eye-painting/scene.ts`
  - `packages/scenes/src/ema-votive-plaque/scene.ts`
  - `packages/scenes/src/registry.ts`
  - `packages/app/src/scene-testing-revisions.generated.ts`
- 来源卡与场景 README：
  - `content/traditions/{korean-bojagi,phuang-malai,mizuhiki,kupala-wreath,daruma-eye-painting,ema-votive-plaque}.md`
  - `packages/scenes/src/{korean-bojagi-wrap,phuang-malai,mizuhiki,slavic-wreath,daruma-eye-painting,ema-votive-plaque}/README.md`
- 单元与集成测试：
  - `packages/scenes/src/{korean-bojagi-wrap,phuang-malai,mizuhiki,slavic-wreath,daruma-eye-painting,ema-votive-plaque}/scene.test.ts`
  - `packages/scenes/src/{quiet-ending-legacy-scenes,placement-scenes,spatial-placement-c,five-scenes,legacy-interaction-audit}.test.ts`
  - `packages/app/src/{hourly-scene-lifecycle.test.ts,procedural-craft-lifecycle.test.ts,scene-restart.test.tsx}`

---

## 5. 验证结果

- **技术测试与构建**：
  - `@wbr/scenes`（15 个套件、1,294 项测试，含真实 `createQuietEnding` 计时／暂停／恢复／减弱动态／销毁重入矩阵与三维手势放置矩阵）全部通过。
  - `@wbr/app`（4 个套件、432 项测试，含生产适配器暂停恢复、重启归档与完成后可选写愿验证）全部通过。
  - `@wbr/core`（12 个套件、185 项测试）全部通过。
  - `npm run build`（含 `i18n:verify` 八语种文案清单校验、`tsc -b` 与 `vite build`）与 `npm run scene:revisions:check`（158 个仪式修订号）全部通过。
- **文化关联与来源核查清单复核**：
  - 已按 `docs/scene-provenance.md` 第 6 节核对：器物、动作、文案、寓意与来源分类保持一致；场内写愿槽移除与自动静驻收尾均作为产品交互变更如实记录在各场景 README 与来源卡中，未将产品节奏或技术测试反向写成传统规则。

