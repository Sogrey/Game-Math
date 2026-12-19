/**
 * 模块装配点：新学习模块在此接入平台（唯一需要改的地方）。
 *
 * 新增模块步骤（以「分数小当家」为例）：
 *   1. 新建 src/modules/fraction/（index.ts + data.ts + views/…）
 *   2. 导出 fractionModule: GameModuleDef 与 fractionRoutes
 *   3. 在下面 import，push 进 packages 并 registerModule —— 完成
 */
import type { RouteRecordRaw } from 'vue-router'
import { registerModule } from '@/core/module-registry'
import { multiplicationModule, multiplicationRoutes } from './multiplication'
import { additionModule, additionRoutes } from './addition'
import { compareModule, compareRoutes } from './compare'

/** 规划中的后续模块（大厅占位卡，未上线） */
export interface PlannedModule {
  id: string
  name: string
  icon: string
  grade: string
  tagline: string
}

export const PLANNED_MODULES: PlannedModule[] = [
  { id: 'fraction', name: '分数小当家', icon: '🍕', grade: '小学高年级', tagline: '切披萨学分数，通分约分一场大厨比拼' },
  { id: 'solid', name: '几何拼图大师', icon: '🧩', grade: '初中', tagline: '旋转平移证全等，拼图通关四边形' },
  { id: 'equation', name: '方程迷宫', icon: '🧭', grade: '初中', tagline: '每解一步方程，迷宫就亮一盏灯' },
  { id: 'function', name: '函数岛', icon: '📈', grade: '高中', tagline: '画对函数才能搭出航线，飞出函数岛' },
]

/** 已上线模块的路由包 */
const packages: { routes: RouteRecordRaw[] }[] = [
  { routes: multiplicationRoutes },
  { routes: additionRoutes },
  { routes: compareRoutes },
]

// 注册到平台大厅
registerModule(multiplicationModule)
registerModule(additionModule)
registerModule(compareModule)

export const moduleRoutes: RouteRecordRaw[] = packages.flatMap((p) => p.routes)
