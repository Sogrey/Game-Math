/**
 * 乘法口诀模块 · 定义与关卡配置
 *
 * 对齐 Game-Anything 的双模式：
 *  - Guided（引导）：12 关飞行任务，逐关解锁
 *  - Native（自由）：览表点读 / 60 秒快问快答 / 随时复习错题
 */
import type { RouteRecordRaw } from 'vue-router'
import type { GameModuleDef } from '@/core/types'
import ModuleHome from './views/ModuleHome.vue'
import LearnTable from './views/LearnTable.vue'
import StagePlay from './views/StagePlay.vue'
import ReviewRoom from './views/ReviewRoom.vue'

export const MODULE_ID = 'multiplication'

export const multiplicationModule: GameModuleDef = {
  id: MODULE_ID,
  name: '乘法口诀',
  tagline: '九九表飞行计划 · 12 关任务让口诀牢牢住进脑子',
  icon: '🚀',
  grade: '小学低年级',
  tags: ['口算', '记忆', '闯关'],
  status: 'live',
  entryPath: '/mult',
}

export type StageKind = 'normal' | 'boss' | 'endless'

/** 一关任务的定义（玩法参数化，视图通用） */
export interface MultStage {
  id: string
  /** 地图序号（1~12）；quick-fire 为自由战不占号 */
  no: number
  name: string
  /** 关卡入口展示的记忆锦囊 */
  tip: string
  kind: StageKind
  /** 聚焦乘数：[2] = 只考 2；[2,3,4,5] = 混合；'hard' = 易错合集；null = 全表 */
  focus: number[] | 'hard' | null
  /** 题数 */
  count: number
  /** 秒（boss / endless 全局限时） */
  timeLimit?: number
}

/** 引导模式：12 关（1~5 逐乘数 → 期中试炼 → 6~9 → 险峰 → 终极试炼） */
export const STAGES: MultStage[] = [
  { id: 'x1', no: 1, name: '1 号基地', tip: '任何数乘 1，还是它自己', kind: 'normal', focus: [1], count: 10 },
  { id: 'x2', no: 2, name: '2 号基地', tip: '2 的倍数都是双数', kind: 'normal', focus: [2], count: 10 },
  { id: 'x3', no: 3, name: '3 号基地', tip: '3 的倍数：每一位数字加起来还能被 3 整除', kind: 'normal', focus: [3], count: 10 },
  { id: 'x4', no: 4, name: '4 号基地', tip: '乘 4 就是连续翻倍两次（×2 再 ×2）', kind: 'normal', focus: [4], count: 10 },
  { id: 'x5', no: 5, name: '5 号基地', tip: '5 的倍数，结尾不是 0 就是 5', kind: 'normal', focus: [5], count: 10 },
  { id: 'mid-boss', no: 6, name: '期中试炼', tip: '2~5 混合出击，60 秒内答完 15 题', kind: 'boss', focus: [2, 3, 4, 5], count: 15, timeLimit: 60 },
  { id: 'x6', no: 7, name: '6 号基地', tip: '先算 5 倍，再加上它自己（6×7 = 5×7 + 7）', kind: 'normal', focus: [6], count: 10 },
  { id: 'x7', no: 8, name: '7 号基地', tip: '7 是最难的乘数：多读口诀，跟读两遍', kind: 'normal', focus: [7], count: 10 },
  { id: 'x8', no: 9, name: '8 号基地', tip: '乘 8 = 双倍×4，偶数连击利落出分', kind: 'normal', focus: [8], count: 10 },
  { id: 'x9', no: 10, name: '9 号基地', tip: '9 的倍数：十位逐个加 1，个位逐个减 1', kind: 'normal', focus: [9], count: 10 },
  { id: 'hard-pass', no: 11, name: '险峰 · 易错口诀集', tip: '全世界小学生最容易错的口诀都在这里', kind: 'normal', focus: 'hard', count: 10 },
  { id: 'final-boss', no: 12, name: '终极试炼 · 全表速战', tip: '45 句口诀随机轰炸，60 秒 20 题', kind: 'boss', focus: null, count: 20, timeLimit: 60 },
]

/** 自由模式：60 秒快问快答（不占关卡号、不限次数，冲个人纪录） */
export const QUICK_FIRE: MultStage = {
  id: 'quick-fire',
  no: 0,
  name: '快问快答 · 自由战',
  tip: '60 秒全表混战，看你能答对多少',
  kind: 'endless',
  focus: null,
  count: 60,
  timeLimit: 60,
}

/** 按 id 找关卡（正式关 + 自由战） */
export function findStage(id: string): MultStage | undefined {
  if (id === QUICK_FIRE.id) return QUICK_FIRE
  return STAGES.find((s) => s.id === id)
}

/** 快问快答按答对数给星（不按正确率） */
export function quickFireStars(correct: number): number {
  if (correct >= 30) return 3
  if (correct >= 20) return 2
  if (correct >= 12) return 1
  return 0
}

export const multiplicationRoutes: RouteRecordRaw[] = [
  { path: '/mult', name: 'mult-home', component: ModuleHome },
  { path: '/mult/learn', name: 'mult-learn', component: LearnTable },
  { path: '/mult/play/:stageId', name: 'mult-play', component: StagePlay, props: true },
  { path: '/mult/review', name: 'mult-review', component: ReviewRoom },
]
