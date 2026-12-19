/**
 * 比较魔塔 · 迷宫层
 *
 * 玩法内核（"走迷宫 + 比大小攒力量"）：
 *  - 每层用 DFS 回溯生成一张完美迷宫（墙格 + 通路格）
 *  - 从起点到出口的唯一路径上设「守门卡」：卡上写算式，先算出卡后数值，
 *    只有你的力量严格大于它，才能破门通过（力量 +gateGain）
 *  - 大门（出口）数值最高：力量不够就无法完整通过本层
 *  - 力量不够时，就在本层找「训练怪」刷比大小题攒力量（答对 +trainGain，
 *    可重复挑战），攒够再回来破门
 *  - 每道门之前都保证有训练点，所以任何一层在数学上一定可通
 *
 * 本文件是纯逻辑（无 Vue、无 DOM），便于单测。
 */
import {
  TOWER_FLOORS,
  encodeDoor,
  type CmpStageKind,
  type DoorKind,
} from './data'

export interface Point {
  x: number
  y: number
}

export interface MazeGate {
  x: number
  y: number
  /** 卡上显示的算式 */
  text: string
  /** 卡后的真实数值（由算式算出） */
  value: number
}

export interface MazeTrain {
  x: number
  y: number
}

export interface MazeGem {
  x: number
  y: number
  gain: number
}

export interface MazeGrid {
  w: number
  h: number
  /** walls[y][x] = true 表示墙 */
  walls: boolean[][]
  start: Point
  exit: Point
}

export interface MazeLevel extends MazeGrid {
  no: number
  gates: MazeGate[]
  trains: MazeTrain[]
  gems: MazeGem[]
  boss: MazeGate
  basePower: number
  gateGain: number
  trainGain: number
  trainKind: CmpStageKind
}

export interface MazeFloorCfg {
  no: number
  /** 迷宫每边的 cell 数，实际网格 = size*2+1 */
  size: number
  basePower: number
  /** 沿途守门卡的近似数值（反解成算式后可能微调） */
  gates: number[]
  /** 出口大门数值 */
  boss: number
  /** 训练点数量（不少于门数） */
  trains: number
  /** 分支里的力量宝石数量（走上去直接加力量，不弹窗） */
  gems: number
  doorKind: DoorKind
  trainKind: CmpStageKind
  gateGain: number
  trainGain: number
}

/**
 * 塔层配置：共 50 层。
 *  - 第 1-6 层手写教学梯度（新手关 0 刷题 → 逐层加码）
 *  - 第 7-50 层程序化生成：段落换算式类型（加 → 减 → 乘除 → 混合），
 *    迷宫从 11×11 长到 17×17，卡数 4 → 6，按目标刷题量（约 14 → 24 题）反推力量曲线。
 * 名称与提示：第 1-6 层取自 TOWER_FLOORS，其余按段落生成。
 */
const RAMP_FLOORS: MazeFloorCfg[] = [
  // 前几层刻意"空旷简单"：少怪少门、卡值低于力量、几乎是纯行走教学
  { no: 1, size: 4, basePower: 10, gates: [6, 8], boss: 12, trains: 3, gems: 2, doorKind: 'single', trainKind: 'n10', gateGain: 3, trainGain: 3 },
  { no: 2, size: 4, basePower: 10, gates: [8, 10], boss: 13, trains: 3, gems: 2, doorKind: 'single', trainKind: 'n10', gateGain: 3, trainGain: 3 },
  { no: 3, size: 4, basePower: 11, gates: [9, 11], boss: 14, trains: 4, gems: 3, doorKind: 'single', trainKind: 'n10', gateGain: 3, trainGain: 3 },
  { no: 4, size: 5, basePower: 14, gates: [11, 14, 17], boss: 20, trains: 5, gems: 3, doorKind: 'single2', trainKind: 'n100', gateGain: 3, trainGain: 3 },
  { no: 5, size: 5, basePower: 16, gates: [13, 16, 19, 22], boss: 25, trains: 5, gems: 4, doorKind: 'single2', trainKind: 'n100', gateGain: 3, trainGain: 3 },
  { no: 6, size: 5, basePower: 20, gates: [16, 20, 24, 28], boss: 32, trains: 5, gems: 4, doorKind: 'add', trainKind: 'add10', gateGain: 3, trainGain: 3 },
]

const TOTAL_FLOORS = 50

/** 第 7-50 层的算式段落 */
interface ExtZone {
  from: number
  to: number
  kind: DoorKind
  train: CmpStageKind
  /** 该段落卡值的上限（由算式反解器能表达的数值范围决定） */
  cap: number
  tip: string
}

const EXT_ZONES: ExtZone[] = [
  { from: 7, to: 12, kind: 'add', train: 'add10', cap: 190, tip: '加法先算出来，再和力量比' },
  { from: 13, to: 18, kind: 'single2', train: 'n100', cap: 99, tip: '两位数回马枪：先看位数再比最高位' },
  { from: 19, to: 26, kind: 'muldiv', train: 'mul', cap: 80, tip: '口诀与除法轮流守门' },
  { from: 27, to: 50, kind: 'mixed', train: 'mix', cap: 101, tip: '先乘除后加减，一步一步算' },
]

/** 7 层以上的关卡名（循环使用 + 塔顶专属名） */
const EXT_NAMES = ['烈风走廊', '流沙回廊', '冰封古道', '雷霆峡谷', '迷雾古城', '星陨高地', '龙脊栈道']
const TOP_NAME = '比较王座'

/** 用目标刷题量反推一层配置（第 7-50 层） */
function extFloorCfg(no: number): MazeFloorCfg {
  const t = no - 6 // 段内进度 1..44
  const zone = EXT_ZONES.find((z) => no >= z.from && no <= z.to)!
  const n = no <= 14 ? 4 : no <= 28 ? 5 : 6
  const size = no <= 12 ? 5 : no <= 24 ? 6 : no <= 38 ? 7 : 8
  // 目标刷题量：第 7 层从 3 题起步，平滑爬到塔顶约 24 题
  const targetT = Math.round(3 + (24 - 3) * Math.min(1, (t - 1) / 43))
  const top = Math.min(zone.cap, no <= 12 ? 34 + 3 * t : zone.cap)
  const base = Math.max(6, top - 3 * targetT - 3 * n)
  const step = Math.max(3, Math.floor((top - base) / (n + 1)))
  const gates = Array.from({ length: n }, (_, i) => base + step * (i + 1))
  return {
    no,
    size,
    basePower: base,
    gates,
    boss: top,
    // 大迷宫配套多一点内容，避免空旷
    trains: n + 4 + Math.floor((size - 5) * 0.75),
    gems: n + 1 + Math.floor((size - 4) * 0.75),
    doorKind: zone.kind,
    trainKind: zone.train,
    gateGain: 3,
    trainGain: 3,
  }
}

export const MAZE_FLOORS: MazeFloorCfg[] = [
  ...RAMP_FLOORS,
  ...Array.from({ length: TOTAL_FLOORS - RAMP_FLOORS.length }, (_, i) => extFloorCfg(RAMP_FLOORS.length + 1 + i)),
]

export function mazeFloorCfg(no: number): MazeFloorCfg {
  return MAZE_FLOORS[Math.min(Math.max(1, no), MAZE_FLOORS.length) - 1]
}

/** 层名 / 提示：第 1-6 层取自魔塔元数据，7 层以上按段落生成 */
export function mazeFloorMeta(no: number): { name: string; tip: string } {
  const n = Math.min(Math.max(1, no), MAZE_FLOORS.length)
  if (n <= TOWER_FLOORS.length) {
    const f = TOWER_FLOORS[n - 1]
    return { name: f.name, tip: f.tip }
  }
  if (n === MAZE_FLOORS.length) return { name: TOP_NAME, tip: '塔顶决战：混合算式全力出击' }
  const zone = EXT_ZONES.find((z) => n >= z.from && n <= z.to)!
  return { name: EXT_NAMES[(n - 7) % EXT_NAMES.length], tip: zone.tip }
}

/* ---------------- 随机工具 ---------------- */

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* ---------------- 迷宫生成 ---------------- */

/**
 * DFS 回溯生成完美迷宫（任意两点间恰有一条通路）。
 * 网格尺寸 = (cells*2+1)^2，初始全墙，逐步拆墙。
 */
export function genMaze(cells: number): MazeGrid {
  const n = Math.max(2, Math.floor(cells))
  const w = n * 2 + 1
  const h = n * 2 + 1
  const walls: boolean[][] = Array.from({ length: h }, () => Array<boolean>(w).fill(true))
  const visited: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))

  const stack: Point[] = [{ x: 0, y: 0 }]
  visited[0][0] = true
  walls[1][1] = false

  while (stack.length) {
    const cur = stack[stack.length - 1]
    const dirs = shuffle([
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ])
    let moved = false
    for (const d of dirs) {
      const nx = cur.x + d.x
      const ny = cur.y + d.y
      if (nx < 0 || ny < 0 || nx >= n || ny >= n || visited[ny][nx]) continue
      visited[ny][nx] = true
      walls[cur.y * 2 + 1 + d.y][cur.x * 2 + 1 + d.x] = false
      walls[ny * 2 + 1][nx * 2 + 1] = false
      stack.push({ x: nx, y: ny })
      moved = true
      break
    }
    if (!moved) stack.pop()
  }

  // 出口选在"迷宮边缘、离起点最远"的 cell 上：
  // 路径足够长（卡点与内容有地方铺），且大门总在边上，不会夹在中间。
  const seen = new Set<string>(['1,1'])
  const q: Point[] = [{ x: 1, y: 1 }]
  let far: Point = { x: w - 2, y: h - 2 }
  let farD = -1
  const dmap = new Map<string, number>([['1,1', 0]])
  while (q.length) {
    const cur = q.shift()!
    const d = dmap.get(`${cur.x},${cur.y}`) ?? 0
    const onEdge = cur.x === 1 || cur.y === 1 || cur.x === w - 2 || cur.y === h - 2
    const isStart = cur.x === 1 && cur.y === 1
    if (onEdge && !isStart && d > farD) {
      farD = d
      far = cur
    }
    const steps = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ]
    for (const s of steps) {
      const nx = cur.x + s.x
      const ny = cur.y + s.y
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      if (walls[ny][nx]) continue
      const k = `${nx},${ny}`
      if (seen.has(k)) continue
      seen.add(k)
      dmap.set(k, d + 1)
      q.push({ x: nx, y: ny })
    }
  }

  return { w, h, walls, start: { x: 1, y: 1 }, exit: far }
}

/** 四邻可走格 */
export function neighbors(grid: MazeGrid, p: Point): Point[] {
  const out: Point[] = []
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ]
  for (const d of dirs) {
    const nx = p.x + d.x
    const ny = p.y + d.y
    if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue
    if (grid.walls[ny][nx]) continue
    out.push({ x: nx, y: ny })
  }
  return out
}

export function isWalkable(grid: MazeGrid, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) return false
  return !grid.walls[y][x]
}

/** BFS 求起点到终点的唯一路径（含首尾）；无解返回空数组 */
export function findPath(grid: MazeGrid): Point[] {
  const key = (p: Point) => `${p.x},${p.y}`
  const prev = new Map<string, Point>()
  const seen = new Set<string>([key(grid.start)])
  const queue: Point[] = [grid.start]

  while (queue.length) {
    const cur = queue.shift()!
    if (cur.x === grid.exit.x && cur.y === grid.exit.y) {
      const path: Point[] = []
      let node: Point | undefined = cur
      while (node) {
        path.unshift(node)
        node = prev.get(key(node))
      }
      return path
    }
    for (const nb of neighbors(grid, cur)) {
      const k = key(nb)
      if (seen.has(k)) continue
      seen.add(k)
      prev.set(k, cur)
      queue.push(nb)
    }
  }
  return []
}

/* ---------------- 卡点数值反解 ---------------- */

/**
 * 在目标值附近找一个能被 encodeDoor 反解成算式的值；
 * 找不到就退回纯数字（学生直接比数字，仍然可玩）。
 */
export function encodeNear(kind: DoorKind, target: number): { text: string; value: number } {
  for (let d = 0; d <= 8; d++) {
    for (const v of d === 0 ? [target] : [target - d, target + d]) {
      if (v < 2) continue
      const text = encodeDoor(kind, v)
      if (text) return { text, value: v }
    }
  }
  const v = Math.max(2, target)
  return { text: String(v), value: v }
}

/* ---------------- 关卡布置 ---------------- */

/** 所有通路格 */
export function allFloors(grid: MazeGrid): Point[] {
  const out: Point[] = []
  for (let y = 1; y < grid.h; y++) {
    for (let x = 1; x < grid.w; x++) {
      if (!grid.walls[y][x]) out.push({ x, y })
    }
  }
  return out
}

/**
 * 分支簇：不在主路径上的通路格，按连通性分簇。
 * 用它在每个分支里都放点东西，避免迷宫出现大片空白。
 */
export function branchClusters(grid: MazeGrid, pathKeys: Set<string>): Point[][] {
  const used = new Set<string>()
  const out: Point[][] = []
  for (const p of allFloors(grid)) {
    const k = `${p.x},${p.y}`
    if (pathKeys.has(k) || used.has(k)) continue
    const cluster: Point[] = []
    const q: Point[] = [p]
    used.add(k)
    while (q.length) {
      const cur = q.shift()!
      cluster.push(cur)
      for (const nb of neighbors(grid, cur)) {
        const nk = `${nb.x},${nb.y}`
        if (pathKeys.has(nk) || used.has(nk)) continue
        used.add(nk)
        q.push(nb)
      }
    }
    out.push(cluster)
  }
  return out
}

/**
 * 生成一层迷宫并布置内容。
 *
 * 保底规则（防不可达）：
 *  1. 门只铺在主路径上，破门后才通向更深处的分支
 *  2. 每道门之前（起点侧）至少一个训练点，力量永远可以刷上去
 *  3. 每个分支簇至少放一件东西（训练点 / 宝石），避免大片空白
 */
export function buildLevel(cfg: MazeFloorCfg): MazeLevel {
  const grid = genMaze(cfg.size)
  const path = findPath(grid)
  const key = (p: Point) => `${p.x},${p.y}`
  const pathKeys = new Set(path.map(key))

  const gateKeys = new Set<string>()
  const trainKeys = new Set<string>()
  const gemKeys = new Set<string>()
  const gates: MazeGate[] = []
  const trains: MazeTrain[] = []
  const gems: MazeGem[] = []

  // 起点与出口不设卡
  const blocked = new Set<string>([key(grid.start), key(grid.exit)])
  const free = (p: Point) => {
    const k = key(p)
    return !gateKeys.has(k) && !trainKeys.has(k) && !gemKeys.has(k) && !blocked.has(k)
  }

  // 1) 沿主路径均匀布门（避开首尾各 1 格）
  const span = path.length
  for (let k = 0; k < cfg.gates.length; k++) {
    let idx = Math.round(((k + 1) * span) / (cfg.gates.length + 1))
    idx = Math.min(span - 2, Math.max(1, idx))
    let guard = 0
    while ((gateKeys.has(key(path[idx])) || blocked.has(key(path[idx]))) && guard < span) {
      idx = Math.min(span - 2, idx + 1)
      guard++
    }
    const p = path[idx]
    const enc = encodeNear(cfg.doorKind, cfg.gates[k])
    gates.push({ x: p.x, y: p.y, text: enc.text, value: enc.value })
    gateKeys.add(key(p))
  }

  // 2) 每道门之前放训练点，保证起点侧可刷力量
  const gateIndexAt = new Map<string, number>()
  path.forEach((p, i) => {
    if (gateKeys.has(key(p))) gateIndexAt.set(key(p), i)
  })

  for (const g of gates) {
    const gi = gateIndexAt.get(`${g.x},${g.y}`) ?? 0
    let placed = false
    for (let back = 2; back <= Math.min(6, gi); back++) {
      const p = path[gi - back]
      if (!free(p)) continue
      trains.push({ x: p.x, y: p.y })
      trainKeys.add(key(p))
      placed = true
      break
    }
    if (!placed && gi >= 1) {
      const p = path[gi - 1]
      if (free(p)) {
        trains.push({ x: p.x, y: p.y })
        trainKeys.add(key(p))
      }
    }
  }

  // 3) 分支区填空：每个簇至少一件，训练点与宝石交替
  let wantTrain = true
  for (const cl of shuffle(branchClusters(grid, pathKeys))) {
    if (trains.length >= cfg.trains && gems.length >= cfg.gems) break
    const spot = shuffle(cl).find(free)
    if (!spot) continue
    const canTrain = trains.length < cfg.trains
    const canGem = gems.length < cfg.gems
    if (canTrain && (wantTrain || !canGem)) {
      trains.push({ x: spot.x, y: spot.y })
      trainKeys.add(key(spot))
    } else if (canGem) {
      gems.push({ x: spot.x, y: spot.y, gain: 2 })
      gemKeys.add(key(spot))
    }
    wantTrain = !wantTrain
  }

  // 4) 数量不足就从剩余空格补齐
  if (trains.length < cfg.trains) {
    for (const p of shuffle(allFloors(grid).filter(free))) {
      if (trains.length >= cfg.trains) break
      trains.push({ x: p.x, y: p.y })
      trainKeys.add(key(p))
    }
  }
  if (gems.length < cfg.gems) {
    for (const p of shuffle(allFloors(grid).filter(free))) {
      if (gems.length >= cfg.gems) break
      gems.push({ x: p.x, y: p.y, gain: 2 })
      gemKeys.add(key(p))
    }
  }

  const bossEnc = encodeNear(cfg.doorKind, cfg.boss)
  const boss: MazeGate = {
    x: grid.exit.x,
    y: grid.exit.y,
    text: bossEnc.text,
    value: bossEnc.value,
  }

  return {
    ...grid,
    no: cfg.no,
    gates,
    trains,
    gems,
    boss,
    basePower: cfg.basePower,
    gateGain: cfg.gateGain,
    trainGain: cfg.trainGain,
    trainKind: cfg.trainKind,
  }
}

/* ---------------- 查询辅助 ---------------- */

export function gateAt(level: MazeLevel, x: number, y: number): MazeGate | undefined {
  if (x === level.boss.x && y === level.boss.y) return undefined
  return level.gates.find((g) => g.x === x && g.y === y)
}

export function trainAt(level: MazeLevel, x: number, y: number): MazeTrain | undefined {
  return level.trains.find((t) => t.x === x && t.y === y)
}

export function gemAt(level: MazeLevel, x: number, y: number): MazeGem | undefined {
  return level.gems.find((g) => g.x === x && g.y === y)
}

export function isBossDoor(level: MazeLevel, x: number, y: number): boolean {
  return x === level.boss.x && y === level.boss.y
}

/** 与玩家所在格四邻相接（含自身，用于"站在训练点上挑战"） */
export function isAdjacent(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1
}

/**
 * 理论可解性估算：沿路径前进，门不够就回头刷训练点，
 * 返回需要刷的训练次数（用于单测与调试）。
 * 若某道门之前没有训练点，则返回 Infinity。
 */
export function estimateTrainTimes(level: MazeLevel): number {
  const path = findPath(level)
  const key = (p: Point) => `${p.x},${p.y}`
  const trainKeys = new Set(level.trains.map((t) => key(t)))
  const gateMap = new Map(level.gates.map((g) => [key(g), g]))

  let power = level.basePower
  let trains = 0
  let availTrains = 0

  for (const p of path) {
    const k = key(p)
    if (k === `${level.start.x},${level.start.y}`) continue
    const gate = gateMap.get(k)
    if (!gate) {
      if (trainKeys.has(k)) availTrains++
      continue
    }
    // 力量不够就刷已解锁的训练点
    let guard = 0
    while (power <= gate.value && guard < 400) {
      if (availTrains === 0) return Infinity
      power += level.trainGain
      trains++
      guard++
    }
    if (power <= gate.value) return Infinity
    power += level.gateGain
  }

  // 出口大门
  let guard = 0
  while (power <= level.boss.value && guard < 400) {
    if (availTrains === 0) return Infinity
    power += level.trainGain
    trains++
    guard++
  }
  if (power <= level.boss.value) return Infinity
  return trains
}
