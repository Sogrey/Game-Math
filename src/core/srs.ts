/**
 * 核心层：间隔重复引擎（Leitner 盒子简化版）
 *
 * 对应五步循环的 Reflect：错题进入记忆盒子，答对升盒拉长复习间隔
 * （当天 -> 1 天 -> 3 天 -> 7 天 -> 14 天 -> 毕业），答错打回 0 号盒。
 * 这是"学了就忘"的科学解法：在你快忘的时候再见面。
 */

/** 一张错题记忆卡 */
export interface SRSCard {
  /** 累计答错次数 */
  wrong: number
  /** 当前盒子等级 0~5，5 = 毕业 */
  box: number
  /** 下次复习到期时间（epoch ms） */
  due: number
}

export interface BoxInfo {
  name: string
  intervalDays: number
}

export const GRADUATED_BOX = 5

export const BOXES: BoxInfo[] = [
  { name: '今天再练', intervalDays: 0 },
  { name: '明天再见', intervalDays: 1 },
  { name: '3 天后', intervalDays: 3 },
  { name: '1 周后', intervalDays: 7 },
  { name: '2 周后', intervalDays: 14 },
  { name: '已毕业', intervalDays: 30 },
]

const DAY_MS = 86_400_000

export function newCard(): SRSCard {
  return { wrong: 0, box: 0, due: Date.now() }
}

/** 答错：打回 0 号盒，立即到期 */
export function onWrong(card: SRSCard): SRSCard {
  return { ...card, wrong: card.wrong + 1, box: 0, due: Date.now() }
}

/** 答对：升一盒，按所在盒间隔安排下次复习 */
export function onRight(card: SRSCard): SRSCard {
  const box = Math.min(card.box + 1, GRADUATED_BOX)
  return { ...card, box, due: Date.now() + BOXES[box].intervalDays * DAY_MS }
}

/** 未毕业且到期（需要复习） */
export function isDue(card: SRSCard, now = Date.now()): boolean {
  return card.box < GRADUATED_BOX && card.due <= now
}

/** 下一盒的名字（供 UI 提示"答对后 N 天再见"） */
export function nextBoxName(card: SRSCard): string {
  return BOXES[Math.min(card.box + 1, GRADUATED_BOX)].name
}

/** 即将迎来的间隔天数 */
export function nextIntervalDays(card: SRSCard): number {
  return BOXES[Math.min(card.box + 1, GRADUATED_BOX)].intervalDays
}
