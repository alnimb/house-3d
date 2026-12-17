# 两人协作约定

## 分支与合并

1. 开始任务：`git switch main`、`git pull`，再执行 `git switch -c feature/任务名`。
2. 每次提交尽量只处理一项可演示的改动，例如 `feat: add room labels` 或 `fix: restore window state`。
3. 提交前至少运行 `npm run build`，并在网页中实际点击改动涉及的功能。
4. 推送功能分支，向 `main` 发 Pull Request。另一人检查画面、操作和资源路径后合并。
5. 更新 `main` 后再开始下一项任务；不要长期保留几周不合并的大分支。

## 文件职责

- `src/scene.js` 负责组装场景、对外控制和统一渲染。修改建筑、家具、环境、人物、设备、材质、光照或特效时，请查阅 [README 的源码索引](README.md#从哪里开始改代码)，在对应模块中修改。外部模型放在 `public/models/`。
- 功能状态、控件及说明文案：主要修改 `src/main.js`、`index.html`、`src/style.css`。
- 改动跨越这两块时，先在 Issue 中约定函数名和状态含义。

## Issue 完成条件

每个功能 Issue 写清楚：**入口在哪里、用户怎样触发、画面与数值怎样变化、怎样重置**。附一张截图或短视频，并说明在演示电脑上是否能稳定运行。

模型和贴图提交前确认来源及使用许可。大文件先评估是否需要 Git LFS；不要把缓存、虚拟环境和生成的 Windows 目录提交到 Git。
