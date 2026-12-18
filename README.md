<div align="center">

# 🚀 Game-Math · 数学游戏星球

**Play Games. Learn Math —— 把小初高数学变成能玩的游戏**

[![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D?logo=vuedotjs)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/license-MIT-green)](#)

📖 [快速开始](#-快速开始) · 🎮 [玩法](#-玩法乘法口诀模块) · 🏗️ [架构](#-多模块架构) · 🗺️ [路线图](#%EF%B8%8F-模块路线图)

</div>

---

## 📖 项目简介

**Game-Math**（数学游戏星球）是一个游戏化的小初高数学学习平台：不是把题目套上卡通皮肤，而是让知识住进游戏规则里——答对口诀才能给火箭加燃料，连击越猛经验越高，答错的口诀会自动进"错题舱"，在快要忘记的时候跳出来等你复习。

方法论致敬 [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)（香港大学数据智能实验室），并做了本地化落地：

| Game-Anything 理念 | 本项目落地 |
| --- | --- |
| Learn → Play → Reflect → Improve 五步闭环 | 学一学 → 闯关/快问快答 → 错题舱 → 刷三星 |
| Native / Guided 双模式 | 自由模式（览表、随时挑战）/ 引导模式（12 关解锁路径） |
| 平台 + 模块分层架构 | `core/` 核心层 + `modules/` 知识模块层，一模块一目录 |
| GameHub 模块目录 | 平台大厅自动发现注册的模块 |
| `ga export` 单文件离线分发 | `npm run build` 产出单文件 `dist/index.html` 双击即玩 |

**隐私**：所有学习进度只存在本机浏览器 localStorage，零上传。

---

## 🚀 快速开始

```bash
npm install     # 安装依赖
npm run dev     # 开发 http://localhost:5173
npm run build   # 产出 dist/index.html（157KB 单文件，双击即玩）
npm run preview # 本地预览构建产物
```

> 单文件构建（vite-plugin-singlefile）内联全部 JS/CSS，`dist/index.html` 复制到任何电脑、U 盘、微信传输均可直接用浏览器打开，无需安装任何东西。

核心逻辑自测（Node 22.6+ 原生跑 TS，无需测试框架）：

```bash
node .temp/test-logic.ts   # 39 项断言：口诀正确性 / 出题器 / SRS / 星级曲线
node .temp/e2e.mjs         # 21 项 E2E（需先 npm run dev；驱动本机 Edge 真实点击全链路）
```

---

## 🎮 玩法（乘法口诀模块）

**🚀 乘法口诀 · 九九表飞行计划**（小学低年级）

四视图覆盖完整学习闭环：

| 视图 | 循环环节 | 内容 |
| --- | --- | --- |
| 📖 学一学 | **Learn** | 81 格口诀表点读（看+听双通道）；五盏"规律探照灯"：乘 1 不变 / 5 的尾巴 / 9 的阶梯 / 对角线平方 / 交换律只需记一半 |
| 🚀 关卡地图 | **Play** | 12 关引导任务：1~5 逐乘数 → 期中试炼 → 6~9 → 险峰易错集 → 终极试炼；答对加燃料、集满发射；3 星评价；前一关 ≥1 星才解锁下一关 |
| ⚡ 快问快答 | **Play** | 60 秒全表混战，答对 12/20/30 分别得 1/2/3 星，冲个人纪录 |
| 🧹 错题舱 | **Reflect** | Leitner 盒子间隔重复：当天 → 1 天 → 3 天 → 7 天 → 14 天 → 毕业；答对升盒拉长间隔，答错打回 0 号盒 |

记忆科学设计：

- **易错加权出题**：6×7、7×8、8×9 等公认可难的口诀出现频率更高；
- **多通道输入**：答错时自动朗读口诀（Web Speech API，可开关）；
- **干扰项设计**：选项来自"邻居积"（±乘数 / ±1 / ±10），制造真实混淆而非随机数字；
- **激励系统**：XP / 等级曲线 / 连击加成 / 6 枚徽章（首航成功、十连火箭、错题终结者、闪电心算、口诀大师、满星舰队）。

---

## 🏗️ 多模块架构

```
src/
├── core/                      # 核心层（平台能力，模块只依赖它）
│   ├── types.ts               #     GameModuleDef 模块契约
│   ├── module-registry.ts     #     模块注册表（大厅自动发现）
│   ├── srs.ts                 #     间隔重复引擎（Leitner 盒子）
│   ├── gamification.ts        #     激励引擎（XP/等级/星级/徽章）
│   ├── speak.ts               #     中文朗读（Web Speech API）
│   └── stores/progress.ts     #     进度存档（Pinia + localStorage）
├── modules/                   # 知识模块层（一模块一目录，自带路由）
│   ├── index.ts               #     装配点：新模块只改这一处
│   └── multiplication/        # 模块 1：乘法口诀
│       ├── index.ts           #     模块定义 + 12 关配置 + 路由
│       ├── data.ts            #     口诀数据 + 加权出题器
│       └── views/             #     ModuleHome / LearnTable / StagePlay / ReviewRoom
├── views/Home.vue             # 平台大厅（模块卡 + 玩家档案）
└── router/index.ts            # 平台路由 + 聚合各模块路由
```

### 新增一个学习模块（三步）

1. 新建 `src/modules/<id>/`：`index.ts`（导出 `xxxModule: GameModuleDef` 和路由）、`data.ts`、`views/`；
2. 在模块 `index.ts` 里定义关卡（玩法参数化，视图可复用乘法模块的思路）；
3. 到 `src/modules/index.ts`：`registerModule()` + 路由聚合——大厅即刻出现新模块卡。

`core/` 零业务知识，SRS、激励、存档全模块共享。

---

## 🗺️ 模块路线图

| 模块 | 学段 | 状态 |
| --- | --- | --- |
| 🚀 乘法口诀 | 小学低年级 | ✅ v0.1.0 已上线 |
| 🏝️ 加减速算岛（凑十法/破十法） | 小学低年级 | 🔒 规划中 |
| 🍕 分数小当家（切披萨学通分） | 小学高年级 | 🔒 规划中 |
| 🧩 几何拼图大师（全等三角形） | 初中 | 🔒 规划中 |
| 🧭 方程迷宫（解方程点亮迷宫） | 初中 | 🔒 规划中 |
| 📈 函数岛（画函数搭航线） | 高中 | 🔒 规划中 |

---

## 🛠️ 技术栈

Vue 3.5 · TypeScript 5 · Vite 6 · Pinia · Vue Router · 原生 CSS（无 UI 框架，产物极轻）

## 📄 License

MIT

> AI生成
