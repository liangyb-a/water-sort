# 水排序拼图（H5 + 微信小程序）

一款基于 **uni-app + Vue 3 + Vite** 开发的水排序（Water Sort）益智小游戏。一套代码同时构建 H5 网页与微信小程序，共 20 关，全部关卡经求解器验证必定可解。

## 技术栈

| 项目 | 方案 |
| --- | --- |
| 框架 | uni-app + Vue 3（`<script setup>`） |
| 构建工具 | Vite |
| 样式 | rpx + Flex 布局，跨端自适应 |
| 组件 | 仅使用 `view` / `text` / `button` 等跨端基础组件 |
| 游戏逻辑 | 独立纯 JS 模块 `src/utils/game.js`，与 UI 解耦 |
| 本地存储 | `uni.setStorageSync`（解锁关卡、最佳步数、引导标记） |

## 目录结构

```text
newProject/
├─ src/
│  ├─ pages/
│  │  └─ index/
│  │     └─ index.vue        # 主游戏页面（界面 + 交互）
│  ├─ utils/
│  │  └─ game.js             # 倒水规则、关卡生成、DFS 求解器
│  ├─ static/                 # 静态资源（可选）
│  ├─ App.vue                 # 全局样式
│  ├─ main.js                 # 应用入口
│  ├─ pages.json              # 页面路由与导航配置
│  └─ manifest.json           # H5 / 微信小程序配置
├─ dist/
│  └─ build/
│     ├─ h5/                  # H5 构建产物（相对路径，可部署到任意子目录）
│     └─ mp-weixin/           # 微信小程序构建产物（可导入开发者工具）
├─ preview/                   # 界面预览截图
├─ index.html                 # H5 入口
├─ vite.config.js             # Vite 配置（base: './'）
├─ package.json               # 依赖与脚本
└─ README.md                  # 本文档
```

## 快速开始

```bash
cd E:\newProject
npm install
```

> 建议使用 Node.js 18+。依赖安装完成后即可进行开发或构建。

### 开发模式

```bash
# H5：浏览器打开终端提示的地址（默认 http://localhost:5173）
npm run dev:h5

# 微信小程序：用微信开发者工具打开 dist/build/mp-weixin 预览
npm run dev:mp-weixin
```

### 打包构建

```bash
# H5 静态站点 → dist/build/h5
npm run build:h5

# 微信小程序 → dist/build/mp-weixin
npm run build:mp-weixin
```

## 运行与发布

### H5

- 产物目录：`dist/build/h5`，资源使用相对路径（`base: './'`），可直接部署到任意静态服务器或站点子目录。
- 必须通过 HTTP(S) 访问，不要直接双击 `index.html`（浏览器会限制本地资源加载）。
- 本地快速预览：

  ```bash
  cd dist/build/h5
  python3 -m http.server 4173
  # 浏览器打开 http://localhost:4173
  ```

- 桌面浏览器中页面自动限制为 480px 宽并居中显示，移动端全屏适配。

### 微信小程序

- 用**微信开发者工具**选择「导入项目」，目录选择 `dist/build/mp-weixin`。
- 当前 AppID 为测试号 `touristappid`；正式上线前请将 `src/manifest.json` 中 `mp-weixin.appid` 替换为真实 AppID，然后重新构建。
- 构建完成后可在开发者工具中预览、上传、发布。

## 游戏规则

- 每瓶容量 **4 格**，数组下标 0 为瓶底，末尾为瓶口。
- 点击一个瓶子选中，再点击另一个瓶子倒水：
  - 只能倒出瓶口连续的**同色**水块；
  - 目标瓶必须未满，且为空或瓶口颜色与源瓶口相同；
  - 每次倒出数量 = `min(同色块数量, 目标剩余空间)`。
- 胜利条件：所有瓶子要么为空，要么装满且只有一种颜色。
- 功能：撤销、重开、提示（DFS 求解器缓存整条解法，连续点击可逐步跟随）。
- 首次进入显示玩法引导；通关后显示星级弹窗；自动保存解锁关卡与每关最佳步数。

## 关卡设计

共 20 关，每关固定 **7 个瓶子**（上排 3 个、下排 4 个），开局保留 2 个空瓶。采用「洗牌 + 求解器验证」生成，保证每关必定可解。颜色数为 5 种，难度随关卡逐步递增。

| 关卡 | 瓶子数 | 空瓶数 | 颜色数 |
| --- | ---: | ---: | ---: |
| 1 – 20 | 7 | 2 | 5 |

## 界面说明

- 顶部仅居中显示「第 X 关」，无标题、无颜色数统计。
- 瓶子采用卡通玻璃风格：深色圆润描边、瓶口双横线、圆肩直筒瓶身、纯色液体分层、瓶底椭圆阴影。
- 选中态：源瓶上浮 + 蓝色发光；合法目标瓶显示绿色虚线描边，无文字提示。
- 底部按钮：撤销 / 重开 / 提示。

## 交付包说明

| 文件 | 用途 |
| --- | --- |
| `newProject.zip` | 完整工程（含源码与构建产物），解压到 `E:\` 即得到 `E:\newProject` |
| `water-sort-puzzle-h5.zip` | H5 静态包，解压后部署到静态服务器 |
| `water-sort-puzzle-mp-weixin.zip` | 微信小程序工程包，用开发者工具导入 |
| `preview/` | 主界面、选中态、通关弹窗预览图 |

## 常见问题

1. **H5 打开后是空白？** 请通过 HTTP 服务访问构建产物，不要用 `file://` 直接打开。
2. **小程序导入后报错？** 确认导入的是 `dist/build/mp-weixin` 目录（含 `project.config.json`、`app.json` 等），且已安装微信开发者工具最新版。
3. **修改代码后产物没更新？** 重新执行对应平台的 `build` 命令；修改 AppID 等配置需要修改 `src/manifest.json` 后重新构建。
4. **提示功能偶尔较慢？** 提示使用 DFS 求解器并限制最大搜索节点数；20 关均已在生成时验证过可解性。
