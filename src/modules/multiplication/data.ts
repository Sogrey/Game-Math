/**
 * 乘法口诀模块 · 数据层
 *
 * 九九乘法表 45 句口诀（交换律去重），中文口诀自动生成，
 * 出题器带"易错权重"：公认难记的口诀（6×7、7×8、8×9…）更常出现。
 */

/** 一句口诀（一个知识点，进位方向可交换） */
export interface MultFact {
  /** 知识点唯一键：小数x大数，如 '3x7'（3×7 与 7×3 同一张记忆卡） */
  key: string
  a: number
  b: number
  product: number
  /** 中文口诀，如 "三七二十一" */
  rhyme: string
}

/** 公认易错口诀（教研经验 + 错题统计常见名单） */
const HARD_KEYS = new Set([
  '3x8', '3x9',
  '4x6', '4x7', '4x8', '4x9',
  '5x7', '5x8', '5x9',
  '6x6', '6x7', '6x8', '6x9',
  '7x7', '7x8', '7x9',
  '8x8', '8x9',
  '9x9',
])

/* ---------- 中文数字与口诀 ---------- */

const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

/** 1~99 的中文（口诀读音习惯：10 -> "一十"，12 -> "十二"，20 -> "二十"） */
export function numToChinese(n: number): string {
  if (n < 10) return CN[n]
  if (n === 10) return '一十'
  if (n < 20) return '十' + CN[n % 10]
  const tens = Math.floor(n / 10)
  const ones = n % 10
  return CN[tens] + '十' + (ones === 0 ? '' : CN[ones])
}

/** 口诀："三七二十一"；积 < 10 用 "得"（"二二得四"） */
export function rhymeOf(a: number, b: number): string {
  const [x, y] = [Math.min(a, b), Math.max(a, b)]
  const p = x * y
  const head = CN[x] + CN[y]
  if (p < 10) return `${head}得${CN[p]}`
  return `${head}${numToChinese(p)}`
}

/** 九九表 45 句（a <= b，交换律只记一半） */
export const FACTS: MultFact[] = (() => {
  const list: MultFact[] = []
  for (let a = 1; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      list.push({ key: `${a}x${b}`, a, b, product: a * b, rhyme: rhymeOf(a, b) })
    }
  }
  return list
})()

const FACT_MAP = new Map(FACTS.map((f) => [f.key, f]))

export function factByKey(key: string): MultFact | undefined {
  return FACT_MAP.get(key)
}

/* ---------- 出题器 ---------- */

/** 一道题（展示方向随机，3×7 与 7×3 交替出现） */
export interface Question {
  key: string
  promptA: number
  promptB: number
  answer: number
  rhyme: string
  options: number[]
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 权重：易错句 3 倍，双大数（6~9 相乘）2 倍 */
function weightOf(f: MultFact): number {
  if (HARD_KEYS.has(f.key)) return 3
  if (f.a >= 6) return 2
  return 1
}

/** 从带权重的事实池抽 index */
function weightedPick(weights: number[]): number {
  const total = weights.reduce((s, w) => s + w, 0)
  let r = Math.random() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return weights.length - 1
}

/** 干扰项：优先"邻居积"（±乘数、±1），都是表内常见混淆值 */
function buildOptions(product: number, a: number, b: number): number[] {
  const pool = new Set<number>()
  for (const c of shuffle([product + a, product - a, product + b, product - b, product + 1, product - 1, product + 2, product - 2, product + 10, product - 10])) {
    if (c >= 1 && c <= 100 && c !== product && !pool.has(c) && pool.size < 3) pool.add(c)
  }
  // 兜底
  let x = product + 3
  while (pool.size < 3) {
    if (x <= 100 && x !== product && !pool.has(x)) pool.add(x)
    x++
  }
  return shuffle([product, ...pool])
}

/** 由知识点出题（方向随机翻转） */
export function makeQuestion(fact: MultFact): Question {
  const flip = Math.random() < 0.5
  const [pa, pb] = flip ? [fact.b, fact.a] : [fact.a, fact.b]
  return {
    key: fact.key,
    promptA: pa,
    promptB: pb,
    answer: fact.product,
    rhyme: fact.rhyme,
    options: buildOptions(fact.product, fact.a, fact.b),
  }
}

/**
 * 为关卡生成题目序列。
 * @param focus 聚焦的乘数（如 [2] = "2 的乘法"；[2,3,4,5] = 混合）；'hard' = 易错合集；null = 全表
 * @param count 题数（池子小于题数时允许重复出现）
 */
export function buildQuestions(focus: number[] | 'hard' | null, count: number): Question[] {
  let pool: MultFact[]
  if (focus === null) {
    pool = FACTS
  } else if (focus === 'hard') {
    pool = FACTS.filter((f) => HARD_KEYS.has(f.key))
  } else {
    pool = FACTS.filter((f) => focus.includes(f.a) || focus.includes(f.b))
  }
  if (pool.length === 0) pool = FACTS

  const picked: MultFact[] = []
  let weights = pool.map(weightOf)
  for (let i = 0; i < count; i++) {
    if (weights.every((w) => w === 0)) weights = pool.map(weightOf) // 池子抽空，重置允许重复
    const idx = weightedPick(weights)
    picked.push(pool[idx])
    weights[idx] = 0
  }
  // 打散后逐题生成
  return shuffle(picked).map(makeQuestion)
}

/** 复习模式：按记忆卡 key 出题 */
export function makeQuestionByKey(key: string): Question | undefined {
  const f = factByKey(key)
  return f ? makeQuestion(f) : undefined
}
