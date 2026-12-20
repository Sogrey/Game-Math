<script setup lang="ts">
/**
 * 应用外壳：登录门禁 + 路由出口
 *
 * 未登录 → 显示登录/注册页；登录后 → 路由出口。
 * 当前用户变化（登录/登出）时切换进度存档的读写 key，实现多用户数据隔离。
 */
import { onMounted, watch } from 'vue'
import { initProgressPersistence } from '@/core/stores/progress'
import { currentUserRef, restoreSession } from '@/core/auth'
import AuthView from '@/views/AuthView.vue'

onMounted(() => {
  restoreSession()
  initProgressPersistence(currentUserRef.value)
})

// 会话变化 → 换存档（登录读该用户档，登出清零内存）
watch(currentUserRef, (user) => {
  initProgressPersistence(user)
})
</script>

<template>
  <div class="app-shell">
    <AuthView v-if="!currentUserRef" />
    <!-- key=fullPath：同组件不同参数导航（如 /mult/play/x1 → x2 的"下一关"）强制重建，避免关卡状态残留 -->
    <RouterView v-else :key="$route.fullPath" />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  max-width: 1080px;
  margin: 0 auto;
  padding: 16px 20px 48px;
}
</style>
