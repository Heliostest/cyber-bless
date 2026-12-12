# 仪式器物形体对照

本文保留四场试作时的比较过程。正式场景已采用修订后的形体，详见[全场记录](../../docs/research/2026-12-13-ritual-forms.md)。为避免在新模型上叠加试作，历史渲染脚本会从 Git 读取 `810f6e23` 中的四个原模型及分枝工具，需有该版本的本地历史。运行正式场景或生成牛的网格无需 Git 历史。

在仓库根目录运行 `node scripts/ritual-form-study/bake.mjs`，可从本目录的 `sculpt.mjs` 重新生成石牛和陶牛各自的 `sculpture.generated.ts`。传入 `--check` 只验证文件。两场独立加载，手机端解码预生成的曲面数据。

2026-12-13。先看 [91 场可见仪式的首屏来源](../../docs/research/2026-12-13-ritual-subjects.md)所对应的本地渲染图，再选四场重跑。四组只在独立预览服务器里替换三维形体。正式模型、材质配方、相机逻辑、操作和文案保持原状。[逐项核查与后续建议](../../docs/research/2026-12-13-ritual-form-study.md)

在仓库根目录用现有依赖、LFS 资源和 Chrome 运行。也可用环境变量 `WBR_CHROME` 指定浏览器路径。

```sh
node scripts/ritual-form-study/render.mjs
node scripts/ritual-form-study/check.mjs
```

打开 `artifacts/ritual-form-study/compare.html`。页面和同目录 18 张 PNG 可在本地离线查看。可选局部或全景、切换操作状态，点击图片后在同一位置切换两版。总览为 `overview.png`，相机矩阵、渲染状态、可见模型三角面数和接触检查见 `report.json`。

`node scripts/ritual-form-study/render.mjs --serve` 会输出四场的本机地址。网址中的 `form=study` 为试作，`form=base` 为现版。沿用独立预览入口，默认关闭声音和提示层并减少动态，不接入应用存档。关掉服务即可结束。

- [sculpt.mjs](sculpt.mjs) 在 Node 中按距离场塑形，提取等值面后焊接、减面，并从原曲面计算法线。两种牛共用制作方法，分别定义器形。背孔和内腔由减去体积生成。
- [models.mjs](models.mjs) 复用场景部件及表面处理，将石牛头部的可点选面单独分出。树枝沿曲线变径，石块采用确定性的斜面和尺度变化。材质读取网格局部坐标，因此形体变化也会改变高光和纹理分布。
- [render.mjs](render.mjs) 只在 Vite 预览服务器里接入以上试作，检查两版相机一致。[contacts.mjs](contacts.mjs) 在截图后直接采样小样几何。[check.mjs](check.mjs) 验证离线页并输出总览。

此阶段保留了部分隐藏的原网格，便于比较与复用交互。若采纳某款，应把对应几何独立接入生产模型，移除重复数据，并复核移动端加载、内存和手势。预览的生成器和整包网格数据无需进入应用。
