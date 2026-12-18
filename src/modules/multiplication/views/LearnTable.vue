<script setup lang="ts">
/**
 * 乘法口诀 · 学一学（LearnTable）
 *
 * 对应五步循环的 Learn：先认识再练习。
 *  - 81 格全表点读（看 + 听双通道记忆）
 *  - 五盏"规律探照灯"：乘 1 / 5 的尾巴 / 9 的阶梯 / 对角线平方 / 交换律
 *  - 交换律模式直观解释"为什么 45 句就够"
 */
import { computed, ref } from 'vue'
import { factByKey, rhymeOf } from '../data'
import { speak, isSpeakEnabled, setSpeakEnabled } from '@/core/speak'

type Mode = 'none' | 'ones' | 'fives' | 'nines' | 'diag' | 'swap'

const TIPS: Record<Exclude<Mode, 'none'>, { icon: string; label: string; desc: string }> = {
  ones: { icon: '1️⃣', label: '乘 1 探照灯', desc: '任何数乘 1，还是它自己——第一行第一列直接秒懂。' },
  fives: { icon: '✋', label: '5 的尾巴', desc: '5 的倍数，结尾不是 0 就是 5，看个位就能判断对错。' },
  nines: { icon: '🪜', label: '9 的阶梯', desc: '9 的倍数：十位逐个 +1，个位逐个 -1（9、18、27、36…），还会跳格。' },
  diag: { icon: '📐', label: '对角线平方', desc: '对角线是一个数自己乘自己：1、4、9、16、25、36、49、64、81。' },
  swap: { icon: '🔄', label: '只记一半', desc: '交换律：3×7 和 7×3 是同一句口诀。点亮的一半（45 句）背完，全表就会了。' },
}

const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9]

const mode = ref<Mode>('none')
const focusedKey = ref('')
/** 点击方向 "行,列"（同一句口诀在表上有两格，需区分焦点格与交换兄弟格） */
const focusedDir = ref('')
const voice = ref(isSpeakEnabled())

const focusedFact = computed(() => factByKey(focusedKey.value))

function keyOf(a: number, b: number): string {
  return `${Math.min(a, b)}x${Math.max(a, b)}`
}

function isLit(a: number, b: number): boolean {
  switch (mode.value) {
    case 'ones':
      return a === 1 || b === 1
    case 'fives':
      return a === 5 || b === 5
    case 'nines':
      return a === 9 || b === 9
    case 'diag':
      return a === b
    case 'swap':
      return a <= b
    default:
      return false
  }
}

/** 交换律兄弟格：如焦点 3×7，则 7×3 那格高亮 */
function isSwapTwin(a: number, b: number): boolean {
  return focusedDir.value !== '' && focusedDir.value === `${b},${a}`
}

function isFocused(a: number, b: number): boolean {
  return focusedDir.value === `${a},${b}`
}

function focusCell(a: number, b: number): void {
  focusedKey.value = keyOf(a, b)
  focusedDir.value = `${a},${b}`
  speak(rhymeOf(a, b))
}

function toggleMode(m: Mode): void {
  mode.value = mode.value === m ? 'none' : m
}

function toggleVoice(): void {
  voice.value = !voice.value
  setSpeakEnabled(voice.value)
}

function rowHeadLit(n: number): boolean {
  const f = focusedFact.value
  return !!f && (n === f.a || n === f.b)
}
</script>

<template>
  <div class="learn">
    <!-- 太空飘浮装饰 -->
    <div class="decor" aria-hidden="true">
      <span class="d d1">🪐</span>
      <span class="d d2">⭐</span>
      <span class="d d3">✨</span>
      <span class="d d4">☁️</span>
    </div>

    <header class="topbar">
      <RouterLink to="/mult" class="back">← 乘法星球</RouterLink>
      <h1>📖 学一学 · 九九乘法表</h1>
      <button class="voice" :title="voice ? '关闭朗读' : '开启朗读'" @click="toggleVoice">
        {{ voice ? '🔊 点读开' : '🔇 点读关' }}
      </button>
    </header>

    <p class="lead">点任意格子，听口诀；再点亮一盏「规律探照灯」，看看口诀里藏着的秘密。</p>

    <!-- 规律探照灯 -->
    <div class="mode-bar">
      <button
        v-for="(t, m) in TIPS"
        :key="m"
        class="mode-btn"
        :class="['mb-' + m, { active: mode === m }]"
        @click="toggleMode(m)"
      >
        <span class="mb-icon">{{ t.icon }}</span>{{ t.label }}
      </button>
    </div>
    <transition name="drop">
      <p v-if="mode !== 'none'" class="mode-desc">
        <span class="md-icon">{{ TIPS[mode as Exclude<Mode, 'none'>].icon }}</span>
        {{ TIPS[mode as Exclude<Mode, 'none'>].desc }}
      </p>
    </transition>

    <div class="layout">
      <!-- 81 格口诀表 -->
      <div class="grid card">
        <table>
          <thead>
            <tr>
              <th class="corner">×</th>
              <th v-for="n in numbers" :key="n" :class="{ hl: rowHeadLit(n) }">{{ n }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in numbers" :key="r">
              <th :class="{ hl: rowHeadLit(r) }">{{ r }}</th>
              <td
                v-for="c in numbers"
                :key="c"
                :class="{
                  lit: mode !== 'none' && isLit(r, c),
                  dim: mode === 'swap' && r > c,
                  focused: isFocused(r, c),
                  twin: isSwapTwin(r, c) && !isFocused(r, c),
                }"
                @click="focusCell(r, c)"
              >
                {{ r * c }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 点读面板 -->
      <aside>
        <div v-if="focusedFact" class="focus-panel card">
          <p class="fr">「{{ focusedFact.rhyme }}」</p>
          <p class="fexp">
            {{ focusedFact.a }} × {{ focusedFact.b }} = {{ focusedFact.product }}
            <span class="sep">|</span>
            {{ focusedFact.b }} × {{ focusedFact.a }} = {{ focusedFact.product }}
          </p>
          <p class="fnote">互为「交换律兄弟」，记一句顶两句。</p>
          <button class="btn" @click="speak(focusedFact.rhyme)">🔊 再听一遍</button>
        </div>
        <div v-else class="focus-panel card empty">
          <span class="robot">🤖</span>
          <p class="rob-say">点一个格子，我读口诀给你听～</p>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.learn {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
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

.d1 { font-size: 46px; right: 4%; top: 8%; animation-duration: 7s; }
.d2 { font-size: 24px; left: 3%; top: 40%; animation-duration: 4.2s; }
.d3 { font-size: 18px; right: 12%; bottom: 12%; animation-duration: 3.4s; }
.d4 { font-size: 40px; right: 30%; top: 4%; animation-duration: 9s; opacity: 0.35; }

/* ---- 顶栏 ---- */
.topbar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 14px;
}

h1 {
  font-size: 22px;
  flex: 1;
}

.back,
.voice {
  text-decoration: none;
  border: 1px solid var(--line);
  background: #ffffffd9;
  border-radius: 14px;
  padding: 9px 13px;
  font-size: 14px;
  cursor: pointer;
  box-shadow: var(--shadow);
  color: var(--ink);
  font-weight: 600;
  transition: transform 0.1s;
}

.back:hover,
.voice:hover {
  transform: translateY(-2px);
}

.lead {
  position: relative;
  z-index: 1;
  color: var(--ink-soft);
  font-size: 14px;
}

/* ---- 规律探照灯 ---- */
.mode-bar {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 2px solid var(--line);
  background: #ffffffe6;
  color: var(--ink);
  border-radius: 99px;
  padding: 8px 16px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
  transition: all 0.18s;
  box-shadow: 0 3px 8px rgba(90, 120, 190, 0.08);
}

.mode-btn:hover {
  transform: translateY(-2px);
}

.mb-icon {
  font-size: 16px;
}

/* 每盏灯专属色（未点亮也有一丝色相区分） */
.mb-ones { border-color: #c9e2ff; color: #3560e6; background: #f6faff; }
.mb-fives { border-color: #ffd9a3; color: #c77800; background: #fffaf1; }
.mb-nines { border-color: #a9e3bd; color: #1e8e4e; background: #f4fcf7; }
.mb-diag { border-color: #d8c2ff; color: #7c3fd6; background: #fbf8ff; }
.mb-swap { border-color: #ffb3c8; color: #d6336c; background: #fff7fa; }

.mode-btn.active {
  color: #fff;
  border-color: transparent;
  transform: translateY(-2px);
}

.mb-ones.active { background: linear-gradient(135deg, #6d98ff, #3560e6); box-shadow: 0 6px 16px rgba(53, 96, 230, 0.4); }
.mb-fives.active { background: linear-gradient(135deg, #ffd166, #f4a300); box-shadow: 0 6px 16px rgba(244, 163, 0, 0.4); }
.mb-nines.active { background: linear-gradient(135deg, #6fdc9c, #21a05f); box-shadow: 0 6px 16px rgba(33, 160, 95, 0.4); }
.mb-diag.active { background: linear-gradient(135deg, #c39bff, #8b45f7); box-shadow: 0 6px 16px rgba(139, 69, 247, 0.4); }
.mb-swap.active { background: linear-gradient(135deg, #ff8fab, #e63370); box-shadow: 0 6px 16px rgba(230, 51, 112, 0.4); }

.drop-enter-active {
  transition: all 0.25s ease;
}

.drop-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}

.mode-desc {
  position: relative;
  z-index: 1;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  background: #ffffffee;
  border: 1px solid var(--line);
  border-left: 5px solid var(--gold);
  padding: 10px 14px;
  border-radius: 0 12px 12px 0;
  box-shadow: var(--shadow);
  display: flex;
  align-items: center;
  gap: 8px;
}

.md-icon {
  font-size: 17px;
}

/* ---- 布局 ---- */
.layout {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(220px, 1fr);
  gap: 16px;
  align-items: start;
}

@media (max-width: 720px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

.grid {
  padding: 16px;
  overflow-x: auto;
}

/* ---- 81 格表（圆角糖果格） ---- */
table {
  border-collapse: separate;
  border-spacing: 4px;
  width: 100%;
}

th,
td {
  text-align: center;
  width: 10.5%;
  aspect-ratio: 1;
  border: none;
}

th {
  background: linear-gradient(180deg, #eaf1ff, #d9e7ff);
  color: var(--brand-deep);
  font-size: 15px;
  border-radius: 9px;
  padding: 6px 0;
  font-weight: 800;
}

th.corner {
  background: transparent;
  color: var(--ink-soft);
}

th.hl {
  background: linear-gradient(180deg, #ffd166, #f4a300);
  color: #fff;
}

td {
  padding: 6px 0;
  font-size: 14px;
  cursor: pointer;
  transition: transform 0.12s, box-shadow 0.15s, background 0.15s, color 0.15s;
  user-select: none;
  background: #f3f7ff;
  border-radius: 9px;
  font-weight: 600;
}

td:hover {
  background: #dcecff;
  transform: translateY(-2px) scale(1.04);
  box-shadow: 0 4px 10px rgba(70, 110, 200, 0.18);
}

td.lit {
  background: linear-gradient(180deg, #ffe9b8, #ffd166);
  font-weight: 800;
  color: #9a6b00;
  box-shadow: 0 0 0 2px #ffe9b8, 0 0 14px rgba(255, 183, 3, 0.55);
}

td.dim {
  opacity: 0.16;
  box-shadow: none;
  pointer-events: none;
}

td.focused {
  background: linear-gradient(180deg, #6d98ff, #3560e6);
  color: #fff;
  font-weight: 800;
  transform: scale(1.1);
  box-shadow: 0 0 0 3px #fff, 0 6px 14px rgba(53, 96, 230, 0.45);
  z-index: 2;
}

td.twin {
  background: linear-gradient(180deg, #a9f0c6, #6fdc9c);
  color: #107a45;
  font-weight: 800;
  transform: scale(1.06);
  box-shadow: 0 4px 10px rgba(33, 160, 95, 0.3);
}

/* ---- 点读面板 ---- */
.focus-panel {
  position: relative;
  padding: 26px 18px 22px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  overflow: hidden;
}

.focus-panel::before {
  content: '✦ ✧ ✦';
  position: absolute;
  top: 8px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 11px;
  letter-spacing: 18px;
  color: var(--gold);
  opacity: 0.7;
}

.focus-panel { background: linear-gradient(180deg, #ffffff, #f7faff); }

.focus-panel.empty {
  min-height: 210px;
  justify-content: center;
  gap: 8px;
}

.robot {
  font-size: 56px;
  animation: bob 3.2s ease-in-out infinite;
}

.rob-say {
  color: var(--ink-soft);
  font-size: 14px;
  font-weight: 600;
}

.fr {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 4px;
  color: var(--brand-deep);
  animation: pop-in 0.25s ease;
  margin-top: 6px;
}

.fexp {
  font-size: 15px;
  color: var(--ink);
  font-weight: 600;
  background: var(--brand-soft);
  border-radius: 12px;
  padding: 8px 12px;
}

.sep {
  color: #b3c6e8;
  margin: 0 8px;
}

.fnote {
  font-size: 12px;
  color: var(--ink-soft);
}
</style>
