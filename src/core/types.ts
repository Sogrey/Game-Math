/**
 * 核心层：学习模块契约（类似 Game-Anything 中 Kits 的 Schema 层）
 *
 * 每个知识模块实现 GameModuleDef 并在 src/modules/index.ts 注册，
 * 平台大厅即可发现并展示它；模块内部的关卡/玩法由模块自治。
 */

import type { RouteRecordRaw } from 'vue-router'

/** 学段标签（小初高） */
export type GradeSpan = '小学低年级' | '小学高年级' | '初中' | '高中'

/** 学习模块定义 */
export interface GameModuleDef {
  /** 唯一 id，同时作为进度存档的命名空间 */
  id: string
  name: string
  tagline: string
  /** emoji 图标 */
  icon: string
  grade: GradeSpan
  tags: string[]
  /** 状态：已上线 / 规划中 */
  status: 'live' | 'planned'
  /** 模块入口路由 */
  entryPath: string
}

/** 模块包：定义 + 路由一起交给平台装配 */
export interface GameModulePackage {
  def: GameModuleDef
  routes: RouteRecordRaw[]
}
