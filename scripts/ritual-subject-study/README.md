# 仪式器物精修小样

2026-12-12。复用[仪式场景的光色与背景景深](../../docs/research/2026-12-12-ritual-light-and-focus.md)，保留现版作对照。每场试做 A 温润手作、B 明快彩绘、C 深色描金三种处理。Vite 仅在本预览里加载 [adapter.mjs](./adapter.mjs)，对场景本身的材质和局部几何做调整。应用端的渲染器和默认场景保持原状。

## 看图和试玩

在仓库根目录备好依赖和 LFS 资源后运行下面两条命令。截图使用本机 Chrome，也可用环境变量 `WBR_CHROME` 指定浏览器路径。

```sh
node scripts/ritual-subject-study/render.mjs
node scripts/ritual-subject-study/check.mjs
```

输出在 `artifacts/ritual-subject-study/`。打开 `compare.html` 可离线选款，图片需和页面保存在同一目录。木鱼、金铃各用一组稳定画面，另四场各取初始及展示两组画面，共 40 帧。展示图使用场景的进度参数 3，不代表每场都已完成。长图为 `overview.png` 和 `initial.png`。六张推荐样图另存为 `favorites.png`，不会替用户选款。

```sh
node scripts/ritual-subject-study/render.mjs --serve
```

打开 [本机对照页](http://127.0.0.1:5187/study/)，点图可放大或从头试玩。沿用独立场景预览入口，不写入应用进度，未启用声音。选择保存在当前浏览器、当前站点。预览运行时在另一终端执行 `node scripts/ritual-subject-study/check.mjs --live` 会逐个检查 24 个版本的加载，并点按一次风铃 B。检查范围为画面对照、页面交互和场景加载，未覆盖真机性能和全部操作流程。

## 实际呈现和来源边界

| 场景 | 画面对照重点 | 沿用的来源卡 |
| --- | --- | --- |
| [木鱼](../../packages/app/src/woodfish/README.md) | 鱼身和槌头的木纹方向、开口与坐垫 | [chinese-buddhism](../../content/traditions/chinese-buddhism.md) |
| [风铃](../../packages/scenes/src/furin-wind-chime/README.md) | 玻璃、纸签及挂起后铃口与屋檐的间隔，三款共享调整后的挂起机位 | [furin-wind-chime](../../content/traditions/furin-wind-chime.md) |
| [达摩](../../packages/scenes/src/daruma-eye-painting/README.md) | 眉须曲面和笔锋、眼部墨色高光、外壳质感 | [daruma-eye-painting](../../content/traditions/daruma-eye-painting.md) |
| [纸鹤](../../packages/scenes/src/crane/README.md) | 纸面渐变、印花和折面明暗 | [origami-crane-senbazuru](../../content/traditions/origami-crane-senbazuru.md) |
| [金铃](../../packages/scenes/src/shrine-suzu-bell/README.md) | 金属反光、开口、编绳与木架 | [shrine-suzu-bell](../../content/traditions/shrine-suzu-bell.md) |
| [烛台](../../packages/scenes/src/votive-candle-catholic/README.md) | 点火前后的蜡身透光及拱门反光 | [votive-candle-catholic](../../content/traditions/votive-candle-catholic.md) |

按[核查规范](../../docs/scene-provenance.md)区分既有来源与产品表达。配色、花绘、水纹、金线、星点及材质名称均为这次的视觉试验，不主张器物实物采用这些工艺，也不赋予它们传统含义。沿用[逐场审阅记录](../../docs/research/2026-10-19-scene-culture-audit.md)已有证据范围和访问状态，本次未重新访问外链。未调整操作、标题、文案、目录、注册表、元数据和来源绑定。若将候选版纳入正式场景，需按最终选款再核对实物和来源范围，同步对应文档与测试。
