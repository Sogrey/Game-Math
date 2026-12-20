<script setup lang="ts">
/**
 * 平台大厅：数学游戏星球
 *
 * 所有已上线学习模块在此发牌；规划中的模块展示占位卡。
 * 大厅同时是玩家档案：等级 / 经验 / 星星 / 徽章。
 */
import { computed } from 'vue'
import { getModules } from '@/core/module-registry'
import { PLANNED_MODULES } from '@/modules'
import { useProgressStore } from '@/core/stores/progress'
import { BADGE_DEFS, levelFromXp, xpForLevel } from '@/core/gamification'
import { currentUserRef, logout } from '@/core/auth'

const store = useProgressStore()
const liveModules = computed(() => getModules().filter((m) => m.status === 'live'))
const user = computed(() => currentUserRef.value ?? '')

const level = computed(() => levelFromXp(store.player.xp))
const xpProgress = computed(() => {
  const cur = xpForLevel(level.value)
  const nextLv = xpForLevel(level.value + 1)
  return Math.min(100, Math.round(((store.player.xp - cur) / (nextLv - cur)) * 100))
})
</script>

<template>
  <div class="home">
    <!-- 太空飘浮装饰 -->
    <div class="decor" aria-hidden="true">
      <span class="d d1">🪐</span>
      <span class="d d2">⭐</span>
      <span class="d d3">✨</span>
      <span class="d d4">🌙</span>
      <span class="d d5">☁️</span>
      <span class="d d6">🌟</span>
    </div>

    <!-- 星球英雄区 -->
    <header class="hero card">
      <div class="hero-decor" aria-hidden="true">
        <span>⭐</span><span>✨</span><span>💫</span><span>🛰️</span>
      </div>
      <div class="planet"><span class="planet-core">🚀</span><span class="planet-ring"></span></div>
      <h1>数学游戏星球</h1>
      <p class="slogan">Play Games. Learn Math.</p>
      <p class="intro">
        把小初高数学变成能玩的游戏——不是被动刷题，而是让知识住进游戏规则里：答对口诀才能发射火箭，连击越猛奖励越高，错题会自己跳出来等你复习。
      </p>
    </header>

    <!-- 当前用户 -->
    <section class="user-row">
      <span class="u-chip">🧑‍🚀 {{ user }}</span>
      <button class="u-logout" title="切换用户（数据保留在本机）" @click="logout">切换用户</button>
    </section>

    <!-- 玩家状态条 -->
    <section class="player card">
      <div class="p-avi">🧑‍🚀</div>
      <div class="p-level">
        <div class="p-lv-row">
          <span class="p-lv">Lv.{{ level }}</span>
          <span class="p-xp">{{ store.player.xp }} XP</span>
        </div>
        <div class="p-bar">
          <div class="p-fill" :style="{ width: xpProgress + '%' }">
            <span class="p-shine"></span>
          </div>
        </div>
      </div>
      <div class="p-stats">
        <span class="ps">⭐ {{ store.totalStars }} 星</span>
        <span class="ps">🏅 {{ store.player.badges.length }} / {{ BADGE_DEFS.length }} 徽章</span>
        <span class="ps ps-soft">💾 进度存在本机</span>
      </div>
    </section>

    <!-- 已上线模块 -->
    <section class="section">
      <h2>🛫 已上线模块</h2>
      <div class="module-grid">
        <RouterLink
          v-for="m in liveModules"
          :key="m.id"
          class="module card live"
          :to="m.entryPath"
        >
          <span class="m-icon">{{ m.icon }}</span>
          <div class="m-body">
            <span class="m-name">{{ m.name }}</span>
            <span class="m-tag">{{ m.tagline }}</span>
            <span class="m-meta">{{ m.grade }} · {{ m.tags.join(' / ') }}</span>
          </div>
          <span class="m-enter">进入 →</span>
        </RouterLink>
      </div>
    </section>

    <!-- 路线图：小初高 -->
    <section class="section">
      <h2>🗺️ 建设中 &amp; 规划（小初高全覆盖）</h2>
      <div class="module-grid">
        <div v-for="m in PLANNED_MODULES" :key="m.id" class="module card planned">
          <span class="m-icon">{{ m.icon }}</span>
          <div class="m-body">
            <span class="m-name">{{ m.name }}</span>
            <span class="m-tag">{{ m.tagline }}</span>
            <span class="m-meta">{{ m.grade }} · 敬请期待</span>
          </div>
          <span class="m-lock">🔒</span>
        </div>
      </div>
    </section>

    <footer class="footer">
      <p>
        灵感与方法来自
        <a href="https://github.com/HKUDS/Game-Anything" target="_blank" rel="noopener">HKUDS/Game-Anything</a>
        （Learn → Play → Reflect → Improve 学习闭环 · Native/Guided 双模式）
      </p>
      <p>所有学习数据仅保存在你的浏览器本地，不上传任何服务器。</p>
    </footer>
  </div>
</template>

<style scoped>
.home {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-top: 20px;
}

/* ---- 太空装饰 ---- */
.decor {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.d {
  position: absolute;
  opacity: 0.5;
  animation: bob 6s ease-in-out infinite;
}

.d1 { font-size: 48px; left: 4%; top: 6%; animation-duration: 7s; }
.d2 { font-size: 24px; right: 6%; top: 12%; animation-duration: 4.2s; }
.d3 { font-size: 18px; left: 10%; top: 52%; animation-duration: 3.4s; }
.d4 { font-size: 34px; right: 4%; top: 58%; animation-duration: 8s; }
.d5 { font-size: 40px; left: 5%; bottom: 16%; animation-duration: 9s; opacity: 0.35; }
.d6 { font-size: 20px; right: 12%; bottom: 22%; animation-duration: 5.2s; }

.home > * {
  position: relative;
  z-index: 1;
}

/* ---- 英雄区 ---- */
.hero {
  position: relative;
  overflow: hidden;
  text-align: center;
  padding: 36px 16px 30px;
  border-radius: 28px;
  background:
    radial-gradient(600px 240px at 85% -20%, #ffe3b388 0%, transparent 60%),
    radial-gradient(500px 220px at 10% 110%, #ffd9e077 0%, transparent 60%),
    linear-gradient(180deg, #ffffff 0%, #f4f9ff 100%);
}

.hero-decor {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.hero-decor span {
  position: absolute;
  font-size: 18px;
  animation: twinkle 2.6s ease-in-out infinite;
}

.hero-decor span:nth-child(1) { left: 10%; top: 22%; }
.hero-decor span:nth-child(2) { right: 14%; top: 30%; animation-delay: 0.6s; }
.hero-decor span:nth-child(3) { left: 20%; top: 70%; animation-delay: 1.2s; }
.hero-decor span:nth-child(4) { right: 8%; top: 66%; animation-delay: 1.8s; }

/* 火箭 + 公转环 */
.planet {
  position: relative;
  width: 120px;
  height: 120px;
  margin: 0 auto 6px;
}

.planet-core {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 62px;
  animation: bob 3.6s ease-in-out infinite;
  filter: drop-shadow(0 8px 14px rgba(53, 96, 230, 0.3));
}

.planet-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 118px;
  height: 118px;
  transform: translate(-50%, -50%) rotate(-16deg) scaleY(0.32);
  border: 3px solid #bcd2ff;
  border-radius: 50%;
  opacity: 0.8;
}

.hero h1 {
  font-size: 36px;
  letter-spacing: 3px;
  margin: 10px 0 2px;
  background: linear-gradient(120deg, #3560e6 20%, #7c3fd6 60%, #e6701e 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.slogan {
  color: var(--brand-deep);
  font-weight: 800;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  font-size: 13px;
}

.intro {
  max-width: 620px;
  margin: 12px auto 0;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.8;
}

/* ---- 玩家条 ---- */
.player {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  padding: 16px 22px;
  border-radius: 22px;
}

.p-avi {
  width: 52px;
  height: 52px;
  flex: none;
  border-radius: 18px;
  display: grid;
  place-items: center;
  font-size: 28px;
  background: linear-gradient(135deg, #e3edff, #ffd9e0);
  border: 2px solid #fff;
  box-shadow: 0 4px 10px rgba(90, 120, 190, 0.18);
}

.p-level {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 200px;
}

.p-lv-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.p-lv {
  font-weight: 800;
  font-size: 18px;
  color: var(--brand-deep);
}

.p-xp {
  font-size: 12px;
  color: var(--ink-soft);
  font-weight: 600;
}

.p-bar {
  height: 14px;
  background: var(--brand-soft);
  border-radius: 99px;
  overflow: hidden;
  box-shadow: inset 0 2px 4px rgba(80, 110, 170, 0.15);
}

.p-fill {
  position: relative;
  height: 100%;
  background: linear-gradient(90deg, #57b6ff, #4f7cff 55%, #ffb703);
  border-radius: 99px;
  transition: width 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
  overflow: hidden;
}

.p-shine {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.7) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: shine-sweep 2.4s ease-in-out infinite;
}

.p-stats {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.ps {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
  background: #f3f7ff;
  border: 1px solid var(--line);
  border-radius: 99px;
  padding: 6px 14px;
}

.ps-soft {
  color: var(--ink-soft);
  background: #fff;
}

/* ---- 模块卡 ---- */
.section h2 {
  font-size: 19px;
  margin-bottom: 12px;
}

.module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 14px;
}

.module {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  text-decoration: none;
  color: inherit;
  border: 2px solid var(--line);
  border-radius: 22px;
  transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s;
}

.module.live {
  cursor: pointer;
  background: linear-gradient(180deg, #ffffff, #f7faff);
}

.module.live:hover {
  transform: translateY(-5px);
  border-color: var(--brand);
  box-shadow: 0 14px 28px rgba(60, 100, 190, 0.2);
}

.module.planned {
  opacity: 0.72;
}

.m-icon {
  width: 58px;
  height: 58px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 32px;
  border-radius: 18px;
  background: linear-gradient(135deg, #fff3df, #ffe0ea);
  border: 2px solid #fff;
  box-shadow: 0 4px 10px rgba(90, 120, 190, 0.15);
}

.module.live:hover .m-icon {
  animation: twinkle 1s ease-in-out infinite;
}

.m-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.m-name {
  font-weight: 800;
  font-size: 17px;
}

.m-tag {
  font-size: 12.5px;
  color: var(--ink-soft);
}

.m-meta {
  font-size: 11px;
  color: #9aa7c0;
}

.m-enter {
  flex: none;
  font-size: 13px;
  color: #fff;
  font-weight: 800;
  background: linear-gradient(135deg, #6d98ff, #3560e6);
  border-radius: 99px;
  padding: 7px 15px;
  box-shadow: 0 4px 0 var(--brand-deep), 0 6px 12px rgba(53, 96, 230, 0.3);
  transition: filter 0.15s;
}

.module.live:hover .m-enter {
  filter: brightness(1.1);
}

.m-lock {
  flex: none;
  font-size: 20px;
  opacity: 0.55;
}

/* ---- 页脚 ---- */
.footer {
  text-align: center;
  color: #9aa7c0;
  font-size: 12px;
  line-height: 1.8;
  margin-top: 12px;
}

.footer a {
  color: var(--brand-deep);
}

/* 当前用户行 */
.user-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 1080px;
  margin: 0 auto 10px;
  padding: 0 20px;
}

.u-chip {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 13px;
  font-weight: 800;
}

.u-logout {
  padding: 6px 14px;
  border: 2px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}

.u-logout:hover {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
