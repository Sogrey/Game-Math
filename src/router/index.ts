import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '@/views/Home.vue'
import { moduleRoutes } from '@/modules'

// 平台级路由 + 各知识模块自带路由（在 src/modules/index.ts 中聚合）。
// 新增学习模块：写好 module 目录并导出 routes，去 modules/index.ts 注册一行即可。
export const router = createRouter({
  // hash 模式：dist 双击打开（file://）也能正常路由
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: Home },
    ...moduleRoutes,
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
