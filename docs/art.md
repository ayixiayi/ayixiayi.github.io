# 远方的宫殿

## 原画

[画册](https://www.ayixiayi.com/plates/)将 Theodor Kittelsen 的 _Far, far away Soria Moria Palace shimmered like Gold_（1900）与程序生成的山谷并排对照。原画只在画册展示，[关于页](https://www.ayixiayi.com/about/)也列出作者和图像来源。

- [挪威国家博物馆藏品 NG.M.00546](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00546)
- [Google Art Project 数字图像，Wikimedia Commons 标注为公有领域](https://commons.wikimedia.org/wiki/File:Theodor_Kittelsen_-_Far,_far_away_Soria_Moria_Palace_shimmered_like_Gold_-_Google_Art_Project.jpg)

本站用 960 和 1920 像素宽的 WebP 提供原画。浏览器按屏幕尺寸选择文件。画册的分界线裁切原画图层，可拖动或用方向键调整。禁用脚本时原画与默认生成图均可见。

## 用代码画出距离感

生成图省去了近处的旅人，改用山脊的重叠、雾的浓淡和松树的尺度表现距离。用 [种子 1971](https://www.ayixiayi.com/plates/?seed=1971) 和 [种子 4219](https://www.ayixiayi.com/plates/?seed=4219) 可以比较夕照和夜色下的山谷。

- [绘图引擎](../src/art/landscape.ts) 用同一个种子驱动伪随机数和多尺度噪声。先确定谷口位置、宽度、地平线和色调，再让远处的光源、建筑和山脊共享这套坐标。
- 画天空和云层后，从远到近叠加山体。每层先确定轮廓，再补坡面明暗和雾。远处的塔楼沿山脊排列，近处的松树和最后一层颗粒给画面增加纹理。生成过程不采样原画。
- 绘图任务按固定顺序分帧执行，画完即停。同一种子在相同尺寸和渲染环境下可复现。浏览器的抗锯齿和编码差异可能改变个别像素。

## 维护

[交互组件](../src/components/GenerativeLandscape.astro) 默认显示 1600 × 1000 的静态海报。只有用户请求重画或访问种子链接时才加载绘图引擎。绘制完成后更新地址，失败时保留可用的上一幅图或默认海报。分享和下载跟随当前显示的生成图。

修改引擎、默认种子或 [图录](../src/data/plates.json) 后，在开发服务器运行时执行 `npm run art:poster`。脚本只输出默认海报和 960 × 600 的画册缩略图。原画文件单独维护。首页背景与分享图由各自的构建脚本生成。
