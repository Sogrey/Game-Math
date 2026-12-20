# Game-Math 开发状态与交接文档

> 用途：新对话/新会话接入时快速了解项目现状。**先读本文，再读 README.md**。
> 本文档随里程碑更新，最后一次更新：2026-12-19（用户系统上线后）。

---

## 一、项目一句话定位

小初高数学**游戏化学习平台**（理念来自 HKUDS/Game-Anything：Learn → Play → Reflect → Improve 闭环）。
Vue3 + Vite + TS + Pinia + Vue Router，**单文件构建**（`vite-plugin-singlefile`），可离线双击打开，也部署在 GitHub Pages。

- 线上地址：<https://sogrey.github.io/Game-Math/>
- 远程仓库：`git@github.com:Sogrey/Game-Math.git`（main 分支）
- **永远不要直接推送**：按 git-commit-helper 技能三步确认流程（确认①分组 → 确认②执行 → 确认③推送），且推送前先 `git fetch` 核对。

---

## 二、当前状态快照

| 项 | 状态 |
| --- | --- |
| 已上线模块 | ① 乘法口诀（12 关）② 加减速算岛（12 关）③ 比大小（12 关基础 + 50 层比较魔塔 + 快问快答 + 错题舱）；**本地用户系统（注册/登录/多用户隔离）** |
| 最新提交 | 以 `git log` 为准（用户系统 feat 已推送后），CI 全绿 |
| 工作区 | 干净 |
| 构建产物 | `dist/index.html` 约 325KB / gzip 95KB，单文件内联全部 JS/CSS |
| 测试 | 逻辑单测 4 套 + E2E 4 套，**全绿**（数字见第六节） |
| 路线图待做 | 分数小当家（🍕）、几何拼图大师（🧩）、方程迷宫（🧭）、函数岛（📈） |

---

## 三、目录结构速览

```
src/
├── main.ts / App.vue            # App.vue 里 RouterView :key="$route.fullPath"（勿删，见踩坑①）
├── router/index.ts
├── styles/main.css              # 全局主题（太空童趣风）
├── core/                        # 零业务知识，全部模块共享
│   ├── auth.ts                   #   本地用户系统（注册/登录/登出，账密 salt+哈希，数据不出网）
│   ├── types.ts                 #   GameModuleDef 契约
│   ├── module-registry.ts
│   ├── srs.ts                   #   Leitner 盒子（0/1/3/7/14 天）
│   ├── gamification.ts          #   8 枚徽章 + XP；终局徽章以 finalBadgeId 参数解耦
│   ├── speak.ts                 #   Web Speech 朗读
│   └── stores/progress.ts       #   Pinia + localStorage（key: game-math:progress:<用户>:v1，按用户隔离）
├── views/Home.vue               # 平台大厅（含当前用户 + 切换用户）
├── views/AuthView.vue           # 登录/注册页（未登录时 App.vue 显示它）
└── modules/
    ├── index.ts                 # ★ 装配点：registerModule() + 路由聚合
    ├── multiplication/          # 模块1：index/data/views(LearnTable,ModuleHome,StagePlay,ReviewRoom)
    ├── addition/                # 模块2：index/data/views(LearnRoom,...同上)
    └── compare/                 # 模块3：index/data/maze/views(ModuleHome,StagePlay,ReviewRoom,TowerGame)
```

### 新增一个模块（三步，README 也有）

1. 新建 `src/modules/<id>/`：`index.ts`（导出 `xxxModule: GameModuleDef` + 路由）、`data.ts`、`views/`；
2. 关卡配置写在模块 `index.ts`（玩法参数化）；
3. 到 `src/modules/index.ts` 注册 + 路由 push——大厅即刻出现新模块卡。

### 必须沿用的规范

- **core 不依赖任何具体模块**，模块只依赖 core；
- 常规玩法四件套：ModuleHome（主厅）/ LearnRoom·LearnTable（学一学）/ StagePlay（闯关）/ ReviewRoom（错题舱），再按需加特色玩法视图；
- 进度存档命名空间：模块 id；关卡成绩 `stageResults[stageId].stars`；错题 `wrongBook[factKey]`；
- 星级：全对 3 星 / ≥80% 2 星 / ≥60% 1 星；前一关 ≥1 星解锁下一关；
- 终局徽章：`completeStage(..., finalBadgeId: 'xxx_master')`，各模块传自己的，core 不写死；
- 提交信息：Conventional Commits + 中文 Subject（例：`feat(compare): 比大小模块，…`）；
- **测试脚本一律放 `.temp/`**（已 gitignore），不污染仓库根。

---

## 四、比较魔塔（当前核心玩法）设计与实现要点

模块 3 的特色视图 `TowerGame.vue` + 纯逻辑层 `maze.ts`。下轮若要改魔塔，先看这里：

### 玩法内核

- **50 层迷宫**：每层进入时 DFS 回溯现场生成随机完美迷宫（同一层每次进都是新地图），出口选在「迷宫边缘离起点最远」的格子；
- **守门卡**：只在起点→出口的主路径上均匀布卡，卡上写算式（`encodeDoor` 反解生成，不直接给数字）；力量**严格大于**卡值才能破卡（+3）；
- **训练怪**：踩到格上自动开战（`左 ? 右` 三键），答对 +3 可反复练、答错爱心 -1；每道卡前必有训练点 → **任何一层数学上必可通**；
- **宝石**：走上去直接 +2 力力，不弹窗，用于填充分支；
- 爱心 3 颗耗尽本层重来；剩余爱心 = 星级；存档 id `tower-N`。

### 难度曲线（单测守住，改配置后必跑 `test-logic-maze.ts`）

- 1-3 层教学空旷（2 门 3 怪 2 宝石，首道卡低于初始力量，0 刷题）；
- 4-6 层逐层加门加卡（0-1 刷题）；
- 7-50 层程序化生成：`extFloorCfg()` 按目标刷题量反推力量曲线，3 题 → 24 题；段落换算式类型（add → single2 → muldiv → mixed），迷宫 11×11 → 17×17；
- 数值上限受 `encodeDoor` 算式反解器约束（如 mixed 两步 a×b+c 最大 101），后期难度靠「迷宫更大/卡更多/初始力量更低」爬升，**不是堆天文数字**。

### 关键实现细节（改之前务必知道）

- **自动寻路**：点任意通路 BFS 寻路 + `travel()` 逐格异步推进（52~110ms/格），勇者是 `.mz-player-abs` 独立定位层（不是格子子元素），`transition: left/top 105ms` 平滑滑动；行走中再点别处 = 改道（`walkToken` 令牌取消）；
- **寻路遇小怪**：停下自动开战，面板手动关闭；「被卡挡住」时走到可达区最近格并 toast 提示；
- **层号持久化**：切层走 `router.replace('/compare/tower/N')`（URL 即状态），另存 `localStorage['game-math:compare:tower-floor']`；**爱心耗尽只重开本层、刷新回本层，绝不退层** —— E2E 有断言，勿破坏；
- **界面**：参照 h5mota 像素风——黑底、`#ff7a18` 橙色直角框、左侧石质状态栏（力量数字 28px 金色高亮）、右侧迷宫（墙=深棕砖+立体边 / 地=深灰麻点）、底部提示栏；无圆角无渐变；
- **楼层条**：50 格 `grid-auto-rows: 1fr` 铺满左栏高度（5 列×10 行），放不下才滚动；当前层 watch + nextTick 滚入视野（ref 回调方案不可靠，踩过坑）；
- **手机窄屏**：迷宫每格保底 34px，超宽横向滚动（提示「迷宫可左右滑动」）。

---


---

## 四·五、用户系统实现要点（2026-12 新增）

- **core/auth.ts**：用户表存 `game-math:users:v1`（`{ salt, hash }`，cyrb53 轻量哈希，非明文、非安全级）；会话存 `game-math:current-user`；`currentUserRef`（vue ref）驱动 App.vue 门禁与 Home 用户名显示；
- **多用户隔离**：`progress.ts` 的存档 key 改为 `game-math:progress:<用户>:v1`；`initProgressPersistence(user)` 在登录/登出时切换读写（登出 `$reset()` 内存清零）；App.vue `watch(currentUserRef)` 触发换档；
- **错题闭环**：所有答题入口（闯关 / 快问快答 / 魔塔训练怪）答错都调 `recordAnswer` 进错题本；错题舱里**答对即移出**（`reviewAnswer` correct 分支直接 delete），答错留下继续练，直到全部答对、错题本清空；`dueCards` 返回在册全部（按累计答错次数排序）；
- **魔塔错题 key 坑（已修）**：训练怪错题必须用原始 `q.key`（`makeQuestionByKey` 无法还原带前缀的 key，会导致复习页空跑）；
- **E2E 登录**：三个 E2E 脚本都有 `login(page)` 辅助（写会话+用户表+该用户存档后 reload）；直接改 localStorage 后必须 reload，SPA 内存态不会自动感知。

## 五、环境与工作流

| 项 | 说明 |
| --- | --- |
| Node | v24.18.0（原生跑 .ts，`node xx.ts` 无需框架；但 `.ts` 内 import 相对路径无扩展名时 esbuild --bundle 一下再跑，见测试节） |
| 开发 | `npm run dev` → http://localhost:5173/#/compare（hash 路由） |
| 构建 | `npm run build`（vue-tsc 类型检查 + vite，base=/Game-Math/，singlefile） |
| 部署 | push origin main → GitHub Actions `deploy.yml` 自动发布 Pages（需在 Repo Settings→Pages→Source: GitHub Actions，已配置） |

### 工具链坑（本机 Windows 11）

1. **PowerShell 中文 commit 乱码**：必须 `Set-Content -Path .temp\msg.txt -Value "..." -Encoding utf8` + `git commit -F .temp\msg1.txt`；
2. **Playwright MCP 不可用**（spawn UNKNOWN）——替代：
   - 截图验收：Edge headless `msedge.exe --headless=new --screenshot=xx.png --virtual-time-budget=5000 URL` + image_understanding 看图；
   - 交互 E2E：`npm install --no-save playwright-core` + `chromium.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true })`；
3. **write 工具**：目标目录不存在先 `New-Item -ItemType Directory -Force`；已存在文件先 read 再覆盖；
4. E2E 选择器易错点：`hasText('3')` 会误配 `13`，用 `.opt-val` 精确匹配；locator 无 `textContent()`，要 `await`。

---

## 六、测试基线（改动后必须全部保持绿）

```bash
# 逻辑单测（Node 直接跑）
node .temp/test-logic.ts        # 乘法 39 项
node .temp/test-logic-add.ts    # 加减 18 项
node .temp/test-logic-cmp.ts    # 比大小 48 项（含魔塔卡值反解一致性）
npx esbuild .temp/test-logic-maze.ts --bundle --format=esm --platform=node --outfile=.temp/_maze.test.mjs && node .temp/_maze.test.mjs
                                 # 迷宫 11630 项（连通/卡点/覆盖/可解性/难度曲线/50 层全量）
npx esbuild .temp/test-logic-auth.ts --bundle --format=esm --platform=node --outfile=.temp/_auth.test.mjs && node .temp/_auth.test.mjs
                                 # 用户系统 16 项（注册/登录/登出/会话恢复）

# E2E（先 npm run dev，驱动本机 Edge）
node .temp/e2e.mjs              # 乘法 21 项
node .temp/e2e-island.mjs       # 加减 23 项
node .temp/e2e-compare.mjs      # 比大小 46 项（含魔塔真实通关/刷新停层/逐格移动/错题移出/多用户隔离）
```

> 注：`test-logic-maze.ts` 引用了带扩展名 import，直接 `node` 跑没问题；`.ts` 里如果 import 无扩展名的源文件则必须 esbuild bundle 后运行。
> E2E 中「自动寻路逐格移动」等断言对随机布局有鲁棒性处理（连跑 3 次全绿为验收标准）。

---

## 七、历史踩坑清单（勿重复踩）

1. **Router 组件复用 Bug**：同组件不同参数导航（x1 → x2）不重跑 setup，`App.vue` 已用 `<RouterView :key="$route.fullPath" />` 修复（`0bc5c3e`）——**这个 key 别删**；
2. **加减模块 strategySteps 分支顺序**：`a<=10 && b<=10`「接着数」分支要放在凑十法判断之后，否则进位加永远不出凑十法（单测守着）；
3. **file:// 离线打开**：ES module 被 CORS 拦，引入 `vite-plugin-singlefile` 解决；
4. **GitHub Pages 首次部署失败**：需网页端开 Pages 且 Source 选「GitHub Actions」；
5. **磁塔 UI 两个坑**：①绝对定位勇者用百分比 padding 会按容器宽算成两倍大（改 SVG 内缩 78%）；②结算弹窗遮罩要用 `position: fixed` + `rgba(0,0,0,.82)` 才能盖满右侧地图区；
6. **楼层滚动**：v-for 的 ref 回调时机不可靠（首屏不滚动），用 `watch(floorNo) + nextTick + scrollIntoView`；
7. **迷宫数值天花板**：门卡数值受算式反解器限制（mixed ≤101），后期难度别想着加数字，加迷宫尺寸/卡数/降初始力量；
8. **E2E 直接改 localStorage 无效于 SPA 内存态**：测试里改存档后必须 `page.reload()` 重新引导，否则页面读的是内存里的旧 store；`page.evaluate` 里不能用 Node 侧函数（如 evalDoor），要内联实现。

---

## 八、对外设计口径（写文档/README 保持一致）

- 比较魔塔 = **50 层自动生成迷宫**，入口在模块主厅「自由模式」区块（不占主厅顶部大区块）；
- 「只有严格大于才能前进」是核心教学点（相等也不行）；
- 满星舰队徽章不含魔塔塔层（塔层永不 3 星满贯，走 `progress.ts` 的排除逻辑）；
- 破塔勇士徽章 = 塔顶第 50 层「比较王座」3 星。

---

## 九、下一步候选（按路线图优先级）

1. **分数小当家（🍕）**：下一个模块，命题思路——分数概念、同分母加减、分数比大小（可复用魔塔比较内核）；
2. 几何拼图大师（🧩）：图形拼接、面积守恒；
3. 方程迷宫（🧭）、函数岛（📈）：更高学段；
4. 魔塔可选优化（无排期）：怪物数值标注（学 h5mota 头顶标数值）、层间小剧情、localStorage 存档版本迁移。

---

*本文档维护约定：每个模块上线/重大玩法变更后，更新「二、当前状态快照」与相关小节，随 docs 一并提交（`docs(dev-status): …`）。*

> AI生成
