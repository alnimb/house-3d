# 好房子 · 三维可视化系统

用鼠标探索一栋三维住宅，看看燃气报警如何联动阀门、开窗如何改变气流、天气如何影响发电，以及不同生活模式如何控制灯光和窗帘。项目使用 Three.js 渲染场景，用 Vite 启动网页，也可以通过 Electron 打包为 Windows 离线程序。

**第一次使用建议先跑网页版。** 只需要 Node.js 和支持 WebGL 2 的浏览器。模型随项目提供，无需配置数据库、后端服务或 API 密钥。场景中的设备和数值均为教学模拟。

## 快速启动网页版

### 1. 找到项目目录

如果你已经拿到源码，打开同时包含 `package.json`、`package-lock.json` 和 `src/` 的文件夹，在该文件夹打开终端，直接进入第 2 步。课程文件夹中的位置是 `大作业/house-3d-pr/`。

如果从 GitHub 获取源码，请选择 [replace-with-good-house 分支](https://github.com/alnimb/house-3d/tree/replace-with-good-house)。默认分支 `main` 的目录结构和启动方式不同。装有 Git 时可以执行以下命令。

```bash
git clone --branch replace-with-good-house https://github.com/alnimb/house-3d.git
cd house-3d
```

没有 Git 也可以在上面的分支页面选择 **Code → Download ZIP**，解压后进入含有 `package.json` 的目录。

### 2. 安装依赖并启动网页

安装 [Node.js](https://nodejs.org/) 22.12.0 或更高版本，推荐 24 LTS。安装后重新打开终端，逐行执行以下命令。前两行应分别显示 Node.js 和 npm 的版本号。

```bash
node -v
npm -v
npm ci
npm run dev
```

首次安装通常需要联网。`npm ci` 会按锁文件重新安装依赖，日常启动只需执行 `npm run dev`。如果 PowerShell 提示禁止运行 `npm.ps1`，可将命令中的 `npm` 换成 `npm.cmd`。

### 3. 打开页面并确认运行正常

保持终端开启，用 Chrome 或 Edge 打开终端中 `Local` 后面的地址，通常是 <http://127.0.0.1:5173/>。请使用这个地址，直接双击 `index.html` 会导致模块或模型加载失败。

页面中央应出现住宅，顶部的“加载中”会变为帧率。点击客厅沙发，右侧“当前选中”应显示“客厅沙发”。结束使用时，回到终端按 `Ctrl+C` 停止服务。

## 第一次操作

在中央画面按住鼠标左键拖动旋转视角，滚动滚轮缩放，单击家具或设备查看信息。点击顶部的“显示屋顶”看外观，再点“隐藏屋顶”看室内。

从左侧选择一个功能，在右侧“实时信息”面板操作，观察中间的房屋和右侧数值。

| 左侧入口    | 试一试                                                   | 应看到的变化                                               |
| ----------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| 01 安全耐久 | 点击“触发燃气泄漏”，观察后点“解除报警并恢复”             | 厨房风险区域高亮，报警器变红，燃气阀显示关闭，通风路径出现 |
| 02 健康舒适 | 将“模拟时间”从 6:00 拖到 12:00，再点“打开窗户，查看气流” | 日照方向和阴影改变，窗户打开，气流光点沿路径移动           |
| 03 绿色低碳 | 设为 12:00，依次选择“晴天”和“多云”                       | 发电功率从 4.8 降到 1.7 kW，电网补充从 0.0 升到 0.5 kW     |
| 04 智慧便捷 | 依次点击“回家”“观影”“离家”                               | 窗帘从打开变为关闭，客厅灯从明亮变为柔和，最后熄灭         |

**切换功能会保留之前的设置。** 舒适和绿色共用同一个时间。燃气报警期间会自动通风，所以手动关窗后仍能看到气流。需要单独测试开窗效果时，先解除报警。

- **总览视角**只调整镜头。要回到介绍面板，点击左侧“房屋总览”。
- **重置演示**会返回房屋总览，恢复到晴天 10:00、回家模式、无报警、关窗、屋顶隐藏，并清除选中信息。

光伏模拟按 `4.8 × sin(π × (小时 − 6) / 12) × 天气系数` 计算发电功率，时间范围为 6:00–18:00。晴天系数为 1，多云为 0.35，家庭用电固定为 2.2 kW。面板保留一位小数。

## 构建和离线运行

### 预览构建后的网页

在项目目录中执行以下命令，再打开终端显示的预览地址。修改源码后需要重新构建才能在预览中看到更新。

```bash
npm run build
npm run preview
```

构建文件在 `dist/`。部署时将其中的全部内容放到静态网站根目录，保留 `assets/` 和 `models/` 的相对位置。

### 生成 Windows 离线版

如果已经收到完整的 `GoodHouse-win32-x64` 文件夹，在本地双击其中的 **启动好房子.cmd**，演示电脑无需安装 Node.js。

从源码制作离线包时，在 Windows 10/11 x64 上完成 `npm ci` 后，先联网下载 Electron 运行时。

```powershell
npm exec install-electron
```

接下来按用途选择一条命令，两条命令都会自动构建网页。

| 用途               | 命令                  | 结果                                |
| ------------------ | --------------------- | ----------------------------------- |
| 本机试用桌面版     | `npm run desktop`     | 打开独立的应用窗口                  |
| 生成可复制的离线版 | `npm run package:win` | 生成 `release/GoodHouse-win32-x64/` |

打包会重建同名输出目录。交付时请压缩**整个文件夹**，单独复制 `electron.exe` 会缺少程序资源。重新执行 `npm ci` 后，如提示 `Electron runtime missing`，再次执行 `npm exec install-electron`。

## 常见问题

| 现象                                  | 处理方法                                                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 找不到 `package.json`                 | 检查当前目录和分支。若只看到课程 PDF 和项目文件夹，先进入 `house-3d-pr/`                                   |
| 找不到 `vite` 或提示 Node.js 版本过低 | 用 `node -v` 确认版本，重新打开终端，在项目目录运行 `npm ci`                                               |
| 地址打不开                            | 确认开发服务仍在运行。端口被占用时，Vite 可能选择其他端口，以终端的 `Local` 地址为准                       |
| 能看到面板，中央没有房屋              | 确认使用本地 HTTP 地址，在浏览器中开启硬件加速并重启，检查是否支持 WebGL 2                                 |
| 房屋正常但缺少餐椅                    | 检查 `public/models/chair.obj`。如果文件丢失，可用 `npm run model:generate` 重新生成，再刷新页面或重新构建 |

## 从哪里开始改代码

| 想修改的内容                                 | 文件                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 页面结构、导航和样式                         | [index.html](index.html)、[src/style.css](src/style.css)                                                                       |
| 右侧控件、模拟数值和重置逻辑                 | [src/main.js](src/main.js)                                                                                                     |
| 场景组装、相机、物体选择、设备联动和渲染循环 | [src/scene.js](src/scene.js)                                                                                                   |
| 材质、程序纹理和纹理缓存                     | [src/materials.js](src/materials.js)                                                                                           |
| 天空、雾、草地、道路和树木                   | [src/environment.js](src/environment.js)                                                                                       |
| 居民模型                                     | [src/characters.js](src/characters.js)                                                                                         |
| 燃气设备、灯具、窗帘和光伏系统               | [src/devices.js](src/devices.js)                                                                                               |
| 太阳、环境光、阴影和日照变化                 | [src/lighting.js](src/lighting.js)                                                                                             |
| 燃气云团、气流和能源流动动画                 | [src/effects.js](src/effects.js)                                                                                               |
| 房屋结构和门窗                               | [src/house.js](src/house.js)                                                                                                   |
| 家具布局和 OBJ 餐椅加载                      | [src/furniture.js](src/furniture.js)                                                                                           |
| 通用建模函数和餐椅模型                       | [src/modelKit.js](src/modelKit.js)、[public/models/chair.obj](public/models/chair.obj)、[生成脚本](scripts/generate-chair.mjs) |
| 桌面窗口、本地资源服务和 Windows 打包        | [electron/main.cjs](electron/main.cjs)、[scripts/package-desktop.mjs](scripts/package-desktop.mjs)                             |

例如，要调整“观影”模式的亮度，先看 `src/main.js` 中的 `applyState()` 如何传递模式，再修改 `src/scene.js` 中的 `setSmartMode()`。保存后在开发页面切换三种模式，检查灯光和右侧描述是否一致。

提交改动前运行 `npm run build`，并在页面中验证改动和重置操作。协作约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。`node_modules/`、`dist/` 和 `release/` 均为本地生成目录，无需提交。
