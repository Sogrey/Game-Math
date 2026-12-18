<script setup lang="ts">
/**
 * 加减速算岛 · 学一学（LearnRoom）
 *
 * 三件速算锦囊：
 *  1. 好朋友数卡片墙（和为 10 的数对，口诀式记忆）
 *  2. 凑十法演示器（拖动数，看小数怎么拆、大数怎么凑十）
 *  3. 破十法演示器（看十格阵 + 个位，怎么先减 10 再加回）
 */
import { computed, ref } from 'vue'
import { strategySteps } from '../data'
import { speak, isSpeakEnabled, setSpeakEnabled } from '@/core/speak'

const voice = ref(isSpeakEnabled())
function toggleVoice(): void {
  voice.value = !voice.value
  setSpeakEnabled(voice.value)
}

/* ---------- 1. 好朋友卡片墙 ---------- */

const FRIENDS = [
  { a: 1, b: 9, hi: '一九一九，手拉手' },
  { a: 2, b: 8, hi: '二八二八，一家亲' },
  { a: 3, b: 7, hi: '三七三七，真亲密' },
  { a: 4, b: 6, hi: '四六四六，一起走' },
  { a: 5, b: 5, hi: '五五五五，成双对' },
]

function speakFriend(f: (typeof FRIENDS)[number]): void {
  speak(`${f.a} 和 ${f.b} 是好朋友，凑成 10。${f.hi}`)
}

/** 生成 1..n 个圆点的道具 */
function dots(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i)
}

/* ---------- 2. 凑十法演示器 ---------- */

const ca = ref(8)
const cb = ref(5)

const cBig = computed(() => Math.max(ca.value, cb.value))
const cSmall = computed(() => Math.min(ca.value, cb.value))
const cNeed = computed(() => 10 - cBig.value)
const cRest = computed(() => cSmall.value - cNeed.value)
const cAnswer = computed(() => ca.value + cb.value)

function stepCa(d: number): void {
  ca.value = Math.min(9, Math.max(2, ca.value + d))
  if (ca.value + cb.value <= 10) cb.value = Math.min(9, 11 - ca.value)
}
function stepCb(d: number): void {
  cb.value = Math.min(9, Math.max(2, cb.value + d))
  if (ca.value + cb.value <= 10) ca.value = Math.min(9, 11 - cb.value)
}
function randomC(): void {
  ca.value = 2 + Math.floor(Math.random() * 8)
  const minB = Math.max(2, 11 - ca.value)
  cb.value = minB + Math.floor(Math.random() * (9 - minB + 1))
}
function speakC(): void {
  speak(`${cBig.value} 加 ${cSmall.value}：把 ${cSmall.value} 拆成 ${cNeed.value} 和 ${cRest.value}，${cBig.value} 加 ${cNeed.value} 等于 10，10 加 ${cRest.value} 等于 ${cAnswer.value}`)
}

const cSteps = computed(() => strategySteps(ca.value, '+', cb.value, cAnswer.value))

/* ---------- 3. 破十法演示器 ---------- */

const sa = ref(13)
const sb = ref(5)

const sOnes = computed(() => sa.value % 10)
const sAnswer = computed(() => sa.value - sb.value)

function stepSa(d: number): void {
  sa.value = Math.min(18, Math.max(11, sa.value + d))
  if (sb.value <= sOnes.value) sb.value = Math.min(9, sOnes.value + 1)
}
function stepSb(d: number): void {
  sb.value = Math.min(9, Math.max(2, sb.value + d))
  // 保持退位约束：个位必须小于减数，否则把被减数接到最近的合法值
  if (sb.value <= sOnes.value) sa.value = 10 + (sb.value - 1)
}
</script>

<template>
  <div class="learn">
    <div class="decor" aria-hidden="true">
      <span class="d d1">⛵</span>
      <span class="d d2">🐚</span>
      <span class="d d3">☀️</span>
      <span class="d d4">☁️</span>
    </div>

    <header class="topbar">
      <RouterLink to="/island" class="back">← 加减速算岛</RouterLink>
      <h1>📖 学一学 · 速算锦囊</h1>
      <button class="voice" :title="voice ? '关闭朗读' : '开启朗读'" @click="toggleVoice">
        {{ voice ? '🔊 朗读开' : '🔇 朗读关' }}
      </button>
    </header>

    <!-- 1. 好朋友卡片墙 -->
    <section class="card sec">
      <h2>🤝 锦囊一 · 好朋友数</h2>
      <p class="sec-note">和为 10 的两个数是好朋友。点卡片听口诀，凑十法全靠它们。</p>
      <div class="friend-wall">
        <button v-for="f in FRIENDS" :key="f.a" class="friend" @click="speakFriend(f)">
          <span class="fr-nums">{{ f.a }} <i>+</i> {{ f.b }}</span>
          <span class="fr-sum">= 10</span>
          <span class="fr-hi">{{ f.hi }}</span>
          <span class="fr-dots">
            <span v-for="i in dots(f.a)" :key="'a' + i" class="dot gold"></span>
            <span v-for="i in dots(f.b)" :key="'b' + i" class="dot teal"></span>
          </span>
        </button>
      </div>
    </section>

    <!-- 2. 凑十法演示器 -->
    <section class="card sec">
      <h2>✨ 锦囊二 · 凑十法（进位加）</h2>
      <p class="sec-note">看大数、拆小数：把小数的一部分送给大数，先凑成 10。加一加试着玩。</p>
      <div class="demo">
        <div class="expr">
          <div class="num-ctl">
            <button class="mini" @click="stepCa(-1)">−</button>
            <span class="num">{{ ca }}</span>
            <button class="mini" @click="stepCa(1)">＋</button>
          </div>
          <span class="op">＋</span>
          <div class="num-ctl">
            <button class="mini" @click="stepCb(-1)">−</button>
            <span class="num">{{ cb }}</span>
            <button class="mini" @click="stepCb(1)">＋</button>
          </div>
          <span class="op">=</span>
          <span class="num answer">{{ cAnswer }}</span>
        </div>

        <!-- 圆点可视化 -->
        <div class="dot-view">
          <div class="dot-row">
            <span v-for="i in dots(cBig)" :key="'g' + i" class="dot gold lg"></span>
          </div>
          <div class="dot-row">
            <span v-for="i in dots(cNeed)" :key="'n' + i" class="dot gold lg give"></span>
            <span v-for="i in dots(cRest)" :key="'r' + i" class="dot green lg"></span>
          </div>
          <p class="dot-legend">
            上面一排是 <b>{{ cBig }}</b>；下面是 <b>{{ cSmall }}</b>：
            拿 <b class="give-txt">{{ cNeed }}</b> 个送上去凑十（虚线圈），剩 <b>{{ cRest }}</b> 个。
          </p>
        </div>

        <ol class="steps">
          <li>{{ cSteps[0] }}</li>
          <li>{{ cSteps[1] }}</li>
          <li>{{ cSteps[2] }}</li>
        </ol>

        <div class="demo-actions">
          <button class="btn ghost" @click="randomC">🎲 随机一题</button>
          <button class="btn" @click="speakC">🔊 听老师讲</button>
        </div>
      </div>
    </section>

    <!-- 3. 破十法演示器 -->
    <section class="card sec">
      <h2>🧊 锦囊三 · 破十法（退位减）</h2>
      <p class="sec-note">个位不够减？先从 10 里减，再加回个位。换一题试试。</p>
      <div class="demo">
        <div class="expr">
          <div class="num-ctl">
            <button class="mini" @click="stepSa(-1)">−</button>
            <span class="num">{{ sa }}</span>
            <button class="mini" @click="stepSa(1)">＋</button>
          </div>
          <span class="op">−</span>
          <div class="num-ctl">
            <button class="mini" @click="stepSb(-1)">−</button>
            <span class="num">{{ sb }}</span>
            <button class="mini" @click="stepSb(1)">＋</button>
          </div>
          <span class="op">=</span>
          <span class="num answer">{{ sAnswer }}</span>
        </div>

        <!-- 十格阵可视化 -->
        <div class="dot-view">
          <div class="dot-row ten-frame">
            <span v-for="i in dots(10)" :key="'t' + i" class="dot teal lg"></span>
          </div>
          <div class="dot-row">
            <span v-for="i in dots(sOnes)" :key="'o' + i" class="dot gold lg"></span>
          </div>
          <p class="dot-legend">
            <b>{{ sa }}</b> 拆成 <b>10</b> 和 <b>{{ sOnes }}</b>：先用十格阵里的 10 减 <b>{{ sb }}</b>，
            得 <b>{{ 10 - sb }}</b>，再接回个位 <b>{{ sOnes }}</b>。
          </p>
        </div>

        <ol class="steps">
          <li>{{ strategySteps(sa, '-', sb, sAnswer)[0] }}</li>
          <li>{{ strategySteps(sa, '-', sb, sAnswer)[1] }}</li>
          <li>{{ strategySteps(sa, '-', sb, sAnswer)[2] }}</li>
        </ol>

        <div class="demo-actions">
          <button class="btn ghost" @click="sa = 11 + Math.floor(Math.random() * 8); stepSa(0)">🎲 随机一题</button>
          <button class="btn" @click="speak(`${sa} 减 ${sb}：把 ${sa} 拆成 10 和 ${sOnes}，10 减 ${sb} 等于 ${10 - sb}，${10 - sb} 加 ${sOnes} 等于 ${sAnswer}`)">🔊 听老师讲</button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.learn {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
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

.d1 { font-size: 42px; right: 4%; top: 6%; animation-duration: 7s; }
.d2 { font-size: 20px; left: 3%; top: 34%; animation-duration: 4.2s; }
.d3 { font-size: 30px; right: 10%; bottom: 12%; animation-duration: 8s; opacity: 0.5; }
.d4 { font-size: 36px; left: 7%; bottom: 6%; animation-duration: 9s; opacity: 0.3; }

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
}

.sec {
  position: relative;
  z-index: 1;
  padding: 22px 24px;
  border-radius: 24px;
}

.sec h2 {
  font-size: 18px;
}

.sec-note {
  font-size: 13px;
  color: var(--ink-soft);
  margin: 6px 0 16px;
}

/* ---- 好朋友墙 ---- */
.friend-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.friend {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 10px 12px;
  border: 2px solid #a8e4f0;
  background: linear-gradient(180deg, #f0fdff, #dcf5fa);
  border-radius: 18px;
  cursor: pointer;
  transition: transform 0.12s, box-shadow 0.15s;
}

.friend:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 20px rgba(14, 143, 163, 0.18);
}

.friend:nth-child(even) {
  border-color: #ffd9a3;
  background: linear-gradient(180deg, #fffaf1, #ffedd1);
}

.fr-nums {
  font-size: 26px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.fr-nums i {
  font-style: normal;
  color: #9aa7c0;
  font-size: 20px;
}

.fr-sum {
  font-size: 15px;
  font-weight: 800;
  color: #0e8fa3;
}

.fr-hi {
  font-size: 12px;
  color: var(--ink-soft);
  font-weight: 600;
}

.fr-dots {
  display: flex;
  gap: 3px;
  margin-top: 4px;
  flex-wrap: wrap;
  justify-content: center;
  max-width: 100px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

.dot.gold { background: #ffb703; }
.dot.teal { background: #2fb8c9; }
.dot.green { background: #7ed957; }

.dot.lg {
  width: 18px;
  height: 18px;
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.12);
}

.dot.give {
  outline: 3px dashed #e2582a;
  outline-offset: 2px;
  animation: twinkle 1.6s ease-in-out infinite;
}

/* ---- 演示器 ---- */
.demo {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.expr {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
  font-variant-numeric: tabular-nums;
}

.num-ctl {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f3f7ff;
  border: 2px solid var(--line);
  border-radius: 16px;
  padding: 6px 10px;
}

.mini {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 10px;
  background: #fff;
  border: 1.5px solid var(--line);
  font-size: 17px;
  font-weight: 800;
  color: var(--brand-deep);
  cursor: pointer;
  line-height: 1;
  display: grid;
  place-items: center;
}

.mini:hover {
  border-color: var(--brand);
}

.num {
  font-size: 34px;
  font-weight: 900;
  min-width: 44px;
  text-align: center;
}

.num.answer {
  color: #0e8fa3;
}

.op {
  font-size: 30px;
  font-weight: 900;
  color: #9aa7c0;
}

.dot-view {
  background: #fbfeff;
  border: 1.5px dashed #a8e4f0;
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dot-row {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  min-height: 20px;
  align-items: center;
}

.ten-frame {
  padding: 8px 10px;
  border: 2px solid #a8e4f0;
  border-radius: 12px;
  background: #ffffff;
  width: fit-content;
}

.dot-legend {
  font-size: 14px;
  color: var(--ink-soft);
  line-height: 1.7;
}

.dot-legend b {
  color: var(--ink);
}

.give-txt {
  color: #e2582a;
}

.steps {
  margin: 0;
  padding-left: 22px;
  font-size: 17px;
  line-height: 1.9;
  font-weight: 700;
}

.steps li::marker {
  color: #0e8fa3;
  font-weight: 900;
}

.demo-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
</style>
