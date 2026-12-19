# GAMES101 图形学实验室

按闫令琪老师 GAMES101 2020 年官方课程的 22 讲组织的独立学习网站。
React + 原生 WebGL + KaTeX，教学文字、算例与练习独立撰写，提供官方讲义页码链接。

在线学习：[GAMES101 图形学实验室](https://cuupe.github.io/games101-visual-lab/)。

## 学习路线

每讲从一个具体问题开始。先拖动图中的参数，预测结果，再分四步检查推导。想验证推论时，打开 A/B 对照实验，固定 A 组，只调整 B 组。两幅图共享视角、光栅探针和 Bézier 控制点，参数差异与计算结果分别列出。窄屏会将两幅图上下排列。

- 22 个专题推演，含 88 个推理步骤、22 幅可调参数的数学图、22 道迁移问题和 22 组对照预设。
- 原有 144 节知识点讲解、432 幅可放大的 SVG 图解、188 个算例、22 个推导工作坊和 263 道自测题。
- 22 个 WebGL 主实验、43 项引导任务、5 个原有专题实验，以及新增的镜面反射、玻璃球折射、景深和布料模拟。
- 不提供在线编译或代码执行。作业 0–8 可从「课程资料与参考」中的官方公告进入，在本地完成。旧作业书签会打开对应讲次的讲解，网页不会清除以前保存在浏览器中的项目数据。

| 讲次 | 可以动手验证的问题 |
| --- | --- |
| [01–04 数学与变换](https://cuupe.github.io/games101-visual-lab/#lesson/4/theory) | 斜基、仿射逆变换、投影矩阵和深度精度。由两个中心平面的投影倍率反推相机距离。 |
| [05–09 采样与着色](https://cuupe.github.io/games101-visual-lab/#lesson/6/compare) | 逐格查看子采样颜色和重心权重。切换法线、漫反射和高光，比较透视校正和屏幕线性 UV。 |
| [10–12 几何](https://cuupe.github.io/games101-visual-lab/#lesson/10) | 对照距离场截面、三维球面追踪、梯度法线和步数热力图。拖动 Bézier 控制点，观察切线。检查深度偏移和 PCF。 |
| [13–18 光传输与外观](https://cuupe.github.io/games101-visual-lab/#lesson/16/compare) | 跟踪镜面反射链，探索玻璃界面的反射、折射和吸收。在同样的采样预算下比较均匀半球与余弦加权。 |
| [19–20 相机与颜色](https://cuupe.github.io/games101-visual-lab/#lesson/19) | 用镜头孔径采样观察景深，跟踪两个固定场景点的视差，区分亮度截断和色域限制。 |
| [21–22 动画与模拟](https://cuupe.github.io/games101-visual-lab/#lesson/22/compare) | 独立单步推进两组振子，比较同一时刻的误差。改变布料固定点、风力与刚度，观察形变、拉伸和能量。 |

## 本地运行

需要 Node.js 20.19+ 或 22.12+。在本目录执行以下命令。

```sh
npm ci
npm run dev
```

默认地址为 `http://127.0.0.1:5178/`。使用支持 WebGL 的浏览器。阅读、自测和交互式数学图不依赖 WebGL。自测和学习进度保存在当前浏览器。

## 验证与维护

```sh
npm test
npm run build
npm run preview
```

`npm test` 检查内容结构、KaTeX 解析、课件链接与页码、实验参数、图解文件及关键数学模型。运行预览时请先关掉占用同一端口的开发服务器。可选的浏览器回归需要本机 Chrome 和 Playwright，在另一终端执行以下命令。

```sh
npm install --no-save --package-lock=false playwright
node scripts/check-site.cjs
```

脚本在两种视口下逐讲检查推演、控件、WebGL 像素、公式、实验和自测入口。可通过 `SITE_URL` 指定不同的预览地址。运行 `npm run illustrations` 可从 `scripts/illustrations/` 重新生成静态图解，专题交互图由 `src/Study*.jsx` 计算。

## 实验边界

- 光栅化演示按规则子像素网格计算可见颜色，再用 WebGL 绘制放大结果。阴影使用两遍深度比较，3 × 3 PCF 平均九个比较结果。
- 路径追踪只模拟漫反射与环境光，最多 6 次表面反弹。有限深度会截断更长的路径。无浮点渲染目标时会回退到 8 位编码累积。
- 光学专题使用固定教学场景。玻璃球省略内部多次反射、玻璃投影和焦散。景深实验固定视场与曝光，每像素最多 32 个孔径样本。
- 布料使用质点与距离弹簧、半隐式 Euler 积分和简化风力，不处理自碰撞与断裂。

## GitHub Pages 托管

仓库与网站已公开，HTTPS 已启用。Vite 使用相对路径。部署配置位于 [Pages 工作流](.github/workflows/pages.yml)，采用手动触发。推送到 main 后，在 Actions 中运行 “Publish learning site to GitHub Pages”。工作流先执行测试与生产构建，再发布 `dist`。

## 资料来源

- [闫令琪老师的官方课程主页及 22 讲课件](https://sites.cs.ucsb.edu/~lingqi/teaching/games101.html)。`src/course/sources.json` 记录各 PDF 的网址、物理页数与校验值。网页链接原讲义，专题推演和实验属于独立编写的扩展。
- [GAMES 官方论坛](https://games-cn.org/forums/)。`public/homework/manifest.json` 仅保留作业公告链接、原包地址和校验值。
- [KaTeX](https://katex.org/)、React 和 Vite 的许可见对应依赖包。课件及官方作业的权利归原作者。本网站为独立学习辅助项目。
