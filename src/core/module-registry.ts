/**
 * 核心层：模块注册表（类似 Game-Anything 的 GameHub 目录层）
 *
 * 依赖方向：modules/* -> core（core 不 import 任何具体模块）。
 * 新模块只需在 src/modules/index.ts 中 registerModule(def) 一行接入。
 */
import type { GameModuleDef } from './types'

const registry: GameModuleDef[] = []

export function registerModule(def: GameModuleDef): void {
  if (registry.some((m) => m.id === def.id)) {
    throw new Error(`[module-registry] 模块重复注册: ${def.id}`)
  }
  registry.push(def)
}

export function getModules(): readonly GameModuleDef[] {
  return registry
}
