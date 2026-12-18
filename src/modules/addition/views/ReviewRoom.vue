<script setup lang="ts">
/**
 * 加减速算岛 · 错题舱（ReviewRoom）
 *
 * Leitner 盒子间隔复习：答对升盒拉长间隔，5 盒毕业。
 * 答错时不只给答案，还重放该题的策略步骤。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { makeQuestionByKey, type Question } from '../data'
import { useProgressStore } from '@/core/stores/progress'
import { MODULE_ID } from '../index'
import { GRADUATED_BOX, BOXES } from '@/core/srs'
import { speak } from '@/core/speak'

type Phase = 'intro' | 'asking' | 'right' | 'wrong' | 'done'

const router = useRouter()
const store = useProgressStore()

const phase = ref<Phase>('intro')
const queue = ref<string[]>([])
const pos = ref(0)
const current = ref<Question | null>(null)
const picked = ref<number | null>(null)
const toast = ref('')
const sessionDone = ref(0)
const sessionWrong = ref(0)
const sessionGraduated = ref(0)
const requeued = new Set<string>()

const dueCount = computed(() => store.dueCards(MODULE_ID).length)
const summary = computed(() => store.wrongBookSummary(MODULE_ID))
const remaining = computed(() => Math.max(0, queue.value.length - pos.value))
const wrongBook = computed(() => store.module(MODULE_ID).wrongBook)

function start(): void {
  queue.value = store.dueCards(MODULE_ID)
  pos.value = 0
  sessionDone.value = 0
  sessionWrong.value = 0
  sessionGraduated.value = 0
  requeued.clear()
  if (queue.value.length === 0) {
    phase.value = 'done'
    return
  }
  loadCurrent()
}

function loadCurrent(): void {
  const q = makeQuestionByKey(queue.value[pos.value])
  current.value = q ?? null
  picked.value = null
  phase.value = q ? 'asking' : 'done'
}

function pick(opt: number): void {
  if (phase.value !== 'asking' || !current.value) return
  picked.value = opt
  const key = current.value.key

  if (opt === current.value.answer) {
    const before = wrongBook.value[key]?.box ?? 0
    store.reviewAnswer(MODULE_ID, key, true)
    const after = wrongBook.value[key]?.box ?? 0
    if (after >= GRADUATED_BOX && before < GRADUATED_BOX) {
      sessionGraduated.value += 1
      toast.value = '🎓 这道题毕业啦！'
    } else {
      toast.value = `很好，下次 ${BOXES[after].intervalDays} 天后再见`
    }
    sessionDone.value += 1
    phase.value = 'right'
    setTimeout(advance, 900)
  } else {
    store.reviewAnswer(MODULE_ID, key, false)
    sessionWrong.value += 1
    sessionDone.value += 1
    phase.value = 'wrong'
    speak(current.value.spoken)
  }
}

function advance(): void {
  pos.value += 1
  if (pos.value >= queue.value.length) {
    phase.value = 'done'
    current.value = null
  } else {
    loadCurrent()
  }
}

function continueAfterWrong(): void {
  if (!current.value) return
  const key = current.value.key
  if (!requeued.has(key) && requeued.size < 20) {
    queue.value.push(key) // 答错的卡插到队尾，本局再见一次
    requeued.add(key)
  }
  advance()
}

onMounted(() => {
  if (dueCount.value === 0 && summary.value.total === 0) phase.value = 'done'
})
</script>

<template>
  <div class="review">
    <!-- 装饰 -->
    <div class="decor" aria-hidden="true">
      <span class="d d1">⛵</span>
      <span class="d d2">🐚</span>
      <span class="d d3">✨</span>
    </div>

    <header class="topbar">
      <RouterLink to="/island" class="back">← 加减速算岛</RouterLink>
      <h1>🧹 错题舱 · 间隔复习</h1>
    </header>

    <!-- 开始页 -->
    <section v-if="phase === 'intro'" class="card intro">
      <p class="kicker">答对一次，重逢间隔拉长；连升 5 盒，题目毕业</p>
      <div class="due-big" :class="{ hot: dueCount > 0 }">
        <span class="due-num">{{ dueCount }}</span>
        <span class="due-label">道算式到期待复习</span>
      </div>
      <p class="meta" v-if="summary.total > 0">
        错题舱在册 {{ summary.total }} 道 · 已毕业 {{ summary.graduated }} 道
      </p>
      <p class="meta" v-else>错题舱空空如也——去闯关或快问快答，算错的题会自动收进来。</p>
      <div class="actions">
        <button v-if="dueCount > 0" class="btn gold" @click="start">开始复习</button>
        <button class="btn ghost" @click="router.push('/island')">回地图</button>
      </div>
    </section>

    <!-- 复习中 -->
    <section v-else-if="(phase === 'asking' || phase === 'right' || phase === 'wrong') && current" class="card quiz">
      <div class="quiz-top">
        <span>还剩 <b>{{ remaining + 1 }}</b> 张</span>
        <span v-if="sessionWrong > 0" class="wrong-count">本次答错 {{ sessionWrong }}</span>
      </div>

      <div class="question">{{ current.text }} = <span class="q-mark">?</span></div>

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

      <transition name="fade">
        <p v-if="phase === 'right'" class="toast-good">{{ toast }}</p>
      </transition>

      <!-- 答错：重放策略 -->
      <transition name="fade">
        <div v-if="phase === 'wrong'" class="strategy-card">
          <p class="st-title">正确答案是 {{ current.answer }}，这样算 👇</p>
          <ol class="st-steps">
            <li v-for="(s, i) in current.steps" :key="i">{{ s }}</li>
          </ol>
          <p class="st-note">它回到 0 号盒，队列最后还会再见一次</p>
          <button class="btn gold" @click="continueAfterWrong">学会了，继续 →</button>
        </div>
      </transition>
    </section>

    <!-- 完成页 -->
    <section v-else class="card done-card">
      <span class="done-icon">{{ sessionDone === 0 && summary.total === 0 ? '🏝️' : summary.due === 0 ? '🎉' : '👍' }}</span>
      <h2 v-if="sessionDone === 0 && summary.total === 0">错题舱空空如也</h2>
      <h2 v-else>{{ summary.due === 0 && sessionDone > 0 ? '错题舱清空完毕！' : '本局复习结束' }}</h2>
      <ul class="stats">
        <li>复习 <b>{{ sessionDone }}</b> 张</li>
        <li>答错 <b>{{ sessionWrong }}</b> 张</li>
        <li>毕业 <b>{{ sessionGraduated }}</b> 道</li>
      </ul>
      <p v-if="summary.due > 0" class="meta">还有 {{ summary.due }} 道在舱等待，继续消灭它们。</p>
      <div class="actions">
        <button v-if="summary.due > 0" class="btn gold" @click="phase = 'intro'; start()">继续复习</button>
        <button class="btn" @click="router.push('/island/play/quick-fire')">去快问快答验收</button>
        <button class="btn ghost" @click="router.push('/island')">回地图</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.review {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 660px;
  margin: 0 auto;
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

.d1 { font-size: 42px; right: 4%; top: 12%; animation-duration: 7s; }
.d2 { font-size: 22px; left: 4%; top: 46%; animation-duration: 4.4s; }
.d3 { font-size: 18px; right: 16%; bottom: 10%; animation-duration: 3.6s; }

.topbar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 14px;
}

h1 {
  font-size: 20px;
}

.back {
  text-decoration: none;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 8px 12px;
  font-size: 14px;
  box-shadow: var(--shadow);
  color: var(--ink);
}

.intro,
.done-card {
  position: relative;
  z-index: 1;
  padding: 36px 26px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: center;
  border-radius: 24px;
  background: linear-gradient(180deg, #ffffff, #f8fcfd);
}

.kicker {
  color: var(--ink-soft);
  font-size: 14px;
}

.due-big {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.due-num {
  font-size: 64px;
  font-weight: 800;
  color: #0e8fa3;
  line-height: 1;
}

.due-num.hot {
  color: #e2582a;
}

.due-label {
  color: var(--ink-soft);
  font-size: 14px;
}

.meta {
  font-size: 13px;
  color: var(--ink-soft);
}

.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.quiz {
  position: relative;
  z-index: 1;
  padding: 26px 24px 28px;
  text-align: center;
  border-radius: 24px;
  background: linear-gradient(180deg, #ffffff, #fdfffe);
}

.quiz-top {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--ink-soft);
  margin-bottom: 18px;
}

.wrong-count {
  color: var(--bad);
}

.question {
  font-size: 44px;
  font-weight: 800;
  letter-spacing: 2px;
  margin-bottom: 22px;
  font-variant-numeric: tabular-nums;
}

.q-mark {
  color: var(--gold);
  display: inline-block;
  animation: twinkle 2s ease-in-out infinite;
}

.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(110px, 180px));
  gap: 14px;
  justify-content: center;
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 26px;
  font-weight: 800;
  padding: 16px 8px;
  border-radius: 18px;
  border: 2.5px solid transparent;
  cursor: pointer;
  color: var(--ink);
  box-shadow: 0 6px 14px rgba(70, 100, 180, 0.12);
  font-variant-numeric: tabular-nums;
  transition: transform 0.1s, filter 0.15s;
}

.option:nth-child(4n + 1) { background: linear-gradient(180deg, #f0fdff, #dcf5fa); border-color: #a8e4f0; }
.option:nth-child(4n + 2) { background: linear-gradient(180deg, #fff7ec, #ffedd1); border-color: #ffdda3; }
.option:nth-child(4n + 3) { background: linear-gradient(180deg, #effcf4, #ddf4e6); border-color: #a9e3bd; }
.option:nth-child(4n + 4) { background: linear-gradient(180deg, #f8f2ff, #efe2ff); border-color: #d8c2ff; }

.option:hover:not(:disabled) {
  transform: translateY(-3px) scale(1.02);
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
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #fff;
  color: var(--good);
  font-size: 16px;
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
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #fff;
  color: var(--bad);
  font-size: 14px;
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
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-soft);
  border: 1.5px solid #ffffffaa;
  background: #ffffffaa;
  border-radius: 7px;
  padding: 2px 6px;
}

.option.right .opt-key,
.option.wrong .opt-key {
  color: #fff;
  border-color: #ffffff66;
  background: transparent;
}

.toast-good {
  margin-top: 18px;
  color: var(--good);
  font-weight: 700;
  animation: pop-in 0.25s ease;
}

.strategy-card {
  margin-top: 20px;
  background: linear-gradient(180deg, #fff8ea, #ffedcc);
  border: 2px dashed #e6a800;
  border-radius: 18px;
  padding: 15px 18px;
  animation: pop-in 0.25s ease;
  text-align: left;
}

.st-title {
  font-weight: 800;
  font-size: 15px;
  margin-bottom: 10px;
  color: #9a6b00;
}

.st-steps {
  margin: 0 0 10px;
  padding-left: 20px;
  font-size: 16px;
  line-height: 1.8;
  font-weight: 700;
}

.st-steps li::marker {
  color: #e6a800;
  font-weight: 800;
}

.st-note {
  font-size: 12px;
  color: var(--ink-soft);
  margin-bottom: 12px;
}

.done-card .done-icon {
  font-size: 52px;
}

.stats {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  gap: 22px;
  font-size: 14px;
  color: var(--ink-soft);
}

.stats b {
  color: var(--ink);
  font-size: 18px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
