/**
 * 加减速算岛模块 · 数据层
 *
 * 心算策略进修路线：
 *   好朋友数（和为 10）→ 10 以内加减 → 凑十法（20 内进位加）
 *   → 破十法（20 内退位减）→ 100 以内进退位 → 连加连减 → 易错混合
 *
 * 出题为生成式（无穷题库）；题目键（'8+5' / '13-6' / '8+3-2'）
 * 进错题本后可由 makeQuestionByKey 精确还原。
 */

export type Op = '+' | '-'

/** 生成种类（关卡 focus） */
export type GenKind =
  | 'f10' | 'a10' | 's10' | 'mix10'
  | 'a20' | 's20' | 'mix20'
  | 'a100' | 'a100c' | 's100b'
  | 'chain' | 'hard' | 'all'

export interface Question {
  /** 知识点键：'8+5' / '13-6' / '8+3-2'（错题本与复习靠它还原题目） */
  key: string
  /** 展示式：'8 + 5' */
  text: string
  answer: number
  options: number[]
  /** 答错时展示的策略步骤（凑十法 / 破十法 / 想加算减…） */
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

const addCn = (op: Op) => (op === '+' ? '加' : '减')

/** 干扰项：答案 ±1/±2/±10（典型进退位失误形态） */
function buildOptions(answer: number): number[] {
  const set = new Set<number>()
  for (const c of shuffle([answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10])) {
    if (c >= 0 && c <= 200 && c !== answer && set.size < 3) set.add(c)
  }
  let x = answer + 3
  while (set.size < 3) {
    if (x !== answer && !set.has(x) && x >= 0) set.add(x)
    x++
  }
  return shuffle([answer, ...set])
}

/* ---------- 策略步骤（教研核心：答错时教方法，不是只给答案） ---------- */

/** 供玩法与演示器共用的策略步骤生成 */
export function strategySteps(a: number, op: Op, b: number, answer: number): string[] {
  if (op === '+') {
    if (a + b === 10) return [`${a} 和 ${b} 是好朋友，手拉手凑成 10`]
    if (a <= 9 && b <= 9 && a + b >= 11) {
      // 20 以内进位加：凑十法（拆小数补大数）—— 必须先于普通加法分支判断
      const [big, small] = a >= b ? [a, b] : [b, a]
      const need = 10 - big
      return [`凑十法：把 ${small} 拆成 ${need} 和 ${small - need}`, `${big} + ${need} = 10`, `10 + ${small - need} = ${answer}`]
    }
    if (a <= 10 && b <= 10) {
      return [`从 ${a} 接着往后数 ${b} 个，就是 ${answer}`]
    }
    const bTens = Math.floor(b / 10) * 10
    const bOnes = b % 10
    if (bTens > 0) {
      // 拆数凑整：先加整十部分
      return [`拆 ${b}：${bTens} + ${bOnes}`, `${a} + ${bTens} = ${a + bTens}`, `${a + bTens} + ${bOnes} = ${answer}`]
    }
    if (a % 10 + b >= 10) {
      // 两位加一位进位：凑整十
      const need = 10 - (a % 10)
      return [`凑整十：${a} 还差 ${need} 就是 ${a - (a % 10) + 10}`, `${b} 拆成 ${need} 和 ${b - need}`, `${a} + ${need} = ${a + need}，再加 ${b - need} 得 ${answer}`]
    }
    return [`个位先算：${a % 10} + ${b} = ${(a % 10) + b}`, `十位不变，得 ${answer}`]
  }

  if (a <= 10) {
    // 10 以内减法：想加算减
    return [`想加算减：${answer} + ${b} = ${a}`]
  }
  if (b >= 10) {
    // 两位减两位：拆减数
    const bTens = Math.floor(b / 10) * 10
    const bOnes = b % 10
    return [`拆 ${b}：${bTens} + ${bOnes}`, `${a} - ${bTens} = ${a - bTens}`, `${a - bTens} - ${bOnes} = ${answer}`]
  }
  if (a % 10 >= b) {
    return [`个位够减：${a % 10} - ${b} = ${(a % 10) - b}`, `十位不变，得 ${answer}`]
  }
  if (a <= 18) {
    // 20 以内退位减：破十法
    const ones = a % 10
    return [`破十法：把 ${a} 拆成 10 和 ${ones}`, `10 - ${b} = ${10 - b}`, `${10 - b} + ${ones} = ${answer}`]
  }
  // 100 以内退位减：借一当十
  const tens = Math.floor(a / 10)
  return [`个位不够减，向十位借 1 当 10`, `${(a % 10) + 10} - ${b} = ${(a % 10) + 10 - b}`, `十位 ${tens} 借走 1 剩 ${tens - 1}，得 ${answer}`]
}

/* ---------- 题目构造 ---------- */

function build(nums: [number, number] | [number, number, number], ops: [Op] | [Op, Op]): Question {
  const [x, y, z] = nums
  if (z === undefined) {
    const [op] = ops
    const answer = op === '+' ? x + y : x - y
    return {
      key: `${x}${op}${y}`,
      text: `${x} ${op + ''} ${y}`,
      answer,
      options: buildOptions(answer),
      steps: strategySteps(x, op, y, answer),
      spoken: `${x} ${addCn(op)} ${y} 等于 ${answer}`,
    }
  }
  const [op1, op1x] = ops
  const op2 = op1x as Op
  const mid = op1 === '+' ? x + y : x - y
  const answer = op2 === '+' ? mid + z : mid - z
  return {
    key: `${x}${op1}${y}${op2}${z}`,
    text: `${x} ${op1 + ''} ${y} ${op2 + ''} ${z}`,
    answer,
    options: buildOptions(answer),
    steps: [`从左往右，一步一步算`, `${x} ${op1} ${y} = ${mid}`, `${mid} ${op2} ${z} = ${answer}`],
    spoken: `${x} ${addCn(op1)} ${y} ${addCn(op2)} ${z} 等于 ${answer}`,
  }
}

/* ---------- 生成器 ---------- */

type Gen = () => Question

/** 好朋友数：a + b = 10 */
function gFriends10(): Question {
  const a = ri(1, 9)
  const b = 10 - a
  return Math.random() < 0.5 ? build([a, b], ['+']) : build([b, a], ['+'])
}

/** 10 以内加法 */
function gAdd10(): Question {
  const a = ri(1, 9)
  const b = ri(1, 10 - a)
  return Math.random() < 0.5 ? build([a, b], ['+']) : build([b, a], ['+'])
}

/** 10 以内减法 */
function gSub10(): Question {
  const b = ri(1, 9)
  const a = ri(b + 1, 10)
  return build([a, b], ['-'])
}

/** 20 以内进位加（凑十法主场） */
function gAdd20c(): Question {
  let a = 0, b = 0
  do {
    a = ri(2, 9)
    b = ri(2, 9)
  } while (a + b <= 10 || a + b > 18)
  return build([a, b], ['+'])
}

/** 20 以内退位减（破十法主场） */
function gSub20b(): Question {
  const a = ri(11, 18)
  const b = ri((a % 10) + 1, 9)
  return build([a, b], ['-'])
}

/** 100 以内不进位加（三种形态） */
function gAdd100(): Question {
  const v = ri(1, 3)
  if (v === 1) {
    const ones = ri(0, 8)
    const a = ri(1, 9) * 10 + ones
    const b = ri(1, 9 - ones)
    return build([a, b], ['+'])
  }
  if (v === 2) {
    const a = ri(11, 79)
    const b = ri(1, Math.floor((99 - a) / 10)) * 10
    return build([a, b], ['+'])
  }
  {
    const ta = ri(1, 8)
    const tb = ri(1, 9 - ta)
    const oa = ri(0, 8)
    const ob = ri(0, 9 - oa)
    return build([ta * 10 + oa, tb * 10 + ob], ['+'])
  }
}

/** 100 以内不退位减 */
function gSub100(): Question {
  const v = ri(1, 2)
  if (v === 1) {
    const b = ri(1, 8)
    const a = ri(1, 9) * 10 + ri(b, 9)
    return build([a, b], ['-'])
  }
  {
    const ta = ri(2, 9)
    const tb = ri(1, ta - 1)
    const ob = ri(1, 9)
    const oa = ri(ob, 9)
    return build([ta * 10 + oa, tb * 10 + ob], ['-'])
  }
}

/** 100 以内进位加 */
function gAdd100c(): Question {
  const v = ri(1, 2)
  if (v === 1) {
    const b = ri(2, 9)
    const ones = ri(10 - b, 9)
    const a = ri(1, 8) * 10 + ones
    return build([a, b], ['+'])
  }
  {
    const ta = ri(1, 7)
    const tb = ri(1, 8 - ta)
    const oa = ri(2, 8)
    const ob = ri(10 - oa, 9)
    return build([ta * 10 + oa, tb * 10 + ob], ['+'])
  }
}

/** 100 以内退位减（含两位减一位、两位减两位） */
function gSub100b(): Question {
  const bOnes = ri(2, 9)
  const aOnes = ri(0, bOnes - 1)
  const aTens = ri(2, 9)
  const bTens = ri(0, aTens - 1)
  return build([aTens * 10 + aOnes, bTens * 10 + bOnes], ['-'])
}

/** 连加连减（结果 ≤ 20） */
function gChain(): Question {
  if (Math.random() < 0.5) {
    const x = ri(4, 15)
    const a = ri(1, 5)
    const b = ri(1, 5)
    return build([x, a, b], ['+', '-'])
  }
  {
    const a = ri(1, 5)
    const x = ri(a + 2, 15)
    const b = ri(1, 5)
    return build([x, a, b], ['-', '+'])
  }
}

const GENS: Record<Exclude<GenKind, 'hard' | 'all'>, Gen[]> = {
  f10: [gFriends10],
  a10: [gAdd10],
  s10: [gSub10],
  mix10: [gAdd10, gSub10],
  a20: [gAdd20c],
  s20: [gSub20b],
  mix20: [gAdd20c, gSub20b, gAdd10, gSub10],
  a100: [gAdd100, gSub100],
  a100c: [gAdd100c],
  s100b: [gSub100b],
  chain: [gChain],
}

/* ---------- 对外 API ---------- */

/**
 * 为关卡生成题目序列
 * @param kind 聚焦的策略；'hard' = 易错进退位合集；'all' = 全部大乱斗
 */
export function buildQuestions(kind: GenKind, count: number): Question[] {
  let gens: Gen[]
  if (kind === 'hard') {
    gens = [gAdd20c, gSub20b, gAdd100c, gSub100b, gAdd100c, gSub100b]
  } else if (kind === 'all') {
    gens = [gFriends10, gAdd10, gSub10, gAdd20c, gSub20b, gAdd100, gSub100, gAdd100c, gSub100b, gChain,
      gAdd20c, gSub20b, gAdd100c, gSub100b]
  } else {
    gens = GENS[kind]
  }
  const out: Question[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count; i++) {
    let q = gens[ri(0, gens.length - 1)]()
    let tries = 0
    while (seen.has(q.key) && tries < 3) {
      q = gens[ri(0, gens.length - 1)]()
      tries++
    }
    seen.add(q.key)
    out.push(q)
  }
  return out
}

/** 由错题本 key 精确还原题目 */
export function makeQuestionByKey(key: string): Question | undefined {
  const m = key.match(/^(\d+)([+-])(\d+)(?:([+-])(\d+))?$/)
  if (!m) return undefined
  const a = Number(m[1])
  const op1 = m[2] as Op
  const b = Number(m[3])
  if (m[4] === undefined) {
    return build([a, b], [op1])
  }
  return build([a, b, Number(m[5])], [op1, m[4] as Op])
}
