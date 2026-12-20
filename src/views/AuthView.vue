<script setup lang="ts">
/**
 * 登录 / 注册页（本地用户系统）
 *
 * 账密只存本机浏览器（salt + 轻量哈希），全程无网络请求，数据不出网。
 * 登录成功 → currentUserRef 写入 → App.vue 自动切换到该用户的存档。
 */
import { computed, ref } from 'vue'
import { login, register, listUsers } from '@/core/auth'

const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

const hasUsers = computed(() => listUsers().length > 0)

function switchMode(m: 'login' | 'register'): void {
  mode.value = m
  error.value = ''
}

async function submit(): Promise<void> {
  error.value = ''
  if (!username.value.trim() || !password.value) {
    error.value = '请输入用户名和密码'
    return
  }
  busy.value = true
  // 轻微延迟，给按钮反馈感
  await new Promise((r) => setTimeout(r, 180))
  const result =
    mode.value === 'login'
      ? login(username.value, password.value)
      : register(username.value, password.value)
  busy.value = false
  if (!result.ok) {
    error.value = result.error ?? '操作失败'
    return
  }
  if (mode.value === 'register') {
    // 注册成功直接登录
    login(username.value, password.value)
  }
  username.value = ''
  password.value = ''
}
</script>

<template>
  <div class="auth">
    <div class="auth-decor" aria-hidden="true">
      <span>🪐</span><span>⭐</span><span>✨</span><span>🚀</span>
    </div>

    <section class="auth-card card">
      <div class="brand">
        <div class="planet"><span class="planet-core">🚀</span><span class="planet-ring"></span></div>
        <h1>数学游戏星球</h1>
        <p class="slogan">Play Games. Learn Math.</p>
      </div>

      <p v-if="!hasUsers && mode === 'login'" class="hint">
        还没有用户注册——点下面「注册」标签先注册一个吧
      </p>

      <div class="tabs" role="tablist">
        <button
          class="tab"
          :class="{ on: mode === 'login' }"
          role="tab"
          :aria-selected="mode === 'login'"
          @click="switchMode('login')"
        >
          登录
        </button>
        <button
          class="tab"
          :class="{ on: mode === 'register' }"
          role="tab"
          :aria-selected="mode === 'register'"
          @click="switchMode('register')"
        >
          注册
        </button>
      </div>

      <form class="form" @submit.prevent="submit">
        <label class="field">
          <span class="f-label">用户名</span>
          <input
            v-model="username"
            class="f-input"
            type="text"
            autocomplete="username"
            placeholder="2-20 位：字母、数字、下划线或中文"
            maxlength="20"
          />
        </label>
        <label class="field">
          <span class="f-label">密码</span>
          <input
            v-model="password"
            class="f-input"
            type="password"
            autocomplete="current-password"
            placeholder="至少 4 位"
            maxlength="32"
          />
        </label>

        <p v-if="error" class="error">{{ error }}</p>

        <button class="btn primary submit" type="submit" :disabled="busy">
          {{ busy ? '请稍候…' : mode === 'login' ? '🚀 进入星球' : '🧑‍🚀 注册并进入' }}
        </button>
      </form>

      <p class="privacy">
        🔒 账号与进度只存在这台设备的浏览器里，不上传任何服务器
      </p>
    </section>
  </div>
</template>

<style scoped>
.auth {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
  position: relative;
}

.auth-decor {
  position: absolute;
  inset: 0;
  pointer-events: none;
  font-size: 26px;
}

.auth-decor span {
  position: absolute;
  animation: floaty 5s ease-in-out infinite;
}

.auth-decor span:nth-child(1) {
  top: 12%;
  left: 8%;
  animation-delay: 0s;
}

.auth-decor span:nth-child(2) {
  top: 18%;
  right: 10%;
  animation-delay: 0.9s;
}

.auth-decor span:nth-child(3) {
  bottom: 16%;
  left: 14%;
  animation-delay: 1.8s;
}

.auth-decor span:nth-child(4) {
  bottom: 12%;
  right: 8%;
  animation-delay: 2.7s;
}

.auth-card {
  width: 100%;
  max-width: 400px;
  padding: 28px 26px;
  position: relative;
  z-index: 1;
}

.brand {
  text-align: center;
  margin-bottom: 18px;
}

.brand h1 {
  margin: 10px 0 4px;
  font-size: 24px;
  letter-spacing: 1px;
}

.slogan {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
}

.planet {
  position: relative;
  width: 64px;
  height: 64px;
  margin: 0 auto;
}

.planet-core {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 34px;
  animation: floaty 3.4s ease-in-out infinite;
}

.planet-ring {
  position: absolute;
  inset: -6px;
  border: 2px dashed var(--line);
  border-radius: 50%;
  animation: spin 9s linear infinite;
}

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 16px;
}

.tab {
  padding: 10px 0;
  border: 2px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}

.tab.on {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.f-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-soft);
}

.f-input {
  padding: 11px 12px;
  border: 2px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--ink);
  font-family: inherit;
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s;
}

.f-input:focus {
  border-color: var(--accent);
}

.error {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: #ffe0e0;
  color: #c0392b;
  font-size: 12px;
  font-weight: 600;
}

.submit {
  margin-top: 4px;
  padding: 12px 0;
  font-size: 15px;
}

.privacy {
  margin: 16px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--ink-soft);
}

.hint {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}
</style>
