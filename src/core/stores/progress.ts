/**
 * 核心层：进度存档（Pinia + localStorage 持久化）
 *
 * 平台唯一的玩家数据账户：经验徽章是全局的，
 * 各模块按 moduleId 命名空间隔离（关卡成绩 / 错题本 / 统计）。
 * 数据只存在本机浏览器，不上传。
 */
import { defineStore } from 'pinia'
import { onWrong, newCard, type SRSCard } from '@/core/srs'
import { levelFromXp } from '@/core/gamification'

export interface StageResult {
  stars: number
  bestCombo: number
  plays: number
}

export interface ModuleStats {
  answered: number
  correct: number
  bestCombo: number
  /** 复习中累计晋升的记忆卡数 */
  reviewGraduated: number
}

export interface ModuleState {
  stageResults: Record<string, StageResult>
  /** 错题本：factKey -> 记忆卡 */
  wrongBook: Record<string, SRSCard>
  stats: ModuleStats
}

interface PlayerState {
  xp: number
  badges: string[]
}

interface ProgressState {
  player: PlayerState
  modules: Record<string, ModuleState>
}

const STORAGE_PREFIX = 'game-math:progress'

/** 当前用户的存档 key（未登录返回 null，不落盘） */
let activeUser: string | null = null
function storageKey(): string | null {
  return activeUser ? `${STORAGE_PREFIX}:${activeUser}:v1` : null
}

function emptyModule(): ModuleState {
  return {
    stageResults: {},
    wrongBook: {},
    stats: { answered: 0, correct: 0, bestCombo: 0, reviewGraduated: 0 },
  }
}

export const useProgressStore = defineStore('progress', {
  state: (): ProgressState => ({
    player: { xp: 0, badges: [] },
    modules: {},
  }),

  getters: {
    level: (s): number => levelFromXp(s.player.xp),
    totalStars(): number {
      let n = 0
      for (const m of Object.values(this.modules)) {
        for (const r of Object.values(m.stageResults)) n += r.stars
      }
      return n
    },
  },

  actions: {
    /** 取某模块的进度（不存在则惰性创建） */
    module(moduleId: string): ModuleState {
      if (!this.modules[moduleId]) this.modules[moduleId] = emptyModule()
      return this.modules[moduleId]
    },

    addXp(n: number): number {
      this.player.xp += n
      return this.player.xp
    },

    /** 发徽章；重复发返回 false */
    awardBadge(id: string): boolean {
      if (this.player.badges.includes(id)) return false
      this.player.badges.push(id)
      return true
    },

    /** 记一笔答题（即时反馈数据；会话奖励由 completeStage / recordSession 结算） */
    recordAnswer(moduleId: string, factKey: string, correct: boolean, combo: number): void {
      const m = this.module(moduleId)
      m.stats.answered += 1
      if (correct) {
        m.stats.correct += 1
        if (combo > m.stats.bestCombo) m.stats.bestCombo = combo
      } else {
        // 进错题本（SRS 0 号盒）
        m.wrongBook[factKey] = onWrong(m.wrongBook[factKey] ?? newCard())
      }
    },

    /** 复习场景的答题：答对即移出错题本；答错留下（打回 0 号盒、立即到期） */
    reviewAnswer(moduleId: string, factKey: string, correct: boolean): void {
      const m = this.module(moduleId)
      m.stats.answered += 1
      if (correct) {
        m.stats.correct += 1
        if (m.wrongBook[factKey]) {
          // 答对即移出错题本，直到全部答对、错题本清空
          delete m.wrongBook[factKey]
          m.stats.reviewGraduated += 1
          if (m.stats.reviewGraduated >= 20) this.awardBadge('review_master')
        }
      } else {
        m.wrongBook[factKey] = onWrong(m.wrongBook[factKey] ?? newCard())
      }
    },

    /** 一局结束落档；返回新获得的徽章 id 列表（用于领奖弹层） */
    completeStage(
      moduleId: string,
      opts: {
        stageId: string
        stars: number
        bestCombo: number
        answered: number
        correct: number
        boss: boolean
        /** 模块自适应的终局徽章（如口诀大师/速算大师），本关 3 星时颁发 */
        finalBadgeId?: string
        speedClear?: number
      },
    ): string[] {
      const m = this.module(moduleId)
      const { stageId, stars, bestCombo } = opts

      // 关卡成绩：只升不降
      const prev = m.stageResults[stageId]
      m.stageResults[stageId] = {
        stars: Math.max(stars, prev?.stars ?? 0),
        bestCombo: Math.max(bestCombo, prev?.bestCombo ?? 0),
        plays: (prev?.plays ?? 0) + 1,
      }
      if (bestCombo > m.stats.bestCombo) m.stats.bestCombo = bestCombo

      // 里程碑检查
      const earned: string[] = []
      const tryBadge = (id: string) => {
        if (this.awardBadge(id)) earned.push(id)
      }
      if (this.totalStars >= 1) tryBadge('first_clear')
      if (bestCombo >= 10) tryBadge('combo_10')
      if (opts.speedClear && opts.speedClear >= 15) tryBadge('speed_15')
      if (opts.finalBadgeId && stars === 3) tryBadge(opts.finalBadgeId)
      // 满星舰队：12 个正式关卡全部三星（quick-fire 与 tower-* 塔层不计入）
      {
        const formal = Object.entries(m.stageResults).filter(
          ([id]) => id !== 'quick-fire' && !id.startsWith('tower-'),
        )
        if (formal.length >= 12 && formal.every(([, r]) => r.stars === 3)) tryBadge('all_stars')
      }
      return earned
    },

    /** 关卡解锁：第 1 关永远开；第 N 关需要第 N-1 关 ≥1 星 */
    isStageUnlocked(moduleId: string, stageIds: string[], stageId: string): boolean {
      const idx = stageIds.indexOf(stageId)
      if (idx <= 0) return true
      const prev = this.module(moduleId).stageResults[stageIds[idx - 1]]
      return (prev?.stars ?? 0) >= 1
    },

    /** 错题本中待复习的 key（在册全部待复习：按累计答错次数从多到少） */
    dueCards(moduleId: string): string[] {
      const m = this.module(moduleId)
      return Object.entries(m.wrongBook)
        .sort((x, y) => y[1].wrong - x[1].wrong)
        .map(([k]) => k)
    },

    /** 错题本概览：待复习数（在册全部）/ 在册数 / 已移出数 */
    wrongBookSummary(moduleId: string): { due: number; total: number; graduated: number } {
      const m = this.module(moduleId)
      const cards = Object.values(m.wrongBook)
      return {
        due: cards.length,
        total: cards.length,
        graduated: m.stats.reviewGraduated,
      }
    },

    clearModule(moduleId: string): void {
      this.modules[moduleId] = emptyModule()
    },
  },
})

/** main.ts / 登录登出时调用：读当前用户存档 + 之后每次变更自动写回 */
let persisted = false
export function initProgressPersistence(user: string | null): void {
  activeUser = user
  const store = useProgressStore()
  if (!user) {
    // 未登录：内存清零，不读写存档
    store.$reset()
    return
  }
  try {
    const raw = localStorage.getItem(storageKey()!)
    if (raw) {
      const data = JSON.parse(raw) as ProgressState
      if (data && typeof data === 'object') {
        store.$patch(data)
      }
    }
  } catch {
    /* 存档损坏则从零开始 */
  }
  // 订阅只注册一次（多次登录不会叠加写回器）
  if (!persisted) {
    persisted = true
    store.$subscribe((_mutation, state) => {
      try {
        const key = storageKey()
        if (key) localStorage.setItem(key, JSON.stringify(state))
      } catch {
        /* 存储满则忽略 */
      }
    })
  }
}
