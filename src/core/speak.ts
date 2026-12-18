/**
 * 核心层：中文朗读（Web Speech API）
 *
 * 记忆科学依据：多通道输入（看 + 听）显著提升记忆效率。
 * 答错时读口诀、览表时点读，均走这里。不支持的环境静默降级。
 */

const SPEAK_KEY = 'game-math:speak'

let enabled = localStorage.getItem(SPEAK_KEY) !== 'off'

export function isSpeakEnabled(): boolean {
  return enabled
}

export function setSpeakEnabled(v: boolean): void {
  enabled = v
  localStorage.setItem(SPEAK_KEY, v ? 'on' : 'off')
  if (!v && typeof speechSynthesis !== 'undefined') {
    try {
      speechSynthesis.cancel()
    } catch {
      /* 忽略 */
    }
  }
}

/**
 * 朗读文本，如 "三七二十一" / "6 乘 8 等于 48"
 * @param rate 语速，口诀朗读建议 0.85（放慢便于跟读）
 */
export function speak(text: string, rate = 0.85): void {
  if (!enabled) return
  if (typeof speechSynthesis === 'undefined') return
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    u.rate = rate
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    /* 浏览器不支持则静默降级 */
  }
}
