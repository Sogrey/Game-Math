<script setup lang="ts">
/**
 * 比较魔塔 · 迷宫闯关（TowerGame）
 *
 * 玩法：
 *  - 每层一张 DFS 生成的迷宫，从起点走到出口大门
 *  - 路径上设「守门卡」：卡上写算式，先算出卡后数值，力量严格大于它才能破门（力量 +3）
 *  - 出口是「通关大门」，数值最高：力量不够无法完整通过本层
 *  - 力量不够就回头找「训练怪」刷比大小题攒力量（答对 +3，可重复挑战，答错 -1 爱心）
 *  - 爱心 3 颗，耗尽本层重来；剩余爱心即星级
 *  - 逐层加难：迷宫更大、算式更复杂（单数 → 两位数 → 加减 → 乘除 → 混合）
 *
 * 界面：h5mota 风格——黑底、橙色直角外框、左侧麻点石质状态栏、
 * 右侧迷宫网格、底部提示与工具条；无圆角、无渐变。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  buildLevel,
  gateAt,
  gemAt,
  isAdjacent,
  isBossDoor,
  isWalkable,
  MAZE_FLOORS,
  mazeFloorCfg,
  mazeFloorMeta,
  trainAt,
  type MazeGate,
  type MazeLevel,
  type Point,
} from '../maze'
import { buildQuestions, type CmpQuestion } from '../data'
import { MODULE_ID, TOWER_STAGE_IDS, towerStars } from '../index'
import { useProgressStore } from '@/core/stores/progress'
import { BADGE_DEFS, stageBonusXp, xpForAnswer } from '@/core/gamification'
import { speak } from '@/core/speak'
import { currentUserRef } from '@/core/auth'

const router = useRouter()
const route = useRoute()
const store = useProgressStore()

const key = (p: Point) => `${p.x},${p.y}`

/** 当前层号本地记录（按用户隔离）：刷新 / 回主厅再进来都回到这一层 */
const floorStoreKey = computed(() => `game-math:compare:${currentUserRef.value ?? 'guest'}:tower-floor`)

function readSavedFloor(): number | null {
  try {
    const n = Number(localStorage.getItem(floorStoreKey.value))
    return Number.isInteger(n) && n >= 1 && n <= MAZE_FLOORS.length ? n : null
  } catch {
    return null
  }
}

function initialFloor(): number {
  const fromRoute = Number(route.params.floor)
  if (
    Number.isInteger(fromRoute) &&
    fromRoute >= 1 &&
    fromRoute <= MAZE_FLOORS.length &&
    store.isStageUnlocked(MODULE_ID, TOWER_STAGE_IDS, `tower-${fromRoute}`)
  ) {
    return fromRoute
  }
  const saved = readSavedFloor()
  if (saved && store.isStageUnlocked(MODULE_ID, TOWER_STAGE_IDS, `tower-${saved}`)) return saved
  const m = store.module(MODULE_ID)
  for (const e of MAZE_FLOORS) {
    const stars = m.stageResults[`tower-${e.no}`]?.stars ?? 0
    if (stars === 0) return e.no
  }
  return MAZE_FLOORS.length
}

const floorNo = ref(initialFloor())
watch(
  floorNo,
  (n) => {
    try {
      localStorage.setItem(floorStoreKey.value, String(n))
    } catch {
      /* 隐私模式下写不了就算了 */
    }
  },
  { immediate: true },
)
const cfg = computed(() => mazeFloorCfg(floorNo.value))
const meta = computed(() => mazeFloorMeta(floorNo.value))
const level = ref<MazeLevel>(buildLevel(cfg.value))

const power = ref(level.value.basePower)
const hearts = ref(3)
const player = ref<Point>({ x: level.value.start.x, y: level.value.start.y })
const opened = ref<Set<string>>(new Set())
/** 已拾取的力量宝石 */
const gemsTaken = ref<Set<string>>(new Set())
const phase = ref<'playing' | 'cleared' | 'dead' | 'tower-done'>('playing')

const toast = ref('')
const earnedBadges = ref<string[]>([])
const lastStars = ref(0)
const lastXp = ref(0)
const answered = ref(0)
const correct = ref(0)

type Panel =
  | { kind: 'gate'; gate: MazeGate }
  | { kind: 'boss' }
  | { kind: 'train' }
  | null
const panel = ref<Panel>(null)
const trainQuestion = ref<CmpQuestion | null>(null)
/** 训练面板内的即时反馈：'' | 'ok' | 'bad' */
const trainFlash = ref<'' | 'ok' | 'bad'>('')
const trainFlashText = ref('')

const heartsView = computed(() => [1, 2, 3].map((i) => i <= hearts.value))
const gatesCleared = computed(() => opened.value.size)
const gatesTotal = computed(() => level.value.gates.length + 1)

/* ---------------- 结算 ---------------- */

function clearFloor(): void {
  const stars = towerStars(hearts.value)
  lastStars.value = stars
  const bonus = stageBonusXp(stars, floorNo.value === MAZE_FLOORS.length)
  lastXp.value += bonus
  store.addXp(bonus)
  earnedBadges.value = store.completeStage(MODULE_ID, {
    stageId: `tower-${floorNo.value}`,
    stars,
    bestCombo: 0,
    answered: Math.max(1, answered.value),
    correct: Math.min(correct.value, Math.max(1, answered.value)),
    boss: floorNo.value === MAZE_FLOORS.length,
    finalBadgeId: floorNo.value === MAZE_FLOORS.length ? 'tower_master' : undefined,
  })
  phase.value = 'cleared'
  panel.value = null
}

function resetFloor(): void {
  walkToken++
  walking.value = false
  level.value = buildLevel(cfg.value)
  power.value = level.value.basePower
  hearts.value = 3
  player.value = { x: level.value.start.x, y: level.value.start.y }
  opened.value = new Set()
  gemsTaken.value = new Set()
  answered.value = 0
  correct.value = 0
  toast.value = ''
  trainQuestion.value = null
  trainFlash.value = ''
  panel.value = null
  phase.value = 'playing'
}

function floorUnlocked(no: number): boolean {
  return store.isStageUnlocked(MODULE_ID, TOWER_STAGE_IDS, `tower-${no}`)
}
function floorStarsOf(no: number): number {
  return store.module(MODULE_ID).stageResults[`tower-${no}`]?.stars ?? 0
}
function switchFloor(no: number): void {
  if (no === floorNo.value || !floorUnlocked(no)) return
  // 层号同步进 URL：刷新 / 收藏 / 分享都停在同一层
  router.replace(`/compare/tower/${no}`)
}

function nextFloor(): void {
  if (floorNo.value >= MAZE_FLOORS.length) {
    phase.value = 'tower-done'
    return
  }
  router.replace(`/compare/tower/${floorNo.value + 1}`)
}

/* ---------------- 迷宫视图 ---------------- */

type CellType = 'wall' | 'floor' | 'start' | 'gate' | 'boss' | 'train' | 'gem'

interface CellView {
  x: number
  y: number
  t: CellType
  text?: string
  value?: number
  gain?: number
  isPlayer: boolean
}

const cellsView = computed<CellView[]>(() => {
  const lv = level.value
  const out: CellView[] = []
  const pk = key(player.value)
  for (let y = 0; y < lv.h; y++) {
    for (let x = 0; x < lv.w; x++) {
      const k = `${x},${y}`
      const isPlayer = k === pk
      if (lv.walls[y][x]) {
        out.push({ x, y, t: 'wall', isPlayer: false })
        continue
      }
      if (isBossDoor(lv, x, y)) {
        out.push({ x, y, t: 'boss', text: lv.boss.text, value: lv.boss.value, isPlayer: false })
        continue
      }
      if (opened.value.has(k)) {
        out.push({ x, y, t: 'floor', isPlayer })
        continue
      }
      const g = gateAt(lv, x, y)
      if (g) {
        out.push({ x, y, t: 'gate', text: g.text, value: g.value, isPlayer })
        continue
      }
      if (trainAt(lv, x, y)) {
        out.push({ x, y, t: 'train', isPlayer })
        continue
      }
      const gm = gemAt(lv, x, y)
      if (gm && !gemsTaken.value.has(k)) {
        out.push({ x, y, t: 'gem', gain: gm.gain, isPlayer })
        continue
      }
      if (x === lv.start.x && y === lv.start.y) {
        out.push({ x, y, t: 'start', isPlayer })
        continue
      }
      out.push({ x, y, t: 'floor', isPlayer })
    }
  }
  return out
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${level.value.w}, 1fr)`,
  '--n': level.value.w,
}))

/** 勇者绝对定位：按格子比例换算，配合 transition 实现滑动动画 */
const playerStyle = computed(() => {
  const n = level.value.w
  const cell = 100 / n
  return {
    left: `calc(${cell}% * ${player.value.x})`,
    top: `calc(${cell}% * ${player.value.y})`,
    width: `calc(${cell}%)`,
    height: `calc(${cell}%)`,
  }
})

/** 出口相对玩家的方向（上下左右） */
const exitDir = computed(() => {
  const dx = level.value.exit.x - player.value.x
  const dy = level.value.exit.y - player.value.y
  const v = dy > 0 ? '下' : dy < 0 ? '上' : ''
  const h = dx > 0 ? '右' : dx < 0 ? '左' : ''
  return v + h || '脚下'
})

/* ---------------- 交互 ---------------- */

const hintText = computed(() => {
  if (phase.value === 'cleared') {
    return `第 ${floorNo.value} 层突破！剩余爱心 ${hearts.value} 颗，评定 ${lastStars.value} 星`
  }
  if (phase.value === 'dead') return '爱心耗尽，本层重来——先算清楚，再决定破门还是练一练'
  if (phase.value === 'tower-done') return `全部 ${MAZE_FLOORS.length} 层通关，比较魔塔登顶成功`
  if (toast.value) return toast.value
  return '点任意通路就会自动走过去；路上遇到小怪自动开战，被守门卡挡住会停下提示'
})

const DIRS4 = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]
const pkey = (p: Point) => `${p.x},${p.y}`

/** 在"已开门"区域上 BFS：可达返回路径（含起点），不可达返回 null */
function bfsTo(target: Point): Point[] | null {
  const lv = level.value
  const from = player.value
  const prev = new Map<string, Point>()
  const seen = new Set<string>([pkey(from)])
  const q: Point[] = [from]
  const passable = (x: number, y: number): boolean => {
    if (!isWalkable(lv, x, y)) return false
    if (isBossDoor(lv, x, y)) return false
    const g = gateAt(lv, x, y)
    if (g && !opened.value.has(pkey(g))) return false
    return true
  }
  while (q.length) {
    const cur = q.shift()!
    if (cur.x === target.x && cur.y === target.y) {
      const path: Point[] = []
      let node: Point | undefined = cur
      while (node) {
        path.unshift(node)
        node = prev.get(pkey(node))
      }
      return path
    }
    for (const d of DIRS4) {
      const nx = cur.x + d.x
      const ny = cur.y + d.y
      if (!passable(nx, ny)) continue
      const k = `${nx},${ny}`
      if (seen.has(k)) continue
      seen.add(k)
      prev.set(k, cur)
      q.push({ x: nx, y: ny })
    }
  }
  return null
}

/** 目标不可达时，找可达区里离目标最近的格子 */
function nearestReachable(target: Point): Point | null {
  const lv = level.value
  const from = player.value
  const seen = new Set<string>([pkey(from)])
  const q: Point[] = [from]
  let best: Point = from
  let bestD = Math.abs(from.x - target.x) + Math.abs(from.y - target.y)
  const passable = (x: number, y: number): boolean => {
    if (!isWalkable(lv, x, y)) return false
    if (isBossDoor(lv, x, y)) return false
    const g = gateAt(lv, x, y)
    if (g && !opened.value.has(pkey(g))) return false
    return true
  }
  while (q.length) {
    const cur = q.shift()!
    const d = Math.abs(cur.x - target.x) + Math.abs(cur.y - target.y)
    if (d < bestD) {
      bestD = d
      best = cur
    }
    for (const dd of DIRS4) {
      const nx = cur.x + dd.x
      const ny = cur.y + dd.y
      if (!passable(nx, ny)) continue
      const k = `${nx},${ny}`
      if (seen.has(k)) continue
      seen.add(k)
      q.push({ x: nx, y: ny })
    }
  }
  return best
}

/** 沿路径逐格走过去（带过渡动画）；途中拾宝石、遇小怪停下开战 */
const walking = ref(false)
let walkToken = 0
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function travel(path: Point[], endNote = ''): Promise<void> {
  if (path.length < 2) {
    if (endNote) toast.value = endNote
    return
  }
  const token = ++walkToken
  walking.value = true
  const reduce =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const stepMs = reduce ? 0 : Math.max(52, Math.min(110, Math.round(1000 / path.length)))
  const lv = level.value
  let picked = 0
  try {
    for (let i = 1; i < path.length; i++) {
      if (token !== walkToken) return
      const p = path[i]
      player.value = p
      if (stepMs) await sleep(stepMs)
      const gm = gemAt(lv, p.x, p.y)
      if (gm && !gemsTaken.value.has(pkey(p))) {
        gemsTaken.value.add(pkey(p))
        power.value += gm.gain
        picked++
      }
      if (trainAt(lv, p.x, p.y)) {
        toast.value = picked ? `路上拣到 ${picked} 颗宝石，力量 +${picked * 2}` : ''
        openTrain()
        return
      }
    }
    toast.value = picked ? `路上拣到 ${picked} 颗宝石，力量 +${picked * 2}` : endNote
  } finally {
    if (token === walkToken) walking.value = false
  }
}

function onCell(c: CellView): void {
  if (phase.value !== 'playing' || panel.value) return
  if (c.t === 'wall') {
    toast.value = '那里是墙，过不去'
    return
  }
  // 行走中再次点击 = 改道：取消当前行走，从当前位置重新寻路
  if (walking.value) {
    walkToken++
    walking.value = false
  }
  const lv = level.value
  const target = { x: c.x, y: c.y }
  const standing = player.value.x === c.x && player.value.y === c.y

  // 站在训练点上再点自己 → 再练一题
  if (standing && trainAt(lv, c.x, c.y)) {
    openTrain()
    return
  }

  // 相邻的卡点/大门 → 直接开面板
  if (isAdjacent(player.value, target)) {
    if (isBossDoor(lv, c.x, c.y)) {
      panel.value = { kind: 'boss' }
      return
    }
    const g = gateAt(lv, c.x, c.y)
    if (g && !opened.value.has(pkey(g))) {
      panel.value = { kind: 'gate', gate: g }
      return
    }
  }

  // 自动寻路：点哪走哪
  const path = bfsTo(target)
  if (path) {
    void travel(path)
    return
  }

  // 不可达：走到可达区里离目标最近的位置，并提示障碍
  const near = nearestReachable(target)
  const blockNote = '前面被守门卡挡住了：先算出门上的数，破卡才能过去'
  if (near && !(near.x === player.value.x && near.y === player.value.y)) {
    const p2 = bfsTo(near)
    if (p2) {
      void travel(p2, blockNote)
      return
    }
  }
  toast.value = blockNote
}

function moveBy(dx: number, dy: number): void {
  if (phase.value !== 'playing' || panel.value) return
  const nx = player.value.x + dx
  const ny = player.value.y + dy
  if (nx < 0 || ny < 0 || nx >= level.value.w || ny >= level.value.h) return
  if (level.value.walls[ny][nx]) return
  onCell(cellsView.value.find((c) => c.x === nx && c.y === ny)!)
}

function onKey(e: KeyboardEvent): void {
  const map: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0],
    W: [0, -1],
    S: [0, 1],
    A: [-1, 0],
    D: [1, 0],
  }
  const d = map[e.key]
  if (!d) return
  e.preventDefault()
  moveBy(d[0], d[1])
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

/* ---------------- 破门 ---------------- */

function breakGate(): void {
  if (panel.value?.kind !== 'gate') return
  const g = panel.value.gate
  answered.value += 1
  if (power.value > g.value) {
    correct.value += 1
    power.value += level.value.gateGain
    opened.value.add(key(g))
    player.value = { x: g.x, y: g.y }
    toast.value = `破门成功！门上 ${g.value}，力量 +${level.value.gateGain}`
    speak(`破门成功，力量变成${power.value}`)
    panel.value = null
    store.addXp(xpForAnswer(1))
  } else {
    hearts.value -= 1
    toast.value =
      power.value === g.value
        ? `势均力敌也不行：门上是 ${g.value}，要严格大于`
        : `力量不足：门上是 ${g.value}，你只有 ${power.value}，先去训练`
    speak(`力量不足，门上是${g.value}`)
    panel.value = null
    if (hearts.value <= 0) phase.value = 'dead'
  }
}

function retryGate(): void {
  panel.value = null
}

/* ---------------- 通关大门 ---------------- */

function breakBoss(): void {
  if (panel.value?.kind !== 'boss') return
  const b = level.value.boss
  answered.value += 1
  if (power.value > b.value) {
    correct.value += 1
    panel.value = null
    clearFloor()
  } else {
    hearts.value -= 1
    toast.value =
      power.value === b.value
        ? `大门是 ${b.value}，和你一样大，过不去`
        : `大门是 ${b.value}，你只有 ${power.value}，力量还不够`
    speak(`大门是${b.value}，力量还不够`)
    panel.value = null
    if (hearts.value <= 0) phase.value = 'dead'
  }
}

/* ---------------- 训练怪 ---------------- */

function openTrain(): void {
  trainQuestion.value = buildQuestions(level.value.trainKind, 1)[0]
  trainFlash.value = ''
  trainFlashText.value = ''
  panel.value = { kind: 'train' }
}

function answerTrain(sym: '>' | '<' | '='): void {
  const q = trainQuestion.value
  if (!q) return
  answered.value += 1
  if (sym === q.answer) {
    correct.value += 1
    power.value += level.value.trainGain
    trainFlash.value = 'ok'
    trainFlashText.value = `答对了！力量 +${level.value.trainGain}，现在 ${power.value}`
    speak(`答对了，力量${power.value}`)
    store.addXp(xpForAnswer(1))
    trainQuestion.value = buildQuestions(level.value.trainKind, 1)[0]
    answered.value -= 1
  } else {
    hearts.value -= 1
    trainFlash.value = 'bad'
    trainFlashText.value = `答错了：${q.leftVal} ${q.answer} ${q.rightVal}。爱心 -1`
    speak(q.spoken)
    // 训练怪答错也进错题本（所有答题过程错题都记录；key 用原始题面，错题舱可还原）
    store.recordAnswer(MODULE_ID, q.key, false, 0)
    trainQuestion.value = buildQuestions(level.value.trainKind, 1)[0]
    if (hearts.value <= 0) {
      panel.value = null
      phase.value = 'dead'
    }
  }
}

/* ---------------- 其余 ---------------- */

const badgeInfos = computed(() =>
  earnedBadges.value.map((id) => BADGE_DEFS.find((b) => b.id === id)).filter(Boolean),
)

function goMap(): void {
  router.push('/compare')
}

/** 当前层滚进楼层条可视区（50 层列表需要滚动） */
async function scrollCurrentFloorIntoView(): Promise<void> {
  await nextTick()
  document.querySelector('.fl.current')?.scrollIntoView({ block: 'nearest' })
}
watch(floorNo, () => void scrollCurrentFloorIntoView())
onMounted(() => void scrollCurrentFloorIntoView())
</script>

<template>
  <div class="mota">
    <div class="frame">
      <div class="board">
        <!-- ================= 左侧：状态面板 ================= -->
        <aside class="panel">
          <div class="hero">
            <svg class="hero-face" viewBox="0 0 16 16" width="52" height="52" shape-rendering="crispEdges" aria-hidden="true">
              <rect x="4" y="1" width="8" height="2" fill="#8b5a2b" />
              <rect x="3" y="2" width="10" height="3" fill="#a06a33" />
              <rect x="3" y="4" width="2" height="3" fill="#8b5a2b" />
              <rect x="11" y="4" width="2" height="3" fill="#8b5a2b" />
              <rect x="4" y="5" width="8" height="5" fill="#f0c8a0" />
              <rect x="5" y="7" width="2" height="2" fill="#2b2b2b" />
              <rect x="9" y="7" width="2" height="2" fill="#2b2b2b" />
              <rect x="7" y="9" width="2" height="1" fill="#c98b6b" />
              <rect x="3" y="10" width="10" height="5" fill="#8fa8d8" />
              <rect x="2" y="11" width="1" height="3" fill="#8fa8d8" />
              <rect x="13" y="11" width="1" height="3" fill="#8fa8d8" />
              <rect x="7" y="10" width="2" height="5" fill="#c3d4f0" />
              <rect x="5" y="12" width="1" height="1" fill="#ffdd00" />
              <rect x="10" y="12" width="1" height="1" fill="#ffdd00" />
            </svg>
            <div class="hero-lv">{{ power }} 级</div>
          </div>

          <ul class="attrs">
            <li class="row-power">
              <span class="k">力量</span>
              <span class="v power">{{ power }}</span>
            </li>
            <li>
              <span class="k">爱心</span>
              <span class="v hearts">
                <i v-for="(on, i) in heartsView" :key="i" :class="{ off: !on }">&#9829;</i>
              </span>
            </li>
            <li>
              <span class="k">破卡</span>
              <span class="v">{{ gatesCleared }} / {{ gatesTotal }}</span>
            </li>
            <li>
              <span class="k">层数</span>
              <span class="v">{{ floorNo }} / {{ MAZE_FLOORS.length }}</span>
            </li>
          </ul>

          <div class="floor-list">
            <p class="fl-title">楼层</p>
            <div class="fl-grid">
              <button
                v-for="f in MAZE_FLOORS"
                :key="f.no"
                class="fl"
                :class="{
                  locked: !floorUnlocked(f.no),
                  cleared: floorStarsOf(f.no) > 0,
                  current: f.no === floorNo,
                }"
                :disabled="!floorUnlocked(f.no)"
                :title="floorUnlocked(f.no) ? mazeFloorMeta(f.no).name : '先突破下一层'"
                @click="switchFloor(f.no)"
              >
                {{ f.no }}
              </button>
            </div>
          </div>

          <div class="floor-tag">第 {{ floorNo }} 层</div>
        </aside>

        <!-- ================= 右侧：迷宫 ================= -->
        <main class="stage">
          <div class="stage-head">
            <span class="sh-no">第{{ floorNo }}层</span>
            <span class="sh-name">{{ meta.name }}</span>
            <span class="sh-exit">出口：{{ exitDir }}</span>
            <span class="sh-tip">{{ meta.tip }}</span>
          </div>

          <div class="maze-wrap">
            <div class="maze" :style="gridStyle">
              <div
                v-for="c in cellsView"
                :key="`${c.x}-${c.y}`"
                class="mc"
                :class="[`mc-${c.t}`, { 'mc-near': !c.isPlayer && Math.abs(c.x - player.x) + Math.abs(c.y - player.y) === 1 && c.t !== 'wall' }]"
                :data-x="c.x"
                :data-y="c.y"
                :data-t="c.t"
                :data-v="c.value"
                :data-player="c.isPlayer ? '1' : undefined"
                @click="onCell(c)"
              >
                <template v-if="c.t === 'start'">
                  <span class="mz-stair" aria-hidden="true"></span>
                </template>
                <template v-else-if="c.t === 'gate'">
                  <span class="mz-door" aria-hidden="true"></span>
                  <span class="mz-val">{{ c.text }}</span>
                </template>
                <template v-else-if="c.t === 'boss'">
                  <span class="mz-boss" aria-hidden="true"></span>
                  <span class="mz-val boss">{{ c.text }}</span>
                </template>
                <template v-else-if="c.t === 'train'">
                  <span class="mz-mon" aria-hidden="true"></span>
                  <span class="mz-plus">+{{ level.trainGain }}</span>
                </template>
                <template v-else-if="c.t === 'gem'">
                  <span class="mz-gem" aria-hidden="true"></span>
                  <span class="mz-plus gem">+{{ c.gain }}</span>
                </template>
              </div>

              <!-- 勇者独立成一层：位置变化时平滑滑动，而不是瞬移 -->
              <span class="mz-player-abs" :style="playerStyle" aria-label="勇者">
                <svg viewBox="0 0 12 12" width="100%" height="100%" shape-rendering="crispEdges" aria-hidden="true">
                  <rect x="3" y="0" width="6" height="1" fill="#8b5a2b" />
                  <rect x="2" y="1" width="8" height="3" fill="#a06a33" />
                  <rect x="3" y="2" width="6" height="3" fill="#f0c8a0" />
                  <rect x="4" y="3" width="1" height="1" fill="#2b2b2b" />
                  <rect x="7" y="3" width="1" height="1" fill="#2b2b2b" />
                  <rect x="3" y="5" width="6" height="4" fill="#8fa8d8" />
                  <rect x="2" y="6" width="1" height="2" fill="#8fa8d8" />
                  <rect x="9" y="6" width="1" height="2" fill="#8fa8d8" />
                  <rect x="5" y="5" width="2" height="4" fill="#c3d4f0" />
                  <rect x="3" y="9" width="2" height="2" fill="#6b5a3a" />
                  <rect x="7" y="9" width="2" height="2" fill="#6b5a3a" />
                </svg>
              </span>
            </div>
          </div>
        </main>
      </div>

      <!-- ================= 底部：提示栏与工具 ================= -->
      <footer class="hintbar">
        <span class="hint-icon">&#9670;</span>
        <span class="hint-text"><span class="swipe-tip">迷宫可左右滑动 · </span>{{ hintText }}</span>
        <div class="tools">
          <button class="tool-btn" title="方向键 / WASD 也能走" @click="resetFloor">重来</button>
          <button class="tool-btn" title="回到比较星球" @click="goMap">返回</button>
        </div>
      </footer>
    </div>

    <!-- ================= 破门 / 大门 / 训练 面板 ================= -->
    <div v-if="panel" class="modal-mask">
      <div class="modal">
        <template v-if="panel.kind === 'gate'">
          <h2 class="modal-title">守门卡</h2>
          <p class="card-expr">{{ panel.gate.text }}</p>
          <p class="modal-note">
            先算出卡后是多少，再和你的力量比：
            <b class="hl">{{ power }}</b>
            {{ power > panel.gate.value ? '大于卡值，可以破门' : power === panel.gate.value ? '和它一样大，严格大于才行' : '还不够，先去练一练' }}。
          </p>
          <div class="modal-opts">
            <button class="opt opt-main" @click="breakGate">▶ 破门（力量须严格大于）</button>
            <button class="opt" @click="retryGate">← 退回去练一练</button>
          </div>
        </template>

        <template v-else-if="panel.kind === 'boss'">
          <h2 class="modal-title gold">本层通关大门</h2>
          <p class="card-expr">{{ level.boss.text }}</p>
          <p class="modal-note">
            大门数值最高：你的力量 <b class="hl">{{ power }}</b>
            {{ power > level.boss.value ? '已经超过大门，可以冲' : power === level.boss.value ? '和它一样大，严格大于才行' : '还不够，回去练一练' }}。
          </p>
          <div class="modal-opts">
            <button class="opt opt-main" @click="breakBoss">▶ 推开大门</button>
            <button class="opt" @click="retryGate">← 再练一练</button>
          </div>
        </template>

        <template v-else>
          <h2 class="modal-title">训练怪</h2>
          <p class="train-q">
            <span>{{ trainQuestion?.left }}</span>
            <span class="train-sym">?</span>
            <span>{{ trainQuestion?.right }}</span>
          </p>
          <div class="sym-row">
            <button class="sym" @click="answerTrain('>')">&gt;</button>
            <button class="sym" @click="answerTrain('<')">&lt;</button>
            <button class="sym" @click="answerTrain('=')">=</button>
          </div>
          <p v-if="trainFlash" class="train-flash" :class="trainFlash">{{ trainFlashText }}</p>
          <p v-else class="modal-note">答对力量 +{{ level.trainGain }}，答错爱心 -1；可以反复练</p>
          <div class="modal-opts">
            <button class="opt" @click="panel = null">← 继续走迷宫</button>
          </div>
        </template>
      </div>
    </div>

    <!-- ================= 结算浮层 ================= -->
    <div v-if="phase !== 'playing'" class="modal-mask">
      <div class="modal">
        <template v-if="phase === 'cleared'">
          <h2 class="modal-title">第 {{ floorNo }} 层突破</h2>
          <div class="modal-stars">
            <span v-for="n in 3" :key="n" class="ms" :class="{ on: n <= lastStars }">
              {{ n <= lastStars ? '★' : '☆' }}
            </span>
          </div>
          <ul class="modal-list">
            <li>剩余爱心 <b>{{ hearts }}</b> 颗</li>
            <li>本层获得 <b>+{{ lastXp }}</b> XP</li>
            <li>力量成长 <b>{{ level.basePower }} → {{ power }}</b></li>
          </ul>
          <div v-if="badgeInfos.length" class="modal-badge">
            <p class="mb-title">解锁新徽章</p>
            <p v-for="b in badgeInfos" :key="b!.id" class="mb-item">{{ b!.icon }} {{ b!.name }} —— {{ b!.desc }}</p>
          </div>
          <div class="modal-opts">
            <button v-if="floorNo < MAZE_FLOORS.length" class="opt opt-main" @click="nextFloor">
              ▶ 挑战第 {{ floorNo + 1 }} 层 · {{ mazeFloorMeta(floorNo + 1).name }}
            </button>
            <button v-else class="opt opt-main" @click="nextFloor">▶ 登顶王座</button>
            <button class="opt" @click="resetFloor">↻ 再刷本层（冲三星）</button>
            <button class="opt" @click="goMap">← 回比较星球</button>
          </div>
        </template>

        <template v-else-if="phase === 'dead'">
          <h2 class="modal-title bad">爱心耗尽</h2>
          <p class="modal-note">第 {{ floorNo }} 层重来。先算清楚卡上的算式，再决定破门还是练一练。</p>
          <div class="modal-opts">
            <button class="opt opt-main" @click="resetFloor">▶ 重新挑战本层</button>
            <button class="opt" @click="goMap">← 回比较星球练一练</button>
          </div>
        </template>

        <template v-else>
          <h2 class="modal-title gold">比较魔塔 · 登顶成功</h2>
          <p class="modal-note">五十层迷宫全部打通，你就是这座塔的比较大师。</p>
          <div class="modal-opts">
            <button class="opt opt-main" @click="router.replace('/compare/tower/1')">▶ 从底层重刷</button>
            <button class="opt" @click="goMap">← 回比较星球</button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ============ 主题（h5mota 像素风） ============
   黑底 #000 / 橙框 #ff7a18 / 石质面板 #383838 + #5a5a5a 麻点
   墙面 #5a4632 / 地面 #2b2b2b / 木门 #8a5220 / 大门 #b8860b
   白字黑描边 / 高亮 #ffdd00 / 危险 #ff5a5a / 全程直角
   ============================================== */

.mota {
  margin: -16px -20px -48px;
  padding: 14px;
  min-height: 100vh;
  box-sizing: border-box;
  background: #000;
  color: #fff;
  font-family: 'Zpix', 'Fusion Pixel 12', 'Courier New', 'Microsoft YaHei', monospace;
}

.frame {
  max-width: 980px;
  height: calc(100vh - 28px);
  margin: 0 auto;
  border: 2px solid #ff7a18;
  background: #0b0b0b;
  padding: 8px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.board {
  flex: 1;
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 8px;
  align-items: stretch;
  min-height: 0;
}

/* ---------- 左：状态面板 ---------- */
/* 左栏改为纵向：头部固定 + 楼层列表占满剩余高度再滚动 */
.panel {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 9px;
  border: 1px solid #5a5a5a;
  background-color: #383838;
  background-image: radial-gradient(#5a5a5a 1px, transparent 1px);
  background-size: 4px 4px;
  min-height: 0;
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 8px 0 6px;
  border-bottom: 1px solid #5a5a5a;
}

.hero-face {
  image-rendering: pixelated;
  background: #1b1b1b;
  border: 1px solid #5a5a5a;
}

.hero-lv {
  font-size: 16px;
  font-weight: 900;
  letter-spacing: 1px;
  text-shadow: 1px 1px 0 #000;
}

.attrs {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}

.attrs li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  background: #2b2b2b;
  border-left: 3px solid #ff7a18;
}

.attrs .k {
  color: #c9c9c9;
  font-weight: 700;
}

.attrs .v {
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  text-shadow: 1px 1px 0 #000;
}

/* 力量行：放大高亮，一眼看到 */
.attrs li.row-power {
  padding: 7px 8px;
  background: #241a0a;
  border: 2px solid #ff7a18;
  border-left: 4px solid #ff7a18;
  box-shadow: 0 0 8px #ff7a1855;
}

.row-power .k {
  color: #ffdd00;
  font-size: 15px;
}

.row-power .v {
  font-size: 28px;
  line-height: 1;
  color: #ffdd00;
  text-shadow: 2px 2px 0 #000;
}

.hearts {
  display: inline-flex;
  gap: 2px;
}

.hearts i {
  font-style: normal;
  color: #ff4d6d;
  font-size: 14px;
}

.hearts i.off {
  color: #5a5a5a;
}

.floor-list {
  margin-top: 2px;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.fl-title {
  margin: 0 0 5px;
  font-size: 11px;
  font-weight: 900;
  color: #a8a8a8;
  letter-spacing: 2px;
}

.fl-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  /* 50 格正好 10 行：填满可用高度；小屏行数不够再滚动 */
  grid-auto-rows: 1fr;
  gap: 3px;
  overflow-y: auto;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: #6b6b6b #1b1b1b;
}

.fl {
  /* 1fr 行高下用 min-height 保底，保证可点面积 */
  min-height: 26px;
  display: grid;
  place-items: center;
  border: 1px solid #6b6b6b;
  background: #2b2b2b;
  color: #9a9a9a;
  font-family: inherit;
  font-size: 11px;
  font-weight: 900;
  cursor: pointer;
}

.fl:hover:not(:disabled) {
  border-color: #ffdd00;
  color: #ffdd00;
}

.fl.cleared {
  border-color: #7ee2a8;
  color: #7ee2a8;
  background: #223322;
}

.fl.current {
  border-color: #ffdd00;
  background: #ff7a18;
  color: #000;
  box-shadow: 0 0 6px #ff7a1888;
}

.fl.locked {
  opacity: 0.38;
  cursor: not-allowed;
}

.floor-tag {
  flex: none;
  margin-top: 8px;
  padding: 7px 0;
  text-align: center;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 2px;
  border: 1px solid #5a5a5a;
  background: #2b2b2b;
  text-shadow: 1px 1px 0 #000;
}

/* ---------- 右：迷宫 ---------- */
.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  border: 1px solid #5a5a5a;
  background: #1a1a1a;
  min-height: 0;
}

.stage-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  padding: 5px 8px;
  background: #2b2b2b;
  border-left: 3px solid #ff7a18;
}

.sh-no {
  font-size: 12px;
  font-weight: 900;
  color: #ff7a18;
}

.sh-name {
  font-size: 15px;
  font-weight: 900;
  text-shadow: 1px 1px 0 #000;
}

.sh-tip {
  font-size: 11px;
  color: #a8a8a8;
}

.sh-exit {
  font-size: 11px;
  font-weight: 900;
  color: #ffdd00;
}

.maze-wrap {
  flex: 1;
  display: grid;
  place-items: center;
  min-height: 0;
  padding: 4px;
  overflow: auto;
}

.maze {
  position: relative;
  width: 100%;
  max-width: min(100%, 760px);
  display: grid;
  gap: 0;
  border: 2px solid #ff7a18;
  background: #0e0e0e;
  container-type: inline-size;
}

.mc {
  position: relative;
  aspect-ratio: 1 / 1;
  display: grid;
  place-items: center;
  overflow: hidden;
  cursor: default;
  user-select: none;
}

/* 墙：深棕砖，带上下立体边，一眼就是"墙" */
.mc-wall {
  background-color: #4a3826;
  background-image:
    repeating-linear-gradient(0deg, #4a3826 0 6px, #33261a 6px 7px),
    repeating-linear-gradient(90deg, #4a3826 0 6px, #33261a 6px 7px);
  background-size: 14px 14px;
  box-shadow: inset 1px 1px 0 #6b5238, inset -1px -1px 0 #241a10;
}

/* 地面：稍亮的深灰，带 1px 路缘，和墙拉开明度差 */
.mc-floor,
.mc-start,
.mc-train,
.mc-gate,
.mc-boss,
.mc-gem {
  background-color: #3a3a3a;
  background-image: radial-gradient(#4a4a4a 1px, transparent 1px);
  background-size: 4px 4px;
  box-shadow: inset 0 0 0 1px #232323;
}

/* 出口大门：金框呼吸，一眼能找到 */
.mc-boss {
  animation: boss-pulse 1.9s ease-in-out infinite;
}

@keyframes boss-pulse {
  0%,
  100% {
    box-shadow: inset 0 0 0 2px #8a6a0a;
  }
  50% {
    box-shadow: inset 0 0 0 2px #ffdd00, inset 0 0 10px #ffdd00;
  }
}

.mc-near {
  box-shadow: inset 0 0 0 2px #ff7a18;
  cursor: pointer;
}

.mc-near:hover {
  box-shadow: inset 0 0 0 2px #ffdd00;
}

/* 起点楼梯 */
.mz-stair {
  width: 60%;
  height: 55%;
  background-image: repeating-linear-gradient(0deg, #b9b9c9 0 4px, #8a8a9a 4px 7px);
  box-shadow: inset 0 0 0 1px #6a6a7a;
}

/* 木门 */
.mz-door {
  position: absolute;
  inset: 6%;
  background-image: repeating-linear-gradient(90deg, #8a5220 0 5px, #7a4618 5px 6px);
  box-shadow: inset 0 0 0 2px #5c330f, 0 0 0 1px #2b1b0c;
}

/* 通关大门 */
.mz-boss {
  position: absolute;
  inset: 4%;
  background-image: repeating-linear-gradient(90deg, #b8860b 0 5px, #96690a 5px 6px);
  box-shadow: inset 0 0 0 2px #ffdd00, 0 0 0 1px #4a3505;
}

/* 训练怪 */
.mz-mon {
  position: absolute;
  inset: 14%;
  background: #3a5a3a;
  box-shadow: inset 0 0 0 2px #224422;
  border-radius: 42% 42% 18% 18%;
}

.mz-mon::before,
.mz-mon::after {
  content: '';
  position: absolute;
  top: 32%;
  width: 16%;
  height: 16%;
  background: #ffdd00;
}

.mz-mon::before {
  left: 24%;
}

.mz-mon::after {
  right: 24%;
}

/* 卡面数值 */
.mz-val {
  position: relative;
  z-index: 2;
  font-size: clamp(9px, 2.05cqw, 15px);
  font-weight: 900;
  line-height: 1.1;
  text-align: center;
  padding: 1px 2px;
  background: #000000a8;
  text-shadow: 1px 1px 0 #000;
  word-break: break-all;
}

.mz-val.boss {
  color: #ffdd00;
}

.mz-plus {
  position: absolute;
  right: 2px;
  bottom: 1px;
  z-index: 2;
  font-size: clamp(7px, 1.5cqw, 11px);
  font-weight: 900;
  color: #7ee2a8;
  text-shadow: 1px 1px 0 #000;
}

.mz-plus.gem {
  color: #8ec5ff;
}

/* 力量宝石：蓝色菱形 */
.mz-gem {
  width: 42%;
  height: 42%;
  transform: rotate(45deg);
  background: #5aa8ff;
  box-shadow: inset 0 0 0 2px #2a6ab0, 0 0 6px #5aa8ff88;
}

/* 勇者：独立定位层，位置变化用 transition 平滑滑动 */
.mz-player-abs {
  position: absolute;
  display: grid;
  place-items: center;
  pointer-events: none;
  z-index: 6;
  transition: left 105ms linear, top 105ms linear;
  will-change: left, top;
}

.mz-player-abs svg {
  width: 78%;
  height: 78%;
  filter: drop-shadow(0 1px 0 #000) drop-shadow(0 0 3px #00000099);
}

/* ---------- 面板 ---------- */
.modal-mask {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.82);
  z-index: 50;
}

.modal {
  width: 100%;
  max-width: 460px;
  padding: 20px 18px;
  border: 2px solid #ff7a18;
  background: #101010;
  text-align: center;
}

.modal-title {
  margin: 0 0 10px;
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 1px;
  text-shadow: 1px 1px 0 #000;
}

.modal-title.gold {
  color: #ffdd00;
}

.modal-title.bad {
  color: #ff5a5a;
}

.card-expr {
  margin: 0 0 10px;
  padding: 10px 8px;
  font-size: 28px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  background: #1b1b1b;
  border: 2px solid #7a4318;
  text-shadow: 2px 2px 0 #000;
}

.modal-note {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.8;
  color: #c9c9c9;
}

.hl {
  color: #ffdd00;
  font-size: 16px;
}

.modal-opts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.opt {
  padding: 10px 14px;
  border: 2px solid #6b6b6b;
  background: #1b1b1b;
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 900;
  cursor: pointer;
}

.opt:hover {
  border-color: #ffdd00;
  color: #ffdd00;
}

.opt-main {
  border-color: #ff7a18;
  color: #ffdd00;
}

.opt-main:hover {
  border-color: #ffdd00;
  background: #241a0a;
}

/* 训练题 */
.train-q {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 0 0 12px;
  padding: 12px 8px;
  font-size: 26px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  background: #1b1b1b;
  border: 2px solid #7a4318;
  text-shadow: 2px 2px 0 #000;
}

.train-sym {
  color: #ffdd00;
}

.sym-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.sym {
  flex: 1;
  padding: 12px 0;
  border: 2px solid #6b6b6b;
  background: #1b1b1b;
  color: #fff;
  font-family: inherit;
  font-size: 20px;
  font-weight: 900;
  cursor: pointer;
}

.sym:hover {
  border-color: #ffdd00;
  color: #ffdd00;
}

.train-flash {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 900;
  line-height: 1.7;
}

.train-flash.ok {
  color: #7ee2a8;
}

.train-flash.bad {
  color: #ff8a8a;
}

/* 结算 */
.modal-stars {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 10px;
}

.ms {
  font-size: 32px;
  color: #3a3a3a;
}

.ms.on {
  color: #ffdd00;
  text-shadow: 2px 2px 0 #000;
}

.modal-list {
  list-style: none;
  margin: 0 0 12px;
  padding: 10px 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  justify-content: center;
  font-size: 13px;
  color: #c9c9c9;
  border: 1px solid #3d3d3d;
  background: #1b1b1b;
}

.modal-list b {
  color: #fff;
  font-size: 15px;
}

.modal-badge {
  margin-bottom: 12px;
  padding: 8px 10px;
  border: 2px solid #ffdd00;
  background: #1b1b1b;
  font-size: 12px;
}

.mb-title {
  margin: 0 0 4px;
  font-weight: 900;
  color: #ffdd00;
}

.mb-item {
  margin: 2px 0;
  color: #e4e4e4;
}

/* ---------- 底部提示栏 ---------- */
.hintbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid #5a5a5a;
  background: #383838;
}

.hint-icon {
  flex: none;
  color: #ff7a18;
  font-size: 12px;
}

.hint-text {
  flex: 1;
  font-size: 12px;
  line-height: 1.6;
  color: #e4e4e4;
  min-width: 0;
}

.swipe-tip {
  display: none;
  color: #ffdd00;
  font-weight: 900;
}

.tools {
  flex: none;
  display: flex;
  gap: 6px;
}

.tool-btn {
  padding: 7px 12px;
  border: 2px solid #7d7d7d;
  background: #2b2b2b;
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
}

.tool-btn:hover {
  border-color: #ffdd00;
  color: #ffdd00;
}

/* ---------- 窄屏 ---------- */
@media (max-width: 720px) {
  .board {
    grid-template-columns: 1fr;
  }

  .panel {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px;
    order: 2;
  }

  .hero {
    padding: 0 8px 0 0;
    border-bottom: none;
    border-right: 1px solid #5a5a5a;
  }

  .attrs {
    flex: 1;
    min-width: 140px;
  }

  .floor-tag {
    margin-top: 0;
    flex-basis: 100%;
  }

  .maze {
    /* 窄屏不再压缩格子：保证每格至少 34px，超宽时横向滚动 */
    width: calc(var(--n) * 34px);
    max-width: none;
    min-width: 100%;
  }

  .swipe-tip {
    display: inline;
  }
}
</style>
