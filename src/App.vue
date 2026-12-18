<script setup lang="ts">
// 平台外壳：所有内容交给 RouterView（平台大厅 / 各学习模块）
</script>

<template>
  <div class="app-shell">
    <RouterView />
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
