/**
 * 加减速算岛模块 · 定义与关卡配置
 *
 * Guided 引导：12 关海滩特训，逐关解锁；
 * Native 自由：锦囊演示、60 秒速算挑战、错题舱复习。
 */
import type { RouteRecordRaw } from 'vue-router'
import type { GameModuleDef } from '@/core/types'
import type { GenKind } from './data'
import ModuleHome from './views/ModuleHome.vue'
import LearnRoom from './views/LearnRoom.vue'
import StagePlay from './views/StagePlay.vue'
import ReviewRoom from './views/ReviewRoom.vue'

export const MODULE_ID = 'addition'

export const additionModule: GameModuleDef = {
  id: MODULE_ID,
  name: '加减速算岛',
  tagline: '凑十法 · 破十法 · 进退位，12 关海滩特训练成闪电心算',
  icon: '🏝️',
  grade: '小学低年级',
  tags: ['口算', '凑十法', '闯关'],
  status: 'live',
  entryPath: '/island',
}

export type StageKind = 'normal' | 'boss' | 'endless'

/** 一关任务的定义 */
export interface AddStage {
  id: string
  no: number
  name: string
  tip: string
  kind: StageKind
  gen: GenKind
  count: number
  timeLimit?: number
}

/** 引导模式：12 关（好朋友 → 10 内加减 → 凑十/破十 → 期中 → 100 内 → 连锁 → 易错 → 终极） */
export const STAGES: AddStage[] = [
  { id: 'x-friends', no: 1, name: '好朋友湾', tip: '和为 10 的两个数是好朋友：1+9、2+8、3+7、4+6、5+5', kind: 'normal', gen: 'f10', count: 10 },
  { id: 'x-a10', no: 2, name: '加法沙滩', tip: '接着数，或者想好朋友凑十', kind: 'normal', gen: 'a10', count: 10 },
  { id: 'x-s10', no: 3, name: '减法洞穴', tip: '想加算减：算 8 - 5，想 5 + 3 = 8', kind: 'normal', gen: 's10', count: 10 },
  { id: 'x-carry', no: 4, name: '凑十灯塔', tip: '凑十法：看大数、拆小数，先凑成 10 再加剩下的', kind: 'normal', gen: 'a20', count: 10 },
  { id: 'x-break', no: 5, name: '破十桥', tip: '破十法：个位不够减，先用 10 减，再加个位', kind: 'normal', gen: 's20', count: 10 },
  { id: 'mid-boss', no: 6, name: '海岛风暴', tip: '20 以内混合出击，60 秒 15 题', kind: 'boss', gen: 'mix20', count: 15, timeLimit: 60 },
  { id: 'x-coast', no: 7, name: '平静海岸', tip: '100 以内加减，不进位不退位，稳稳算', kind: 'normal', gen: 'a100', count: 10 },
  { id: 'x-carry100', no: 8, name: '进位瀑布', tip: '个位相加满十，向十位进 1', kind: 'normal', gen: 'a100c', count: 10 },
  { id: 'x-borrow100', no: 9, name: '退位漩涡', tip: '个位不够减，向十位借 1 当 10', kind: 'normal', gen: 's100b', count: 10 },
  { id: 'x-chain', no: 10, name: '连锁海峡', tip: '连加连减：从左往右一步一步算', kind: 'normal', gen: 'chain', count: 10 },
  { id: 'x-reef', no: 11, name: '险礁 · 易错进退位', tip: '最容易踩坑的进退位题都藏在这里', kind: 'normal', gen: 'hard', count: 10 },
  { id: 'final-boss', no: 12, name: '速算王座 · 全招式试炼', tip: '全部招式混招，60 秒 20 题', kind: 'boss', gen: 'all', count: 20, timeLimit: 60 },
]

/** Native 自由战：60 秒速算挑战 */
export const QUICK_FIRE: AddStage = {
  id: 'quick-fire',
  no: 0,
  name: '快问快答 · 速算挑战',
  tip: '60 秒全招式混战，看你快还是算得快',
  kind: 'endless',
  gen: 'all',
  count: 60,
  timeLimit: 60,
}

export function findStage(id: string): AddStage | undefined {
  if (id === QUICK_FIRE.id) return QUICK_FIRE
  return STAGES.find((s) => s.id === id)
}

/** 快问快答按答对数给星 */
export function quickFireStars(correct: number): number {
  if (correct >= 25) return 3
  if (correct >= 17) return 2
  if (correct >= 10) return 1
  return 0
}

export const additionRoutes: RouteRecordRaw[] = [
  { path: '/island', name: 'island-home', component: ModuleHome },
  { path: '/island/learn', name: 'island-learn', component: LearnRoom },
  { path: '/island/play/:stageId', name: 'island-play', component: StagePlay, props: true },
  { path: '/island/review', name: 'island-review', component: ReviewRoom },
]
