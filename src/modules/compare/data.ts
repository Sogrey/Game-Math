/**
 * 比大小模块 · 数据层
 *
 * 两条产品线共用一套"比较题"模型：
 *  1. 基础练习：算式 vs 算式 → 选 >、<、= （12 关递进）
 *  2. 魔塔游戏：你的力量 vs 守门算式 → 只有严格大于才能破门
 *     （门上的数字由算式反解生成，学生在"算"与"比"之间做判断）
 *
 * 题目键（'3+4|6'）进错题本后可由 makeQuestionByKey 精确还原。
 */

export type CmpSymbol = '>' | '<' | '='

export interface CmpQuestion {
  /** '左式|右式'（无空格），如 '3+4|6' */
  key: string
  left: string
  right: string
  leftVal: number
  rightVal: number
  answer: CmpSymbol
  /** 答错时的比法提示 */
  steps: string[]
  /** 朗读文本 */
  spoken: string
}

/* ---------- 工具 ---------- */

const ri = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 安全求值：支持 'a'、'a + b'、'a × b + c' 等（先乘除后加减） */
export function evalExpr(text: string): number {
  const t = text.replace(/\s+/g, '')
  const tokens: string[] = []
  let cur = ''
  for (const ch of t) {
    if ('+-×÷'.includes(ch)) {
      if (cur) tokens.push(cur)
      tokens.push(ch)
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur) tokens.push(cur)

  const nums: number[] = [Number(tokens[0])]
  const ops: string[] = []
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i]
    const v = Number(tokens[i + 1])
    if (op === '×' || op === '÷') {
      const last = nums.pop()!
      nums.push(op === '×' ? last * v : last / v)
    } else {
      ops.push(op)
      nums.push(v)
    }
  }
  let acc = nums[0]
  for (let i = 0; i < ops.length; i++) {
    acc = ops[i] === '+' ? acc + nums[i + 1] : acc - nums[i + 1]
  }
  return acc
}

export function symbolOf(a: number, b: number): CmpSymbol {
  return a > b ? '>' : a < b ? '<' : '='
}

const SYM_CN: Record<CmpSymbol, string> = { '>': '大于', '<': '小于', '=': '等于' }

/** 由左右表达式构造完整题目 */
export function makeCmp(left: string, right: string): CmpQuestion {
  const leftVal = evalExpr(left)
  const rightVal = evalExpr(right)
  const answer = symbolOf(leftVal, rightVal)
  const steps = [
    `先把两边都算出来：左边 ${leftVal}，右边 ${rightVal}`,
    `所以 ${leftVal} ${answer} ${rightVal}`,
  ]
  return {
    key: `${left.replace(/\s+/g, '')}|${right.replace(/\s+/g, '')}`,
    left,
    right,
    leftVal,
    rightVal,
    answer,
    steps,
    spoken: `${leftVal} ${SYM_CN[answer]} ${rightVal}`,
  }
}

/** 由错题本 key 精确还原题目 */
export function makeQuestionByKey(key: string): CmpQuestion | undefined {
  const [l, r] = key.split('|')
  if (!l || !r) return undefined
  try {
    const q = makeCmp(l, r)
    return Number.isFinite(q.leftVal) && Number.isFinite(q.rightVal) ? q : undefined
  } catch {
    return undefined
  }
}

/* ---------- 基础练习 · 题目生成器 ---------- */

export type CmpStageKind =
  | 'n10' | 'n100' | 'add10' | 'sub10' | 'mul' | 'mix'
  | 'add100' | 'sub100' | 'div' | 'expr2' | 'hard' | 'all'

type PairGen = () => [string, string]

/** 10 以内单数比大小 */
const gN10: PairGen = () => [String(ri(1, 10)), String(ri(1, 10))]

/** 100 以内单数比大小 */
const gN100: PairGen = () => {
  // 30% 出"位数陷阱"（两位数 vs 一位数）
  if (Math.random() < 0.3) return [String(ri(10, 99)), String(ri(1, 9))]
  return [String(ri(10, 99)), String(ri(10, 99))]
}

/** 10 以内加法 vs 单数 */
const gAdd10: PairGen = () => {
  const a = ri(1, 9)
  const b = ri(1, 10 - a)
  return [`${a} + ${b}`, String(ri(1, 10))]
}

/** 10 以内减法 vs 单数 */
const gSub10: PairGen = () => {
  const x = ri(2, 10)
  const y = ri(1, x - 1)
  return [`${x} - ${y}`, String(ri(1, 10))]
}

/** 乘法口诀 vs 单数（右值向积附近偏，制造真实比较） */
const gMul: PairGen = () => {
  const a = ri(1, 9)
  const b = ri(1, 9)
  const p = a * b
  return [`${a} × ${b}`, String(Math.max(1, Math.min(81, p + ri(-8, 8))))]
}

/** 除法 vs 单数（整除） */
const gDiv: PairGen = () => {
  const b = ri(2, 9)
  const q = ri(1, 9)
  return [`${b * q} ÷ ${b}`, String(ri(1, 20))]
}

/** 100 以内加法：算式 vs 算式 */
const gAdd100: PairGen = () => {
  const a = ri(10, 79)
  const b = ri(2, 99 - a)
  const c = ri(10, 79)
  const d = ri(2, 99 - c)
  return [`${a} + ${b}`, `${c} + ${d}`]
}

/** 100 以内减法：算式 vs 算式 */
const gSub100: PairGen = () => {
  const a = ri(30, 99)
  const b = ri(1, a - 10)
  const c = ri(30, 99)
  const d = ri(1, c - 10)
  return [`${a} - ${b}`, `${c} - ${d}`]
}

/** 两步混合：先乘除后加减（算式 vs 算式） */
const gExpr2: PairGen = () => {
  const pick = (): string => {
    const v = ri(1, 3)
    if (v === 1) {
      const a = ri(1, 9)
      const b = ri(2, 9)
      const c = ri(1, 20)
      return `${a} + ${b} × ${c}`
    }
    if (v === 2) {
      const a = ri(2, 9)
      const b = ri(2, 9)
      const c = ri(1, 20)
      return `${a} × ${b} + ${c}`
    }
    const a = ri(20, 60)
    const b = ri(1, 9)
    const c = ri(2, 5)
    return `${a} - ${b} × ${c}`
  }
  return [pick(), pick()]
}

/** 易错集：相等陷阱与"差一点点" */
const gHard: PairGen = () => {
  const base = ri(1, 3)
  if (base === 1) {
    // 两边算完相等（考"算完再比"）
    const a = ri(2, 9)
    const b = ri(2, 9)
    return [`${a} × ${b}`, `${a * b}`]
  }
  if (base === 2) {
    // 和相等：8 + 3 vs 9 + 2
    const a = ri(2, 9)
    const b = ri(2, 9)
    const sum = a + b
    if (sum < 4) return [`${a} + ${b}`, `${sum}`]
    const c = ri(1, sum - 1)
    return [`${a} + ${b}`, `${c} + ${sum - c}`]
  }
  // 差一点点
  const x = ri(10, 80)
  const d = ri(1, 3) * (Math.random() < 0.5 ? 1 : -1)
  return [`${x} + ${ri(1, 9)}`, String(x + d)]
}

const GENS: Record<Exclude<CmpStageKind, 'mix' | 'all'>, PairGen[]> = {
  n10: [gN10],
  n100: [gN100],
  add10: [gAdd10],
  sub10: [gSub10],
  mul: [gMul],
  add100: [gAdd100],
  sub100: [gSub100],
  div: [gDiv],
  expr2: [gExpr2],
  hard: [gHard],
}

/** 为关卡生成题目序列 */
export function buildQuestions(kind: CmpStageKind, count: number): CmpQuestion[] {
  let gens: PairGen[]
  if (kind === 'mix') {
    gens = [gN10, gAdd10, gSub10, gMul]
  } else if (kind === 'all') {
    gens = [gN10, gN100, gAdd10, gSub10, gMul, gDiv, gAdd100, gSub100, gExpr2, gHard]
  } else {
    gens = GENS[kind]
  }
  const out: CmpQuestion[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count; i++) {
    let [l, r] = gens[ri(0, gens.length - 1)]()
    let tries = 0
    while (seen.has(`${l}|${r}`) && tries < 3) {
      ;[l, r] = gens[ri(0, gens.length - 1)]()
      tries++
    }
    seen.add(`${l}|${r}`)
    out.push(makeCmp(l, r))
  }
  return out
}

/* ---------- 魔塔 · 守门算式反解 ---------- */

export type DoorKind = 'single' | 'single2' | 'add' | 'sub' | 'muldiv' | 'mixed'

export interface TowerDoor {
  id: string
  /** 门上的算式（或单数） */
  text: string
  /** 门后真实数值（玩家看不到，用来判断） */
  value: number
}

export interface TowerFloor {
  no: number
  name: string
  type: DoorKind
  basePower: number
  steps: number
  tip: string
}

/** 6 层塔：难度按"算式复杂度"递增，而非死记数值范围 */
export const TOWER_FLOORS: TowerFloor[] = [
  { no: 1, name: '入门塔厅', type: 'single', basePower: 10, steps: 4, tip: '门上是单个数，直接和你的力量比' },
  { no: 2, name: '回声长廊', type: 'single2', basePower: 14, steps: 4, tip: '两位数登场：先看位数，再比最高位' },
  { no: 3, name: '加法岩窟', type: 'add', basePower: 18, steps: 5, tip: '门上的加法先算出来，再和力量比' },
  { no: 4, name: '减法暗礁', type: 'sub', basePower: 22, steps: 5, tip: '减法别算错：大数在前，再相减' },
  { no: 5, name: '乘除钟楼', type: 'muldiv', basePower: 26, steps: 6, tip: '口诀与除法轮流站岗' },
  { no: 6, name: '混合王座', type: 'mixed', basePower: 32, steps: 6, tip: '先乘除后加减，王座就在眼前' },
]

/** 把目标值反解成一个算式；反解失败返回 null（外层会重采样数值） */
export function encodeDoor(kind: DoorKind, v: number): string | null {
  if (v < 2) return null
  switch (kind) {
    case 'single':
    case 'single2':
      return v <= 99 ? String(v) : null
    case 'add': {
      const a = ri(Math.max(1, v - 9), v - 1)
      if (a < 1 || v - a < 1) return null
      return `${a} + ${v - a}`
    }
    case 'sub': {
      const b = ri(1, Math.min(9, v - 1))
      if (b < 1) return null
      return `${v + b} - ${b}`
    }
    case 'muldiv': {
      // 优先乘法口诀因数分解
      const factors: number[] = []
      for (let d = 2; d <= 9; d++) {
        if (v % d === 0 && v / d >= 2 && v / d <= 9) factors.push(d)
      }
      if (factors.length) {
        const d = factors[ri(0, factors.length - 1)]
        return `${d} × ${v / d}`
      }
      // 退而求其次：整除除法
      const bs: number[] = []
      for (let b = 2; b <= 9; b++) if (v * b <= 99) bs.push(b)
      if (bs.length) {
        const b = bs[ri(0, bs.length - 1)]
        return `${v * b} ÷ ${b}`
      }
      return null
    }
    case 'mixed': {
      // a × b + c（c 可为 0 但尽量 > 0）
      for (let t = 0; t < 20; t++) {
        const a = ri(2, 9)
        const b = ri(2, 9)
        const c = v - a * b
        if (c >= 1 && c <= 20) return `${a} × ${b} + ${c}`
      }
      // a + b × c
      for (let t = 0; t < 20; t++) {
        const b = ri(2, 9)
        const c = ri(2, 5)
        const a = v - b * c
        if (a >= 1 && a <= 20) return `${a} + ${b} × ${c}`
      }
      return null
    }
  }
}

/** 生成一扇门：值在 [lo, hi] 内尝试反解 */
function makeDoor(kind: DoorKind, lo: number, hi: number, id: string): TowerDoor | null {
  for (let t = 0; t < 12; t++) {
    const v = ri(Math.max(2, lo), Math.max(2, hi))
    const text = encodeDoor(kind, v)
    if (text) return { id, text, value: v }
  }
  return null
}

/**
 * 生成一组岔路门（3 扇）：
 * 保证至少 1 扇可过（< 力量），另设 1 扇陷阱（≥ 力量），第 3 扇随机——
 * 学生必须把算式算出来、和力量比清楚，才能挑对门。
 */
export function genTowerDoors(floor: TowerFloor, power: number): TowerDoor[] {
  const kind = floor.type
  const lo = Math.max(2, Math.floor(power * 0.35))
  const hi = Math.max(power + 3, Math.floor(power * 1.3))

  const doors: TowerDoor[] = []
  const ids = ['L', 'M', 'R']

  // 1) 可过门（值 < power）
  const pass = makeDoor(kind, lo, Math.max(lo, power - 1), ids[0])
  // 2) 陷阱门（值 ≥ power，含可能相等）
  const trap = makeDoor(kind, power, hi, ids[1])
  // 3) 随机门
  const third = makeDoor(kind, lo, hi, ids[2])

  for (const d of [pass ?? trap ?? third, trap ?? third, third ?? pass]) {
    if (d) doors.push({ ...d, id: `${d.id}${doors.length}` })
  }
  // 兜底：极端情况下用单数门补齐
  while (doors.length < 3) {
    const v = Math.max(2, ri(lo, hi))
    doors.push({ id: `F${doors.length}`, text: String(v), value: v })
  }
  // 确保至少一扇可过（重采样兜底）
  if (!doors.some((d) => d.value < power)) {
    doors[0] = { id: 'P0', text: String(Math.max(2, power - 1)), value: Math.max(2, power - 1) }
  }
  return shuffle(doors)
}
