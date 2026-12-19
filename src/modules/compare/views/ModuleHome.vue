<script setup lang="ts">
/**
 * 比大小 · 模块主厅
 *
 * 上半场：12 关基础特训（引导模式）
 * 下半场：自由模式（比较魔塔 / 快问快答 / 错题舱）+ 徽章档案
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useProgressStore } from '@/core/stores/progress'
import { BADGE_DEFS, starText, xpForLevel, levelFromXp } from '@/core/gamification'
import { MODULE_ID, STAGES } from '../index'
import { MAZE_FLOORS, mazeFloorMeta } from '../maze'
import { isSpeakEnabled, setSpeakEnabled } from '@/core/speak'

const router = useRouter()
const store = useProgressStore()

const stageIds = STAGES.map((s) => s.id)
const m = computed(() => store.module(MODULE_ID))
const wrongSummary = computed(() => store.wrongBookSummary(MODULE_ID))
const earnedStars = computed(() =>
  STAGES.reduce((sum, s) => sum + (m.value.stageResults[s.id]?.stars ?? 0), 0),
)
const clearedCount = computed(() => STAGES.filter((s) => (m.value.stageResults[s.id]?.stars ?? 0) > 0).length)
const quickFireBest = computed(() => m.value.stageResults['quick-fire']?.stars ?? 0)
const accuracy = computed(() =>
  m.value.stats.answered > 0 ? Math.round((m.value.stats.correct / m.value.stats.answered) * 100) : 0,
)

/** 下一个待挑战的基础关（横幅主按钮用） */
const nextStage = computed(
  () => STAGES.find((s) => (m.value.stageResults[s.id]?.stars ?? 0) === 0) ?? STAGES[STAGES.length - 1],
)

/** 魔塔进度（自由模式入口卡展示用） */
const towerCleared = computed(
  () => MAZE_FLOORS.filter((f) => (m.value.stageResults[`tower-${f.no}`]?.stars ?? 0) > 0).length,
)
const nextTowerFloor = computed(() => MAZE_FLOORS.find((f) => (m.value.stageResults[`tower-${f.no}`]?.stars ?? 0) === 0))
const towerTotal = MAZE_FLOORS.length
const towerEntryDesc = computed(() =>
  nextTowerFloor.value
    ? `${towerTotal} 层闯关 · 已破 ${towerCleared.value}/${towerTotal} 层 · 下一层：第 ${nextTowerFloor.value.no} 层 ${mazeFloorMeta(nextTowerFloor.value.no).name}`
    : `${towerTotal} 层闯关 · 全部通关，回塔顶刷新纪录`,
)

const voice = { value: isSpeakEnabled() }
function toggleVoice(): void {
  voice.value = !voice.value
  setSpeakEnabled(voice.value)
}

function starsOf(id: string): string {
  return starText(m.value.stageResults[id]?.stars ?? 0)
}

function enter(stageId: string): void {
  if (store.isStageUnlocked(MODULE_ID, stageIds, stageId)) {
    router.push(`/compare/play/${stageId}`)
  }
}

function resetProgress(): void {
  if (confirm('确定清空「比大小」的过关记录、魔塔进度和错题舱吗？（星球等级与徽章保留）')) {
    store.clearModule(MODULE_ID)
  }
}
</script>

<template>
  <div class="module-home">
    <div class="decor" aria-hidden="true">
      <span class="d d1">⚖️</span>
      <span class="d d2">⭐</span>
      <span class="d d3">🏰</span>
      <span class="d d4">✨</span>
    </div>

    <header class="topbar">
      <RouterLink to="/" class="back">← 星球大厅</RouterLink>
      <span class="module-badge">⚖️ 比大小</span>
      <span class="spacer"></span>
      <button class="tool" :title="voice.value ? '关闭朗读' : '开启朗读'" @click="toggleVoice">
        {{ voice.value ? '🔊' : '🔇' }}
      </button>
      <button class="tool danger" title="重置本模块进度" @click="resetProgress">♻️</button>
    </header>

    <!-- 横幅 -->
    <section class="banner card">
      <div class="banner-stars" aria-hidden="true">
        <span>⭐</span><span>✨</span><span>💫</span><span>⚖️</span><span>🌟</span>
      </div>
      <div class="banner-main">
        <div class="bm-head">
          <span class="bm-icon">🏰</span>
          <div>
            <h1>比较魔塔 &amp; 基础特训</h1>
            <p>算清楚，比明白——只有严格大于，才能破门前进</p>
          </div>
        </div>
        <div class="banner-actions">
          <button class="btn gold" @click="enter(nextStage.id)">
            ▶ 继续基础特训：第 {{ nextStage.no }} 关 {{ nextStage.name }}
          </button>
        </div>
      </div>
      <div class="banner-stats">
        <div class="bs">
          <span class="bs-icon">🏰</span>
          <span class="bs-num">{{ towerCleared }}<i>/{{ towerTotal }} 层</i></span>
          <span class="bs-label">魔塔进度</span>
        </div>
        <div class="bs">
          <span class="bs-icon">🧭</span>
          <span class="bs-num">{{ clearedCount }}<i>/12</i></span>
          <span class="bs-label">基础关卡</span>
        </div>
        <div class="bs">
          <span class="bs-icon">⭐</span>
          <span class="bs-num">{{ earnedStars }}</span>
          <span class="bs-label">已得星星</span>
        </div>
        <div class="bs">
          <span class="bs-icon">🎖️</span>
          <span class="bs-num">Lv.{{ levelFromXp(store.player.xp) }}</span>
          <span class="bs-label">星球等级</span>
        </div>
      </div>
    </section>

    <!-- 基础特训 -->
    <section class="section">
      <h2>🧭 基础特训 · 12 关</h2>
      <p class="sec-note">单数 → 加减 → 乘除 → 混合，逐关解锁；全对可得 3 星</p>
      <div class="stage-grid">
        <button
          v-for="s in STAGES"
          :key="s.id"
          class="stage card"
          :class="{
            locked: !store.isStageUnlocked(MODULE_ID, stageIds, s.id),
            boss: s.kind === 'boss',
            cleared: (m.stageResults[s.id]?.stars ?? 0) > 0,
            unstarted: store.isStageUnlocked(MODULE_ID, stageIds, s.id) && (m.stageResults[s.id]?.stars ?? 0) === 0,
          }"
          @click="enter(s.id)"
        >
          <span class="s-lock" v-if="!store.isStageUnlocked(MODULE_ID, stageIds, s.id)">🔒</span>
          <span class="s-check" v-if="(m.stageResults[s.id]?.stars ?? 0) > 0">✓</span>
          <span class="s-no">{{ s.kind === 'boss' ? '👑' : String(s.no).padStart(2, '0') }}</span>
          <span class="s-name">{{ s.name }}</span>
          <span class="s-stars">{{ store.isStageUnlocked(MODULE_ID, stageIds, s.id) ? starsOf(s.id) : '' }}</span>
          <span class="s-tip">{{ store.isStageUnlocked(MODULE_ID, stageIds, s.id) ? s.tip : '拿下前一关解锁' }}</span>
        </button>
      </div>
    </section>

    <!-- 自由模式 -->
    <section class="section">
      <h2>🪐 自由模式</h2>
      <div class="free-grid">
        <button class="free card tower-entry" @click="router.push('/compare/tower')">
          <span class="f-icon fi-red">🏰</span>
          <span class="f-name">比较魔塔</span>
          <span class="f-desc">{{ towerEntryDesc }}</span>
        </button>
        <button class="free card" @click="router.push('/compare/play/quick-fire')">
          <span class="f-icon fi-purple">⚡</span>
          <span class="f-name">快问快答</span>
          <span class="f-desc">60 秒全招式混战 · 历史最高 {{ quickFireBest }} 星</span>
        </button>
        <button class="free card" :class="{ 'has-due': wrongSummary.due > 0 }" @click="router.push('/compare/review')">
          <span class="f-icon" :class="wrongSummary.due > 0 ? 'fi-red' : 'fi-green'">🧹</span>
          <span class="f-name">错题舱</span>
          <span class="f-desc" v-if="wrongSummary.due > 0">🔴 {{ wrongSummary.due }} 道到期待复习</span>
          <span class="f-desc" v-else>
            {{ wrongSummary.total > 0 ? `已毕业 ${wrongSummary.graduated} / 在册 ${wrongSummary.total} 道` : '暂无错题，保持住！' }}
          </span>
        </button>
        <button class="free card" @click="router.push('/mult')">
          <span class="f-icon fi-orange">✖️</span>
          <span class="f-name">去乘法口诀练习</span>
          <span class="f-desc">口诀熟了，算式更好算</span>
        </button>
      </div>
    </section>

    <!-- 徽章 + 档案 -->
    <section class="section">
      <h2>🏅 徽章墙 &amp; 学习档案</h2>
      <div class="badge-grid">
        <div
          v-for="b in BADGE_DEFS"
          :key="b.id"
          class="badge card"
          :class="{ earned: store.player.badges.includes(b.id) }"
        >
          <span class="b-icon">{{ b.icon }}</span>
          <span class="b-name">{{ b.name }}</span>
          <span class="b-desc">{{ b.desc }}</span>
        </div>
      </div>
      <div class="stat-bar card">
        <span>累计答题 <b>{{ m.stats.answered }}</b> 题</span>
        <span>正确率 <b>{{ accuracy }}%</b></span>
        <span>最高连击 <b>{{ m.stats.bestCombo }}</b></span>
        <span>星球经验 <b>{{ store.player.xp }}</b> XP（下一级 {{ xpForLevel(levelFromXp(store.player.xp) + 1) }}）</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.module-home {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.decor {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.d {
  position: absolute;
  opacity: 0.45;
  animation: bob 6s ease-in-out infinite;
}

.d1 { font-size: 42px; right: 4%; top: 4%; animation-duration: 7s; }
.d2 { font-size: 22px; left: 3%; top: 30%; animation-duration: 4.4s; }
.d3 { font-size: 40px; right: 6%; top: 56%; animation-duration: 8.5s; opacity: 0.32; }
.d4 { font-size: 18px; left: 8%; bottom: 10%; animation-duration: 3.8s; }

.module-home > * {
  position: relative;
  z-index: 1;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.back {
  text-decoration: none;
  background: #ffffffd9;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 9px 13px;
  font-size: 14px;
  box-shadow: var(--shadow);
  color: var(--ink);
  font-weight: 600;
}

.module-badge {
  font-weight: 800;
  font-size: 17px;
}

.spacer {
  flex: 1;
}

.tool {
  border: 1px solid var(--line);
  background: #ffffffd9;
  border-radius: 14px;
  padding: 9px 11px;
  cursor: pointer;
  box-shadow: var(--shadow);
  font-size: 15px;
}

.tool.danger:hover {
  background: var(--bad-soft);
}

/* 横幅 */
.banner {
  position: relative;
  overflow: hidden;
  display: flex;
  gap: 22px;
  padding: 26px 28px;
  border-radius: 26px;
  background:
    radial-gradient(480px 200px at 95% -30%, #ffdc9d99 0%, transparent 62%),
    radial-gradient(420px 180px at -8% 120%, #d8c2ff77 0%, transparent 60%),
    linear-gradient(135deg, #ffffff 35%, #f7f3ff 70%, #fff2e0 100%);
}

.banner-stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.banner-stars span {
  position: absolute;
  font-size: 15px;
  animation: twinkle 2.8s ease-in-out infinite;
}

.banner-stars span:nth-child(1) { left: 44%; top: 18%; }
.banner-stars span:nth-child(2) { right: 30%; top: 70%; animation-delay: 0.5s; }
.banner-stars span:nth-child(3) { left: 36%; bottom: 16%; animation-delay: 1s; }
.banner-stars span:nth-child(4) { right: 10%; top: 12%; animation-delay: 1.5s; }
.banner-stars span:nth-child(5) { left: 58%; top: 42%; animation-delay: 2s; }

.banner-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bm-head {
  display: flex;
  align-items: center;
  gap: 16px;
}

.bm-icon {
  font-size: 52px;
  animation: bob 3.6s ease-in-out infinite;
  filter: drop-shadow(0 6px 10px rgba(124, 58, 237, 0.25));
}

.banner-main h1 {
  font-size: 26px;
  background: linear-gradient(120deg, #7c3aed, #3560e6);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.banner-main p {
  color: var(--ink-soft);
  font-size: 14px;
}

.banner-stats {
  display: flex;
  gap: 10px;
  align-items: stretch;
  flex-wrap: wrap;
}

.bs {
  position: relative;
  background: #ffffffe0;
  border-radius: 18px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 1px solid #ffffff;
  box-shadow: 0 6px 14px rgba(90, 120, 190, 0.14);
}

.bs-icon {
  font-size: 18px;
}

.bs-num {
  font-size: 20px;
  font-weight: 800;
  color: #7c3aed;
}

.bs-num i {
  font-style: normal;
  font-size: 12px;
  color: #9aa7c0;
}

.bs-label {
  font-size: 11px;
  color: var(--ink-soft);
}

/* 分区 */
.section h2 {
  font-size: 19px;
  margin-bottom: 4px;
}

.sec-note {
  font-size: 13px;
  color: var(--ink-soft);
  margin-bottom: 14px;
  line-height: 1.7;
}

.sec-note b {
  color: #7c3aed;
}

@keyframes invite {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(124, 58, 237, 0);
  }
  50% {
    box-shadow: 0 0 0 6px rgba(124, 58, 237, 0.16);
  }
}

/* 基础关卡 */
.stage-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
  gap: 14px;
}

.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: flex-start;
  padding: 16px;
  border: 2px solid var(--line);
  border-radius: 20px;
  cursor: pointer;
  transition: transform 0.14s, border-color 0.15s, box-shadow 0.15s;
  text-align: left;
  overflow: hidden;
  background: linear-gradient(180deg, #ffffff, #fbf9ff);
}

.stage:not(.locked):hover {
  transform: translateY(-4px);
  border-color: #7c3aed;
  box-shadow: 0 12px 24px rgba(124, 58, 237, 0.18);
}

.stage.unstarted {
  border-color: #7c3aed;
  animation: invite 1.6s ease-in-out infinite;
}

.stage.boss {
  background: linear-gradient(140deg, #fffdf6, #ffe9bd);
  border-color: var(--gold);
}

.stage.boss:not(.locked):hover {
  border-color: #f4a300;
  box-shadow: 0 12px 24px rgba(244, 163, 0, 0.22);
}

.stage.cleared {
  border-color: #a9e3bd;
}

.stage.locked {
  opacity: 0.55;
  cursor: not-allowed;
  filter: grayscale(0.55);
}

.s-lock {
  position: absolute;
  right: 12px;
  top: 12px;
  font-size: 17px;
}

.s-no {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 13px;
  font-size: 17px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #c39bff, #7c3aed);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.15), 0 4px 8px rgba(124, 58, 237, 0.25);
}

.stage.boss .s-no {
  background: linear-gradient(135deg, #ffd166, #f4a300);
}

.s-name {
  font-weight: 800;
  font-size: 15px;
}

.s-stars {
  font-size: 16px;
  color: var(--gold);
  letter-spacing: 2px;
  min-height: 20px;
  text-shadow: 0 1px 0 #fff;
}

.s-tip {
  font-size: 11px;
  color: var(--ink-soft);
  line-height: 1.45;
}

.s-check {
  position: absolute;
  right: 12px;
  top: 12px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7ee2a8, #2ec27e);
  color: #fff;
  font-size: 13px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 8px rgba(46, 194, 126, 0.4);
}

/* 自由模式 */
.free-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 14px;
}

.free {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border: 2px solid var(--line);
  border-radius: 20px;
  cursor: pointer;
  transition: transform 0.14s, border-color 0.15s, box-shadow 0.15s;
  text-align: left;
  background: linear-gradient(180deg, #ffffff, #fbf9ff);
}

.free:hover {
  transform: translateY(-4px);
  border-color: #7c3aed;
  box-shadow: 0 12px 24px rgba(124, 58, 237, 0.18);
}

.free.has-due {
  border-color: #ffb3b3;
  background: linear-gradient(180deg, #fffafa, #fff2f2);
}

.free.has-due:hover {
  border-color: var(--bad);
}

.f-icon {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  font-size: 27px;
  border-radius: 16px;
  border: 2px solid #fff;
}

.fi-purple { background: linear-gradient(135deg, #efe2ff, #d8c2ff); }
.fi-orange { background: linear-gradient(135deg, #fff0d6, #ffdda3); }
.fi-green { background: linear-gradient(135deg, #dff6e7, #a9e3bd); }
.fi-red { background: linear-gradient(135deg, #ffe0e0, #ffb3b3); }

/* 魔塔入口：招牌玩法，加暖金强调 */
.free.tower-entry {
  background: linear-gradient(140deg, #fffdf6, #ffe9bd);
  border-color: var(--gold);
}

.free.tower-entry:hover {
  border-color: #f4a300;
  box-shadow: 0 12px 24px rgba(244, 163, 0, 0.24);
}

.free.tower-entry .f-name {
  color: #b47200;
}

.free:hover .f-icon {
  animation: twinkle 1s ease-in-out infinite;
}

.f-name {
  font-weight: 800;
  font-size: 16px;
}

.f-desc {
  font-size: 12px;
  color: var(--ink-soft);
  line-height: 1.5;
}

/* 徽章 */
.badge-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 10px;
  text-align: center;
  opacity: 0.4;
  filter: grayscale(0.8);
  border-radius: 18px;
}

.badge.earned {
  opacity: 1;
  filter: none;
  border-color: var(--gold);
  background: linear-gradient(140deg, #fff, #fff6df);
  box-shadow: 0 6px 16px rgba(255, 183, 3, 0.22);
}

.b-icon {
  font-size: 30px;
}

.badge.earned .b-icon {
  animation: twinkle 2.4s ease-in-out infinite;
}

.b-name {
  font-weight: 800;
  font-size: 14px;
}

.b-desc {
  font-size: 11px;
  color: var(--ink-soft);
}

/* 统计 */
.stat-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 16px 20px;
  font-size: 14px;
  color: var(--ink-soft);
  border-radius: 18px;
}

.stat-bar b {
  color: var(--ink);
  font-size: 16px;
}
</style>
