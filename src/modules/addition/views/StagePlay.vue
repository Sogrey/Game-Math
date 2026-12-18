<script setup lang="ts">
/**
 * 加减速算岛 · 核心玩法（三模式合一，由关卡定义参数化）
 *
 *  normal  : 10~15 题，逐题反馈，星级按正确率
 *  boss    : 60 秒全局限时
 *  endless : 快问快答速算挑战
 *
 * 教研特色：答错不只给答案——按题型展示凑十法 / 破十法 /
 * 想加算减 / 借一当十的完整策略步骤，把"为什么"讲给孩子。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { buildQuestions, type Question } from '../data'
import { findStage, quickFireStars, STAGES, MODULE_ID, type AddStage } from '../index'
import { useProgressStore } from '@/core/stores/progress'
import { BADGE_DEFS, stageBonusXp, starsFor, xpForAnswer } from '@/core/gamification'
import { speak, isSpeakEnabled, setSpeakEnabled } from '@/core/speak'

const props = defineProps<{ stageId: string }>()
const router = useRouter()
const store = useProgressStore()

const stage = findStage(props.stageId)

/* ---------- 会话状态 ---------- */
const questions = stage ? buildQuestions(stage.gen, stage.count) : []
const qi = ref(0)
const current = computed<Question | undefined>(() => questions[qi.value])
const picked = ref<number | null>(null)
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

/* ---------- 进度 ---------- */
const answered = computed(() => correctCount.value + wrongKeys.value.length)
const fuel = computed(() => {
  if (!stage) return 0
  if (stage.kind === 'endless') return Math.min(1, correctCount.value / 25)
  return Math.min(1, answered.value / stage.count)
})

function startTimer(): void {
  timer = setInterval(() => {
    timeLeft.value -= 1
    if (timeLeft.value <= 0) {
      timeLeft.value = 0
      finish()
    }
  }, 1000)
}

/* ---------- 答题 ---------- */
function pick(opt: number): void {
  if (phase.value !== 'asking' || !current.value) return
  picked.value = opt
  const ok = opt === current.value.answer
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
    speak(current.value.spoken) // 听一遍完整算式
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

function proceedAfterWrong(): void {
  next()
}

/* ---------- 结算 ---------- */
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
    finalBadgeId: stage.id === 'final-boss' ? 'calc_master' : undefined,
    speedClear: stage.timeLimit ? correctCount.value : undefined,
  })
}

/* ---------- 结算页数据 ---------- */
const badgeInfos = computed(() =>
  earnedBadges.value.map((id) => BADGE_DEFS.find((b) => b.id === id)).filter(Boolean),
)

const nextStage = computed<AddStage | null>(() => {
  if (!stage || stage.kind === 'endless') return null
  const idx = STAGES.findIndex((s) => s.id === stage.id)
  return idx >= 0 && idx < STAGES.length - 1 ? STAGES[idx + 1] : null
})

function replay(): void {
  router.go(0)
}

function goMap(): void {
  router.push('/island')
}

function goReview(): void {
  router.push('/island/review')
}

function wrongKeysUnique(): string[] {
  return [...new Set(wrongKeys.value)]
}

function wrongQuestionByKey(key: string): Question | undefined {
  return questions.find((x) => x.key === key)
}

function toggleVoice(): void {
  voice.value = !voice.value
  setSpeakEnabled(voice.value)
}

/* ---------- 键盘 1-4 ---------- */
function onKeydown(e: KeyboardEvent): void {
  const map = ['1', '2', '3', '4']
  const i = map.indexOf(e.key)
  if (i >= 0 && phase.value === 'asking' && current.value?.options[i] !== undefined) {
    pick(current.value.options[i])
  } else if (e.key === 'Enter' && phase.value === 'wrong') {
    proceedAfterWrong()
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
    <!-- 海岛飘浮装饰 -->
    <div class="decor" aria-hidden="true">
      <span class="d d1">⛵</span>
      <span class="d d2">🐚</span>
      <span class="d d3"> ☀️</span>
      <span class="d d4">🌊</span>
      <span class="d d5">☁️</span>
      <span class="d d6">⭐</span>
    </div>

    <!-- 顶栏 -->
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

    <!-- 燃料 HUD -->
    <div class="fuel-wrap" v-if="phase !== 'done'">
      <div class="fuel-track">
        <div class="fuel" :style="{ width: fuel * 100 + '%' }">
          <span class="fuel-shine"></span>
        </div>
        <div class="fuel-ticks"></div>
        <span class="fuel-rocket" :style="{ left: fuel * 100 + '%' }">⛵</span>
      </div>
      <span class="q-chip" v-if="stage.kind !== 'endless'">第 {{ Math.min(qi + 1, stage.count) }} / {{ stage.count }} 题</span>
      <span class="combo" v-if="combo >= 3">🔥 {{ combo }} 连击</span>
    </div>

    <!-- 主区 -->
    <main class="play-area">
      <!-- 答题 -->
      <section v-if="phase !== 'done' && current" class="quiz card">
        <div class="question" :class="{ shake: phase === 'wrong' }">
          {{ current.text }} = <span class="q-mark">?</span>
        </div>

        <div class="options">
          <button
            v-for="(opt, i) in current.options"
            :key="i"
            class="option"
            :class="{
              right: picked === opt && opt === current.answer,
              wrong: picked === opt && opt !== current.answer,
              dim: picked !== null && picked !== opt,
            }"
            :disabled="picked !== null"
            @click="pick(opt)"
          >
            <span class="opt-key">{{ i + 1 }}</span>
            <span class="opt-val">{{ opt }}</span>
          </button>
        </div>

        <!-- 答错策略卡：教方法 -->
        <transition name="fade">
          <div v-if="phase === 'wrong'" class="strategy-card">
            <p class="st-title">正确答案是 {{ current.answer }}，这样算 👇</p>
            <ol class="st-steps">
              <li v-for="(s, i) in current.steps" :key="i">{{ s }}</li>
            </ol>
            <button class="btn gold" @click="proceedAfterWrong">学会了，继续 →</button>
          </div>
        </transition>

        <transition name="rise">
          <div v-if="phase === 'right'" class="pop-good">+{{ xpForAnswer(combo) }}</div>
        </transition>
      </section>

      <!-- 结算 -->
      <section v-else-if="phase === 'done'" class="result card">
        <div class="result-sky" aria-hidden="true">
          <span>⭐</span><span>✨</span><span>💫</span><span>🌊</span>
        </div>
        <div class="launch">
          <span class="launch-boat">{{ stars > 0 ? '⛵' : '🛠️' }}</span>
        </div>
        <h2>{{ stars > 0 ? '任务完成！' : '还差一点，再冲一次' }}</h2>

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

        <div v-if="wrongKeysUnique().length" class="wrong-list">
          <p class="wl-title">本次算错的题，记得去错题舱复习：</p>
          <div class="wl-rhymes">
            <span v-for="k in wrongKeysUnique()" :key="k" class="wl-chip">{{ wrongQuestionByKey(k)?.text }} = {{ wrongQuestionByKey(k)?.answer }}</span>
          </div>
        </div>

        <div class="actions">
          <button v-if="stars === 0" class="btn gold" @click="replay">再试一次</button>
          <button v-if="stars > 0 && nextStage" class="btn gold" @click="router.push(`/island/play/${nextStage.id}`)">
            下一关：{{ nextStage.name }} →
          </button>
          <button class="btn ghost" @click="replay">重新挑战</button>
          <button class="btn ghost" @click="goMap">关卡地图</button>
          <button v-if="wrongKeysUnique().length" class="btn" @click="goReview">去复习错题</button>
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

/* ---- 海岛装饰 ---- */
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

.d1 { font-size: 46px; left: 5%; top: 20%; animation-duration: 7s; }
.d2 { font-size: 26px; right: 9%; top: 16%; animation-duration: 4.4s; }
.d3 { font-size: 34px; right: 6%; bottom: 28%; animation-duration: 8s; }
.d4 { font-size: 38px; left: 8%; bottom: 24%; animation-duration: 6.5s; opacity: 0.45; }
.d5 { font-size: 40px; right: 24%; top: 44%; animation-duration: 9s; opacity: 0.35; }
.d6 { font-size: 20px; left: 14%; top: 54%; animation-duration: 5.2s; }

/* ---- 顶栏 ---- */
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
  transition: transform 0.1s, background 0.15s;
}

.back:hover,
.voice:hover {
  transform: translateY(-2px);
  background: #fff;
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
  background: linear-gradient(135deg, #2fb8c9, #0e8fa3);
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
  color: #0e8fa3;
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

/* ---- 燃料 HUD ---- */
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
  background: linear-gradient(90deg, #57d0ff, #2fb8c9 55%, #ffb703);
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
  font-size: 22px;
  transform: translate(-50%, -50%);
  transition: left 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  filter: drop-shadow(0 2px 3px rgba(40, 60, 120, 0.35));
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

/* ---- 主区 ---- */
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
  width: min(640px, 100%);
  padding: 44px 24px 30px;
  text-align: center;
  border-radius: 24px;
  background: linear-gradient(180deg, #ffffff 0%, #fdfffe 100%);
}

.question {
  font-size: 56px;
  font-weight: 800;
  letter-spacing: 3px;
  margin-bottom: 30px;
  font-variant-numeric: tabular-nums;
}

.question.shake {
  animation: shake 0.3s ease 2;
}

.q-mark {
  color: var(--gold);
  text-shadow: 0 3px 0 #f4a30033;
  display: inline-block;
  animation: twinkle 2s ease-in-out infinite;
}

.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(140px, 200px));
  gap: 16px;
  justify-content: center;
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 30px;
  font-weight: 800;
  padding: 20px 10px;
  border-radius: 18px;
  border: 2.5px solid transparent;
  cursor: pointer;
  color: var(--ink);
  transition: transform 0.1s, box-shadow 0.15s, filter 0.15s;
  box-shadow: 0 6px 14px rgba(70, 100, 180, 0.12);
  font-variant-numeric: tabular-nums;
}

/* 四色海洋系选项 */
.option:nth-child(4n + 1) { background: linear-gradient(180deg, #f0fdff, #dcf5fa); border-color: #a8e4f0; }
.option:nth-child(4n + 2) { background: linear-gradient(180deg, #fff7ec, #ffedd1); border-color: #ffdda3; }
.option:nth-child(4n + 3) { background: linear-gradient(180deg, #effcf4, #ddf4e6); border-color: #a9e3bd; }
.option:nth-child(4n + 4) { background: linear-gradient(180deg, #f8f2ff, #efe2ff); border-color: #d8c2ff; }

.option:hover:not(:disabled) {
  transform: translateY(-4px) scale(1.02);
  filter: saturate(1.2);
}

.option.right {
  background: linear-gradient(180deg, #7ee2a8, #2ec27e);
  border-color: #1fa566;
  color: #fff;
  animation: pop-in 0.3s ease;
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

.opt-key {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-soft);
  border: 1.5px solid #ffffffaa;
  background: #ffffffaa;
  border-radius: 8px;
  padding: 2px 7px;
}

.option.right .opt-key,
.option.wrong .opt-key {
  color: #fff;
  border-color: #ffffff66;
  background: transparent;
}

/* ---- 策略卡 ---- */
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
  color: var(--ink);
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

/* ---- 结算 ---- */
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

.launch-boat {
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
  max-width: 520px;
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
