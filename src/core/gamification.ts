/**
 * 核心层：激励引擎（XP / 等级 / 星级 / 徽章）
 *
 * 对应 Game-Anything 的"重玩改进"理念：
 * 星级驱动重玩拿三星，连击驱动专注，徽章制造里程碑感。
 */

export interface BadgeDef {
  id: string
  name: string
  desc: string
  icon: string
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'first_clear', name: '首航成功', desc: '获得第一颗星星', icon: '🌟' },
  { id: 'combo_10', name: '十连火箭', desc: '单局达成 10 连击', icon: '🔥' },
  { id: 'review_master', name: '错题终结者', desc: '复习累计晋升 20 张记忆卡', icon: '🧹' },
  { id: 'speed_15', name: '闪电心算', desc: '限时战中答对 15 题以上', icon: '⚡' },
  { id: 'table_master', name: '口诀大师', desc: '乘法口诀终极试炼拿到 3 星', icon: '👑' },
  { id: 'calc_master', name: '速算大师', desc: '加减速算岛终极试炼拿到 3 星', icon: '🥇' },
  { id: 'tower_master', name: '破塔勇士', desc: '登上比较魔塔第 50 层塔顶（3 星）', icon: '🏰' },
  { id: 'all_stars', name: '满星舰队', desc: '单模块全部 12 关拿满 3 星', icon: '🏆' },
]

/** 等级曲线：Lv = √(XP/50) + 1，前期升得快、后期放缓 */
export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(xp / 50)) + 1
}

/** 达到某级所需经验 */
export function xpForLevel(level: number): number {
  return (level - 1) ** 2 * 50
}

/** 星级评定：全对三星 / ≥80% 两星 / ≥60% 一星 */
export function starsFor(correct: number, total: number): number {
  if (total <= 0) return 0
  const r = correct / total
  if (r >= 1 - 1e-9) return 3
  if (r >= 0.8) return 2
  if (r >= 0.6) return 1
  return 0
}

/** 答题经验：基础 8 + 连击加成（最多 +10） */
export function xpForAnswer(combo: number): number {
  return 8 + Math.min(combo, 10)
}

/** 通关一次性奖励，Boss 关翻倍 */
export function stageBonusXp(stars: number, boss: boolean): number {
  const base = [0, 15, 40, 80][stars] ?? 0
  return boss ? base * 2 : base
}

/** 星星表情渲染（亮的在前） */
export function starText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars))
}
