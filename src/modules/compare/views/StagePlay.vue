<script setup lang="ts">
/**
 * 比大小 · 核心玩法（基础练习版）
 *
 * 三键判定：> 大于 / < 小于 / = 等于
 * 答错时展示"先把两边算出来"的比法提示。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { buildQuestions, type CmpQuestion, type CmpSymbol } from '../data'
import { findStage, quickFireStars, STAGES, MODULE_ID, type CmpStage } from '../index'
import { useProgressStore } from '@/core/stores/progress'
import { BADGE_DEFS, stageBonusXp, starsFor, xpForAnswer } from '@/core/gamification'
import { speak, isSpeakEnabled, setSpeakEnabled } from '@/core/speak'

const props = defineProps<{ stageId: string }>()
const router = useRouter()
const store = useProgressStore()

const stage = findStage(props.stageId)

const questions = stage ? buildQuestions(stage.gen, stage.count) : []
const qi = ref(0)
const current = computed<CmpQuestion | undefined>(() => questions[qi.value])
const picked = ref<CmpSymbol | null>(null)
const phase = ref<'asking' | 'right' | 'wrong' | 'done'>('asking')
const combo = ref(0)
const maxCombo = ref(0)
const correctCount = ref(0)
const wrongKeys = ref<string[]>([])
const sessionXp = ref(0)
const earnedBadges = ref<string[]>([])
const voice = ref(isSpeakEnabled())

const timed = stage?.kind === 'boss' || stage?.kind === 'endless'
const timeLeft = ref(stage?.timeLimit ?? 0)
let timer: ReturnType<typeof setInterval> | null = null

const answered = computed(() => correctCount.value + wrongKeys.value.length)
const fuel = computed(() => {
  if (!stage) return 0
  if (stage.kind === 'endless') return Math.min(1, correctCount.value / 25)
  return Math.min(1, answered.value / stage.count)
})

const SYMBOLS: CmpSymbol[] = ['>', '<', '=']
const SYM_LABEL: Record<CmpSymbol, string> = { '>': '大于', '<': '小于', '=': '等于' }

function startTimer(): void {
  timer = setInterval(() => {
    timeLeft.value -= 1
    if (timeLeft.value <= 0) {
      timeLeft.value = 0
      finish()
    }
  }, 1000)
}

function pick(sym: CmpSymbol): void {
  if (phase.value !== 'asking' || !current.value) return
  picked.value = sym
  const ok = sym === current.value.answer
  if (ok) {
    combo.value += 1
    maxCombo.value = Math.max(maxCombo.value, combo.value)
    correctCount.value += 1
    sessionXp.value += xpForAnswer(combo.value)
    phase.value = 'right'
    store.recordAnswer(MODULE_ID, current.value.key, true, combo.value)
    setTimeout(next, stage?.kind === 'normal' ? 800 : 500)
  } else {
    combo.value = 0
    wrongKeys.value.push(current.value.key)
    phase.value = 'wrong'
    store.recordAnswer(MODULE_ID, current.value.key, false, 0)
    speak(current.value.spoken)
  }
}

function next(): void {
  if (!stage) return
  if (qi.value >= questions.length - 1 && stage.kind !== 'endless') {
    finish()
    return
  }
  if (qi.value < questions.length - 1) {
    qi.value += 1
  } else {
    finish()
    return
  }
  picked.value = null
  phase.value = 'asking'
}

const stars = ref(0)
function finish(): void {
  if (phase.value === 'done' || !stage) return
  if (timer) clearInterval(timer)
  timer = null
  phase.value = 'done'

  if (stage.kind === 'endless') {
    stars.value = quickFireStars(correctCount.value)
  } else {
    stars.value = starsFor(correctCount.value, stage.count)
  }

  store.addXp(sessionXp.value + stageBonusXp(stars.value, stage.kind !== 'normal'))
  earnedBadges.value = store.completeStage(MODULE_ID, {
    stageId: stage.id,
    stars: stars.value,
    bestCombo: maxCombo.value,
    answered: answered.value,
    correct: correctCount.value,
    boss: stage.kind !== 'normal',
    speedClear: stage.timeLimit ? correctCount.value : undefined,
  })
}

const badgeInfos = computed(() =>
  earnedBadges.value.map((id) => BADGE_DEFS.find((b) => b.id === id)).filter(Boolean),
)

const nextStage = computed<CmpStage | null>(() => {
  if (!stage || stage.kind === 'endless') return null
  const idx = STAGES.findIndex((s) => s.id === stage.id)
  return idx >= 0 && idx < STAGES.length - 1 ? STAGES[idx + 1] : null
})

function replay(): void {
  router.go(0)
}

function goMap(): void {
  router.push('/compare')
}

function goReview(): void {
  router.push('/compare/review')
}

function wrongList(): CmpQuestion[] {
  const seen = new Set<string>()
  const out: CmpQuestion[] = []
  for (const k of wrongKeys.value) {
    if (seen.has(k)) continue
    seen.add(k)
    const q = questions.find((x) => x.key === k)
    if (q) out.push(q)
  }
  return out
}

function toggleVoice(): void {
  voice.value = !voice.value
  setSpeakEnabled(voice.value)
}

function onKeydown(e: KeyboardEvent): void {
  const map: Record<string, CmpSymbol> = { '1': '>', '2': '<', '3': '=' }
  if (map[e.key] && phase.value === 'asking') {
    pick(map[e.key])
  } else if (e.key === 'Enter' && phase.value === 'wrong') {
    next()
  }
}

onMounted(() => {
  if (timed) startTimer()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div v-if="!stage" class="invalid card">
    <p>没有找到这一关任务，可能链接过期了。</p>
    <button class="btn" @click="goMap">返回关卡地图</button>
  </div>

  <div v-else class="stage-play">
    <div class="decor" aria-hidden="true">
      <span class="d d1">⚖️</span>
      <span class="d d2">⭐</span>
      <span class="d d3">✨</span>
      <span class="d d4">☁️</span>
      <span class="d d5">🌙</span>
    </div>

    <header class="topbar">
      <button class="back" title="返回地图" @click="goMap">← 地图</button>
      <div class="stage-chip" :class="{ boss: stage.kind === 'boss' }">
        <span class="chip-no">{{ stage.kind === 'boss' ? '👑' : String(stage.no).padStart(2, '0') }}</span>
        <div class="chip-txt">
          <b>{{ stage.name }}</b>
          <i>{{ stage.tip }}</i>
        </div>
      </div>
      <div class="meta">
        <span v-if="timed" class="clock" :class="{ hurry: timeLeft <= 10 }">⏱ {{ timeLeft }}s</span>
        <button class="voice" :title="voice ? '关闭朗读' : '开启朗读'" @click="toggleVoice">
          {{ voice ? '🔊' : '🔇' }}
        </button>
      </div>
    </header>

    <div class="fuel-wrap" v-if="phase !== 'done'">
      <div class="fuel-track">
        <div class="fuel" :style="{ width: fuel * 100 + '%' }">
          <span class="fuel-shine"></span>
        </div>
        <div class="fuel-ticks"></div>
        <span class="fuel-rocket" :style="{ left: fuel * 100 + '%' }">⚖️</span>
      </div>
      <span class="q-chip" v-if="stage.kind !== 'endless'">第 {{ Math.min(qi + 1, stage.count) }} / {{ stage.count }} 题</span>
      <span class="combo" v-if="combo >= 3">🔥 {{ combo }} 连击</span>
    </div>

    <main class="play-area">
      <section v-if="phase !== 'done' && current" class="quiz card">
        <div class="cmp-line" :class="{ shake: phase === 'wrong' }">
          <span class="side">{{ current.left }}</span>
          <span class="blank">{{ picked === null ? '?' : picked }}</span>
          <span class="side">{{ current.right }}</span>
        </div>

        <div class="options">
          <button
            v-for="(sym, i) in SYMBOLS"
            :key="sym"
            class="option"
            :class="{
              right: picked === sym && sym === current.answer,
              wrong: picked === sym && sym !== current.answer,
              dim: picked !== null && picked !== sym,
            }"
            :disabled="picked !== null"
            @click="pick(sym)"
          >
            <span class="opt-key">{{ i + 1 }}</span>
            <span class="opt-sym">{{ sym }}</span>
            <span class="opt-label">{{ SYM_LABEL[sym] }}</span>
          </button>
        </div>

        <transition name="fade">
          <div v-if="phase === 'wrong'" class="strategy-card">
            <p class="st-title">答案是 {{ current.answer }}（{{ SYM_LABEL[current.answer] }}），这样比 👇</p>
            <ol class="st-steps">
              <li v-for="(s, i) in current.steps" :key="i">{{ s }}</li>
            </ol>
            <button class="btn gold" @click="next">学会了，继续 →</button>
          </div>
        </transition>

        <transition name="rise">
          <div v-if="phase === 'right'" class="pop-good">+{{ xpForAnswer(combo) }}</div>
        </transition>
      </section>

      <section v-else-if="phase === 'done'" class="result card">
        <div class="result-sky" aria-hidden="true">
          <span>⭐</span><span>✨</span><span>💫</span><span>⚖️</span>
        </div>
        <div class="launch">
          <span class="launch-scale">{{ stars > 0 ? '⚖️' : '🛠️' }}</span>
        </div>
        <h2>{{ stars > 0 ? '任务完成！' : '还差一点，再比一次' }}</h2>

        <div class="star-row">
          <span
            v-for="n in 3"
            :key="n"
            class="big-star"
            :class="{ on: n <= stars }"
            :style="{ animationDelay: n * 0.18 + 's' }"
          >
            {{ n <= stars ? '★' : '☆' }}
          </span>
        </div>

        <ul class="stats">
          <li>答对 <b>{{ correctCount }}</b> 题</li>
          <li>最高连击 <b>{{ maxCombo }}</b></li>
          <li>本局获得 <b>+{{ sessionXp + stageBonusXp(stars, stage.kind !== 'normal') }}</b> XP</li>
        </ul>

        <div v-if="badgeInfos.length" class="new-badges">
          <p class="nb-title">🎉 解锁新徽章</p>
          <p v-for="b in badgeInfos" :key="b!.id" class="nb-item">{{ b!.icon }} {{ b!.name }} —— {{ b!.desc }}</p>
        </div>

        <div v-if="wrongList().length" class="wrong-list">
          <p class="wl-title">本次比错的题，记得去错题舱复习：</p>
          <div class="wl-rhymes">
            <span v-for="q in wrongList()" :key="q.key" class="wl-chip">{{ q.left }} {{ q.answer }} {{ q.right }}</span>
          </div>
        </div>

        <div class="actions">
          <button v-if="stars === 0" class="btn gold" @click="replay">再试一次</button>
          <button v-if="stars > 0 && nextStage" class="btn gold" @click="router.push(`/compare/play/${nextStage.id}`)">
            下一关：{{ nextStage.name }} →
          </button>
          <button class="btn ghost" @click="replay">重新挑战</button>
          <button class="btn ghost" @click="goMap">关卡地图</button>
          <button v-if="wrongList().length" class="btn" @click="goReview">去复习错题</button>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.stage-play {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: calc(100vh - 86px);
  padding-bottom: 24px;
}

.invalid {
  margin-top: 60px;
  padding: 32px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;
}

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

.d1 { font-size: 46px; left: 5%; top: 22%; animation-duration: 7s; }
.d2 { font-size: 24px; right: 9%; top: 18%; animation-duration: 4.4s; }
.d3 { font-size: 18px; left: 16%; bottom: 26%; animation-duration: 3.6s; }
.d4 { font-size: 40px; right: 22%; top: 46%; animation-duration: 9s; opacity: 0.35; }
.d5 { font-size: 34px; right: 6%; bottom: 28%; animation-duration: 8s; }

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  position: relative;
  z-index: 1;
}

.back,
.voice {
  border: 1px solid var(--line);
  background: #ffffffd9;
  border-radius: 14px;
  padding: 10px 14px;
  font-size: 15px;
  cursor: pointer;
  box-shadow: var(--shadow);
  color: var(--ink);
  font-weight: 600;
}

.back:hover,
.voice:hover {
  transform: translateY(-2px);
}

.stage-chip {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #ffffffd9;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 8px 16px 8px 8px;
  box-shadow: var(--shadow);
  min-width: 0;
}

.chip-no {
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #c39bff, #7c3aed);
  color: #fff;
  font-weight: 800;
  font-size: 17px;
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.15);
}

.boss .chip-no {
  background: linear-gradient(135deg, #ffd166, #f4a300);
}

.chip-txt {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chip-txt b {
  font-weight: 800;
  font-size: 17px;
}

.chip-txt i {
  font-style: normal;
  font-size: 12px;
  color: var(--ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.clock {
  font-size: 18px;
  font-weight: 800;
  color: #7c3aed;
  background: #ffffffd9;
  border: 1px solid var(--line);
  padding: 8px 14px;
  border-radius: 14px;
  box-shadow: var(--shadow);
  font-variant-numeric: tabular-nums;
}

.clock.hurry {
  color: #fff;
  background: var(--bad);
  border-color: var(--bad);
  animation: twinkle 1s infinite;
}

.fuel-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  position: relative;
  z-index: 1;
}

.fuel-track {
  position: relative;
  flex: 1;
  height: 26px;
  background: #ffffffcc;
  border-radius: 99px;
  overflow: hidden;
  border: 2px solid var(--line);
  box-shadow: inset 0 3px 6px rgba(80, 110, 170, 0.12);
}

.fuel {
  position: relative;
  height: 100%;
  background: linear-gradient(90deg, #c39bff, #7c3aed 55%, #ffb703);
  border-radius: 99px;
  transition: width 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.fuel-shine {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.65) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: shine-sweep 2.2s ease-in-out infinite;
}

.fuel-ticks {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(90deg, transparent 0 9%, rgba(255, 255, 255, 0.75) 9% calc(9% + 2px), transparent calc(9% + 2px) 10%);
  pointer-events: none;
}

.fuel-rocket {
  position: absolute;
  top: 50%;
  font-size: 20px;
  transform: translate(-50%, -50%);
  transition: left 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 2;
  left: 0;
}

.q-chip {
  flex: none;
  background: #ffffffcc;
  border: 1px solid var(--line);
  border-radius: 99px;
  padding: 5px 14px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-soft);
}

.combo {
  flex: none;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #ff8b4d, #f4511e);
  border-radius: 99px;
  padding: 6px 14px;
  font-size: 15px;
  box-shadow: 0 4px 12px rgba(244, 81, 30, 0.35);
  animation: pop-in 0.3s ease;
}

.play-area {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.quiz {
  position: relative;
  width: min(680px, 100%);
  padding: 44px 24px 30px;
  text-align: center;
  border-radius: 24px;
  background: linear-gradient(180deg, #ffffff 0%, #fdfaff 100%);
}

.cmp-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  margin-bottom: 30px;
  flex-wrap: wrap;
}

.cmp-line.shake {
  animation: shake 0.3s ease 2;
}

.side {
  font-size: 40px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  letter-spacing: 1px;
}

.blank {
  display: inline-grid;
  place-items: center;
  min-width: 64px;
  height: 64px;
  border-radius: 18px;
  border: 3px dashed #c39bff;
  color: #7c3aed;
  font-size: 34px;
  font-weight: 900;
  background: #faf7ff;
  animation: twinkle 2s ease-in-out infinite;
}

.options {
  display: grid;
  grid-template-columns: repeat(3, minmax(110px, 170px));
  gap: 14px;
  justify-content: center;
}

.option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 14px 8px;
  border-radius: 20px;
  border: 2.5px solid transparent;
  cursor: pointer;
  color: var(--ink);
  transition: transform 0.1s, box-shadow 0.15s, filter 0.15s;
  box-shadow: 0 6px 14px rgba(70, 100, 180, 0.12);
}

.option:nth-child(1) { background: linear-gradient(180deg, #f2f7ff, #e1ecff); border-color: #bcd2ff; }
.option:nth-child(2) { background: linear-gradient(180deg, #fff7ec, #ffedd1); border-color: #ffdda3; }
.option:nth-child(3) { background: linear-gradient(180deg, #f8f2ff, #efe2ff); border-color: #d8c2ff; }

.option:hover:not(:disabled) {
  transform: translateY(-4px) scale(1.02);
  filter: saturate(1.2);
}

.opt-key {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-soft);
  border: 1.5px solid #ffffffaa;
  background: #ffffffaa;
  border-radius: 8px;
  padding: 1px 7px;
}

.opt-sym {
  font-size: 44px;
  font-weight: 900;
  line-height: 1.1;
}

.opt-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-soft);
}

.option.right {
  background: linear-gradient(180deg, #7ee2a8, #2ec27e);
  border-color: #1fa566;
  color: #fff;
  animation: pop-in 0.3s ease;
}

.option.right .opt-label,
.option.right .opt-key {
  color: #fff;
  border-color: #ffffff66;
  background: transparent;
}

.option.right::after {
  content: '✓';
  position: absolute;
  top: -10px;
  right: -8px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #fff;
  color: var(--good);
  font-size: 18px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 8px rgba(46, 194, 126, 0.45);
}

.option.wrong {
  background: linear-gradient(180deg, #ff9c9c, #ff5d5d);
  border-color: #e13f3f;
  color: #fff;
  animation: shake 0.3s ease 2;
}

.option.wrong .opt-label,
.option.wrong .opt-key {
  color: #fff;
  border-color: #ffffff66;
  background: transparent;
}

.option.wrong::after {
  content: '✕';
  position: absolute;
  top: -10px;
  right: -8px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #fff;
  color: var(--bad);
  font-size: 15px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 8px rgba(255, 93, 93, 0.45);
}

.option.dim {
  opacity: 0.35;
  filter: grayscale(0.4);
}

.strategy-card {
  margin-top: 26px;
  background: linear-gradient(180deg, #fff8ea, #ffedcc);
  border: 2px dashed #e6a800;
  border-radius: 18px;
  padding: 16px 20px;
  animation: pop-in 0.25s ease;
  text-align: left;
}

.st-title {
  font-weight: 800;
  font-size: 16px;
  margin-bottom: 10px;
  color: #9a6b00;
}

.st-steps {
  margin: 0 0 14px;
  padding-left: 20px;
  font-size: 17px;
  line-height: 1.8;
  font-weight: 700;
}

.st-steps li::marker {
  color: #e6a800;
  font-weight: 800;
}

.pop-good {
  position: absolute;
  top: 30px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 28px;
  font-weight: 800;
  color: var(--good);
  text-shadow: 0 2px 0 #fff;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.rise-enter-active {
  animation: float-up 0.8s ease forwards;
}

.rise-enter-from {
  opacity: 1;
}

.result {
  position: relative;
  overflow: hidden;
  text-align: center;
  padding: 40px 26px 32px;
  width: min(660px, 100%);
  border-radius: 24px;
  animation: pop-in 0.35s ease;
}

.result-sky {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.result-sky span {
  position: absolute;
  font-size: 20px;
  animation: twinkle 2.4s ease-in-out infinite;
}

.result-sky span:nth-child(1) { left: 8%; top: 16%; }
.result-sky span:nth-child(2) { right: 12%; top: 22%; animation-delay: 0.5s; }
.result-sky span:nth-child(3) { left: 16%; top: 60%; animation-delay: 1s; }
.result-sky span:nth-child(4) { right: 8%; top: 58%; animation-delay: 1.5s; }

.launch {
  font-size: 64px;
}

.launch-scale {
  display: inline-block;
  animation: bob 3s ease-in-out infinite;
}

.result h2 {
  font-size: 26px;
}

.star-row {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin: 14px 0 22px;
}

.big-star {
  font-size: 52px;
  color: #dbe4f3;
  text-shadow: 0 2px 0 #ffffff;
}

.big-star.on {
  color: var(--gold);
  text-shadow: 0 4px 10px rgba(255, 183, 3, 0.5);
  animation: pop-in 0.45s ease both;
}

.stats {
  list-style: none;
  padding: 0;
  margin: 0 auto 18px;
  display: flex;
  gap: 26px;
  justify-content: center;
  font-size: 15px;
  color: var(--ink-soft);
}

.stats b {
  color: var(--ink);
  font-size: 20px;
}

.new-badges {
  background: linear-gradient(120deg, #fff6df, #fffdf6);
  border: 2px solid var(--gold);
  border-radius: 16px;
  padding: 14px 20px;
  margin: 0 auto 16px;
  display: inline-block;
  box-shadow: 0 6px 16px rgba(255, 183, 3, 0.22);
}

.nb-title {
  font-weight: 800;
  margin-bottom: 6px;
}

.nb-item {
  font-size: 14px;
  margin: 2px 0;
}

.wrong-list {
  margin: 0 auto 20px;
  max-width: 560px;
}

.wl-title {
  font-size: 14px;
  color: var(--ink-soft);
  margin-bottom: 8px;
}

.wl-rhymes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}

.wl-chip {
  background: var(--bad-soft);
  color: #e13f3f;
  border-radius: 99px;
  padding: 5px 14px;
  font-weight: 700;
  font-size: 14px;
  border: 1px solid #ffd2d2;
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
  position: relative;
  z-index: 1;
}
</style>
