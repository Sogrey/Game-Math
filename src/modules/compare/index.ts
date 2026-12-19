/**
 * 比大小模块 · 定义与关卡配置
 *
 * 两条产品线：
 *  - 基础练习（12 关）：> < = 三键符号判定，覆盖单数/加减乘除/混合/相等陷阱
 *  - 魔塔游戏（6 层）：力量 vs 守门算式，严格大于才能破门，逐层解锁
 */
import type { RouteRecordRaw } from 'vue-router'
import type { GameModuleDef } from '@/core/types'
import type { CmpStageKind } from './data'
import { MAZE_FLOORS } from './maze'
import ModuleHome from './views/ModuleHome.vue'
import StagePlay from './views/StagePlay.vue'
import ReviewRoom from './views/ReviewRoom.vue'
import TowerGame from './views/TowerGame.vue'

export const MODULE_ID = 'compare'

export const compareModule: GameModuleDef = {
  id: MODULE_ID,
  name: '比大小',
  tagline: '13 关基础特训 + 50 层比较魔塔：只有严格大于，才能破塔前进',
  icon: '⚖️',
  grade: '小学低年级',
  tags: ['比大小', '口算', '魔塔'],
  status: 'live',
  entryPath: '/compare',
}

export type StageKind = 'normal' | 'boss' | 'endless'

export interface CmpStage {
  id: string
  no: number
  name: string
  tip: string
  kind: StageKind
  gen: CmpStageKind
  count: number
  timeLimit?: number
}

/** 引导模式：12 关基础特训 */
export const STAGES: CmpStage[] = [
  { id: 'x-n10', no: 1, name: '十以内擂台', tip: '10 以内的数，看谁大', kind: 'normal', gen: 'n10', count: 10 },
  { id: 'x-n100', no: 2, name: '百数回廊', tip: '两位数先看十位；位数多的通常更大', kind: 'normal', gen: 'n100', count: 10 },
  { id: 'x-add10', no: 3, name: '加法擂台', tip: '先把小算式算出来，再和右边的数比', kind: 'normal', gen: 'add10', count: 10 },
  { id: 'x-sub10', no: 4, name: '减法擂台', tip: '减法反过来想：谁减谁？', kind: 'normal', gen: 'sub10', count: 10 },
  { id: 'x-mul', no: 5, name: '乘法擂台', tip: '口诀先背熟：积算出来再比', kind: 'normal', gen: 'mul', count: 10 },
  { id: 'mid-boss', no: 6, name: '期中擂台', tip: '加减乘混合出击，60 秒 15 题', kind: 'boss', gen: 'mix', count: 15, timeLimit: 60 },
  { id: 'x-add100', no: 7, name: '百位加法', tip: '两边都是加法，算完再比', kind: 'normal', gen: 'add100', count: 10 },
  { id: 'x-sub100', no: 8, name: '百位减法', tip: '两边都是减法，算完再比', kind: 'normal', gen: 'sub100', count: 10 },
  { id: 'x-div', no: 9, name: '除法擂台', tip: '除法就是乘法反过来想', kind: 'normal', gen: 'div', count: 10 },
  { id: 'x-expr2', no: 10, name: '两步算式', tip: '先乘除后加减：按顺序一步一步算', kind: 'normal', gen: 'expr2', count: 10 },
  { id: 'hard', no: 11, name: '险峰 · 相等陷阱', tip: '两边可能一样大！算清楚再下结论', kind: 'normal', gen: 'hard', count: 10 },
  { id: 'final-boss', no: 12, name: '终极擂台 · 全招式', tip: '全部招式混战，60 秒 20 题', kind: 'boss', gen: 'all', count: 20, timeLimit: 60 },
]

/** 自由战 */
export const QUICK_FIRE: CmpStage = {
  id: 'quick-fire',
  no: 0,
  name: '快问快答 · 比个痛快',
  tip: '60 秒全招式混战',
  kind: 'endless',
  gen: 'all',
  count: 60,
  timeLimit: 60,
}

export function findStage(id: string): CmpStage | undefined {
  if (id === QUICK_FIRE.id) return QUICK_FIRE
  return STAGES.find((s) => s.id === id)
}

/** 快问快答按答对数给星 */
export function quickFireStars(correct: number): number {
  if (correct >= 28) return 3
  if (correct >= 20) return 2
  if (correct >= 12) return 1
  return 0
}

/** 塔层 stage ids（进度存档命名空间用，随迷宫层数同步） */
export const TOWER_STAGE_IDS: string[] = MAZE_FLOORS.map((f) => `tower-${f.no}`)

/** 塔层星级：剩余爱心 3/2/1 → 3/2/1 星 */
export function towerStars(heartsLeft: number): number {
  return Math.max(1, Math.min(3, heartsLeft))
}

export const compareRoutes: RouteRecordRaw[] = [
  { path: '/compare', name: 'compare-home', component: ModuleHome },
  { path: '/compare/play/:stageId', name: 'compare-play', component: StagePlay, props: true },
  { path: '/compare/review', name: 'compare-review', component: ReviewRoom },
  { path: '/compare/tower/:floor?', name: 'compare-tower', component: TowerGame },
]
