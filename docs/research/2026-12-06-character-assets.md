# 仪式场景的人物模型选型

项目实际采用免费 CC0 的 **Kenney Mini Characters**。以下保留早期候选的考察，五个场景的最终素材、改造范围和截图核查见[实际接入记录](2026-12-06-chibi-ritual-characters.md)。

2026 年 12 月 6 日核对作者、发行商和工具维护方的公开说明。以下建议针对《浇水敬老》《千岁赠糖》等五个人物场景。模型的面数取自作者资料，实际包体、手指骨骼与手机帧率仍待样片验证。

## 当前选型方向：Q 版人物

用户希望五个仪式场景采用大头短身的 Q 版人物。优先比较长者坐下承水、孩子伸手接糖时的轮廓和表情。下方早期候选保留作格式、授权和骨骼对照。

**Cozy Townsfolk** 是与场景角色最贴近的一套。作者列出十个已绑定的 Q 版村民，包含奶奶、小孩和多位成人。完整版提供逐角色 GLB、Blender 控制骨架以及坐下等动作，作者允许用于商业项目，禁止单独再次分发模型。免费样角为邮递员，提供 FBX 和 Blender 文件，适合先看画风和关节。该包于 2026 年 11 月发布，手指能否摆成接水的掌形及在本项目中的运行效果仍待实测。[作者预览与授权](https://lumenversegames.itch.io/cozy-townsfolk) · [免费样角](https://lumenversegames.itch.io/cozy-townsfolk-free)

**Meshtint Cute Series** 是可比较的另一种 Q 版外观。以女性村民包为例，脸、头发和服装可搭配，提供 FBX、PSD 和 Unity 包。作者列出的完整搭配约 2,000–4,000 个三角形。该包页面列出了女性村民的脸型与造型部件，长者和儿童需另选或调整。若采用，应为当前仪式场景单独选衣与摆手。[作者角色图与规格](https://www.meshtint.com/products/female-peasant-modular-pack-cute-series)

## 早期通用角色包对照

**Hodaart · LowPoly Character Collection 3。** 这套通用低多边形角色覆盖长者、成年人和孩子。作者列出 10 个已绑定骨骼的角色，每个 5,288 至 7,200 个三角形，共用一张 2048 × 2048 颜色图集和一个材质。下载页提供 Unity 包，接入 Three.js 前需提取模型、材质和骨骼并导出 GLB。随包待机、行走等动作可作基础，承水和接糖的手势需要专门制作。[作者预览及规格](https://hodaart.itch.io/lowpoly-character-collection-3) · [Unity 商店页](https://assetstore.unity.com/packages/3d/characters/humanoids/low-poly-character-collection-3-388758)

Unity 商店版列为免费，使用 Standard Unity Asset Store EULA。Unity 允许在其他引擎中依约使用，限制单独分发模型和向用户提供可提取的原始资产。若采用该渠道，发布前应核对 Web 版本如何交付角色文件。[Unity 对跨引擎使用和分发的说明](https://support.unity.com/hc/en-us/articles/34387186019988-Can-I-use-assets-from-the-Asset-Store-with-other-engines)

**Quaternius · Universal Base Characters。** 适合作为可自由改造并随 App 分发的角色底模。作者提供已绑定的人形骨骼、glTF 和 FBX，整套设计覆盖普通、青少年和超级英雄三种比例，平均每个角色约 13,000 个三角形，采用 CC0。普通体型可以用来做递哈达的两位成人。做长者和幼童需要再调整脸部、体态与服装。标准包可免费下载，含绑定模型的 Blender 源文件属于单独的 Source 版本。[外观和技术规格](https://quaternius.com/packs/universalbasecharacters.html) · [版本与内容](https://quaternius.itch.io/universal-base-characters)

## 为项目制作各年龄的人物

**MakeHuman / MPFB。** 这是 Blender 中的角色制作工具，可以调年龄、身高、身材比例和局部五官，年龄选项覆盖孩童到老年。希望同一套角色有自然的年龄差、可反复换衣或改体型时，这一路线最有价值。核心模型、形态和皮肤为 CC0，新增第三方衣发以各素材授权为准。导出时可选择轻量代理模型、游戏骨骼和基于贴图的材质，再为项目统一衣着和配色。[体型和脸部示例](https://static.makehumancommunity.org/mpfb/docs/characters/modeling.html) · [年龄范围](https://static.makehumancommunity.org/mpfb/docs/randomization/phenotype.html) · [资产授权](https://static.makehumancommunity.org/mpfb/faq/can_i_sell_models.html) · [导出说明](https://static.makehumancommunity.org/mpfb/docs/exporting/index.html)

**动作衔接。** 现有《白绢迎客》已按布巾位置计算四只手的托接落点。换成蒙皮角色后，可以把这些位置用作骨骼目标，重做肘腕姿势并检查布与手的接触。MPFB 默认骨骼可添加手部 IK 辅助。Mixamo 提供双足人形自动绑定和可用于商业作品的动画，适合补待机、走路。Adobe 说明国家代码为中国的账户无法使用 Mixamo。选型样片优先在当前镜位对比新旧角色，再决定是否铺开到双人场景。[现有托接实现](../../packages/scenes/src/tibetan-khata-greeting/model.ts) · [MPFB 骨骼与手部 IK](https://static.makehumancommunity.org/mpfb/docs/characters/rig.html) · [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)
