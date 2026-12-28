# PivotPatch 定帧

**框住一帧的腰带扣，给整段动画对齐支点。** 脚下不再乱跳，围巾和提灯照常摆动。浏览器本地处理，导出透明图集、动图或可运行的 Godot 4 工程。

[在线使用](https://shindaialice.github.io/PivotPatch/?lang=zh) · [下载单文件离线版](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/PivotPatch.html) · [Godot 示例工程](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/PivotPatch-demo.zip) · [English](README.md)

![左边是原始的苔灯信使，右边的信使双脚固定，围巾和提灯仍然在动](docs/compare.zh-CN.gif)

挥剑、摆尾或提灯都会让整幅图的外框发生变化。选一小块稳定的图案，就能用它的位置计算每帧该移动多少。PivotPatch 没有运行时依赖，不需要账号，也不会上传素材。

## 用苔灯信使试一遍

1. 打开时示例已经对齐。点一下 **撤销**，右图就会恢复到原始位置。
2. 选第 **01** 帧，点 **框选特征**，在右图圈住腰带上的亮色搭扣，然后播放对比。跳跃动作可以先选 **仅水平 X**，保留起跳高度。
3. 点任意缩略图暂停。拖动右图、点选支点或用方向键微调。按住 Shift 每次移动 8 像素，可叠加上一帧检查落脚点。
4. **导出图集** 可以下载 PNG、JSON、GIF、APNG 透明动图或 Godot 工程。**保存进度** 会把源图像、时长和支点写进本地 `.pivot.json` 文件，下次用「导入素材」继续。关闭页面前请先保存。

[下载原始 8 列图集](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss.png) · [查看修正后的透明动图](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-aligned.png) · [界面截图](docs/editor-zh.png)

## 让动作多停两拍

[打开变速示例](https://shindaialice.github.io/PivotPatch/?lang=zh&example=timing) · [下载可编辑工程](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-timed.pivot.json) · [变速 GIF](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-timed.gif) · [Godot 4 变速工程](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-timed.zip)

打开示例，点播放看提灯在第 05 帧稍作停顿。点该帧，将时间线下方的 **单帧停留** 从 3× 改成 1×，再播放一次。8 FPS 下，3× 对应 375 毫秒，整轮从 1 秒延长到 1.25 秒。图集仍然只有 8 格。

- 每帧可选 1× 到 30×，包括空帧。**重置时长** 只影响当前选择的动画，选择「全部」时会重置所有帧。对齐位置和 FPS 不变，可撤销。
- 预览、两种 GIF、APNG 和 Godot 都按帧计时。GIF 把累计时间舍入到百分之一秒。APNG 与 Godot 保留 `hold / fps` 的时间比例。
- `sheet.json` 与 `.pivot.json` 用 `frames[i].hold` 记录倍数，旧工程未设置时按 1× 打开。单张 PNG 图集只含像素，使用自写播放器时请同时保留 JSON。

[![第 05 帧设为 3 倍，单帧 375 毫秒，整轮 1.25 秒](docs/editor-zh.png)](https://shindaialice.github.io/PivotPatch/?lang=zh&example=timing)

## 把对齐过程做成 GIF

上面的动图就是从 **导出图集 → 对比 GIF** 保存的。左边用原图位置，右边用调整后的支点。两侧共用同一套镜头和森林背景，画面固定为 720 × 272，适合放到项目介绍里。导出前可以先选动作、调帧率，预览缩放和辅助线不会影响结果。

只要角色就选 [透明 GIF](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-aligned.gif)。每段动画共用最多 255 种可见颜色，透明度通道小于 128 的像素变透明，其余变为不透明。要保留半透明阴影或更多颜色时，请选 **透明动图 APNG**。只有一帧时可直接下载 PNG 图集。

[中文操作演示](https://github.com/ShindaiAlice/PivotPatch/releases/download/v0.3.0/PivotPatch-zh.mp4) · [保存对比动图](docs/compare.zh-CN.gif)

## 导入自己的素材

- 可拖入一张静态 PNG / WebP 图集，填写行、列、间距和边距。每格的宽高都要能整除。多张图片按文件名中的数字排序，例如 `run2` 在 `run10` 前。
- 一行一个动作时勾选「每行作为一段动画」。在时间线上选择某行，批量对齐和动图导出只处理这一段。图集和 Godot 工程始终保留全部动作。
- 匹配算法最多采样 16 × 16 个 RGBA 点，在当前预估位置周围 72 像素内寻找平移。请选大小和颜色稳定、容易辨认的细节。旋转、缩放、遮挡或重复图案都可能导致误判，导出前请播放检查。
- 匹配不确定时保留原位，点「需复核」逐帧检查。透明空帧保留时长。图集按全部帧的可见像素和支点计算共同边界，包括低透明度的光点。
- 最多 160 帧，单边最多 8192 像素，输入总像素和输出图集分别不超过 16,777,216 像素，文件合计不超过 128 MiB。APNG 导出需要浏览器支持 `CompressionStream`。导入动图前请先拆帧。

## 用在游戏里

解压 ZIP，在 Godot 4 导入 `project.godot` 后运行场景。要用于已有工程，先确认没有同名目录，再把 `pivotpatch` 文件夹复制到 `res://` 下。把 `frames.tres` 赋给 `AnimatedSprite2D`，关闭 **Centered**，按包内说明把 **Offset** 设为支点坐标的相反数。

JSON 用左上角为原点。`frames[i].x/y` 是输出单元格在图集中的位置，`drawOffset` 是原始帧画在格内的偏移，`pivot` 是相对单元格的共同支点。动画起始帧从 0 计数。只有对比 GIF 包含森林背景。参考线和上一帧叠影不会出现在导出结果中。

## 开发

用 Node.js 20 或更高版本执行 `node build.js` 和 `node --test` 即可构建和测试。执行 `node build.js --check` 核对 HTML 与源码是否一致。浏览器回归脚本与 Godot 4.5.1 实测方法见[开发说明](README.md#develop-and-verify)。

代码和原创示例角色「苔灯信使」采用 [MIT 许可](LICENSE)。导入素材的权利归素材原权利人所有。
